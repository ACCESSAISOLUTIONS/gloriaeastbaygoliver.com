// Puts the numbers on the page: filters, charts, labels and the table.
{
const $ = id => document.getElementById(id), num = n => n.toLocaleString('en-US'), pct = (n, t) => t ? Math.round(n / t * 100) + '%' : '0%';
const make = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const NS = 'http://www.w3.org/2000/svg', svg = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text != null) e.textContent = text; return e; };
const nice = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
const stateName = id => STATES.find(s => s[0] === id)?.[1] || id;
const saved = +store.get('eg-days'), motion = $('motion');
let data, days = [7, 30, 90].includes(saved) ? saved : 30, filter = null, sum, map, devices, social;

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
  $('total').textContent = num(sum.total);
  const diff = sum.total - sum.then, first = data.visits.reduce((a, v) => v.day < a ? v.day : a, data.today), whole = first <= shift(data.today, 1 - 2 * days);
  $('change').textContent = !whole || !sum.then ? `in the last ${days} days` : diff ? `${Math.abs(Math.round(diff / sum.then * 100))}% ${diff > 0 ? 'more' : 'fewer'} than the ${days} days before` : `Same as the ${days} days before`;
  $('cities').replaceChildren(...sum.cities.slice(0, 5).map(c => { const li = make('li', `${c.city}, ${c.country === 'US' ? c.region : c.country}`); li.append(make('b', num(c.n))); return li; }));
  $('abroad').textContent = sum.abroad ? `${num(sum.abroad)} from outside the U.S.` : '';
  $('showing').textContent = filter ? `Showing only ${filter.by === 'state' ? 'visitors from ' + stateName(filter.value) : filter.by === 'device' ? filter.value.toLowerCase() + ' visitors' : filter.value === 'Direct' ? 'visitors who came directly' : 'visitors from ' + ({ Search: 'search engines', 'Other site': 'other sites' }[filter.value] || filter.value)}.` : 'Tap a state, a device or a social site to filter the whole page.';
  $('clear').hidden = !filter;
  labelRow($('device-labels'), DEVICES, 'device', n => pct(sum.device.get(n) || 0, sum.total));
  labelRow($('social-labels'), SOCIAL, 'source', n => num(sum.source.get(n) || 0));
  labelRow($('else'), ELSEWHERE, 'source', n => num(sum.source.get(n) || 0) + ' ');
  const most = sum.clicks[0]?.[1] || 1;
  $('clicks').replaceChildren(...(sum.clicks.length ? sum.clicks.map(([l, n]) => { const li = make('li'), t = make('div', l), i = make('i'), u = make('u'); t.append(make('b', num(n))); u.style.width = n / most * 100 + '%'; i.append(u); li.append(t, i); return li; }) : [make('li', 'No clicks in this period yet.')]));
  drawLine();
  const table = (name, rows) => { const t = make('table'), b = make('tbody'); t.append(make('caption', name), b); rows.forEach(r => { const tr = make('tr'); tr.append(make('td', r[0]), make('td', num(r[1]))); b.append(tr); }); return t; }, sorted = m => [...m].sort((a, b) => b[1] - a[1]);
  $('tables').replaceChildren(table('Cities', sum.cities.map(c => [`${c.city}, ${c.country === 'US' ? c.region : c.region + ', ' + c.country}`, c.n])), table('States', sorted(sum.states).map(([s, n]) => [stateName(s), n])), table('Devices', DEVICES.map(d => [d, sum.device.get(d) || 0])), table('Came from', [...SOCIAL, ...ELSEWHERE].map(d => [d, sum.source.get(d) || 0])), table('Clicks', sum.clicks), table('Days', [...sum.days].reverse().map(([d, n]) => [nice(d), n])));
  map?.set(sum, only('state')); devices?.set(sum, only('device')); social?.set(sum, only('source'));
}

document.querySelectorAll('[data-days]').forEach(b => b.onclick = () => { days = +b.dataset.days; store.set('eg-days', days); show(); });
$('clear').onclick = () => { filter = null; show(); };
const setMotion = () => { motion.textContent = paused ? 'Play motion' : 'Pause motion'; document.body.classList.toggle('still', paused); }; setMotion();
motion.onclick = () => { paused = !paused; setMotion(); };
$('out').onclick = () => { store.set('eg-token', null); location.reload(); };
SOCIAL.forEach(n => { const url = `https://www.gloriaeastbaygoliver.com/?from=${n.toLowerCase()}`, li = make('li'), s = make('span'), b = make('button', 'Copy'); b.type = 'button'; b.setAttribute('aria-label', `Copy the ${n} link`); s.append(make('b', n), url.replace('https://', '')); b.onclick = async () => { try { await navigator.clipboard.writeText(url); b.textContent = 'Copied'; } catch { b.textContent = 'Select it'; getSelection().selectAllChildren(s); } setTimeout(() => { b.textContent = 'Copy'; }, 1800); }; li.append(s, b); $('links').append(li); });
// Panels lean gently toward the pointer
if (matchMedia('(hover:hover)').matches) document.querySelectorAll('.plate').forEach(p => { p.addEventListener('pointermove', e => { if (paused) return; const r = p.getBoundingClientRect(); p.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 1.6 + 'deg'); p.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 1.2 + 'deg'); }); p.addEventListener('pointerleave', () => { p.style.removeProperty('--rx'); p.style.removeProperty('--ry'); }); });

async function start() {
  try { data = await loadVisits(); } catch (e) { $('busy').hidden = true; $('login').hidden = false; $('wrong').textContent = e.status === 401 ? '' : 'Your visitors could not be loaded. Check your connection and try again.'; return; }
  $('busy').hidden = $('login').hidden = true; document.querySelector('main').hidden = $('ranges').hidden = false; $('note').hidden = !!API; $('out').hidden = !API;
  if (!map) { try { map = mapScene($('map'), $('names')); devices = deviceScene($('devices')); social = socialScene($('social')); map.pick = s => choose('state', s); devices.pick = d => choose('device', d); social.pick = n => choose('source', n); requestAnimationFrame(loop); } catch (e) { console.error(e); } }
  show(); new ResizeObserver(drawLine).observe($('line'));
}
$('login').onsubmit = async e => { e.preventDefault(); $('wrong').textContent = ''; try { await signIn($('password').value); $('password').value = ''; await start(); } catch (x) { $('wrong').textContent = x.status ? x.message : 'Could not connect. Try again.'; } };
start();
if (API) setInterval(async () => { if (data && !document.hidden) try { data = await loadVisits(); show(); } catch {} }, 60000);
}
