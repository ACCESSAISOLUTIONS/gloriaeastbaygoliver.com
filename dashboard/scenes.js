// The three moving 3D scenes: the U.S. map, the devices and the social media lights.
const GOLD = 0xf3c469, still = matchMedia('(prefers-reduced-motion: reduce)'), scenes = [];
let paused = still.matches;
THREE.ColorManagement.enabled = true;

const canvasTexture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return new THREE.CanvasTexture(c); };
const brushed = () => { const t = canvasTexture(512, 512, (g, w, h) => { g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const v = 120 + Math.random() * 135 | 0; g.fillStyle = `rgba(${v},${v},${v},.16)`; g.fillRect(Math.random() * w - 60, Math.random() * h, 40 + Math.random() * 260, 1); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const lit = t => { t.encoding = THREE.sRGBEncoding; return t; };
const halo = () => lit(canvasTexture(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,226,165,.95)'); r.addColorStop(.18, 'rgba(246,190,92,.5)'); r.addColorStop(.5, 'rgba(240,180,80,.14)'); r.addColorStop(1, 'rgba(240,180,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }));

function stage(canvas, build, fov = 12) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, .1, 200);
  // Studio softboxes for the metal to reflect
  const room = new THREE.Scene(), box = (c, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c, c, c), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.background = new THREE.Color(.13, .135, .145); box(5, 9, 3, 0, 9, 3); box(2.6, 3, 9, -9, 3, 3); box(1.6, 2, 9, 9, 2, -2); box(.9, 12, 2, 0, 2, 10);
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(room, .03).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(-4, 8, 6); scene.add(key);
  const s = { canvas, gl, scene, cam, on: true, x: 0, y: 0, px: 0, py: 0, spin: 0, vel: 0, hits: [], over: null, grain: brushed(), glow: halo(), clock: 0 };
  s.metal = (tone, rough = .42) => new THREE.MeshStandardMaterial({ color: tone, metalness: .88, roughness: rough, map: s.grain, roughnessMap: s.grain });
  s.light = size => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: s.glow, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false })); m.scale.setScalar(size); return m; };
  build(s);
  const ray = new THREE.Raycaster(), at = new THREE.Vector2(); let down = null, moved = 0;
  const find = e => { const r = canvas.getBoundingClientRect(); s.px = (e.clientX - r.left) / r.width * 2 - 1; s.py = 1 - (e.clientY - r.top) / r.height * 2; at.set(s.px, s.py); ray.setFromCamera(at, cam); s.over = ray.intersectObjects(s.hits, false)[0]?.object.userData.key ?? null; canvas.style.cursor = s.over ? 'pointer' : 'grab'; s.tip?.(s.over, e); };
  canvas.addEventListener('pointermove', e => { if (down != null) { const d = e.clientX - down; moved += Math.abs(d); s.vel = d * .006; s.spin += s.vel; down = e.clientX; } find(e); s.dirty = true; });
  canvas.addEventListener('pointerdown', e => { down = e.clientX; moved = 0; });
  addEventListener('pointerup', () => { down = null; }); canvas.addEventListener('pointercancel', () => { down = null; });
  canvas.addEventListener('pointerleave', () => { s.over = null; s.px = s.py = 0; s.tip?.(null); s.dirty = true; });
  canvas.addEventListener('click', e => { find(e); if (moved < 8 && s.over) { const key = s.which ? s.which(ray.intersectObjects(s.hits, false)[0]) : s.over; if (key) s.pick?.(key); } });
  s.size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; gl.setSize(w, h, false); cam.aspect = w / h; s.frame(w / h, w); cam.updateProjectionMatrix(); s.dirty = true; };
  s.ro = new ResizeObserver(s.size); s.ro.observe(canvas);
  s.io = new IntersectionObserver(([e]) => { s.on = e.isIntersecting; }, { rootMargin: '80px' }); s.io.observe(canvas);
  s.size(); scenes.push(s); return s;
}

