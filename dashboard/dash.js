// Puts the numbers on the page: filters, charts, labels and the table.
{
const $ = id => document.getElementById(id), num = n => n.toLocaleString('en-US'), pct = (n, t) => t ? Math.round(n / t * 100) + '%' : '0%';
const make = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const NS = 'http://www.w3.org/2000/svg', svg = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text != null) e.textContent = text; return e; };
const nice = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
const stateName = id => STATES.find(s => s[0] === id)?.[1] || id;
const saved = +store.get('eg-days'), motion = $('motion');
let data, days = [7, 30, 90].includes(saved) ? saved : 30, filter = null, sum, map, globe, devices, social, view = null, rows = 8, zoom = null, talking = null;
const land = new Intl.DisplayNames(['en'], { type: 'region' }), countryName = c => { try { return land.of(c); } catch { return c; } };
const time = s => s < 60 ? `${Math.round(s)}s` : s < 3600 ? `${Math.floor(s / 60)}m ${Math.round(s % 60) % 60}s` : `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m`;
const placeOf = v => v.city ? `${v.city}, ${v.country === 'US' ? v.region : countryName(v.country)}` : v.country ? countryName(v.country) : 'Unknown place';

const choose = (by, value) => { filter = filter?.by === by && filter.value === value ? null : { by, value }; show(); };
const only = by => filter?.by === by ? filter.value : null;
function labelRow(box, names, by, value) { // keeps the buttons in place so keyboard focus survives a redraw
  if (!box.children.length) names.forEach(n => { const b = make('button'); b.type = 'button'; b.append(make('b'), n); b.onclick = () => choose(by, n); box.append(b); });
  names.forEach((n, i) => { box.children[i].firstChild.textContent = value(n); box.children[i].setAttribute('aria-pressed', only(by) === n); });
}

