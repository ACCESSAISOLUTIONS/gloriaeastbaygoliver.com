// Cloudflare Worker behind Gloria's visitor dashboard.
// Needs: a D1 database bound as DB (schema.sql) and a secret named DASHBOARD_PASSWORD. Until the secret exists nobody can sign in.
const SITE = ['https://www.gloriaeastbaygoliver.com', 'https://gloriaeastbaygoliver.com'];
const DEVICES = ['Phone', 'Tablet', 'Laptop', 'Desktop'];
const SOURCES = ['Instagram', 'TikTok', 'YouTube', 'Facebook', 'LinkedIn', 'Search', 'Direct', 'Other site'];
const LABELS = ['Collaborate menu', 'Hire menu', 'Book Gloria button', 'Book a call button', 'Booking request sent', 'Influential Women badge', 'Generation USA badge', 'Claude 101 badge', 'Access AI Solutions link', 'Logo'];
const BOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|facebookexternalhit|whatsapp/i;
const SIGNED_IN = 14 * 864e5;

const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sign = async (key, text) => hex(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(text)));
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1)); return d === 0; };
const dayOf = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);

async function saltFor(db, day) {
  let row = await db.prepare('SELECT salt FROM salts WHERE day=?').bind(day).first();
  if (row) return row.salt;
  await db.prepare('INSERT OR IGNORE INTO salts VALUES (?,?)').bind(day, hex(crypto.getRandomValues(new Uint8Array(32)))).run();
  // A new day: yesterday's salt goes, so old visitor codes can never be matched to anyone.
  await db.batch([db.prepare('DELETE FROM salts WHERE day<?').bind(day), db.prepare('DELETE FROM tries WHERE hour<?').bind(day)]);
  return (await db.prepare('SELECT salt FROM salts WHERE day=?').bind(day).first()).salt;
}

// Gloria's own visits never count. Signing in marks the browser (track.js then stays silent) and, for a week at a time,
// the internet connection it was opened from, which also covers phones and in-app browsers on the same Wi-Fi.
const network = (req, env) => { const ip = req.headers.get('CF-Connecting-IP') || ''; return sign('network|' + env.DASHBOARD_PASSWORD, ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip); };
async function markMine(req, env) {
  const day = dayOf(Date.now()), net = await network(req, env), me = (await sign(await saltFor(env.DB, day), (req.headers.get('CF-Connecting-IP') || '') + '|' + (req.headers.get('User-Agent') || ''))).slice(0, 24);
  await env.DB.batch([env.DB.prepare('INSERT INTO mine VALUES (?,?) ON CONFLICT(net) DO UPDATE SET until=excluded.until').bind(net, dayOf(Date.now() + 7 * 864e5)),
    env.DB.prepare('DELETE FROM mine WHERE until<?').bind(day),
    env.DB.prepare('DELETE FROM clicks WHERE visit IN (SELECT id FROM visits WHERE day=? AND visitor=?)').bind(day, me), env.DB.prepare('DELETE FROM visits WHERE day=? AND visitor=?').bind(day, me)]);
}

async function collect(req, env) {
  const ua = req.headers.get('User-Agent') || '', text = await req.text();
  if (!SITE.includes(req.headers.get('Origin')) || !ua || BOTS.test(ua) || text.length > 500) return 204;
  let m; try { m = JSON.parse(text); } catch { return 204; }
  if (env.DASHBOARD_PASSWORD && await env.DB.prepare('SELECT 1 FROM mine WHERE net=? AND until>=?').bind(await network(req, env), dayOf(Date.now())).first()) return 204;
  const day = dayOf(Date.now()), visitor = (await sign(await saltFor(env.DB, day), (req.headers.get('CF-Connecting-IP') || '') + '|' + ua)).slice(0, 24);
  if (m?.t === 'visit' && DEVICES.includes(m.device) && SOURCES.includes(m.source)) {
    const c = req.cf || {}, near = v => v == null ? null : Math.round(v * 10) / 10;
    // One row per visitor per day. A later social click replaces a plain first visit, never the other way round.
    await env.DB.prepare(`INSERT INTO visits (day,visitor,device,source,city,region,country,lat,lon) VALUES (?,?,?,?,?,?,?,?,?)
      ON CONFLICT(day,visitor) DO UPDATE SET source=CASE WHEN visits.source='Direct' THEN excluded.source ELSE visits.source END`)
      .bind(day, visitor, m.device, m.source, c.city || '', (c.country === 'US' ? c.regionCode : c.region) || '', c.country || '', near(c.latitude), near(c.longitude)).run();
  } else if (m?.t === 'click' && LABELS.includes(m.label)) {
    await env.DB.prepare(`INSERT INTO clicks (visit,label) SELECT id,? FROM visits WHERE day=? AND visitor=?
      ON CONFLICT(visit,label) DO UPDATE SET n=MIN(n+1,50)`).bind(m.label, day, visitor).run();
  } else if (m?.t === 'time' && Number.isInteger(m.secs) && m.secs > 0 && m.secs <= 90) {
    await env.DB.prepare('UPDATE visits SET secs=MIN(secs+?,14400) WHERE day=? AND visitor=?').bind(m.secs, day, visitor).run();
  }
  return 204;
}