let last = 0;
function loop(t) {
  requestAnimationFrame(loop); const dt = Math.min((t - last) / 1000, .05); last = t; if (document.hidden) return;
  for (const s of scenes) { if (!s.on || (paused && !s.dirty && !s.settle)) continue;
    if (!paused) s.clock += dt; if (s.dirty) s.settle = 90; s.dirty = false; if (s.settle) s.settle--;
    s.x += (s.px - s.x) * .06; s.y += (s.py - s.y) * .06; s.vel *= .93; s.tick(s.clock, paused ? 1 : 1 - Math.pow(.002, dt)); s.gl.render(s.scene, s.cam); }
}

// Same projection as the state outlines: Albers, with Alaska and Hawaii in their usual insets.
const RAD = Math.PI / 180;
function albers(lon0, cx, cy, p1, p2, k, ox, oy) {
  const n = (Math.sin(p1 * RAD) + Math.sin(p2 * RAD)) / 2, c = Math.cos(p1 * RAD) ** 2 + 2 * n * Math.sin(p1 * RAD);
  const raw = (l, p) => { const r = Math.sqrt(c - 2 * n * Math.sin(p * RAD)) / n, a = n * l * RAD; return [r * Math.sin(a), -r * Math.cos(a)]; }, o = raw(cx, cy);
  return (lon, lat) => { const [x, y] = raw(lon - lon0, lat); return [487.5 + ox * 1300 + k * (x - o[0]), 305 + oy * 1300 - k * (y - o[1])]; };
}
const LOWER = albers(-96, -.6, 38.7, 29.5, 45.5, 1300, 0, 0), AK = albers(-154, -2, 58.5, 55, 65, 455, -.307, .201), HI = albers(-157, -3, 19.9, 8, 18, 1300, -.205, .212);
const spot = (lat, lon, st) => { const [x, y] = (st === 'AK' ? AK : st === 'HI' ? HI : LOWER)(lon, lat); return [(x - 487.5) / 100, (305 - y) / 100]; };

// Thirty city lights, and the names above the three tallest
function addBeams(s, g) {
  const rod = new THREE.CylinderGeometry(.034, .034, 1, 16).rotateX(Math.PI / 2).translate(0, 0, .5); s.beams = [];
  for (let i = 0; i < 30; i++) { const b = new THREE.Group(), beam = new THREE.Mesh(rod, new THREE.MeshBasicMaterial({ color: 0xffdf9e, toneMapped: false })), top = s.light(.7), foot = s.light(.8); foot.position.z = .05; b.add(beam, top, foot); b.userData = { beam, top, foot, h: 0, to: 0 }; b.visible = false; g.add(b); s.beams.push(b); }
}
function moveBeam(b, i, t, k) {
  const u = b.userData; u.h += (u.to - u.h) * k; if (!u.to && u.h < .02) b.visible = false; if (!b.visible) return;
  u.beam.scale.z = Math.max(u.h, .001); u.top.position.z = u.h; u.top.scale.setScalar(.34 + u.h * .32 + (.5 + .5 * Math.sin(t * 1.7 + i)) * .12); u.foot.scale.setScalar(.4 + u.h * .3);
}
const nameTags = (box, list) => box.replaceChildren(...list.slice(0, 3).map(c => { const e = document.createElement('span'); e.textContent = c.city; return e; }));
const tagAt = new THREE.Vector3();
function placeTags(s, box, shown = () => true) {
  s.scene.updateMatrixWorld(); const W = s.canvas.clientWidth, H = s.canvas.clientHeight, used = [];
  [...box.children].forEach((e, i) => { const b = s.beams[i]; tagAt.set(0, 0, b.userData.h + .16).applyMatrix4(b.matrixWorld).project(s.cam); const x = (tagAt.x + 1) / 2 * W, y = (1 - tagAt.y) / 2 * H, free = shown(b) && !used.some(q => Math.abs(q[0] - x) < 80 && Math.abs(q[1] - y) < 24);
    e.style.transform = `translate(${x}px,${y}px) translate(-50%,-115%)`; e.style.opacity = free ? 1 : 0; if (free) used.push([x, y]); });
}

