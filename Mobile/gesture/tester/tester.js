// Kézjel teszter (WP M76): many methods on the same hand at once. Each technique is one entry in a list
// (TRACKERS, CLASSIFIERS, FILTERS, MAPPINGS, CLICKS) with the same shape, so adding one is adding an entry.
// Every frame goes through ALL of them; the tabs pick which one drives the cursor, the border and the clicks,
// and the target practice scores the chosen combination. Built into one file by Mobile/gesture/sync-web.js.
{
  'use strict';
  const K = window.Kezjel, S = window.KezjelSynth, C = window.KezjelCore, { T, mods, bus } = C;
  // ---- every threshold a detector decides with (the Beállítások tab draws these; packs and analyze.js tune them)
  const td = (g, key, label, def, min, max, step, unit) => T.def(key, { group: g, label, def, min, max, step, unit: unit || '' });
  td('Kattintás', 'clk.p3d.on', 'Csippentés 3D: zár', 0.30, 0.1, 0.6, 0.01, '× tenyér');
  td('Kattintás', 'clk.p3d.off', 'Csippentés 3D: enged', 0.45, 0.2, 0.9, 0.01, '× tenyér');
  td('Kattintás', 'clk.p2d.on', 'Csippentés 2D: zár', 0.45, 0.2, 0.9, 0.01, '× bütyök');
  td('Kattintás', 'clk.thumb.on', 'Hüvelyk az oldalon: zár', 0.33, 0.15, 0.7, 0.01, '× tenyér');
  td('Kattintás', 'clk.tap.drop', 'Ujjkoppintás: bicsaklás', 0.12, 0.04, 0.4, 0.01);
  td('Kattintás', 'clk.dwell.ms', 'Megállás: idő', 700, 300, 2000, 50, 'ms');
  td('Kattintás', 'clk.dwell.px', 'Megállás: tűrés', 14, 4, 60, 1, 'px');
  td('Tekerő', 'knob.grab', 'Megfogás ideje', 150, 40, 600, 10, 'ms');
  td('Tekerő', 'knob.release', 'Elengedés ideje', 180, 40, 600, 10, 'ms');
  td('Tekerő', 'knob.min', 'Legkisebb tekerés', 8, 2, 40, 1, '°');
  td('Tekerő', 'claw.min', 'Karom: legalább hajlított', 0.5, 0.2, 0.8, 0.01);
  td('Tekerő', 'claw.max', 'Karom: legfeljebb nyújtott', 0.9, 0.6, 1, 0.01);
  td('Mozdulat', 'seg.start', 'Mozdulat kezdete (energia)', 0.28, 0.1, 1, 0.01);
  td('Mozdulat', 'seg.stop', 'Mozdulat vége (energia)', 0.12, 0.03, 0.5, 0.01);
  td('Mozdulat', 'seg.hold', 'Megállás a végén', 160, 60, 600, 10, 'ms');
  td('Mozdulat', 'mot.ok', 'Egyezés határa', 0.3, 0.1, 0.8, 0.01);
  td('Csippentés', 'pinch.p3', 'Három ujj: hegyek közel', 0.38, 0.2, 0.7, 0.01, '× tenyér');
  td('Csippentés', 'pinch.on', 'Egy ujj: hegyek közel', 0.30, 0.15, 0.6, 0.01, '× tenyér');
  td('Csippentés', 'pinch.apart', 'A többi ujj távol', 0.45, 0.25, 0.9, 0.01, '× tenyér');
  td('Csettintés', 'snap.arm', 'Élesítés: hüvelyk a középsőn', 0.32, 0.15, 0.6, 0.01, '× tenyér');
  td('Csettintés', 'snap.win', 'Csattanás ideje', 200, 80, 500, 10, 'ms');
  td('Csettintés', 'snap.open', 'Hüvelyk elválik', 0.6, 0.3, 1.2, 0.01, '× tenyér');
  td('Csettintés', 'snap.fuse', 'Kamera + mikrofon egyezés', 250, 60, 600, 10, 'ms');
  td('Csettintés', 'snap.mic', 'Mikrofon csúcs', 0.08, 0.02, 0.5, 0.01);
  td('Ujjsor', 'row.straight', 'Ujjak nyújtva', 0.85, 0.6, 1, 0.01);
  td('Ujjsor', 'row.toward', 'Ujjak a kamerába', 0.6, 0.2, 0.95, 0.01);
  td('Ujjsor', 'row.q4', 'Négy hegy egy vonalban', 0.2, 0.05, 0.5, 0.01);
  td('Ujjsor', 'row.q5', 'Öt hegy egy vonalban', 0.3, 0.05, 0.6, 0.01);
  td('Pöccintés', 'flick.W', 'Csukló: sebesség', 1.2, 0.5, 3, 0.05, 'képszélesség/s');
  td('Pöccintés', 'flick.F', 'Ujj: sebesség', 1.0, 0.4, 3, 0.05, 'képszélesség/s');
  td('Pöccintés', 'flick.still', 'Ujj: a kéz közben áll', 0.45, 0.1, 1.2, 0.05);
  td('Pöccintés', 'flick.jump', 'Ugrásszűrő (egy lépés aránya)', 0.7, 0.4, 1, 0.01);
  td('Pöccintés', 'flick.win', 'Mérési ablak', 90, 50, 200, 5, 'ms');
  td('Pöccintés', 'flick.diag', 'Átló elutasítása', 1.6, 1, 3, 0.05, '×');
  td('Pöccintés', 'flick.back', 'Visszaút figyelmen kívül', 450, 150, 900, 10, 'ms');
  td('Pöccintés', 'flick.pinch', 'Csippentés után szünet', 350, 0, 800, 10, 'ms');
  td('Pöccintés', 'flick.combo', 'Kombó: második lépés ideje', 1600, 600, 4000, 50, 'ms');
  td('Rajz', 'draw.rest', 'Rajz vége (szünet)', 700, 300, 2000, 50, 'ms');
  td('Rajz', 'draw.min', 'Legkisebb rajz', 0.12, 0.04, 0.5, 0.01);
  td('Rajz', 'draw.ok', 'Egyezés határa', 4.5, 1.5, 9, 0.1);
  td('Tájolás', 'ori.n', 'Tájolás biztos (normális)', 0.6, 0.3, 0.95, 0.01);
  td('Tájolás', 'ori.sidebar', 'Oldalsáv érzékenysége', 3.5, 1, 8, 0.1, '×');
  // ---- module switches: off = not run, nothing fired
  [['pose', 'Pózok', 'a pózfelismerők'], ['clicks', 'Kattintások', 'mind a hat kattintásmódszer'], ['knob', 'Tekerő', 'megfogás + csavarás'],
    ['motion', 'Mozdulatok', 'kivágás + összevetés (DTW)'], ['pinch', 'Csippentések', 'mutató / középső / gyűrűs / három ujj'],
    ['snap', 'Csettintés', 'kamera (+ mikrofon)'], ['row', 'Ujjsor', 'négy / öt ujjhegy egy vonalban'], ['flick', 'Pöccintések', 'csukló / ujj, kombók'],
    ['draw', 'Rajzolás', 'alakzatok a levegőbe'], ['orient', 'Tájolás', 'tenyér iránya a gesztus elején'],
  ].forEach(([id, label, desc]) => mods.def(id, { label, desc, group: 'Felismerők' }));
  mods.def('hands2', { label: 'Két kéz', desc: 'a követő két kezet keres (két kezes Minority Report gesztusokhoz); lassabb', group: 'Követés', on: false });
  const $ = (id) => document.getElementById(id);
  // MediaPipe: from the site's own mp/ folder when it has one (the Pages deploy puts it there, the service worker
  // caches it: the tester then works offline), else from the CDN (a mailed copy, a local server without mp/).
  let MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  const MODEL = {
    hl: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    gr: 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
    face: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  };
  const mpLocal = (async () => {
    if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return false;
    try {
      const r = await fetch('mp/mp.json', { cache: 'no-cache' });
      const doc = r.ok ? await r.json() : null;
      if (!doc || doc.format !== 'vrg-kezjel-mp' || doc.version !== 1 || doc.tasksVision !== '0.10.14') return false;
      const at = (p) => new URL('mp/' + p, location.href).href;
      MP = at('tasks-vision');
      for (const f of doc.files) if (f.id && MODEL[f.id]) MODEL[f.id] = at(f.path);
      return true;
    } catch (e) { return false; }
  })();
  async function loadVision() {
    if (vision) return vision;
    await mpLocal;
    const mod = await import(`${MP}/vision_bundle.mjs`);
    vision = { mod, files: await mod.FilesetResolver.forVisionTasks(`${MP}/wasm`) };
    return vision;
  }
  const KEY = 'vrg.kezjel.tester.v1';
  const W = 1920, H = 1080;                      // the simulated screen
  // Grafit: colour only where it means something, desaturated; white phosphor = the hand is yours and live
  const INK = { NONE: '#7a7a77', OPEN: '#f2f2ef', OTHER: '#a3a3a0', POINT: '#9fc8a6', PINCH: '#d6c28f', PINCH2: '#d6c28f', TWO: '#bdb4d8', FIST: '#5e5e5b', KNOB: '#d4b48f' };
  const SIDE = { palm: '#d4b48f', back: '#a9bad3' };      // which side of the hand faces the camera
  const PAL = ['#f2f2ef', '#a9bad3', '#d6c28f', '#bdb4d8', '#e39d93', '#9fc8a6', '#d4b48f'];
  const POSES = ['OPEN', 'POINT', 'PINCH', 'PINCH2', 'TWO', 'FIST', 'KNOB'];
  const POSE_NAME = (l) => (l === 'KNOB' ? 'Tekerőfogás' : K.POSE_HU[l] || l);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  // ---------------- settings ----------------
  let cfg = { vocPen: 'point', shapes: [], facing: 'user', mirror: true, ysrc: 'depth', speed: 1, clutch: 'point', trk: { hlg: true }, pose: 'k3d', flt: 'euro', map: 'relK', clk: 'p3d', knn: {}, results: [],
    side: 'auto', att: { on: false, method: 'gaze', gate: 'off', every: 2, cal: {} }, knob: { grip: 'claw', roll: 'r3d', sens: 0.5, acc: 1.5, step: 0, value: 50 }, mot: { match: 'dtw', builtin: true }, motions: [] };
  try {
    const st = JSON.parse(localStorage.getItem(KEY) || '{}');
    cfg = Object.assign(cfg, st, { knob: Object.assign(cfg.knob, st.knob || {}), att: Object.assign(cfg.att, st.att || {}), mot: Object.assign(cfg.mot, st.mot || {}) });
  } catch (e) { /* defaults */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* ignore */ } };
  function axes() {
    const sx = cfg.facing === 'user' ? -1 : 1;
    return cfg.ysrc === 'depth' ? [sx, 0, 0, 0, 0, -0.85] : [sx, 0, 0, 0, 1, 0];
  }

  // ---------------- trackers ----------------
  const TRACKERS = [
    { id: 'hlg', name: 'Kézpontok · GPU', desc: 'MediaPipe Hand Landmarker, grafikus gyorsítással', kind: 'hl', delegate: 'GPU' },
    { id: 'hlc', name: 'Kézpontok · CPU', desc: 'ugyanaz a modell processzoron (összevetéshez)', kind: 'hl', delegate: 'CPU' },
    { id: 'gr', name: 'Gesztus-felismerő (ML)', desc: 'MediaPipe Gesture Recognizer: pontok + kész gesztuscímke', kind: 'gr', delegate: 'GPU' },
    { id: 'mot', name: 'Mozgáskövetés (ML nélkül)', desc: 'képkülönbség 80×60-on: hol mozdul valami', kind: 'mot' },
  ];
  for (const t of TRACKERS) Object.assign(t, { inst: null, ms: 0, state: 'ki', res: null, loading: false });
  let vision = null;
  async function loadTracker(t) {
    if (t.kind === 'mot') { t.state = 'fut'; renderTrk(); return; }
    if (t.inst || t.loading) return;
    t.loading = true; t.state = 'töltődik…'; renderTrk();
    try {
      await loadVision();
      const Cls = t.kind === 'hl' ? vision.mod.HandLandmarker : vision.mod.GestureRecognizer;
      const opt = (delegate) => ({ baseOptions: { modelAssetPath: MODEL[t.kind], delegate }, runningMode: 'VIDEO', numHands: mods.on('hands2') ? 2 : 1,
        minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
      try { t.inst = await Cls.createFromOptions(vision.files, opt(t.delegate)); }
      catch (e) { if (t.delegate === 'GPU') { t.inst = await Cls.createFromOptions(vision.files, opt('CPU')); t.fellBack = true; } else throw e; }
      t.state = t.fellBack ? 'fut (CPU-ra váltott)' : 'fut';
    } catch (e) { t.state = 'hiba: ' + (e && e.message || e); cfg.trk[t.id] = false; }
    t.loading = false; renderTrk();
  }
  // the motion tracker: frame difference on a tiny grey image
  const mot = { c: null, g: null, prev: null, x: 0.5, y: 0.5, amt: 0 };
  function runMotion(src, vw, vh) {
    if (!mot.c) { mot.c = document.createElement('canvas'); mot.c.width = 80; mot.c.height = 60; mot.g = mot.c.getContext('2d', { willReadFrequently: true }); }
    mot.g.drawImage(src, 0, 0, 80, 60);
    const d = mot.g.getImageData(0, 0, 80, 60).data, cur = new Uint8Array(4800);
    let sx = 0, sy = 0, n = 0;
    for (let i = 0; i < 4800; i++) {
      cur[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
      if (mot.prev && Math.abs(cur[i] - mot.prev[i]) > 24) { sx += i % 80; sy += (i / 80) | 0; n++; }
    }
    mot.prev = cur;
    mot.amt = n / 4800;
    if (n > 25) { mot.x += ((sx / n + 0.5) / 80 - mot.x) * 0.35; mot.y += ((sy / n + 0.5) / 60 - mot.y) * 0.35; }
    void vw; void vh;
    return { x: mot.x, y: mot.y, amt: mot.amt, moving: n > 25 };
  }
  const GR_MAP = { Open_Palm: 'OPEN', Pointing_Up: 'POINT', Closed_Fist: 'FIST', Victory: 'TWO' };

  // ---------------- pose classifiers ----------------
  function labelFrom(out, pinch, pinch2) {
    if (pinch) return 'PINCH';
    if (pinch2) return 'PINCH2';
    const n = out.filter(Boolean).length;
    if (n === 0) return 'FIST';
    if (n >= 4) return 'OPEN';
    if (out[0] && n === 1) return 'POINT';
    if (out[0] && out[1] && n === 2) return 'TWO';
    return 'OTHER';
  }
  const angle = (a, b, c) => {   // the bend at b, degrees (0 = straight)
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
    const cos = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / ((Math.hypot(...u) * Math.hypot(...v)) || 1);
    return Math.acos(clamp(cos, -1, 1)) * 180 / Math.PI;
  };
  function knnVec(f) { return [...f.straight, f.thumbStraight, Math.min(f.pinchIndex, 1.5), Math.min(f.pinchMiddle, 1.5)]; }
  const CLASSIFIERS = [
    { id: 'k3d', name: 'Kézjel 3D szabályok', desc: 'ujj-egyenesség és csippentés 3D-ben, hiszterézissel (a motoré)',
      init() { this.pc = new K.PoseClassifier(); }, run(h, f) { return { label: this.pc.classify(f), conf: 1 }; } },
    { id: 'k2d', name: 'Naiv 2D szabály', desc: 'ujjhegy messzebb a csuklótól, mint a középízület, a képen; a szokásos oktatóanyag-módszer',
      run(h) {
        const im = h.image, out = K.L.FINGERS.map((ids) => d2(im[0], im[ids[3]]) > 1.15 * d2(im[0], im[ids[1]]));
        const pal = d2(im[0], im[9]) || 1e-3;
        return { label: labelFrom(out, d2(im[4], im[8]) / pal < 0.3, d2(im[4], im[12]) / pal < 0.3 && out[0]), conf: 1 };
      } },
    { id: 'ang', name: 'Ízületi szögek 3D', desc: 'a közép- és végízület hajlásszögének összege < 70° = kint',
      run(h, f) {
        const w = h.world, out = K.L.FINGERS.map((ids) => angle(w[ids[0]], w[ids[1]], w[ids[2]]) + angle(w[ids[1]], w[ids[2]], w[ids[3]]) < 70);
        return { label: labelFrom(out, f.pinchIndex < 0.3, f.pinchMiddle < 0.3 && f.pinchIndex > 0.45 && f.straight[1] > 0.6), conf: 1 };
      } },
    { id: 'knn', name: 'Saját minták (k-NN)', desc: 'a te kezedről tanított minták közül az 5 legközelebbi szavaz',
      run(h, f) {
        const v = knnVec(f), all = [];
        for (const lab of Object.keys(cfg.knn)) for (const s of cfg.knn[lab]) all.push([s.reduce((a, x, i) => a + (x - v[i]) ** 2, 0), lab]);
        if (all.length < 3) return { label: '—', conf: 0 };
        all.sort((a, b) => a[0] - b[0]);
        const votes = {}; for (const [, l] of all.slice(0, 5)) votes[l] = (votes[l] || 0) + 1;
        const best = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
        return { label: best[0], conf: best[1] / Math.min(5, all.length) };
      } },
    { id: 'gr', name: 'Gesztus-felismerő (ML)', desc: 'a MediaPipe kész címkéi; csak ha a gesztus-felismerő követő fut',
      run(h) {
        if (!h.gesture) return { label: '—', conf: 0 };
        return { label: GR_MAP[h.gesture.name] || (h.gesture.name === 'None' ? 'OTHER' : h.gesture.name), conf: h.gesture.score };
      } },
  ];
  for (const c of CLASSIFIERS) { c.init && c.init(); c.last = { label: 'NONE', conf: 0 }; c.hist = []; }

  // ---------------- filters ----------------
  function Ema(a) { this.a = a; this.y = null; }
  Ema.prototype.f = function (v) { this.y = this.y == null ? v : this.y + this.a * (v - this.y); return this.y; };
  function Median(n) { this.n = n; this.b = []; }
  Median.prototype.f = function (v) { this.b.push(v); if (this.b.length > this.n) this.b.shift(); const s = this.b.slice().sort((a, b) => a - b); return s[s.length >> 1]; };
  function Kalman(q, r) { this.q = q; this.r = r; this.x = null; }
  Kalman.prototype.f = function (z, t) {
    if (this.x == null) { this.x = z; this.v = 0; this.P = [[1e-3, 0], [0, 1]]; this.t = t; return z; }
    const dt = Math.max(1, t - this.t) / 1000; this.t = t;
    const P = this.P, q = this.q;
    // predict (constant velocity)
    this.x += this.v * dt;
    const p00 = P[0][0] + dt * (P[1][0] + P[0][1]) + dt * dt * P[1][1] + q * dt ** 4 / 4;
    const p01 = P[0][1] + dt * P[1][1] + q * dt ** 3 / 2;
    const p11 = P[1][1] + q * dt * dt;
    // update
    const s = p00 + this.r, k0 = p00 / s, k1 = p01 / s, y = z - this.x;
    this.x += k0 * y; this.v += k1 * y;
    this.P = [[(1 - k0) * p00, (1 - k0) * p01], [p01 - k1 * p00, p11 - k1 * p01]];
    return this.x;
  };
  function Euro(mc, b) { this.e = new K.OneEuro(mc, b); }
  Euro.prototype.f = function (v, t) { return this.e.filter(v, t); };
  function Raw() {} Raw.prototype.f = (v) => v;
  const FILTERS = [
    { id: 'raw', name: 'Nyers', desc: 'semmi simítás', color: '#7a7a77', make: () => new Raw() },
    { id: 'ema', name: 'Mozgóátlag (EMA 0,35)', desc: 'egyszerű, de mindig késik', color: '#a9bad3', make: () => new Ema(0.35) },
    { id: 'euro', name: 'One Euro', desc: 'lassan simít, gyorsan követ (a motoré)', color: '#f2f2ef', make: (ch) => (ch === 's' ? new Euro(0.8, 4) : new Euro(1.2, 8)) },
    { id: 'kal', name: 'Kálmán (állandó sebesség)', desc: 'előrejelez: kevés késés, néha túllő', color: '#d6c28f', make: (ch) => new Kalman(ch === 's' ? 4 : 2, 4e-6) },
    { id: 'med', name: 'Medián (5 kocka)', desc: 'kiugrásokat vág, lépcsőzetes', color: '#e39d93', make: () => new Median(5) },
  ];
  const CH = ['ax', 'ay', 's', 'tx', 'ty'];
  for (const f of FILTERS) { f.ch = {}; for (const c of CH) f.ch[c] = f.make(c); f.out = null; f.trace = []; f.noise = 0; f.lag = 0; }
  const rawTrace = [];

  // ---------------- cursor mappings ----------------
  const MAPPINGS = [
    { id: 'relK', name: 'Relatív · bütykök', desc: 'mint az egér: a bütykök elmozdulása; csippentéstől nem ugrik', color: '#9fc8a6' },
    { id: 'relT', name: 'Relatív · ujjhegy', desc: 'a mutatóujj hegye; pontosabbnak tűnik, de csippentéskor elugrik', color: '#a9bad3' },
    { id: 'abs', name: 'Abszolút doboz', desc: 'a kéz helye egy dobozban = a kurzor helye (mint egy érintőképernyő)', color: '#d6c28f' },
    { id: 'joy', name: 'Joystick', desc: 'a középtől mért kitérés = a kurzor sebessége', color: '#bdb4d8' },
    { id: 'mot', name: 'Mozgáskövetés', desc: 'a mozgó képrész közepe, kézpontok nélkül (a mozgáskövető kell hozzá)', color: '#e39d93' },
    { id: 'eng', name: 'Kézjel motor', desc: 'a teljes motor (bütykök, One Euro, gyorsítás), referencia', color: '#f2f2ef' },
  ];
  for (const m of MAPPINGS) Object.assign(m, { x: W / 2, y: H / 2, prev: null, neutral: null, lastT: 0, path: 0 });
  const engine = new K.Engine(null, axes());
  function moveMappings(sig, label, clutch, t, motRes) {
    const A = axes(), gainBase = 2200 * cfg.speed;
    for (const m of MAPPINGS) {
      const dt = m.lastT ? clamp((t - m.lastT) / 1000, 0.001, 0.1) : 0.033; m.lastT = t;
      const ox = m.x, oy = m.y;
      if (m.id === 'eng') continue;
      if (m.id === 'mot') {
        if (motRes && motRes.moving) {
          const mx = cfg.facing === 'user' ? 1 - motRes.x : motRes.x;
          m.x += (clamp((mx - 0.2) / 0.6, 0, 1) * W - m.x) * 0.5; m.y += (clamp((motRes.y - 0.2) / 0.6, 0, 1) * H - m.y) * 0.5;
        }
      } else if (!sig || !clutch) { m.prev = null; m.neutral = null; }
      else if (m.id === 'relK' || m.id === 'relT') {
        const p = m.id === 'relK' ? [sig.ax, sig.ay, sig.s] : [sig.tx, sig.ty, sig.s];
        if (m.prev) {
          const [sx, sy] = K.applyAxes(A, p[0] - m.prev[0], p[1] - m.prev[1], p[2] - m.prev[2]);
          const v = Math.hypot(sx, sy) / dt, g = gainBase * (1 + 1.6 * clamp(v, 0, 3));
          m.x += sx * g; m.y += sy * g;
        }
        m.prev = p;
      } else if (m.id === 'abs') {
        if (!m.neutral) m.neutral = [sig.ax, sig.ay, sig.s, m.x, m.y];
        const [sx, sy] = K.applyAxes(A, sig.ax - m.neutral[0], sig.ay - m.neutral[1], sig.s - m.neutral[2]);
        m.x = m.neutral[3] + sx * 6000 * cfg.speed; m.y = m.neutral[4] + sy * 6000 * cfg.speed;
      } else if (m.id === 'joy') {
        if (!m.neutral) m.neutral = [sig.ax, sig.ay, sig.s];
        const [sx, sy] = K.applyAxes(A, sig.ax - m.neutral[0], sig.ay - m.neutral[1], sig.s - m.neutral[2]);
        const r = Math.hypot(sx, sy), dz = 0.012;
        if (r > dz) { const k = (r - dz) / r * 14000 * cfg.speed * dt; m.x += sx * k; m.y += sy * k; }
      }
      m.x = clamp(m.x, 0, W); m.y = clamp(m.y, 0, H);
      m.path += Math.hypot(m.x - ox, m.y - oy);
    }
    void label;
  }

  // ---------------- click methods ----------------
  const CLICKS = [
    { id: 'p3d', name: 'Csippentés 3D', desc: 'hüvelyk a mutató hegyén, a tenyérhez mérve (hiszterézis 0,30 / 0,45)' },
    { id: 'p2d', name: 'Csippentés 2D', desc: 'ugyanez a képen mérve; ujjhegy a kamerába = gyakran téved' },
    { id: 'tap', name: 'Ujjkoppintás', desc: 'a mutatóujj gyors lebillentése, mint egy egérgomb lenyomása' },
    { id: 'thumb', name: 'Hüvelyk a mutató oldalán', desc: 'a hüvelykujj hegye a mutató középízületéhez ér' },
    { id: 'dwell', name: 'Megállás (0,7 s)', desc: 'ha a kurzor 0,7 s-ig áll, kattint; mozdulni kell az újabbhoz' },
    { id: 'eng', name: 'Kézjel motor', desc: 'csippentés: rövid = kattintás, tartott = húzás (referencia)' },
  ];
  for (const c of CLICKS) Object.assign(c, { on: false, armed: true, n: 0, hotUntil: 0, level: 0, hist: [], since: 0 });
  function runClicks(h, f, t, active, engClicks) {
    const fired = [];
    const hit = (c) => { c.n++; c.hotUntil = t + 220; fired.push(c.id); bus.emit('click:' + c.id); };
    for (const c of CLICKS) {
      if (c.id === 'eng') { if (engClicks) hit(c); c.on = engine.pressed; continue; }
      if (c.id === 'dwell') {
        c.hist.push([t, active.x, active.y]);
        const dms = T.v('clk.dwell.ms'), dpx = T.v('clk.dwell.px');
        while (c.hist.length && t - c.hist[0][0] > dms) c.hist.shift();
        const span = c.hist.length ? Math.max(...c.hist.map((p) => Math.hypot(p[1] - active.x, p[2] - active.y))) : 999;
        const full = c.hist.length > 3 && t - c.hist[0][0] > dms - 50;
        if (!h) { c.level = 0; c.armed = true; continue; }
        if (span > dpx * 4) c.armed = true;
        c.level = c.armed && span < dpx ? clamp((t - c.since) / dms, 0, 1) : 0;
        if (span >= dpx) c.since = t;
        if (c.armed && full && span < dpx) { hit(c); c.armed = false; }
        continue;
      }
      if (!h) { c.on = false; c.level = 0; c.hist = []; continue; }
      if (c.id === 'p3d') {
        const was = c.on; c.on = was ? f.pinchIndex < T.v('clk.p3d.off') : f.pinchIndex < T.v('clk.p3d.on');
        c.level = clamp((1 - f.pinchIndex) / 0.7, 0, 1); if (c.on && !was) hit(c);
      } else if (c.id === 'p2d') {
        const im = h.image, r = d2(im[4], im[8]) / (d2(im[5], im[17]) || 1e-3);
        const was = c.on, on2 = T.v('clk.p2d.on'); c.on = was ? r < on2 + 0.2 : r < on2;
        c.level = clamp((1.5 - r) / 1.05, 0, 1); if (c.on && !was) hit(c);
      } else if (c.id === 'thumb') {
        const r = d3(h.world[4], h.world[6]) / f.palmM;
        const was = c.on, on3 = T.v('clk.thumb.on'); c.on = was ? r < on3 + 0.17 : r < on3;
        c.level = clamp((1.2 - r) / 0.87, 0, 1); if (c.on && !was && f.pinchIndex > 0.45) hit(c);
      } else if (c.id === 'tap') {
        const s0 = f.straight[0];
        c.hist.push([t, s0]); while (c.hist.length && t - c.hist[0][0] > 300) c.hist.shift();
        const top = Math.max(...c.hist.map((p) => p[1])), drop = top - s0;
        const dropT = T.v('clk.tap.drop'); c.level = clamp(drop / dropT, 0, 1);
        if (c.armed && drop > dropT) { hit(c); c.armed = false; }
        if (!c.armed && drop < 0.04) c.armed = true;
        c.on = !c.armed;
      }
    }
    return fired;
  }

  // ---------------- hand geometry: roll, which side faces the camera ----------------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; };
  const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // The back-of-hand normal (world, camera axes). For the synthetic right hand index×pinky from the wrist points
  // out of the back; a left hand mirrors it. MediaPipe's left/right label depends on mirroring, so 'oldal' can flip it.
  function sideOf(h) {
    const w = h.world, n = norm(cross(sub(w[5], w[0]), sub(w[17], w[0])));
    let sg = h.handed === 'Left' ? -1 : 1; if (cfg.side === 'flip') sg = -sg;
    const nz = n[2] * sg;                                  // the camera is at −z from the hand
    return { back: nz < 0, facing: Math.abs(n[2]), n: [n[0] * sg, n[1] * sg, n[2] * sg] };
  }
  // Roll methods: the angle of the knuckle line, measured two ways. Both are unwrapped frame to frame.
  const ROLLS = [
    { id: 'r3d', name: 'Bütyökvonal 3D', desc: 'a mutató→kisujj bütyökvonal szöge a kéz saját előre-tengelye körül (világkoordináta); ujjhegy a kamerába is működik' },
    { id: 'r2d', name: 'Bütyökvonal a képen', desc: 'ugyanez 2D-ben, a kép síkjában; egyszerűbb, de ha a kéz a kamerába mutat, összeugrik' },
    { id: 'rpl', name: 'Tenyérsík dőlése', desc: 'a kézfej-normális oldalra dőlése; a bütyökvonaltól független második vélemény' },
  ];
  for (const r of ROLLS) Object.assign(r, { prev: null, acc: 0, ref: null });
  function rollAngles(h) {
    const w = h.world, im = h.image;
    const fwd = norm(sub(w[9], w[0]));
    const k = sub(w[17], w[5]), kp = sub(k, fwd.map((x) => x * dot(k, fwd)));
    // a fixed reference perpendicular to fwd: camera "up" made perpendicular
    let up = [0, -1, 0]; up = norm(sub(up, fwd.map((x) => x * dot(up, fwd))));
    const right = cross(fwd, up);
    const a3 = Math.atan2(dot(kp, up), dot(kp, right));
    const a2 = Math.atan2(im[17][1] - im[5][1], im[17][0] - im[5][0]);
    const n = sideOf(h).n, ap = Math.atan2(n[0], -n[1]);
    const out = { r3d: a3, r2d: a2, rpl: ap };
    for (const r of ROLLS) if (r.fn) out[r.id] = r.fn(h);  // modules can add measures (Minority: the fingertip angle)
    return out;
  }
  function runRolls(h) {
    if (!h) { for (const r of ROLLS) r.prev = null; return; }
    // + = clockwise as the user sees it, looking along the arm towards the camera
    const a = rollAngles(h), sx = cfg.facing === 'user' ? -1 : 1;
    for (const r of ROLLS) {
      if (r.prev != null) r.acc += sx * wrapPi(a[r.id] - r.prev);
      r.prev = a[r.id];
    }
  }

  // ---------------- the knob (tekerő): grab, twist, release ----------------
  const GRIPS = [
    { id: 'claw', name: 'Gombfogás (szabály)', desc: 'mind a négy ujj félig hajlítva, a hüvelyk szemben, nem ér össze: mint egy hangerőgombon',
      test: (f) => Math.min(...f.straight) > T.v('claw.min') && Math.max(...f.straight) < T.v('claw.max') && f.pinchIndex > 0.2 && f.pinchIndex < 0.85 },
    { id: 'knn', name: 'Saját tanított fogás (k-NN)', desc: 'a Pózok fülön „Tekerőfogás” néven tanított minta',
      test: () => (CLASSIFIERS.find((c) => c.id === 'knn').last.label === 'KNOB') },
    { id: 'pinch', name: 'Csippentés + csavarás', desc: 'csippents, és a csippentett kezet fordítsd el; egyszerű, de ütközik a kattintással' },
    { id: 'fist', name: 'Ököl + csavarás', desc: 'zárt ököl és fordítás; erős jel, de az ököl máshol szünetet jelent' },
  ];
  const knob = { held: false, cand: 0, lost: 0, last: null, vel: 0, ang: 0, shown: null, tickAt: 0, euro: new K.OneEuro(1.5, 0.02), turn: null };
  function gripNow(f, label) {
    if (!f) return false;
    const gm = GRIPS.find((x) => x.id === cfg.knob.grip) || GRIPS[0];
    if (gm.id === 'pinch') return label === 'PINCH' || f.pinchIndex < 0.3;
    if (gm.id === 'fist') return label === 'FIST';
    if (gm.hand) return !!lastHand && gm.hand(lastHand, f);
    return gm.test(f);
  }
  function runKnob(f, label, t) {
    const g = gripNow(f, label);
    if (g) { knob.lost = 0; if (!knob.held) { if (!knob.cand) knob.cand = t; if (t - knob.cand > T.v('knob.grab')) { knob.held = true; knob.last = null; knob.turn = { t0: t, deg: 0, peak: 0 }; bus.emit('knob:grab', { grip: cfg.knob.grip }); } } }
    else { knob.cand = 0; if (knob.held) { if (!knob.lost) knob.lost = t; if (t - knob.lost > T.v('knob.release')) { knob.held = false; finishTurn(t); } } }
    const r = ROLLS.find((x) => x.id === cfg.knob.roll) || ROLLS[0];
    const a = knob.euro.filter(r.acc, t);
    if (knob.held && f && g) {
      if (knob.last) {
        const dt = Math.max(1, t - knob.last.t) / 1000, dDeg = (a - knob.last.a) * 180 / Math.PI;
        knob.vel += (dDeg / dt - knob.vel) * 0.35;
        const jog = 1 + cfg.knob.acc * clamp((Math.abs(knob.vel) - 60) / 240, 0, 2);
        cfg.knob.value = clamp(cfg.knob.value + dDeg * cfg.knob.sens * jog / 2, 0, 100);
        knob.ang += dDeg; knob.turn.deg += dDeg; knob.turn.peak = Math.max(knob.turn.peak, Math.abs(knob.vel));
      }
      knob.last = { t, a };
    } else { knob.last = null; knob.vel *= 0.8; }
    const st = cfg.knob.step | 0, sh = st ? Math.round(cfg.knob.value / st) * st : Math.round(cfg.knob.value);
    if (knob.shown != null && sh !== knob.shown) knob.tickAt = t;
    knob.shown = sh;
  }
  function finishTurn(t) {
    if (!knob.turn) return;
    const tr = knob.turn; knob.turn = null; save();
    if (Math.abs(tr.deg) < T.v('knob.min')) { bus.emit('knob:release', { deg: Math.round(tr.deg) }); return; }
    bus.emit(tr.deg > 0 ? 'knob:turn+' : 'knob:turn-', { deg: Math.round(tr.deg), peak: Math.round(tr.peak), dur: Math.round(t - tr.t0), value: knob.shown, grip: cfg.knob.grip });
    logMotion({ name: `Tekerés ${tr.deg > 0 ? 'jobbra' : 'balra'}`, how: 'tekerő', dur: t - tr.t0, size: `${Math.abs(tr.deg).toFixed(0)}°`, speed: `${tr.peak.toFixed(0)}°/s`, dist: null, amt: knob.shown });
  }

  // ---------------- motion gestures: cut out, compare, measure ----------------
  // Each frame gives a 4-channel sample: x and y of the knuckles (screen-oriented, image widths), depth (log of the
  // knuckle span: + = towards the camera) and roll (rad, weighted). A segmenter cuts a movement out between two
  // stills; the matchers compare its SHAPE with the templates (size and speed normalised away), and the size, the
  // duration and the speed are reported beside the match, so they can carry meaning of their own.
  const RW = 0.15;                                         // 1 rad of roll weighs like 0.15 image width
  const N = 32;
  const seg = { on: false, buf: [], pre: [], still: 0, start: 0, en: 0, prev: null, teach: null, rf: new K.OneEuro(1.0, 0.5) };
  function sampleOf(sig, t) {
    const sx = cfg.facing === 'user' ? -1 : 1, r = ROLLS.find((x) => x.id === cfg.knob.roll) || ROLLS[0];
    return [t, sx * sig.ax, sig.ay, sig.s, seg.rf.filter(r.acc, t) * RW];
  }
  function resample(pts, n) {                              // by time, so speed changes inside a movement survive
    const t0 = pts[0][0], t1 = pts[pts.length - 1][0], out = [];
    let j = 0;
    for (let i = 0; i < n; i++) {
      const tt = t0 + (t1 - t0) * i / (n - 1);
      while (j < pts.length - 2 && pts[j + 1][0] < tt) j++;
      const a = pts[j], b = pts[j + 1] || a, k = b[0] > a[0] ? clamp((tt - a[0]) / (b[0] - a[0]), 0, 1) : 0;
      out.push([1, 2, 3, 4].map((c) => a[c] + (b[c] - a[c]) * k));
    }
    return out;
  }
  function shape(pts) {                                    // start at 0, the largest extent scaled to 1
    const p0 = pts[0], rel = pts.map((p) => p.map((v, c) => v - p0[c]));
    let ext = 1e-6; for (let c = 0; c < 4; c++) { const vs = rel.map((p) => p[c]); ext = Math.max(ext, Math.max(...vs) - Math.min(...vs)); }
    return rel.map((p) => p.map((v) => v / ext));
  }
  const pd = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]);
  function dtw(a, b) {
    const n = a.length, m = b.length, w = Math.ceil(n / 4), D = new Float64Array((n + 1) * (m + 1)).fill(Infinity);
    D[0] = 0;
    for (let i = 1; i <= n; i++) for (let j = Math.max(1, i - w); j <= Math.min(m, i + w); j++) {
      D[i * (m + 1) + j] = pd(a[i - 1], b[j - 1]) + Math.min(D[(i - 1) * (m + 1) + j], D[i * (m + 1) + j - 1], D[(i - 1) * (m + 1) + j - 1]);
    }
    return D[n * (m + 1) + m] / (n + m);
  }
  const MATCHERS = [
    { id: 'dtw', name: 'Időhajlító összevetés (DTW)', desc: 'a két mozdulat idejét rugalmasan egymáshoz igazítja: egy lassabban kezdett kör is kör', dist: dtw },
    { id: 'pt', name: 'Pontonkénti (egyszerű)', desc: 'újramintázás után pontról pontra; gyors, de a tempó egyenetlenségét hibának látja',
      dist: (a, b) => a.reduce((s, p, i) => s + pd(p, b[i]), 0) / a.length },
    { id: 'dir', name: 'Fő irány (szabály)', desc: 'csak az elmozdulás iránya és tengelye: söprés, tolás, csavarás; tanítás nélkül, alakot nem ismer' },
  ];
  for (const m of MATCHERS) m.last = null;
  // Built-in templates, drawn as curves in the same 4 channels
  function curve(fn) { const out = []; for (let i = 0; i < N; i++) { const k = i / (N - 1), e = k * k * (3 - 2 * k); out.push(fn(e, k)); } return shape(out); }
  const BUILTIN = [
    ['Söprés jobbra', (e) => [e, 0, 0, 0]], ['Söprés balra', (e) => [-e, 0, 0, 0]],
    ['Söprés fel', (e) => [0, -e, 0, 0]], ['Söprés le', (e) => [0, e, 0, 0]],
    ['Tolás a kamera felé', (e) => [0, 0, e, 0]], ['Húzás vissza', (e) => [0, 0, -e, 0]],
    ['Kör (óramutató)', (e, k) => [Math.sin(k * 6.283), -(1 - Math.cos(k * 6.283)), 0, 0]],
    ['Kör (ellentétes)', (e, k) => [-Math.sin(k * 6.283), -(1 - Math.cos(k * 6.283)), 0, 0]],
    // the controller's natural plane: hand flat, drawing the circle over the desk (sideways and to/from the camera)
    ['Kör az asztal fölött', (e, k) => [Math.sin(k * 6.283), 0, 1 - Math.cos(k * 6.283), 0]],
    ['Kör az asztal fölött (ellentétes)', (e, k) => [-Math.sin(k * 6.283), 0, 1 - Math.cos(k * 6.283), 0]],
    ['Csavarás jobbra', (e) => [0, 0, 0, e]], ['Csavarás balra', (e) => [0, 0, 0, -e]],
  ].map(([name, fn]) => ({ name, builtin: true, speed: false, samples: [{ pts: curve(fn), dur: 500 }] }));
  function templates() { return (cfg.mot.builtin ? BUILTIN : []).concat(cfg.motions); }
  function dirRule(raw) {                                  // the rule matcher: dominant axis of the net movement
    const a = raw[0], b = raw[raw.length - 1], d = [b[1] - a[1], b[2] - a[2], b[3] - a[3], b[4] - a[4]];
    const ax = d.map(Math.abs), i = ax.indexOf(Math.max(...ax));
    if (ax[i] < 0.03) return null;
    return [['Söprés jobbra', 'Söprés balra'], ['Söprés le', 'Söprés fel'], ['Tolás a kamera felé', 'Húzás vissza'], ['Csavarás jobbra', 'Csavarás balra']][i][d[i] > 0 ? 0 : 1];
  }
  function measureMotion(raw) {
    const dur = raw[raw.length - 1][0] - raw[0][0];
    let path = 0, peak = 0;
    for (let i = 1; i < raw.length; i++) {
      const l = Math.hypot(raw[i][1] - raw[i - 1][1], raw[i][2] - raw[i - 1][2], raw[i][3] - raw[i - 1][3]);
      path += l; peak = Math.max(peak, l / Math.max(0.001, (raw[i][0] - raw[i - 1][0]) / 1000));
    }
    const roll = (raw[raw.length - 1][4] - raw[0][4]) / RW * 180 / Math.PI;
    return { dur, path, peak, mean: path / Math.max(0.05, dur / 1000), roll };
  }
  function classifyMotion(raw) {
    const pts = shape(resample(raw, N)), dur = raw[raw.length - 1][0] - raw[0][0], tp = templates(), res = {};
    for (const m of MATCHERS) {
      if (m.id === 'dir') { const n = dirRule(raw); m.last = n ? { name: n, d: 0 } : null; res[m.id] = m.last; continue; }
      let best = null;
      for (const tpl of tp) for (const smp of tpl.samples) {
        let d = m.dist(pts, smp.pts);
        if (tpl.speed) d += 0.35 * Math.abs(Math.log(dur / smp.dur));
        if (!best || d < best.d) best = { name: tpl.name, d };
      }
      m.last = best && best.d < T.v('mot.ok') ? best : best ? { name: '?', d: best.d, near: best.name } : null;
      res[m.id] = m.last;
    }
    return { pts, dur, res };
  }
  const motLog = [];
  function logMotion(e) { motLog.unshift(Object.assign({ t: performance.now() }, e)); motLog.length = Math.min(motLog.length, 12); if (!HEADLESS) renderMotLog(); }
  function runSegmenter(sig, t, blocked) {
    if (!sig || blocked) { seg.on = false; seg.buf = []; seg.pre = []; seg.prev = null; seg.en = 0; seg.rf = new K.OneEuro(1.0, 0.5); return; }
    const s = sampleOf(sig, t);
    if (seg.prev) {
      const dt = Math.max(1, t - seg.prev[0]) / 1000;
      const v = Math.hypot(s[1] - seg.prev[1], s[2] - seg.prev[2], s[3] - seg.prev[3], s[4] - seg.prev[4]) / dt;
      seg.en += (v - seg.en) * 0.4;
    }
    seg.prev = s;
    if (!seg.on) {
      seg.pre.push(s); while (seg.pre.length && t - seg.pre[0][0] > 120) seg.pre.shift();
      if (seg.en > T.v('seg.start')) { seg.on = true; seg.start = t; seg.buf = seg.pre.slice(); seg.still = 0; }
      return;
    }
    seg.buf.push(s);
    if (seg.en < T.v('seg.stop')) { if (!seg.still) seg.still = t; } else seg.still = 0;
    const tooLong = t - seg.start > 3000;
    if ((seg.still && t - seg.still > T.v('seg.hold')) || tooLong) {
      seg.on = false;
      const raw = seg.buf.filter((p) => !seg.still || p[0] <= seg.still); seg.buf = []; seg.pre = [];
      const dur = raw.length > 1 ? raw[raw.length - 1][0] - raw[0][0] : 0;
      if (tooLong || dur < 140 || raw.length < 5) return;
      const mm = measureMotion(raw);
      if (mm.path < 0.03 && Math.abs(mm.roll) < 15) return;
      const { pts, res } = classifyMotion(raw);
      if (seg.teach) { addTemplate(seg.teach, pts, mm.dur); return; }
      const main = res[cfg.mot.match] || res.dtw;
      const name = main ? (main.name === '?' ? `? (${main.near})` : main.name) : '—';
      // the meaning of speed: a slow movement is one step, a fast one up to five
      const amt = clamp(Math.round(mm.mean / 0.35), 1, 5);
      bus.emit('motion:' + (main && main.name !== '?' ? main.name : '?'), { dur: Math.round(mm.dur), speed: +mm.mean.toFixed(3), amt, d: main && +main.d.toFixed(3), near: main && main.near });
      logMotion({ name, how: (MATCHERS.find((m) => m.id === cfg.mot.match) || MATCHERS[0]).name, dur: mm.dur,
        size: Math.abs(mm.roll) > 20 && mm.path < 0.08 ? `${Math.abs(mm.roll).toFixed(0)}°` : `${(mm.path * 100).toFixed(0)}%`,
        speed: `${(mm.mean * 100).toFixed(0)}%/s`, dist: main && main.d, amt: `${amt}×`, others: MATCHERS.filter((m) => m.id !== cfg.mot.match).map((m) => m.last ? m.last.name : '—') });
    }
  }
  function addTemplate(tc, pts, dur) {
    let tpl = cfg.motions.find((m) => m.name === tc.name);
    if (!tpl) { tpl = { name: tc.name, speed: tc.speed, samples: [] }; cfg.motions.push(tpl); }
    tpl.speed = tc.speed;
    tpl.samples.push({ pts: pts.map((p) => p.map((v) => +v.toFixed(3))), dur: Math.round(dur) });
    if (tpl.samples.length > 6) tpl.samples.shift();
    seg.teach = null; save(); renderMotUI();
    logMotion({ name: `tanítva: ${tc.name}`, how: `${tpl.samples.length}. minta`, dur, size: '', speed: '', dist: null, amt: '' });
  }

  // ---------------- attention (figyelem): is the user looking at the phone, the monitor, or away ----------------
  // MediaPipe Face Landmarker runs beside the hand trackers on the same frames (every Nth frame, to spare the
  // battery). Head direction comes from its facial transformation matrix, eye direction from its blendshapes
  // (eyeLookIn/Out/Up/Down). The phone's screen and its lens are a few degrees apart: below what this can resolve,
  // so "phone" means either. The phone vs the monitor (30–60° apart) and "away" are within reach.
  const ATT = ['PHONE', 'MONITOR', 'AWAY'];
  const ATT_HU = { PHONE: 'telefon', MONITOR: 'monitor', AWAY: 'máshová', NOFACE: 'nincs arc', CLOSED: 'csukott szem', '—': '—' };
  const ATT_INK = { PHONE: '#d4b48f', MONITOR: '#f2f2ef', AWAY: '#7a7a77', NOFACE: '#5e5e5b', CLOSED: '#bdb4d8', '—': '#5e5e5b' };
  const face = { inst: null, loading: false, state: 'ki', ms: 0, n: 0, res: null, at: 0, fps: 0, lastAt: 0 };
  async function loadFace() {
    if (face.inst || face.loading) return;
    face.loading = true; face.state = 'töltődik…'; renderAttStatus();
    try {
      await loadVision();
      const opt = (delegate) => ({ baseOptions: { modelAssetPath: MODEL.face, delegate }, runningMode: 'VIDEO', numFaces: 1,
        outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
      try { face.inst = await vision.mod.FaceLandmarker.createFromOptions(vision.files, opt('GPU')); }
      catch (e) { face.inst = await vision.mod.FaceLandmarker.createFromOptions(vision.files, opt('CPU')); }
      face.state = 'fut';
    } catch (e) { face.state = 'hiba: ' + (e && e.message || e); cfg.att.on = false; }
    face.loading = false; renderAttStatus();
  }
  // the features every attention method reads: head yaw / pitch (deg), eye x / y (−1..1), blink (0..1)
  function faceFeatures(r) {
    if (!r || !r.faceLandmarks || !r.faceLandmarks.length) return null;
    const bs = {}; for (const c of (r.faceBlendshapes && r.faceBlendshapes[0] ? r.faceBlendshapes[0].categories : [])) bs[c.categoryName] = c.score;
    const b = (k) => bs[k] || 0;
    let yaw = 0, pitch = 0;
    const m = r.facialTransformationMatrixes && r.facialTransformationMatrixes[0] && r.facialTransformationMatrixes[0].data;
    if (m) {                                               // column-major 4x4; the face's forward axis is its third column
      const fx = m[8], fy = m[9], fz = m[10];
      yaw = Math.atan2(fx, fz) * 180 / Math.PI; pitch = Math.atan2(-fy, Math.hypot(fx, fz)) * 180 / Math.PI;
    }
    const eyeX = (b('eyeLookInLeft') + b('eyeLookOutRight')) / 2 - (b('eyeLookOutLeft') + b('eyeLookInRight')) / 2;
    const eyeY = (b('eyeLookUpLeft') + b('eyeLookUpRight')) / 2 - (b('eyeLookDownLeft') + b('eyeLookDownRight')) / 2;
    return { yaw, pitch, eyeX, eyeY, blink: (b('eyeBlinkLeft') + b('eyeBlinkRight')) / 2, pts: r.faceLandmarks[0].map((p) => [p.x, p.y]) };
  }
  const attVec = (q, eyes) => (eyes ? [q.yaw + 25 * q.eyeX, q.pitch + 25 * q.eyeY] : [q.yaw, q.pitch]);
  function centroids(eyes) {
    const out = {};
    for (const k of ATT) { const s = (cfg.att.cal[k] || []); if (s.length) { const v = s.map((q) => attVec(q, eyes)); out[k] = [0, 1].map((i) => v.reduce((a, x) => a + x[i], 0) / v.length); } }
    return out;
  }
  function nearest(v, cs) {
    let best = null; for (const k of Object.keys(cs)) { const d = Math.hypot(v[0] - cs[k][0], v[1] - cs[k][1]); if (!best || d < best.d) best = { k, d }; }
    return best;
  }
  // Uncalibrated, the default rule: a face turned towards the lens (within 20°) is looking at the phone; a face
  // turned up or ahead but not far sideways is on the monitor; anything else is away.
  function defaultRule(v) { const off = Math.hypot(v[0], v[1]); return off < 20 ? 'PHONE' : Math.abs(v[0]) < 35 && Math.abs(v[1]) < 60 ? 'MONITOR' : 'AWAY'; }
  const ATTS = [
    { id: 'face', name: 'Csak arc-jelenlét', desc: 'van-e arc a képen; irány nélkül (a legegyszerűbb őrszem)',
      run: (q) => (q ? 'MONITOR' : 'NOFACE') },
    { id: 'head', name: 'Fejtartás', desc: 'a fej elfordulása és bólintása; kalibrálva a legközelebbi rögzített helyzet nyer',
      run(q) { if (!q) return 'NOFACE'; const v = attVec(q, false), cs = centroids(false); return Object.keys(cs).length >= 2 ? nearest(v, cs).k : defaultRule(v); } },
    { id: 'gaze', name: 'Fej + szem', desc: 'a fej iránya, hozzáadva a szem elmozdulását (±25°); ha csak a szemed mozdul, ez veszi észre',
      run(q) { if (!q) return 'NOFACE'; if (q.blink > 0.6) return 'CLOSED'; const v = attVec(q, true), cs = centroids(true); return Object.keys(cs).length >= 2 ? nearest(v, cs).k : defaultRule(v); } },
    { id: 'knn', name: 'Saját minták (k-NN)', desc: 'a kalibráláskor gyűjtött mintákból az 5 legközelebbi szavaz (fej + szem, 4 jellemző)',
      run(q) {
        if (!q) return 'NOFACE';
        const v = [q.yaw, q.pitch, q.eyeX * 25, q.eyeY * 25], all = [];
        for (const k of ATT) for (const s of (cfg.att.cal[k] || [])) all.push([Math.hypot(s.yaw - v[0], s.pitch - v[1], s.eyeX * 25 - v[2], s.eyeY * 25 - v[3]), k]);
        if (all.length < 5) return '—';
        all.sort((a, b) => a[0] - b[0]); const votes = {}; for (const [, k] of all.slice(0, 5)) votes[k] = (votes[k] || 0) + 1;
        return Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0];
      } },
  ];
  for (const a of ATTS) Object.assign(a, { raw: 'NOFACE', state: 'NOFACE', since: 0, flips: [] });
  const att = { cal: null, until: 0, ok: true, q: null };
  // each method's raw answer is debounced (250 ms stable) into its state; the chosen one gates the controls
  function runAttention(t) {
    const fresh = face.res && t - face.at < 600 ? face.res : null;
    const q = cfg.att.on ? fresh : null;
    att.q = q;
    if (att.cal && q) (cfg.att.cal[att.cal] = cfg.att.cal[att.cal] || []).push({ yaw: +q.yaw.toFixed(1), pitch: +q.pitch.toFixed(1), eyeX: +q.eyeX.toFixed(3), eyeY: +q.eyeY.toFixed(3) });
    if (att.cal && t > att.until) { const k = att.cal; att.cal = null; const all = cfg.att.cal[k] || [], st = Math.max(1, all.length / 60); cfg.att.cal[k] = all.length > 60 ? Array.from({ length: 60 }, (_, i) => all[Math.floor(i * st)]) : all; save(); renderAttStatus(); }
    for (const a of ATTS) {
      const r = cfg.att.on ? a.run(q) : '—';
      if (r !== a.raw) { a.raw = r; a.since = t; }
      if (a.raw !== a.state && t - a.since > 250) { a.state = a.raw; a.flips.push(t); if (a.id === cfg.att.method && cfg.att.on) bus.emit('att:' + a.state); }
      while (a.flips.length && t - a.flips[0] > 10000) a.flips.shift();
    }
    const sel = ATTS.find((a) => a.id === cfg.att.method) || ATTS[2];
    const g = cfg.att.gate, s = sel.state;
    att.ok = !cfg.att.on || g === 'off' || (g === 'monitor' ? s === 'MONITOR' : g === 'phone' ? s === 'PHONE' : s === 'MONITOR' || s === 'PHONE');
    return att.ok;
  }
  // a synthetic face for the demo: monitor for a while, a glance at the phone, a look away
  function demoFace(t) {
    const c = ((t - demoT0) / 1000) % 16, n = () => gauss() * 1.5;
    let yaw = 2, pitch = 32, ex = 0, ey = 0.1;                       // the monitor: head up from the phone
    if (c > 9 && c < 12) { yaw = 3; pitch = 6; ey = -0.25; }        // the phone (the lens is below, close to the gaze)
    else if (c >= 12 && c < 14) { yaw = 55; pitch = 20; ex = 0.3; } // away (turned to the side)
    return { yaw: yaw + n(), pitch: pitch + n(), eyeX: ex + gauss() * 0.03, eyeY: ey + gauss() * 0.03, blink: 0.05, pts: null };
  }
  function drawFace(g, px, d) {
    const q = att.q; if (!q) return;
    const sel = ATTS.find((a) => a.id === cfg.att.method) || ATTS[2], ink = ATT_INK[sel.state] || '#7a7a77';
    if (q.pts) {
      g.fillStyle = ink; g.globalAlpha = 0.45;
      for (let i = 0; i < q.pts.length; i += 3) { const p = px(q.pts[i]); g.fillRect(p[0] - 0.5 * d, p[1] - 0.5 * d, 1 * d, 1 * d); }
      g.globalAlpha = 1;
      for (const i of [468, 473]) if (q.pts[i]) { const p = px(q.pts[i]); g.strokeStyle = ink; g.lineWidth = 1 * d; g.beginPath(); g.arc(p[0], p[1], 3 * d, 0, 6.283); g.stroke(); }
      const nose = px(q.pts[1]), v = attVec(q, true);                 // the gaze, as a short line from the nose
      g.strokeStyle = ink; g.lineWidth = 1.2 * d; g.beginPath(); g.moveTo(...nose);
      g.lineTo(nose[0] + (cfg.mirror && mode !== 'video' ? -1 : 1) * v[0] * 1.6 * d, nose[1] - v[1] * 1.6 * d); g.stroke();
    }
  }
  // the attention badge (the stage's top-right corner): an eye, the state, the gate
  const EYE = '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/>';
  function drawAttBadge() {
    const el = $('attBox');
    if (!cfg.att.on) { if (el.dataset.v !== '') { el.dataset.v = ''; el.innerHTML = ''; } return; }
    const sel = ATTS.find((a) => a.id === cfg.att.method) || ATTS[2], s = sel.state, ink = ATT_INK[s] || '#7a7a77';
    const v = s + att.ok + cfg.att.gate;
    if (el.dataset.v === v) return;
    el.dataset.v = v;
    el.innerHTML = `<i style="color:${ink}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${EYE}</svg></i><span><b style="color:${ink}">${esc(ATT_HU[s] || s)}</b>${cfg.att.gate !== 'off' ? `<small>${att.ok ? 'vezérel' : 'kapuzva'}</small>` : ''}</span>`;
  }

  // ---------------- szókincs (vocabulary): more gestures, side by side, to find the clashes ----------------
  // Pinch variants, the snap (camera pattern + microphone click), the fingertip row, wrist / finger flick combos
  // (a quick-chat menu), air drawing with a multi-stroke $P recogniser, and orientation modes: the palm's facing when
  // a gesture starts decides what the same movement means. Everything here reads the same hand as the other tabs.
  const voc = { pinchLast: 0, log: [], pinch: null, pinchSince: 0, pinchN: {}, amb: 0, ambOn: false,
    snap: { armedAt: 0, camAt: 0, micAt: 0, both: 0, cam: 0, mic: 0, fusedAt: 0, lastFused: 0 },
    row: { four: false, five: false, q: 0, n4: 0, n5: 0 },
    flick: { hist: [], last: 0, lastDir: null, lastKind: null, first: null, firstAt: 0, menuAt: 0, pick: null, pickAt: 0, tokens: [] },
    draw: { strokes: [], cur: null, upAt: 0, result: null, resultAt: 0, teach: null },
    orient: { now: '—', mode: 'NONE', modeAt: 0, startX: 0, side0: 0, sidebar: 0, sideEdge: 'left', dir: [0, 0], lastK: null, lostAt: 0 },
    mic: { on: false, ctx: null, an: null, buf: null, floor: 0.002, level: 0, stream: null } };
  function vlog(kind, name, detail) { voc.log.unshift({ t: curT, kind, name, detail: detail || '' }); voc.log.length = Math.min(voc.log.length, 40); }
  const pd2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // screen space as the user sees it: x mirrored for the front camera, isotropic (x scaled by the aspect)
  const scr = (p) => [((cfg.facing === 'user' ? 1 - p[0] : p[0])) * (vw / vh), p[1]];

  // --- pinches
  const PINCHES = [
    { id: 'p3', name: 'Három ujj', desc: 'hüvelyk + mutató + középső hegye egy pontban' },
    { id: 'pi', name: 'Mutatóujj', desc: 'hüvelyk a mutató hegyén (bal kattintás)' },
    { id: 'pm', name: 'Középső ujj', desc: 'hüvelyk a középső hegyén (jobb kattintás)' },
    { id: 'pr', name: 'Gyűrűsujj', desc: 'hüvelyk a gyűrűs hegyén (szabad jel)' },
  ];
  function pinchOf(h, f) {
    const w = h.world, P = f.palmM, r = (a, b) => d3(w[a], w[b]) / P;
    const a = r(4, 8), b = r(4, 12), c = r(4, 16), im = r(8, 12);
    const lv = { p3: clamp(1 - Math.max(a, b, im) / 0.6, 0, 1), pi: clamp(1 - a / 0.6, 0, 1), pm: clamp(1 - b / 0.6, 0, 1), pr: clamp(1 - c / 0.6, 0, 1) };
    let id = null;
    const on = T.v('pinch.on'), ap = T.v('pinch.apart');
    if (Math.max(a, b, im) < T.v('pinch.p3')) id = 'p3';
    else if (a < on && b > ap) id = 'pi';
    else if (b < on && a > ap) id = 'pm';
    else if (c < on && a > ap && b > ap) id = 'pr';
    const amb = !id && [a < on, b < on, c < on].filter(Boolean).length >= 1;   // touching, but not cleanly one of them
    return { id, lv, amb };
  }
  // --- the microphone: a sharp high-frequency transient over the running floor = a click
  async function micStart() {
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const src = ctx.createMediaStreamSource(st), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2000;
      const an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(hp); hp.connect(an);
      Object.assign(voc.mic, { on: true, ctx, an, buf: new Float32Array(an.fftSize), stream: st });
      $('vMicSt').textContent = 'mikrofon fut';
    } catch (e) { voc.mic.on = false; $('vMic').checked = false; $('vMicSt').textContent = 'nincs mikrofon: ' + (e && e.message || e); }
  }
  function micStop() { const m = voc.mic; if (m.stream) m.stream.getTracks().forEach((x) => x.stop()); if (m.ctx) m.ctx.close(); Object.assign(m, { on: false, ctx: null, an: null, stream: null }); $('vMicSt').textContent = ''; }
  function micTick(t) {
    const m = voc.mic; if (!m.on || !m.an) return;
    m.an.getFloatTimeDomainData(m.buf);
    let pk = 0, sum = 0; for (const v of m.buf) { const a = Math.abs(v); pk = Math.max(pk, a); sum += a * a; }
    const rms = Math.sqrt(sum / m.buf.length);
    m.level = pk;
    if (pk > Math.max(T.v('snap.mic'), m.floor * 12) && pk / Math.max(rms, 1e-4) > 5 && t - voc.snap.micAt > 250) { voc.snap.micAt = t; voc.snap.mic++; bus.emit('snap:mic', { pk: +pk.toFixed(3) }); }
    m.floor += (rms - m.floor) * 0.02;
  }
  // --- the snap, from the camera: thumb on the middle finger (armed), then the middle finger slams into the palm
  // and the thumb leaves it within 200 ms
  function runSnap(h, f, t, pin) {
    const s = voc.snap;
    if (f) {
      const b = d3(h.world[4], h.world[12]) / f.palmM;
      if (pin.id === 'pm' || (b < T.v('snap.arm') && f.straight[0] > 0.6)) s.armedAt = t;
      else if (s.armedAt && t - s.armedAt < T.v('snap.win') && f.straight[1] < 0.5 && b > T.v('snap.open')) { s.camAt = t; s.cam++; s.armedAt = 0; }
    }
    // fused: a camera snap with a click within ±250 ms, or a click while armed
    const pair = Math.abs(s.camAt - s.micAt) < T.v('snap.fuse') && Math.max(s.camAt, s.micAt) > s.lastFused;
    if (pair) { s.lastFused = Math.max(s.camAt, s.micAt); s.fusedAt = t; s.both++; vlog('csettintés', 'Csettintés', 'kamera + mikrofon'); bus.emit('snap:fused'); }
    else if (s.camAt === t) { vlog('csettintés', 'Csettintés?', voc.mic.on ? 'csak kamera' : 'kamera (mikrofon ki)'); bus.emit('snap:cam'); }
  }
  // --- the fingertip row: straight fingers pointing at the lens, tips on one horizontal line
  function runRow(h, f) {
    const w = h.world, im = h.image, r = voc.row;
    const tow = [8, 12, 16, 20].map((tp) => { const dv = norm(sub(w[tp], w[tp - 3])); return -dv[2]; });
    const st = Math.min(...f.straight), towm = Math.min(...tow);
    // judged in world space: in the image, a shorter finger's tip is further from the lens and sits off the line
    const line = (ids) => { const ys = ids.map((i) => w[i][1]), xs = ids.map((i) => w[i][0]); return (Math.max(...ys) - Math.min(...ys)) / Math.max(1e-3, Math.max(...xs) - Math.min(...xs)); };
    void im;
    const q4 = line([8, 12, 16, 20]), q5 = line([4, 8, 12, 16, 20]);
    r.q = q4;
    const four = st > T.v('row.straight') && towm > T.v('row.toward') && q4 < T.v('row.q4');
    const five = four && f.thumbStraight > T.v('row.straight') && q5 < T.v('row.q5') && d3(w[4], w[8]) / f.palmM > 0.25;
    if (five && !r.five) { r.n5++; vlog('sor', 'Öt ujjhegy sorban'); bus.emit('row:5', { q: +q5.toFixed(3) }); }
    else if (four && !r.four && !five) { r.n4++; vlog('sor', 'Négy ujjhegy sorban'); bus.emit('row:4', { q: +q4.toFixed(3) }); }
    r.four = four; r.five = five;
  }
  // --- flicks: short fast movements of the whole hand (wrist) or of the index tip against the knuckles (finger)
  const DIRS = ['↑', '→', '↓', '←'];
  const COMBO = {
    W: { name: 'Csukló · Planner', cats: {
      '↑': ['Nézet', { '↑': 'Nagyítás +', '↓': 'Nagyítás −', '←': 'Előző nézet', '→': 'Mindent mutat' }],
      '→': ['Szerkesztés', { '↑': 'Újra', '↓': 'Visszavonás', '←': 'Másolás', '→': 'Beillesztés' }],
      '↓': ['Rendszer', { '↑': 'Mentés', '↓': 'Mégse', '←': 'Keresés', '→': 'Parancspaletta' }],
      '←': ['Eszköz', { '↑': 'Kijelölés', '↓': 'Fal', '←': 'Kábel', '→': 'Szimbólum' }] } },
    F: { name: 'Ujj · gyorsüzenet', cats: {
      '↑': ['Állapot', { '↑': 'Kész vagyok', '↓': 'Várj egy kicsit', '←': 'Nézd ezt', '→': 'Rendben' }],
      '→': ['Média', { '↑': 'Hangosabb', '↓': 'Halkabb', '←': 'Előző', '→': 'Következő' }],
      '↓': ['Ablak', { '↑': 'Teljes képernyő', '↓': 'Kis méret', '←': 'Bal felére', '→': 'Jobb felére' }],
      '←': ['Jelölés', { '↑': 'Fontos', '↓': 'Később', '←': 'Kérdés', '→': 'Kész' }] } },
  };
  function runFlicks(h, t, blocked) {
    const fl = voc.flick;
    if (fl.first && t - fl.firstAt > T.v('flick.combo')) { vlog('kombó', 'Kombó elmaradt', `${fl.first.kind}${fl.first.dir} után nem jött második`); bus.emit('combo:timeout', { first: fl.first.kind + fl.first.dir }); fl.first = null; }
    if (!h || blocked) { fl.hist.length = 0; return; }
    const im = h.image, kc = scr([(im[5][0] + im[9][0] + im[13][0] + im[17][0]) / 4, (im[5][1] + im[9][1] + im[13][1] + im[17][1]) / 4]);
    const tp = scr(im[8]), rel = [tp[0] - kc[0], tp[1] - kc[1]];
    fl.hist.push([t, kc, rel]); while (fl.hist.length && t - fl.hist[0][0] > T.v('flick.win')) fl.hist.shift();
    if (fl.hist.length < 3 || t - fl.last < 150) return;
    const o = fl.hist[0], dt = (t - o[0]) / 1000; if (dt < 0.04) return;
    const vk = [(kc[0] - o[1][0]) / dt, (kc[1] - o[1][1]) / dt], vr = [(rel[0] - o[2][0]) / dt, (rel[1] - o[2][1]) / dt];
    const sk = Math.hypot(...vk), sr = Math.hypot(...vr);
    const steps = (ix) => { let tot = 0, mx = 0; for (let i = 1; i < fl.hist.length; i++) { const a = fl.hist[i - 1][ix], b2 = fl.hist[i][ix], st = Math.hypot(b2[0] - a[0], b2[1] - a[1]); tot += st; mx = Math.max(mx, st); } return mx / Math.max(1e-6, tot); };
    let kind = null, v = null;
    const jmp = T.v('flick.jump');
    if (sk > T.v('flick.W') && steps(1) < jmp) { kind = 'W'; v = vk; }
    else if (sr > T.v('flick.F') && sk < T.v('flick.still') && steps(2) < jmp && t - voc.pinchLast > T.v('flick.pinch')) { kind = 'F'; v = vr; }
    if (!kind) return;
    const ax = Math.abs(v[0]) > Math.abs(v[1]);
    if (Math.max(Math.abs(v[0]), Math.abs(v[1])) < T.v('flick.diag') * Math.min(Math.abs(v[0]), Math.abs(v[1]))) return;   // diagonal: no
    const dir = ax ? (v[0] > 0 ? '→' : '←') : (v[1] > 0 ? '↓' : '↑');
    const opp = { '↑': '↓', '↓': '↑', '←': '→', '→': '←' };
    if (fl.lastDir && opp[fl.lastDir] === dir && fl.lastKind === kind && t - fl.last < T.v('flick.back')) { fl.last = t; return; }   // the way back
    fl.last = t; fl.lastDir = dir; fl.lastKind = kind; fl.hist.length = 0;
    if (voc.draw.cur || voc.draw.strokes.length) { voc.draw.strokes = []; voc.draw.cur = null; voc.draw.upAt = 0; }   // a flick is not a drawing
    fl.tokens.unshift(kind + dir); fl.tokens.length = Math.min(fl.tokens.length, 8);
    bus.emit('flick:' + kind + dir, { v: +Math.hypot(v[0], v[1]).toFixed(2) });
    if (!fl.first) { fl.first = { kind, dir }; fl.firstAt = t; vlog('pöccintés', `${kind === 'W' ? 'Csukló' : 'Ujj'} ${dir}`, `menü: ${COMBO[kind].cats[dir][0]}`); }
    else {
      const cat = COMBO[fl.first.kind].cats[fl.first.dir], item = cat[1][dir];
      fl.pick = `${cat[0]} › ${item}`; fl.pickAt = t;
      vlog('kombó', item, `${fl.first.kind}${fl.first.dir} ${kind}${dir} · ${COMBO[fl.first.kind].name}`);
      bus.emit('combo:' + fl.first.kind + fl.first.dir + kind + dir, { item, menu: cat[0] });
      fl.first = null;
    }
  }
  // --- air drawing: pen down while pointing; strokes end on pen up, the drawing 700 ms after the last one
  const NP = 32;
  function pResample(strokes) {
    const pts = []; strokes.forEach((s, si) => s.forEach((p) => pts.push([p[0], p[1], si])));
    let L = 0; for (let i = 1; i < pts.length; i++) if (pts[i][2] === pts[i - 1][2]) L += pd2(pts[i], pts[i - 1]);
    const I = L / (NP - 1), out = [pts[0].slice()]; let D = 0;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i][2] !== pts[i - 1][2]) continue;
      let d = pd2(pts[i - 1], pts[i]);
      if (D + d >= I && d > 0) {
        const k = (I - D) / d, q = [pts[i - 1][0] + k * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + k * (pts[i][1] - pts[i - 1][1]), pts[i][2]];
        out.push(q); pts.splice(i, 0, q); D = 0;
      } else D += d;
    }
    while (out.length < NP) out.push(pts[pts.length - 1].slice());
    return out.slice(0, NP);
  }
  function pNormal(strokes) {
    const p = pResample(strokes);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const sz = Math.max(x1 - x0, y1 - y0) || 1e-6; let cx = 0, cy = 0;
    const s = p.map((q) => [(q[0] - x0) / sz, (q[1] - y0) / sz]); for (const q of s) { cx += q[0] / NP; cy += q[1] / NP; }
    return s.map((q) => [q[0] - cx, q[1] - cy]);
  }
  function cloudDist(a, b, st) {
    const used = new Array(NP).fill(false); let sum = 0, i = st;
    do {
      let m = -1, md = Infinity; for (let j = 0; j < NP; j++) if (!used[j]) { const d = pd2(a[i], b[j]); if (d < md) { md = d; m = j; } }
      used[m] = true; sum += (1 - ((i - st + NP) % NP) / NP) * md; i = (i + 1) % NP;
    } while (i !== st);
    return sum;
  }
  function pMatch(a, b) { let best = Infinity; const step = Math.floor(Math.sqrt(NP)); for (let i = 0; i < NP; i += step) best = Math.min(best, cloudDist(a, b, i), cloudDist(b, a, i)); return best; }
  const arc = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
  const polyline = (pts, n) => { const out = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k / n, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k / n]); out.push(pts[pts.length - 1]); return out; };
  const SHAPES_BUILTIN = [
    ['Kör', [arc(40, (k) => [Math.cos(k * 6.283), Math.sin(k * 6.283)])]],
    ['Háromszög', [polyline([[0, -1], [0.9, 0.6], [-0.9, 0.6], [0, -1]], 12)]],
    ['Kereszt (X)', [polyline([[-1, -1], [1, 1]], 16), polyline([[1, -1], [-1, 1]], 16)]],
    ['Plusz (+)', [polyline([[0, -1], [0, 1]], 16), polyline([[-1, 0], [1, 0]], 16)]],
    ['Négyzet', [polyline([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]], 10)]],
    ['Pipa', [polyline([[-1, 0], [-0.3, 0.8], [1, -1]], 14)]],
  ].map(([name, st]) => ({ name, builtin: true, pts: pNormal(st) }));
  const shapeTemplates = () => SHAPES_BUILTIN.concat((cfg.shapes || []).map((s) => ({ name: s.name, pts: s.pts })));
  function runDraw(h, t, label, blocked) {
    const dr = voc.draw, penLabel = cfg.vocPen === 'two' ? 'TWO' : 'POINT';
    const down = !!h && !blocked && label === penLabel;
    if (down) {
      const tip = cfg.vocPen === 'two' ? [(h.image[8][0] + h.image[12][0]) / 2, (h.image[8][1] + h.image[12][1]) / 2] : h.image[8];
      if (!dr.cur) { dr.cur = []; dr.strokes.push(dr.cur); }
      const s = scr(tip), lp = dr.cur[dr.cur.length - 1];
      if (!lp || pd2(lp, s) > 0.002) dr.cur.push([s[0], s[1], tip[0], tip[1]]);
      dr.upAt = 0;
    } else {
      if (dr.cur) { if (dr.cur.length < 3) dr.strokes.pop(); dr.cur = null; dr.upAt = t; }
      if (dr.upAt && t - dr.upAt > T.v('draw.rest') && dr.strokes.length) {
        const strokes = dr.strokes.map((s) => s.map((p) => [p[0], p[1]])); dr.strokes = []; dr.upAt = 0;
        let L = 0; for (const s of strokes) for (let i = 1; i < s.length; i++) L += pd2(s[i], s[i - 1]);
        if (L < T.v('draw.min')) return;                      // too small to be a drawing
        const pts = pNormal(strokes);
        if (dr.teach) {
          cfg.shapes = cfg.shapes || []; cfg.shapes.push({ name: dr.teach, pts: pts.map((p) => p.map((v) => +v.toFixed(3))) });
          vlog('rajz', `tanítva: ${dr.teach}`, `${strokes.length} vonás`); dr.teach = null; save(); if (!HEADLESS) renderVocStatic(); return;
        }
        const res = shapeTemplates().map((tp) => ({ name: tp.name, d: pMatch(pts, tp.pts) })).sort((a, b) => a.d - b.d);
        const ok = res[0].d < T.v('draw.ok'), margin = res[1] ? res[1].d - res[0].d : 9;
        bus.emit('shape:' + (ok ? res[0].name : '?'), { d: +res[0].d.toFixed(2), second: res[1] && res[1].name, d2: res[1] && +res[1].d.toFixed(2), n: strokes.length, near: res[0].name });
        dr.result = { name: ok ? res[0].name : '?', d: res[0].d, second: res[1] && res[1].name, n: strokes.length, shape: strokes }; dr.resultAt = t;
        vlog('rajz', ok ? res[0].name : `? (${res[0].name}?)`, `${strokes.length} vonás · eltérés ${res[0].d.toFixed(2)} · második: ${res[1] ? res[1].name + ' ' + res[1].d.toFixed(2) : '—'}${margin < 0.6 ? ' · szoros' : ''}`);
      }
    }
  }
  // --- orientation: which way the palm faces, captured when a gesture starts, picks its meaning
  const ORI_HU = { down: 'tenyér lefelé', up: 'tenyér felfelé', cam: 'tenyér a kamerának', side: 'élével (oldalt)', mid: 'átmenet', '—': '—' };
  const MODE_HU = { NONE: '—', POINTER: 'Mutató', KNOB: 'Tekerő', SIDEBAR: 'Oldalsáv húzása', DIRECT: 'Irányjelzés' };
  function orientOf(h) {
    const n = sideOf(h).n, q = T.v('ori.n');               // out of the back of the hand, camera axes (y down, z away)
    if (n[2] > q) return 'cam'; if (n[1] < -q) return 'down'; if (n[1] > q) return 'up'; if (Math.abs(n[0]) > q) return 'side'; return 'mid';
  }
  function runOrient(h, f, t, label) {
    const o = voc.orient;
    if (!h) { o.now = '—'; o.fam = null; if (o.mode !== 'NONE' && t - (o.lostAt || (o.lostAt = t)) > 300) o.mode = 'NONE'; return; }
    o.lostAt = 0; o.now = orientOf(h);
    const claw = GRIPS[0].test(f), im = h.image;
    const kc = scr([(im[5][0] + im[9][0] + im[13][0] + im[17][0]) / 4, (im[5][1] + im[9][1] + im[13][1] + im[17][1]) / 4]);
    // the family of the current pose: the mode lives while the family holds
    const fam = claw ? 'claw' : label === 'OPEN' ? 'open' : label === 'POINT' ? 'point' : 'other';
    if (o.fam !== fam) {                                   // a gesture starts: lock its meaning from the facing now
      o.fam = fam; o.modeAt = t; o.startX = kc[0]; o.side0 = o.sidebar; o.sideEdge = kc[0] < 0.5 * vw / vh ? 'left' : 'right';
      o.mode = fam === 'claw' ? (o.now === 'side' ? 'SIDEBAR' : 'KNOB') : fam === 'open' && o.now === 'cam' ? 'DIRECT' : fam === 'point' ? 'POINTER' : 'NONE';
      if (o.mode !== 'NONE' && o.mode !== 'POINTER') { vlog('tájolás', MODE_HU[o.mode], `${ORI_HU[o.now]} + ${fam === 'claw' ? 'karom' : fam === 'open' ? 'nyitott' : 'mutatás'}`); bus.emit('mode:' + o.mode, { facing: o.now }); }
      if (o.prevMode === 'SIDEBAR') { o.sidebar = o.sidebar > 0.5 ? 1 : 0; bus.emit(o.sidebar ? 'sidebar:open' : 'sidebar:closed'); }   // let go: snap open or closed
      o.lastK = null;
    }
    o.prevMode = o.mode;
    if (o.mode === 'SIDEBAR') {
      const dx = (kc[0] - o.startX) * (o.sideEdge === 'left' ? 1 : -1);  // pulling away from the edge opens it
      o.sidebar = clamp(o.side0 + dx * T.v('ori.sidebar'), 0, 1);
    }
    if (o.mode === 'DIRECT') {
      if (o.lastK) { const dt = Math.max(1, t - o.lastK[0]) / 1000; const v = [(kc[0] - o.lastK[1]) / dt, (kc[1] - o.lastK[2]) / dt]; o.dir = [o.dir[0] + (v[0] - o.dir[0]) * 0.12, o.dir[1] + (v[1] - o.dir[1]) * 0.12]; }
      o.lastK = [t, kc[0], kc[1]];
    } else o.dir = [o.dir[0] * 0.9, o.dir[1] * 0.9];
  }
  function runVocab(h, f, t, label, attOk) {
    micTick(t);
    if (label !== voc.label) { voc.label = label; voc.labelAt = t; }
    let pin = { id: null, lv: { p3: 0, pi: 0, pm: 0, pr: 0 }, amb: false };
    if (h && f && mods.on('pinch')) {
      pin = pinchOf(h, f);
      if (pin.id !== voc.pinch) { if (pin.id) { voc.pinchN[pin.id] = (voc.pinchN[pin.id] || 0) + 1; vlog('csippentés', (PINCHES.find((p) => p.id === pin.id) || {}).name + ' csippentés'); bus.emit('pinch:' + pin.id); } voc.pinch = pin.id; voc.pinchSince = t; }
      if (pin.id || pin.amb || Math.max(pin.lv.pi, pin.lv.pm, pin.lv.p3) > 0.45) voc.pinchLast = t;   // a pinch let go moves the index tip: not a flick
      if (pin.amb && !voc.ambOn) { voc.amb++; bus.emit('pinch:amb'); }
      voc.ambOn = pin.amb;
    } else voc.pinch = null;
    if (h && f && mods.on('row')) runRow(h, f); else voc.row.four = voc.row.five = false;
    voc.lv = pin.lv;
    if (mods.on('snap')) runSnap(h, f, t, pin);
    if (mods.on('orient')) runOrient(h, f, t, label); else voc.orient.mode = 'NONE';
    if (mods.on('flick')) runFlicks(h, t, !attOk || knob.held || voc.orient.mode === 'SIDEBAR' || HOOKS.blockFlick());
    if (mods.on('draw')) runDraw(h, t, label, !attOk || knob.held);
  }
  // --- drawing on the stage: the ink, the quick-chat menu, the sidebar, the direction arrow
  function drawVocab(g, px, d, t, Wc, Hc) {
    const dr = voc.draw, mono = (sz) => `600 ${sz * d}px "Cascadia Mono",Consolas,ui-monospace,monospace`;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const s of dr.strokes) { g.strokeStyle = '#f2f2ef'; g.lineWidth = 1.6 * d; g.beginPath(); s.forEach((p, i) => { const q = px([p[2], p[3]]); i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke(); }
    if (dr.result && t - dr.resultAt < 1800) {
      const a = 1 - (t - dr.resultAt) / 1800; g.globalAlpha = a; g.fillStyle = dr.result.name === '?' ? '#e39d93' : '#9fc8a6'; g.font = mono(15); g.textAlign = 'center';
      g.fillText(dr.result.name.toUpperCase(), Wc / 2, Hc * 0.3); g.globalAlpha = 1;
    }
    const fl = voc.flick;
    if (fl.first || (fl.pick && t - fl.pickAt < 1500)) {     // the quick-chat menu
      const cx = Wc / 2, cy = Hc * 0.55, R = Math.min(Wc, Hc) * 0.24;
      g.fillStyle = 'rgba(15,15,15,.78)'; g.beginPath(); g.arc(cx, cy, R * 1.45, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(230,230,227,.3)'; g.setLineDash([1 * d, 3 * d]); g.lineWidth = 1 * d; g.stroke(); g.setLineDash([]);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (fl.first) {
        const cat = COMBO[fl.first.kind].cats[fl.first.dir];
        g.font = mono(11); g.fillStyle = '#d4b48f'; g.fillText(cat[0].toUpperCase(), cx, cy);
        const pos = { '↑': [0, -1], '→': [1, 0], '↓': [0, 1], '←': [-1, 0] };
        for (const dd of DIRS) { g.font = mono(11); g.fillStyle = '#e6e6e3'; g.fillText(`${dd} ${cat[1][dd]}`, cx + pos[dd][0] * R, cy + pos[dd][1] * R * 0.8); }
        const left = 1 - (t - fl.firstAt) / 1600; g.strokeStyle = '#d4b48f'; g.lineWidth = 1.5 * d; g.beginPath(); g.arc(cx, cy, R * 1.45, -Math.PI / 2, -Math.PI / 2 + 6.283 * clamp(left, 0, 1)); g.stroke();
      } else { g.font = mono(13); g.fillStyle = '#9fc8a6'; g.fillText(fl.pick, cx, cy); }
    }
    const o = voc.orient;
    if (o.sidebar > 0.01 || o.mode === 'SIDEBAR') {            // the sidebar being pulled in
      const wbar = o.sidebar * Wc * 0.38, x = o.sideEdge === 'left' ? 0 : Wc - wbar;
      g.fillStyle = 'rgba(212,180,143,.10)'; g.fillRect(x, 0, wbar, Hc);
      g.fillStyle = '#d4b48f'; const ex = o.sideEdge === 'left' ? wbar : Wc - wbar;
      for (let y = 4 * d; y < Hc; y += 4 * d) { g.beginPath(); g.arc(ex, y, 0.9 * d, 0, 6.283); g.fill(); }
      g.font = mono(10); g.textAlign = o.sideEdge === 'left' ? 'left' : 'right'; g.fillText(`OLDALSÁV ${Math.round(o.sidebar * 100)}%`, o.sideEdge === 'left' ? 10 * d : Wc - 10 * d, Hc * 0.3);
    }
    const m = Math.hypot(...o.dir);
    if (o.mode === 'DIRECT' || m > 0.02) {                     // the direction the open palm is drifting
      const cx = Wc / 2, cy = Hc / 2, L = clamp(m / 0.4, 0, 1) * Math.min(Wc, Hc) * 0.35, a = Math.atan2(o.dir[1], o.dir[0]);
      const ex = cx + Math.cos(a) * L, ey = cy + Math.sin(a) * L;
      g.strokeStyle = '#a9bad3'; g.lineWidth = 1.5 * d; g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke();
      if (L > 8 * d) { g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex - Math.cos(a - 0.4) * 9 * d, ey - Math.sin(a - 0.4) * 9 * d); g.moveTo(ex, ey); g.lineTo(ex - Math.cos(a + 0.4) * 9 * d, ey - Math.sin(a + 0.4) * 9 * d); g.stroke(); }
      g.beginPath(); g.arc(cx, cy, 2 * d, 0, 6.283); g.fillStyle = '#a9bad3'; g.fill();
    }
    if (t - voc.snap.fusedAt < 300 || t - voc.snap.camAt < 300) {   // a snap: a quick white ring
      const k = (t - Math.max(voc.snap.fusedAt, voc.snap.camAt)) / 300; g.strokeStyle = '#f2f2ef'; g.globalAlpha = 1 - k; g.lineWidth = 2 * d;
      g.beginPath(); g.arc(Wc / 2, Hc / 2, (20 + 80 * k) * d, 0, 6.283); g.stroke(); g.globalAlpha = 1;
    }
  }

  // ---------------- per frame ----------------
  // HOOKS: the modules after this file (settings, clips, packs, mr) plug in here. HEADLESS: analyze.js replays a
  // recording through the very same detectors with nothing drawn, as fast as it can.
  let HEADLESS = false, curT = 0, lastLabel = null, lastHand2 = null;
  const HOOKS = { frame: [], draw: [], source: [], blockers: [], blockFlick: () => HOOKS.blockers.some((f) => f()), knobBlock: () => false };
  bus.clock(() => curT);
  let attUiAt = 0, vocUiAt = 0;
  let mode = 'idle', stream = null, vw = 640, vh = 480, lastT = 0, fps = 0, lastHand = null, lastF = null, uiAt = 0, flashUntil = 0;
  const teach = { label: null, until: 0 };
  function frame(hand, t, motRes, hand2) {
    if (lastT) fps += (1000 / Math.max(1, t - lastT) - fps) * 0.1;
    lastT = t; curT = t;
    const f = hand ? K.measure(hand) : null;
    lastHand = hand; lastF = f; lastHand2 = hand2 || null;
    // classifiers
    if (mods.on('pose')) for (const c of CLASSIFIERS) {
      const r = hand ? c.run(hand, f) : { label: 'NONE', conf: 0 };
      if (r.label !== c.last.label) c.hist.push(t);
      while (c.hist.length && t - c.hist[0] > 5000) c.hist.shift();
      c.last = r;
    }
    const act = CLASSIFIERS.find((c) => c.id === cfg.pose) || CLASSIFIERS[0];
    const label = mods.on('pose') ? act.last.label : (hand ? 'OTHER' : 'NONE');
    if (label !== lastLabel) { if (lastLabel !== null || label !== 'NONE') bus.emit('pose:' + label); lastLabel = label; }
    // k-NN teaching
    if (teach.label && f) { (cfg.knn[teach.label] = cfg.knn[teach.label] || []).push(knnVec(f).map((v) => +v.toFixed(3))); }
    if (teach.label && t > teach.until) { teach.label = null; save(); if (!HEADLESS) renderTeach(); }
    // filters
    let sig = null;
    if (f) {
      const raw = { ax: f.anchorX, ay: f.anchorY, s: f.logScale, tx: hand.image[8][0], ty: hand.image[8][1] };
      rawTrace.push([t, raw.ax]); while (rawTrace.length && t - rawTrace[0][0] > 3000) rawTrace.shift();
      for (const fl of FILTERS) {
        fl.out = {}; for (const c of CH) fl.out[c] = fl.ch[c].f(raw[c], t);
        fl.trace.push([t, fl.out.ax]); while (fl.trace.length && t - fl.trace[0][0] > 3000) fl.trace.shift();
        const n = fl.trace.length;
        if (n > 3) {
          const a = fl.trace[n - 1][1] - 2 * fl.trace[n - 2][1] + fl.trace[n - 3][1];
          fl.noise += (Math.abs(a) * 1000 - fl.noise) * 0.05;
          fl.lag += (Math.abs(fl.out.ax - raw.ax) * 1000 - fl.lag) * 0.05;
        }
      }
      sig = (FILTERS.find((x) => x.id === cfg.flt) || FILTERS[2]).out;
    } else for (const fl of FILTERS) { for (const c of CH) fl.ch[c] = fl.make(c); }
    // the engine (reference) on the raw hand
    engine.axes = axes(); engine.t.speed = K.ENGINE_TUNING.speed * cfg.speed;
    const st = engine.step(hand, t);
    let engClick = false;
    const em = MAPPINGS.find((m) => m.id === 'eng');
    for (const e of st.events) {
      if (e.type === 'move') { em.x = clamp(em.x + e.dx, 0, W); em.y = clamp(em.y + e.dy, 0, H); }
      if (e.type === 'click' && !e.right) engClick = true;
    }
    // roll, the knob, motion gestures (the knob owns rotation while it is held)
    // attention first: when it gates, nothing below may act unless the user looks where the gate says
    if (mode === 'demo' && cfg.att.on && !HEADLESS) { face.res = demoFace(t); face.at = t; }
    const attOk = runAttention(t) && !HOOKS.blockFlick();   // a module (the phone overlay's sleep) can hold all control
    runRolls(hand);
    runVocab(hand, f, t, label, attOk);
    runKnob(mods.on('knob') && attOk && voc.orient.mode !== 'SIDEBAR' && !HOOKS.knobBlock() ? f : null, label, t);   // a sideways claw pulls the sidebar, it does not turn the knob
    runSegmenter(mods.on('motion') ? sig : null, t, knob.held || !attOk || HOOKS.blockFlick());
    // cursors (frozen while the knob is held)
    const clutch = !!f && attOk && !knob.held && (cfg.clutch === 'always' ? true : cfg.clutch === 'fist' ? label !== 'FIST' : label === 'POINT' || label === 'PINCH');
    moveMappings(sig, label, clutch, t, motRes);
    const active = MAPPINGS.find((m) => m.id === cfg.map) || MAPPINGS[0];
    // clicks
    const fired = mods.on('clicks') ? runClicks(hand, f, t, active, engClick) : [];
    if (fired.includes(cfg.clk) && attOk) { flashUntil = t + 200; if (!HEADLESS) gymClick(active, t); }
    const ctx = { hand, hand2: lastHand2, f, t, label, attOk, fired, active, sig };
    for (const fn of HOOKS.frame) { try { fn(ctx); } catch (e) { console.error(e); } }
    if (HEADLESS) return;
    // draw
    drawStage(knob.held ? 'KNOB' : label, act, t);
    if (cfg.att.on && !attOk) document.documentElement.style.setProperty('--lamp', '#3a3a38');   // gated: the border goes dark
    drawAttBadge();
    if ($('p-att').classList.contains('on') && t - attUiAt > 150) { attUiAt = t; renderAttLive(); }
    if ($('p-voc').classList.contains('on') && t - vocUiAt > 120) { vocUiAt = t; renderVocLive(t); }
    if (t - uiAt > 120) { uiAt = t; renderLive(); }
    if ($('p-knob').classList.contains('on')) drawDial(t);
    if ($('p-map').classList.contains('on')) drawScreen($('scr'), false);
    if ($('p-gym').classList.contains('on')) drawScreen($('gym'), true);
    if ($('p-flt').classList.contains('on')) drawChart();
  }

  // ---------------- sources ----------------
  async function startCamera() {
    stopAll();
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nincs kamera ezen az oldalon (https vagy localhost kell)');
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: cfg.facing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      const v = $('vid'); v.srcObject = stream; v.src = ''; await v.play();
      begin('camera');
    } catch (e) { showErr(e && e.name === 'NotAllowedError' ? 'A kamera engedélye kell (a címsorban).' : 'Nem indult: ' + (e && e.message || e)); }
  }
  function startVideo(file) {
    stopAll();
    const v = $('vid'); v.srcObject = null; v.src = URL.createObjectURL(file); v.loop = true;
    v.play().then(() => begin('video')).catch((e) => showErr('A videó nem indult: ' + e.message));
  }
  function reloadTrackers() { for (const t of TRACKERS) { if (t.inst && t.inst.close) try { t.inst.close(); } catch (e) { /* ignore */ } t.inst = null; t.state = 'ki'; } if (mode === 'camera' || mode === 'video') TRACKERS.filter((t) => cfg.trk[t.id]).forEach(loadTracker); }
  bus.on((e) => { if (e.key === 'sys:mods' && e.detail.id === 'hands2') reloadTrackers(); });
  async function begin(m) {
    mode = m; $('start').hidden = true; setSeg(); applyMirror();
    engine.reset();
    if (!TRACKERS.some((t) => cfg.trk[t.id])) cfg.trk.hlg = true;
    await Promise.all(TRACKERS.filter((t) => cfg.trk[t.id]).map(loadTracker).concat(cfg.att.on ? [loadFace()] : []));
    loopVideo();
  }
  function loopVideo() {
    if (mode !== 'camera' && mode !== 'video') return;
    const v = $('vid');
    if (v.readyState >= 2) {
      const t = Math.round(performance.now());
      if (t > lastT) {
        vw = v.videoWidth || vw; vh = v.videoHeight || vh;
        let hand = null, hand2 = null, motRes = null;
        for (const tr of TRACKERS) {
          if (!cfg.trk[tr.id]) { tr.res = null; continue; }
          const t0 = performance.now();
          try {
            if (tr.kind === 'mot') motRes = tr.res = runMotion(v, vw, vh);
            else if (tr.inst) {
              const r = tr.kind === 'hl' ? tr.inst.detectForVideo(v, t) : tr.inst.recognizeForVideo(v, t);
              const one = (i) => ({
                image: r.landmarks[i].map((p) => [p.x, p.y, p.z]), world: r.worldLandmarks[i].map((p) => [p.x, p.y, p.z]),
                score: r.handedness && r.handedness[i] && r.handedness[i][0] ? r.handedness[i][0].score : 1,
                handed: r.handedness && r.handedness[i] && r.handedness[i][0] ? r.handedness[i][0].categoryName : 'Right',
                gesture: r.gestures && r.gestures[i] && r.gestures[i][0] ? { name: r.gestures[i][0].categoryName, score: r.gestures[i][0].score } : null,
              });
              tr.res = r.landmarks && r.landmarks.length ? one(0) : null;
              tr.res2 = r.landmarks && r.landmarks.length > 1 ? one(1) : null;
              if (tr.res && !hand) { hand = Object.assign({}, tr.res); hand2 = tr.res2; }
              if (tr.res && tr.kind === 'gr' && hand) hand.gesture = tr.res.gesture;
            }
          } catch (e) { tr.res = null; }
          tr.ms += (performance.now() - t0 - tr.ms) * 0.1;
        }
        if (cfg.att.on && face.inst && (face.n++ % Math.max(1, cfg.att.every)) === 0) {
          const t0 = performance.now();
          try { face.res = faceFeatures(face.inst.detectForVideo(v, t)); face.at = t; } catch (e) { face.res = null; }
          face.ms += (performance.now() - t0 - face.ms) * 0.1;
          if (face.lastAt) face.fps += (1000 / Math.max(1, t - face.lastAt) - face.fps) * 0.2;
          face.lastAt = t;
        }
        frame(hand, t, motRes, hand2);
      }
    }
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(loopVideo); else requestAnimationFrame(loopVideo);
  }
  // demo: synthetic hands with tracker-like noise, through every method
  const HOME = [0.03, 0, 0.3];
  const at = (x, y, z) => ({ pos: [x, y, z] });
  const circ = (k) => at(HOME[0] + 0.035 * Math.cos(k * 6.283) - 0.035, HOME[1], HOME[2] + 0.03 * Math.sin(k * 6.283));
  const DEMO = [
    [1000, 'open', null],
    [3000, 'point', circ],
    [1500, 'point', () => circ(1)],
    [200, 'pinch', () => circ(1)],
    [700, 'point', () => circ(1)],
    [300, 'point', (k) => Object.assign(circ(1), { curl: [6 + 34 * Math.sin(k * Math.PI), 85, 85, 85] })],
    [700, 'point', () => circ(1)],
    [250, 'point', () => Object.assign(circ(1), { thumb: 'out', thumbSide: 1 })],
    [700, 'point', () => circ(1)],
    [1600, 'point', (k) => at(HOME[0] - 0.05 * Math.sin(k * Math.PI), HOME[1], HOME[2] - 0.02)],
    [1200, 'fist', (k) => at(HOME[0] + 0.05 * Math.sin(k * Math.PI), HOME[1], HOME[2])],
    [600, 'open', null],
    // the knob: grab, twist right slowly, back left fast, let go
    [500, 'knob', () => at(...HOME)],
    [1500, 'knob', (k) => Object.assign(at(...HOME), { roll: -70 * (k * k * (3 - 2 * k)) })],
    [400, 'knob', () => Object.assign(at(...HOME), { roll: -70 })],
    [450, 'knob', (k) => Object.assign(at(...HOME), { roll: -70 + 100 * (k * k * (3 - 2 * k)) })],
    [400, 'knob', () => Object.assign(at(...HOME), { roll: 30 })],
    [700, 'open', null],
    // the same swipe, slow then fast: same shape, different size of step
    [900, 'open', (k) => at(HOME[0] - 0.05 + 0.1 * (k * k * (3 - 2 * k)), HOME[1], HOME[2])],
    [700, 'open', () => at(HOME[0] + 0.05, HOME[1], HOME[2])],
    [260, 'open', (k) => at(HOME[0] + 0.05 - 0.1 * (k * k * (3 - 2 * k)), HOME[1], HOME[2])],
    [700, 'open', () => at(HOME[0] - 0.05, HOME[1], HOME[2])],
    [500, 'open', (k) => at(HOME[0] - 0.05 + 0.05 * k, HOME[1], HOME[2])],
    [600, 'open', null],
    // a circle in the image plane
    [1300, 'open', (k) => at(HOME[0] + 0.04 * Math.sin(k * 6.283), HOME[1] - 0.04 * (1 - Math.cos(k * 6.283)), HOME[2])],
    [700, 'open', () => at(...HOME)],
    // a push towards the camera
    [450, 'open', (k) => at(HOME[0], HOME[1], HOME[2] - 0.07 * (k * k * (3 - 2 * k)))],
    [600, 'open', () => at(HOME[0], HOME[1], HOME[2] - 0.07)],
    [600, 'open', (k) => at(HOME[0], HOME[1], HOME[2] - 0.07 + 0.07 * k)],
    [800, null, null],
  ];
  // the Szókincs tab's own demo: pinches, a snap, the rows, two combos, three drawings, the two orientation modes
  const ss = (k) => k * k * (3 - 2 * k);
  const P = (dx, dy, dz) => at(HOME[0] + dx, HOME[1] + dy, HOME[2] + (dz || 0));
  const tri = (k) => { const V = [[0, -0.035], [-0.032, 0.02], [0.032, 0.02], [0, -0.035]], u = k * 3, i = Math.min(2, Math.floor(u)), f = u - i; return P(V[i][0] + (V[i + 1][0] - V[i][0]) * f, V[i][1] + (V[i + 1][1] - V[i][1]) * f); };
  const VOC = [
    [800, 'open', null],
    [700, 'pinch', null], [500, 'open', null], [700, 'pinch2', null], [500, 'open', null], [700, 'pinch3', null], [600, 'open', null],
    [500, 'pinch2', null], [60, 'snapped', null, 'mic'], [700, 'snapped', null], [500, 'open', null],
    [900, 'open', () => ({ pitch: 4, curl: [4, 4, 4, 4], thumb: 'tucked' })], [900, 'row', () => ({ pitch: 4 })], [600, 'open', null],
    // combo: wrist ↑ then wrist → (the way back is slower and ignored)
    [70, 'open', (k) => P(0, -0.045 * ss(k))], [300, 'open', (k) => P(0, -0.045 + 0.045 * k)], [400, 'open', null],
    [70, 'open', (k) => P(-0.045 * ss(k), 0)], [300, 'open', (k) => P(-0.045 + 0.045 * k, 0)], [900, 'open', null],
    // combo: a finger flick (only the index moves, the knuckles stay; curling a lens-pointing finger reads as ↑ on screen) then wrist ←
    [70, 'open', (k) => ({ curl: [6 + 60 * ss(k), 8, 8, 8] })], [300, 'open', (k) => ({ curl: [66 - 60 * k, 8, 8, 8] })], [400, 'open', null],
    [70, 'open', (k) => P(0.045 * ss(k), 0)], [300, 'open', (k) => P(0.045 - 0.045 * k, 0)], [900, 'open', null],
    // drawings: a triangle, a cross (two strokes), a circle
    [400, 'point', () => tri(0)], [1500, 'point', tri], [900, 'open', () => tri(1)],
    [400, 'point', () => P(-0.03, -0.03)], [500, 'point', (k) => P(-0.03 + 0.06 * k, -0.03 + 0.06 * k)], [300, 'open', (k) => P(0.03 - 0.0 * k, 0.03 - 0.06 * k)],
    [500, 'point', (k) => P(0.03 - 0.06 * k, -0.03 + 0.06 * k)], [1000, 'open', () => P(-0.03, 0.03)],
    [400, 'point', () => P(0.035, 0)], [1400, 'point', (k) => P(0.035 * Math.cos(k * 6.283), 0.035 * Math.sin(k * 6.283))], [1000, 'open', () => P(0.035, 0)],
    // orientation: a sideways claw pulled from the edge = the sidebar; then an open palm facing the camera drifting = a direction
    [400, 'fist', null], [600, 'knob', () => ({ roll: -90 })], [1300, 'knob', (k) => Object.assign(P(-0.06 * ss(k), 0), { roll: -90 })], [400, 'knob', () => Object.assign(P(-0.06, 0), { roll: -90 })],
    [500, 'open', null], [400, 'fist', null],
    [500, 'open', () => ({ pitch: -90 })], [1600, 'open', (k) => Object.assign(P(-0.04 * k, -0.03 * k), { pitch: -90 })], [600, 'open', () => Object.assign(P(-0.04, -0.03), { pitch: -90 })],
    [800, null, null],
  ];
  const DEMOS = { main: DEMO, voc: VOC };                 // modules add their own scripts (mr, packs)
  // one synthetic hand with tracker-like noise; a left hand is the right one mirrored
  function synthHand(opts, left) {
    const h = S.hand(Object.assign({ pitch: 30, pos: HOME }, opts));
    const j = [gauss() * 0.0018, gauss() * 0.0018];          // the whole hand jitters, as a tracker's output does
    const mx = (x) => (left ? 1 - x : x), mw = (x) => (left ? -x : x);
    return { image: h.image.map((p) => [mx(p[0] + j[0] + gauss() * 0.0008), p[1] + j[1] + gauss() * 0.0008, p[2]]),
      world: h.world.map((p) => [mw(p[0] + gauss() * 0.0012), p[1] + gauss() * 0.0012, p[2] + gauss() * 0.0012]), score: 0.95, handed: left ? 'Left' : 'Right' };
  }
  let demoSet = null, micCycle = -1;
  let demoT0 = 0;
  const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) / 1.4; };
  function startDemo() { stopAll(); demoT0 = performance.now(); mode = 'demo'; $('start').hidden = true; setSeg(); applyMirror(); engine.reset(); loopDemo(); }
  function loopDemo() {
    if (mode !== 'demo') return;
    const t = Math.round(performance.now());
    const set = HOOKS.demoPick ? HOOKS.demoPick() || ($('p-voc').classList.contains('on') ? 'voc' : 'main') : $('p-voc').classList.contains('on') ? 'voc' : 'main';
    if (set !== demoSet) { demoSet = set; demoT0 = t; }
    const SET = DEMOS[set] || DEMO, MS = SET.reduce((q, x) => q + x[0], 0), cyc = Math.floor((t - demoT0) / MS);
    let r = (t - demoT0) % MS, ds = SET[0];
    for (const s of SET) { if (r < s[0]) { ds = s; break; } r -= s[0]; }
    if (ds[3] === 'mic' && micCycle !== cyc) { micCycle = cyc; voc.snap.micAt = t; voc.snap.mic++; }   // the demo's "microphone" hears the snap
    const k = Math.min(1, r / ds[0]);
    let hand = null, hand2 = null;
    if (ds[1]) hand = synthHand(Object.assign({}, S.POSES[ds[1]], ds[2] ? ds[2](k) : {}));
    if (ds[4]) { const o = ds[4](k); hand2 = synthHand(Object.assign({}, S.POSES[o.pose || 'open'], o), true); }
    vw = 640; vh = 480;
    if (HOOKS.source.length) { const o = HOOKS.source[0](t); if (o) { hand = o.hand; hand2 = o.hand2 || null; } }
    frame(hand, t, null, hand2);
    requestAnimationFrame(loopDemo);
  }
  function stopAll() {
    if (stream) { stream.getTracks().forEach((x) => x.stop()); stream = null; }
    const v = $('vid'); if (v.src) { v.pause(); }
    mode = 'idle'; setSeg();
  }
  function showErr(m) { $('start').hidden = false; $('err').textContent = m; mode = 'idle'; setSeg(); }
  function applyMirror() { $('vid').classList.toggle('mirror', cfg.mirror && mode === 'camera'); }
  function setSeg() { document.querySelectorAll('#srcSeg button').forEach((b) => b.classList.toggle('on', b.dataset.src === mode)); }

  // ---------------- drawing: stage ----------------
  function fit(c) {
    const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return [w, h, d];
  }
  const ICON = {
    OPEN: '<path d="M8 11V5a1.5 1.5 0 0 1 3 0v5M11 9V3.5a1.5 1.5 0 0 1 3 0V10M14 9V5a1.5 1.5 0 0 1 3 0v5M17 10V8a1.5 1.5 0 0 1 3 0v6a8 8 0 0 1-8 8h-1a6 6 0 0 1-5-3l-2.5-4a1.5 1.5 0 0 1 2.5-1.5L8 15"/>',
    POINT: '<path d="M10 13V4a1.5 1.5 0 0 1 3 0v8M13 11.5a1.5 1.5 0 0 1 3 0V13M16 12.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2-3.5a1.5 1.5 0 0 1 2.5-1.5L10 16"/>',
    PINCH: '<circle cx="12" cy="7" r="3.2"/><path d="M8.8 7.5 6 18M15.2 7.5 18 18M6 18h12"/>',
    PINCH2: '<circle cx="11" cy="7" r="3.2"/><path d="M7.8 7.5 5 18M14.2 7.5 15.5 12M5 18h7M16 15h4l-4 5h4"/>',
    TWO: '<path d="M8 13 6 4M13 13l2-9M6 13h11v3a6 6 0 0 1-6 6h0a5 5 0 0 1-5-5z"/>',
    FIST: '<rect x="5" y="7" width="14" height="11" rx="4"/><path d="M9 7v5M12.5 7v5M16 7v5M5 13h4"/>',
    NONE: '<path stroke-dasharray="2 3" d="M8 11V5a1.5 1.5 0 0 1 3 0v5M11 9V4a1.5 1.5 0 0 1 3 0v6M14 9.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h0a6 6 0 0 1-5-3l-2-4a1.5 1.5 0 0 1 2.5-1.5L8 15"/>',
    KNOB: '<circle cx="12" cy="13" r="6.5"/><path d="M12 13 15.5 9.5M5 5.5a9.5 9.5 0 0 1 3-2M19 5.5a9.5 9.5 0 0 0-3-2"/>',
    OTHER: '<circle cx="12" cy="12" r="8"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h0"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k] || ICON.OTHER}</svg>`;
  let shown = '';
  function drawStage(label, act, t) {
    const ink = INK[label] || '#3FE0D0';
    document.documentElement.style.setProperty('--lamp', ink);
    $('frame').classList.toggle('flash', t < flashUntil);
    const key = label + act.id;
    if (key !== shown) {
      shown = key; $('pillIc').innerHTML = svg(label);
      $('pillTx').textContent = label === 'NONE' ? 'Nincs kéz' : POSE_NAME(label);
      $('pillSub').textContent = label === 'KNOB' ? 'tekerő' : act.name;
    }
    const c = $('ov'), [Wc, Hc, d] = fit(c), g = c.getContext('2d');
    g.clearRect(0, 0, Wc, Hc);
    if (mode === 'demo') { g.fillStyle = 'rgba(230,230,227,.10)'; for (let x = 12 * d; x < Wc; x += 24 * d) for (let y = 12 * d; y < Hc; y += 24 * d) { g.beginPath(); g.arc(x, y, 0.9 * d, 0, 6.283); g.fill(); } }
    const s = Math.max(Wc / vw, Hc / vh), ox = (Wc - vw * s) / 2, oy = (Hc - vh * s) / 2;
    const mir = cfg.mirror && mode !== 'video';
    const px = (p) => { const x = ox + p[0] * vw * s; return [mir ? Wc - x : x, oy + p[1] * vh * s]; };
    // the motion tracker's blob
    const mt = TRACKERS.find((x) => x.id === 'mot');
    if (cfg.trk.mot && mt.res) { const p = px([mt.res.x, mt.res.y]); g.strokeStyle = '#e39d93'; g.lineWidth = 1 * d; g.beginPath(); g.arc(p[0], p[1], (14 + 200 * mt.res.amt) * d, 0, 6.283); g.stroke(); }
    if (cfg.att.on) drawFace(g, px, d);
    if ($('p-voc').classList.contains('on')) drawVocab(g, px, d, t, Wc, Hc);
    // every landmark tracker's hand: the first in full, the others as faint hairlines (to compare them)
    let first = true;
    const hands = mode === 'demo' ? (lastHand ? [lastHand] : []) : TRACKERS.filter((tr) => tr.res && tr.res.image).map((tr) => tr.res);
    for (const h of hands) { drawHand(g, h, px, d, ink, first); first = false; }
    if (lastHand2 && mode === 'demo') drawHand(g, lastHand2, px, d, ink, true);
    for (const fn of HOOKS.draw) { try { fn(g, px, d, t, Wc, Hc); } catch (e) { console.error(e); } }
    // the knuckle centre's trail while a movement is being cut out
    if (lastHand) {
      const im = lastHand.image, cpt = px([(im[5][0] + im[9][0] + im[13][0] + im[17][0]) / 4, (im[5][1] + im[9][1] + im[13][1] + im[17][1]) / 4]);
      if (seg.on) trail.push([t, cpt]);
      while (trail.length && t - trail[0][0] > (seg.on ? 3000 : 700)) trail.shift();
      trail.forEach(([tt, q], i) => { g.globalAlpha = (i + 1) / trail.length * (seg.on ? 0.9 : clamp(1 - (t - tt) / 700, 0, 1)); g.fillStyle = '#f2f2ef'; g.beginPath(); g.arc(q[0], q[1], 1.6 * d, 0, 6.283); g.fill(); });
      g.globalAlpha = 1;
      if ((knob.held || $('p-knob').classList.contains('on')) && !HOOKS.knobBlock()) drawKnobRing(g, cpt, d, t);
    } else trail.length = 0;
    const sd = lastHand && lastHand.world ? sideOf(lastHand) : null;
    const sb = $('sideBox');
    const sideTx = sd ? `<i style="background:${sd.back ? SIDE.back : SIDE.palm}"></i>${sd.back ? 'kézfej' : 'tenyér'} felől · ${Math.round(sd.facing * 100)}% szemből` : '';
    if (sb.dataset.v !== sideTx) { sb.dataset.v = sideTx; sb.innerHTML = sideTx; }
    // click lamps along the bottom: one per method
    let x0 = Wc - 22 * d;
    for (const c2 of CLICKS.slice().reverse()) {
      g.beginPath(); g.arc(x0, Hc - 22 * d, 4.5 * d, 0, 6.283);
      g.fillStyle = t < c2.hotUntil ? '#f2f2ef' : c2.on ? '#d6c28f' : '#3a3a38'; g.fill();
      if (c2.id === cfg.clk) { g.strokeStyle = '#f2f2ef'; g.lineWidth = 1 * d; g.beginPath(); g.arc(x0, Hc - 22 * d, 9 * d, 0, 6.283); g.stroke(); }
      x0 -= 18 * d;
    }
    $('fpsBox').textContent = `${fps.toFixed(0)} fps` + TRACKERS.filter((x) => cfg.trk[x.id] && x.kind !== 'mot' && mode !== 'demo').map((x) => ` · ${x.id} ${x.ms.toFixed(0)} ms`).join('') +
      (cfg.att.on && face.inst && mode !== 'demo' ? ` · arc ${face.ms.toFixed(0)} ms` : '');
  }

  // The hand in fine lines. Depth comes from the world landmarks (metres around the hand, smaller z = nearer):
  // a nearer bone is drawn wider and brighter, and bones are painted far to near. The palm is a thin tinted
  // plate whose colour says which side faces the camera (warm = palm, cool = back of the hand); fingertips get a
  // pad (palm side) or a nail ring (back side), and a halo when the finger points into the lens.
  const trail = [];
  function drawHand(g, h, px, d, ink, bold) {
    const P = h.image.map(px), w = h.world || h.image, sd = h.world ? sideOf(h) : { back: true, facing: 0 };
    const zs = w.map((p) => p[2]), zm = zs.reduce((a, b) => a + b, 0) / zs.length;
    const near = (i) => clamp(-(zs[i] - zm) / 0.05, -1, 1);          // -1 far … +1 near
    if (!bold) {
      g.globalAlpha = 0.35; g.strokeStyle = '#a3a3a0'; g.lineWidth = 0.8 * d;
      for (const [a, b] of K.L.BONES) { g.beginPath(); g.moveTo(...P[a]); g.lineTo(...P[b]); g.stroke(); }
      g.globalAlpha = 1; return;
    }
    const sc = sd.back ? SIDE.back : SIDE.palm;
    // the palm plate
    const plate = [0, 1, 5, 9, 13, 17];
    g.beginPath(); plate.forEach((i, k) => (k ? g.lineTo(...P[i]) : g.moveTo(...P[i]))); g.closePath();
    g.globalAlpha = 0.10 + 0.14 * sd.facing; g.fillStyle = sc; g.fill();
    g.globalAlpha = 0.7; g.strokeStyle = sc; g.lineWidth = 0.8 * d; g.setLineDash([1 * d, 2.5 * d]); g.stroke(); g.setLineDash([]);
    // bones, far to near; a hairline dark under-stroke keeps them apart where they cross
    const bones = K.L.BONES.slice().sort((p, q) => (zs[q[0]] + zs[q[1]]) - (zs[p[0]] + zs[p[1]]));
    g.lineCap = 'round';
    for (const [a, b] of bones) {
      const k = (near(a) + near(b)) / 2, lw = (1.15 + 0.85 * k) * d;
      g.globalAlpha = 0.85; g.strokeStyle = '#0f0f0f'; g.lineWidth = lw + 2 * d;
      g.beginPath(); g.moveTo(...P[a]); g.lineTo(...P[b]); g.stroke();
      g.globalAlpha = 0.5 + 0.5 * (k + 1) / 2; g.strokeStyle = ink; g.lineWidth = lw;
      g.beginPath(); g.moveTo(...P[a]); g.lineTo(...P[b]); g.stroke();
    }
    // joints: small rings, a touch larger when near
    for (let i = 0; i < 21; i++) {
      if (i % 4 === 0 && i) continue;
      const r = (1.6 + 0.8 * near(i)) * d;
      g.globalAlpha = 0.6 + 0.3 * (near(i) + 1) / 2; g.fillStyle = '#0f0f0f'; g.strokeStyle = ink; g.lineWidth = 0.9 * d;
      g.beginPath(); g.arc(P[i][0], P[i][1], r, 0, 6.283); g.fill(); g.stroke();
    }
    // fingertips: pad or nail, and the toward-the-lens halo
    for (const tip of [4, 8, 12, 16, 20]) {
      const dir = norm(sub(w[tip], w[tip - 1])), tow = clamp(-dir[2], 0, 1), r = (2.6 + 1.2 * near(tip)) * d;
      g.globalAlpha = 1;
      if (sd.back) { g.strokeStyle = SIDE.back; g.lineWidth = 1 * d; g.fillStyle = '#0f0f0f'; g.beginPath(); g.arc(P[tip][0], P[tip][1], r, 0, 6.283); g.fill(); g.stroke(); }
      else { g.fillStyle = tip === 4 ? '#f2f2ef' : SIDE.palm; g.beginPath(); g.arc(P[tip][0], P[tip][1], r, 0, 6.283); g.fill(); }
      if (tow > 0.45) {
        g.globalAlpha = (tow - 0.45) / 0.55 * 0.8; g.strokeStyle = '#f2f2ef'; g.lineWidth = 0.8 * d;
        g.beginPath(); g.arc(P[tip][0], P[tip][1], r + (4 + 7 * tow) * d, 0, 6.283); g.stroke();
      }
    }
    g.globalAlpha = 1;
  }
  // the knob around the knuckles: a 270° scale of dots, the value lit, a pointer that turns with the hand
  function drawKnobRing(g, c, d, t) {
    const R = 46 * d, a0 = Math.PI * 0.75, span = Math.PI * 1.5, v = cfg.knob.value / 100;
    for (let i = 0; i <= 40; i++) {
      const a = a0 + span * i / 40, lit = i / 40 <= v + 1e-6;
      g.fillStyle = lit ? (knob.held ? '#d4b48f' : '#a3a3a0') : 'rgba(230,230,227,.22)';
      g.beginPath(); g.arc(c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R, (i % 10 ? 1.1 : 1.9) * d, 0, 6.283); g.fill();
    }
    const pa = a0 + span * v;
    g.strokeStyle = knob.held ? '#f2f2ef' : '#7a7a77'; g.lineWidth = 1.2 * d;
    g.beginPath(); g.moveTo(c[0] + Math.cos(pa) * (R - 9 * d), c[1] + Math.sin(pa) * (R - 9 * d)); g.lineTo(c[0] + Math.cos(pa) * (R + 6 * d), c[1] + Math.sin(pa) * (R + 6 * d)); g.stroke();
    g.font = `600 ${12 * d}px "Cascadia Mono",Consolas,ui-monospace,monospace`; g.textAlign = 'center';
    g.fillStyle = t - knob.tickAt < 120 ? '#f2f2ef' : knob.held ? '#d4b48f' : '#7a7a77';
    g.fillText(String(knob.shown == null ? Math.round(cfg.knob.value) : knob.shown), c[0], c[1] + R + 20 * d);
  }
  function drawDial(t) {
    const c = $('dial'), [Wc, Hc, d] = fit(c), g = c.getContext('2d');
    g.clearRect(0, 0, Wc, Hc);
    const cx = Wc / 2, cy = Hc * 0.52, R = Math.min(Wc, Hc) * 0.36, a0 = Math.PI * 0.75, span = Math.PI * 1.5, v = cfg.knob.value / 100;
    const st = cfg.knob.step | 0, n = st ? 100 / st : 50;
    for (let i = 0; i <= n; i++) {
      const a = a0 + span * i / n, lit = i / n <= v + 1e-6, big = st ? true : i % 5 === 0;
      g.fillStyle = lit ? '#d4b48f' : 'rgba(230,230,227,.24)';
      g.beginPath(); g.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, (big ? 2 : 1.2) * d, 0, 6.283); g.fill();
    }
    // the knob body: a ring of fine dots that turns with the hand's accumulated angle
    const turn = knob.ang * Math.PI / 180;
    for (let i = 0; i < 48; i++) { const a = turn + i * 6.283 / 48; g.fillStyle = 'rgba(230,230,227,.35)'; g.beginPath(); g.arc(cx + Math.cos(a) * R * 0.62, cy + Math.sin(a) * R * 0.62, 0.9 * d, 0, 6.283); g.fill(); }
    const pa = a0 + span * v;
    g.strokeStyle = knob.held ? '#f2f2ef' : '#7a7a77'; g.lineWidth = 1.5 * d;
    g.beginPath(); g.moveTo(cx + Math.cos(pa) * R * 0.3, cy + Math.sin(pa) * R * 0.3); g.lineTo(cx + Math.cos(pa) * R * 0.86, cy + Math.sin(pa) * R * 0.86); g.stroke();
    g.font = `600 ${22 * d}px "Cascadia Mono",Consolas,ui-monospace,monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = t - knob.tickAt < 120 ? '#ffffff' : knob.held ? '#d4b48f' : '#e6e6e3';
    g.fillText(String(knob.shown == null ? Math.round(cfg.knob.value) : knob.shown), cx, cy);
    g.font = `600 ${10 * d}px "Cascadia Mono",Consolas,ui-monospace,monospace`; g.fillStyle = '#7a7a77';
    g.fillText(knob.held ? 'FOGVA' : 'ELENGEDVE', cx, cy + R * 0.32);
  }

  // ---------------- drawing: screen, targets, chart ----------------
  const gym = { on: false, i: 0, n: 10, target: null, t0: 0, times: [], miss: 0 };
  function newTarget() { gym.target = { x: 160 + Math.random() * (W - 320), y: 140 + Math.random() * (H - 280), r: 70 }; gym.t0 = performance.now(); }
  function gymClick(cur, t) {
    if (!gym.on || !gym.target) return;
    if (Math.hypot(cur.x - gym.target.x, cur.y - gym.target.y) <= gym.target.r) {
      gym.times.push(t - gym.t0); gym.i++;
      if (gym.i >= gym.n) return finishGym();
      newTarget();
    } else gym.miss++;
    $('gymTx').textContent = `${gym.i} / ${gym.n} · mellé: ${gym.miss}`;
  }
  function finishGym() {
    gym.on = false; gym.target = null; $('bGym').textContent = 'Indítás';
    const ms = gym.times.reduce((a, b) => a + b, 0) / gym.times.length;
    const nm = (L, id) => (L.find((x) => x.id === id) || {}).name || id;
    cfg.results.unshift({ map: nm(MAPPINGS, cfg.map), clk: nm(CLICKS, cfg.clk), flt: nm(FILTERS, cfg.flt), pose: nm(CLASSIFIERS, cfg.pose),
      clutch: cfg.clutch, ysrc: cfg.ysrc, speed: cfg.speed, src: mode, msPerTarget: Math.round(ms), misses: gym.miss, at: new Date().toISOString() });
    cfg.results = cfg.results.slice(0, 40); save(); renderRes();
    $('gymTx').textContent = `kész: ${Math.round(ms)} ms / cél, ${gym.miss} mellé`;
  }
  function drawScreen(c, withTarget) {
    const [Wc, Hc, d] = fit(c), g = c.getContext('2d'), sx = Wc / W, sy = Hc / H;
    g.fillStyle = '#0f0f0f'; g.fillRect(0, 0, Wc, Hc);
    g.fillStyle = 'rgba(230,230,227,.16)';                      // a dot grid instead of lines
    for (let x = 0; x <= W; x += 240) for (let y = 0; y <= H; y += 270) { g.beginPath(); g.arc(x * sx, y * sy, 1.2 * d, 0, 6.283); g.fill(); }
    if (withTarget && gym.target) {
      const tg = gym.target; g.beginPath(); g.arc(tg.x * sx, tg.y * sy, tg.r * sx, 0, 6.283); g.fillStyle = 'rgba(227,157,147,.12)'; g.fill();
      g.strokeStyle = '#e39d93'; g.lineWidth = 1.2 * d; g.setLineDash([1.5 * d, 3 * d]); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.arc(tg.x * sx, tg.y * sy, tg.r * sx * 0.22, 0, 6.283); g.fillStyle = '#e39d93'; g.fill();
    }
    for (const m of MAPPINGS) {
      const on = m.id === cfg.map;
      if (withTarget && !on) continue;
      const x = m.x * sx, y = m.y * sy, k = (on ? 1.25 : 0.75) * d;
      g.globalAlpha = on ? 1 : 0.75;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 18 * k); g.lineTo(x + 5 * k, y + 13.5 * k); g.lineTo(x + 12 * k, y + 13 * k); g.closePath();
      g.fillStyle = m.color; g.fill(); g.strokeStyle = '#0f0f0f'; g.lineWidth = 1.2 * d; g.stroke();
      g.globalAlpha = 1;
    }
  }
  function drawChart() {
    const c = $('chart'), [Wc, Hc, d] = fit(c), g = c.getContext('2d');
    g.clearRect(0, 0, Wc, Hc);
    const all = rawTrace.concat(...FILTERS.map((f) => f.trace));
    if (!all.length) return;
    let lo = Infinity, hi = -Infinity; for (const [, v] of all) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const pad = Math.max(0.01, (hi - lo) * 0.1); lo -= pad; hi += pad;
    const tEnd = rawTrace.length ? rawTrace[rawTrace.length - 1][0] : 0;
    const X = (t) => Wc - (tEnd - t) / 3000 * Wc, Y = (v) => Hc - (v - lo) / (hi - lo) * Hc;
    const line = (tr, col, w) => { if (tr.length < 2) return; g.strokeStyle = col; g.lineWidth = w * d; g.beginPath(); tr.forEach(([t, v], i) => (i ? g.lineTo(X(t), Y(v)) : g.moveTo(X(t), Y(v)))); g.stroke(); };
    line(rawTrace, 'rgba(230,230,227,.3)', 1);
    for (const f of FILTERS) if (f.id !== 'raw') line(f.trace, f.color, f.id === cfg.flt ? 2.5 : 1.2);
  }

  // ---------------- the channel strips ----------------
  function strip(list, sel, val, key) {
    return list.map((m, i) => `<div class="strip${m.id === sel ? ' on' : ''}" data-k="${key}" data-id="${m.id}" role="button" tabindex="0">
      <span class="sw" style="background:${m.color || PAL[i % PAL.length]}"></span>
      <span><b>${esc(m.name)}</b><small>${esc(m.desc)}</small></span><span class="val" id="v-${key}-${m.id}">${val ? val(m) : ''}</span></div>`).join('');
  }
  function renderTrk() {
    $('trkList').innerHTML = TRACKERS.map((t) => `<label class="strip${cfg.trk[t.id] ? ' on' : ''}"><input type="checkbox" data-trk="${t.id}" ${cfg.trk[t.id] ? 'checked' : ''}>
      <span><b>${esc(t.name)}</b><small>${esc(t.desc)}</small></span><span class="val"><small>${esc(cfg.trk[t.id] ? t.state : 'ki')}</small></span></label>`).join('');
  }
  function renderStatic() {
    renderTrk();
    $('poseList').innerHTML = strip(CLASSIFIERS, cfg.pose, null, 'pose');
    $('fltList').innerHTML = strip(FILTERS, cfg.flt, null, 'flt');
    $('mapList').innerHTML = strip(MAPPINGS, cfg.map, null, 'map');
    $('clkList').innerHTML = strip(CLICKS, cfg.clk, null, 'clk');
    $('gripList').innerHTML = strip(GRIPS, cfg.knob.grip, null, 'grip');
    $('rollList').innerHTML = strip(ROLLS, cfg.knob.roll, null, 'roll');
    $('matchList').innerHTML = strip(MATCHERS, cfg.mot.match, null, 'match');
    $('attList').innerHTML = strip(ATTS, cfg.att.method, null, 'att');
    renderTeach(); renderRes(); renderMotUI(); renderMotLog(); renderAttStatus(); renderVocStatic();
  }
  function renderVocStatic() {
    $('vPinch').innerHTML = PINCHES.map((p, i) => `<div class="strip" style="cursor:default"><span class="sw" style="background:${PAL[i % PAL.length]}"></span><span><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></span><span class="val" id="v-pin-${p.id}"></span></div>`).join('');
    $('vCombo').innerHTML = Object.entries(COMBO).map(([k, c]) => `<p class="note" style="margin:8px 0 4px"><span class="tag">${k === 'W' ? 'CSUKLÓ' : 'UJJ'}</span>${esc(c.name)}</p><table><tbody>${DIRS.map((d1) => `<tr><td class="n" style="text-align:left;width:2.5em">${d1}</td><td><b>${esc(c.cats[d1][0])}</b><br><small style="color:var(--faint)">${DIRS.map((d2) => `${d2} ${esc(c.cats[d1][1][d2])}`).join(' · ')}</small></td></tr>`).join('')}</tbody></table>`).join('');
    $('vShapes').innerHTML = shapeTemplates().map((s, i) => `<span class="tag">${esc(s.name)}${s.builtin ? '' : ` <button class="x" data-sdel="${i - SHAPES_BUILTIN.length}" aria-label="Törlés">×</button>`}</span>`).join(' ');
    $('vPen').value = cfg.vocPen; $('bVTeach').textContent = voc.draw.teach ? 'Rajzold most…' : 'Alak tanítása';
  }
  function renderVocLive(t) {
    const L = (on, cls) => `<span class="lamp${on ? ' ' + (cls || 'hot') : ''}"></span>`;
    for (const p of PINCHES) { const el = $(`v-pin-${p.id}`); if (el) el.innerHTML = `${L(voc.pinch === p.id)}<big style="display:inline">${voc.pinchN[p.id] || 0}</big><div class="meter"><i style="width:${((voc.lv && voc.lv[p.id] || 0) * 100).toFixed(0)}%"></i></div>`; }
    $('vAmb').textContent = `${voc.amb} kétértelmű érintés (összeért, de egyik mintára sem tisztán)`;
    const s = voc.snap;
    $('vSnap').innerHTML = `<div>${L(t - s.camAt < 400)} kamera <b>${s.cam}</b></div><div>${L(t - s.micAt < 400)} mikrofon <b>${s.mic}</b></div><div>${L(t - s.fusedAt < 400, 'hot')} együtt <b>${s.both}</b></div><div>${L(!!s.armedAt && t - s.armedAt < 200, 'held')} élesítve</div>`;
    $('vMicLv').style.width = `${clamp(voc.mic.level / 0.3, 0, 1) * 100}%`;
    const r = voc.row;
    $('vRow').innerHTML = `<div>${L(r.four)} négy sorban <b>${r.n4}</b></div><div>${L(r.five)} öt sorban <b>${r.n5}</b></div><div>egyenesség <b>${r.q.toFixed(2)}</b></div>`;
    const fl = voc.flick;
    $('vTok').textContent = fl.tokens.join('  ') || '—';
    $('vMenu').textContent = fl.first ? `${COMBO[fl.first.kind].cats[fl.first.dir][0]} · második pöccintés…` : fl.pick && t - fl.pickAt < 3000 ? fl.pick : '—';
    const dr = voc.draw;
    $('vDraw').textContent = dr.cur ? `rajzol (${dr.strokes.length}. vonás)` : dr.strokes.length ? 'vonás kész, vár…' : dr.result ? `${dr.result.name} · ${dr.result.n} vonás · ${dr.result.d.toFixed(2)}` : '—';
    const o = voc.orient;
    $('vOri').textContent = ORI_HU[o.now] || o.now; $('vMode').textContent = MODE_HU[o.mode] || o.mode;
    $('vSide').textContent = `${Math.round(o.sidebar * 100)}%`; $('vDir').textContent = Math.hypot(...o.dir) > 0.02 ? `${(Math.atan2(-o.dir[1], o.dir[0]) * 180 / Math.PI).toFixed(0)}° · ${(Math.hypot(...o.dir) * 100).toFixed(0)}%/s` : '—';
    const now = performance.now();
    $('vLog').innerHTML = voc.log.map((e) => `<tr class="${now - e.t < 1500 ? 'fresh' : ''}"><td><span class="tag">${esc(e.kind)}</span></td><td><b>${esc(e.name)}</b><br><small style="color:var(--faint)">${esc(e.detail)}</small></td></tr>`).join('') ||
      '<tr><td colspan="2" style="color:var(--faint)">Még semmi. Próbálj csippenteni, pöccinteni vagy rajzolni.</td></tr>';
  }
  function renderAttStatus() {
    $('aOn').checked = cfg.att.on; $('aGate').value = cfg.att.gate; $('aEvery').value = String(cfg.att.every);
    $('aState').textContent = cfg.att.on ? (mode === 'demo' ? 'bemutató arc' : face.state) : 'ki';
    $('aCal').innerHTML = ATT.map((k) => `<button data-acal="${k}" class="${att.cal === k ? 'rec' : ''}">${esc(ATT_HU[k])}<br><small>${(cfg.att.cal[k] || []).length} minta</small></button>`).join('');
  }
  function renderAttLive() {
    const q = att.q;
    $('aYaw').textContent = q ? `${q.yaw.toFixed(0)}°` : '—'; $('aPitch').textContent = q ? `${q.pitch.toFixed(0)}°` : '—';
    $('aEye').textContent = q ? `${q.eyeX.toFixed(2)} ${q.eyeY.toFixed(2)}` : '—';
    $('aRate').textContent = cfg.att.on && mode !== 'demo' && face.inst ? `${face.fps.toFixed(0)}/s · ${face.ms.toFixed(0)} ms` : '—';
    const sel = ATTS.find((a) => a.id === cfg.att.method) || ATTS[2];
    for (const a of ATTS) {
      const el = $(`v-att-${a.id}`); if (!el) continue;
      el.innerHTML = `<big style="color:${ATT_INK[a.state] || '#e6e6e3'}">${esc(ATT_HU[a.state] || a.state)}</big><small>${(a.flips.length / 10).toFixed(1)}/s vált · ${a.id === sel.id ? 'kiválasztott' : a.state === sel.state ? 'egyetért' : 'eltér'}</small>`;
    }
  }
  function renderMotUI() {
    $('mTpl').innerHTML = cfg.motions.map((m, i) => `<div class="strip" style="cursor:default"><span class="sw" style="background:${PAL[(i + 1) % PAL.length]}"></span>
      <span><b>${esc(m.name)}</b><small>${m.samples.length} minta · átlag ${Math.round(m.samples.reduce((a, x) => a + x.dur, 0) / m.samples.length)} ms${m.speed ? ' · a sebesség számít' : ''}</small></span>
      <span class="val"><button class="x" data-mdel="${i}" aria-label="Törlés">törlés</button></span></div>`).join('') || '<p class="note">Még nincs saját mozdulat.</p>';
    $('mBuiltin').checked = cfg.mot.builtin;
    $('bMTeach').textContent = seg.teach ? 'Várom a mozdulatot…' : 'Tanítás';
  }
  function renderMotLog() {
    const now = performance.now();
    $('mLog').innerHTML = motLog.map((e) => `<tr class="${now - e.t < 1500 ? 'fresh' : ''}"><td><b>${esc(e.name)}</b><br><small style="color:var(--faint)">${esc(e.how)}${e.others ? ' · többiek: ' + e.others.map(esc).join(', ') : ''}</small></td>
      <td class="n">${e.dur ? Math.round(e.dur) + ' ms' : ''}</td><td class="n">${esc(e.size)}</td><td class="n">${esc(e.speed)}${e.amt !== '' && e.amt != null ? '<br>' + esc(e.amt) : ''}</td><td class="n">${e.dist == null ? '' : e.dist.toFixed(2)}</td></tr>`).join('') ||
      '<tr><td colspan="5" style="color:var(--faint)">Mozdíts a kezeden, majd állj meg.</td></tr>';
    if (motLog[0]) { $('mLast').textContent = motLog[0].name.length > 14 ? motLog[0].name.slice(0, 13) + '…' : motLog[0].name; $('mAmt').textContent = motLog[0].amt || '—'; }
  }
  function renderLive() {
    const act = CLASSIFIERS.find((c) => c.id === cfg.pose);
    for (const c of CLASSIFIERS) {
      const el = $(`v-pose-${c.id}`); if (!el) continue;
      const lab = c.last.label, agree = lab === act.last.label;
      el.innerHTML = `<big>${esc(POSE_NAME(lab))}</big><small>${(c.hist.length / 5).toFixed(1)}/s villog · ${c.id === act.id ? 'kiválasztott' : agree ? 'egyetért' : 'eltér'}</small>`;
    }
    for (const f of FILTERS) { const el = $(`v-flt-${f.id}`); if (el) el.innerHTML = `<big>${f.noise.toFixed(2)}</big><small>zaj · késés ${f.lag.toFixed(1)}</small>`; }
    for (const m of MAPPINGS) { const el = $(`v-map-${m.id}`); if (el) el.innerHTML = `<small>${Math.round(m.x)}, ${Math.round(m.y)}</small>`; }
    for (const r of ROLLS) { const el = $(`v-roll-${r.id}`); if (el) el.innerHTML = `<big>${(r.acc * 180 / Math.PI).toFixed(0)}°</big><small>összesen</small>`; }
    for (const gm of GRIPS) { const el = $(`v-grip-${gm.id}`); if (el) { const on = lastF && (gm.id === cfg.knob.grip ? gripNow(lastF, CLASSIFIERS.find((c) => c.id === cfg.pose).last.label) : gm.test ? gm.test(lastF) : gm.hand && lastHand ? gm.hand(lastHand, lastF) : false); el.innerHTML = `<span class="lamp${on ? ' hot' : ''}"></span>`; } }
    for (const m of MATCHERS) { const el = $(`v-match-${m.id}`); if (el) el.innerHTML = `<big>${esc(m.last ? (m.last.name === '?' ? '?' : m.last.name) : '—')}</big><small>${m.last && m.id !== 'dir' ? 'eltérés ' + m.last.d.toFixed(2) : ''}</small>`; }
    $('kVal').textContent = knob.shown == null ? Math.round(cfg.knob.value) : knob.shown;
    $('kAng').textContent = `${knob.ang.toFixed(0)}°`; $('kVel').textContent = `${knob.vel.toFixed(0)}°/s`; $('kHold').textContent = knob.held ? 'fogva' : knob.cand ? 'fog…' : '—';
    $('mEn').textContent = seg.en.toFixed(2); $('mSt').textContent = seg.teach ? (seg.on ? 'tanul…' : 'tanítás') : seg.on ? 'mozdul' : 'vár';
    if (performance.now() - (motLog[0] ? motLog[0].t : 0) < 1600) renderMotLog();
    const now = performance.now();
    for (const c of CLICKS) {
      const el = $(`v-clk-${c.id}`);
      if (el) el.innerHTML = `<span class="lamp${now < c.hotUntil ? ' hot' : c.on ? ' held' : ''}"></span><big style="display:inline">${c.n}</big><div class="meter"><i style="width:${(c.level * 100).toFixed(0)}%"></i></div>`;
    }
  }
  function renderTeach() {
    $('teach').innerHTML = POSES.map((p) => `<button data-teach="${p}" class="${teach.label === p ? 'rec' : ''}">${esc(POSE_NAME(p))}<br><small>${(cfg.knn[p] || []).length} minta</small></button>`).join('');
    $('teachN').textContent = Object.values(cfg.knn).reduce((a, v) => a + v.length, 0) + ' minta összesen';
  }
  function renderRes() {
    const best = cfg.results.length ? Math.min(...cfg.results.map((r) => r.msPerTarget + r.misses * 400)) : null;
    $('res').innerHTML = cfg.results.map((r) => `<tr class="${r.msPerTarget + r.misses * 400 === best ? 'best' : ''}"><td>${esc(r.map)} · ${esc(r.clk)} · ${esc(r.flt)} · ${esc(r.pose)}<br><small style="color:var(--muted)">${esc(r.src)}, ${esc(r.ysrc === 'depth' ? 'mélység' : 'kép y')}, ${esc(r.speed)}×</small></td><td class="n">${r.msPerTarget}</td><td class="n">${r.misses}</td></tr>`).join('') ||
      '<tr><td colspan="3" style="color:var(--muted)">Még nincs mérés.</td></tr>';
  }

  // ---------------- events ----------------
  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
    document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('on', p.id === 'p-' + b.dataset.tab));
  }));
  document.addEventListener('click', (e) => {
    const s = e.target.closest('.strip[data-k]');
    if (s) {
      const k = s.dataset.k;
      if (k === 'att') cfg.att.method = s.dataset.id;
      else if (k === 'grip' || k === 'roll') cfg.knob[k] = s.dataset.id; else if (k === 'match') cfg.mot.match = s.dataset.id; else cfg[k] = s.dataset.id;
      save(); renderStatic(); return;
    }
    const ac = e.target.closest('[data-acal]');
    if (ac) {
      if (!cfg.att.on) { $('aState').textContent = 'előbb kapcsold be'; return; }
      att.cal = ac.dataset.acal; att.until = performance.now() + 2000; renderAttStatus(); return;
    }
    const sd = e.target.closest('[data-sdel]');
    if (sd) { cfg.shapes.splice(+sd.dataset.sdel, 1); save(); renderVocStatic(); return; }
    const md = e.target.closest('[data-mdel]');
    if (md) { cfg.motions.splice(+md.dataset.mdel, 1); save(); renderMotUI(); return; }
    const tb = e.target.closest('[data-teach]');
    if (tb) { if (!lastF) { $('teachN').textContent = 'Előbb legyen kéz a képen.'; return; } teach.label = tb.dataset.teach; teach.until = performance.now() + 1500; renderTeach(); return; }
    const go = e.target.closest('[data-go],[data-src]');
    if (go) { const w = go.dataset.go || go.dataset.src; if (w === 'camera') startCamera(); else if (w === 'video') $('fVideo').click(); else startDemo(); }
  });
  document.addEventListener('keydown', (e) => { const s = e.target.closest && e.target.closest('.strip[data-k]'); if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); s.click(); } });
  document.addEventListener('change', (e) => {
    const id = e.target.dataset && e.target.dataset.trk;
    if (id) { cfg.trk[id] = e.target.checked; save(); const t = TRACKERS.find((x) => x.id === id); if (e.target.checked && mode !== 'idle' && mode !== 'demo') loadTracker(t); renderTrk(); }
  });
  $('fVideo').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (f) startVideo(f); e.target.value = ''; });
  $('bFacing').textContent = cfg.facing === 'user' ? 'elülső' : 'hátsó';
  $('bFacing').addEventListener('click', () => { cfg.facing = cfg.facing === 'user' ? 'environment' : 'user'; cfg.mirror = cfg.facing === 'user'; $('cMirror').checked = cfg.mirror; $('bFacing').textContent = cfg.facing === 'user' ? 'elülső' : 'hátsó'; save(); if (mode === 'camera') startCamera(); });
  $('cMirror').checked = cfg.mirror;
  $('cMirror').addEventListener('change', () => { cfg.mirror = $('cMirror').checked; save(); applyMirror(); });
  $('sY').value = cfg.ysrc; $('sY').addEventListener('change', () => { cfg.ysrc = $('sY').value; save(); });
  $('sClutch').value = cfg.clutch; $('sClutch').addEventListener('change', () => { cfg.clutch = $('sClutch').value; save(); });
  const spd = () => { $('sSpdV').textContent = `${Number(cfg.speed).toFixed(1)}×`; };
  $('sSpd').value = cfg.speed; spd(); $('sSpd').addEventListener('input', () => { cfg.speed = Number($('sSpd').value); spd(); save(); });
  $('bCenter').addEventListener('click', () => { for (const m of MAPPINGS) { m.x = W / 2; m.y = H / 2; m.neutral = null; } });
  $('bTeachX').addEventListener('click', () => { cfg.knn = {}; save(); renderTeach(); });
  $('aOn').addEventListener('change', () => {
    cfg.att.on = $('aOn').checked; save();
    if (cfg.att.on && (mode === 'camera' || mode === 'video')) loadFace();
    renderAttStatus();
  });
  $('aGate').addEventListener('change', () => { cfg.att.gate = $('aGate').value; save(); });
  $('aEvery').addEventListener('change', () => { cfg.att.every = Number($('aEvery').value); save(); });
  $('bACalX').addEventListener('click', () => { cfg.att.cal = {}; save(); renderAttStatus(); });
  $('vMic').addEventListener('change', () => { if ($('vMic').checked) micStart(); else micStop(); });
  $('vPen').addEventListener('change', () => { cfg.vocPen = $('vPen').value; save(); });
  $('bVTeach').addEventListener('click', () => {
    if (voc.draw.teach) { voc.draw.teach = null; renderVocStatic(); return; }
    const n = $('vShapeName').value.trim(); if (!n) { $('vShapeName').focus(); $('vShapeName').placeholder = 'előbb adj nevet'; return; }
    voc.draw.teach = n; renderVocStatic();
  });
  const sideTx = () => { $('bSide').textContent = cfg.side === 'flip' ? 'oldal: csere' : 'oldal: auto'; };
  // the camera picture on / off: the video keeps running (the trackers read it), it is only not shown
  const camUi = () => { $('stage').classList.toggle('nocam', !!cfg.hideCam); $('bCam').textContent = cfg.hideCam ? 'kép: rejtve' : 'kép: látszik'; $('fsCam').classList.toggle('off', !!cfg.hideCam); };
  const camToggle = () => { cfg.hideCam = !cfg.hideCam; save(); camUi(); };
  camUi(); $('bCam').addEventListener('click', camToggle); $('fsCam').addEventListener('click', camToggle);
  // full screen: the real Fullscreen API on the stage where the browser allows it (Android Chrome), else the stage
  // fixed over the whole viewport (iPhone Safari has no element full screen); the screen is kept awake meanwhile
  let wakeLock = null;
  const isFull = () => document.fullscreenElement === $('stage') || $('stage').classList.contains('max');
  const fullUi = () => { $('bFull').textContent = isFull() ? '⛶ kilép' : '⛶ teljes'; };
  async function enterFull() {
    const st = $('stage');
    try { if (st.requestFullscreen) await st.requestFullscreen({ navigationUI: 'hide' }); else throw new Error('no api'); }
    catch (e) { st.classList.add('max'); }
    try { if (navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* not granted: fine */ }
    fullUi();
  }
  async function exitFull() {
    $('stage').classList.remove('max');
    if (document.fullscreenElement) try { await document.exitFullscreen(); } catch (e) { /* ignore */ }
    if (wakeLock) { try { wakeLock.release(); } catch (e) { /* ignore */ } wakeLock = null; }
    fullUi();
  }
  $('bFull').addEventListener('click', () => (isFull() ? exitFull() : enterFull()));
  $('fsExit').addEventListener('click', exitFull);
  document.addEventListener('fullscreenchange', fullUi);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('stage').classList.contains('max')) exitFull(); });
  sideTx(); $('bSide').addEventListener('click', () => { cfg.side = cfg.side === 'flip' ? 'auto' : 'flip'; sideTx(); save(); });
  const kUi = () => { $('kSensV').textContent = `${Number(cfg.knob.sens).toFixed(2)} / fok`; $('kAccV').textContent = cfg.knob.acc ? `${cfg.knob.acc}×` : 'ki'; };
  $('kSens').value = cfg.knob.sens; $('kAcc').value = cfg.knob.acc; $('kStep').value = String(cfg.knob.step); kUi();
  $('kSens').addEventListener('input', () => { cfg.knob.sens = Number($('kSens').value); kUi(); save(); });
  $('kAcc').addEventListener('input', () => { cfg.knob.acc = Number($('kAcc').value); kUi(); save(); });
  $('kStep').addEventListener('change', () => { cfg.knob.step = Number($('kStep').value); save(); });
  $('mBuiltin').addEventListener('change', () => { cfg.mot.builtin = $('mBuiltin').checked; save(); });
  $('bMTeach').addEventListener('click', () => {
    if (seg.teach) { seg.teach = null; renderMotUI(); return; }
    const name = $('mName').value.trim();
    if (!name) { $('mName').focus(); $('mName').placeholder = 'előbb adj nevet'; return; }
    seg.teach = { name, speed: $('mSpeed').checked }; renderMotUI();
  });
  $('bGym').addEventListener('click', () => {
    if (gym.on) { gym.on = false; gym.target = null; $('bGym').textContent = 'Indítás'; $('gymTx').textContent = 'megszakítva'; return; }
    if (mode === 'idle') { $('gymTx').textContent = 'Előbb indíts egy forrást (kamera, videó vagy bemutató).'; return; }
    Object.assign(gym, { on: true, i: 0, times: [], miss: 0 }); newTarget(); $('bGym').textContent = 'Leállítás'; $('gymTx').textContent = `0 / ${gym.n}`;
  });
  const resJson = () => JSON.stringify({ format: 'vrg-kezjel-tester-results', version: 1, results: cfg.results }, null, 1);
  $('bCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(resJson()); $('gymTx').textContent = 'Kimásolva.'; } catch (e) { $('gymTx').textContent = 'A vágólap nem érhető el.'; } });
  $('bSave').addEventListener('click', () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([resJson()], { type: 'application/json' }));
    a.download = 'kezjel-teszter-eredmenyek.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  $('bResX').addEventListener('click', () => { cfg.results = []; save(); renderRes(); });
  window.addEventListener('resize', () => { if (mode === 'idle') { drawScreen($('scr'), false); } });

  renderStatic(); setSeg(); drawScreen($('scr'), false);
  // ---- the API the modules (and analyze.js, the headless checks) use
  const pts21 = (a) => { const o = []; for (let i = 0; i < 63; i += 3) o.push([a[i], a[i + 1], a[i + 2]]); return o; };
  const flat = (h) => h.map((p) => p.map((v) => +v.toFixed(4))).flat();
  const api = {
    K, S, T, mods, bus, C, HOOKS, cfg: () => cfg, save, W, H, INK, SIDE, GRIPS, CLASSIFIERS, CLICKS, ROLLS, knob, voc, seg, att, ATTS, motLog,
    mode: () => mode, setMode: (m) => { mode = m; setSeg(); }, startDemo, stopAll, frame, synthHand, DEMOS, HOME, P: (dx, dy, dz) => at(HOME[0] + dx, HOME[1] + dy, HOME[2] + (dz || 0)),
    lastHand: () => lastHand, lastHand2: () => lastHand2, lastF: () => lastF, sideOf, orientOf, fit, esc, clamp, d3, d2, sub, dot, cross, norm, knnVec, logMotion, vlog,
    hideStart: () => { $('start').hidden = true; }, applyMirror, renderStatic,
    // a recorded frame <-> a hand
    toFrame: (t, h, h2) => h ? Object.assign({ t: Math.round(t), s: +(h.score || 1).toFixed(3), hd: h.handed === 'Left' ? 'L' : 'R', im: flat(h.image), w: flat(h.world) },
      h2 ? { h2: { hd: h2.handed === 'Left' ? 'L' : 'R', im: flat(h2.image), w: flat(h2.world) } } : {}) : { t: Math.round(t), none: true },
    fromFrame: (fr) => fr && !fr.none ? { hand: { image: pts21(fr.im), world: pts21(fr.w), score: fr.s, handed: fr.hd === 'L' ? 'Left' : 'Right' },
      hand2: fr.h2 ? { image: pts21(fr.h2.im), world: pts21(fr.h2.w), score: 1, handed: fr.h2.hd === 'L' ? 'Left' : 'Right' } : null } : { hand: null, hand2: null },
    // replay frames through every detector with nothing drawn; returns the bus events they raised
    replay(frames, opts) {
      opts = opts || {};
      HEADLESS = true; const was = mode; mode = 'replay';
      if (opts.settings) C.over.push(opts.settings);
      if (opts.cfg) Object.assign(cfg, opts.cfg);
      const out = [], off = bus.on((e) => { if (!e.key.startsWith('sys:')) out.push(e); });
      try { for (const fr of frames) { const o = api.fromFrame(fr); vw = fr.vw || 640; vh = fr.vh || 480; frame(o.hand, fr.t, null, o.hand2); } }
      finally { off(); if (opts.settings) C.over.pop(); HEADLESS = false; mode = was; }
      return out;
    },
    setVideoSize: (w, h) => { vw = w; vh = h; },
  };
  window.__kezjelTester = api;
  window.__kezjelReady = [];                               // modules register here; the hash runs after them
  setTimeout(() => { if (location.hash === '#demo') startDemo(); for (const f of window.__kezjelReady) try { f(); } catch (e) { console.error(e); } }, 0);
}
