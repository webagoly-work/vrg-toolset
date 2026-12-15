// VRG Tablet — the campus: the catalog as a power-plant site in 3D (perspective, orbit) or isometric (orthographic, Facility-style).
// Topology over proportion: every unit is one fitting building; height only says how many consoles it carries.
// createCampus(host, { onSelect, onLaunch, onHover }) → { setView, focus, reset, rotate, setLabels, applyTheme, pause, select, resize }
function createCampus(host, cb = {}) {
  const canvas = h('canvas', { tabindex: '0', 'aria-label': 'VRG telep: kattintható épületek' });
  const labelsEl = h('div', { class: 'labels' });
  host.append(canvas, labelsEl);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { host.append(h('div', { class: 'hud tl', style: { top: '140px' } }, h('p', null, 'A 3D telephez WebGL kell; ez a böngésző nem adott. Az oldalak és az Asztal ettől működnek.'))); return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !!SET.shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const persp = new THREE.PerspectiveCamera(30, 1, 0.5, 3000);
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -2000, 4000);
  const ISO_PITCH = Math.atan(1 / Math.SQRT2);
  const HOME = { tx: 2, tz: 28, yaw: Math.PI / 4, pitch: 0.66, dist: 138 };
  const V = { ...HOME, mode: SET.view === 'iso' ? 'iso' : '3d' }, G = { ...HOME };
  if (V.mode === 'iso') { V.pitch = G.pitch = ISO_PITCH; }

  // ---------------------------------------------------------------- palette from the Fekete tokens (re-read on every theme change)
  const probe = h('i', { style: { position: 'absolute', visibility: 'hidden' } }); host.append(probe);
  function css(v) {
    probe.style.color = 'var(' + v + ')'; const s = getComputedStyle(probe).color; let m;
    if ((m = /color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/.exec(s))) return new THREE.Color(+m[1], +m[2], +m[3]);
    if ((m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(s))) return new THREE.Color(m[1] / 255, m[2] / 255, m[3] / 255);
    return new THREE.Color(0x888888);
  }
  const DHUE = { gate: 40, turbine: 18, town: 150, control: 205, archive: 268, yard: 52 };
  const M = {
    ground: new THREE.MeshStandardMaterial({ roughness: 1 }), plot: new THREE.MeshStandardMaterial({ roughness: .95 }),
    body: new THREE.MeshStandardMaterial({ roughness: .82, metalness: .05 }), roof: new THREE.MeshStandardMaterial({ roughness: .9 }),
    trim: new THREE.MeshStandardMaterial({ roughness: .6, metalness: .3 }), glass: new THREE.MeshStandardMaterial({ roughness: .08, metalness: .2, transparent: true, opacity: .32 }),
    win: new THREE.MeshStandardMaterial({ roughness: .4 }), mono: new THREE.MeshStandardMaterial({ roughness: .18, metalness: .65 }),
    hot: new THREE.MeshStandardMaterial({ roughness: .5 }), tree: new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }),
    edge: new THREE.LineBasicMaterial({ transparent: true, opacity: .5 }), edgeHot: new THREE.LineBasicMaterial({}),
    wire: new THREE.LineBasicMaterial({ transparent: true, opacity: .45 }),
  };
  const DM = {};   // per-district line + accent materials
  for (const d of D.districts) DM[d.id] = { line: new THREE.LineBasicMaterial({ transparent: true, opacity: .75 }), acc: new THREE.MeshStandardMaterial({ roughness: .5 }) };

  // dot-grid ground texture (ref 2)
  function dotTexture(bg, dot) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#' + bg.getHexString(); x.fillRect(0, 0, 64, 64); x.fillStyle = '#' + dot.getHexString(); x.beginPath(); x.arc(32, 32, 2.2, 0, 7); x.fill();
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(160, 160); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, .6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.position.set(70, 120, 50); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 400 }); sun.shadow.bias = -0.0006;
  sun.target.position.set(0, 0, 30); scene.add(sun, sun.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), M.ground); ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 30); ground.receiveShadow = true; scene.add(ground);

  // ---------------------------------------------------------------- geometry helpers (cached; every solid gets crisp edges)
  const GC = new Map(), EC = new Map();
  const boxG = (w, hh, d) => { const k = 'b' + w + '|' + hh + '|' + d; if (!GC.has(k)) GC.set(k, new THREE.BoxGeometry(w, hh, d).translate(0, hh / 2, 0)); return GC.get(k); };
  const cylG = (r1, r2, hh, s = 20) => { const k = 'c' + r1 + '|' + r2 + '|' + hh + '|' + s; if (!GC.has(k)) GC.set(k, new THREE.CylinderGeometry(r1, r2, hh, s).translate(0, hh / 2, 0)); return GC.get(k); };
  const edgesOf = g => { if (!EC.has(g.uuid)) EC.set(g.uuid, new THREE.EdgesGeometry(g, 24)); return EC.get(g.uuid); };
  const pickables = [];
  function put(grp, geo, mat, x = 0, y = 0, z = 0, o = {}) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz;
    m.castShadow = o.shadow !== false; m.receiveShadow = true; grp.add(m);
    if (o.edges !== false) { const e = new THREE.LineSegments(edgesOf(geo), M.edge); e.position.copy(m.position); e.rotation.copy(m.rotation); e.userData.edge = true; grp.add(e); }
    if (o.uid) { m.userData.uid = o.uid; pickables.push(m); }
    return m;
  }
  function prism(w, hh, d) {   // a gable roof: triangle profile across z, extruded along x
    const k = 'p' + w + '|' + hh + '|' + d;
    if (!GC.has(k)) { const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, hh)]);
      GC.set(k, new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2)); }
    return GC.get(k);
  }
  function sawtooth(L, hh, W, n) {
    const k = 's' + L + '|' + hh + '|' + W + '|' + n;
    if (!GC.has(k)) { const p = [new THREE.Vector2(-L / 2, 0)];
      for (let i = 0; i < n; i++) { const x0 = -L / 2 + i * L / n; p.push(new THREE.Vector2(x0, hh), new THREE.Vector2(x0 + L / n, 0)); }
      GC.set(k, new THREE.ExtrudeGeometry(new THREE.Shape(p), { depth: W, bevelEnabled: false }).translate(0, 0, -W / 2)); }
    return GC.get(k);
  }
  function lattice(r1, r2, hh) { const g = new THREE.CylinderGeometry(r1, r2, hh, 4, 6, true).translate(0, hh / 2, 0); return new THREE.LineSegments(new THREE.WireframeGeometry(g), M.edge); }
  const FH = 1.05;

  // window bands: one per floor on the two faces the camera sees most
  function windows(grp, w, d, floors, y0, mat) {
    for (let f = 0; f < floors; f++) { const y = y0 + f * FH + FH * .5;
      put(grp, boxG(w * .82, .2, .04), mat, 0, y, d / 2 + .02, { edges: false, shadow: false });
      put(grp, boxG(.04, .2, d * .82), mat, w / 2 + .02, y, 0, { edges: false, shadow: false });
      put(grp, boxG(w * .82, .2, .04), mat, 0, y, -d / 2 - .02, { edges: false, shadow: false });
      put(grp, boxG(.04, .2, d * .82), mat, -w / 2 - .02, y, 0, { edges: false, shadow: false }); }
  }
  function roofUnits(grp, b, w, d, top) {   // rooftop machinery (ref 4): one pickable unit per console, up to 6
    const n = Math.min(6, b.consoles.length); if (!n) return;
    const cols = Math.min(3, n);
    for (let i = 0; i < n; i++) { const c = b.consoles[i], cx = ((i % cols) - (cols - 1) / 2) * (w / (cols + .4)), cz = (Math.floor(i / cols) - .5) * (d / 2.6);
      put(grp, boxG(.62, .42, .5), M.trim, cx, top, n > 3 ? cz : 0, { uid: c.id }); }
  }

  // ---------------------------------------------------------------- the archetypes
  const ARCH = {
    tower(g, b, win) { const fl = 3 + Math.min(5, b.consoles.length), hh = fl * FH + .6;
      put(g, boxG(3.4, hh, 3.4), M.body, 0, 0, 0, { uid: b.id }); windows(g, 3.4, 3.4, fl, .3, win);
      put(g, boxG(3.8, .28, 3.8), M.roof, 0, hh, 0, { uid: b.id }); put(g, cylG(.05, .05, 3, 6), M.trim, .9, hh + .28, .9, { edges: false });
      return hh + 2.6; },
    gatehouse(g, b, win) { put(g, boxG(2.4, 1.4, 2), M.body, -.6, 0, 0, { uid: b.id }); windows(g, 2.4, 2, 1, .2, win);
      put(g, boxG(4.4, .14, 3), M.roof, 0, 1.9, 0, { uid: b.id }); put(g, boxG(.14, 1.9, .14), M.trim, 1.8, 0, 1.2); put(g, boxG(.14, 1.9, .14), M.trim, 1.8, 0, -1.2);
      put(g, boxG(3.2, .08, .08), M.hot, 2.4, .9, 2, { edges: false }); return 2.4; },
    kiosk(g, b, win) { put(g, cylG(1.1, 1.1, 1.3, 24), M.glass, 0, 0, 0, { uid: b.id, edges: false }); put(g, cylG(.5, .5, 1.3, 12), win, 0, 0, 0, { edges: false });
      put(g, cylG(1.6, 1.6, .15, 28), M.roof, 0, 1.3, 0, { uid: b.id }); return 1.9; },
    hall(g, b, win) { const fl = 1 + Math.min(3, b.consoles.length), hh = 1.1 + fl * .45, L = 5.4, W = 3.4;
      put(g, boxG(L, hh, W), M.body, 0, 0, 0, { uid: b.id }); windows(g, L, W, 1, .2, win);
      put(g, sawtooth(L, .95, W, 4), M.roof, 0, hh, 0, { uid: b.id });
      for (let i = 0; i < 4; i++) put(g, boxG(.05, .8, W * .9), win, -L / 2 + i * L / 4 + .04, hh + .05, 0, { edges: false, shadow: false });
      roofUnits(g, b, L * .5, W * .6, hh); return hh + 1.4; },
    shed(g, b, win) { put(g, boxG(2.5, 1.3, 2.1), M.body, 0, 0, 0, { uid: b.id }); windows(g, 2.5, 2.1, 1, .1, win);
      put(g, boxG(.9, .5, .7), M.trim, .3, 1.3, 0, { uid: b.id }); put(g, cylG(.18, .18, .7, 10), M.trim, -.7, 1.3, .4); return 2.1; },
    warehouse(g, b, win) { put(g, boxG(4, 1.6, 2.8), M.body, 0, 0, 0, { uid: b.id }); put(g, prism(4, .8, 2.8), M.roof, 0, 1.6, 0, { uid: b.id });
      put(g, boxG(1.3, 1.1, .05), M.trim, -.8, 0, 1.42, { edges: false }); put(g, boxG(.9, .16, .05), win, 1.1, 1.1, 1.42, { edges: false, shadow: false });
      roofUnits(g, b, 2.4, 1.2, 2.0); return 2.6; },
    silo(g, b, win) { const n = Math.max(1, Math.min(4, 1 + Math.ceil(b.consoles.length / 8))), hh = 2.8 + Math.min(26, b.consoles.length) * .09;
      for (let i = 0; i < n; i++) { const a = n === 1 ? 0 : i / n * Math.PI * 2, x = n === 1 ? 0 : Math.cos(a) * 1.15, z = n === 1 ? 0 : Math.sin(a) * 1.15;
        put(g, cylG(.85, .85, hh, 22), M.body, x, 0, z, { uid: b.id }); put(g, new THREE.ConeGeometry(.85, .55, 22).translate(0, .275, 0), M.roof, x, hh, z, { uid: b.id });
        put(g, cylG(.87, .87, .14, 22), win, x, hh * .72, z, { edges: false, shadow: false }); }
      return hh + 1.2; },
    pavilion(g, b, win) { put(g, boxG(3.4, .12, 3.2), M.plot, 0, 0, 0, { edges: false }); put(g, boxG(3.2, 1, 3), M.glass, 0, .12, 0, { uid: b.id });
      put(g, boxG(1.6, .7, 1.4), win, 0, .12, 0, { edges: false, shadow: false }); put(g, boxG(3.9, .12, 3.7), M.roof, 0, 1.12, 0, { uid: b.id }); return 1.7; },
    glasshouse(g, b, win) { put(g, boxG(3.2, 1.2, 2.4), M.glass, 0, 0, 0, { uid: b.id }); put(g, prism(3.2, .9, 2.4), M.glass, 0, 1.2, 0, { uid: b.id });
      put(g, boxG(2.2, .5, 1.4), win, 0, 0, 0, { edges: false, shadow: false }); return 2.5; },
    workshop(g, b, win) { put(g, boxG(2.8, 1.4, 2.2), M.body, -.5, 0, 0, { uid: b.id }); windows(g, 2.8, 2.2, 1, .2, win);
      const m = lattice(.12, .45, 4.6); m.position.set(1.6, 0, -.6); g.add(m); const bea = put(g, new THREE.SphereGeometry(.14, 10, 8), M.hot, 1.6, 4.7, -.6, { edges: false });
      bea.userData.beacon = true; return 5.2; },
    cooling(g, b, win) { const hh = 3.4 + Math.min(4, b.consoles.length) * .3, pts = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(1.05 + 1.1 * Math.pow(t - .68, 2), t * hh)); }
      const geo = new THREE.LatheGeometry(pts, 30); put(g, geo, M.body, 0, 0, 0, { uid: b.id, edges: false });
      const rim = put(g, new THREE.TorusGeometry(1.17, .05, 6, 30), win, 0, hh, 0, { edges: false, rx: Math.PI / 2 }); rim.userData.rim = true;
      g.userData.steamAt = hh; return hh + 1; },
    provider(g, b) { put(g, boxG(2.8, 1.15, 1.15), DM[g.userData.d].acc, 0, 0, 0, { uid: b.id });
      for (let i = 1; i < 6; i++) put(g, boxG(.04, 1.1, 1.18), M.trim, -1.4 + i * .466, .02, 0, { edges: false, shadow: false });
      put(g, boxG(1, .9, 1.1), M.body, 2, 0, 0, { uid: b.id }); return 1.8; },
    dock(g, b) { put(g, boxG(6.4, .25, 5), M.plot, 0, 0, 0, { uid: b.id });
      put(g, boxG(.18, 3.2, .18), M.trim, -3, .25, -2.3); put(g, boxG(.18, 3.2, .18), M.trim, 3, .25, -2.3); put(g, boxG(6.3, .22, .3), M.hot, 0, 3.4, -2.3, { edges: false });
      b.consoles.forEach((c, i) => { const col = i % 3, row = Math.floor(i / 3) % 3, lay = Math.floor(i / 9);
        put(g, boxG(1.85, .8, .95), i % 2 ? DM[g.userData.d].acc : M.trim, -2 + col * 2, .25 + lay * .82, -1 + row * 1.15, { uid: c.id }); });
      return 3.8; },
    substation(g, b) { put(g, boxG(6.6, .1, 5.4), M.plot, 0, 0, 0, { uid: b.id });
      const fence = new THREE.LineSegments(edgesOf(boxG(6.6, .8, 5.4)), M.wire); g.add(fence);
      b.consoles.forEach((c, i) => { const col = i % 6, row = Math.floor(i / 6); const x = -2.75 + col * 1.1, z = -2.1 + row * 1.05;
        put(g, boxG(.7, .75, .55), M.body, x, .1, z, { uid: c.id }); put(g, cylG(.06, .06, .35, 6), M.trim, x - .18, .85, z, { edges: false }); put(g, cylG(.06, .06, .35, 6), M.trim, x + .18, .85, z, { edges: false }); });
      return 2.2; },
    chimney(g, b, win) { put(g, boxG(2.2, 1, 1.8), M.body, -.6, 0, 0, { uid: b.id }); put(g, cylG(.32, .45, 5.4, 16), M.body, .9, 0, 0, { uid: b.id });
      put(g, cylG(.34, .34, .25, 16), M.hot, .9, 4.8, 0, { edges: false }); g.userData.steamAt = 5.6; g.userData.steamX = .9; return 6; },
    bunker(g, b, win) { put(g, new THREE.CylinderGeometry(1.3, 1.3, 3.2, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), M.body, 0, 0, 0, { uid: b.id });
      put(g, boxG(1, .9, .6), M.trim, 0, 0, 1.6, { uid: b.id }); put(g, boxG(.5, .12, .05), win, 0, .6, 1.92, { edges: false, shadow: false }); return 1.8; },
    watertower(g, b, win) { for (const [x, z] of [[-.8, -.8], [.8, -.8], [-.8, .8], [.8, .8]]) put(g, cylG(.07, .07, 3, 6), M.trim, x, 0, z, { edges: false });
      put(g, cylG(1.2, 1.2, 1.3, 22), M.body, 0, 3, 0, { uid: b.id }); put(g, new THREE.ConeGeometry(1.25, .55, 22).translate(0, .275, 0), M.roof, 0, 4.3, 0, { uid: b.id });
      put(g, cylG(1.22, 1.22, .12, 22), win, 0, 3.6, 0, { edges: false, shadow: false }); return 5.2; },
    meta(g, b) { put(g, boxG(1.8, .2, 1.8), M.plot, 0, 0, 0, { edges: false }); const s = put(g, boxG(.7, 4.2, 1.6), M.mono, 0, .2, 0, { uid: b.id });
      const e = new THREE.LineSegments(edgesOf(boxG(.7, 4.2, 1.6)), DM[g.userData.d].line); e.position.copy(s.position); g.add(e); return 5; },
  };

  // ---------------------------------------------------------------- lay out the districts
  const CELL = 8.4, B = new Map();   // building id → { grp, top, pos, d, win, edges[], ring }
  const plots = [];
  const rnd = (s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(20261206);
  for (const d of D.districts) {
    const n = d.buildings.length, cols = d.cols, rows = Math.ceil(n / cols);
    const x0 = d.at[0] - (cols - 1) / 2 * CELL, z0 = d.at[1];
    const w = cols * CELL + 2, dz = rows * CELL + 2, cx = d.at[0], cz = z0 + (rows - 1) / 2 * CELL;
    const plot = new THREE.Mesh(boxG(w, .1, dz), M.plot); plot.position.set(cx, 0, cz); plot.receiveShadow = true; scene.add(plot);
    const outline = new THREE.LineSegments(edgesOf(boxG(w, .1, dz)), DM[d.id].line); outline.position.copy(plot.position); scene.add(outline);
    plots.push({ d, cx, cz, w, dz, corner: new THREE.Vector3(cx - w / 2, .2, cz + dz / 2) });
    d.buildings.forEach((b, i) => {
      const grp = new THREE.Group(); grp.userData.d = d.id; grp.userData.bid = b.id;
      const x = x0 + (i % cols) * CELL, z = z0 + Math.floor(i / cols) * CELL;
      grp.position.set(x, .1, z); grp.rotation.y = 0;
      const win = M.win.clone();
      const fn = ARCH[b.archetype] || ARCH.shed;
      const top = fn(grp, b, win);
      const ring = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.6, 48), M.hot); ring.rotation.x = -Math.PI / 2; ring.position.y = .06; ring.visible = false; grp.add(ring);
      scene.add(grp);
      const edges = []; grp.traverse(o => { if (o.isLineSegments && o.material === M.edge) edges.push(o); });
      B.set(b.id, { grp, top, pos: new THREE.Vector3(x, top + .1, z), d, b, win, edges, ring, steam: [] });
    });
  }
  // conduits inside a district (ref 2): from the head building, L-shaped on the plot
  const flows = [];
  for (const d of D.districts) {
    const head = B.get(d.buildings[0].id);
    for (const b of d.buildings.slice(1)) { const t = B.get(b.id);
      const pts = [new THREE.Vector3(head.grp.position.x, .16, head.grp.position.z), new THREE.Vector3(head.grp.position.x, .16, t.grp.position.z), new THREE.Vector3(t.grp.position.x, .16, t.grp.position.z)];
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), DM[d.id].line));
      t.path = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0); }
  }
  // power lines from the substation to every district's head, on pylons
  const subst = [...B.values()].find(x => x.b.archetype === 'substation') || B.get(D.districts[0].buildings[0].id);
  for (const d of D.districts) {
    const head = B.get(d.buildings[0].id); if (head === subst) continue;
    const a = subst.grp.position, z = head.grp.position, len = a.distanceTo(z), n = Math.max(2, Math.round(len / 11));
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const p = new THREE.Vector3().lerpVectors(a, z, i / n); const top = new THREE.Vector3(p.x, 3.6, p.z);
      if (i > 0 && i < n) { const l = lattice(.08, .3, 3.6); l.position.set(p.x, 0, p.z); scene.add(l);
        const arm = new THREE.Mesh(boxG(1.6, .06, .06), M.trim); arm.position.set(p.x, 3.4, p.z); arm.lookAt(z.x, 3.4, z.z); arm.rotateY(Math.PI / 2); scene.add(arm); }
      if (prev) { const mid = new THREE.Vector3().lerpVectors(prev, top, .5); mid.y -= .5;
        const curve = new THREE.QuadraticBezierCurve3(prev, mid, top); scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(10)), M.wire)); }
      prev = top;
    }
  }
  // trees round the edge (ref 4), never on a plot
  const onPlot = (x, z) => plots.some(p => Math.abs(x - p.cx) < p.w / 2 + 3 && Math.abs(z - p.cz) < p.dz / 2 + 3);
  const treeG = new THREE.ConeGeometry(.9, 2.6, 6).translate(0, 1.7, 0), trunkG = cylG(.12, .12, .5, 5);
  for (let i = 0; i < 200; i++) { const a = rnd() * Math.PI * 2, r = 92 + rnd() * 70, x = Math.cos(a) * r * 1.15, z = 30 + Math.sin(a) * r * .8;
    if (onPlot(x, z)) continue; const s = .7 + rnd() * .8, t = new THREE.Mesh(treeG, M.tree); t.position.set(x, 0, z); t.scale.setScalar(s); t.castShadow = true; scene.add(t);
    const k = new THREE.Mesh(trunkG, M.trim); k.position.set(x, 0, z); k.scale.setScalar(s); scene.add(k); }
  // steam sprites (cooling towers, chimneys) and the workers walking the conduits to a running building
  const puff = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const steamMat = new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: .5 });
  for (const x of B.values()) if (x.grp.userData.steamAt) for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(steamMat.clone()); s.userData.t = i / 7; s.visible = false; x.grp.add(s); x.steam.push(s); }
  const workerG = new THREE.SphereGeometry(.16, 8, 6);
  for (const x of B.values()) if (x.path) for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(workerG, M.hot); m.visible = false; m.userData.t = i / 3; scene.add(m); flows.push({ x, m }); }

  // ---------------------------------------------------------------- labels (HTML, positioned per frame)
  const LBL = [];
  for (const p of plots) { const e = h('div', { class: 'lbl dist' }, p.d.hu, h('small', null, p.d.code + ' · ' + p.d.plant)); labelsEl.append(e); LBL.push({ e, v: p.corner, dist: true }); }
  for (const x of B.values()) { const e = h('div', { class: 'lbl' }, x.b.hu); labelsEl.append(e); LBL.push({ e, v: x.pos, id: x.b.id }); }
  let showLabels = !!SET.labels;

  // ---------------------------------------------------------------- theme
  function applyTheme() {
    const light = ROOT.dataset.theme === 'light', mode = ROOT.dataset.color;
    const bg = css('--fk-bg'), panel = css('--fk-panel'), text = css('--fk-text'), t3 = css('--fk-text-3'), l2 = css('--fk-line-2'), hot = css('--fk-hot');
    scene.background = bg; fog = light ? null : new THREE.Fog(bg, 220, 520);
    M.ground.map && M.ground.map.dispose(); M.ground.map = dotTexture(bg.clone().lerp(panel, .35), l2); M.ground.color.set(0xffffff); M.ground.needsUpdate = true;
    M.plot.color.copy(panel).lerp(bg, .2);
    M.body.color.copy(light ? new THREE.Color(0xf6f5f2) : panel.clone().lerp(text, .2));
    M.roof.color.copy(light ? new THREE.Color(0x9b9a97) : panel.clone().lerp(text, .1));
    M.trim.color.copy(light ? new THREE.Color(0x6a6967) : panel.clone().lerp(text, .18));
    M.glass.color.copy(light ? new THREE.Color(0xbfd0d8) : t3);
    M.mono.color.copy(light ? new THREE.Color(0x111111) : new THREE.Color(0x050506));
    M.hot.color.copy(hot); M.hot.emissive.copy(hot); M.hot.emissiveIntensity = light ? .25 : .7;
    M.tree.color.copy(mode === 'mono' ? t3.clone().lerp(bg, .4) : new THREE.Color().setHSL(.4, mode === 'full' ? .2 : .06, light ? .5 : .085));
    M.edge.color.copy(light ? new THREE.Color(0x2a2a2a) : l2.clone().lerp(text, .15)); M.edge.opacity = light ? .35 : .55;
    M.edgeHot.color.copy(hot); M.wire.color.copy(t3);
    const winC = mode === 'mono' ? new THREE.Color(0xffffff) : mode === 'full' ? new THREE.Color(0xffc979) : new THREE.Color(0xe9dfcb);
    M.win.color.copy(winC); M.win.emissive.copy(winC); M.win.emissiveIntensity = light ? .08 : .55;
    for (const x of B.values()) { x.win.color.copy(winC); x.win.emissive.copy(winC); x.baseWin = light ? .08 : .55; x.win.emissiveIntensity = x.baseWin; }
    for (const d of D.districts) { const hue = (DHUE[d.id] ?? 0) / 360;
      const c = mode === 'mono' ? t3.clone() : new THREE.Color().setHSL(hue, mode === 'full' ? .7 : .16, light ? .45 : .58);
      DM[d.id].line.color.copy(c); DM[d.id].acc.color.copy(mode === 'mono' ? (light ? new THREE.Color(0xd8d8d6) : panel.clone().lerp(text, .14)) : new THREE.Color().setHSL(hue, mode === 'full' ? .45 : .1, light ? .62 : .3));
      d._css = '#' + c.getHexString(); }
    hemi.color.copy(light ? new THREE.Color(0xffffff) : text.clone().lerp(bg, .4)); hemi.groundColor.copy(bg); hemi.intensity = light ? 1.1 : .9;
    sun.intensity = light ? 1.7 : 1.25; sun.color.copy(mode === 'full' && !light ? new THREE.Color(0xd9e2ff) : new THREE.Color(0xffffff));
    renderer.shadowMap.enabled = !!SET.shadows; dirty = true;
  }

  // ---------------------------------------------------------------- camera
  let W = 1, H = 1, dirty = true, paused = false, fog = null;
  function resize() { const r = host.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); renderer.setSize(W, H, false); persp.aspect = W / H; persp.updateProjectionMatrix(); dirty = true; }
  new ResizeObserver(resize).observe(host);
  function placeCamera() {
    const cam = V.mode === 'iso' ? ortho : persp;
    scene.fog = V.mode === 'iso' ? null : fog;      // the orthographic camera stands far off: fog would swallow the whole site
    const dir = new THREE.Vector3(Math.sin(V.yaw) * Math.cos(V.pitch), Math.sin(V.pitch), Math.cos(V.yaw) * Math.cos(V.pitch));
    const tgt = new THREE.Vector3(V.tx, 0, V.tz);
    cam.position.copy(tgt).addScaledVector(dir, V.mode === 'iso' ? 600 : V.dist); cam.lookAt(tgt);
    if (V.mode === 'iso') { const hh = V.dist * .36; ortho.left = -hh * W / H; ortho.right = hh * W / H; ortho.top = hh; ortho.bottom = -hh; ortho.updateProjectionMatrix(); }
    return cam;
  }
  const lerpK = () => SET.motion ? .14 : 1;
  function stepView() {
    let moved = false;
    for (const k of ['tx', 'tz', 'yaw', 'pitch', 'dist']) { const d = G[k] - V[k]; if (Math.abs(d) > 1e-4) { V[k] += d * lerpK(); moved = true; } else V[k] = G[k]; }
    return moved;
  }
  function setView(mode) {
    V.mode = G.mode = mode;
    if (mode === 'iso') { G.pitch = ISO_PITCH; G.yaw = Math.PI / 4 + Math.round((G.yaw - Math.PI / 4) / (Math.PI / 2)) * Math.PI / 2; }
    else G.pitch = Math.max(G.pitch, .5);
    dirty = true;
  }
  function focus(id) { const p = plots.find(x => x.d.id === id); if (!p) return; G.tx = p.cx; G.tz = p.cz; G.dist = Math.max(70, Math.max(p.w, p.dz) * 2.1); dirty = true; }
  function reset() { Object.assign(G, HOME); if (V.mode === 'iso') G.pitch = ISO_PITCH; dirty = true; }
  function rotate(dir) { G.yaw += dir * Math.PI / 2; dirty = true; }
  function zoom(f) { G.dist = Math.max(28, Math.min(520, G.dist * f)); dirty = true; }

  // ---------------------------------------------------------------- input: orbit / pan / zoom, hover, click
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  let drag = null, hover = null, sel = null;
  function pick(e) {
    const r = canvas.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(mouse, V.mode === 'iso' ? ortho : persp);
    const hit = ray.intersectObjects(pickables, false).find(x => x.object.visible);
    return hit ? hit.object.userData.uid : null;
  }
  function highlight(id, yes) {
    const x = UNITS.get(id); if (!x) return; const bx = B.get(x.b.id); if (!bx) return;
    for (const e of bx.edges) e.material = yes || sel === x.b.id ? M.edgeHot : M.edge;
  }
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, btn: e.button, shift: e.shiftKey }; canvas.classList.add('drag'); });
  canvas.addEventListener('pointermove', e => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      const pan = V.mode === 'iso' || drag.btn === 2 || drag.shift;
      if (pan) { const s = V.mode === 'iso' ? (V.dist * .72) / H : V.dist * .0014;
        const rx = Math.cos(G.yaw), rz = -Math.sin(G.yaw), ax = -Math.sin(G.yaw), az = -Math.cos(G.yaw);
        const ky = V.mode === 'iso' ? 1 / Math.sin(ISO_PITCH) : 1.4;
        G.tx -= rx * dx * s; G.tz -= rz * dx * s; G.tx += ax * dy * s * ky; G.tz += az * dy * s * ky; V.tx = G.tx; V.tz = G.tz; }
      else { G.yaw -= dx * .006; G.pitch = Math.max(.18, Math.min(1.45, G.pitch + dy * .005)); V.yaw = G.yaw; V.pitch = G.pitch; }
      dirty = true; cb.onHover && cb.onHover(null); return;
    }
    const id = pick(e);
    if (id !== hover) { if (hover) highlight(hover, false); hover = id; if (hover) highlight(hover, true); canvas.classList.toggle('hover', !!hover); dirty = true; }
    cb.onHover && cb.onHover(hover ? { id: hover, x: e.clientX, y: e.clientY, anchor: anchorOf(hover) } : null);
  });
  canvas.addEventListener('pointerup', e => {
    canvas.classList.remove('drag'); if (!drag) return;
    const moved = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 5, btn = drag.btn; drag = null;
    if (moved || btn !== 0) return;
    const id = pick(e); if (!id) { select(null); return; }
    const x = UNITS.get(id);
    if (x.console || !x.u.consoles.length || x.u.kind === 'meta') cb.onLaunch && cb.onLaunch(id); else select(id);
  });
  canvas.addEventListener('dblclick', e => { const id = pick(e); if (id) cb.onLaunch && cb.onLaunch(id); });
  canvas.addEventListener('pointerleave', () => { if (hover) highlight(hover, false); hover = null; cb.onHover && cb.onHover(null); dirty = true; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.pow(1.0018, e.deltaY)); }, { passive: false });
  canvas.addEventListener('keydown', e => { const k = e.key;
    if (k === 'q' || k === 'Q') rotate(-1); else if (k === 'e' || k === 'E') rotate(1); else if (k === '+' || k === '=') zoom(.85); else if (k === '-') zoom(1.18);
    else if (k === 'Home') reset(); else return; e.preventDefault(); });
  function select(id) {
    const prev = sel; sel = id ? UNITS.get(id).b.id : null;
    if (prev) highlight(prev, false); if (sel) highlight(sel, true);
    if (sel) { const bx = B.get(sel); G.tx = bx.grp.position.x; G.tz = bx.grp.position.z + 6; G.dist = Math.min(G.dist, 110); }
    cb.onSelect && cb.onSelect(sel); dirty = true;
  }
  const _v = new THREE.Vector3();
  function project(v) { _v.copy(v).project(V.mode === 'iso' ? ortho : persp); return { x: (_v.x + 1) / 2 * W, y: (1 - _v.y) / 2 * H, z: _v.z }; }
  function anchorOf(id) { const x = UNITS.get(id); const bx = x && B.get(x.b.id); if (!bx) return null; const p = project(bx.pos), r = canvas.getBoundingClientRect(); return { x: r.left + p.x, y: r.top + p.y }; }

  // ---------------------------------------------------------------- frame loop: view easing, running activity, labels
  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    if (paused) return;
    const dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime, anim = SET.motion;
    const moved = stepView();
    let active = false;
    for (const x of B.values()) {
      const run = RUN.has(x.b.id) || x.b.consoles.some(c => RUN.has(c.id));
      x.ring.visible = run;
      if (run) { active = true; x.win.emissiveIntensity = x.baseWin * (anim ? 1.6 + Math.sin(t * 3 + x.grp.position.x) * .6 : 1.8); x.ring.material = M.hot; x.ring.scale.setScalar(anim ? 1 + (t % 1.6) * .08 : 1); }
      else if (x.win.emissiveIntensity !== x.baseWin) { x.win.emissiveIntensity = x.baseWin; dirty = true; }
      for (const s of x.steam) { s.visible = run && anim; if (!s.visible) continue; s.userData.t = (s.userData.t + dt * .25) % 1; const k = s.userData.t;
        s.position.set((x.grp.userData.steamX || 0) + Math.sin(k * 6 + t) * .3, x.grp.userData.steamAt + k * 4, 0); s.scale.setScalar(1 + k * 2.6); s.material.opacity = (1 - k) * .45; }
      x.grp.traverse(o => { if (o.userData.beacon) o.visible = !anim || (t * 1.3 % 1) < .5; });
    }
    for (const f of flows) { const run = RUN.has(f.x.b.id) || f.x.b.consoles.some(c => RUN.has(c.id)); f.m.visible = run && anim; if (!f.m.visible) continue;
      f.m.userData.t = (f.m.userData.t + dt * .35) % 1; f.m.position.copy(f.x.path.getPointAt(f.m.userData.t)); f.m.position.y = .32; }
    if (!(moved || dirty || active || anim)) return;
    const cam = placeCamera();
    renderer.render(scene, cam);
    for (const l of LBL) {
      const run = l.id && (RUN.has(l.id) || UNITS.get(l.id).u.consoles.some(c => RUN.has(c.id)));
      // building labels only once zoomed in (topology first, text second); hovered, selected and running ones always
      const want = l.dist || (showLabels && V.dist < 105) || run || l.id === hover || l.id === sel;
      if (!want) { if (l.e.style.display !== 'none') l.e.style.display = 'none'; continue; }
      const p = project(l.v);
      if (p.z > 1 || p.x < -200 || p.x > W + 50 || p.y < -40 || p.y > H + 40) { l.e.style.display = 'none'; continue; }
      l.e.style.display = ''; l.e.classList.toggle('run', !!run);
      l.e.style.transform = l.dist ? `translate(${p.x | 0}px,${(p.y + 8) | 0}px)` : `translate(${p.x | 0}px,${(p.y - 40) | 0}px)`;
      if (l.dist) l.e.style.color = '';
    }
    dirty = false;
  }
  applyTheme(); resize(); frame();
  return {
    setView, focus, reset, rotate, zoom, select, applyTheme, resize,
    setLabels(v) { showLabels = v; dirty = true; },
    pause(v) { paused = v; if (!v) { clock.getDelta(); dirty = true; } },
    districtColor: id => (D.districts.find(d => d.id === id) || {})._css || '',
    get mode() { return V.mode; },
  };
}