function mapScene(canvas, labels) {
  return stage(canvas, s => {
    const g = s.map = new THREE.Group(); s.scene.add(g); s.states = {};
    for (const [id, name, rings] of STATES) {
      const shapes = rings.map(r => new THREE.Shape(r.map(([x, y]) => new THREE.Vector2((x - 487.5) / 100, (305 - y) / 100))));
      const geo = new THREE.ExtrudeGeometry(shapes, { depth: .2, bevelEnabled: true, bevelThickness: .025, bevelSize: .012, bevelOffset: -.022, bevelSegments: 1, curveSegments: 1 });
      const mat = s.metal(0x5d6066, .55); mat.envMapIntensity = .5; mat.emissive.setHex(0xd99a35); mat.emissiveIntensity = 0;
      const m = new THREE.Mesh(geo, mat); m.userData = { key: id, name, lift: 0, glow: 0 }; g.add(m); s.hits.push(m); s.states[id] = m;
    }
    addBeams(s, g);
    s.set = (sum, chosen) => {
      s.chosen = chosen; const most = Math.max(1, ...sum.states.values()); for (const id in s.states) s.states[id].userData.to = (sum.states.get(id) || 0) / most;
      const us = sum.cities.filter(c => c.country === 'US' && c.lat != null && s.states[c.region]).slice(0, 30), high = us[0]?.n || 1;
      s.beams.forEach((b, i) => { const c = us[i]; b.userData.to = c ? Math.max(.05, c.n / high * 1.9) : 0; b.userData.city = c; if (c) { const [x, y] = spot(c.lat, c.lon, c.region); b.position.set(x, y, .23); b.visible = true; } });
      nameTags(labels, us); s.dirty = true;
    };
    s.frame = (a, w) => { s.wide = w > 900; s.cam.position.set(0, 0, s.wide ? Math.max(15, 25 / a) : 23.6 / a); s.cam.lookAt(0, 0, 0); g.position.set(s.wide ? 1.55 : 0, s.wide ? -.25 : -.1, 0); g.scale.setScalar(s.wide ? .9 : 1); };
    s.tick = (t, k) => {
      if (s.vel === 0 || Math.abs(s.vel) < .001) s.spin *= .985; s.spin = Math.max(-1.1, Math.min(1.1, s.spin));
      g.rotation.set(-.74 + s.y * -.1 + Math.sin(t * .45) * .03, 0, 0); g.rotateZ(Math.sin(t * .32) * .07 + s.x * .1 + s.spin);
      for (const id in s.states) { const m = s.states[id], u = m.userData, lift = s.over === id || s.chosen === id ? .24 : 0; u.lift += (lift - u.lift) * k * 1.4; u.glow += ((u.to || 0) - u.glow) * k; m.position.z = u.lift; m.material.emissiveIntensity = Math.sqrt(u.glow) * .62 * (s.chosen && s.chosen !== id ? .3 : 1) + (s.over === id ? .14 : 0); }
      s.beams.forEach((b, i) => { moveBeam(b, i, t, k); b.position.z = .23 + (s.states[b.userData.city?.region]?.userData.lift || 0); });
      placeTags(s, labels);
    };
  }, 26);
}

