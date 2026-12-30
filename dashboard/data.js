// Where the numbers come from. With API empty the dashboard shows sample visits and says so.
const API = 'https://eastbayg-visitors.accessaisolutions.workers.dev'; // same Worker address as COLLECT in js/track.js
const DEVICES = ['Phone', 'Tablet', 'Laptop', 'Desktop'], SOCIAL = ['Instagram', 'TikTok', 'YouTube', 'Facebook', 'LinkedIn'], SOURCES = [...SOCIAL, 'Organic'];
const STAYS = [['Under 10 sec', 10], ['10–30 sec', 30], ['30–60 sec', 60], ['1–3 min', 180], ['3–10 min', 600], ['Over 10 min', 1e9]];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shift = (day, n) => { const [y, m, d] = day.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };

function sampleVisits() {
  let s = 20261230; const r = () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  const pick = a => { let t = a.reduce((n, x) => n + x[1], 0) * r(); for (const x of a) if ((t -= x[1]) < 0) return x[0]; return a[0][0]; };
  const places = [['Oakland|CA|US|37.8|-122.3', 20], ['Atlanta|GA|US|33.7|-84.4', 17], ['Brooklyn|NY|US|40.7|-73.9', 13], ['Los Angeles|CA|US|34.1|-118.2', 11], ['Houston|TX|US|29.8|-95.4', 8], ['Chicago|IL|US|41.9|-87.6', 7], ['San Francisco|CA|US|37.8|-122.4', 6], ['Dallas|TX|US|32.8|-96.8', 5], ['Miami|FL|US|25.8|-80.2', 5], ['Charlotte|NC|US|35.2|-80.8', 4], ['Las Vegas|NV|US|36.2|-115.1', 4], ['Washington|DC|US|38.9|-77', 4], ['Seattle|WA|US|47.6|-122.3', 3], ['Detroit|MI|US|42.3|-83', 3], ['Phoenix|AZ|US|33.4|-112.1', 3], ['Philadelphia|PA|US|40|-75.2', 3], ['Denver|CO|US|39.7|-105', 2], ['New Orleans|LA|US|30|-90.1', 2], ['Memphis|TN|US|35.1|-90', 2], ['Portland|OR|US|45.5|-122.7', 1], ['Honolulu|HI|US|21.3|-157.9', 1], ['Toronto|Ontario|CA|43.7|-79.4', 2], ['London|England|GB|51.5|-.1', 2]];
  const src = [['Instagram', 31], ['TikTok', 17], ['YouTube', 8], ['Facebook', 11], ['LinkedIn', 13], ['Direct', 14], ['Search', 9], ['Other site', 3]];
  const acts = [['Book a call button', .11], ['Book Gloria button', .1], ['Collaborate menu', .19], ['Hire menu', .15], ['Booking request sent', .03], ['Influential Women badge', .06], ['Generation USA badge', .05], ['Claude 101 badge', .04], ['Access AI Solutions link', .07], ['Logo', .02]];
  const today = iso(new Date()), out = [];
  for (let i = 179; i >= 0; i--) {
    const day = shift(today, -i), wave = 1 + .35 * Math.sin(i / 4.1) + .2 * Math.sin(i / 1.7) + (i % 23 === 5 ? 1.3 : 0);
    for (let n = Math.round((9 + (180 - i) / 11) * wave * (.75 + r() * .5)); n > 0; n--) {
      const [city, region, country, lat, lon] = pick(places).split('|'), source = pick(src), mob = SOCIAL.includes(source) && source !== 'LinkedIn';
      out.push({ day, device: pick(mob ? [['Phone', 80], ['Tablet', 7], ['Laptop', 9], ['Desktop', 4]] : [['Phone', 38], ['Tablet', 7], ['Laptop', 37], ['Desktop', 18]]), source, city, region, country, lat: +lat, lon: +lon, clicks: acts.filter(a => r() < a[1]).map(a => [a[0], 1]) });
      const v = out[out.length - 1]; v.secs = Math.round(Math.exp(2.6 + r() * 1.3 + r() * 1.3 + v.clicks.length * .55));
    }
  }
  return tidy({ today, visits: out, cities: history(out) });
}