async function login(req, env) {
  if (!env.DASHBOARD_PASSWORD) return [503, { error: 'No password is set yet.' }];
  const hour = new Date().toISOString().slice(0, 13), who = (await sign(await saltFor(env.DB, dayOf(Date.now())), 'login|' + req.headers.get('CF-Connecting-IP'))).slice(0, 24);
  const add = w => env.DB.prepare('INSERT INTO tries (hour,who) VALUES (?,?) ON CONFLICT(hour,who) DO UPDATE SET n=n+1 RETURNING n').bind(hour, w).first();
  if ((await add(who)).n > 10 || (await add('all')).n > 200) return [429, { error: 'Too many tries. Wait an hour and try again.' }];
  let m = {}; try { m = JSON.parse((await req.text()).slice(0, 500)); } catch {}
  const k = crypto.randomUUID();
  if (!same(await sign(k, String(m.password || '')), await sign(k, env.DASHBOARD_PASSWORD))) return [401, { error: 'That password is not right.' }];
  await markMine(req, env);
  const until = String(Date.now() + SIGNED_IN);
  return [200, { token: until + '.' + await sign('session|' + env.DASHBOARD_PASSWORD, until) }];
}

async function visits(req, env, url) {
  const [until, mark] = (req.headers.get('Authorization') || '').replace('Bearer ', '').split('.');
  if (!env.DASHBOARD_PASSWORD || !mark || !(+until > Date.now()) || !same(mark, await sign('session|' + env.DASHBOARD_PASSWORD, until))) return [401, { error: 'Please sign in.' }];
  await markMine(req, env);
  const from = dayOf(Date.now() - Math.min(Math.max(+url.searchParams.get('days') || 60, 1), 400) * 864e5);
  const [v, c, all] = await env.DB.batch([
    env.DB.prepare('SELECT id,day,device,source,city,region,country,lat,lon,secs FROM visits WHERE day>=? ORDER BY id DESC LIMIT 20000').bind(from),
    env.DB.prepare('SELECT visit,label,n FROM clicks WHERE visit IN (SELECT id FROM visits WHERE day>=? ORDER BY id DESC LIMIT 20000)').bind(from),
    // Every city's totals since tracking began
    env.DB.prepare(`SELECT city, region, country, AVG(lat) lat, AVG(lon) lon, COUNT(*) n, SUM(c) clicks, MIN(day) since
      FROM (SELECT v.*, (SELECT COALESCE(SUM(n),0) FROM clicks WHERE visit=v.id) c FROM visits v WHERE city<>'') GROUP BY city, region, country`)]);
  return [200, { today: dayOf(Date.now()), visits: v.results, clicks: c.results, cities: all.results }];
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin');
    const head = { 'Cache-Control': 'no-store', Vary: 'Origin', ...(SITE.includes(origin) && { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type' }) };
    try {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
      if (req.method === 'POST' && url.pathname === '/collect') return new Response(null, { status: await collect(req, env), headers: head });
      const [status, body] = req.method === 'POST' && url.pathname === '/login' ? await login(req, env)
        : req.method === 'GET' && url.pathname === '/visits' ? await visits(req, env, url) : [404, { error: 'Nothing here.' }];
      return Response.json(body, { status, headers: head });
    } catch (e) { console.error(e); return Response.json({ error: 'The server had a problem.' }, { status: 500, headers: head }); }
  }
};