// The globe takes over from the map once someone visits from another country.
const inside = (x, y, ring) => { let hit = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) hit = !hit; } return hit; };
function globeScene(canvas, labels) {
  return stage(canvas, s => {
    const R = 3, W = 2048, H = 1024, g = new THREE.Group(); s.scene.add(g);
    const land = (c, colour, line, only) => { for (const [id, rings] of COUNTRIES) { const f = colour(id); if (only && !f) continue; c.beginPath(); for (const r of rings) for (const turn of [-360, 0, 360]) r.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo']((x + turn + 180) / 360 * W, (90 - y) / 180 * H)); c.closePath(); c.fillStyle = f; c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = 1.6; c.stroke(); } } };
    const skin = lit(canvasTexture(W, H, c => { c.fillStyle = '#5b5e64'; c.fillRect(0, 0, W, H); land(c, () => '#a3a6ad', '#54575d'); }));
    const bump = canvasTexture(W, H, c => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); land(c, () => '#fff', '#777'); });
    let ctx; const shine = lit(canvasTexture(W, H, c => { ctx = c; c.fillRect(0, 0, W, H); }));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), new THREE.MeshStandardMaterial({ map: skin, bumpMap: bump, bumpScale: .05, metalness: .5, roughness: .58, envMapIntensity: .55, emissive: 0xffffff, emissiveMap: shine })); ball.userData.key = 'ball'; g.add(ball); s.hits.push(ball); addBeams(s, g);
    s.which = hit => { const x = hit.uv.x * 360 - 180, y = hit.uv.y * 180 - 90; return COUNTRIES.find(([, rings]) => rings.some(r => [-360, 0, 360].some(turn => inside(x + turn, y, r))))?.[0] || null; };
    const out = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), eye = new THREE.Vector3();
    s.set = (sum, chosen) => {
      const most = Math.max(1, ...sum.countries.values()); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      land(ctx, id => { const n = sum.countries.get(id); return n && `rgba(222,150,52,${.22 + .4 * Math.sqrt(n / most) + (id === chosen ? .2 : 0)})`; }, null, true); shine.needsUpdate = true;
      const list = sum.cities.filter(c => c.lat != null).slice(0, 30), high = list[0]?.n || 1;
      s.beams.forEach((b, i) => { const c = list[i]; b.userData.to = c ? Math.max(.06, c.n / high * 1.1) : 0; b.userData.city = c; if (!c) return; const p = (c.lon + 180) * RAD, q = (90 - c.lat) * RAD; dir.set(-Math.cos(p) * Math.sin(q), Math.cos(q), Math.sin(p) * Math.sin(q)); b.position.copy(dir).multiplyScalar(R); b.quaternion.setFromUnitVectors(out, dir); b.visible = true; });
      nameTags(labels, list); s.dirty = true;
    };
    s.frame = (a, w) => { s.wide = w > 900; s.cam.position.set(0, 0, Math.max(s.wide ? 16.4 : 17.4, 17 / a)); s.cam.lookAt(0, 0, 0); g.position.set(s.wide ? 1.6 : 0, 0, 0); };
    const facing = b => { b.getWorldPosition(eye); dir.copy(eye).sub(g.position).normalize(); eye.subVectors(s.cam.position, eye).normalize(); return dir.dot(eye); };
    s.tick = (t, k) => {
      g.rotation.set(.5 + s.y * -.12, .35 - Math.sin(t * .16) * .55 + s.spin, 0, 'XYZ'); s.scene.updateMatrixWorld();
      s.beams.forEach((b, i) => { moveBeam(b, i, t, k); if (!b.visible) return; const f = Math.max(0, Math.min(1, facing(b) * 5 + .4)); b.userData.top.material.opacity = f; b.userData.foot.material.opacity = f * .6; b.userData.top.scale.multiplyScalar(.7); b.userData.foot.scale.multiplyScalar(.6); });
      placeTags(s, labels, b => facing(b) > .05);
    };
  }, 26);
}

const slab = (w, h, d, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y).lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r).lineTo(x + w, y + h - r).quadraticCurveTo(x + w, y + h, x + w - r, y + h).lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r).lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y); const b = Math.min(.012, d / 3), g = new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, -(d - b * 2) / 2); return g; };

