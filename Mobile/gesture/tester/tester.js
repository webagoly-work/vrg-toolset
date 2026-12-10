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
  const INK = { NONE: '#779AA9', OPEN: '#3FE0D0', OTHER: '#3FE0D0', POINT: '#3FE08A', PINCH: '#F2B33D', PINCH2: '#F2B33D', TWO: '#A98BFF', FIST: '#36607A' };
  const POSES = ['OPEN', 'POINT', 'PINCH', 'PINCH2', 'TWO', 'FIST'];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  // ---------------- settings ----------------
  let cfg = { facing: 'user', mirror: true, ysrc: 'depth', speed: 1, clutch: 'point', trk: { hlg: true }, pose: 'k3d', flt: 'euro', map: 'relK', clk: 'p3d', knn: {}, results: [] };
  try { cfg = Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* defaults */ }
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
    { id: 'raw', name: 'Nyers', desc: 'semmi simítás', color: '#86A9B8', make: () => new Raw() },
    { id: 'ema', name: 'Mozgóátlag (EMA 0,35)', desc: 'egyszerű, de mindig késik', color: '#4FA8FF', make: () => new Ema(0.35) },
    { id: 'euro', name: 'One Euro', desc: 'lassan simít, gyorsan követ (a motoré)', color: '#3FE0D0', make: (ch) => (ch === 's' ? new Euro(0.8, 4) : new Euro(1.2, 8)) },
    { id: 'kal', name: 'Kálmán (állandó sebesség)', desc: 'előrejelez: kevés késés, néha túllő', color: '#F2B33D', make: (ch) => new Kalman(ch === 's' ? 4 : 2, 4e-6) },
    { id: 'med', name: 'Medián (5 kocka)', desc: 'kiugrásokat vág, lépcsőzetes', color: '#FF5C7A', make: () => new Median(5) },
  ];
  const CH = ['ax', 'ay', 's', 'tx', 'ty'];
  for (const f of FILTERS) { f.ch = {}; for (const c of CH) f.ch[c] = f.make(c); f.out = null; f.trace = []; f.noise = 0; f.lag = 0; }
  const rawTrace = [];

  // ---------------- cursor mappings ----------------
  const MAPPINGS = [
    { id: 'relK', name: 'Relatív · bütykök', desc: 'mint az egér: a bütykök elmozdulása; csippentéstől nem ugrik', color: '#3FE08A' },
    { id: 'relT', name: 'Relatív · ujjhegy', desc: 'a mutatóujj hegye; pontosabbnak tűnik, de csippentéskor elugrik', color: '#4FA8FF' },
    { id: 'abs', name: 'Abszolút doboz', desc: 'a kéz helye egy dobozban = a kurzor helye (mint egy érintőképernyő)', color: '#F2B33D' },
    { id: 'joy', name: 'Joystick', desc: 'a középtől mért kitérés = a kurzor sebessége', color: '#A98BFF' },
    { id: 'mot', name: 'Mozgáskövetés', desc: 'a mozgó képrész közepe, kézpontok nélkül (a mozgáskövető kell hozzá)', color: '#FF5C7A' },
    { id: 'eng', name: 'Kézjel motor', desc: 'a teljes motor (bütykök, One Euro, gyorsítás), referencia', color: '#DCEFF4' },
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

  // ---------------- per frame ----------------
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
    // cursors
    const clutch = !!f && (cfg.clutch === 'always' ? true : cfg.clutch === 'fist' ? label !== 'FIST' : label === 'POINT' || label === 'PINCH');
    moveMappings(sig, label, clutch, t, motRes);
    const active = MAPPINGS.find((m) => m.id === cfg.map) || MAPPINGS[0];
    // clicks
    const fired = runClicks(hand, f, t, active, engClick);
    if (fired.includes(cfg.clk)) { flashUntil = t + 200; gymClick(active, t); }
    // draw
    drawStage(label, act, t);
    if (t - uiAt > 120) { uiAt = t; renderLive(); }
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
    await Promise.all(TRACKERS.filter((t) => cfg.trk[t.id]).map(loadTracker));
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
                gesture: r.gestures && r.gestures[0] && r.gestures[0][0] ? { name: r.gestures[0][0].categoryName, score: r.gestures[0][0].score } : null,
              } : null;
              if (tr.res && !hand) hand = Object.assign({}, tr.res);
              if (tr.res && tr.kind === 'gr' && hand) hand.gesture = tr.res.gesture;
            }
          } catch (e) { tr.res = null; }
          tr.ms += (performance.now() - t0 - tr.ms) * 0.1;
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
    [800, null, null],
  ];
  const DEMO_MS = DEMO.reduce((a, s) => a + s[0], 0);
  let demoT0 = 0;
  const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) / 1.4; };
  function startDemo() { stopAll(); demoT0 = performance.now(); mode = 'demo'; $('start').hidden = true; setSeg(); applyMirror(); engine.reset(); loopDemo(); }
  function loopDemo() {
    if (mode !== 'demo') return;
    const t = Math.round(performance.now());
    let r = (t - demoT0) % DEMO_MS, seg = DEMO[0];
    for (const s of DEMO) { if (r < s[0]) { seg = s; break; } r -= s[0]; }
    const k = Math.min(1, r / seg[0]);
    let hand = null;
    if (seg[1]) {
      const h = S.hand(Object.assign({ pitch: 30, pos: HOME }, S.POSES[seg[1]], seg[2] ? seg[2](k) : {}));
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
      $('pillTx').textContent = label === 'NONE' ? 'Nincs kéz' : (K.POSE_HU[label] || label);
      $('pillSub').textContent = act.name;
    }
    const c = $('ov'), [Wc, Hc, d] = fit(c), g = c.getContext('2d');
    g.clearRect(0, 0, Wc, Hc);
    if (mode === 'demo') { g.strokeStyle = 'rgba(63,224,208,.09)'; for (let r = 60; r < Wc; r += 60 * d) { g.beginPath(); g.arc(Wc / 2, Hc / 2, r, 0, 6.283); g.stroke(); } }
    const s = Math.max(Wc / vw, Hc / vh), ox = (Wc - vw * s) / 2, oy = (Hc - vh * s) / 2;
    const mir = cfg.mirror && mode !== 'video';
    const px = (p) => { const x = ox + p[0] * vw * s; return [mir ? Wc - x : x, oy + p[1] * vh * s]; };
    // the motion tracker's blob
    const mt = TRACKERS.find((x) => x.id === 'mot');
    if (cfg.trk.mot && mt.res) { const p = px([mt.res.x, mt.res.y]); g.strokeStyle = '#FF5C7A'; g.lineWidth = 2 * d; g.beginPath(); g.arc(p[0], p[1], (14 + 200 * mt.res.amt) * d, 0, 6.283); g.stroke(); }
    // every landmark tracker's hand, the first one bold
    let first = true;
    for (const tr of TRACKERS) {
      if (!tr.res || !tr.res.image) continue;
      const pts = tr.res.image.map(px);
      g.globalAlpha = first ? 1 : 0.45; g.lineCap = 'round';
      for (const [a, b] of K.L.BONES) {
        const k = clamp(1 - (tr.res.image[a][2] + tr.res.image[b][2]) * 3, 0.5, 2);
        g.strokeStyle = first ? ink : '#fff'; g.lineWidth = (first ? 4.5 : 2) * k * d;
        g.beginPath(); g.moveTo(...pts[a]); g.lineTo(...pts[b]); g.stroke();
      }
      if (first) pts.forEach((p, i) => { g.beginPath(); g.arc(p[0], p[1], (i % 4 === 0 && i ? 6 : 4) * d, 0, 6.283); g.fillStyle = i === 4 ? '#fff' : ink; g.fill(); });
      g.globalAlpha = 1; first = false;
    }
    if (mode === 'demo' && lastHand) {   // the demo has no tracker list: draw its hand
      const pts = lastHand.image.map(px);
      g.lineCap = 'round'; g.strokeStyle = ink; g.lineWidth = 4.5 * d;
      for (const [a, b] of K.L.BONES) { g.beginPath(); g.moveTo(...pts[a]); g.lineTo(...pts[b]); g.stroke(); }
      pts.forEach((p, i) => { g.beginPath(); g.arc(p[0], p[1], (i % 4 === 0 && i ? 6 : 4) * d, 0, 6.283); g.fillStyle = i === 4 ? '#fff' : ink; g.fill(); });
    }
    // click lamps along the bottom: one per method
    let x0 = Wc - 12 * d;
    for (const c2 of CLICKS.slice().reverse()) {
      g.beginPath(); g.arc(x0, Hc - 22 * d, 6 * d, 0, 6.283);
      g.fillStyle = t < c2.hotUntil ? '#fff' : c2.on ? '#F2B33D' : '#16323D'; g.fill();
      if (c2.id === cfg.clk) { g.strokeStyle = '#3FE0D0'; g.lineWidth = 2 * d; g.stroke(); }
      x0 -= 18 * d;
    }
    $('fpsBox').textContent = `${fps.toFixed(0)} fps` + TRACKERS.filter((x) => cfg.trk[x.id] && x.kind !== 'mot' && mode !== 'demo').map((x) => ` · ${x.id} ${x.ms.toFixed(0)} ms`).join('');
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
    g.fillStyle = '#0A2A3A'; g.fillRect(0, 0, Wc, Hc);
    g.strokeStyle = '#143A4D'; g.lineWidth = 1;
    for (let x = 0; x <= W; x += 240) { g.beginPath(); g.moveTo(x * sx, 0); g.lineTo(x * sx, Hc); g.stroke(); }
    for (let y = 0; y <= H; y += 270) { g.beginPath(); g.moveTo(0, y * sy); g.lineTo(Wc, y * sy); g.stroke(); }
    if (withTarget && gym.target) {
      const tg = gym.target; g.beginPath(); g.arc(tg.x * sx, tg.y * sy, tg.r * sx, 0, 6.283); g.fillStyle = 'rgba(255,92,122,.25)'; g.fill();
      g.strokeStyle = '#FF5C7A'; g.lineWidth = 2 * d; g.stroke();
      g.beginPath(); g.arc(tg.x * sx, tg.y * sy, tg.r * sx * 0.3, 0, 6.283); g.fillStyle = '#FF5C7A'; g.fill();
    }
    for (const m of MAPPINGS) {
      const on = m.id === cfg.map;
      if (withTarget && !on) continue;
      const x = m.x * sx, y = m.y * sy, k = (on ? 1.25 : 0.75) * d;
      g.globalAlpha = on ? 1 : 0.75;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 18 * k); g.lineTo(x + 5 * k, y + 13.5 * k); g.lineTo(x + 12 * k, y + 13 * k); g.closePath();
      g.fillStyle = m.color; g.fill(); g.strokeStyle = '#041019'; g.lineWidth = 1.2 * d; g.stroke();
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
    line(rawTrace, 'rgba(220,239,244,.35)', 1);
    for (const f of FILTERS) if (f.id !== 'raw') line(f.trace, f.color, f.id === cfg.flt ? 2.5 : 1.2);
  }

  // ---------------- the channel strips ----------------
  function strip(list, sel, val, key) {
    return list.map((m, i) => `<div class="strip${m.id === sel ? ' on' : ''}" data-k="${key}" data-id="${m.id}" role="button" tabindex="0">
      <span class="sw" style="background:${m.color || ['#3FE0D0', '#4FA8FF', '#F2B33D', '#A98BFF', '#FF5C7A', '#3FE08A'][i % 6]}"></span>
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
    renderTeach(); renderRes();
  }
  function renderLive() {
    const act = CLASSIFIERS.find((c) => c.id === cfg.pose);
    for (const c of CLASSIFIERS) {
      const el = $(`v-pose-${c.id}`); if (!el) continue;
      const lab = c.last.label, agree = lab === act.last.label;
      el.innerHTML = `<big>${esc(K.POSE_HU[lab] || lab)}</big><small>${(c.hist.length / 5).toFixed(1)}/s villog · ${c.id === act.id ? 'kiválasztott' : agree ? 'egyetért' : 'eltér'}</small>`;
    }
    for (const f of FILTERS) { const el = $(`v-flt-${f.id}`); if (el) el.innerHTML = `<big>${f.noise.toFixed(2)}</big><small>zaj · késés ${f.lag.toFixed(1)}</small>`; }
    for (const m of MAPPINGS) { const el = $(`v-map-${m.id}`); if (el) el.innerHTML = `<small>${Math.round(m.x)}, ${Math.round(m.y)}</small>`; }
    const now = performance.now();
    for (const c of CLICKS) {
      const el = $(`v-clk-${c.id}`);
      if (el) el.innerHTML = `<span class="lamp${now < c.hotUntil ? ' hot' : c.on ? ' held' : ''}"></span><big style="display:inline">${c.n}</big><div class="meter"><i style="width:${(c.level * 100).toFixed(0)}%"></i></div>`;
    }
  }
  function renderTeach() {
    $('teach').innerHTML = POSES.map((p) => `<button data-teach="${p}" class="${teach.label === p ? 'rec' : ''}">${esc(K.POSE_HU[p])}<br><small>${(cfg.knn[p] || []).length} minta</small></button>`).join('');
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
    if (s) { cfg[s.dataset.k] = s.dataset.id; save(); renderStatic(); return; }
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
  if (location.hash === '#demo') startDemo();
}
