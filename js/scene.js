// 3D objects for the page. Each <i class="o" data-o="name"> in the HTML is a
// placeholder; one WebGL canvas draws the matching object exactly on top of it.
{
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const root = document.documentElement, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const T = window.THREE, cv = document.getElementById('gl');
let paused = calm, time = 0, last = 0, mx = 0, my = 0, tx = 0, ty = 0, draw3d = null;

/* ---------- the 3D objects ---------- */
function studio(r) {
  const s = new T.Scene(), box = new T.BoxGeometry(1, 1, 1);
  const add = (c, k, x, y, z, w, h, d) => {
    const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }));
    m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m);
  };
  add('#3a2f26', 1, 0, 0, 0, 20, 20, 20);
  add('#fff4e0', 9, -7, 5, 4, .3, 7, 5);
  add('#ffffff', 7, 0, 9, 0, 8, .3, 6);
  add('#ffd9a0', 5, 8, 0, 3, .3, 9, 2);
  add('#fff', 4, 1, -2, 9, 1.2, 8, .3);
  const g = new T.PMREMGenerator(r), t = g.fromScene(s, .03).texture; g.dispose(); return t;
}

function build() {
  const std = (color, metalness, roughness, o) => new T.MeshStandardMaterial({ color, metalness, roughness, ...o });
  const gold = std('#e0a850', 1, .2), satin = std('#cf9a48', 1, .4), black = std('#17130f', .35, .3), ivory = std('#f3ead9', 0, .4);
  const mesh = (g, m, p = [0, 0, 0], r = [0, 0, 0]) => { const o = new T.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); return o; };
  const group = (...k) => { const g = new T.Group(); g.add(...k); return g; };
  const cyl = (a, b, h, n = 64) => new T.CylinderGeometry(a, b, h, n);
  const lathe = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 64);
  const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  const P = Math.PI;

  const chrome = std('#d5d8e0', 1, .12);

  return {
    orb() { // slow liquid black sphere
      const g = new T.SphereGeometry(.4, 110, 80), p = g.attributes.position, b = p.array.slice(), n = g.attributes.normal, bn = n.array.slice();
      const o = mesh(g, std('#0d0c10', .9, .16));
      return { o: group(o), f(t) {
        for (let i = 0; i < b.length; i += 3) { const x = b[i] * 5, y = b[i + 1] * 5, z = b[i + 2] * 5; // height field and its gradient, so highlights stay smooth
          const h = 1 + .075 * Math.sin(x + t * .8) + .07 * Math.sin(y * 1.3 - t * .6) + .06 * Math.sin(z * 1.2 + x * .7 + t * .5);
          const gx = .375 * Math.cos(x + t * .8) + .21 * Math.cos(z * 1.2 + x * .7 + t * .5), gy = .455 * Math.cos(y * 1.3 - t * .6), gz = .36 * Math.cos(z * 1.2 + x * .7 + t * .5);
          p.array[i] = b[i] * h; p.array[i + 1] = b[i + 1] * h; p.array[i + 2] = b[i + 2] * h;
          const nx = bn[i], ny = bn[i + 1], nz = bn[i + 2], d = gx * nx + gy * ny + gz * nz; let X = nx - .4 * (gx - d * nx), Y = ny - .4 * (gy - d * ny), Z = nz - .4 * (gz - d * nz); const l = Math.hypot(X, Y, Z);
          n.array[i] = X / l; n.array[i + 1] = Y / l; n.array[i + 2] = Z / l; }
        p.needsUpdate = n.needsUpdate = true; o.rotation.y = t * .1; } };
    },

    pole() { // barber pole
      const s = tex(256, 512, (c, w, h) => { c.fillStyle = '#f5eee2'; c.fillRect(0, 0, w, h);
        for (let i = -4; i < 8; i++) { c.fillStyle = i % 2 ? '#17130f' : '#c99b4e'; c.beginPath(); const y = i * 128; c.moveTo(0, y); c.lineTo(w, y - 256); c.lineTo(w, y - 192); c.lineTo(0, y + 64); c.fill(); } });
      s.wrapS = s.wrapT = T.RepeatWrapping;
      const cap = k => group(mesh(cyl(.2, .2, .07), gold, [0, .3 * k, 0]), mesh(cyl(.165, .165, .06), satin, [0, .36 * k, 0]), mesh(new T.SphereGeometry(.13, 48, 32), gold, [0, .43 * k, 0]));
      const o = group(mesh(cyl(.15, .15, .56), std('#fff', 0, .18, { map: s })), cap(1), cap(-1)); o.scale.setScalar(.92);
      return { o: group(o), f(t) { s.offset.y = -t * .12; o.rotation.set(.12, t * .3, -.22 + .05 * Math.sin(t)); } };
    },
    cap() { // graduation cap
      const pts = [[0, 0, 0], [.3, .012, .3], [.4, 0, .4], [.44, -.12, .44], [.44, -.2, .44]].map(p => new T.Vector3(...p));
      const cloth = std('#120e0b', 0, .75, { envMapIntensity: .35 });
      const o = group(mesh(new T.BoxGeometry(.86, .035, .86), cloth), mesh(new T.BoxGeometry(.88, .012, .88), gold, [0, -.02, 0]), mesh(cyl(.27, .3, .22), cloth, [0, -.13, 0]), mesh(new T.TorusGeometry(.298, .012, 12, 64), gold, [0, -.235, 0], [P / 2, 0, 0]),
        mesh(cyl(.035, .035, .03), gold, [0, .03, 0]), mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, .011, 10), gold, [0, .035, 0]), mesh(cyl(.02, .045, .2), satin, [.44, -.25, .44]), mesh(new T.SphereGeometry(.03, 24, 16), gold, [.44, -.15, .44]));
      return { o: group(o), f(t) { o.rotation.set(.5, t * .45, 0); o.position.y = .1 + .05 * Math.sin(t * 1.3); } };
    },
    mind() { // connected network
      const g = new T.IcosahedronGeometry(.42, 0), a = g.attributes.position, pts = [], o = group(mesh(new T.IcosahedronGeometry(.2, 5), black));
      for (let i = 0; i < a.count; i++) { const p = new T.Vector3().fromBufferAttribute(a, i); if (!pts.some(q => q.distanceTo(p) < .01)) pts.push(p); }
      pts.forEach((p, i) => { o.add(mesh(new T.SphereGeometry(.052, 32, 20), i % 3 ? gold : ivory, p.toArray()));
        pts.slice(i + 1).forEach(q => { if (p.distanceTo(q) < .46) { const e = mesh(cyl(.011, .011, p.distanceTo(q), 12), satin); e.position.copy(p).add(q).multiplyScalar(.5); e.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.clone().sub(p).normalize()); o.add(e); } }); });
      const r = mesh(new T.TorusGeometry(.27, .012, 12, 80), gold); o.add(r);
      return { o: group(o), f(t) { o.rotation.set(t * .22, t * .35, 0); r.rotation.set(t, t * .7, 0); } };
    },
    compass() {
      const face = tex(512, 512, (c, w) => { c.fillStyle = '#f5eee2'; c.fillRect(0, 0, w, w); c.translate(w / 2, w / 2); c.fillStyle = c.strokeStyle = '#1b1613';
        for (let i = 0; i < 72; i++) { c.lineWidth = i % 18 ? 2 : 7; c.beginPath(); c.moveTo(0, -238); c.lineTo(0, i % 6 ? -222 : -206); c.stroke(); c.rotate(P / 36); }
        c.font = '600 62px Georgia,serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; [['N', 0, -165], ['E', 165, 0], ['S', 0, 165], ['W', -165, 0]].forEach(a => c.fillText(...a)); });
      const needle = group(...[[1, gold], [-1, black]].map(([k, m]) => { const n = mesh(new T.ConeGeometry(.045, .25, 4), m, [0, .125 * k, 0], [0, 0, k < 0 ? P : 0]); n.scale.z = .35; return n; }), mesh(new T.SphereGeometry(.03, 24, 16), satin)); needle.position.z = .075;
      const o = group(mesh(cyl(.42, .42, .1), gold, [0, 0, 0], [P / 2, 0, 0]), mesh(new T.CircleGeometry(.385, 80), std('#fff', 0, .5, { map: face }), [0, 0, .052]), mesh(new T.TorusGeometry(.405, .032, 20, 90), gold, [0, 0, .055]), needle, mesh(cyl(.05, .05, .08), satin, [0, .46, 0]), mesh(new T.TorusGeometry(.065, .014, 12, 40), gold, [0, .545, 0]));
      o.scale.setScalar(.9);
      return { o: group(o), f(t) { o.rotation.set(-.28 + .1 * Math.sin(t * .8), .55 * Math.sin(t * .6), 0); needle.rotation.z = -.6 + .35 * Math.sin(t * 1.7) + .12 * Math.sin(t * 4.1); } };
    },
    ball() { // game basketball: pebbled leather with the real eight-panel seam layout
      const W = 1536, H = 768, col = document.createElement('canvas'), bmp = document.createElement('canvas'); col.width = bmp.width = W; col.height = bmp.height = H;
      const b = bmp.getContext('2d'), c = col.getContext('2d'); b.fillStyle = '#6a6a6a'; b.fillRect(0, 0, W, H); c.fillStyle = '#b9622a'; c.fillRect(0, 0, W, H);
      const n = 15000; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, v = Math.acos(y) / P * H, u = i * .61803398875 % 1 * W, rx = Math.min(60, 2.5 / Math.max(.03, Math.sqrt(1 - y * y)));
        b.fillStyle = '#e8e8e8'; b.beginPath(); b.ellipse(u, v, rx, 2.5, 0, 0, 7); b.fill(); c.fillStyle = i % 3 ? '#c56c30' : '#bf672d'; c.beginPath(); c.ellipse(u, v, rx, 2.5, 0, 0, 7); c.fill(); }
      const ci = c.getImageData(0, 0, W, H), bi = b.getImageData(0, 0, W, H);
      for (let j = 0; j < H; j++) { const th = (j + .5) / H * P, y = Math.cos(th), r = Math.sin(th); for (let i = 0; i < W; i++) {
        const f = (i + .5) / W * 2 * P, x = -Math.cos(f) * r, z = Math.sin(f) * r, oval = .4 + .34 * y * y / (y * y + z * z + 1e-6);
        const d = Math.min(Math.abs(x), Math.abs(y), Math.abs(Math.abs(x) - oval) * .93), k = clamp((d - .0135) / .006), o = (j * W + i) * 4; if (d > .04) continue;
        ci.data[o] = 20 + (ci.data[o] - 20) * k; ci.data[o + 1] = 16 + (ci.data[o + 1] - 16) * k; ci.data[o + 2] = 14 + (ci.data[o + 2] - 14) * k; const g = d < .02 ? 20 : 20 + (bi.data[o] - 20) * clamp((d - .02) / .02); bi.data[o] = bi.data[o + 1] = bi.data[o + 2] = g; } }
      c.putImageData(ci, 0, 0); b.putImageData(bi, 0, 0);
      const map = new T.CanvasTexture(col), bump = new T.CanvasTexture(bmp); map.encoding = T.sRGBEncoding; map.anisotropy = bump.anisotropy = 8;
      const o = mesh(new T.SphereGeometry(.42, 96, 72), std('#fff', 0, .58, { map, bumpMap: bump, bumpScale: .004, envMapIntensity: .62 }));
      return { o: group(o), f(t) { const h = Math.abs(Math.sin(t * 1.5)); o.position.y = -.09 + .17 * h; o.rotation.set(.25 + .1 * Math.sin(t * .5), t * .55, .3); return h; } };
    },
    heart() {
      const s = new T.Shape(); s.moveTo(0, -.36); s.bezierCurveTo(-.2, -.2, -.44, -.04, -.44, .16); s.bezierCurveTo(-.44, .34, -.3, .4, -.22, .4); s.bezierCurveTo(-.1, .4, -.02, .32, 0, .23); s.bezierCurveTo(.02, .32, .1, .4, .22, .4); s.bezierCurveTo(.3, .4, .44, .34, .44, .16); s.bezierCurveTo(.44, -.04, .2, -.2, 0, -.36);
      const g = new T.ExtrudeGeometry(s, { depth: .06, bevelThickness: .1, bevelSize: .07, bevelSegments: 16, curveSegments: 40 }); g.center();
      const o = mesh(g, std('#e0a850', 1, .34, { envMapIntensity: .8 }));
      return { o: group(o), f(t) { o.rotation.y = .7 * Math.sin(t * .8); o.scale.setScalar(.86 + .05 * Math.pow(Math.max(0, Math.sin(t * 2.4)), 6)); } };
    },
    panel() { // four speakers on a stage, seen from the audience
      const dark = std('#1a1a20', .3, .45), seat = std('#2b2a31', .1, .6), stone = std('#d9dbe2', .1, .5), o = new T.Group(), bx = (w, h, d) => new T.BoxGeometry(w, h, d);
      const screen = tex(1024, 420, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#24232b'); g.addColorStop(1, '#101014'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#e6c17c'; c.font = '300 126px Outfit,Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Your Conference', w / 2, h / 2); });
      o.add(mesh(cyl(.52, .52, .05, 96), dark, [0, -.2, 0]), mesh(new T.TorusGeometry(.52, .007, 12, 120), gold, [0, -.175, 0], [P / 2, 0, 0]), mesh(new T.TorusGeometry(.52, .004, 12, 120), gold, [0, -.222, 0], [P / 2, 0, 0]));
      o.add(mesh(bx(.8, .33, .015), dark, [0, .23, -.3]), mesh(new T.PlaneGeometry(.78, .31), new T.MeshBasicMaterial({ map: screen, toneMapped: false }), [0, .23, -.291]), mesh(bx(.82, .008, .02), gold, [0, .398, -.3]), mesh(bx(.82, .008, .02), gold, [0, .062, -.3]), mesh(bx(.012, .27, .012), satin, [-.36, -.06, -.3]), mesh(bx(.012, .27, .012), satin, [.36, -.06, -.3]));
      const torso = lathe([[0, -.1], [.05, -.1], [.056, -.02], [.066, .045], [.06, .075], [.03, .095], [.019, .102], [.018, .125], [0, .125]]), head = new T.SphereGeometry(.042, 40, 30), heads = [];
      const speaker = (x, m, hm) => { const h = mesh(head, hm, [0, .16, 0]); h.scale.set(.88, 1.12, .95); const b = mesh(torso, m); b.scale.z = .72; const g = group(b, h, mesh(bx(.15, .2, .02), seat, [0, -.03, -.065])); g.position.set(x, -.03, -.1); heads.push(g); return g; };
      o.add(speaker(-.285, stone, gold), speaker(-.095, gold, stone), speaker(.095, stone, gold), speaker(.285, gold, stone));
      o.add(mesh(bx(.78, .014, .14), gold, [0, -.045, .03]), mesh(bx(.75, .125, .012), std('#24232a', .2, .5), [0, -.113, .085]));
      [-.285, -.095, .095, .285].forEach(x => o.add(mesh(bx(.07, .026, .006), ivory, [x, -.024, .085], [-.25, 0, 0])));
      // audience seen from behind, seated in rounded chairs
      const cs = new T.Shape(), cw = .068, ch = .13, cr = .035; cs.moveTo(-cw, 0); cs.lineTo(-cw, ch - cr); cs.quadraticCurveTo(-cw, ch, -cw + cr, ch); cs.lineTo(cw - cr, ch); cs.quadraticCurveTo(cw, ch, cw, ch - cr); cs.lineTo(cw, 0);
      const chair = new T.ExtrudeGeometry(cs, { depth: .012, bevelThickness: .006, bevelSize: .006, bevelSegments: 5, curveSegments: 16 }), edge = new T.TubeGeometry(new T.CatmullRomCurve3(cs.getPoints(14).slice(1, -1).map(p => new T.Vector3(p.x, p.y, .02))), 60, .0028, 8), leather = std('#3a3842', .15, .5), coat = std('#17171c', .1, .6), hair = std('#0f0e12', .1, .5), body = new T.SphereGeometry(.07, 40, 26), nk = cyl(.017, .02, .05, 24), guests = [];
      const row = (n, w, y, z, k) => { for (let i = 0; i < n; i++) { const h = mesh(head, hair, [0, .155, 0]), sh = mesh(body, coat, [0, .075, 0]), g = group(h, sh, mesh(nk, coat, [0, .115, 0]), mesh(chair, leather, [0, -.045, .045]), mesh(edge, gold, [0, -.045, .045]), mesh(bx(.012, .09, .012), satin, [0, -.09, .05])); h.scale.set(.9, 1.1, .95); sh.scale.set(1.12, .72, .62); g.scale.setScalar(k); g.position.set((i / (n - 1) - .5) * w, y, z); g.rotation.y = -(i / (n - 1) - .5) * .35; guests.push(h); o.add(g); } };
      row(5, .86, -.425, .63, .96); row(4, .72, -.52, .8, 1.04); // clear of the stage, which has a radius of .52
      const lamps = [-.3, 0, .3].map(x => { const l = new T.Mesh(new T.ConeGeometry(.13, .62, 40, 1, true), new T.MeshBasicMaterial({ color: '#ffdf9e', transparent: true, opacity: .07, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); l.position.set(x, .13, -.06); o.add(l); return l; });
      o.position.y = .13; o.scale.setScalar(.74); const say = document.fonts?.load('300 150px Outfit');
      say?.then(() => { const c = screen.image.getContext('2d'); c.fillStyle = '#17161c'; c.fillRect(0, 0, 1024, 420); c.fillStyle = '#e6c17c'; c.font = '300 126px Outfit,Arial,sans-serif'; c.fillText('Your Conference', 512, 210); screen.needsUpdate = true; }).catch(() => {});
      return { o: group(o), f(t) { o.rotation.set(.13, .2 * Math.sin(t * .35), 0); heads.forEach((g, i) => { g.children[1].rotation.z = .1 * Math.sin(t * .9 + i * 1.7); g.rotation.y = .28 * Math.sin(t * .5 + i * 2.1); g.children[1].position.y = .16 + .003 * Math.sin(t * 2.2 + i * 3); }); guests.forEach((h, i) => { h.rotation.z = .07 * Math.sin(t * .7 + i * 1.9); }); lamps.forEach((l, i) => { l.rotation.z = .1 * Math.sin(t * .6 + i * 2); l.material.opacity = .06 + .025 * Math.sin(t + i * 2); }); } };
    },
    pearls() { // drifting spheres and rings, kept to the edges of their box
      const S = (r, m) => new T.Mesh(new T.SphereGeometry(r, 48, 32), m), R = (r, w, m) => new T.Mesh(new T.TorusGeometry(r, w, 20, 100), m);
      const pearl = std('#f1ede6', .25, .16), k = [[-.44, .42, S(.045, pearl)], [-.3, .37, S(.075, gold)], [-.13, .43, S(.035, chrome)], [-.05, .3, S(.06, pearl)], [-.22, -.38, S(.03, gold)], [-.45, -.36, S(.055, chrome)], [-.07, -.34, R(.08, .01, gold)], [-.33, -.36, R(.07, .009, chrome)]];
      return { o: group(...k.map(a => a[2])), f(t, w, h) { k.forEach(([x, y, o], i) => { o.position.set(x * w, y * h + .04 * Math.sin(t * .9 + i * 2), 0); if (i > 5) o.rotation.set(t * .5 + i, t * .4, 0); }); } };
    }
  };
}

function start3d() {
  const r = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'high-performance' });
  r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const s = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 10, 20000);
  s.environment = studio(r);
  const make = build();
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(28,28,38,.42)'); gr.addColorStop(1, 'rgba(28,28,38,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const st = new T.CanvasTexture(c), items = [...document.querySelectorAll('.o')].map((el, i) => {
    const m = make[el.dataset.o](); s.add(m.o); let sh = null;
    if (el.dataset.shadow != null) { sh = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false })); s.add(sh); }
    return { el, m, sh, i };
  });
  let W = 0, H = 0;
  const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (w === W && h === H) return; W = w; H = h;
    r.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.6)); r.setSize(W, H, false); cam.aspect = W / H; cam.position.z = H / 2 / Math.tan(cam.fov * Math.PI / 360); cam.updateProjectionMatrix(); };
  draw3d = t => {
    size();
    const top0 = 0;
    for (const { el, m, sh, i } of items) {
      const b = el.getBoundingClientRect(), top = b.top - top0, on = top + b.height > -200 && top < H + 200 && b.width > 0 && b.right > -200 && b.left < W + 200; m.o.visible = on; if (sh) sh.visible = on; if (!on) continue;
      const cx = b.left + b.width / 2 - W / 2, cy = H / 2 - top - b.height / 2, q = (top + b.height / 2) / H - .5, fit = false, spread = el.dataset.o === 'pearls', k = Math.min(b.width, b.height);
      m.o.position.set(cx, cy, 0); fit && !spread ? m.o.scale.set(b.width, b.height, k) : m.o.scale.setScalar(k);
      const z = m.f(t + i * 1.7, b.width / k, b.height / k);
      const near = .4; m.o.rotation.y = mx * near; m.o.rotation.x = my * near * .7 + (fit ? 0 : q * (el.dataset.o === 'panel' ? .12 : .6));
      if (sh) { const g = 1 - .35 * (z || 0); sh.position.set(cx, cy - k * .53, -k * .2); sh.scale.set(k * .95 * g, k * .16 * g, 1); sh.material.opacity = g; }
    }
    r.render(s, cam);
  };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); draw3d = null; cv.style.display = 'none'; });
}
try { if (T) start3d(); } catch (e) { draw3d = null; cv.style.display = 'none'; }

