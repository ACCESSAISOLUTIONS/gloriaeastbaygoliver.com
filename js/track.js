// Counts visits and clicks for Gloria's private dashboard.
// No cookies, no names, no IP addresses kept. The server only stores a daily code that can't be traced back.
{
const COLLECT = 'https://eastbayg-visitors.accessaisolutions.workers.dev'; // the Cloudflare Worker's address (empty: tracking is off)
const own = () => { try { return localStorage.getItem('eg-owner') === '1'; } catch { return false; } }; // set by signing in to the dashboard
const send = body => { try { fetch(COLLECT + '/collect', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }).catch(() => {}); } catch {} };

// Which site the visitor came from. Tagged links (?from=instagram) are the most reliable, then the app, then the referring page.
const SITES = [['Instagram', /instagram/], ['TikTok', /tiktok/], ['YouTube', /youtu\.?be/], ['Facebook', /facebook|(^|\.)fb\.(com|me)$|^fb$|messenger/], ['LinkedIn', /linkedin|lnkd\.in/]];
const named = text => SITES.find(([, r]) => r.test(text))?.[0];
function source() {
  const q = new URLSearchParams(location.search), ua = navigator.userAgent;
  const tag = named((q.get('from') || q.get('utm_source') || '').toLowerCase()); if (tag) return tag;
  if (/Instagram/.test(ua)) return 'Instagram';
  if (/musical_ly|BytedanceWebview|TikTok|trill_/i.test(ua)) return 'TikTok';
  if (/LinkedInApp/.test(ua)) return 'LinkedIn';
  if (/FBAN|FBAV|FB_IAB/.test(ua)) return 'Facebook';
  let host = ''; try { host = new URL(document.referrer).host.toLowerCase(); } catch {}
  if (!host || host === location.host) return q.has('igsh') || q.has('igshid') ? 'Instagram' : q.has('ttclid') ? 'TikTok' : 'Direct';
  return named(host) || (/(^|\.)(google|bing|duckduckgo|yahoo|ecosia|brave)\./.test(host) ? 'Search' : 'Other site');
}

// Phones and tablets identify themselves. Browsers never say "laptop" or "desktop", so that split is a best estimate.
async function device() {
  const ua = navigator.userAgent, touch = navigator.maxTouchPoints > 1;
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Macintosh/.test(ua) && touch) || (/Android/.test(ua) && !/Mobile/.test(ua))) return 'Tablet';
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'Phone';
  if (touch || /CrOS/.test(ua)) return 'Laptop';
  try { const b = await Promise.race([navigator.getBattery(), new Promise(r => setTimeout(r, 400))]); if (b && (!b.charging || b.level < 1)) return 'Laptop'; } catch {}
  const w = Math.max(screen.width, screen.height), h = Math.min(screen.width, screen.height);
  if (/Macintosh/.test(ua)) return w <= 1800 && w / h < 1.7 ? 'Laptop' : 'Desktop'; // MacBook screens are 16:10 or taller
  return w <= 1536 ? 'Laptop' : 'Desktop';
}

const label = a => a.closest('nav') ? a.textContent.trim() + ' menu'
  : /book\.html/.test(a.href) ? 'Book Gloria button' : /cal\.com/.test(a.href) ? 'Book a call button'
  : /influentialwomen/.test(a.href) ? 'Influential Women badge' : /linkedin/.test(a.href) ? 'Generation USA badge'
  : /academy\.claude/.test(a.href) ? 'Claude 101 badge' : /accessaisolutions\.io/.test(a.href) ? 'Access AI Solutions link' : 'Logo';

if (COLLECT && !own() && !navigator.webdriver) {
  const from = source(); device().then(d => send({ t: 'visit', device: d, source: from }));
  addEventListener('click', e => { const a = e.target.closest?.('a[href]'); if (a) send({ t: 'click', label: label(a) }); }, true);
  // Time on the site: only while the page is actually in view
  let since = document.hidden ? 0 : Date.now();
  const spent = () => { if (!since) return; const secs = Math.round((Date.now() - since) / 1000); if (secs < 1) return; since = Date.now(); send({ t: 'time', secs: Math.min(secs, 90) }); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { spent(); since = 0; } else since = Date.now(); });
  addEventListener('pagehide', spent); setTimeout(spent, 10000); setInterval(spent, 60000);
  const form = document.getElementById('request'); // booking page
  if (form) new MutationObserver((_, o) => { if (form.classList.contains('sent')) { o.disconnect(); send({ t: 'click', label: 'Booking request sent' }); } }).observe(form, { attributes: true, attributeFilter: ['class'] });
}
}
