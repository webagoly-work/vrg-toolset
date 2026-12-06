/* Varler power ON / OFF — the studio-logo animation for VRG Desktop / Tablet / Mobile.
 * ON : total black; the lamp is there but unseen, black on black. The coil ignites and runs red -> orange -> white-hot,
 *      and its own light brings the scene out of the dark: the lead wires first, then the glass lit from inside, the
 *      metal, the room around it; the image burns out to white. The glare settles into the logo (bulb + base, no leaves) and the two leaves grow
 *      out of the stem, one-two.
 * OFF: the finished logo on white. The filament flares alight inside the bulb and its blast of heat takes the leaves:
 *      they char at a ragged front running out from the coil and crumble to drifting embers and ash. The glare comes
 *      down to the lit lamp, the bare coil oxidises in the air (crust, flicker, smoke, sparks, one point thinning to
 *      blue-white) and snaps with a pop. The light dies with it; the pieces fall towards the bottom of the bulb and go
 *      dark in mid-fall. The room sinks into total black.
 * Canvas 2D, no dependencies. Each direction is a pure function of time (frame(t), frameOff(t)), so any instant can be
 * scrubbed to; the particles come from a seeded generator.
 *
 *   VarlerPower.play(canvas, { dir: 'on' | 'off', speed: 1, onDone })  -> { stop(), seek(ms) }
 *   VarlerPower.overlay({ dir: 'on' | 'off', speed: 1, reveal: 450 })   -> Promise (full-window overlay, removes itself)
 *   VarlerPower.create(canvas, { zoom: 2.3 }) -> { frame(ms), frameOff(ms), draw(dir, ms), setZoom(z), play(dir, speed, done), halt(), stop() }
 *                                       zoom: how far OFF pushes in on the coil (1 = the whole logo stays in view)
 *   VarlerPower.DURATION / DURATION_OFF                                 -> length of ON / OFF in ms at speed 1
 */