/* ---------- scroll-driven motion ---------- */
const $ = q => document.querySelector(q);
if ($('.story')) { // the home page
const split = el => { const kids = [...el.childNodes]; el.textContent = ''; const out = [];
  kids.forEach(k => (k.nodeType === 3 ? k.data.split(/(\s+)/) : [k]).forEach(w => { if (w.trim && !w.trim()) return el.append(w); const s = document.createElement('span'); s.className = 'w'; s.append(w); el.append(s); out.push(s); })); return out; };
const reads = [...document.querySelectorAll('.read p, blockquote')].map(el => ({ el, w: split(el), n: -1 }));
const story = $('.story'), view = $('.view'), track = $('.track'), bar = $('.bar i'), photo = $('.photo'), pic = $('.photo img'), fade = $('.fade img'), giant = $('.giant'), cut = $('#cut'), run = $('.run');
let pin = false, slide = 0, sx = 0;
function layout() {
  pin = !calm && innerWidth > 860 && innerHeight > 560; story.classList.toggle('pin', pin);
  slide = pin ? track.scrollWidth - view.clientWidth : 0; story.style.height = pin ? innerHeight + slide * .9 + 'px' : ''; if (!pin) track.style.transform = '';
}
layout(); addEventListener('resize', layout); addEventListener('load', layout); document.fonts?.ready.then(layout);
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; } }, { passive: true });

