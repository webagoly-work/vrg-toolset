// Kézjel labor (WP M76): the camera lab for the hand-gesture controller. MediaPipe Hand Landmarker finds the
// hand; Kezjel.Engine (engine.js, the twin of gesture-core) turns it into controller events; this file only
// draws: the border lamp, the pose icon, the hand in light, the hand from above, a simulated PC screen.
// Without a camera, the demo plays synthetic hands (synth.js) through the very same engine.
{
  'use strict';
  const K = window.Kezjel, S = window.KezjelSynth;
  const $ = (id) => document.getElementById(id);
  const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
  const KEY = 'vrg.kezjel.v1';

  const INK = { NONE: '#779AA9', SEEN: '#4FA8FF', READY: '#3FE0D0', POINTER: '#3FE08A', PRESS: '#F2B33D', SCROLL: '#A98BFF', PAUSE: '#36607A', WARN: '#FF5C7A' };
  const SUB = {
    NONE: 'tartsd a kezed nyugodtan', OPEN: 'pihenő: söprés = parancs', POINT: 'a kurzor követi a kezed', PINCH: 'kattintás · tartva húzás',
    PINCH2: 'jobb kattintás', TWO: 'előre-hátra = görgetés', FIST: 'kuplung: a kurzor áll', OTHER: 'nincs teendő',
  };
  // The GENERAL target's wrist-flick actions (airdeck-core Profiles.GENERAL.flicks): camera swipes reuse them.
  const SWIPE_DO = { LEFT: 'Alt+← vissza', RIGHT: 'Alt+→ előre', UP: 'Win+Tab feladatnézet', DOWN: 'Win+D asztal' };

  // ---- icons: simple line pictograms, 24×24, currentColor ----
  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const palm = '<path d="M7 13v-1a5 5 0 0 1 10 0v3a6 6 0 0 1-6 6h-1a5 5 0 0 1-4-2l-2-3"/>';
  const ICON = {
    NO_HAND: P('<path d="M8 11V5a1.5 1.5 0 0 1 3 0v5M11 9V4a1.5 1.5 0 0 1 3 0v6M14 9.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h0a6 6 0 0 1-5-3l-2-4a1.5 1.5 0 0 1 2.5-1.5L8 15"/><path d="M3 3l18 18"/>'),
    HAND: P('<path stroke-dasharray="2 3" d="M8 11V5a1.5 1.5 0 0 1 3 0v5M11 9V4a1.5 1.5 0 0 1 3 0v6M14 9.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h0a6 6 0 0 1-5-3l-2-4a1.5 1.5 0 0 1 2.5-1.5L8 15"/>'),
    OPEN: P('<path d="M8 11V5a1.5 1.5 0 0 1 3 0v5M11 9V3.5a1.5 1.5 0 0 1 3 0V10M14 9V5a1.5 1.5 0 0 1 3 0v5M17 10V8a1.5 1.5 0 0 1 3 0v6a8 8 0 0 1-8 8h-1a6 6 0 0 1-5-3l-2.5-4a1.5 1.5 0 0 1 2.5-1.5L8 15"/>'),
    POINT: P('<path d="M10 13V4a1.5 1.5 0 0 1 3 0v8"/><path d="M13 11.5a1.5 1.5 0 0 1 3 0V13M16 12.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2-3.5a1.5 1.5 0 0 1 2.5-1.5L10 16"/>'),
    PINCH: P('<circle cx="12" cy="7" r="3.2"/><path d="M8.8 7.5 6 18M15.2 7.5 18 18M6 18h12"/>'),
    PINCH2: P('<circle cx="11" cy="7" r="3.2"/><path d="M7.8 7.5 5 18M14.2 7.5 15.5 12M5 18h7"/><path d="M16 15h4l-4 5h4"/>'),
    TWO: P('<path d="M8 13 6 4M13 13l2-9"/>' + '<path d="M6 13h11v3a6 6 0 0 1-6 6h0a5 5 0 0 1-5-5z"/>'),
    FIST: P('<rect x="5" y="7" width="14" height="11" rx="4"/><path d="M9 7v5M12.5 7v5M16 7v5M5 13h4"/>'),
    OTHER: P('<circle cx="12" cy="12" r="8"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h0"/>'),
    DRAG: P('<circle cx="12" cy="12" r="3"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4M10 5l2-2 2 2M10 19l2 2 2-2M5 10l-2 2 2 2M19 10l2 2-2 2"/>'),
    CLICK: P('<path d="M9 9l10 4-4 1.5L13.5 19z"/><path d="M5.5 5.5 4 4M9 4V2M4 9H2"/>'),
    RCLICK: P('<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 3v7M6 10h12"/><path fill="currentColor" d="M12 3.5a5.5 5.5 0 0 1 5.5 5.5V10H12z"/>'),
    SWIPE_L: P('<path d="M20 12H5M10 6l-6 6 6 6M20 7h-4M20 17h-4"/>'),
    SWIPE_R: P('<path d="M4 12h15M14 6l6 6-6 6M4 7h4M4 17h4"/>'),
    SWIPE_U: P('<path d="M12 20V5M6 10l6-6 6 6M7 20v-4M17 20v-4"/>'),
    SWIPE_D: P('<path d="M12 4v15M6 14l6 6 6-6M7 4v4M17 4v4"/>'),
    WHEEL: P('<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v4"/>'),
    SET: P('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'),
    HELP: P('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h0"/>'),
    REC: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" fill="currentColor"/></svg>',
    PLAY: P('<path d="M7 4l13 8-13 8z"/>'),
    STOP: P('<rect x="6" y="6" width="12" height="12" rx="2"/>'),
  };
  void palm;

  // ---- settings ----
  let cfg = { facing: 'user', mirror: true, speed: 1, axes: null, metrics: false };
  try { cfg = Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* private mode: defaults */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* ignore */ } };

  const engine = new K.Engine({ speed: K.ENGINE_TUNING.speed * cfg.speed }, cfg.axes || K.FRONT_DEFAULT.slice());

  // ---- state ----
  let mode = 'idle';            // idle | camera | demo
  let landmarker = null, stream = null;
  let lastHand = null, lastStep = null, lastFlashAt = 0;
  let fps = 0, lastT = 0;
  const rec = { on: false, frames: [], t0: 0 };
  const scr = { x: 960, y: 540, down: false, trail: [], ripples: [], scroll: 0, arrow: null };
  let calib = null;

  // ---- static UI ----
  $('bSet').innerHTML = ICON.SET; $('bHelp').innerHTML = ICON.HELP; $('bRec').innerHTML = ICON.REC; $('bDemo').innerHTML = ICON.PLAY;
  const LEG = [
    ['OPEN', 'Nyitott tenyér', 'pihenő; gyors söprés balra / jobbra / előre / hátra = parancs (a célprogram csuklómozdulatai)'],
    ['POINT', 'Mutatás', 'a kurzor a bütykökkel együtt mozog; jobbra-balra és előre-hátra'],
    ['PINCH', 'Csippentés (hüvelyk + mutató)', 'röviden: kattintás; tartva vagy mozgatva: lenyom és húz'],
    ['PINCH2', 'Csippentés középső ujjal', 'jobb kattintás'],
    ['TWO', 'Két ujj (V)', 'előre tolva felfelé, hátra húzva lefelé görget'],
    ['FIST', 'Ököl', 'kuplung: a kéz szabadon mozog, a kurzor áll (mint felemelni az egeret)'],
  ];
  $('legend').innerHTML = LEG.map(([g, t, d]) => `<tr><td>${ICON[g]}</td><td><b>${t}</b><small>${d}</small></td></tr>`).join('');
  $('sCam').value = cfg.facing; $('sMir').checked = cfg.mirror; $('sSpd').value = cfg.speed; $('sMet').checked = cfg.metrics;
  const showSpd = () => { $('sSpdV').textContent = `${Number(cfg.speed).toFixed(1)}×`; };
  showSpd();
  const showCal = () => { $('calState').textContent = cfg.axes ? 'betanítva erre a telefonállásra' : 'alap: elülső kamera, a telefon a kéz előtt'; };
  showCal();

  // ---- sheets ----
  const openSheet = (id) => { document.querySelectorAll('.sheet').forEach((s) => s.classList.toggle('open', s.id === id)); };
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => openSheet(null)));
  $('bSet').addEventListener('click', () => openSheet('setSheet'));
  $('bHelp').addEventListener('click', () => openSheet('helpSheet'));
  $('sCam').addEventListener('change', () => { cfg.facing = $('sCam').value; cfg.mirror = cfg.facing === 'user'; $('sMir').checked = cfg.mirror; save(); if (mode === 'camera') startCamera(); });
  $('sMir').addEventListener('change', () => { cfg.mirror = $('sMir').checked; save(); applyMirror(); });
  $('sSpd').addEventListener('input', () => { cfg.speed = Number($('sSpd').value); engine.t.speed = K.ENGINE_TUNING.speed * cfg.speed; showSpd(); save(); });
  $('sMet').addEventListener('change', () => { cfg.metrics = $('sMet').checked; save(); $('metrics').hidden = !cfg.metrics; });
  $('metrics').hidden = !cfg.metrics;
  $('bCalX').addEventListener('click', () => { cfg.axes = null; engine.axes = K.FRONT_DEFAULT.slice(); save(); showCal(); });
  $('bCal').addEventListener('click', () => { openSheet(null); startCalib(); });
  function applyMirror() { $('vid').classList.toggle('mirror', cfg.mirror && mode === 'camera'); }

  // ---- camera + MediaPipe ----
  async function loadLandmarker() {
    if (landmarker) return landmarker;
    $('err').textContent = 'A kézfelismerő modell töltődik (≈ 8 MB, először)…';
    const { FilesetResolver, HandLandmarker } = await import(`${MP}/vision_bundle.mjs`);
    const files = await FilesetResolver.forVisionTasks(`${MP}/wasm`);
    const opts = (delegate) => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numHands: 1,
      minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
    // GPU first; a phone whose WebGL refuses falls back to the CPU (slower, still works).
    try { landmarker = await HandLandmarker.createFromOptions(files, opts('GPU')); }
    catch (e) { landmarker = await HandLandmarker.createFromOptions(files, opts('CPU')); }
    return landmarker;
  }

  async function startCamera() {
    $('err').textContent = '';
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Ez a böngésző nem ad kamerát (https vagy localhost kell).');
      stopAll();
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: cfg.facing, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false });
      const v = $('vid'); v.srcObject = stream; await v.play();
      await loadLandmarker();
      $('err').textContent = '';
      mode = 'camera'; applyMirror(); engine.reset();
      $('start').hidden = true; $('capTx').textContent = '';
      loopCamera();
    } catch (e) {
      $('start').hidden = false;
      $('err').textContent = (e && e.name === 'NotAllowedError') ? 'A kamera engedélye kell: a böngésző címsorában engedélyezd.' : `Nem indult: ${e && e.message || e}`;
    }
  }

  function loopCamera() {
    if (mode !== 'camera') return;
    const v = $('vid');
    const next = () => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(loopCamera) : requestAnimationFrame(loopCamera));
    if (v.readyState >= 2) {
      const now = Math.round(performance.now());
      if (now > lastT) {
        let hand = null;
        try {
          const r = landmarker.detectForVideo(v, now);
          if (r.landmarks && r.landmarks.length) {
            hand = { image: r.landmarks[0].map((p) => [p.x, p.y, p.z]), world: r.worldLandmarks[0].map((p) => [p.x, p.y, p.z]),
              score: r.handedness && r.handedness[0] && r.handedness[0][0] ? r.handedness[0][0].score : 1 };
          }
        } catch (e) { /* a dropped frame */ }
        frame(hand, now, v.videoWidth, v.videoHeight);
      }
    }
    next();
  }

  function stopAll() {
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    mode = 'idle'; $('bDemo').innerHTML = ICON.PLAY;
  }

  // ---- demo: synthetic hands through the same engine ----
  // The demo hand: 30 cm from the lens, seen a little from above (the phone usually stands higher than the hand).
  const HOME = [0.03, 0.0, 0.30];
  const at = (x, y, z) => ({ pos: [x, y, z] });
  const circ = (k) => at(HOME[0] + 0.035 * Math.cos(k * Math.PI * 2) - 0.035, HOME[1], HOME[2] + 0.03 * Math.sin(k * Math.PI * 2));
  const DEMO = [
    [1200, 'open', null, 'Nyitott tenyér: pihenő. Előbb a telefon „felfegyverzi” a kezet.'],
    [2600, 'point', circ, 'Mutatás: a kurzor követi a bütyköket (jobbra-balra, előre-hátra).'],
    [500, 'point', () => circ(1), 'Csippentés jön: a kurzor a bütykökhöz kötött, így a kattintás nem csúszik el.'],
    [200, 'pinch', () => circ(1), ''],
    [700, 'point', () => circ(1), 'Rövid csippentés = kattintás.'],
    [400, 'pinch', () => circ(1), 'Tartott csippentés = lenyomás…'],
    [1300, 'pinch', (k) => at(HOME[0] - 0.05 * k, HOME[1], HOME[2] - 0.03 * k), '…és húzás.'],
    [700, 'point', () => at(HOME[0] - 0.05, HOME[1], HOME[2] - 0.03), 'Elengedve felenged.'],
    [250, 'pinch2', () => at(HOME[0] - 0.05, HOME[1], HOME[2] - 0.03), 'Középső ujj a hüvelykujjhoz = jobb kattintás.'],
    [800, 'point', () => at(HOME[0] - 0.05, HOME[1], HOME[2] - 0.03), ''],
    [1800, 'two', (k) => at(HOME[0], HOME[1], HOME[2] - 0.08 * Math.sin(k * Math.PI)), 'Két ujj: előre tolva fel, hátra húzva le görget.'],
    [1500, 'fist', (k) => at(HOME[0] + 0.06 * Math.sin(k * Math.PI), HOME[1], HOME[2]), 'Ököl: kuplung. A kéz megy, a kurzor áll.'],
    [700, 'open', null, 'Nyitott tenyér, gyors söprés…'],
    [140, 'open', (k) => at(HOME[0] - 0.07 * k, HOME[1], HOME[2]), ''],
    [900, 'open', () => at(HOME[0] - 0.07, HOME[1], HOME[2]), '…jobbra = a célprogram „előre” parancsa.'],
    [140, 'open', (k) => at(HOME[0] - 0.07 + 0.07 * k, HOME[1], HOME[2]), ''],
    [900, 'open', null, 'Balra = „vissza”.'],
    [900, null, null, 'A kéz kilép a képből: minden felenged, a keret kialszik.'],
  ];
  const DEMO_MS = DEMO.reduce((a, s) => a + s[0], 0);
  let demoT0 = 0;
  function startDemo() {
    stopAll(); mode = 'demo'; engine.reset(); demoT0 = performance.now();
    $('start').hidden = true; $('bDemo').innerHTML = ICON.STOP; applyMirror();
    loopDemo();
  }
  function loopDemo() {
    if (mode !== 'demo') return;
    const now = Math.round(performance.now());
    let t = (now - demoT0) % DEMO_MS, seg = DEMO[0];
    for (const s of DEMO) { if (t < s[0]) { seg = s; break; } t -= s[0]; }
    const k = Math.min(1, t / seg[0]);
    if (seg[3]) $('capTx').textContent = seg[3];
    let hand = null;
    if (seg[1]) {
      const h = S.hand(Object.assign({ pitch: 30, pos: HOME }, S.POSES[seg[1]], seg[2] ? seg[2](k) : {}));
      hand = { image: h.image, world: h.world, score: 0.95 };
    }
    frame(hand, now, 640, 480);
    requestAnimationFrame(loopDemo);
  }
  $('bDemo').addEventListener('click', () => { if (mode === 'demo') { stopAll(); $('start').hidden = false; $('capTx').textContent = ''; } else startDemo(); });
  $('bDemo2').addEventListener('click', startDemo);
  $('bCam').addEventListener('click', startCamera);

  // ---- one frame: engine, record, draw ----
  let vw = 640, vh = 480;
  function frame(hand, now, w, h) {
    vw = w || vw; vh = h || vh;
    if (lastT) fps += ((1000 / Math.max(1, now - lastT)) - fps) * 0.1;
    lastT = now;
    if (rec.on) rec.frames.push(hand ? { t: now, s: +hand.score.toFixed(3), im: hand.image.flat().map((v) => +v.toFixed(4)), w: hand.world.flat().map((v) => +v.toFixed(4)) } : { t: now, none: true });
    const st = engine.step(hand, now);
    lastHand = hand; lastStep = st;
    if (calib) calibFeed(st, now);
    for (const e of st.events) onEvent(e);
    drawStatus(st, now);
    drawOverlay();
    drawScreen(now);
    drawTop();
    if (cfg.metrics) drawMetrics(st);
  }

  function onEvent(e) {
    const W = 1920, H = 1080;
    if (e.type === 'move') {
      scr.x = Math.max(0, Math.min(W, scr.x + e.dx)); scr.y = Math.max(0, Math.min(H, scr.y + e.dy));
      if (scr.down) scr.trail.push([scr.x, scr.y]);
      return;
    }
    let icon = null, text = '';
    if (e.type === 'click') { icon = e.right ? 'RCLICK' : 'CLICK'; text = e.right ? 'jobb kattintás' : 'kattintás'; scr.ripples.push({ x: scr.x, y: scr.y, t: performance.now(), right: e.right }); }
    else if (e.type === 'button') { icon = 'DRAG'; text = e.down ? 'lenyom' : 'felenged'; scr.down = e.down; if (e.down) scr.trail = [[scr.x, scr.y]]; }
    else if (e.type === 'wheel') {
      scr.scroll += e.notches * 40;
      // A run of notches in one direction stays one chip that counts up.
      const first = $('tick').firstElementChild;
      if (first && first.dataset.wheel && Math.sign(+first.dataset.wheel) === Math.sign(e.notches)) {
        first.dataset.wheel = +first.dataset.wheel + e.notches;
        first.lastChild.textContent = `görgetés ${e.notches > 0 ? '↑' : '↓'}${Math.abs(+first.dataset.wheel)}`;
        return;
      }
      icon = 'WHEEL'; text = `görgetés ${e.notches > 0 ? '↑' : '↓'}${Math.abs(e.notches)}`;
    }
    else if (e.type === 'swipe') { icon = 'SWIPE_' + e.dir[0]; text = SWIPE_DO[e.dir]; scr.arrow = { dir: e.dir, t: performance.now() }; }
    else if (e.type === 'lost') { icon = 'NO_HAND'; text = 'a kéz eltűnt'; scr.down = false; }
    else if (e.type === 'armed') { icon = 'HAND'; text = 'élesítve'; }
    if (!icon) return;
    const tick = $('tick'), el = document.createElement('div');
    el.className = 'ev'; el.innerHTML = ICON[icon];
    if (e.type === 'wheel') el.dataset.wheel = e.notches;
    const s = document.createElement('span'); s.textContent = text; el.appendChild(s);
    tick.prepend(el);
    while (tick.children.length > 8) tick.lastChild.remove();
  }

  let shownGlyph = '', shownInk = '';
  function drawStatus(st, now) {
    const f = st.feedback;
    const ink = INK[f.ink] || INK.NONE;
    if (ink !== shownInk) { $('frame').style.borderColor = ink; $('frame').style.setProperty('--lamp', ink); document.documentElement.style.setProperty('--lamp', ink); shownInk = ink; }
    const g = f.glyph + (f.armed < 1 ? Math.round(f.armed * 8) : '');
    if (g !== shownGlyph) {
      const ring = f.armed < 1 && f.glyph === 'HAND'
        ? `<svg class="ring" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="${(f.armed * 138).toFixed(1)} 200" transform="rotate(-90 24 24)"/></svg>` : '';
      $('poseIc').innerHTML = (ICON[f.glyph] || ICON.OTHER) + ring;
      shownGlyph = g;
    }
    const label = f.glyph === 'NO_HAND' ? 'Nincs kéz' : f.glyph === 'DRAG' ? 'Húzás' : f.pose === 'NONE' ? 'Kéz a képen' : K.POSE_HU[f.pose];
    $('poseTx').textContent = label.charAt(0).toUpperCase() + label.slice(1);
    $('poseSub').textContent = f.glyph === 'NO_HAND' ? 'emeld a kezed a kamera elé' : f.glyph === 'DRAG' ? 'engedd el a csippentést' : SUB[f.pose] || '';
    const hint = K.HINT_HU[f.hint] || '';
    $('hint').hidden = !hint; $('hint').textContent = hint ? `⚠ ${hint}` : '';
    if (f.flash) {
      const b = $('burst'); b.innerHTML = ICON[f.flash] || ''; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
      $('frame').classList.add('flash'); lastFlashAt = now;
    } else if (now - lastFlashAt > 220) $('frame').classList.remove('flash');
  }

  // ---- the hand in light over the camera view ----
  function fit(c) {
    const r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return [w, h, d];
  }
  function drawOverlay() {
    const c = $('ov'), [W, H, d] = fit(c), g = c.getContext('2d');
    g.clearRect(0, 0, W, H);
    const hand = lastHand;
    if (mode === 'demo') {   // a faint "lens" so the demo reads as a camera view
      g.strokeStyle = 'rgba(63,224,208,.10)'; g.lineWidth = 1 * d;
      for (let r = 60; r < Math.max(W, H); r += 60 * d) { g.beginPath(); g.arc(W / 2, H / 2, r, 0, Math.PI * 2); g.stroke(); }
    }
    if (!hand) return;
    const s = Math.max(W / vw, H / vh), ox = (W - vw * s) / 2, oy = (H - vh * s) / 2;
    const mir = cfg.mirror && (mode === 'camera' || mode === 'demo');
    const px = (p) => { const x = ox + p[0] * vw * s; return [mir ? W - x : x, oy + p[1] * vh * s]; };
    const ink = INK[lastStep.feedback.ink];
    const f = lastStep.features;
    const pts = hand.image.map(px);
    const near = (i) => Math.max(0.4, Math.min(2.2, 1 - hand.image[i][2] * 6));  // MediaPipe z: smaller = nearer
    // bones, back to front
    const bones = K.L.BONES.slice().sort((a, b) => (hand.image[b[0]][2] + hand.image[b[1]][2]) - (hand.image[a[0]][2] + hand.image[a[1]][2]));
    g.lineCap = 'round';
    for (const [a, b] of bones) {
      const k = (near(a) + near(b)) / 2;
      g.strokeStyle = 'rgba(2,32,30,.55)'; g.lineWidth = (7 * k + 4) * d;
      g.beginPath(); g.moveTo(pts[a][0], pts[a][1]); g.lineTo(pts[b][0], pts[b][1]); g.stroke();
      g.strokeStyle = ink; g.globalAlpha = Math.min(1, 0.45 + 0.35 * k); g.lineWidth = 5 * k * d;
      g.beginPath(); g.moveTo(pts[a][0], pts[a][1]); g.lineTo(pts[b][0], pts[b][1]); g.stroke();
      g.globalAlpha = 1;
    }
    // joints; the fingertips filled when the finger counts as out
    const out = engine.poses.out;
    pts.forEach((p, i) => {
      const r = (i % 4 === 0 && i > 0 ? 7 : 4.5) * near(i) * d;
      g.beginPath(); g.arc(p[0], p[1], r, 0, Math.PI * 2);
      const tipOf = [8, 12, 16, 20].indexOf(i);
      g.fillStyle = tipOf >= 0 && !out[tipOf] ? 'rgba(4,16,25,.9)' : i === 4 ? '#fff' : ink;
      g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5 * d; g.stroke();
    });
    // the pinch gauge: thumb ↔ index, filling as it nears the click distance
    if (f) {
      const t = K.POSE_TUNING, q = Math.max(0, Math.min(1, (1.0 - f.pinchIndex) / (1.0 - t.pinchEnter)));
      if (q > 0.25) {
        const a = pts[4], b = pts[8], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        g.setLineDash([4 * d, 5 * d]); g.strokeStyle = q >= 1 ? '#F2B33D' : 'rgba(255,255,255,.7)'; g.lineWidth = 2 * d;
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.arc(m[0], m[1], 14 * d, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * q);
        g.strokeStyle = '#F2B33D'; g.lineWidth = 4 * d; g.stroke();
      }
      // the pointer anchor: the knuckles' centre, what the cursor follows
      const an = px([f.anchorX, f.anchorY]);
      g.beginPath(); g.arc(an[0], an[1], 10 * d, 0, Math.PI * 2); g.strokeStyle = ink; g.lineWidth = 2 * d; g.stroke();
      g.beginPath(); g.moveTo(an[0] - 16 * d, an[1]); g.lineTo(an[0] + 16 * d, an[1]); g.moveTo(an[0], an[1] - 16 * d); g.lineTo(an[0], an[1] + 16 * d); g.stroke();
    }
  }

  // ---- the hand from above (world landmarks): what the camera sees head-on, seen from the ceiling ----
  function drawTop() {
    const c = $('topv'), [W, H, d] = fit(c), g = c.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#4FA8FF'; g.font = `${11 * d}px Inter,sans-serif`; g.textAlign = 'center';
    g.fillText('▲ kamera', W / 2, H - 8 * d);
    if (!lastHand) return;
    const w = lastHand.world, sc = Math.min(W, H) / 0.24;
    // top view: x across, z towards the camera = down the card, so the camera sits at the bottom edge
    const tilt = 0.45;
    const pj = (p) => [W / 2 + (cfg.mirror ? -p[0] : p[0]) * sc, H * 0.45 - p[2] * sc + p[1] * sc * tilt];
    const ink = INK[lastStep.feedback.ink];
    g.lineCap = 'round';
    for (const [a, b] of K.L.BONES) {
      const A = pj(w[a]), B = pj(w[b]);
      g.strokeStyle = ink; g.lineWidth = 3 * d; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke();
    }
    for (const p of w) { const A = pj(p); g.beginPath(); g.arc(A[0], A[1], 2.5 * d, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); }
  }

  // ---- the simulated PC screen ----
  function drawScreen(now) {
    const c = $('scr'), [W, H, d] = fit(c), g = c.getContext('2d');
    const sx = W / 1920, sy = H / 1080;
    g.fillStyle = '#0A2A3A'; g.fillRect(0, 0, W, H);
    // a page that scrolls
    g.save(); g.beginPath(); g.rect(W * 0.08, H * 0.16, W * 0.62, H * 0.76); g.clip();
    for (let i = -2; i < 14; i++) {
      const y = H * 0.18 + ((i * 110 * sy + scr.scroll * sy) % (H * 1.1) + H * 1.1) % (H * 1.1) - H * 0.1;
      g.fillStyle = i % 3 === 0 ? '#1D4C63' : '#143A4D';
      g.fillRect(W * 0.1, y, W * (i % 3 === 0 ? 0.4 : 0.56), 22 * sy);
    }
    g.restore();
    // windows and buttons to aim at
    g.strokeStyle = '#1D4C63'; g.lineWidth = 1 * d; g.strokeRect(W * 0.08, H * 0.16, W * 0.62, H * 0.76);
    for (let i = 0; i < 4; i++) { g.fillStyle = '#103143'; g.fillRect(W * 0.76, H * (0.2 + i * 0.18), W * 0.18, H * 0.12); }
    if (scr.trail.length > 1) {
      g.strokeStyle = '#F2B33D'; g.lineWidth = 2 * d; g.beginPath();
      scr.trail.forEach(([x, y], i) => (i ? g.lineTo(x * sx, y * sy) : g.moveTo(x * sx, y * sy))); g.stroke();
    }
    scr.ripples = scr.ripples.filter((r) => now - r.t < 600);
    for (const r of scr.ripples) {
      const k = (now - r.t) / 600;
      g.beginPath(); g.arc(r.x * sx, r.y * sy, (6 + 30 * k) * d, 0, Math.PI * 2);
      g.strokeStyle = r.right ? `rgba(169,139,255,${1 - k})` : `rgba(255,255,255,${1 - k})`; g.lineWidth = 2 * d; g.stroke();
    }
    if (scr.arrow && now - scr.arrow.t < 900) {
      const k = (now - scr.arrow.t) / 900;
      g.globalAlpha = 1 - k; g.fillStyle = '#3FE0D0'; g.font = `600 ${16 * d}px "Space Grotesk",Inter,sans-serif`; g.textAlign = 'center';
      const ar = { LEFT: '◀', RIGHT: '▶', UP: '▲', DOWN: '▼' }[scr.arrow.dir];
      g.fillText(`${ar}  ${SWIPE_DO[scr.arrow.dir]}`, W / 2, H * 0.55); g.globalAlpha = 1;
    }
    // the cursor
    const x = scr.x * sx, y = scr.y * sy, k = 1.1 * d;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 18 * k); g.lineTo(x + 5 * k, y + 13.5 * k); g.lineTo(x + 12 * k, y + 13 * k); g.closePath();
    g.fillStyle = scr.down ? '#F2B33D' : '#fff'; g.fill(); g.strokeStyle = '#041019'; g.lineWidth = 1.2 * d; g.stroke();
  }

  // ---- metrics (for tuning on a real phone) ----
  function drawMetrics(st) {
    const f = st.features, el = $('metrics');
    if (!f) { el.textContent = `${fps.toFixed(0)} fps · nincs kéz`; return; }
    const t = K.POSE_TUNING, names = ['mutató', 'középső', 'gyűrűs', 'kisujj'];
    const bar = (n, v, lo, hi, mark) => `<div class="bar"><span>${n}</span><i><em style="width:${Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * 100}%"></em><s style="left:${(mark - lo) / (hi - lo) * 100}%"></s></i><span>${v.toFixed(2)}</span></div>`;
    el.innerHTML = names.map((n, i) => bar(n, f.straight[i], 0.3, 1, t.outEnter)).join('') +
      bar('csipp.', f.pinchIndex, 0, 1.5, t.pinchEnter) + bar('csipp.2', f.pinchMiddle, 0, 1.5, t.pinchEnter) +
      `<div>${fps.toFixed(0)} fps · méret ${f.span.toFixed(3)} · felé ${f.toward.toFixed(2)} · biztos ${f.score.toFixed(2)}</div>`;
  }

  // ---- calibration: two strokes, right then forward ----
  function startCalib() {
    if (mode !== 'camera' && mode !== 'demo') { $('err').textContent = 'Előbb indítsd a kamerát.'; return; }
    calib = { step: 0, t0: performance.now(), r: null, f: null, first: null, last: null };
    $('calib').hidden = false;
  }
  function calibFeed(st, now) {
    const c = calib, el = now - c.t0, f = st.features;
    const PH = [['Mutass', 'Tartsd a kezed mutató helyzetben, nyugodtan.'], ['→', 'Most húzd a kezed kb. 10 cm-t JOBBRA.'],
      ['Mutass', 'Vissza középre, és tartsd.'], ['↑', 'Most told a kezed kb. 10 cm-t ELŐRE, a telefon felé.']];
    const phase = Math.floor(el / 1600);
    if (phase >= 4) {
      const m = c.r && c.f ? K.calibrate(c.r, c.f) : null;
      if (m) { cfg.axes = m; engine.axes = m; save(); $('calTx').textContent = 'Kész: az irányok erre a telefonállásra szólnak.'; }
      else $('calTx').textContent = 'Nem sikerült (túl kicsi vagy egyforma mozdulat). Próbáld újra a beállításokban.';
      $('calBig').textContent = m ? '✓' : '✕';
      calib = null; showCal();
      setTimeout(() => { $('calib').hidden = true; }, 1600);
      return;
    }
    $('calBig').textContent = PH[phase][0]; $('calTx').textContent = PH[phase][1];
    if ((phase === 1 || phase === 3) && f) {
      const p = [f.anchorX, f.anchorY, f.logScale];
      if (c.stroke !== phase) { c.stroke = phase; c.first = p; }
      c.last = p;
      const dlt = [c.last[0] - c.first[0], c.last[1] - c.first[1], c.last[2] - c.first[2]];
      if (phase === 1) c.r = dlt; else c.f = dlt;
    }
  }

  // ---- recording → vrg-hand-recording v1 ----
  $('bRec').addEventListener('click', () => {
    if (!rec.on) { rec.on = true; rec.frames = []; rec.t0 = Date.now(); $('bRec').classList.add('on'); return; }
    rec.on = false; $('bRec').classList.remove('on');
    const doc = { format: 'vrg-hand-recording', version: 1, meta: { at: new Date(rec.t0).toISOString(), mode, facing: cfg.facing, note: '' },
      axes: cfg.axes, frames: rec.frames };
    const blob = new Blob([JSON.stringify(doc)], { type: 'application/json' });
    const a = document.createElement('a'); const d = new Date(rec.t0);
    const p2 = (n) => String(n).padStart(2, '0');
    a.download = `kezjel-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.json`;
    a.href = URL.createObjectURL(blob); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    onEvent({ type: 'armed' });
    $('tick').firstChild.lastChild.textContent = `felvétel mentve: ${rec.frames.length} képkocka`;
  });

  window.addEventListener('resize', () => { if (lastStep) { drawOverlay(); drawTop(); drawScreen(performance.now()); } });
  // first paint: an empty screen and the lamp at rest
  drawScreen(performance.now()); drawTop();
  if (location.hash === '#demo') startDemo();
}