(function (root) {
  'use strict';
  const GEO = /*GEO*/null;
  // Composition: the logo's ink box is x 312..687, y 75..593 (design units); the globe circle carries the light.
  const BOX = { x0: 312, y0: 75, x1: 687, y1: 593 }, GC = { x: 499.84, y: 262.26, r: 187.26 };
  const INK = [20, 20, 20];
  const GLASS_A = 0.4;                                   // the glass silhouette against the filament's full black
  // ON timeline in ms. Every phase is a [start, end] window; k(w, t) gives 0..1 inside it.
  const T = {
    heat: [400, 900],       // the coil runs red -> orange -> white-hot, out of total black
    glow: [660, 1200],      // its light reaches the glass, lights it from inside, then the room
    white: [1100, 1520],    // burn-out to white, outward from the globe
    logo: [1730, 2460],     // the glare settles: the logo (bulb + base) comes into focus, warm grey -> ink
    big: [2520, 3000],      // the large leaf grows out of the stem
    small: [2730, 3160],    // then the small one
    end: 3550
  };
  const DURATION = T.end;
  // OFF timeline in ms.
  const O = {
    ignite: [240, 430],     // the coil flares alight inside the bulb: the source of the blast
    blast: [260, 700],      // a pulse of heat runs out from it
    burn: 300,              // the leaves' char front leaves the coil here (each fleck has its own time after it)
    ex: [640, 1540],        // the glare comes down: white -> the lit lamp
    ox: [1480, 2160],       // the bare coil oxidises: crust, flicker, smoke, a hot spot thinning, sparks
    snap: 2160,             // it breaks, with a pop
    cam: [700, 2300],       // the camera pushes in on the coil, so its end can be seen
    dark: [2640, 3180],     // the room sinks into total black
    end: 3420
  };
  const DURATION_OFF = O.end;
  const BC = { x: 500, y: 266 };                         // the blast centre: the coil
  const UB = 0.62;                                       // where along the coil it thins and snaps
  const G = 1750, FLOOR = 466;                           // gravity (units/s²) and the glass floor in the neck
  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const k = (w, t) => clamp((t - w[0]) / (w[1] - w[0]));
  const smooth = x => x * x * (3 - 2 * x);
  const easeIn = x => x * x * x;
  const easeOut = x => 1 - Math.pow(1 - x, 3);
  const lerp = (a, b, x) => a + (b - a) * x;
  const mix = (a, b, x) => a.map((v, i) => Math.round(lerp(v, b[i], x)));
  const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const TAU = Math.PI * 2;
  // Back-out: 0 -> 1 overshooting ~8 % before it settles (a growing shoot's push).
  const grow = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.6 * Math.pow(x - 1, 3) + 1.6 * Math.pow(x - 1, 2);
  // Seeded randomness and value noise, so every OFF frame is the same each time it is drawn.
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const hash = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi); return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), fx), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), fx), fy); };
  // Tungsten by temperature 0..1 (black-body: dull red, orange, yellow, white-hot)
  const HEAT = [[10, 10, 10], [74, 10, 2], [176, 34, 4], [242, 96, 14], [255, 168, 64], [255, 222, 160], [255, 248, 232]];
  const heatColor = h => { const s = clamp(h) * (HEAT.length - 1), i = Math.min(HEAT.length - 2, Math.floor(s)); return mix(HEAT[i], HEAT[i + 1], s - i); };
  // past white-hot: the thinning point runs blue-white
  const hotColor = h => h <= 1 ? heatColor(h) : mix(HEAT[HEAT.length - 1], [212, 230, 255], clamp(h - 1));

  // --- the lamp's inner parts (design units) ---------------------------------------------------------------------
  // a glass arbor rising from the collar, two lead wires, a centre support hook and a coiled coil with a little sag
  const LAMP = (() => {
    const x0 = 467, x1 = 533, yc = 266, turns = 13, r = 3.1, coil = [];
    for (let i = 0; i <= turns * 28; i++) {
      const u = i / (turns * 28), a = u * turns * TAU;
      coil.push([lerp(x0, x1, u) + r * 0.62 * Math.cos(a), yc + 3.2 * Math.sin(Math.PI * u) + r * Math.sin(a)]);
    }
    const arbor = 'M489 474C492 466 496 458 496.6 446L497 344Q497 337 500 337Q503 337 503 344L503.4 446C504 458 508 466 511 474Z';
    const wires = [[[494, 470], [493, 404], [489, 352], [x0, yc]], [[506, 470], [507, 404], [511, 352], [x1, yc]]];
    const hook = [[500, 340], [500, 276], [501.5, 271.5], [503.4, yc + 3.2]];
    return { coil, arbor, wires, hook, cx: 500, cy: yc + 2 };
  })();
  const coilAt = u => LAMP.coil[Math.round(clamp(u) * (LAMP.coil.length - 1))];
  const coilSpan = (a, b) => LAMP.coil.slice(Math.round(a * (LAMP.coil.length - 1)), Math.round(b * (LAMP.coil.length - 1)) + 1);

  const NECK = [[350, 352], [390, 400], [425, 432], [446, 462], [448, 476], [552, 476], [556, 458], [572, 432], [612, 400], [648, 352], [500, 330]].reverse();   // same winding as the globe arc, so the two add up
  const LAMP_GLASS = GEO.glass.concat([{ op: 'fill', d: LAMP.arbor, w: 0 }]);
  const cache = new Map();
  const path = d => { let p = cache.get(d); if (!p) { p = new Path2D(d); cache.set(d, p); } return p; };
  function drawOps(c, ops, color) {
    for (const o of ops) {
      const p = path(o.d), cut = o.op === 'cut' || o.op === 'cutstroke';
      c.globalCompositeOperation = cut ? 'destination-out' : 'source-over';
      c.fillStyle = c.strokeStyle = cut ? '#000' : color;
      if (o.op === 'fill' || o.op === 'cut') c.fill(p);
      else { c.lineWidth = o.w; c.lineJoin = o.join; c.lineCap = o.cap; c.stroke(p); }
    }
    c.globalCompositeOperation = 'source-over';
  }

  // Film grain against banding in the dark gradients: one noise tile, offset every frame.
  let grainTile = null;
  function grain() {
    if (grainTile) return grainTile;
    const g = document.createElement('canvas'); g.width = g.height = 128;
    const c = g.getContext('2d'), im = c.createImageData(128, 128);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() < 0.5 ? 0 : 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 3 + Math.random() * 6; }
    c.putImageData(im, 0, 0); return (grainTile = g);
  }

  // --- OFF: what burns, smokes, sparks and falls (built once, seeded) ----------------------------------------------
  // The leaves as flecks: a grid over each leaf's ink. Each fleck chars and breaks away at its own time — later the
  // farther it is from the coil, with a ragged front from two octaves of noise — and drifts off as an ember, then ash.
  let FLECKS = null;
  function flecks() {
    if (FLECKS) return FLECKS;
    const g = 2.4, Wd = 400, Hd = 520, oc = document.createElement('canvas'); oc.width = Wd * 2; oc.height = Hd * 2;
    const c = oc.getContext('2d'), r = rng(20261206), out = { g, big: [], small: [], last: 0 };
    for (const name of ['big', 'small']) {
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, oc.width, oc.height); c.setTransform(2, 0, 0, 2, -600, -150);
      drawOps(c, GEO[name], '#000');
      const im = c.getImageData(0, 0, oc.width, oc.height).data;
      for (let y = 75 + g / 2; y < 75 + Hd; y += g) for (let x = 300 + g / 2; x < 300 + Wd; x += g) {
        if (im[(Math.floor((y - 75) * 2) * oc.width + Math.floor((x - 300) * 2)) * 4 + 3] < 90) continue;
        const dx = x - BC.x, dy = y - BC.y, d = Math.hypot(dx, dy) || 1;
        const tb = O.burn + d * 4.4 + (vnoise(x / 17, y / 17) - 0.5) * 300 + (vnoise(x / 5.5 + 40, y / 5.5) - 0.5) * 110 + r() * 36;
        const sp = 16 + r() * 52;
        out[name].push({
          x, y, tb: Math.max(O.burn, tb),
          vx: dx / d * sp + (r() - 0.5) * 26, vy: dy / d * sp * 0.55 + (r() - 0.5) * 22,
          buoy: 60 + r() * 110, life: 620 + r() * 680, sz: g * (0.42 + r() * 0.34), seed: r() * TAU, sw: 3 + r() * 6
        });
      }
      out[name].sort((a, b) => a.tb - b.tb);
      out.last = Math.max(out.last, out[name][out[name].length - 1].tb);
    }
    return (FLECKS = out);
  }
  // The coil's end: oxide smoke, sparks off the thinning point (and a burst at the snap), the falling pieces.
  const SMOKE = (() => { const r = rng(77), a = []; for (let i = 0; i < 22; i++) a.push({ t0: O.ox[0] + 120 + r() * (O.snap - O.ox[0] + 200), u: 0.08 + r() * 0.84, life: 900 + r() * 800, dr: (r() - 0.5) * 34, seed: r() * TAU }); return a; })();
  const SPARKS = (() => {
    const r = rng(4242), a = [];
    for (let i = 0; i < 30; i++) { const late = Math.sqrt(r()); a.push({ t0: O.ox[0] + 260 + (O.snap - O.ox[0] - 260) * late, u: r() < 0.65 ? UB + (r() - 0.5) * 0.09 : 0.06 + r() * 0.88, ang: -Math.PI / 2 + (r() - 0.5) * 2.8, v: 80 + r() * 200, life: 150 + r() * 200 }); }
    for (let i = 0; i < 18; i++) a.push({ t0: O.snap + r() * 26, u: UB + (r() - 0.5) * 0.04, ang: r() * TAU, v: 180 + r() * 300, life: 160 + r() * 240 });
    return a;
  })();
  const PIECES = (() => {
    const spans = [[0.035, 0.40], [0.40, UB], [UB, 0.965]], kick = [[-26, -14, -3.4], [18, -34, 5.6], [34, -10, 2.6]];
    return spans.map(([a, b], i) => {
      const pts = coilSpan(a, b), cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      const local = pts.map(p => [p[0] - cx, p[1] - cy]);
      return { cx, cy, local, low: local.filter((_, j) => j % 4 === 0), vx: kick[i][0], vy: kick[i][1], w: kick[i][2] };
    });
  })();
  const STUBS = [coilSpan(0, 0.035), coilSpan(0.965, 1)];
  // A piece's place s seconds after the snap: it falls, tumbles, lands on the glass in the neck, bounces once, rests.
  function pieceAt(P, s) {
    let x = P.cx, y = P.cy, vx = P.vx, vy = P.vy, a = 0, w = P.w, hits = 0;
    const dt = 1 / 240;
    for (let tt = 0; tt < s; tt += dt) {
      vy += G * dt; x += vx * dt; y += vy * dt; a += w * dt;
      const sn = Math.sin(a), cs = Math.cos(a);
      let low = -1e9; for (const p of P.low) low = Math.max(low, p[0] * sn + p[1] * cs);
      if (y + low > FLOOR) {
        y = FLOOR - low;
        if (hits++ === 0 && vy > 80) { vy = -vy * 0.24; vx *= 0.45; w *= 0.35; } else return { x, y, a };
      }
    }
    return { x, y, a };
  }

  function create(canvas, opts = {}) {
    let zoom = opts.zoom == null ? 2.3 : opts.zoom;     // OFF's push-in on the coil (1 = no push-in)
    const ctx = canvas.getContext('2d');
    const sc = document.createElement('canvas');         // scratch layer for the cut-out marks
    // soft light (halos, bloom, glow) is blurred at a quarter of the resolution and scaled up: a full-size canvas blur
    // or shadow costs tens of ms a frame on a phone, which is what made the light-up stutter
    const Q = 4, lo = document.createElement('canvas'), lo2 = document.createElement('canvas');
    let W = 0, H = 0, dpr = 1, S = 1, OX = 0, OY = 0, pattern = null;
    function size() {
      const r = canvas.getBoundingClientRect();
      // at most ~1.1 M pixels: every full-screen pass costs per pixel, and a phone's dpr 2.6+ would make it 2-3x that
      dpr = Math.min(2, root.devicePixelRatio || 1, Math.sqrt(1.1e6 / Math.max(1, r.width * r.height)));
      W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      if (sc.width !== W || sc.height !== H) { sc.width = W; sc.height = H; }
      const lw = Math.ceil(W / Q), lh = Math.ceil(H / Q);
      if (lo.width !== lw || lo.height !== lh) { lo.width = lo2.width = lw; lo.height = lo2.height = lh; }
      S = Math.min(W, H) * 0.5 / (BOX.y1 - BOX.y0);       // the logo is half the short side tall
      OX = W / 2 - (BOX.x0 + BOX.x1) / 2 * S; OY = H / 2 - (BOX.y0 + BOX.y1) / 2 * S;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = 'none'; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    }
    // camera: z times closer, centred on design point (cx, cy) instead of the logo's box
    function cam(z, cx, cy) { S *= z; OX = W / 2 - cx * S; OY = H / 2 - cy * S; }
    const X = x => OX + x * S, Y = y => OY + y * S;
    const base = () => new DOMMatrix([S, 0, 0, S, OX, OY]);

    // Draw a mark's ops (fill / stroke / cut / cutstroke) onto the scratch layer in one colour, under matrix m;
    // mask (optional): only within radius R (device px) of point (mx, my), with a soft edge — the growth front.
    function layer(ops, color, m, mask) {
      const c = sc.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H);
      c.setTransform(m);
      drawOps(c, ops, color);
      if (mask) {
        c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-in';
        const g = c.createRadialGradient(mask[0], mask[1], 0, mask[0], mask[1], Math.max(1, mask[2]));
        g.addColorStop(0, '#000'); g.addColorStop(mask[3] || 0.86, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
      }
      c.globalCompositeOperation = 'source-over';
      return c;
    }
    function blit(ops, color, alpha, o = {}) {
      if (alpha <= 0.002) return;
      layer(ops, color, o.m || base(), o.mask);
      ctx.save(); ctx.globalAlpha = alpha;
      if (o.blur > 0.15) ctx.filter = `blur(${o.blur.toFixed(2)}px)`;
      if (o.shadow) { ctx.shadowColor = o.shadow[0]; ctx.shadowBlur = o.shadow[1]; }
      ctx.drawImage(sc, 0, 0); ctx.restore();
    }
    // draw(c) paints in device px onto the quarter-size layer (its transform is already scaled); sigma = blur in device px
    function soft(sigma, alpha, draw) {
      if (alpha <= 0.002) return;
      const c = lo.getContext('2d'), c2 = lo2.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, lo.width, lo.height);
      c.setTransform(1 / Q, 0, 0, 1 / Q, 0, 0); draw(c);
      c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, lo2.width, lo2.height);
      c2.filter = sigma / Q > 0.3 ? `blur(${(sigma / Q).toFixed(2)}px)` : 'none'; c2.drawImage(lo, 0, 0); c2.filter = 'none';
      ctx.save(); ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = true; ctx.drawImage(lo2, 0, 0, lo2.width * Q, lo2.height * Q); ctx.restore();
    }
    const opsOn = (c, ops, color) => { c.save(); c.transform(S, 0, 0, S, OX, OY); drawOps(c, ops, color); c.restore(); };
    const lineOn = (c, pts, w, color) => {
      c.lineWidth = w; c.strokeStyle = color; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
      pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.stroke();
    };
    const line = (pts, w, color) => {
      ctx.lineWidth = w; ctx.strokeStyle = color; ctx.beginPath();
      pts.forEach((p, i) => i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1]))); ctx.stroke();
    };
    const radial = (x, y, r, stops) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
      for (const [o, c] of stops) g.addColorStop(o, c);
      ctx.fillStyle = g;
      // a glow that fades to nothing only needs its own square, not the whole screen
      if (stops[stops.length - 1][1].endsWith(',0)')) ctx.fillRect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 2); else ctx.fillRect(0, 0, W, H);
    };

    // A leaf growing out of the stem: it extends along its axis on a spring, opens across a beat later, unfurls from a
    // small curl, and a soft growth front reveals it from the base out to the tip.
    function leaf(ops, ax, p, curl) {
      if (p <= 0) return;
      const along = Math.max(0.03, grow(Math.pow(p, 1.6)));                       // slow start, rapid push, overshoot, settle
      const across = Math.max(0.12, grow(Math.pow(clamp((p - 0.14) / 0.86), 1.5))); // it opens a beat after it extends
      const bx = ax.b[0], by = ax.b[1], dx = ax.t[0] - bx, dy = ax.t[1] - by, len = Math.hypot(dx, dy);
      const th = Math.atan2(dy, dx) * 180 / Math.PI, rot = curl * (1 - Math.min(1, along)) * (1 - Math.min(1, across) * 0.4);
      const m = base().translate(bx, by).rotate(th + rot).scale(along, across).rotate(-th).translate(-bx, -by);
      // the growing tip: tissue just past the front is still forming (a short soft edge that rides on the tip)
      const front = (along * 1.04 + 0.03) * len * S;
      blit(ops, rgb(mix([58, 58, 58], INK, clamp(p * 1.6))), clamp(p * 8), { m, mask: p < 0.92 ? [X(bx), Y(by), front, 0.93] : null });
    }

    // The room and the lamp in it. lift: black -> dark grey; hh: how hot the light is (room glow, halo); gl: how lit the
    // glass and metal are; coil: draw the coil at hh (ON) or leave it to the caller (OFF); inner: anything past the room.
    function lampScene(t, lift, hh, gl, coil, inner) {
      // 1. the room: black lifting to a dark grey, a touch lighter behind the lamp
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      if (lift > 0) radial(X(500), Y(300), Math.hypot(W, H) * 0.62, [[0, rgb([36, 37, 41], lift)], [0.55, rgb([28, 29, 32], lift)], [1, rgb([17, 17, 19], lift)]]);
      if (!inner) return;
      const lit = gl, wireC = mix([0, 0, 0], [126, 108, 86], Math.max(lit, coil ? 0.75 * hh : 0));   // the wires catch the coil's light first
      // 2. the room lights up around the lamp (wide, faint) once the glow is strong
      if (hh > 0.35) {
        const a = smooth(clamp((hh - 0.35) / 0.65)) * (0.25 + 0.75 * gl), r = lerp(GC.r * 0.6, GC.r * 3.2, gl) * S;
        radial(X(LAMP.cx), Y(LAMP.cy), r, [[0, rgb([255, 214, 150], 0.5 * a)], [0.4, rgb([255, 190, 110], 0.18 * a)], [1, rgb([255, 170, 80], 0)]]);
      }
      // 3. the glass lit from inside: the globe fills with light, its inner rim catches it, a highlight on the crown
      if (gl > 0.002) {
        ctx.save(); ctx.beginPath(); ctx.arc(X(GC.x), Y(GC.y), GC.r * S, 0, TAU);
        NECK.forEach((p, i) => i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1]))); ctx.closePath(); ctx.clip();   // globe + the neck's inside
        const ig = ctx.createRadialGradient(X(LAMP.cx), Y(LAMP.cy), 0, X(GC.x), Y(GC.y), GC.r * S);
        ig.addColorStop(0, rgb([255, 253, 246], gl)); ig.addColorStop(0.55, rgb([255, 236, 196], 0.72 * gl));
        ig.addColorStop(0.88, rgb([255, 226, 176], 0.6 * gl)); ig.addColorStop(0.97, rgb([255, 246, 226], 0.95 * gl)); ig.addColorStop(1, rgb([255, 255, 250], gl));
        ctx.fillStyle = ig; ctx.fillRect(0, 0, W, H);
        soft(5 * S, 0.55 * gl, c => { c.lineCap = 'round'; c.strokeStyle = '#fff'; c.lineWidth = 9 * S; c.beginPath(); c.arc(X(GC.x), Y(GC.y), GC.r * 0.8 * S, Math.PI * 1.08, Math.PI * 1.38); c.stroke(); });
        ctx.restore();
      }
      // 4. the lamp itself: glass (bulb line + arbor) at 40 % of the filament's black, lighting up warm white;
      //    screw base and wires full black, catching the light as warm metal
      const glassC = rgb(mix([0, 0, 0], [255, 248, 234], lit)), glassA = lerp(GLASS_A, 1, lit);
      // the glow around glass and metal (was a canvas shadow: sigma = shadowBlur / 2)
      soft(13 * S * lit, lit, c => { opsOn(c, LAMP_GLASS, rgb([255, 228, 170])); opsOn(c, GEO.metal, rgb([255, 228, 170], 0.6)); });
      blit(LAMP_GLASS, glassC, glassA);   // one layer: where the arbor meets the collar the glass does not double
      blit(GEO.metal, rgb(mix([0, 0, 0], [214, 196, 160], lit)), 1);
      soft(16 * S, 0.55 * lit, c => opsOn(c, GEO.glass, rgb([255, 236, 200])));     // bloom off the glass
      ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const wv of LAMP.wires) line(wv, Math.max(0.8, 1.15 * S), rgb(wireC));
      line(LAMP.hook, Math.max(0.6, 0.8 * S), rgb(wireC));
      // 5. the coil: cold black, then the black-body ramp with a tight core glow and a halo
      if (coil) {
        const fc = mix([0, 0, 0], heatColor(hh), clamp(hh * 12));   // cold: black on black, unseen
        if (hh > 0.05) soft((1.5 + 17 * hh * hh) * S, clamp(hh * 1.4), c => lineOn(c, LAMP.coil, Math.max(0.9, (1.25 + 0.5 * hh) * S) * 1.6, rgb(heatColor(Math.min(1, hh + 0.2)))));
        line(LAMP.coil, Math.max(0.9, (1.25 + 0.5 * hh) * S), rgb(fc));
        if (hh > 0.6) { ctx.shadowBlur = 0; line(LAMP.coil, Math.max(0.6, 0.7 * S), rgb([255, 255, 248], clamp((hh - 0.6) / 0.4))); }
      }
      ctx.restore();
      if (hh > 0.2) {
        const a = smooth(clamp((hh - 0.2) / 0.8)), r = lerp(10, GC.r * 1.02, easeOut(gl)) * S + 16 * S * a;
        radial(X(LAMP.cx), Y(LAMP.cy), r, [[0, rgb([255, 252, 240], 0.95 * a)], [0.18, rgb([255, 226, 160], 0.62 * a)], [0.5, rgb([255, 190, 100], 0.22 * a)], [1, rgb([255, 160, 70], 0)]]);
      }
      // film grain over the dark (fades as the light takes over)
      const ga = (1 - gl) * lift;
      if (ga > 0.01) {
        pattern = pattern || ctx.createPattern(grain(), 'repeat');
        ctx.save(); ctx.globalAlpha = ga; ctx.translate((t * 7.3) % 128, (t * 3.1) % 128); ctx.fillStyle = pattern;
        ctx.fillRect(-128, -128, W + 256, H + 256); ctx.restore();
      }
    }
    // Burn-out: light floods from the globe to the whole screen, warm at first, then neutral over-exposed white.
    function burnout(wo) {
      if (wo <= 0) return;
      const diag = Math.hypot(W, H), r0 = GC.r * S, r = lerp(r0 * 1.05, diag * 1.1, easeIn(wo) * 0.55 + wo * 0.45);
      const warm = mix([255, 240, 214], [255, 255, 255], smooth(wo));
      const wg = ctx.createRadialGradient(X(GC.x), Y(GC.y), r0 * 0.3, X(GC.x), Y(GC.y), Math.max(r0 * 0.6, r));
      wg.addColorStop(0, rgb([255, 255, 255])); wg.addColorStop(0.6, rgb(warm, 0.55 + 0.45 * smooth(wo))); wg.addColorStop(1, rgb(warm, smooth(wo)));
      ctx.fillStyle = wg; ctx.fillRect(0, 0, W, H);
      if (wo >= 1) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); }
    }

    // Once the logo has settled it no longer changes: it is drawn once into a cache (and again with the leaves when they
    // are done) and copied from there, one pass a frame instead of a dozen full-screen layers.
    const still = { logo: document.createElement('canvas'), done: document.createElement('canvas'), lk: '', dk: '' };
    function cached(cv, keyName, paint) {
      const key = W + 'x' + H + '@' + S;
      if (still[keyName] !== key) {
        paint(); cv.width = W; cv.height = H; cv.getContext('2d').drawImage(canvas, 0, 0); still[keyName] = key;
      } else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(cv, 0, 0); }
    }
    const settledLogo = () => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); blit(GEO.glass, rgb(INK), 1); blit(GEO.metal, rgb(INK), 1); };

    function frame(t) {
      size();
      if (t >= T.small[1]) {   // all settled: the finished logo
        cached(still.done, 'dk', () => { settledLogo(); leaf(GEO.big, GEO.AX.big, 1, 14); leaf(GEO.small, GEO.AX.small, 1, -18); });
        return;
      }
      if (t >= T.logo[1]) {    // the logo has settled, the leaves are still growing
        cached(still.logo, 'lk', settledLogo);
        leaf(GEO.big, GEO.AX.big, k(T.big, t), 14);
        leaf(GEO.small, GEO.AX.small, k(T.small, t), -18);
        return;
      }
      const h = k(T.heat, t), gl = smooth(k(T.glow, t)), wo = k(T.white, t), lg = k(T.logo, t);
      const hh = smooth(h);   // one smooth run up: the coil's own light is all there is
      if (wo < 1) { lampScene(t, 0, hh, gl, true, true); burnout(wo); }
      else { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); }   // burnt out: nothing under the white is seen
      // the glare settles: the logo comes into focus, warm grey -> ink
      if (lg > 0) {
        const e = easeOut(lg), a = smooth(lg), c = rgb(mix([168, 156, 138], INK, e)), blur = (1 - e) * 12 * S;
        // out of focus: the blurred logo from the quarter-size layer, crossing over to the sharp one as it comes in
        const f = clamp((blur - 0.6) / 2.4);
        soft(blur, a * f, cc => { opsOn(cc, GEO.glass, c); opsOn(cc, GEO.metal, c); });
        if (f < 1) { blit(GEO.glass, c, a * (1 - f)); blit(GEO.metal, c, a * (1 - f)); }
      }
      // the leaves grow out of the stem, one-two
      leaf(GEO.big, GEO.AX.big, k(T.big, t), 14);
      leaf(GEO.small, GEO.AX.small, k(T.small, t), -18);
    }

    // --- OFF -----------------------------------------------------------------------------------------------------
    // The coil before it breaks: alight from the ignition on (gold against the white, white-hot once the glare is
    // down), then oxidising: a crust that drifts over it in patches, a flicker, and one point thinning to blue-white.
    function coilOff(t, ex, ox, flick) {
      const ig = k(O.ignite, t);
      if (ig <= 0) return;
      const st = ig < 0.6 ? (1 - ig / 0.6) * (0.5 + 0.5 * Math.sin(t * 0.21) * Math.sin(t * 0.07)) : 0;
      const h0 = clamp(easeOut(ig) * (1 - 0.65 * st)) * lerp(1, 0.84, ex) * flick;
      const wBase = Math.max(0.9, (1.25 + 0.5 * h0) * S);
      ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      // the glow under it
      ctx.shadowColor = rgb(heatColor(Math.min(1, h0 + 0.2)), clamp(h0 * 1.3)); ctx.shadowBlur = (4 + 30 * h0 * h0) * S * (1 - 0.45 * ex);
      line(LAMP.coil, wBase, rgb(heatColor(h0)));
      ctx.shadowBlur = 0;
      // in chunks, each at its own temperature
      const n = LAMP.coil.length, N = 56, hotAmp = Math.pow(ox, 2.2);
      for (let j = 0; j < N; j++) {
        const i0 = Math.floor(j * (n - 1) / N), i1 = Math.floor((j + 1) * (n - 1) / N), u = (i0 + i1) / 2 / (n - 1);
        const crust = ox > 0 ? smooth(clamp((vnoise(u * 11 + 3, t * 0.0045) - 0.38) * 2.4)) : 0;
        const hot = hotAmp * Math.exp(-Math.pow((u - UB) / 0.032, 2));
        const hj = h0 * (1 - ox * 0.62 * crust * (0.7 + 0.3 * Math.sin(t * 0.031 + u * 40))) + hot * 1.15;
        line(LAMP.coil.slice(i0, i1 + 1), wBase * (1 - 0.45 * clamp(hot)), rgb(hotColor(hj)));
        if (hj > 0.6 && ex < 0.6) line(LAMP.coil.slice(i0, i1 + 1), Math.max(0.5, 0.6 * S) * (1 - 0.4 * clamp(hot)), rgb([255, 255, 248], clamp((hj - 0.6) / 0.4) * (1 - ex)));
      }
      ctx.restore();
      if (hotAmp > 0.05) { const p = coilAt(UB); radial(X(p[0]), Y(p[1]), (6 + 18 * hotAmp) * S, [[0, rgb([235, 242, 255], 0.9 * hotAmp)], [0.4, rgb([210, 226, 255], 0.35 * hotAmp)], [1, rgb([200, 220, 255], 0)]]); }
    }
    // The pieces after the snap: they fall and tumble, losing their heat (and their light) within a fifth of a second.
    function piecesOff(ss) {
      ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const w = Math.max(0.9, 1.6 * S);
      const hs = Math.exp(-ss / 0.05);
      for (const st of STUBS) line(st, w, rgb(heatColor(hs)));
      const h = Math.exp(-ss / 0.085);
      for (const P of PIECES) {
        const q = pieceAt(P, ss), sn = Math.sin(q.a), cs = Math.cos(q.a);
        const pts = P.local.map(p => [q.x + p[0] * cs - p[1] * sn, q.y + p[0] * sn + p[1] * cs]);
        if (h > 0.12) { ctx.shadowColor = rgb(heatColor(Math.min(1, h + 0.2)), clamp(h * 1.2)); ctx.shadowBlur = (2 + 22 * h * h) * S; } else ctx.shadowBlur = 0;
        line(pts, w, rgb(heatColor(h)));
        if (h > 0.6) { ctx.shadowBlur = 0; line(pts, Math.max(0.5, 0.6 * S), rgb([255, 255, 248], clamp((h - 0.6) / 0.4))); }
      }
      ctx.restore();
    }
    // Tungsten oxide rising off the coil as a pale smoke.
    function smokeOff(t, light) {
      for (const m of SMOKE) {
        const a = (t - m.t0) / m.life;
        if (a <= 0 || a >= 1) continue;
        const s = (t - m.t0) / 1000, p = coilAt(m.u);
        const x = p[0] + m.dr * s + 5 * Math.sin(s * 3.3 + m.seed), y = p[1] - (34 * s + 30 * s * s), r = (3 + 26 * a) * S;
        const al = 0.24 * Math.sin(Math.PI * a) * Math.pow(light, 1.5);
        if (al < 0.004) continue;
        radial(X(x), Y(y), r, [[0, rgb([188, 178, 146], al)], [0.6, rgb([200, 190, 160], al * 0.45)], [1, rgb([210, 202, 174], 0)]]);
      }
    }
    function sparksOff(t) {
      ctx.save(); ctx.lineCap = 'round';
      for (const p of SPARKS) {
        const a = (t - p.t0) / p.life;
        if (a <= 0 || a >= 1) continue;
        const s = (t - p.t0) / 1000, o = coilAt(p.u), vx = Math.cos(p.ang) * p.v, vy = Math.sin(p.ang) * p.v;
        const at = q => [o[0] + vx * q, o[1] + vy * q + 450 * q * q];
        const a0 = at(Math.max(0, s - 0.022)), a1 = at(s);
        ctx.strokeStyle = rgb(mix([255, 246, 210], [255, 120, 30], a), 1 - a * a); ctx.lineWidth = Math.max(0.6, 0.9 * S);
        ctx.beginPath(); ctx.moveTo(X(a0[0]), Y(a0[1])); ctx.lineTo(X(a1[0]), Y(a1[1])); ctx.stroke();
      }
      ctx.restore();
    }
    // The leaves: intact ink, the char front (a brown scorch, then an ember rim), holes where flecks have broken away,
    // and the flecks themselves drifting off on the heat: ember -> red -> ash grey, fading.
    function leavesOff(t, ex) {
      const F = flecks(), R = F.g * 0.78 * S;
      if (t < F.last + 1) for (const name of ['big', 'small']) {
        const c = layer(GEO[name], rgb(INK), base());
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.beginPath();
        for (const q of F[name]) { if (q.tb > t) break; c.moveTo(X(q.x) + R, Y(q.y)); c.arc(X(q.x), Y(q.y), R, 0, TAU); }
        c.fill();
        c.globalCompositeOperation = 'source-atop';
        const bins = [];                                    // the front in 16 colour steps: one fill per step
        for (const q of F[name]) {
          const d = q.tb - t;
          if (d <= 0) continue; if (d > 360) break;
          const b = Math.min(15, Math.floor((360 - d) / 22.5));
          (bins[b] || (bins[b] = [])).push(q);
        }
        bins.forEach((list, b) => {
          const d = 360 - (b + 0.5) * 22.5;
          c.fillStyle = d < 140 ? rgb(mix([150, 46, 10], [255, 196, 96], Math.pow(1 - d / 140, 1.3))) : rgb(mix(INK, [78, 38, 16], 1 - (d - 140) / 220));
          c.beginPath(); for (const q of list) { c.moveTo(X(q.x) + R * 1.1, Y(q.y)); c.arc(X(q.x), Y(q.y), R * 1.1, 0, TAU); } c.fill();
        });
        c.globalCompositeOperation = 'source-over';
        ctx.drawImage(sc, 0, 0);
      }
      // the flecks in 32 age steps (colour + fade), one path per step; the hot ones glow in 6 steps
      const NB = 32, glowA = 1 - ex, bins = new Array(NB), hot = new Array(6);
      for (const name of ['big', 'small']) for (const q of F[name]) {
        const e = t - q.tb;
        if (e < 0) break;
        if (e >= q.life) continue;
        const a = e / q.life, s = e / 1000;
        const x = X(q.x + q.vx * s + Math.sin(s * 3.1 + q.seed) * q.sw * s), y = Y(q.y + q.vy * s - 0.5 * q.buoy * s * s);
        const z = q.sz * (1 - 0.6 * a) * S, b = Math.min(NB - 1, Math.floor(a * NB));
        (bins[b] || (bins[b] = new Path2D())).rect(x - z / 2, y - z / 2, z, z);
        if (a < 0.3 && glowA > 0.05) { const hb = Math.min(5, Math.floor(a / 0.05)); (hot[hb] || (hot[hb] = new Path2D())).moveTo(x + z * 2.2, y); hot[hb].arc(x, y, z * 2.2, 0, TAU); }
      }
      for (let b = 0; b < NB; b++) if (bins[b]) {
        const a = (b + 0.5) / NB;
        const c = a < 0.12 ? mix([255, 226, 150], [255, 140, 40], a / 0.12) : a < 0.4 ? mix([255, 140, 40], [150, 40, 12], (a - 0.12) / 0.28) : mix([150, 40, 12], [118, 112, 106], clamp((a - 0.4) / 0.25));
        ctx.fillStyle = rgb(c, Math.pow(1 - a, 1.2)); ctx.fill(bins[b]);
      }
      if (hot.some(Boolean)) {
        ctx.globalCompositeOperation = 'lighter';
        for (let b = 0; b < 6; b++) if (hot[b]) { ctx.fillStyle = rgb([255, 120, 30], 0.22 * glowA * (1 - (b + 0.5) / 6)); ctx.fill(hot[b]); }
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    function frameOff(t) {
      size();
      const ex = 1 - smooth(k(O.ex, t)), ox = k(O.ox, t), snapped = t >= O.snap, ss = (t - O.snap) / 1000;
      const flick = ox > 0 && !snapped ? 1 - 0.24 * ox * ox * (0.5 + 0.5 * Math.sin(t * 0.093) * Math.sin(t * 0.037 + 1)) : 1;
      const light = snapped ? Math.exp(-(t - O.snap) / 34) : flick;   // the light dies with the coil
      const lift = 1 - smooth(k(O.dark, t));
      const cz = smooth(k(O.cam, t)) * 0.85 + 0.15 * easeIn(k(O.cam, t));
      if (zoom !== 1) cam(lerp(1, zoom, cz), lerp((BOX.x0 + BOX.x1) / 2, BC.x, cz), lerp((BOX.y0 + BOX.y1) / 2, 318, cz));
      lampScene(t, lift, light, light, false, ex < 1);
      burnout(ex);
      // the logo's ink gives way to the lit glass under it as the glare comes down
      const la = smooth(clamp((ex - 0.42) / 0.58));
      if (la > 0) { const c = rgb(mix([196, 182, 160], INK, easeOut(la))), blur = (1 - la) * 10 * S; blit(GEO.glass, c, la, { blur }); blit(GEO.metal, c, la, { blur }); }
      // the blast of heat off the coil as it flares
      const bq = k(O.blast, t);
      if (bq > 0 && bq < 1) radial(X(BC.x), Y(BC.y), (24 + 250 * easeOut(bq)) * S, [[0, rgb([255, 200, 120], 0.34 * (1 - bq))], [0.55, rgb([255, 160, 70], 0.2 * (1 - bq))], [1, rgb([255, 150, 60], 0)]]);
      if (!snapped) coilOff(t, ex, ox, flick); else piecesOff(ss);
      smokeOff(t, light);
      leavesOff(t, ex);
      sparksOff(t);
      // the pop
      if (snapped && ss < 0.12) {
        const q = ss / 0.12, p = coilAt(UB);
        radial(X(p[0]), Y(p[1]), (30 + 270 * easeOut(q)) * S, [[0, rgb([255, 255, 255], Math.pow(1 - q, 2))], [0.3, rgb([214, 228, 255], 0.55 * Math.pow(1 - q, 2))], [1, rgb([200, 220, 255], 0)]]);
        ctx.fillStyle = rgb([235, 242, 255], 0.22 * Math.pow(1 - q, 3)); ctx.fillRect(0, 0, W, H);
      }
      if (lift < 1) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = rgb([0, 0, 0], 1 - lift); ctx.fillRect(0, 0, W, H); }
    }

    const draw = (dir, t) => dir === 'off' ? frameOff(t) : frame(t);
    let raf = 0, alive = true;
    function play(dir, speed, onDone) {
      cancelAnimationFrame(raf);
      const D = dir === 'off' ? DURATION_OFF : DURATION;
      const reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) { draw(dir, D); onDone && onDone(); return; }
      let t0 = 0;
      const tick = now => {
        if (!alive) return;
        if (!t0) t0 = now;                                  // count from the first painted frame, not from the call
        const e = (now - t0) * speed;
        draw(dir, Math.min(D, e));
        if (e < D) raf = requestAnimationFrame(tick); else onDone && onDone();
      };
      raf = requestAnimationFrame(tick);
    }
    return { frame, frameOff, draw, setZoom(z) { zoom = z; }, play, halt() { cancelAnimationFrame(raf); }, stop() { alive = false; cancelAnimationFrame(raf); } };
  }

  function play(canvas, opts = {}) {
    const r = create(canvas), dir = opts.dir || 'on';
    r.play(dir, opts.speed || 1, opts.onDone);
    return { stop: r.stop, seek: t => { r.halt(); r.draw(dir, t); } };
  }

  // Full-window overlay for app start / exit. ON: plays, then fades away to reveal the app. OFF: fades in over the app
  // already showing the finished logo, plays the OFF sequence to black and resolves (then close the window).
  function overlay(opts = {}) {
    const dir = opts.dir || 'on', speed = opts.speed || 1, reveal = opts.reveal == null ? 450 : opts.reveal;
    const cv = document.createElement('canvas');
    cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483647;display:block;cursor:none;transition:opacity ' + reveal + 'ms ease';
    document.body.appendChild(cv);
    const r = create(cv);
    return new Promise(res => {
      if (dir === 'on') {
        r.play('on', speed, () => { cv.style.opacity = '0'; setTimeout(() => { r.stop(); cv.remove(); res(); }, reveal); });
      } else {
        r.frameOff(0); cv.style.opacity = '0'; cv.getBoundingClientRect(); cv.style.opacity = '1';
        setTimeout(() => r.play('off', speed, () => res()), reveal);
      }
    });
  }

  root.VarlerPower = { play, overlay, create, DURATION, DURATION_OFF, TIMELINE: T, TIMELINE_OFF: O };
})(typeof window !== 'undefined' ? window : globalThis);