// partner logos: same endless slide as accessaisolutions.io, 32 pixels a second
const logos = document.getElementById('clients-track'), set = [...logos.children]; let slid = 0;
if (!calm) for (let k = 0; k < 2; k++) set.forEach(i => { const c = i.cloneNode(); c.alt = ''; c.setAttribute('aria-hidden', 'true'); logos.append(c); });
// phones have no hover: the logo under the finger shows its color, and keeps it for a moment after
let lit, unlit;
const light = i => { clearTimeout(unlit); if (i !== lit) { lit?.classList.remove('lit'); i?.classList.add('lit'); lit = i; } };
const touchLogo = e => { const t = e.touches[0], i = document.elementFromPoint(t.clientX, t.clientY)?.closest('#clients-track img'); if (i) light(i); };
logos.addEventListener('touchstart', touchLogo, { passive: true }); logos.addEventListener('touchmove', touchLogo, { passive: true });
for (const n of ['touchend', 'touchcancel']) logos.addEventListener(n, () => { clearTimeout(unlit); unlit = setTimeout(light, 1500); });
function slideLogos(dt) { if (calm) return; const w = logos.children[set.length].offsetLeft - set[0].offsetLeft; if (w > 0) slid = (slid + dt * 32) % w; logos.style.transform = `translate3d(${-slid}px,0,0)`; }

