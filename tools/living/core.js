// core.js - the living console's automaton, shared by the terminal watcher (living.js) and the phone page (phone.html).
// No I/O, no rendering target: a field of W x H pixels, a map (optional), events in, colours and labels out. Runs in Node
// and in a browser (window.LivingCore). Our own code; ASCII source (Hungarian text as \u escapes).
//
// Chaos (the weather), each layer with a near-empty rule:
//   E  energy: spreads to the 8 neighbours and leaks away. Only events pour it in.
//   S  cyclic state (Griffeath): a cell with energy steps to the next state when a neighbour is one ahead -> shimmer.
//   C  colour as a heritable trait (after Phluxel's rule): an empty cell with energy and a living neighbour comes alive
//      with the MEAN colour of its living neighbours plus a zero-mean mutation; starved of energy it dies (Evochora).
//   Scar: an error or a failed part marks red; it heals slowly.
// Order (the terrain, P1; tools/living/map.js): every work folder is an island laid out like Kodvaros. The rules stay the
//   same everywhere, only their settings change with the ground: how well energy conducts (Cond), how readily life takes
//   root (Fert), how fast it dies (Die), how fast energy leaks (Leak). Code is fertile, docs are sand (grows, crumbles),
//   tests are firm, generated files are rock; folder walls (with a door in each side) block life, the sea between the
//   islands holds nothing. The terrain is drawn faintly, so the map stays readable when everything is quiet.
// Signs (P2): each kind of event stamps its own shape (edit +, read o, command >, failure x), and a passed part, a commit
//   or a start plants a Game-of-Life pattern (block, beehive, blinker) in a layer of its own (O), which Conway's rules keep
//   alive by themselves until wear breaks it: what held stays visible.
// Walkers (P3): each source is a walker (after Langton's ant: one cell, a few fixed rules) that walks to where its
//   events land, one cell at a time, around walls when it can (through a door) and through them when it cannot, leaving
//   a trail in its colour that fades over minutes: where a session has been, and whether it goes in circles.
// Channels (P4): the strongest import links between districts are faint channels that conduct energy (better than open
//   ground, and through walls); an edit sends a pulse from the edited file to every file that imports it.
// Reading aids (P5): sediment (every hour what lives leaves a faint layer, so a night has a visible history), and a
//   reader shared by both screens: a seismograph (events a minute), captions in Hungarian, and what happened lately in
//   a place (the phone's tap).
// Growth (LIVING-CODE): the day's bonsai at the bottom middle, a branch per commit and a twig per active hour of a source,
//   grown only from its items so every screen and a replay grow the same tree; a new day presses it into the sediment.
// Switches: every ordering feature above can be turned off and on (TOGGLES; f.setFeature for the field's own, the
//   screens for theirs).
// The effect pass (idea from tachyonfx, own code): effects run over the finished picture as its last step, each cell
//   starting when a spatial pattern (radial, wave, spiral, diagonal) reaches it; effects nest as par / seq / delay lists.
//   Ripples (switch r): an event sends a ring out from where it landed (it lights the cells it crosses, it does not touch
//   energy or life). Big events make big rings: a commit or a passed part a wide slow one, an edit a small one, a failure
//   a red one; the sea stops them. Effects (switch e): a commit winds a golden spiral, a passed part sweeps a green wave,
//   a start a blue one, a failure crumbles red.
// Combo (switch m): each source's events build a streak that halves every 3 s; a fast streak swells its rings, and at
//   5, 10, 20 and 40 it bursts in a chain of effects, each started by the last one's completion event. Limits kept
//   whatever the switch: at most 4 effects of one source at once, every 2nd effect only in a fast streak. With all of them off the console is the bare chaos it started as. The file in focus (tools/living/outline.js) gets a blinking frame around its building.
// Code as the seed (switch k, tools/living/seed.js): in the outline panel the hot file's own characters are an automaton's
//   starting state; an edit dissolves the edited function, which regrows from the edited line and settles (terminal only;
//   the phone, which never gets file text, lets the edited row's bar crumble and settle instead).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LivingCore = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const N_STATES = 8;
  const MAX_SLOTS = 6;
  const LIFE_EVERY = 5;                       // the Life layer steps every 5th frame (2 Hz at 10 fps)
  const RAMP = ' .:-=+*#%@';
  // the switches, in the order both screens list them: key, id, name (Hungarian), whose (field = core, screen = app)
  const TOGGLES = [
    ['1', 'map', 't\u00e9rk\u00e9p', 'screen'], ['2', 'terrain', 't\u00e1j', 'field'], ['3', 'signs', 'jelek', 'field'],
    ['4', 'life', '\u00e9let-mint\u00e1k', 'field'], ['5', 'walkers', 'v\u00e1ndorok', 'field'], ['6', 'channels', 'csatorn\u00e1k', 'field'],
    ['7', 'pulses', 'impulzusok', 'field'], ['8', 'sediment', '\u00fcled\u00e9k', 'field'], ['9', 'outline', 'v\u00e1zlat', 'screen'],
    ['0', 'captions', 'feliratok', 'screen'], ['s', 'seismo', 'szeizmogr\u00e1f', 'screen'], ['n', 'labels', 'nevek', 'screen'],
    ['r', 'ripples', 'hull\u00e1mok', 'field'], ['e', 'effects', 'effektek', 'field'], ['m', 'combo', 'komb\u00f3', 'field'], ['k', 'seed', 'k\u00f3dmag', 'screen'],
    ['f', 'growth', 'n\u00f6veked\u00e9s', 'field'],
  ];

  // Braille rendering (terminal only): one character holds 2 x 4 cells, twice as fine as half-blocks across and down.
  // A character has one foreground and one background colour, so the 8 cells are split in two by brightness: the
  // brighter ones become the raised dots in their mean colour, the rest the background in theirs. When the 8 are
  // close in brightness the character is a plain space on their mean colour. cells: 8 [r, g, b] in the order
  // (0,0) (1,0) (0,1) (1,1) (0,2) (1,2) (0,3) (1,3) (x, y). Returns [char, fg, bg].
  const BRAILLE_BIT = [0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80];
  function brailleCell(cells) {
    const lum = cells.map((c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]);
    let lo = Infinity, hi = -Infinity; for (const l of lum) { if (l < lo) lo = l; if (l > hi) hi = l; }
    const mean = (list) => { if (!list.length) return [0, 0, 0]; const m = [0, 0, 0]; for (const c of list) { m[0] += c[0]; m[1] += c[1]; m[2] += c[2]; } return m.map((v) => Math.round(v / list.length)); };
    if (hi - lo < 24) return [' ', mean(cells), mean(cells)];
    const t = (lo + hi) / 2; let bits = 0; const on = [], off = [];
    for (let k = 0; k < 8; k++) { if (lum[k] > t) { bits |= BRAILLE_BIT[k]; on.push(cells[k]); } else off.push(cells[k]); }
    return [String.fromCharCode(0x2800 + bits), mean(on), mean(off)];
  }

  const hash = (s) => { s = String(s); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  function hsv(h, s, v) {
    const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return [f(5), f(3), f(1)].map((c) => Math.round(c * 255));
  }
  const mutate = (rnd) => (rnd() + rnd() - 1) * 28;
  const clampC = (v) => v < 45 ? 45 : v > 255 ? 255 : v;

  // ---- ground types ----
  //            Cond  Fert  Die   Leak    base colour (faint)
  const GROUND = {
    c: [1, 1.6, 1, 0.993, [26, 20, 6]],          // code: fertile
    d: [1, 1.0, 3, 0.990, [6, 22, 19]],          // docs: sand, grows then crumbles
    t: [1, 0.8, 0.25, 0.996, [9, 15, 30]],      // tests: firm, patterns hold
    g: [0.5, 0.1, 2, 0.985, [17, 17, 17]],       // generated: rock
    x: [1, 0.7, 1, 0.993, [18, 11, 23]],         // data / other
    s: [1, 0.5, 1.2, 0.993, [10, 10, 13]],       // street (inside an island, between buildings)
  };
  const WALL = [[60, 60, 72], [44, 44, 54], [28, 28, 36]];   // island edge, district, sub-district

  // ---- signs: shapes (cell offsets) ----
  const ring = (r) => { const o = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.round(Math.sqrt(x * x + y * y)) === r) o.push([x, y]); return o; };
  const SHAPE = {
    plus: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]],
    ring2: ring(2), ring3: ring(3),
    arrow: [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [1, -1], [1, 1], [0, -2], [0, 2]],
    xs: [[0, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]],
    xl: [[0, 0], [1, 1], [2, 2], [3, 3], [-1, -1], [-2, -2], [-3, -3], [1, -1], [2, -2], [3, -3], [-1, 1], [-2, 2], [-3, 3]],
    dot: [[0, 0]],
  };
  // Life patterns (O layer): 1 block = a passed part / test, 2 beehive = a commit, 3 blinker = something started, running
  const LIFE = { 1: [[0, 0], [1, 0], [0, 1], [1, 1]], 2: [[0, -1], [1, -1], [-1, 0], [2, 0], [0, 1], [1, 1]], 3: [[-1, 0], [0, 0], [1, 0]] };
  const LIFE_RGB = { 1: [200, 255, 200], 2: [255, 210, 110], 3: [150, 220, 255] };
  // kind -> shape, energy on the shape, spore chance on the shape, scar, halo radius, halo energy, life pattern
  const KIND = {
    edit: ['plus', 0.9, 1, 0, 2, 0.5, 0], read: ['ring2', 0.3, 0.4, 0, 0, 0, 0], cmd: ['arrow', 0.7, 0.8, 0, 1, 0.3, 0],
    spawn: ['ring3', 0.7, 0.8, 0, 0, 0, 0], think: ['dot', 0.2, 0, 0, 1, 0.15, 0], text: ['dot', 0.4, 0.5, 0, 1, 0.3, 0],
    tool: ['dot', 0.4, 0.5, 0, 1, 0.3, 0], start: ['dot', 0.6, 0.3, 0, 3, 0.6, 3], git: ['dot', 0.6, 0.3, 0, 3, 0.5, 3],
    pass: ['dot', 0.9, 0.5, 0, 4, 0.9, 1], commit: ['dot', 1, 0.6, 0, 5, 1, 2], error: ['xs', 0.3, 0, 0.8, 0, 0, 0],
    fail: ['xl', 0.1, 0, 1, 2, 0.1, 0], wait: ['ring2', 0.1, 0, 0.3, 0, 0, 0],
  };
  // the legend, in Hungarian (the Founder's choice): sign, meaning
  const LEGEND = [['+', 'szerkeszt\u00e9s'], ['o', 'olvas\u00e1s'], ['>', 'parancs'], ['\u25aa', 'k\u00e9sz r\u00e9sz / teszt'],
    ['\u2b21', 'commit'], ['~', 'fut'], ['x', 'hiba'],
    ['\u25cf', 'munkamenet \u00fatja'], ['\u2022', 'import-impulzus']];
  const GROUND_NAMES = { c: 'k\u00f3d', d: 'dokumentum', t: 'teszt', g: 'gener\u00e1lt', x: 'adat' };

  // Bruls/Huizing/van Wijk squarify (as Kodvaros's 02-layout.js), for fitting the islands to the screen
  function squarify(items, x, y, w, h, place) {
    const total = items.reduce((s, it) => s + it.w, 0);
    if (!total || w <= 0 || h <= 0) return;
    const k = (w * h) / total;
    let rest = items.map((it) => ({ it, a: it.w * k }));
    const worst = (row, s) => { let sum = 0, mx = 0, mn = Infinity; for (const r of row) { sum += r.a; mx = Math.max(mx, r.a); mn = Math.min(mn, r.a); } return Math.max((s * s * mx) / (sum * sum), (sum * sum) / (s * s * mn)); };
    while (rest.length) {
      const s = Math.min(w, h);
      let n = 1, best = worst(rest.slice(0, 1), s);
      while (n < rest.length) { const t = worst(rest.slice(0, n + 1), s); if (t > best) break; best = t; n++; }
      const row = rest.slice(0, n), ra = row.reduce((a, r) => a + r.a, 0);
      if (w >= h) { const cw = ra / h; let yy = y; for (const r of row) { const rh = r.a / cw; place(r.it, x, yy, cw, rh); yy += rh; } x += cw; w -= cw; }
      else { const rh = ra / w; let xx = x; for (const r of row) { const rw = r.a / rh; place(r.it, xx, y, rw, rh); xx += rw; } y += rh; h -= rh; }
      rest = rest.slice(n);
    }
  }

  // ---- effects: spatial patterns (a cell's start frame from its offset to the origin), shades (strength over a cell's
  // own run, p 0..1), the compiler, and the patterned effect each event kind plays (switch e) ----
  const hash01 = (i) => (Math.imul(i ^ 0x5bd1e995, 2654435761) >>> 0) / 4294967296;
  const FX_PATTERN = {
    radial: (dx, dy, o) => Math.hypot(dx, dy) / o.speed,                                             // rings out from the origin
    wave: (dx, dy, o) => {                                                                            // a wavy front sweeping across
      const a = (o.angle || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
      return (dx * ca + dy * sa + o.reach) / o.speed + (o.wobble == null ? 2 : o.wobble) * (1 + Math.sin((-dx * sa + dy * ca) / 2.5));
    },
    spiral: (dx, dy, o) => (Math.hypot(dx, dy) + (o.pitch || 8) * (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) / o.speed,   // one arm winding out
    diagonal: (dx, dy, o) => (dx + dy + 2 * o.reach) / o.speed,                                       // top-left to bottom-right
  };
  const FX_SHADE = {
    ring: (p) => p < 0.5 ? 1 : 0.5,                    // the front bright, a dimmer edge behind it
    glow: (p) => Math.sin(Math.PI * p),                // swells and ebbs
    fade: (p) => 1 - p,                                // flashes, then fades
    sparkle: (p, i) => hash01(i) < 1 - p ? 1 : 0,      // cells drop out one by one
  };
  function fxMaxDelay(o) {
    const sp = o.speed;
    return o.pattern === 'wave' ? 2 * o.reach / sp + 2 * (o.wobble == null ? 2 : o.wobble) : o.pattern === 'spiral' ? (o.reach * 1.42 + (o.pitch || 8)) / sp :
      o.pattern === 'diagonal' ? 4 * o.reach / sp : o.reach * 1.42 / sp;
  }
  // a spec into leaves with start frames; returns the frame it ends on
  function fxCompile(spec, at, out) {
    if (!spec) return at;
    if (Array.isArray(spec)) spec = { seq: spec };
    if (spec.par) { let end = at; for (const sp of spec.par) end = Math.max(end, fxCompile(sp, at, out)); return end; }
    if (spec.seq) { let t = at; for (const sp of spec.seq) t = fxCompile(sp, t, out); return t; }
    const start = at + (spec.delay || 0);
    if (!spec.fx) return start;
    const o = Object.assign({ pattern: 'radial', speed: 1, dur: 4, reach: 8, amp: 0.5, rgb: [255, 255, 255] }, spec);
    o.at = start; o.len = o.life || Math.ceil(fxMaxDelay(o) + o.dur);
    o.c = (o.rgb[0] << 16) | (o.rgb[1] << 8) | o.rgb[2];
    out.push(o);
    return start + o.len;
  }
  const FX_KIND = {
    commit: { par: [{ delay: 4, fx: 'glow', pattern: 'spiral', reach: 9, speed: 0.9, dur: 6, pitch: 10, amp: 0.55, rgb: [255, 214, 120] }] },
    pass: { fx: 'glow', pattern: 'wave', reach: 10, speed: 1.2, dur: 5, angle: 0, amp: 0.45, rgb: [170, 255, 180] },
    start: { fx: 'fade', pattern: 'wave', reach: 12, speed: 1.5, dur: 4, angle: 90, amp: 0.35, rgb: [150, 220, 255] },
    fail: { seq: [{ fx: 'sparkle', pattern: 'diagonal', reach: 5, speed: 1.5, dur: 8, amp: 0.8, rgb: [255, 60, 40] }, { delay: 3 },
      { fx: 'fade', pattern: 'radial', reach: 4, speed: 0.6, dur: 5, amp: 0.5, rgb: [255, 90, 60] }] },
  };

  // the combo: frames for the streak to halve, the burst levels, and the limits kept whatever the switch
  const COMBO = { half: 30, burst: [5, 10, 20, 40], fastAt: 6, everyNth: 2, maxConcurrent: 4 };
  // a combo burst: a ring, and on its completion a spiral, then (from the second level up) a wave, then a last ring
  // - each starting the next through its completion event; higher levels go wider
  function comboBurst(level, rgb) {
    const w = 1 + level * 0.5, hot = [Math.min(255, rgb[0] + 60), Math.min(255, rgb[1] + 60), Math.min(255, rgb[2] + 60)];
    const last = { fx: 'ring', pattern: 'radial', reach: 10 * w, speed: 1.4, dur: 1.5, amp: 0.8, rgb: hot };
    const wave = { fx: 'glow', pattern: 'wave', reach: 7 * w, speed: 1.6, dur: 4, angle: 45, amp: 0.5, rgb, then: last };
    const spiral = { fx: 'glow', pattern: 'spiral', reach: 6 * w, speed: 1.2, dur: 4, pitch: 9, amp: 0.6, rgb: hot, then: level ? wave : null };
    return { fx: 'fade', pattern: 'radial', reach: 4 * w, speed: 1, dur: 3, amp: 0.9, rgb: hot, then: spiral };
  }

  function createField(w, h, rnd) {
    rnd = rnd || Math.random;
    const f = { W: 0, H: 0, slots: [], map: null, islands: [] };
    const feat = { terrain: true, signs: true, life: true, walkers: true, channels: true, pulses: true, sediment: true, ripples: true, effects: true, combo: true, growth: true };
    let chanCells = [];
    let S, E, Scar, R, G, B, Live, O, S2, E2, R2, G2, B2, L2, O2;
    let Cond, Fert, Die, Leak, Base, Wall;
    let Trail, TrailC;                          // P3: trail strength and colour (packed rgb) per cell
    const walkers = [];
    let Chan;                                   // P4: 1 on a channel cell
    let Sed;                                    // P5: sediment, 0..1
    let Fx, FxC;                                // the effect pass: strength 0..1 and colour (packed rgb) this frame
    const runs = []; let fxLit = [];            // running effects (f.play), the cells they lit this frame
    let Gro, GroC;                              // growth: the day's tree, strength 0..1 and colour (packed rgb)
    const pulses = [];
    let fileCell = [], fileBox = [], importers = [];
    let focus = null;                           // the framed building: [x0, y0, x1, y1] in cells          // per island: building -> its centre cell, building -> who imports it
    let frame = 0;

    f.resize = function (w2, h2) {
      f.W = w2; f.H = h2; const n = w2 * h2;
      S = new Uint8Array(n); E = new Float32Array(n); Scar = new Float32Array(n);
      R = new Float32Array(n); G = new Float32Array(n); B = new Float32Array(n); Live = new Uint8Array(n); O = new Uint8Array(n);
      S2 = new Uint8Array(n); E2 = new Float32Array(n); R2 = new Float32Array(n); G2 = new Float32Array(n); B2 = new Float32Array(n);
      L2 = new Uint8Array(n); O2 = new Uint8Array(n);
      Cond = new Float32Array(n); Fert = new Float32Array(n); Die = new Float32Array(n); Leak = new Float32Array(n);
      Base = new Uint8Array(n * 3); Wall = new Uint8Array(n);
      Trail = new Float32Array(n); TrailC = new Uint32Array(n); Chan = new Uint8Array(n); pulses.length = 0; Sed = new Float32Array(n);
      Fx = new Float32Array(n); FxC = new Uint32Array(n); runs.length = 0; fxLit = [];
      Gro = new Float32Array(n); GroC = new Uint32Array(n);
      for (const w of walkers) { w.x = Math.min(w.x, w2 - 1); w.y = Math.min(w.y, h2 - 1); w.tx = Math.min(w.tx, w2 - 1); w.ty = Math.min(w.ty, h2 - 1); }
      for (let i = 0; i < n; i++) S[i] = (rnd() * N_STATES) | 0;
      terrain();
      growRaster();
    };

    // ---- growth (LIVING-CODE): the day's bonsai. One branch grows for every commit, one twig for every hour a source
    // was active, so the picture of a day shows how much was done. The tree is built only from its items
    // ([t, source id, 'c' commit | 'h' active hour], each counted once), in time order and from hashes, so the console,
    // the phone and a replay grow the same tree from the same items. A new day presses the old tree into the sediment.
    const grow = { items: [], keys: new Set(), day: null, commits: 0, hours: 0 };
    const dayOf = (t) => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
    function growPress() {
      if (feat.sediment && Gro) for (let i = 0, n = f.W * f.H; i < n; i++) if (Gro[i] > 0) Sed[i] = Math.min(1, Sed[i] + 0.5 * Gro[i]);
      grow.items = []; grow.keys.clear(); grow.commits = 0; grow.hours = 0;
    }
    // add items; returns those that were new (an item of a day already pressed is dropped)
    f.addGrowth = function (items) {
      const out = [];
      const list = (items || []).filter((it) => Array.isArray(it) && isFinite(it[0]) && (it[2] === 'c' || it[2] === 'h')).slice().sort((a, b) => a[0] - b[0]);
      for (const it of list) {
        const key = it[2] === 'h' ? 'h|' + it[1] + '|' + Math.floor(it[0] / 3600000) : 'c|' + it[1] + '|' + it[0];
        if (grow.keys.has(key)) continue;
        const d = dayOf(it[0]);
        if (grow.day != null && d < grow.day) continue;
        if (grow.day != null && d > grow.day) growPress();
        grow.day = d; grow.keys.add(key);
        const item = [it[0], String(it[1]), it[2]]; grow.items.push(item); out.push(item);
        if (it[2] === 'c') grow.commits++; else grow.hours++;
      }
      if (out.length) growRaster();
      return out;
    };
    f.growItems = () => grow.items.map((it) => it.slice());
    f.growStats = () => ({ day: grow.day, commits: grow.commits, hours: grow.hours });
    f.growAt = (i) => Gro[i];
    function growRaster() {
      if (!Gro) return;
      Gro.fill(0);
      if (!feat.growth || !grow.items.length) return;
      const its = grow.items.slice().sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0) || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0));
      // the tree in its own units, y up from the root: the trunk grows with the day, branches and twigs hang on it
      const trunkH = 3 + grow.commits * 1.1 + grow.hours * 0.35;
      const trunkX = (y) => 0.7 * Math.sin(y * 0.33);
      const segs = [], tips = [], leaves = [];
      for (let y = 0; y < trunkH; y += 1) segs.push([trunkX(y), y, trunkX(Math.min(trunkH, y + 1)), Math.min(trunkH, y + 1), 0, 0]);
      const clampA = (a) => Math.max(0.12 * Math.PI, Math.min(0.88 * Math.PI, a));
      its.forEach((it, k) => {
        const h = hash(it[1] + '|' + it[0] + '|' + it[2]);
        const r1 = (h & 1023) / 1023, r2 = ((h >>> 10) & 1023) / 1023, r3 = ((h >>> 20) & 1023) / 1023;
        const hue = hash(it[1]) % 360, side = k % 2 ? 1 : -1;
        let ax, ay, base, parent = null;
        if (it[2] === 'c') {
          if (tips.length && r3 < 0.33) parent = tips[Math.floor(r1 * tips.length) % tips.length];
          if (parent) { ax = parent[0]; ay = parent[1]; base = parent[2]; }
          else { ay = trunkH * (0.3 + 0.62 * (k + 1) / its.length); ax = trunkX(ay); base = Math.PI / 2; }
          const ang = clampA(base + side * (0.45 + 0.5 * r2)), len = (parent ? 2.5 : 4.5) + 3 * r1;
          const x1 = ax + Math.cos(ang) * len, y1 = ay + Math.sin(ang) * len;
          segs.push([ax, ay, x1, y1, 1, hue]); tips.push([x1, y1, ang]); leaves.push([x1, y1, hue]);
        } else {
          if (tips.length) parent = tips[Math.floor(r1 * tips.length) % tips.length];
          if (parent) { ax = parent[0]; ay = parent[1]; base = parent[2]; }
          else { ay = trunkH * (0.4 + 0.55 * r1); ax = trunkX(ay); base = Math.PI / 2; }
          const ang = clampA(base + side * (0.6 + 0.6 * r3)), len = 1.5 + 1.5 * r2;
          segs.push([ax, ay, ax + Math.cos(ang) * len, ay + Math.sin(ang) * len, 2, hue]);
        }
      });
      // fit: at most 60 % of the height and 40 % of the width, root at the bottom middle
      let x0 = 0, x1 = 0, y1 = 1;
      for (const s of segs) { x0 = Math.min(x0, s[0], s[2]); x1 = Math.max(x1, s[0], s[2]); y1 = Math.max(y1, s[1], s[3]); }
      const W = f.W, H = f.H;
      const sc = Math.max(0.2, Math.min(1.4, (H * 0.6) / y1, (W * 0.4) / Math.max(1, x1 - x0)));
      const rx = Math.round(W / 2 - (x0 + x1) / 2 * sc), ry = H - 2;
      const put = (x, y, v, rgb) => {
        x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return;
        const i = y * W + x; if (v >= Gro[i]) { Gro[i] = v; GroC[i] = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]; }
      };
      const BARK = [124, 88, 54];
      for (const [ax, ay, bx, by, lv, hue] of segs) {
        const v = lv === 0 ? 1 : lv === 1 ? 0.85 : 0.6;
        const rgb = lv === 0 ? BARK : hsv(hue, lv === 1 ? 0.5 : 0.4, lv === 1 ? 0.72 : 0.55);
        line(Math.round(rx + ax * sc), Math.round(ry - ay * sc), Math.round(rx + bx * sc), Math.round(ry - by * sc), (x, y) => {
          put(x, y, v, rgb); if (lv === 0 && sc >= 0.6) put(x + 1, y, v, BARK);
        });
      }
      for (const [lx, ly, hue] of leaves) { const c = hsv(hue, 0.75, 1); put(rx + lx * sc, ry - ly * sc, 1, c); }
    }

    // ---- the terrain from the map (or a plain field without one) ----
    function setCell(i, g) { Cond[i] = g[0]; Fert[i] = g[1]; Die[i] = g[2]; Leak[i] = g[3]; Base[i * 3] = g[4][0]; Base[i * 3 + 1] = g[4][1]; Base[i * 3 + 2] = g[4][2]; Wall[i] = 0; }
    function wallCell(i, level) { Cond[i] = 0.08; Fert[i] = 0; Die[i] = 4; Leak[i] = 0.99; const c = WALL[level]; Base[i * 3] = c[0]; Base[i * 3 + 1] = c[1]; Base[i * 3 + 2] = c[2]; Wall[i] = level + 1; }
    function terrain() {
      const W = f.W, H = f.H, n = W * H;
      f.islands = []; chanCells = []; if (Chan) Chan.fill(0);
      if (!f.map) { for (let i = 0; i < n; i++) { Cond[i] = 1; Fert[i] = 1; Die[i] = 1; Leak[i] = 0.993; Wall[i] = 0; } Base.fill(0); return; }
      for (let i = 0; i < n; i++) { Cond[i] = 0; Fert[i] = 0; Die[i] = 5; Leak[i] = 0.9; Wall[i] = 0; }   // the sea
      Base.fill(0);
      const isl = f.map.islands;
      const raw = isl.map((s) => Math.sqrt(Math.max(0, s.w || 0)));
      const total = raw.reduce((a, b) => a + b, 0) || 1;
      const items = isl.map((s, k) => ({ k, w: Math.max(raw[k], total * (s.kind === 'other' ? 0.05 : 0.04)) }));
      const rects = [];
      squarify(items, 1, 1, W - 2, H - 2, (it, x, y, w2, h2) => { rects[it.k] = { x: Math.round(x), y: Math.round(y), w: Math.max(3, Math.round(x + w2) - Math.round(x)), h: Math.max(3, Math.round(y + h2) - Math.round(y)) }; });
      isl.forEach((s, k) => {
        const r0 = rects[k]; if (!r0) return;
        const R0 = { x: r0.x + 1, y: r0.y + 1, w: Math.max(2, r0.w - 2), h: Math.max(2, r0.h - 2) };   // a cell of sea around each island
        f.islands[k] = R0;
        const cell = (x, y) => (x >= 0 && y >= 0 && x < W && y < H) ? y * W + x : -1;
        for (let y = R0.y; y < R0.y + R0.h; y++) for (let x = R0.x; x < R0.x + R0.w; x++) { const i = cell(x, y); if (i >= 0) setCell(i, GROUND.s); }
        const box = (r) => {
          const x0 = R0.x + Math.floor(r[0] * R0.w), y0 = R0.y + Math.floor(r[1] * R0.h);
          const x1 = Math.max(x0, R0.x + Math.ceil((r[0] + r[2]) * R0.w) - 1), y1 = Math.max(y0, R0.y + Math.ceil((r[1] + r[3]) * R0.h) - 1);
          return [x0, y0, x1, y1];
        };
        for (const fl of s.files || []) {
          const [x0, y0, x1, y1] = box(fl); const g = GROUND[fl[4]] || GROUND.x;
          for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = cell(x, y); if (i >= 0) setCell(i, g); }
        }
        // walls: districts (depth 1) and sub-districts (depth 2), a door in the middle of each side; the island's own edge has none
        const outline = (x0, y0, x1, y1, level, doors) => {
          const mx = (x0 + x1) >> 1, my = (y0 + y1) >> 1;
          for (let x = x0; x <= x1; x++) for (const y of [y0, y1]) { if (doors && Math.abs(x - mx) <= 1 && x1 - x0 > 4) continue; const i = cell(x, y); if (i >= 0) wallCell(i, level); }
          for (let y = y0; y <= y1; y++) for (const x of [x0, x1]) { if (doors && Math.abs(y - my) <= 1 && y1 - y0 > 4) continue; const i = cell(x, y); if (i >= 0) wallCell(i, level); }
        };
        for (const d of s.dirs || []) {
          if (d.d > 2) continue;
          const [x0, y0, x1, y1] = box(d.r);
          if (x1 - x0 < 3 || y1 - y0 < 3) continue;
          outline(x0, y0, x1, y1, d.d, true);
        }
        outline(R0.x - 1, R0.y - 1, R0.x + R0.w, R0.y + R0.h, 0, false);
        channels(s, k, R0, box, cell);
      });
      // the ground switched off: islands stay (for placement), their rules and colours go; the channels are drawn after
      if (!feat.terrain) { for (let i = 0; i < n; i++) { Cond[i] = 1; Fert[i] = 1; Die[i] = 1; Leak[i] = 0.993; Wall[i] = 0; } Base.fill(0); }
      if (feat.channels) for (const i of chanCells) {
        Chan[i] = 1;
        if (Wall[i]) Cond[i] = 0.7; else Cond[i] = Math.max(Cond[i], 1.4);
        Base[i * 3] = Math.max(Base[i * 3], 14); Base[i * 3 + 1] = Math.max(Base[i * 3 + 1], 30); Base[i * 3 + 2] = Math.max(Base[i * 3 + 2], 40);
      }
    }
    // P4: per island, the 40 strongest district-to-district import links as straight channels between district centres
    function line(x0, y0, x1, y1, fn) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let t = 0; t <= n; t++) fn(Math.round(x0 + (x1 - x0) * t / n), Math.round(y0 + (y1 - y0) * t / n));
    }
    function channels(s, k, R0, box, cell) {
      const files = s.files || [], links = s.links || [];
      fileBox[k] = files.map((fl) => box(fl));
      fileCell[k] = fileBox[k].map(([x0, y0, x1, y1]) => [(x0 + x1) >> 1, (y0 + y1) >> 1]);
      importers[k] = new Map();
      for (const [a, b] of links) { if (!importers[k].has(b)) importers[k].set(b, []); importers[k].get(b).push(a); }
      if (!links.length) return;
      const ds = (s.dirs || []).filter((d) => d.d <= 2).map((d) => ({ d, b: box(d.r) }));
      const home = (fi) => {                     // the deepest district (depth <= 2) around a building
        const [x, y] = fileCell[k][fi]; let best = -1, bd = 0;
        ds.forEach((o, j) => { const [x0, y0, x1, y1] = o.b; if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && o.d.d > bd) { bd = o.d.d; best = j; } });
        return best;
      };
      const homes = files.map((_, fi) => home(fi));
      const pair = new Map();
      for (const [a, b] of links) { const p = homes[a], q = homes[b]; if (p < 0 || q < 0 || p === q) continue; const key = p < q ? p + ',' + q : q + ',' + p; pair.set(key, (pair.get(key) || 0) + 1); }
      const top = [...pair.entries()].sort((x, y) => y[1] - x[1]).slice(0, 40);
      for (const [key] of top) {
        const [p, q] = key.split(',').map(Number);
        const c = (o) => [(o.b[0] + o.b[2]) >> 1, (o.b[1] + o.b[3]) >> 1];
        const [ax, ay] = c(ds[p]), [bx, by] = c(ds[q]);
        line(ax, ay, bx, by, (x, y) => {
          const i = cell(x, y); if (i >= 0) chanCells.push(i);
        });
      }
    }
    function pulseFrom(pos) {
      const k = pos.i, users = importers[k] && importers[k].get(pos.f);
      if (!users || !fileCell[k]) return;
      const [sx, sy] = fileCell[k][pos.f];
      for (const a of users.slice(0, 12)) {
        const [tx, ty] = fileCell[k][a];
        pulses.push({ sx, sy, tx, ty, t: 0, n: Math.max(Math.abs(tx - sx), Math.abs(ty - sy), 1) });
      }
      if (pulses.length > 200) pulses.splice(0, pulses.length - 200);
    }
    f.pulses = () => pulses;
    // frame a building ({i, f}) or nothing (null)
    f.setFocus = function (p) { const b = p && fileBox[p.i] && fileBox[p.i][p.f]; focus = b ? [b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1] : null; };
    f.focus = () => focus;

    // ---- P5 ----
    // switch a feature of the field on or off (ids in TOGGLES with whose 'field'); what it left behind goes with it
    f.feature = (id) => feat[id] !== false;
    f.setFeature = function (id, on) {
      if (!(id in feat) || feat[id] === !!on) return;
      feat[id] = !!on;
      if (id === 'terrain' || id === 'channels') terrain();
      if (id === 'life' && !on) O.fill(0);
      if (id === 'walkers' && !on) { walkers.length = 0; Trail.fill(0); walkAt = null; }
      if (id === 'pulses' && !on) pulses.length = 0;
      if (id === 'sediment' && !on) Sed.fill(0);
      if ((id === 'ripples' || id === 'effects' || id === 'combo') && !on) {
        for (let k = runs.length - 1; k >= 0; k--) { const t = runs[k].tag; if (id === 'ripples' ? t === 'ripple' : id === 'combo' ? t === 'combo' : t !== 'ripple' && t !== 'combo') runs.splice(k, 1); }
        Fx.fill(0); fxLit = []; fxStep(false);
      }
      if (id === 'growth') growRaster();
    };
    f.settle = function () { if (!feat.sediment) return; for (let i = 0, n = f.W * f.H; i < n; i++) if (Live[i] || O[i]) Sed[i] = Math.min(1, Sed[i] + 0.3); };
    // a cell -> {i, u, v} on the map (null in the sea or without a map)
    f.posAt = function (x, y) {
      if (!f.map) return null;
      for (let k = 0; k < f.islands.length; k++) {
        const R0 = f.islands[k];
        if (R0 && x >= R0.x && y >= R0.y && x < R0.x + R0.w && y < R0.y + R0.h) return { i: k, u: (x - R0.x + 0.5) / R0.w, v: (y - R0.y + 0.5) / R0.h };
      }
      return null;
    };
    // the island's name and the deepest district around a place: {island, dir, r} (dir '' without names)
    f.whereAt = function (pos) {
      if (!f.map || !pos || !f.map.islands[pos.i]) return null;
      const s = f.map.islands[pos.i];
      let best = null;
      for (const d of s.dirs || []) if (pos.u >= d.r[0] && pos.u <= d.r[0] + d.r[2] && pos.v >= d.r[1] && pos.v <= d.r[1] + d.r[3] && (!best || d.d > best.d)) best = d;
      return { island: s.name || '', dir: best ? best.p : '', r: best ? best.r : [0, 0, 1, 1] };
    };
    f.setMap = function (map) { f.map = map && Array.isArray(map.islands) && map.islands.length ? map : null; terrain(); O.fill(0); };

    // labels to draw on top: islands, then the districts big enough to carry their name
    f.labels = function () {
      const out = [];
      if (!f.map) return out;
      f.map.islands.forEach((s, k) => {
        const R0 = f.islands[k]; if (!R0 || !s.name) return;
        out.push({ x: R0.x, y: R0.y, w: R0.w, text: s.name, level: 0 });
        for (const d of s.dirs || []) {
          if (d.d !== 1 || !d.p) continue;
          const x0 = R0.x + Math.floor(d.r[0] * R0.w), y0 = R0.y + Math.floor(d.r[1] * R0.h), ww = Math.floor(d.r[2] * R0.w), hh = Math.floor(d.r[3] * R0.h);
          const name = d.p.split('/').pop();
          if (ww >= name.length + 2 && hh >= 6) out.push({ x: x0 + 1, y: y0 + 2, w: ww - 2, text: name, level: 1 });
        }
      });
      return out;
    };

    f.slotOf = function (l) {
      const slots = f.slots;
      let k = slots.indexOf(l); if (k >= 0) return k;
      if (slots.length < MAX_SLOTS) k = slots.length;
      else { k = 0; for (let i = 1; i < slots.length; i++) if ((slots[i].last || 0) < (slots[k].last || 0)) k = i; }
      slots[k] = l; l.hue = (k * 360 / MAX_SLOTS + 20) % 360;
      return k;
    };

    // where an event lands: pos {i, u, v} on the map, or a number (a hash) for the plain field's columns
    function spot(lane, pos) {
      const W = f.W, H = f.H;
      const slot = f.slotOf(lane);
      // an exact cell {x, y} (the devline chronicle, chronicle.js, places its own nodes)
      if (pos && typeof pos === 'object' && typeof pos.x === 'number') return [Math.max(0, Math.min(W - 1, Math.round(pos.x))), Math.max(0, Math.min(H - 1, Math.round(pos.y)))];
      if (pos && typeof pos === 'object' && f.map && f.islands[pos.i]) {
        const R0 = f.islands[pos.i];
        return [R0.x + Math.min(R0.w - 1, Math.floor(pos.u * R0.w)), R0.y + Math.min(R0.h - 1, Math.floor(pos.v * R0.h))];
      }
      const hh = (typeof pos === 'number' ? pos : pos && typeof pos === 'object' ? hash(pos.i + ',' + pos.u + ',' + pos.v) : hash(String(pos))) >>> 0;
      const n = Math.max(1, f.slots.length); const lw = W / n;
      return [Math.floor(slot * lw + lw * 0.15 + (hh % 1000) / 1000 * lw * 0.7), Math.floor(((hh >>> 10) % 1000) / 1000 * H)];
    }
    function plantLife(cx, cy, code) {
      const W = f.W, H = f.H, pat = LIFE[code];
      const tries = [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [4, 4], [-4, -4], [4, -4], [-4, 4]];
      for (const [ox, oy] of tries) {
        const x = cx + ox, y = cy + oy;
        let free = true;
        for (let dy = -2; dy <= 3 && free; dy++) for (let dx = -2; dx <= 3 && free; dx++) {
          const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) { free = false; break; }
          const i = yy * W + xx; if (O[i] || Wall[i] || (f.map && Cond[i] === 0)) free = false;
        }
        if (!free) continue;
        for (const [dx, dy] of pat) O[(y + dy) * W + (x + dx)] = code;
        return true;
      }
      return false;
    }
    f.inject = function (lane, kind, pos) {
      const W = f.W, H = f.H;
      let [shape, en, spore, sc, hr, he, life] = KIND[kind] || KIND.tool;
      if (!feat.signs) { shape = 'dot'; hr = Math.max(1, Math.min(hr, 2)); he = he || 0.3; }    // no signs: every event a plain blot
      if (!feat.life) life = 0;
      const [cx, cy] = spot(lane, pos);
      const [lr, lg, lb] = hsv(lane.hue, 0.75, 1);
      const touch = (x, y, e, sp, scar) => {
        if (x < 0 || y < 0 || x >= W || y >= H) return;
        const i = y * W + x;
        if (f.map && Cond[i] === 0) return;                         // nothing lands in the sea
        E[i] += e * (1 - E[i]) * 0.6;
        if (sp && !Wall[i] && rnd() < sp) { Live[i] = 1; R[i] = clampC(lr + mutate(rnd)); G[i] = clampC(lg + mutate(rnd)); B[i] = clampC(lb + mutate(rnd)); S[i] = (rnd() * N_STATES) | 0; }
        if (scar) Scar[i] = Math.min(1, Scar[i] + scar);
      };
      if (hr) for (let dy = -hr; dy <= hr; dy++) for (let dx = -hr; dx <= hr; dx++) if (dx * dx + dy * dy <= hr * hr + 1) touch(cx + dx, cy + dy, he, life ? spore * 0.5 : 0, 0);
      for (const [dx, dy] of SHAPE[shape]) touch(cx + dx, cy + dy, en, spore, sc);
      if (life) plantLife(cx, cy, life);
      if (feat.walkers) walkTo(lane, cx, cy, [lr, lg, lb]);
      // the combo streak (idea from power-mode's combo counter, own code): every event adds 1, the streak halves every
      // COMBO.half frames without one. The limits hold whatever the switch: at most maxConcurrent effects of one source
      // run at once, and in a fast streak only every everyNth event plays its effect.
      const was = comboOf(lane);
      lane.combo = was + 1; lane.comboAt = frame; lane.comboN = (lane.comboN || 0) + 1;
      const mine = runs.reduce((n, r) => n + (r.lane === lane && !r.chain ? 1 : 0), 0);
      const quiet = mine >= COMBO.maxConcurrent || (lane.combo >= COMBO.fastAt && lane.comboN % COMBO.everyNth !== 0);
      const boost = feat.combo ? 1 + Math.min(0.6, Math.log2(lane.combo) / 8) : 1;
      if (feat.combo) {
        const lvl = COMBO.burst.findIndex((m) => was < m && lane.combo >= m);
        if (lvl >= 0) f.play(comboBurst(lvl, [lr, lg, lb]), cx, cy, 'combo', lane);
      }
      if (quiet) { /* the sign and the energy above still land */ }
      else if (feat.ripples) {
        const big = RIPPLE[kind] || RIPPLE.tool;
        const rgb = kind === 'fail' || kind === 'error' ? [230, 50, 40] : kind === 'commit' || kind === 'pass' ? [240, 230, 170] : [lr, lg, lb];
        f.play({ fx: 'ring', pattern: 'radial', speed: RIP_SPEED, dur: 2 / RIP_SPEED, reach: big[0] * RIP_SPEED, life: big[0], amp: Math.min(1, big[1] * boost), rgb }, cx, cy, 'ripple', lane);
      }
      if (!quiet && feat.effects && FX_KIND[kind]) f.play(FX_KIND[kind], cx, cy, kind, lane);
      if (feat.pulses && kind === 'edit' && pos && typeof pos === 'object' && pos.f != null && f.map) pulseFrom(pos);
    };

    // ---- the effect pass (idea from tachyonfx: effects run over the finished picture, a spatial pattern decides when
    // each cell starts; own code). An effect is a spec: a leaf { fx, pattern, reach, speed, dur, life, amp, rgb } or a
    // list { par: [...] } (together), { seq: [...] } (one after another), { delay: n } (wait n frames; with fx: then run).
    // f.play compiles it into leaves with start frames; every frame each running leaf lights the cells its pattern has
    // reached (a cell is lit for dur frames from its start), the strongest wins a cell, and frame() blends them over the
    // picture as its last step. The sea stops them. They only colour: energy and life are never touched.
    // Ripples (switch r) are radial rings on it; the patterned effects of FX_KIND (switch e) ride on it too.
    const RIPPLE = { commit: [34, 0.7], pass: [28, 0.6], start: [22, 0.45], git: [22, 0.45], fail: [26, 0.75], error: [14, 0.5], edit: [14, 0.4],
      cmd: [10, 0.3], spawn: [12, 0.35], tool: [7, 0.22], text: [7, 0.2], read: [5, 0.15], think: [4, 0.12], wait: [6, 0.15] };
    const RIP_SPEED = 0.8;                      // cells a frame
    const MAX_RUNS = 48, MAX_RIPPLES = 24;
    f.play = function (spec, x, y, tag, lane) {
      const leaves = [], len = fxCompile(spec, 0, leaves);
      if (!leaves.length && !len) return null;
      const r = { x, y, t: 0, len, leaves, tag: tag || '', spec, lane: lane || null, depth: 0 };
      runs.push(r);
      if (tag === 'ripple') { const rp = runs.filter((q) => q.tag === 'ripple'); if (rp.length > MAX_RIPPLES) runs.splice(runs.indexOf(rp[0]), 1); }
      if (runs.length > MAX_RUNS) runs.splice(0, runs.length - MAX_RUNS);
      return r;
    };
    // chains: a run that ends fires its completion event (f.onFxDone listeners); a spec with then starts the next
    // effect from it - a spec (same place), or a function (run) -> spec or { spec, x, y } - at most CHAIN_MAX deep
    const CHAIN_MAX = 8, doneFns = [];
    f.onFxDone = (fn) => { doneFns.push(fn); };
    function fxDone(list) {
      for (const r of list) {
        for (const fn of doneFns) fn(r);
        let nx = r.spec && r.spec.then;
        if (typeof nx === 'function') nx = nx(r);
        if (!nx || r.depth >= CHAIN_MAX) continue;
        const o = nx.spec ? nx : { spec: nx };
        if (!feat.effects && r.tag !== 'ripple' && r.tag !== 'combo') continue;
        if (r.tag === 'combo' && !feat.combo) continue;
        const q = f.play(o.spec, o.x == null ? r.x : Math.max(0, Math.min(f.W - 1, o.x)), o.y == null ? r.y : Math.max(0, Math.min(f.H - 1, o.y)), r.tag, r.lane);
        if (q) { q.depth = r.depth + 1; q.chain = true; }
      }
    }
    function fxStep(advance) {
      for (const i of fxLit) Fx[i] = 0;
      fxLit = [];
      const done = [];
      const W = f.W, H = f.H;
      for (let k = runs.length - 1; k >= 0; k--) {
        const r = runs[k];
        if (advance !== false && ++r.t > r.len) { runs.splice(k, 1); done.push(r); continue; }
        for (const lf of r.leaves) {
          const lt = r.t - 1 - lf.at; if (lt < 0 || lt >= lf.len) continue;     // the leaf's own frame, 0 on its first
          const a0 = lf.amp * Math.pow(1 - lt / lf.len, 1.5); if (a0 < 0.01) continue;
          const delay = FX_PATTERN[lf.pattern] || FX_PATTERN.radial, shade = FX_SHADE[lf.fx] || FX_SHADE.glow;
          const R = Math.ceil(lf.pattern === 'radial' ? Math.min(lf.reach, lt * lf.speed + 1) : lf.reach);
          for (let y = Math.max(0, r.y - R); y <= Math.min(H - 1, r.y + R); y++) for (let x = Math.max(0, r.x - R); x <= Math.min(W - 1, r.x + R); x++) {
            const i = y * W + x;
            if (f.map && Cond[i] === 0) continue;                           // the sea stops it
            const p = (lt - delay(x - r.x, y - r.y, lf)) / lf.dur;
            if (p < 0 || p >= 1) continue;
            const v = shade(p, i) * a0;
            if (v > Fx[i]) { if (!Fx[i]) fxLit.push(i); Fx[i] = v; FxC[i] = lf.c; }
          }
        }
      }
      if (done.length) fxDone(done);
    }
    f.runs = () => runs;
    // a source's streak now (decayed to this frame), 0 below the first burst level
    f.combo = (lane) => { const c = comboOf(lane); return c >= COMBO.burst[0] ? c : 0; };
    function comboOf(lane) { return lane && lane.combo ? lane.combo * Math.pow(0.5, (frame - (lane.comboAt || 0)) / COMBO.half) : 0; }
    f.ripples = () => runs.filter((r) => r.tag === 'ripple');
    f.rippleAt = (i) => Fx[i];
    f.fxAt = (i) => Fx[i];
    f.fxLit = () => fxLit;

    // ---- P3: walkers ----
    const WALK_EVERY = 2;                       // a step every 2nd frame (5 cells a second at 10 fps)
    const IDLE_DIM = 600, IDLE_GONE = 6000;     // frames: dims after a minute without events, leaves after ten
    function walkTo(lane, x, y, rgb) {
      let w = walkers.find((v) => v.lane === lane);
      if (!w) { w = { lane, x, y, tx: x, ty: y, idle: 0, wait: 0, v: 0, acc: 0 }; walkers.push(w); }
      w.tx = x; w.ty = y; w.idle = 0; w.rgb = rgb;
    }
    const blocked = (i) => Wall[i] || (f.map && Cond[i] === 0);
    // spring-damper speed (idea from smear-cursor.nvim, own code): the speed is pulled towards one that grows with the
    // distance left (far: up to 4 cells a tick, near: half a cell), damped, so a walker eases off, runs and eases in;
    // at the target (the stop threshold) speed and carry are dropped. walkStep still picks each cell around the walls.
    const SPRING = 0.35, VMAX = 4;
    function walkSpring(w) {
      const d = Math.abs(w.tx - w.x) + Math.abs(w.ty - w.y);
      if (!d) { w.v = 0; w.acc = 0; return; }
      w.v = (w.v || 0) + (Math.min(VMAX, 0.5 + d * 0.08) - (w.v || 0)) * SPRING;
      w.acc = (w.acc || 0) + w.v;
      while (w.acc >= 1) { w.acc -= 1; walkStep(w); if (w.wait > 0 || (w.x === w.tx && w.y === w.ty)) { w.acc = 0; break; } }
    }
    f.walkSpring = walkSpring;
    function walkStep(w) {
      const W = f.W, H = f.H;
      if (w.wait > 0) { w.wait--; return; }
      if (w.x === w.tx && w.y === w.ty) return;
      const d0 = Math.abs(w.tx - w.x) + Math.abs(w.ty - w.y);
      let best = null, bd = Infinity, wallBest = null, wd = Infinity;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const x = w.x + dx, y = w.y + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const d = Math.abs(w.tx - x) + Math.abs(w.ty - y) + (dx && dy ? 0.1 : 0) + rnd() * 0.2;
        if (blocked(y * W + x) && !(x === w.tx && y === w.ty)) { if (d < wd) { wd = d; wallBest = [x, y]; } }
        else if (d < bd) { bd = d; best = [x, y]; }
      }
      // rule: an open step that gets closer; else slide along the wall (an open step no farther) for a while, looking
      // for a door; else go through the wall, slowly (the crossing costs time)
      let step = best && bd < d0 ? best : null;
      if (!step && best && bd <= d0 + 1.3 && (w.slide = (w.slide || 0) + 1) < 24) step = best;
      if (!step && wallBest) { step = wallBest; w.wait = 3; w.slide = 0; }
      if (!step) return;
      if (best && step === best && bd < d0) w.slide = 0;
      w.x = step[0]; w.y = step[1];
      const i = w.y * W + w.x;
      Trail[i] = Math.min(1, Trail[i] + 0.6);
      TrailC[i] = (w.rgb[0] << 16) | (w.rgb[1] << 8) | w.rgb[2];
      E[i] += 0.05 * (1 - E[i]);
    }
    f.walkers = () => walkers;

    function lifeStep() {
      const W = f.W, H = f.H;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        let n = 0, code = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const xx = (x + dx + W) % W, yy = (y + dy + H) % H, k = yy * W + xx;
          if (O[k]) { n++; code = code || O[k]; }
        }
        let o = O[i];
        if (o) o = (n === 2 || n === 3) && rnd() > 0.0003 ? o : 0;      // Conway's survival, plus slow wear
        else o = n === 3 && !Wall[i] && Fert[i] > 0 ? code : 0;           // a birth needs open ground
        O2[i] = o;
      }
      [O, O2] = [O2, O];
    }

    f.step = function () {
      const W = f.W, H = f.H;
      for (let y = 0; y < H; y++) {
        const ym = ((y - 1 + H) % H) * W, y0 = y * W, yp = ((y + 1) % H) * W;
        for (let x = 0; x < W; x++) {
          const xm = (x - 1 + W) % W, xp = (x + 1) % W, i = y0 + x;
          const nb = [ym + xm, ym + x, ym + xp, y0 + xm, y0 + xp, yp + xm, yp + x, yp + xp];
          const e = E[i], ci = Cond[i];
          let flow = 0, ahead = 0, live = 0, pr = 0, pg = 0, pb = 0; const nxt = (S[i] + 1) % N_STATES;
          for (const k of nb) {
            flow += Cond[k] * (E[k] - e);
            if (S[k] === nxt) ahead++;
            if (Live[k] && !Wall[k]) { live++; pr += R[k]; pg += G[k]; pb += B[k]; }
          }
          E2[i] = Math.max(0, (e + 0.45 * ci * flow / 8) * Leak[i]);
          S2[i] = (e > 0.06 && ahead >= 1 && rnd() < e * 1.6) ? nxt : S[i];
          if (Live[i]) {
            const dies = (e < 0.03 && rnd() < 0.02 * Die[i]) || (Die[i] > 1 && rnd() < 0.0015 * (Die[i] - 1));
            L2[i] = dies ? 0 : 1; R2[i] = R[i]; G2[i] = G[i]; B2[i] = B[i];
          } else if (live && e > 0.05 && Fert[i] > 0 && rnd() < 0.09 * Math.min(1, e * 2) * Fert[i]) {
            L2[i] = 1; R2[i] = clampC(pr / live + mutate(rnd)); G2[i] = clampC(pg / live + mutate(rnd)); B2[i] = clampC(pb / live + mutate(rnd));
          } else { L2[i] = 0; }
          Scar[i] *= 0.9993;
        }
      }
      [S, S2] = [S2, S]; [E, E2] = [E2, E]; [R, R2] = [R2, R]; [G, G2] = [G2, G]; [B, B2] = [B2, B]; [Live, L2] = [L2, Live];
      if (++frame % LIFE_EVERY === 0 && feat.life) lifeStep();
      for (let i = 0, n = W * H; i < n; i++) if (Trail[i] > 0.004) Trail[i] *= 0.9985; else Trail[i] = 0;
      for (let k = walkers.length - 1; k >= 0; k--) {
        const w = walkers[k];
        if (++w.idle > IDLE_GONE) { walkers.splice(k, 1); continue; }
        if (frame % WALK_EVERY === 0) walkSpring(w);
      }
      for (let k = pulses.length - 1; k >= 0; k--) {          // a pulse runs a cell a frame and wakes what it reaches
        const p = pulses[k];
        p.t++;
        const x = Math.round(p.sx + (p.tx - p.sx) * p.t / p.n), y = Math.round(p.sy + (p.ty - p.sy) * p.t / p.n);
        if (x >= 0 && y >= 0 && x < W && y < H) { const i = y * W + x; E[i] += 0.12 * (1 - E[i]); }
        if (p.t >= p.n) {
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = p.tx + dx, yy = p.ty + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) { const i = yy * W + xx; E[i] += 0.4 * (1 - E[i]); } }
          pulses.splice(k, 1);
        }
      }
      if (runs.length || fxLit.length) fxStep();
      walkAt = null;
    };

    // colour of pixel i as [r, g, b], quantised to 5 bits a channel (fewer redraws in a terminal)
    let walkAt = null;
    const PULSE = { pulse: true, idle: 0, rgb: [140, 230, 255] };                          // cell -> walker, rebuilt once a frame
    function walkerAt(i) {
      if (!walkAt) {
        walkAt = new Map();
        for (const p of pulses) walkAt.set(Math.round(p.sy + (p.ty - p.sy) * p.t / p.n) * f.W + Math.round(p.sx + (p.tx - p.sx) * p.t / p.n), PULSE);
        for (const w of walkers) walkAt.set(w.y * f.W + w.x, w);
      }
      return walkAt.get(i);
    }
    // the picture before the effect pass; the focus frame, walkers and pulses stay on top (marked over)
    const OVER = (c) => { c.over = true; return c; };
    function baseAt(i) {
      if (focus && (frame >> 3) % 2 === 0) {
        const x = i % f.W, y = (i / f.W) | 0, [x0, y0, x1, y1] = focus;
        if ((x === x0 || x === x1) && y >= y0 && y <= y1 || (y === y0 || y === y1) && x >= x0 && x <= x1) return OVER([248, 248, 248]);
      }
      const wk = walkers.length || pulses.length ? walkerAt(i) : null;
      if (wk && wk.pulse) return OVER([136, 232, 248]);
      if (wk) { const v = wk.idle > IDLE_DIM ? 0.55 : 1; return OVER([Math.round(Math.min(255, wk.rgb[0] * 0.5 + 128) * v) & 0xf8, Math.round(Math.min(255, wk.rgb[1] * 0.5 + 128) * v) & 0xf8, Math.round(Math.min(255, wk.rgb[2] * 0.5 + 128) * v) & 0xf8]); }
      const e = E[i], sc = Scar[i];
      let r, g, b;
      if (O[i]) { const c = LIFE_RGB[O[i]] || LIFE_RGB[1]; r = c[0]; g = c[1]; b = c[2]; }
      else if (Live[i]) {
        const v = 0.18 + 0.82 * Math.pow(Math.min(1, e * 1.5), 0.5) * (0.8 + 0.2 * Math.sin(S[i] * Math.PI * 2 / N_STATES));
        r = R[i] * v; g = G[i] * v; b = B[i] * v;
      } else {
        const v = Math.min(40, e * 60);                                // energy with nothing living on it: a faint haze
        r = Math.max(Base[i * 3], v); g = Math.max(Base[i * 3 + 1], v); b = Math.max(Base[i * 3 + 2], v);
      }
      const tr = Trail[i];
      if (tr > 0.01 && !O[i] && !Live[i]) { const c = TrailC[i], a = Math.min(0.55, tr * 0.55); r = r * (1 - a) + ((c >> 16) & 255) * a; g = g * (1 - a) + ((c >> 8) & 255) * a; b = b * (1 - a) + (c & 255) * a; }
      const sd = Sed[i];
      if (sd > 0.01 && !Live[i] && !O[i]) { const v = sd * 14; r += v; g += v; b += v * 1.2; }
      const gr = Gro[i];
      if (gr > 0 && !Live[i] && !O[i]) { const c = GroC[i], a = 0.8 * gr; r = r * (1 - a) + ((c >> 16) & 255) * a; g = g * (1 - a) + ((c >> 8) & 255) * a; b = b * (1 - a) + (c & 255) * a; }
      if (sc > 0.02 && !O[i]) { r = r * (1 - sc) + 200 * sc; g = g * (1 - sc); b = b * (1 - sc) + 20 * sc; }
      return [Math.round(r) & 0xf8, Math.round(g) & 0xf8, Math.round(b) & 0xf8];
    }
    // one cell of the effect pass: blend the cell's effect colour over it
    function fxBlend(c, i) {
      const a = Fx[i]; if (a <= 0.01 || c.over) return c;
      const k = FxC[i];
      return [Math.round(c[0] * (1 - a) + ((k >> 16) & 255) * a) & 0xf8, Math.round(c[1] * (1 - a) + ((k >> 8) & 255) * a) & 0xf8, Math.round(c[2] * (1 - a) + (k & 255) * a) & 0xf8];
    }
    f.colorAt = (i) => fxBlend(baseAt(i), i);
    // the finished picture into buf (W x H x 3 bytes): the cells, then the effect pass over the cells it lit, as the last
    // step before a screen diffs and flushes it
    let overBits = new Uint8Array(0);
    f.frame = function (buf) {
      const n = f.W * f.H;
      if (!buf || buf.length !== n * 3) buf = new Uint8Array(n * 3);
      if (overBits.length !== n) overBits = new Uint8Array(n);
      for (let i = 0; i < n; i++) { const c = baseAt(i); buf[i * 3] = c[0]; buf[i * 3 + 1] = c[1]; buf[i * 3 + 2] = c[2]; overBits[i] = c.over ? 1 : 0; }
      for (const i of fxLit) {
        if (overBits[i]) continue;
        const c = fxBlend([buf[i * 3], buf[i * 3 + 1], buf[i * 3 + 2]], i); buf[i * 3] = c[0]; buf[i * 3 + 1] = c[1]; buf[i * 3 + 2] = c[2];
      }
      return buf;
    };
    let pbuf = null;
    f.paint = function (rgba) {
      pbuf = f.frame(pbuf);
      for (let i = 0, n = f.W * f.H; i < n; i++) { rgba[i * 4] = pbuf[i * 3]; rgba[i * 4 + 1] = pbuf[i * 3 + 1]; rgba[i * 4 + 2] = pbuf[i * 3 + 2]; rgba[i * 4 + 3] = 255; }
    };
    f.asciiAt = function (i) {
      if ((walkers.length || pulses.length) && walkerAt(i)) return walkerAt(i).pulse ? '*' : '@';
      if (O[i]) return O[i] === 2 ? 'O' : O[i] === 3 ? '~' : '#';
      if (Scar[i] > 0.2 && Scar[i] > E[i]) return 'x';
      if (Live[i]) return RAMP[Math.min(RAMP.length - 1, 2 + Math.floor(Math.min(1, E[i] * 1.5) * (RAMP.length - 3)))];
      if (Gro[i] > 0) return Gro[i] >= 1 ? 'Y' : 'y';
      if (Wall[i]) return Wall[i] === 1 ? '|' : ':';
      if (f.map && Cond[i] === 0) return ' ';
      if (Trail[i] > 0.15) return ',';
      if (Chan[i]) return '=';
      return E[i] > 0.1 ? '.' : ' ';
    };
    f.lifeCount = function () { let n = 0; for (let i = 0; i < f.W * f.H; i++) if (O[i]) n++; return n; };
    f.resize(w, h);
    return f;
  }

  // ---- the reader (P5): shared by the terminal and the phone ----
  const KIND_HU = { edit: 'szerkeszt\u00e9s', read: 'olvas\u00e1s', cmd: 'parancs', spawn: 'seg\u00e9d indul', think: 'gondolkodik', text: 'v\u00e1laszol',
    tool: 'eszk\u00f6z', start: 'r\u00e9sz indul', git: 'git', pass: 'r\u00e9sz k\u00e9sz', commit: 'commit', error: 'hiba', fail: 'r\u00e9sz elbukott', wait: 'v\u00e1r' };
  const SIGN = { edit: '+', read: 'o', cmd: '>', spawn: 'o', start: '~', git: '~', pass: '\u25aa', commit: '\u2b21', error: 'x', fail: 'X', wait: 'o' };
  const CAPTION = new Set(['edit', 'read', 'cmd', 'spawn', 'start', 'git', 'pass', 'commit', 'error', 'fail', 'wait']);
  const SEISMO = ' \u2581\u2582\u2583\u2584\u2585\u2586\u2587\u2588';
  function createReader() {
    const mins = new Map(), recent = [];
    let cap = null, pending = null, capAt = 0;
    return {
      // t: event time (ms); where: a short place name for the caption; pos: {i, u, v} or null
      note(t, lane, kind, where, pos) {
        const m = Math.floor(t / 60000);
        let b = mins.get(m); if (!b) { b = { n: 0, by: {} }; mins.set(m, b); if (mins.size > 300) mins.delete(mins.keys().next().value); }
        b.n++; b.by[lane.hue] = (b.by[lane.hue] || 0) + 1;
        const e = { t, lane, kind, where: where || '', pos: pos || null };
        recent.push(e); if (recent.length > 400) recent.shift();
        if (CAPTION.has(kind)) pending = e;
      },
      // the caption: the newest notable event, held for at least 3 s (wall clock) so it can be read
      caption(wall) { if (pending && (!cap || wall - capAt > 3000)) { cap = pending; pending = null; capAt = wall; } return cap; },
      // the last n minutes up to t: [{level 0..8, hue}], oldest first
      seismo(t, n) {
        const m0 = Math.floor(t / 60000), out = [];
        for (let m = m0 - n + 1; m <= m0; m++) {
          const b = mins.get(m);
          if (!b) { out.push({ level: 0, hue: null }); continue; }
          let hue = null, best = 0; for (const h in b.by) if (b.by[h] > best) { best = b.by[h]; hue = +h; }
          out.push({ level: Math.min(8, Math.ceil(Math.log2(b.n + 1) * 1.6)), hue });
        }
        return out;
      },
      // the newest k events inside a rectangle of island i
      near(i, r, k) {
        const out = [];
        for (let j = recent.length - 1; j >= 0 && out.length < k; j--) {
          const p = recent[j].pos;
          if (p && p.i === i && p.u >= r[0] && p.u <= r[0] + r[2] && p.v >= r[1] && p.v <= r[1] + r[3]) out.push(recent[j]);
        }
        return out;
      },
    };
  }

  return { COMBO, comboBurst, FX_PATTERN, FX_SHADE, FX_KIND, fxCompile, TOGGLES, brailleCell, createReader, KIND_HU, SIGN, SEISMO, createField, hash, hsv, KIND, N_STATES, MAX_SLOTS, RAMP, LEGEND, GROUND, GROUND_NAMES, LIFE_RGB };
}));
