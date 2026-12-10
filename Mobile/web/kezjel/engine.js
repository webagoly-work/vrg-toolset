// GENERATED copy of Mobile/gesture/engine.js by Mobile/gesture/sync-web.js; edit the original.
// Kézjel (WP M76): the JS twin of Mobile/android/gesture-core (hu.vrg.kezjel.core). Same measures,
// same poses, same state machine, same constants. The lab page (vrg-kezjel-lab.html) runs it in the
// browser; Mobile/gesture/test.js replays fixtures/hands-v1.json through it, and the Kotlin test replays
// the same file, so the two cannot drift apart unnoticed. Change one, change the other.
(function (root) {
  'use strict';

  const L = {
    WRIST: 0, THUMB_CMC: 1, THUMB_MCP: 2, THUMB_IP: 3, THUMB_TIP: 4,
    INDEX_MCP: 5, INDEX_TIP: 8, MIDDLE_MCP: 9, MIDDLE_TIP: 12, RING_MCP: 13, PINKY_MCP: 17,
    FINGERS: [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]],
    BONES: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
      [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]],
  };

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const dist = (a, b) => len(sub(a, b));

  function straightness(p, ids) {
    let bones = 0;
    for (let i = 0; i < ids.length - 1; i++) bones += dist(p[ids[i]], p[ids[i + 1]]);
    return bones < 1e-6 ? 0 : dist(p[ids[0]], p[ids[ids.length - 1]]) / bones;
  }

  /** hand = { image: [[x,y,z]×21], world: [[x,y,z]×21], score } */
  function measure(h) {
    const w = h.world, im = h.image;
    const palm = Math.max(dist(w[0], w[9]), 1e-4);
    const straight = L.FINGERS.map((ids) => straightness(w, ids));
    const thumb = straightness(w, [1, 2, 3, 4]);
    const A = [0, 5, 9, 13, 17];
    let ax = 0, ay = 0;
    for (const i of A) { ax += im[i][0]; ay += im[i][1]; }
    ax /= A.length; ay /= A.length;
    const span = Math.max(Math.hypot(im[5][0] - im[17][0], im[5][1] - im[17][1]), 1e-4);
    const d = sub(w[12], w[9]); const dl = len(d) || 1;
    let margin = 0.5;
    for (const p of im) margin = Math.min(margin, p[0], 1 - p[0], p[1], 1 - p[1]);
    return {
      straight, thumbStraight: thumb,
      pinchIndex: dist(w[4], w[8]) / palm, pinchMiddle: dist(w[4], w[12]) / palm, palmM: palm,
      anchorX: ax, anchorY: ay, logScale: Math.log(span), span, toward: -d[2] / dl, margin, score: h.score,
    };
  }

  const POSE_HU = {
    NONE: 'nincs kéz', OPEN: 'nyitott tenyér', POINT: 'mutatás', PINCH: 'csippentés',
    PINCH2: 'csippentés középsővel', TWO: 'két ujj', FIST: 'ököl', OTHER: 'egyéb',
  };
  const POSE_TUNING = { outEnter: 0.86, outExit: 0.80, pinchEnter: 0.30, pinchExit: 0.45, pinch2Middle: 0.6 };

  function PoseClassifier(tuning) {
    this.t = Object.assign({}, POSE_TUNING, tuning || {});
    this.reset();
  }
  PoseClassifier.prototype.reset = function () { this.out = [false, false, false, false]; this.pinch = false; this.pinch2 = false; };
  PoseClassifier.prototype.classify = function (f) {
    const t = this.t;
    for (let i = 0; i < 4; i++) this.out[i] = this.out[i] ? f.straight[i] > t.outExit : f.straight[i] > t.outEnter;
    this.pinch = this.pinch ? f.pinchIndex < t.pinchExit : f.pinchIndex < t.pinchEnter;
    this.pinch2 = !this.pinch && (this.pinch2 ? f.pinchMiddle < t.pinchExit : f.pinchMiddle < t.pinchEnter) &&
      f.pinchIndex > t.pinchExit && f.straight[1] > t.pinch2Middle;
    if (this.pinch) return 'PINCH';
    if (this.pinch2) return 'PINCH2';
    const o = this.out, n = o.filter(Boolean).length;
    if (n === 0) return 'FIST';
    if (n >= 4) return 'OPEN';
    if (o[0] && n === 1) return 'POINT';
    if (o[0] && o[1] && n === 2) return 'TWO';
    return 'OTHER';
  };

  function OneEuro(minCutoff = 1.2, beta = 8, dCutoff = 1) {
    this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff; this.last = -1;
  }
  OneEuro.prototype.reset = function () { this.last = -1; };
  OneEuro.prototype.alpha = function (cutoff, dt) { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); };
  OneEuro.prototype.filter = function (v, t) {
    if (this.last < 0) { this.x = v; this.dx = 0; this.last = t; return v; }
    const dt = Math.max(t - this.last, 1) / 1000;
    this.last = t;
    const rawD = (v - this.x) / dt;
    this.dx += this.alpha(this.dCutoff, dt) * (rawD - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += this.alpha(cutoff, dt) * (v - this.x);
    return this.x;
  };

  const FRONT_DEFAULT = [-1, 0, 0, 0, 0, -0.85];
  function applyAxes(m, dx, dy, ds) { return [m[0] * dx + m[1] * dy + m[2] * ds, m[3] * dx + m[4] * dy + m[5] * ds]; }
  /** r, f = the right and forward strokes, each [dx, dy, dLogScale]; see AxisMap.calibrated in Kotlin. */
  function calibrate(r, f) {
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const l = len(r);
    if (l < 0.03 || len(f) < 0.03) return null;
    const a = dot(r, r), b = dot(r, f), d = dot(f, f), det = a * d - b * b;
    if (Math.abs(det) < 1e-4 * a * d) return null;
    const p0 = [0, 1, 2].map((i) => (r[i] * d - f[i] * b) / det);
    const p1 = [0, 1, 2].map((i) => (f[i] * a - r[i] * b) / det);
    return [p0[0] * l, p0[1] * l, p0[2] * l, -p1[0] * l, -p1[1] * l, -p1[2] * l];
  }

  const ENGINE_TUNING = {
    armMs: 250, lostMs: 300, poseMs: 60, holdMs: 350, minScore: 0.5, speed: 2200, accel: 1.6, dragPx: 28,
    scrollPx: 60, swipeDist: 0.12, swipeWindowMs: 220, swipeQuietMs: 600, edgeMargin: 0.015, nearSpan: 0.42, farSpan: 0.05,
  };
  const INK = { NONE: 'SEEN', OPEN: 'READY', OTHER: 'READY', POINT: 'POINTER', PINCH: 'PRESS', PINCH2: 'PRESS', TWO: 'SCROLL', FIST: 'PAUSE' };
  const GLYPH = { NONE: 'HAND', OPEN: 'OPEN', POINT: 'POINT', PINCH: 'PINCH', PINCH2: 'PINCH2', TWO: 'TWO', FIST: 'FIST', OTHER: 'OTHER' };
  const HINT_HU = { NONE: '', LOW_SCORE: 'bizonytalan kép: több fény', EDGE: 'a kéz kilóg a képből', TOO_NEAR: 'túl közel', TOO_FAR: 'túl messze' };

  function Engine(tuning, axes) {
    this.t = Object.assign({}, ENGINE_TUNING, tuning || {});
    this.axes = axes || FRONT_DEFAULT.slice();
    this.poses = new PoseClassifier();
    this.fx = new OneEuro(); this.fy = new OneEuro(); this.fs = new OneEuro(0.8, 4);
    this.reset();
  }
  Engine.prototype.reset = function () {
    this.seenSince = -1; this.lastSeen = -1; this.armed = false;
    this.pose = 'NONE'; this.candidate = 'NONE'; this.candidateSince = 0;
    this.prev = null; this.prevMs = 0; this.speed = 0; this.pressed = false; this.scrollAcc = 0;
    this.pinchSince = 0; this.pinchTravel = 0; this.heldDx = 0; this.heldDy = 0;
    this.trail = []; this.trailX = 0; this.trailY = 0; this.quietUntil = 0;
    this.fx.reset(); this.fy.reset(); this.fs.reset(); this.poses.reset();
  };
  Engine.prototype.hintOf = function (f) {
    const t = this.t;
    if (f.score < t.minScore + 0.15) return 'LOW_SCORE';
    if (f.margin < t.edgeMargin) return 'EDGE';
    if (f.span > t.nearSpan) return 'TOO_NEAR';
    if (f.span < t.farSpan) return 'TOO_FAR';
    return 'NONE';
  };
  /** One frame. hand = null when no hand was found. Returns { events, feedback, features }. */
  Engine.prototype.step = function (hand, now) {
    const t = this.t, ev = [];
    let flash = null;
    if (!hand || hand.score < t.minScore) {
      if (this.lastSeen >= 0 && now - this.lastSeen > t.lostMs) {
        if (this.pressed) { ev.push({ type: 'button', right: false, down: false }); this.pressed = false; }
        if (this.armed || this.pose !== 'NONE') ev.push({ type: 'lost' });
        this.reset();
      }
      const f = hand ? measure(hand) : null;
      const hint = hand ? 'LOW_SCORE' : 'NONE';
      const ink = this.lastSeen < 0 ? 'NONE' : INK[this.pose];
      return {
        events: ev, features: f,
        feedback: { ink: hint !== 'NONE' && !this.armed ? 'WARN' : ink, glyph: this.lastSeen < 0 ? 'NO_HAND' : GLYPH[this.pose],
          pose: this.pose, hint, flash: null, armed: this.armed ? 1 : 0 },
      };
    }
    const f = measure(hand);
    if (this.seenSince < 0) this.seenSince = now;
    this.lastSeen = now;
    const armP = Math.min(1, Math.max(0, (now - this.seenSince) / t.armMs));
    const raw = this.poses.classify(f);

    const cur = [this.fx.filter(f.anchorX, now), this.fy.filter(f.anchorY, now), this.fs.filter(f.logScale, now)];
    let mx = 0, my = 0;
    if (this.prev) {
      const dtS = Math.max(now - this.prevMs, 1) / 1000;
      [mx, my] = applyAxes(this.axes, cur[0] - this.prev[0], cur[1] - this.prev[1], cur[2] - this.prev[2]);
      const v = Math.hypot(mx, my) / dtS;
      this.speed += (v - this.speed) * (1 - Math.exp(-dtS / 0.08));
    }
    this.prev = cur; this.prevMs = now;

    if (!this.armed) {
      if (armP >= 1) { this.armed = true; ev.push({ type: 'armed' }); }
      else return { events: ev, features: f, feedback: { ink: 'SEEN', glyph: 'HAND', pose: 'NONE', hint: this.hintOf(f), flash: null, armed: armP } };
    }

    if (raw !== this.candidate) { this.candidate = raw; this.candidateSince = now; }
    const before = this.pose;
    if (this.candidate !== this.pose && now - this.candidateSince >= t.poseMs) {
      this.pose = this.candidate;
      ev.push({ type: 'pose', pose: this.pose });
      if (before === 'PINCH') {
        if (this.pressed) { ev.push({ type: 'button', right: false, down: false }); this.pressed = false; }
        else { ev.push({ type: 'click', right: false }); flash = 'CLICK'; }
      }
      if (before === 'OPEN') { this.trail = []; this.trailX = 0; this.trailY = 0; }
      if (this.pose === 'PINCH') { this.pinchSince = now; this.pinchTravel = 0; this.heldDx = 0; this.heldDy = 0; this.pressed = false; }
      else if (this.pose === 'PINCH2') { ev.push({ type: 'click', right: true }); flash = 'RCLICK'; }
      else if (this.pose === 'TWO') this.scrollAcc = 0;
    }

    const gain = t.speed * (1 + t.accel * this.speed);
    if (this.pose === 'POINT') {
      if (mx !== 0 || my !== 0) ev.push({ type: 'move', dx: mx * gain, dy: my * gain });
    } else if (this.pose === 'PINCH') {
      const px = mx * gain, py = my * gain;
      if (this.pressed) { if (px !== 0 || py !== 0) ev.push({ type: 'move', dx: px, dy: py }); }
      else {
        this.heldDx += px; this.heldDy += py; this.pinchTravel += Math.hypot(px, py);
        if (now - this.pinchSince >= t.holdMs || this.pinchTravel >= t.dragPx) {
          this.pressed = true;
          ev.push({ type: 'button', right: false, down: true });
          if (this.heldDx !== 0 || this.heldDy !== 0) ev.push({ type: 'move', dx: this.heldDx, dy: this.heldDy });
          this.heldDx = 0; this.heldDy = 0;
        }
      }
    } else if (this.pose === 'TWO') {
      this.scrollAcc += my * t.speed;
      let n = 0;
      while (this.scrollAcc <= -t.scrollPx) { this.scrollAcc += t.scrollPx; n++; }
      while (this.scrollAcc >= t.scrollPx) { this.scrollAcc -= t.scrollPx; n--; }
      if (n !== 0) ev.push({ type: 'wheel', notches: n });
    } else if (this.pose === 'OPEN') {
      const d = this.swipe(now, mx, my);
      if (d) { ev.push({ type: 'swipe', dir: d }); flash = 'SWIPE_' + d[0]; }
    }
    const glyph = this.pose === 'PINCH' && this.pressed ? 'DRAG' : GLYPH[this.pose];
    return { events: ev, features: f, feedback: { ink: INK[this.pose], glyph, pose: this.pose, hint: this.hintOf(f), flash, armed: 1 } };
  };
  Engine.prototype.swipe = function (now, mx, my) {
    const t = this.t;
    this.trailX += mx; this.trailY += my;
    this.trail.push([now, this.trailX, this.trailY]);
    while (this.trail.length && now - this.trail[0][0] > t.swipeWindowMs) this.trail.shift();
    if (now < this.quietUntil || this.trail.length < 2) return null;
    const dx = this.trailX - this.trail[0][1], dy = this.trailY - this.trail[0][2];
    const ax = Math.abs(dx), ay = Math.abs(dy);
    let d = null;
    if (ax >= t.swipeDist && ax > ay * 1.5) d = dx > 0 ? 'RIGHT' : 'LEFT';
    else if (ay >= t.swipeDist && ay > ax * 1.5) d = dy > 0 ? 'DOWN' : 'UP';
    if (d) { this.quietUntil = now + t.swipeQuietMs; this.trail = []; }
    return d;
  };

  // ---- recordings and fixtures (vrg-hand-recording v1, vrg-hand-fixture v1) ----

  /** A recorded frame {t, s, im:[63], w:[63]} or {t, none:true} → a hand for step(), or null. */
  function fromRecorded(fr) {
    if (!fr || fr.none) return null;
    const pts = (a) => { const o = []; for (let i = 0; i < 63; i += 3) o.push([a[i], a[i + 1], a[i + 2]]); return o; };
    return { image: pts(fr.im), world: pts(fr.w), score: fr.s };
  }

  /**
   * The engine's events as the fixtures state them: discrete events as strings in order (wheel runs
   * merged), and the summed cursor motion as one dominant direction ('none' under 5 px).
   */
  function summarise(events) {
    const out = []; let mx = 0, my = 0;
    for (const e of events) {
      if (e.type === 'move') { mx += e.dx; my += e.dy; continue; }
      let s;
      if (e.type === 'armed') s = 'armed';
      else if (e.type === 'lost') s = 'lost';
      else if (e.type === 'pose') s = 'pose:' + e.pose;
      else if (e.type === 'click') s = 'click:' + (e.right ? 'R' : 'L');
      else if (e.type === 'button') s = (e.down ? 'down:' : 'up:') + (e.right ? 'R' : 'L');
      else if (e.type === 'swipe') s = 'swipe:' + e.dir;
      else if (e.type === 'wheel') {
        const last = out[out.length - 1];
        if (last && last.startsWith('wheel:') && Math.sign(+last.slice(6)) === Math.sign(e.notches)) { out[out.length - 1] = 'wheel:' + (+last.slice(6) + e.notches); continue; }
        s = 'wheel:' + e.notches;
      }
      out.push(s);
    }
    let move = 'none';
    if (Math.hypot(mx, my) >= 5) move = Math.abs(mx) >= Math.abs(my) ? (mx > 0 ? 'right' : 'left') : (my > 0 ? 'down' : 'up');
    return { events: out, move };
  }

  /** Replay one fixture case; returns the summary. */
  function replay(c, axes) {
    const e = new Engine(null, axes || c.axes || null);
    const all = [];
    for (const fr of c.frames) all.push(...e.step(fromRecorded(fr), fr.t).events);
    return summarise(all);
  }

  const api = { L, measure, PoseClassifier, OneEuro, Engine, applyAxes, calibrate, FRONT_DEFAULT, ENGINE_TUNING, POSE_TUNING,
    POSE_HU, HINT_HU, fromRecorded, summarise, replay };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Kezjel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