function drawLine() {
  const el = $('line'), W = el.clientWidth, H = 270, L = 34, R = 14, T = 16, B = 30, d = sum.days; if (!W) return;
  const raw = Math.max(4, ...d.map(x => x[1])), step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 1e4].find(s => raw / s <= 4) || Math.ceil(raw / 4), top = Math.ceil(raw / step) * step;
  const x = i => L + i / Math.max(1, d.length - 1) * (W - L - R), y = v => T + (1 - v / top) * (H - T - B), path = 'M' + d.map((p, i) => x(i).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join('L');
  const grad = svg('linearGradient', { id: 'wash', x2: 0, y2: 1 }); grad.append(svg('stop', { 'stop-color': '#f3c469', 'stop-opacity': .3 }), svg('stop', { offset: 1, 'stop-color': '#f3c469', 'stop-opacity': 0 }));
  el.replaceChildren(grad); for (let v = 0; v <= top; v += step) el.append(svg('line', { class: 'grid', x1: L, x2: W - R, y1: y(v), y2: y(v) }), svg('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, num(v)));
  const n = Math.min(d.length, W < 500 ? 4 : 7); for (let k = 0; k < n; k++) { const i = Math.round(k / (n - 1) * (d.length - 1)); el.append(svg('text', { x: x(i), y: H - 6, 'text-anchor': k === 0 ? 'start' : k === n - 1 ? 'end' : 'middle' }, nice(d[i][0]))); }
  el.append(svg('path', { class: 'wash', d: `${path}L${x(d.length - 1)} ${y(0)}L${L} ${y(0)}Z` }), ...['a', 'b', 'c', 'spark'].map(c => svg('path', { class: c, d: path, ...(c === 'spark' && { pathLength: 100 }) })));
  const cross = svg('line', { class: 'cross', y1: T, y2: H - B, visibility: 'hidden' }), halo = svg('circle', { class: 'halo', r: 11 }), dot = svg('circle', { class: 'dot', r: 5 }), tip = $('tip'); el.append(cross, halo, dot);
  const at = i => { for (const c of [halo, dot]) { c.setAttribute('cx', x(i)); c.setAttribute('cy', y(d[i][1])); } };
  const leave = () => { at(d.length - 1); cross.setAttribute('visibility', 'hidden'); tip.hidden = true; }; leave();
  el.onpointermove = e => { const i = Math.max(0, Math.min(d.length - 1, Math.round((e.clientX - el.getBoundingClientRect().left - L) / (W - L - R) * (d.length - 1)))); at(i); cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    tip.replaceChildren(make('b', num(d[i][1])), nice(d[i][0])); tip.hidden = false; tip.style.transform = `translateX(${Math.max(0, Math.min(W - tip.offsetWidth, x(i) + (x(i) > W / 2 ? -tip.offsetWidth - 14 : 14)))}px)`; };
  el.onpointerleave = leave;
}

function show() {
  sum = summarize(data, days, filter);
  document.querySelectorAll('[data-days]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.days === days));
  // Anyone from outside the U.S. in this period turns the map into a globe
  const abroad = summarize(data, days, null).abroad > 0, round = abroad && view !== 'map';
  if (zoom && zoom.on !== (round ? globe : map)) zoomOut();
  document.querySelectorAll('.when').forEach(e => { e.textContent = `Last ${days} days`; });
  $('total').textContent = num(sum.total);
  const diff = sum.total - sum.then, first = data.visits.reduce((a, v) => v.day < a ? v.day : a, data.today), whole = first <= shift(data.today, 1 - 2 * days);
  $('change').textContent = !whole || !sum.then ? '' : diff ? `${Math.abs(Math.round(diff / sum.then * 100))}% ${diff > 0 ? 'more' : 'fewer'} than the ${days} days before` : `Same as the ${days} days before`;
  $('cities').replaceChildren(...sum.cities.slice(0, 5).map(c => { const li = make('li'), b = make('button', placeOf(c)); b.type = 'button'; b.append(make('b', num(c.n))); b.onclick = () => { zoomTo(c); talk(c); }; li.append(b); return li; }));
  $('abroad').textContent = sum.abroad ? `${num(sum.abroad)} from outside the U.S.` : '';
  const what = filter && { state: () => 'visitors from ' + stateName(filter.value), country: () => 'visitors from ' + countryName(filter.value), device: () => filter.value.toLowerCase() + ' visitors', source: () => filter.value === 'Organic' ? 'organic visitors' : 'visitors from ' + filter.value }[filter.by]();
  $('showing').textContent = filter ? `Showing only ${what}.` : 'Click the ' + (round ? 'globe' : 'map') + ' to zoom in. Tap a device or a social site to filter the whole page.';
  $('clear').hidden = !filter;
  labelRow($('device-labels'), DEVICES, 'device', n => pct(sum.device.get(n) || 0, sum.total));
  labelRow($('social-labels'), SOURCES, 'source', n => num(sum.source.get(n) || 0));
  const other = sum.source.get('Other site') || 0, typed = sum.how.get('Direct') || 0, found = sum.how.get('Search') || 0;
  $('how').textContent = `${num(found)} came from a search and ${num(typed)} came straight to the site.` + (other ? ` ${num(other)} more came from links on other websites.` : '');
  $('average').textContent = sum.total ? time(sum.secs / sum.total) : '0s';
  const tall = Math.max(1, ...sum.stays.map(x => x[1]));
  $('stays').replaceChildren(...sum.stays.map(([l, n]) => { const d = make('div'), s = make('span'), i = make('i'); i.style.height = n / tall * 100 + '%'; s.append(i); d.append(make('b', num(n)), s, l); return d; }));
  const seen = sum.people.slice(0, rows), longest = Math.max(1, ...seen.map(v => v.secs || 0));
  $('people').replaceChildren(...(seen.length ? seen.map(v => { const li = make('li'), d = make('div', placeOf(v)), i = make('i'), u = make('u'); d.append(make('small', `${v.day === data.today ? 'Today' : nice(v.day)}, ${v.device.toLowerCase()}, ${v.source}`)); u.style.width = (v.secs || 0) / longest * 100 + '%'; i.append(u); li.append(d, i, make('b', time(v.secs || 0))); return li; }) : [make('li', 'No visitors in this period yet.', 'none')]));
  $('more').hidden = rows >= sum.people.length;
  const most = sum.clicks[0]?.[1] || 1;
  $('clicks').replaceChildren(...(sum.clicks.length ? sum.clicks.map(([l, n]) => { const li = make('li'), t = make('div', l), i = make('i'), u = make('u'); t.append(make('b', num(n))); u.style.width = n / most * 100 + '%'; i.append(u); li.append(t, i); return li; }) : [make('li', 'No clicks in this period yet.')]));
  drawLine();
  const sorted = m => [...m].filter(x => x[1]).sort((a, b) => b[1] - a[1]), clicked = sum.clicks.reduce((n, c) => n + c[1], 0), got = l => sum.clicks.find(c => c[0] === l)?.[1] || 0;
  $('period').textContent = 'Totals and top 10s' + (filter ? `, ${what} only.` : ' for every category.');
  $('sums').replaceChildren(...[['Visitors', num(sum.total)], ['Total time on site', time(sum.secs)], ['Average time', sum.total ? time(sum.secs / sum.total) : '0s'], ['Clicks', num(clicked)], ['From social media', num(SOCIAL.reduce((n, x) => n + (sum.source.get(x) || 0), 0))], ['Organic', num(sum.source.get('Organic') || 0)], ['Booking requests sent', num(got('Booking request sent'))], ['Book a call clicks', num(got('Book a call button'))]].map(([l, v]) => { const d = make('div'); d.append(make('dt', l), make('dd', v)); return d; }));
  const top = (name, list, show = num) => { const p = make('div', null, 'plate'), o = make('ol'), high = Math.max(1, ...list.map(x => x[1])); list.slice(0, 10).forEach(([l, n]) => { const li = make('li'), d = make('div', l), i = make('i'); d.append(make('b', show(n))); i.style.width = n / high * 100 + '%'; li.append(d, i); o.append(li); }); p.append(make('h3', name), list.length ? o : make('p', 'Nothing in this period yet.', 'none')); return p; };
  $('tops').replaceChildren(top('Cities', sum.cities.map(c => [placeOf(c), c.n])), top('States', sorted(sum.states).map(([x, n]) => [stateName(x), n])), top('Countries', sorted(sum.countries).map(([x, n]) => [countryName(x), n])),
    top('Busiest days', sum.days.filter(d => d[1]).sort((a, b) => b[1] - a[1]).map(([d, n]) => [nice(d), n])), top('Longest visits', [...sum.people].filter(v => v.secs).sort((a, b) => b.secs - a.secs).slice(0, 10).map(v => [`${placeOf(v)}, ${nice(v.day)}`, v.secs]), time), top('Time on site', sum.stays.filter(x => x[1])),
    top('Devices', sorted(sum.device)), top('Social media and organic', sorted(sum.source)), top('Clicks', sum.clicks));
  $('map').parentNode.hidden = round; $('globe').parentNode.hidden = !round; $('flip').hidden = !abroad; $('flip').textContent = round ? 'See the U.S. map' : 'See the globe';
  map?.set(sum, only('state')); globe?.set(sum, only('country')); devices?.set(sum, only('device')); social?.set(sum, only('source'));
}

document.querySelectorAll('[data-days]').forEach(b => b.onclick = () => { days = +b.dataset.days; store.set('eg-days', days); show(); });
$('more').onclick = () => { rows += 12; show(); };
// Zooming in: one state, or one country outside the U.S. Clicking a city there opens its all-time totals.
const sameArea = (c, z) => c.country === z.country && (c.country !== 'US' || c.region === z.region), areaName = z => z.country === 'US' ? stateName(z.region) : countryName(z.country), bubble = $('bubble');
function zoomTo(p) {
  const on = $('globe').parentNode.hidden ? map : globe; if (!on || !p.country || (on === map && p.country !== 'US') || (p.country === 'US' && !STATES.some(s => s[0] === p.region))) return;
  if (zoom && sameArea(p, zoom)) return;
  const cities = data.cities.filter(c => sameArea(c, p)).sort((a, b) => b.n - a.n), z = { country: p.country, region: p.region, lat: p.city || !cities[0] ? p.lat : cities[0].lat, lon: p.city || !cities[0] ? p.lon : cities[0].lon, cities };
  hush(); zoom = { ...z, on }; on.zoom(z); $('near').hidden = false; $('near-name').textContent = areaName(p);
  $('near-help').textContent = cities.length ? 'Click a city to see its totals.' : 'No visitors from here yet.'; $('near-only').textContent = `Filter page to ${areaName(p)}`; $('near-only').hidden = !cities.length;
}
function zoomOut() { hush(); zoom?.on.zoom(null); zoom = null; $('near').hidden = true; }
function hush() { talking = null; bubble.hidden = true; }
function talk(c) {
  const t = data.cities.find(x => x.city === c.city && sameArea(x, c)); if (!t || !zoom) return; talking = t;
  const b = bubble.querySelectorAll('b'), w = bubble.querySelectorAll('span'); bubble.querySelector('h3').textContent = `${t.city}, ${areaName(t)}`;
  b[0].textContent = num(t.n); w[0].textContent = t.n === 1 ? 'visitor in total' : 'visitors in total'; b[1].textContent = num(t.clicks); w[1].textContent = t.clicks === 1 ? 'click in total' : 'clicks in total';
  bubble.querySelector('small').textContent = `Since the first visit on ${nice(t.since)}, ${t.since.slice(0, 4)}`; bubble.hidden = false; follow();
}
// Keeps the bubble's tail on its city while the globe moves
function follow() {
  if (!talking || !zoom) return; const u = zoom.on.beams.find(b => b.userData.city?.city === talking.city)?.userData; if (!u) return;
  const box = zoom.on.canvas.getBoundingClientRect(), home = bubble.offsetParent.getBoundingClientRect(), w = bubble.offsetWidth, h = bubble.offsetHeight, x = Math.max(0, Math.min(box.width, u.sx || 0)) + box.left - home.left, y = (u.sy || 0) + box.top - home.top;
  const mid = Math.max(w / 2 + 4, Math.min(home.width - w / 2 - 4, x)), under = y - h - 24 < 0; bubble.classList.toggle('under', under); bubble.style.setProperty('--tail', Math.max(-w / 2 + 24, Math.min(w / 2 - 24, x - mid)) + 'px');
  bubble.style.transform = `translate(${mid - w / 2}px,${under ? y + 20 : y - h - 20}px)`;
}
bubble.querySelector('button').onclick = hush; $('zoom-out').onclick = zoomOut;
$('near-only').onclick = () => { const z = zoom; choose(z.country === 'US' ? 'state' : 'country', z.country === 'US' ? z.region : z.country); };
addEventListener('keydown', e => { if (e.key === 'Escape') talking ? hush() : zoomOut(); });
$('flip').onclick = () => { view = $('globe').parentNode.hidden ? 'globe' : 'map'; if (filter && /state|country/.test(filter.by)) filter = null; show(); };
$('clear').onclick = () => { filter = null; show(); };
const setMotion = () => { motion.textContent = paused ? 'Play motion' : 'Pause motion'; document.body.classList.toggle('still', paused); }; setMotion();
motion.onclick = () => { paused = !paused; setMotion(); };
$('out').onclick = () => { store.set('eg-token', null); location.reload(); };
SOCIAL.forEach(n => { const url = `https://www.gloriaeastbaygoliver.com/?from=${n.toLowerCase()}`, li = make('li'), s = make('span'), b = make('button', 'Copy'); b.type = 'button'; b.setAttribute('aria-label', `Copy the ${n} link`); s.append(make('b', n), url.replace('https://', '')); b.onclick = async () => { try { await navigator.clipboard.writeText(url); b.textContent = 'Copied'; } catch { b.textContent = 'Select it'; getSelection().selectAllChildren(s); } setTimeout(() => { b.textContent = 'Copy'; }, 1800); }; li.append(s, b); $('links').append(li); });
// Panels lean gently toward the pointer
if (matchMedia('(hover:hover)').matches) document.querySelectorAll('.plate').forEach(p => { p.addEventListener('pointermove', e => { if (paused) return; const r = p.getBoundingClientRect(); p.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 1.6 + 'deg'); p.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 1.2 + 'deg'); }); p.addEventListener('pointerleave', () => { p.style.removeProperty('--rx'); p.style.removeProperty('--ry'); }); });

// Menu: mark the section in view
const menu = [...document.querySelectorAll('#menu a')], mark = () => { const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4; let on = menu[0]; menu.forEach(a => { if (document.querySelector(a.hash).getBoundingClientRect().top < innerHeight * .4) on = a; }); if (end) on = menu[menu.length - 1]; menu.forEach(a => a === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); };
addEventListener('scroll', mark, { passive: true });

async function start() {
  try { data = await loadVisits(); } catch (e) { $('busy').hidden = true; $('login').hidden = false; $('wrong').textContent = e.status === 401 ? '' : 'Your visitors could not be loaded. Check your connection and try again.'; return; }
  $('busy').hidden = $('login').hidden = true; document.querySelector('main').hidden = $('ranges').hidden = $('menu').hidden = false; $('note').hidden = !!API; $('out').hidden = !API;
  if (!map) { try { map = mapScene($('map'), $('names')); globe = globeScene($('globe'), $('globe-names')); devices = deviceScene($('device-scene')); social = socialScene($('social')); for (const s of [map, globe]) { s.moved = follow; s.tap = (city, place) => { if (city && zoom && sameArea(city, zoom)) talk(city); else zoomTo(city || place); }; } devices.pick = d => choose('device', d); social.pick = n => choose('source', n); requestAnimationFrame(loop); } catch (e) { console.error(e); } }
  show(); mark(); new ResizeObserver(drawLine).observe($('line'));
}
$('login').onsubmit = async e => { e.preventDefault(); $('wrong').textContent = ''; try { await signIn($('password').value); $('password').value = ''; await start(); } catch (x) { $('wrong').textContent = x.status ? x.message : 'Could not connect. Try again.'; } };
start();
if (API) setInterval(async () => { if (data && !document.hidden) try { data = await loadVisits(); show(); } catch {} }, 600000);
}