const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
async function call(path, options = {}) {
  const r = await fetch(API + path, { ...options, signal: AbortSignal.timeout(20000) }), j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.error || 'The server had a problem.'), { status: r.status }); return j;
}
async function signIn(password) { store.set('eg-token', (await call('/login', { method: 'POST', body: JSON.stringify({ password }) })).token); store.set('eg-owner', '1'); }
async function loadVisits() {
  if (!API) return sampleVisits();
  const j = await call('/visits?days=180', { headers: { Authorization: 'Bearer ' + (store.get('eg-token') || '') } }); store.set('eg-owner', '1'); // signed in, so this browser is Gloria's
  const by = new Map(j.visits.map(v => [v.id, Object.assign(v, { clicks: [] })])); j.clicks.forEach(c => by.get(c.visit)?.clicks.push([c.label, c.n]));
  return tidy({ today: j.today, visits: j.visits.reverse(), cities: j.cities }); // oldest first
}

// All-time totals for each city. Live numbers come ready-made from the server.
function history(visits) {
  const m = new Map(); visits.forEach(v => { const k = [v.city, v.region, v.country].join('|'), c = m.get(k) || { city: v.city, region: v.region, country: v.country, lat: v.lat, lon: v.lon, n: 0, clicks: 0, since: v.day }; c.n++; v.clicks.forEach(x => { c.clicks += x[1]; }); m.set(k, c); });
  return [...m.values()];
}
// Organic: people who typed the address, used a bookmark or found the site through a search engine.
function tidy(d) { d.visits.forEach(v => { v.how = v.source; if (v.source === 'Direct' || v.source === 'Search') v.source = 'Organic'; }); return d; }
const tally = (rows, key) => { const m = new Map(); rows.forEach(r => { const k = key(r); if (k) m.set(k, (m.get(k) || 0) + 1); }); return m; };
// One period, after the active filter, plus the same length of time just before it.
function summarize(data, days, filter) {
  const keep = v => !filter || (filter.by === 'state' ? v.country === 'US' && v.region === filter.value : v[filter.by] === filter.value);
  const from = shift(data.today, 1 - days), before = shift(from, -days), all = data.visits.filter(keep);
  const now = all.filter(v => v.day >= from && v.day <= data.today), then = all.filter(v => v.day >= before && v.day < from).length;
  const perDay = tally(now, v => v.day), clicks = new Map(); now.forEach(v => v.clicks.forEach(([l, n]) => clicks.set(l, (clicks.get(l) || 0) + n)));
  const cities = new Map(); now.forEach(v => { if (!v.city) return; const k = [v.city, v.region, v.country].join('|'), c = cities.get(k) || { ...v, n: 0 }; c.n++; cities.set(k, c); });
  return { total: now.length, then, days: Array.from({ length: days }, (_, i) => { const d = shift(from, i); return [d, perDay.get(d) || 0]; }),
    clicks: [...clicks].sort((a, b) => b[1] - a[1]), cities: [...cities.values()].sort((a, b) => b.n - a.n),
    states: tally(now, v => v.country === 'US' && v.region), people: [...now].reverse(), secs: now.reduce((n, v) => n + (v.secs || 0), 0), stays: STAYS.map(([l, top], i) => [l, now.filter(v => (v.secs || 0) < top && (v.secs || 0) >= (i ? STAYS[i - 1][1] : 0)).length]),
    countries: tally(now, v => v.country), how: tally(now, v => v.source === 'Organic' && v.how), device: tally(now, v => v.device), source: tally(now, v => v.source), abroad: now.filter(v => v.country && v.country !== 'US').length };
}