// Rows of objects: column i sits exactly above HTML label i.
const row = (s, n, lookY, pitch) => (a) => { const d = n / a / (2 * Math.tan(6 * RAD)); s.cam.position.set(0, lookY + Math.sin(pitch) * d, Math.cos(pitch) * d); s.cam.lookAt(0, lookY, 0); };
function deviceScene(canvas) {
  return stage(canvas, s => {
    s.items = {};
    const body = s.metal(0x9da0a6, .34), dark = new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: .4, roughness: .25 });
    const screen = (w, h) => { const g = new THREE.Group(), back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), dark), fill = new THREE.Mesh(new THREE.PlaneGeometry(w, 1).translate(0, .5, 0), new THREE.MeshBasicMaterial({ toneMapped: false, map: lit(canvasTexture(8, 128, (c, a, b) => { const l = c.createLinearGradient(0, 0, 0, b); l.addColorStop(0, '#fff1cd'); l.addColorStop(.14, '#f6ca74'); l.addColorStop(1, '#a46a1c'); c.fillStyle = l; c.fillRect(0, 0, a, b); })) }));
      fill.position.set(0, -h / 2, .004); const line = s.light(1); line.scale.set(w * 1.7, .3, 1); line.position.z = .03; g.add(back, fill, line); g.userData = { fill, line, h, v: 0 }; return g; };
    const make = { Phone: g => { g.add(new THREE.Mesh(slab(.3, .62, .035, .05), body)); const c = screen(.268, .585); c.position.z = .019; g.add(c); return c; },
      Tablet: g => { g.add(new THREE.Mesh(slab(.52, .7, .035, .04), body)); const c = screen(.47, .645); c.position.z = .019; g.add(c); return c; },
      Laptop: g => { const lid = new THREE.Group(); lid.add(new THREE.Mesh(slab(.8, .52, .022, .025), body)); const c = screen(.755, .47); c.position.z = .013; lid.add(c); lid.position.set(0, .02, -.1); lid.rotation.x = -.2; const base = new THREE.Mesh(slab(.8, .52, .028, .025), body); base.rotation.x = -Math.PI / 2; base.position.set(0, -.25, .2); const keys = new THREE.Mesh(new THREE.PlaneGeometry(.68, .24), dark); keys.rotation.x = -Math.PI / 2; keys.position.set(0, -.234, .12); g.add(lid, base, keys); return c; },
      Desktop: g => { const c = screen(.82, .47), m = new THREE.Mesh(slab(.86, .52, .035, .025), body), neck = new THREE.Mesh(slab(.1, .22, .03, .01), body), foot = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .018, 48), body); m.position.y = c.position.y = .08; c.position.z = .019; neck.position.set(0, -.26, -.03); foot.position.set(0, -.35, 0); g.add(m, c, neck, foot); return c; } };
    DEVICES.forEach((name, i) => { const g = new THREE.Group(), scr = make[name](g); g.position.x = i - 1.5; s.scene.add(g); const hit = new THREE.Mesh(new THREE.BoxGeometry(.9, .95, .5), new THREE.MeshBasicMaterial({ visible: false })); hit.position.x = i - 1.5; hit.userData.key = name; s.scene.add(hit); s.hits.push(hit); s.items[name] = { g, scr, i, to: 0, size: 1 };
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(.36, .37, .03, 64), s.metal(0x6b6e74, .3)); plate.position.set(i - 1.5, -.46, 0); const pool = s.light(1); pool.scale.set(.9, .16, 1); pool.position.set(i - 1.5, -.43, .12); s.scene.add(plate, pool); s.items[name].pool = pool; });
    s.set = (sum, chosen) => { s.chosen = chosen; DEVICES.forEach(d => { s.items[d].to = sum.total ? (sum.device.get(d) || 0) / sum.total : 0; }); s.dirty = true; };
    s.frame = row(s, 4, -.02, .16);
    s.tick = (t, k) => { if (Math.abs(s.vel) < .001) s.spin *= .97;
      for (const n in s.items) { const o = s.items[n], u = o.scr.userData, hot = s.over === n || s.chosen === n; u.v += (o.to - u.v) * k; u.fill.scale.y = Math.max(u.v * u.h, .0001); u.line.position.y = -u.h / 2 + u.v * u.h; u.line.material.opacity = u.v > .002 ? .8 + .2 * Math.sin(t * 2 + o.i) : 0; o.pool.material.opacity = u.v;
        o.size += ((hot ? 1.1 : s.chosen ? .9 : 1) - o.size) * k; o.g.scale.setScalar(o.size * .9); o.g.position.y = Math.sin(t * .9 + o.i * 1.3) * .025 + .02; o.g.rotation.y = Math.sin(t * .55 + o.i * .9) * .42 + s.x * .25 + s.spin * 2; } };
  });
}

