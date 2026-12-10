// Kézjel teszter (WP M76): many methods on the same hand at once. Each technique is one entry in a list
// (TRACKERS, CLASSIFIERS, FILTERS, MAPPINGS, CLICKS) with the same shape, so adding one is adding an entry.
// Every frame goes through ALL of them; the tabs pick which one drives the cursor, the border and the clicks,
// and the target practice scores the chosen combination. Built into one file by Mobile/gesture/sync-web.js.
{
  'use strict';
  const K = window.Kezjel, S = window.KezjelSynth;
  const $ = (id) => document.getElementById(id);
  const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  const MODEL = {
    hl: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    gr: 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
  };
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
  let cfg = { facing: 'user', mirror: true, ysrc: 'depth', speed: 1, clutch: 'point', trk: { hlg: true }, pose: 'k3d', flt: 'euro', map: 'relK', clk: 'p3d', knn: {}, results: [],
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
      if (!vision) {
        const mod = await import(`${MP}/vision_bundle.mjs`);
        vision = { mod, files: await mod.FilesetResolver.forVisionTasks(`${MP}/wasm`) };
      }
      const Cls = t.kind === 'hl' ? vision.mod.HandLandmarker : vision.mod.GestureRecognizer;
      const opt = (delegate) => ({ baseOptions: { modelAssetPath: MODEL[t.kind], delegate }, runningMode: 'VIDEO', numHands: 1,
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
    const hit = (c) => { c.n++; c.hotUntil = t + 220; fired.push(c.id); };
    for (const c of CLICKS) {
      if (c.id === 'eng') { if (engClicks) hit(c); c.on = engine.pressed; continue; }
      if (c.id === 'dwell') {
        c.hist.push([t, active.x, active.y]);
        while (c.hist.length && t - c.hist[0][0] > 700) c.hist.shift();
        const span = c.hist.length ? Math.max(...c.hist.map((p) => Math.hypot(p[1] - active.x, p[2] - active.y))) : 999;
        const full = c.hist.length > 3 && t - c.hist[0][0] > 650;
        if (!h) { c.level = 0; c.armed = true; continue; }
        if (span > 60) c.armed = true;
        c.level = c.armed && span < 14 ? clamp((t - c.since) / 700, 0, 1) : 0;
        if (span >= 14) c.since = t;
        if (c.armed && full && span < 14) { hit(c); c.armed = false; }
        continue;
      }
      if (!h) { c.on = false; c.level = 0; c.hist = []; continue; }
      if (c.id === 'p3d') {
        const was = c.on; c.on = was ? f.pinchIndex < 0.45 : f.pinchIndex < 0.30;
        c.level = clamp((1 - f.pinchIndex) / 0.7, 0, 1); if (c.on && !was) hit(c);
      } else if (c.id === 'p2d') {
        const im = h.image, r = d2(im[4], im[8]) / (d2(im[5], im[17]) || 1e-3);
        const was = c.on; c.on = was ? r < 0.65 : r < 0.45;
        c.level = clamp((1.5 - r) / 1.05, 0, 1); if (c.on && !was) hit(c);
      } else if (c.id === 'thumb') {
        const r = d3(h.world[4], h.world[6]) / f.palmM;
        const was = c.on; c.on = was ? r < 0.5 : r < 0.33;
        c.level = clamp((1.2 - r) / 0.87, 0, 1); if (c.on && !was && f.pinchIndex > 0.45) hit(c);
      } else if (c.id === 'tap') {
        const s0 = f.straight[0];
        c.hist.push([t, s0]); while (c.hist.length && t - c.hist[0][0] > 300) c.hist.shift();
        const top = Math.max(...c.hist.map((p) => p[1])), drop = top - s0;
        c.level = clamp(drop / 0.12, 0, 1);
        if (c.armed && drop > 0.12) { hit(c); c.armed = false; }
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
    return { r3d: a3, r2d: a2, rpl: ap };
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
      test: (f) => Math.min(...f.straight) > 0.5 && Math.max(...f.straight) < 0.9 && f.pinchIndex > 0.2 && f.pinchIndex < 0.85 },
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
    return gm.test(f);
  }
  function runKnob(f, label, t) {
    const g = gripNow(f, label);
    if (g) { knob.lost = 0; if (!knob.held) { if (!knob.cand) knob.cand = t; if (t - knob.cand > 150) { knob.held = true; knob.last = null; knob.turn = { t0: t, deg: 0, peak: 0 }; } } }
    else { knob.cand = 0; if (knob.held) { if (!knob.lost) knob.lost = t; if (t - knob.lost > 180) { knob.held = false; finishTurn(t); } } }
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
    if (Math.abs(tr.deg) < 8) return;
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
      m.last = best && best.d < 0.3 ? best : best ? { name: '?', d: best.d, near: best.name } : null;
      res[m.id] = m.last;
    }
    return { pts, dur, res };
  }
  const motLog = [];
  function logMotion(e) { motLog.unshift(Object.assign({ t: performance.now() }, e)); motLog.length = Math.min(motLog.length, 12); renderMotLog(); }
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
      if (seg.en > 0.28) { seg.on = true; seg.start = t; seg.buf = seg.pre.slice(); seg.still = 0; }
      return;
    }
    seg.buf.push(s);
    if (seg.en < 0.12) { if (!seg.still) seg.still = t; } else seg.still = 0;
    const tooLong = t - seg.start > 3000;
    if ((seg.still && t - seg.still > 160) || tooLong) {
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
  const FACE_MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
  const ATT = ['PHONE', 'MONITOR', 'AWAY'];
  const ATT_HU = { PHONE: 'telefon', MONITOR: 'monitor', AWAY: 'máshová', NOFACE: 'nincs arc', CLOSED: 'csukott szem', '—': '—' };
  const ATT_INK = { PHONE: '#d4b48f', MONITOR: '#f2f2ef', AWAY: '#7a7a77', NOFACE: '#5e5e5b', CLOSED: '#bdb4d8', '—': '#5e5e5b' };
  const face = { inst: null, loading: false, state: 'ki', ms: 0, n: 0, res: null, at: 0, fps: 0, lastAt: 0 };
  async function loadFace() {
    if (face.inst || face.loading) return;
    face.loading = true; face.state = 'töltődik…'; renderAttStatus();
    try {
      if (!vision) { const mod = await import(`${MP}/vision_bundle.mjs`); vision = { mod, files: await mod.FilesetResolver.forVisionTasks(`${MP}/wasm`) }; }
      const opt = (delegate) => ({ baseOptions: { modelAssetPath: FACE_MODEL, delegate }, runningMode: 'VIDEO', numFaces: 1,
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
      if (a.raw !== a.state && t - a.since > 250) { a.state = a.raw; a.flips.push(t); }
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

  // ---------------- per frame ----------------
  let attUiAt = 0;
  let mode = 'idle', stream = null, vw = 640, vh = 480, lastT = 0, fps = 0, lastHand = null, lastF = null, uiAt = 0, flashUntil = 0;
  const teach = { label: null, until: 0 };
  function frame(hand, t, motRes) {
    if (lastT) fps += (1000 / Math.max(1, t - lastT) - fps) * 0.1;
    lastT = t;
    const f = hand ? K.measure(hand) : null;
    lastHand = hand; lastF = f;
    // classifiers
    for (const c of CLASSIFIERS) {
      const r = hand ? c.run(hand, f) : { label: 'NONE', conf: 0 };
      if (r.label !== c.last.label) c.hist.push(t);
      while (c.hist.length && t - c.hist[0] > 5000) c.hist.shift();
      c.last = r;
    }
    const act = CLASSIFIERS.find((c) => c.id === cfg.pose) || CLASSIFIERS[0];
    const label = act.last.label;
    // k-NN teaching
    if (teach.label && f) { (cfg.knn[teach.label] = cfg.knn[teach.label] || []).push(knnVec(f).map((v) => +v.toFixed(3))); }
    if (teach.label && t > teach.until) { teach.label = null; save(); renderTeach(); }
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
    if (mode === 'demo' && cfg.att.on) { face.res = demoFace(t); face.at = t; }
    const attOk = runAttention(t);
    runRolls(hand);
    runKnob(attOk ? f : null, label, t);
    runSegmenter(sig, t, knob.held || !attOk);
    // cursors (frozen while the knob is held)
    const clutch = !!f && attOk && !knob.held && (cfg.clutch === 'always' ? true : cfg.clutch === 'fist' ? label !== 'FIST' : label === 'POINT' || label === 'PINCH');
    moveMappings(sig, label, clutch, t, motRes);
    const active = MAPPINGS.find((m) => m.id === cfg.map) || MAPPINGS[0];
    // clicks
    const fired = runClicks(hand, f, t, active, engClick);
    if (fired.includes(cfg.clk) && attOk) { flashUntil = t + 200; gymClick(active, t); }
    // draw
    drawStage(knob.held ? 'KNOB' : label, act, t);
    if (cfg.att.on && !attOk) document.documentElement.style.setProperty('--lamp', '#3a3a38');   // gated: the border goes dark
    drawAttBadge();
    if ($('p-att').classList.contains('on') && t - attUiAt > 150) { attUiAt = t; renderAttLive(); }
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
        let hand = null, motRes = null;
        for (const tr of TRACKERS) {
          if (!cfg.trk[tr.id]) { tr.res = null; continue; }
          const t0 = performance.now();
          try {
            if (tr.kind === 'mot') motRes = tr.res = runMotion(v, vw, vh);
            else if (tr.inst) {
              const r = tr.kind === 'hl' ? tr.inst.detectForVideo(v, t) : tr.inst.recognizeForVideo(v, t);
              tr.res = r.landmarks && r.landmarks.length ? {
                image: r.landmarks[0].map((p) => [p.x, p.y, p.z]), world: r.worldLandmarks[0].map((p) => [p.x, p.y, p.z]),
                score: r.handedness && r.handedness[0] && r.handedness[0][0] ? r.handedness[0][0].score : 1,
                handed: r.handedness && r.handedness[0] && r.handedness[0][0] ? r.handedness[0][0].categoryName : 'Right',
                gesture: r.gestures && r.gestures[0] && r.gestures[0][0] ? { name: r.gestures[0][0].categoryName, score: r.gestures[0][0].score } : null,
              } : null;
              if (tr.res && !hand) hand = Object.assign({}, tr.res);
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
        frame(hand, t, motRes);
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
  const DEMO_MS = DEMO.reduce((a, s) => a + s[0], 0);
  let demoT0 = 0;
  const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) / 1.4; };
  function startDemo() { stopAll(); demoT0 = performance.now(); mode = 'demo'; $('start').hidden = true; setSeg(); applyMirror(); engine.reset(); loopDemo(); }
  function loopDemo() {
    if (mode !== 'demo') return;
    const t = Math.round(performance.now());
    let r = (t - demoT0) % DEMO_MS, ds = DEMO[0];
    for (const s of DEMO) { if (r < s[0]) { ds = s; break; } r -= s[0]; }
    const k = Math.min(1, r / ds[0]);
    let hand = null;
    if (ds[1]) {
      const h = S.hand(Object.assign({ pitch: 30, pos: HOME }, S.POSES[ds[1]], ds[2] ? ds[2](k) : {}));
      const j = [gauss() * 0.0018, gauss() * 0.0018];          // the whole hand jitters, as a tracker's output does
      hand = { image: h.image.map((p) => [p[0] + j[0] + gauss() * 0.0008, p[1] + j[1] + gauss() * 0.0008, p[2]]),
        world: h.world.map((p) => [p[0] + gauss() * 0.0012, p[1] + gauss() * 0.0012, p[2] + gauss() * 0.0012]), score: 0.95 };
    }
    vw = 640; vh = 480;
    frame(hand, t, null);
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
    // every landmark tracker's hand: the first in full, the others as faint hairlines (to compare them)
    let first = true;
    const hands = mode === 'demo' ? (lastHand ? [lastHand] : []) : TRACKERS.filter((tr) => tr.res && tr.res.image).map((tr) => tr.res);
    for (const h of hands) { drawHand(g, h, px, d, ink, first); first = false; }
    // the knuckle centre's trail while a movement is being cut out
    if (lastHand) {
      const im = lastHand.image, cpt = px([(im[5][0] + im[9][0] + im[13][0] + im[17][0]) / 4, (im[5][1] + im[9][1] + im[13][1] + im[17][1]) / 4]);
      if (seg.on) trail.push([t, cpt]);
      while (trail.length && t - trail[0][0] > (seg.on ? 3000 : 700)) trail.shift();
      trail.forEach(([tt, q], i) => { g.globalAlpha = (i + 1) / trail.length * (seg.on ? 0.9 : clamp(1 - (t - tt) / 700, 0, 1)); g.fillStyle = '#f2f2ef'; g.beginPath(); g.arc(q[0], q[1], 1.6 * d, 0, 6.283); g.fill(); });
      g.globalAlpha = 1;
      if (knob.held || $('p-knob').classList.contains('on')) drawKnobRing(g, cpt, d, t);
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
    renderTeach(); renderRes(); renderMotUI(); renderMotLog(); renderAttStatus();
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
    for (const gm of GRIPS) { const el = $(`v-grip-${gm.id}`); if (el) { const on = lastF && (gm.id === cfg.knob.grip ? gripNow(lastF, CLASSIFIERS.find((c) => c.id === cfg.pose).last.label) : gm.test ? gm.test(lastF) : false); el.innerHTML = `<span class="lamp${on ? ' hot' : ''}"></span>`; } }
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
  const sideTx = () => { $('bSide').textContent = cfg.side === 'flip' ? 'oldal: csere' : 'oldal: auto'; };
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
  window.__kezjelTester = { knob, ROLLS, motLog, seg, att, ATTS, cfg: () => cfg };   // for the headless checks
  if (location.hash === '#demo') startDemo();
}