// the About photo never stops: it swings from side to side, tips and floats, and a soft glare crosses it every 5 seconds
const glare = $('.glare');
function movePhoto() {
  const w = time * Math.PI / 5, y = 21 * Math.sin(w), x = 5 * Math.sin(w * .5 + 1.2), up = 14 * Math.sin(w * .75 + 2), z = 1.6 * Math.sin(w * .5);
  photo.style.transform = `translateY(${up.toFixed(2)}px) rotateY(${y.toFixed(2)}deg) rotateX(${x.toFixed(2)}deg) rotateZ(${z.toFixed(2)}deg)`;
  pic.style.translate = `${(-y * .07).toFixed(2)}% 0`; // the picture drifts inside its frame, for depth
  const g = clamp(((time + 2.2) % 5) / 2.2); glare.style.transform = `translateX(${(-42 + 84 * g * g * (3 - 2 * g)).toFixed(1)}%)`;
}

function scrub() {
  const h = innerHeight;
  for (const r of reads) { const b = r.el.getBoundingClientRect(); if (b.bottom < -h || b.top > h * 2) continue;
    const n = Math.round(clamp((h * .86 - b.top) / (b.height + h * .28)) * r.w.length); if (n !== r.n) { r.w.forEach((w, i) => w.classList.toggle('lit', i < n)); r.n = n; } }
  if (pin) { const g = clamp(-story.getBoundingClientRect().top / (story.offsetHeight - h)) * slide; sx += (g - sx) * (paused ? 1 : .12); track.style.transform = `translate3d(${-sx.toFixed(1)}px,0,0)`; bar.style.transform = `scaleX(${(sx / slide || 0).toFixed(4)})`; }
  if (paused) return;
  const a = photo.closest('.frame').getBoundingClientRect(), p = clamp((h - a.top) / (h * .85)), q = 1 - (1 - p) ** 3;
  photo.style.clipPath = `inset(${(1 - q) * 22}% ${(1 - q) * 26}% round ${(1 - q) * 200 + 28}px)`; pic.style.transform = `scale(${1.28 - .24 * q})`;
  cut.style.translate = `${(mx * -26).toFixed(1)}px ${(Math.max(0, my) * 14).toFixed(1)}px`; giant.style.translate = `0 ${scrollY * .28}px`;
  const f = fade.parentElement.getBoundingClientRect(); fade.style.transform = `translateY(${(clamp((f.top) / h, -1, 1) * -5).toFixed(2)}%) scale(1.12)`;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (document.hidden) return;
  if (!paused) { time += dt; slideLogos(dt); movePhoto(); mx += (tx - mx) * .05; my += (ty - my) * .05; }
  scrub();
  if (draw3d) draw3d(time + 1);
}
requestAnimationFrame(frame);

} else { // other pages: just the 3D objects
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; } }, { passive: true });
  const frame = now => { requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (document.hidden) return;
    if (!paused) { time += dt; mx += (tx - mx) * .05; my += (ty - my) * .05; } if (draw3d) draw3d(time + 1); };
  requestAnimationFrame(frame);
}

const btn = document.getElementById('motion');
const label = () => { btn.textContent = paused ? 'Play motion' : 'Pause motion'; root.classList.toggle('still', paused); };
btn.addEventListener('click', () => { paused = !paused; label(); }); label();
}