function socialScene(canvas) {
  return stage(canvas, s => {
    s.items = {}; const H = 2, base = s.metal(0x7f8288, .3), glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: .06, transparent: true, opacity: .13, depthWrite: false, side: 2 });
    SOURCES.forEach((name, i) => {
      const x = i - 2.5, foot = new THREE.Mesh(new THREE.CylinderGeometry(.33, .36, .12, 64), base), tube = new THREE.Mesh(new THREE.CylinderGeometry(.21, .21, H, 48, 1, true), glass);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, 1, 40).translate(0, .5, 0), new THREE.MeshBasicMaterial({ toneMapped: false, map: lit(canvasTexture(8, 128, (c, a, b) => { const l = c.createLinearGradient(0, 0, 0, b); l.addColorStop(0, '#fff3d6'); l.addColorStop(.3, '#f6ca74'); l.addColorStop(1, '#b0762a'); c.fillStyle = l; c.fillRect(0, 0, a, b); })) }));
      const motes = [0, 1, 2, 3].map(() => { const m = s.light(.2); s.scene.add(m); return m; }), top = s.light(1.1), wash = s.light(1);
      foot.position.set(x, -.06, 0); tube.position.set(x, H / 2, 0); core.position.x = top.position.x = wash.position.x = x; s.scene.add(foot, tube, core, top, wash);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(.9, H + .2, .6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(x, H / 2, 0); hit.userData.key = name; s.scene.add(hit); s.hits.push(hit); s.items[name] = { core, motes, x, top, wash, i, v: 0, to: 0 };
    });
    s.set = (sum, chosen) => { s.chosen = chosen; const most = Math.max(1, ...SOURCES.map(n => sum.source.get(n) || 0)); SOURCES.forEach(n => { s.items[n].to = (sum.source.get(n) || 0) / most * .94; }); s.dirty = true; };
    s.frame = row(s, 6, .98, .13);
    s.tick = (t, k) => { if (Math.abs(s.vel) < .001) s.spin *= .985;
      for (const n in s.items) { const o = s.items[n], hot = s.over === n || s.chosen === n; o.v += (o.to - o.v) * k; const y = o.v * H, dim = s.chosen && s.chosen !== n ? .35 : 1; o.core.scale.y = Math.max(y, .0001); o.core.material.color.setScalar(dim);
        o.top.position.y = y; o.top.scale.setScalar((hot ? 1.5 : 1.05) + .12 * Math.sin(t * 1.8 + o.i)); o.top.material.opacity = o.to ? .85 * dim : 0; o.wash.position.y = y / 2; o.wash.scale.set(1, y * 1.25 + .2, 1); o.wash.material.opacity = o.to ? .4 * dim : 0;
        o.motes.forEach((m, j) => { const p = (t * .22 + j / 4 + o.i * .13) % 1; m.position.set(o.x + Math.sin(t * .8 + j * 2.1 + o.i) * .07, p * y, .14); m.material.opacity = o.to ? Math.sin(p * Math.PI) * .75 * dim : 0; }); } };
  });
}
