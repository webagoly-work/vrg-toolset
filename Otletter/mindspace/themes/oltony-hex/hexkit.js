// MindSpace · Öltöny Hex kit: the geometry and the animated instruments of our own theme, as pure canvas drawing.
// No DOM, no state: every function takes a 2D context, a time t (seconds) and a colour set C (one of VARIANTS).
// The page gizmo (gizmos/hexfx.js) and the specimen both draw with it; Node tests load it with require().
// The language: black suit field, flat-top hexes, 60° chamfers, traces that turn at 120° and end in a dot,
// one live accent (cyan), amber asks, ember stops; motion = draw-on, data flow, live pulse, ambient ring, scan.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MindSpaceHexKit = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const TAU = Math.PI * 2, S60 = Math.sin(Math.PI / 3), K60 = 1 / Math.tan(Math.PI / 3);

  // The four faces of one skin (values from the Öltöny Hex foundations board; see theme.json for the tags)
  const VARIANTS = {
    suit:     { id: 'suit', bg: '#040405', deep: '#08080a', panel: '#0b0b0d', plate: '#121215', hair: '#1f1f23', line: '#2c2c32',
                trace: '#5a5a60', sheen: '#8d9297', fg: '#e9e7e2', fg2: '#9a9893', fg3: '#7f7d78', ivory: '#d8d2c4',
                live: '#7ed3df', ask: '#f0c24b', stop: '#ff5a3c', pass: '#8fd49a', scan: 0 },
    graphite: { id: 'graphite', bg: '#1d1e22', deep: '#18191c', panel: '#2a2b30', plate: '#313238', hair: '#26272c', line: '#3a3b42',
                trace: '#6a6d75', sheen: '#a4a7b0', fg: '#eceef2', fg2: '#a4a7b0', fg3: '#868993', ivory: '#f4f1ea',
                live: '#f4f1ea', ask: '#f0c24b', stop: '#ff5a3c', pass: '#8fd49a', scan: 0 },
    crt:      { id: 'crt', bg: '#050806', deep: '#040604', panel: '#07100a', plate: '#0b170f', hair: '#12261a', line: '#1d3a26',
                trace: '#2f6a40', sheen: '#6fbf83', fg: '#9cf2b0', fg2: '#6fbf83', fg3: '#4f8f5f', ivory: '#c8f8d2',
                live: '#9cf2b0', ask: '#f0c24b', stop: '#ff5a3c', pass: '#9cf2b0', scan: .38 },
    paper:    { id: 'paper', bg: '#eceae5', deep: '#e3e0d9', panel: '#fbfaf8', plate: '#f4f2ee', hair: '#d8d4cb', line: '#c6c2b9',
                trace: '#8d8a83', sheen: '#55534e', fg: '#111110', fg2: '#55534e', fg3: '#6b6862', ivory: '#3a3833',
                live: '#276a9e', ask: '#b8860b', stop: '#c8371f', pass: '#2f7d3f', scan: 0 },
  };
  const MOTION = { drawOn: .45, flow: 1.2, pulse: 1.6, ambient: 90, settle: .28, scan: 8, dash: [6, 18] };
  const GEOM = { hex: [24, 42, 64], cut: [14, 8], fillet: 6, cellScale: 1.45, ringScale: 1.75, reticle: 2.1 };

  // ---------------------------------------------------------------- colour and easing
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const hex2 = v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
  const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => hex2(v + (B[i] - v) * k)).join(''); };
  const rgba = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`; };
  const ease = k => { k = Math.max(0, Math.min(1, k)); return 1 - Math.pow(1 - k, 3); };   // ≈ cubic-bezier(.2,.7,.1,1)
  const clamp01 = k => Math.max(0, Math.min(1, k));
  // a body's own pair, quietened into the suit: the structure leans to the ink, the halo to the line colour
  const mute = (pair, C, k = .55) => [mix(pair[0], C.fg, k), mix(pair[1], C.line, .5)];
  // Raj in the suit: ink, ivory, sheen and one live speck in four
  const rajSkin = C => ({ cols: [C.fg, C.ivory, C.sheen, C.live], shape: 'dash', glow: C.id === 'crt' });

  // ---------------------------------------------------------------- geometry
  // flat-top hex: vertex 0 at 0°, then every 60° (y grows downwards, so vertices 4 and 5 make the top edge)
  function hexPts(cx, cy, r) { const P = []; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; P.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return P; }
  function hexPath(g, cx, cy, r) { const P = hexPts(cx, cy, r); g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < 6; i++) g.lineTo(P[i][0], P[i][1]); g.closePath(); }
  // a panel with its four corners cut (cut = [along x, along y], 14 × 8 on the board)
  function chamferPath(g, x, y, w, h, cx = 14, cy = 8) {
    g.moveTo(x + cx, y); g.lineTo(x + w - cx, y); g.lineTo(x + w, y + cy); g.lineTo(x + w, y + h - cy); g.lineTo(x + w - cx, y + h);
    g.lineTo(x + cx, y + h); g.lineTo(x, y + h - cy); g.lineTo(x, y + cy); g.closePath();
  }
  // A trace from a to b on the hex directions (0°, ±60°, ±120°, 180°): horizontal, one 60° run, horizontal, so both
  // turns are 120°. When the rise is too steep for that, two 60° runs meet (a single sharper turn, filleted).
  function route(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], sx = dx < 0 ? -1 : 1, run = Math.abs(dy) * K60;
    if (Math.abs(dy) < 1) return [a, b];
    if (Math.abs(dx) >= run) {
      const h = (Math.abs(dx) - run) / 2;
      return [a, [a[0] + sx * h, a[1]], [b[0] - sx * h, b[1]], b];
    }
    const L = Math.abs(dy) / S60, l1 = (L + 2 * Math.abs(dx)) / 2, sy = dy < 0 ? -1 : 1;   // l1 + l2 = L, (l1 - l2)/2 = |dx|
    return [a, [a[0] + sx * l1 * .5, a[1] + sy * l1 * S60], b];
  }
  function polyLen(P) { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; }
  function pointAt(P, u) {
    let need = polyLen(P) * clamp01(u);
    for (let i = 1; i < P.length; i++) {
      const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      if (need <= l || i === P.length - 1) { const k = l ? Math.min(1, need / l) : 0; return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; }
      need -= l;
    }
    return P[P.length - 1];
  }
  function tracePath(g, P, fillet = GEOM.fillet) {
    g.moveTo(P[0][0], P[0][1]);
    for (let i = 1; i < P.length - 1; i++) g.arcTo(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], fillet);
    g.lineTo(P[P.length - 1][0], P[P.length - 1][1]);
  }
  const twoWords = s => String(s || '').replace(/[«»"„”()]/g, '').trim().split(/\s+/).slice(0, 2).map(w => w.replace(/[.,;:!?…–-]+$/, '')).filter(Boolean).join(' ').toUpperCase();

  // ---------------------------------------------------------------- instruments
  // The field: a quiet flat-top lattice; every 8 s a scan ring runs out from (cx, cy) and lights the cells it crosses.
  const FIELD = new Map();
  function fieldCells(W, H, r) {
    const key = W + 'x' + H + 'r' + r; let F = FIELD.get(key); if (F) return F;
    const cells = [], dx = r * 1.5, dy = r * 2 * S60;
    for (let c = -1; c * dx < W + r * 2; c++) for (let k = -1; k * dy < H + r * 2; k++) cells.push([c * dx, k * dy + (c & 1 ? dy / 2 : 0)]);
    F = { cells, r }; if (FIELD.size > 8) FIELD.clear(); FIELD.set(key, F); return F;
  }
  function field(g, W, H, t, C, o = {}) {
    const r = o.r || GEOM.hex[1], F = fieldCells(W, H, r), a = o.alpha == null ? 1 : o.alpha;
    g.save(); g.lineWidth = 1;
    // the still lattice is drawn once per size and colour into an image, where the browser has OffscreenCanvas
    const OC = typeof OffscreenCanvas === 'function' ? OffscreenCanvas : null, dpr = o.dpr || 1, ck = C.hair + dpr;
    if (OC && F.img !== undefined && F.ck === ck) { g.globalAlpha = .9 * a; g.drawImage(F.img, 0, 0, W, H); g.globalAlpha = 1; }
    else if (OC) {
      const c = new OC(Math.ceil(W * dpr), Math.ceil(H * dpr)), x2 = c.getContext('2d');
      x2.scale(dpr, dpr); x2.lineWidth = 1; x2.strokeStyle = C.hair; x2.beginPath();
      for (const [x, y] of F.cells) hexPath(x2, x, y, r - 2);
      x2.stroke(); F.img = c; F.ck = ck;
      g.globalAlpha = .9 * a; g.drawImage(c, 0, 0, W, H); g.globalAlpha = 1;
    } else {
      g.strokeStyle = rgba(C.hair, .9 * a); g.beginPath();
      for (const [x, y] of F.cells) hexPath(g, x, y, r - 2);
      g.stroke();
    }
    if (o.scan !== false) {
      const cx = o.cx == null ? W / 2 : o.cx, cy = o.cy == null ? H / 2 : o.cy, R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
      const front = ((t % MOTION.scan) / MOTION.scan) * (R + 80), band = 70;
      g.strokeStyle = C.live;
      for (const [x, y] of F.cells) {
        const d = Math.abs(Math.hypot(x - cx, y - cy) - front); if (d > band) continue;
        g.globalAlpha = (1 - d / band) * .32 * a * (1 - front / (R + 80) * .6);
        g.beginPath(); hexPath(g, x, y, r - 2); g.stroke();
      }
    }
    g.restore();
  }
  // A trace: the idle line, then data travelling along it as a dash, a hollow source and a lit target.
  function trace(g, a, b, t, C, o = {}) {
    const P = o.points || route(a, b), col = o.state === 'ask' ? C.ask : o.state === 'stop' ? C.stop : C.live, al = o.alpha == null ? 1 : o.alpha;
    const k = o.drawOn == null ? 1 : ease(o.drawOn), L = polyLen(P);
    g.save(); g.lineCap = 'round';
    g.globalAlpha = .9 * al; g.strokeStyle = C.trace; g.lineWidth = o.width || 1;
    if (k < 1) { g.setLineDash([L * k, L]); }
    g.beginPath(); tracePath(g, P); g.stroke();
    if (o.flow !== false && k >= 1) {
      g.setLineDash(MOTION.dash); g.lineDashOffset = -t * (24 / MOTION.flow) * (o.reverse ? -1 : 1);
      g.strokeStyle = col; g.globalAlpha = (o.state ? .95 : .7) * al; g.lineWidth = (o.width || 1) + .5;
      g.beginPath(); tracePath(g, P); g.stroke();
    }
    g.setLineDash([]); g.globalAlpha = al;
    const s = P[0], e = pointAt(P, k);
    g.fillStyle = C.bg; g.strokeStyle = C.fg; g.lineWidth = 1;
    g.beginPath(); g.arc(s[0], s[1], 3, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(e[0], e[1], 3, 0, TAU); g.fill();
    g.restore();
    return P;
  }
  // A body's cell: the hex frame with its sheen edge, the ambient ring, and — by state — the lock, the pulse, the birth.
  //   st = { live, hover, ask, born (0..1), fade (0..1), seed }
  function cell(g, x, y, r, t, C, st = {}) {
    const R = r * GEOM.cellScale, al = st.fade == null ? 1 : st.fade, born = st.born == null ? 1 : st.born, k = ease(born);
    g.save(); g.lineWidth = 1; g.globalAlpha = al;
    // frame (drawn on during a birth)
    const per = R * 6;
    if (born < 1) g.setLineDash([per * k, per]);
    g.strokeStyle = st.live ? C.live : st.ask ? C.ask : C.line; g.lineWidth = st.live ? 1.5 : 1;
    g.beginPath(); hexPath(g, x, y, R); g.stroke(); g.setLineDash([]);
    const P = hexPts(x, y, R);
    g.strokeStyle = C.sheen; g.globalAlpha = al * .85 * k; g.beginPath(); g.moveTo(P[4][0], P[4][1]); g.lineTo(P[5][0], P[5][1]); g.stroke();
    // ambient ring: one turn in 90 s
    const rr = r * GEOM.ringScale, a0 = (st.seed || 0) + t * TAU / MOTION.ambient;
    g.globalAlpha = al * .7 * k; g.strokeStyle = C.trace; g.setLineDash([2, 6]);
    g.beginPath(); g.arc(x, y, rr, a0, a0 + TAU); g.stroke(); g.setLineDash([]);
    if (st.live || st.hover) {
      // the scan arc: a 120° bite of the ring turning once in 8 s
      const b0 = t * TAU / MOTION.scan;
      g.globalAlpha = al * (st.live ? 1 : .6); g.strokeStyle = C.live; g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, y, rr, b0, b0 + TAU / 3); g.stroke();
    }
    if (st.live) {
      reticle(g, x, y, r * GEOM.reticle, C, al, st.lock == null ? 1 : st.lock);
      const pu = .3 + .7 * (.5 + .5 * Math.cos(t * TAU / MOTION.pulse));
      g.globalAlpha = al * pu; g.fillStyle = C.live; g.beginPath(); g.arc((P[4][0] + P[5][0]) / 2, P[4][1], 3, 0, TAU); g.fill();
    }
    if (born < 1) {                                  // the birth ripple: a hex running out and fading
      g.globalAlpha = al * (1 - k) * .9; g.strokeStyle = C.live; g.lineWidth = 1;
      g.beginPath(); hexPath(g, x, y, R * (1 + k * 1.4)); g.stroke();
    }
    g.restore();
  }
  // corner brackets: the lock. k (0..1) closes them in from twice the size.
  function reticle(g, x, y, s, C, al = 1, k = 1) {
    const e = ease(k), S = s * (2 - e), arm = s * .32;
    g.save(); g.globalAlpha = al * e; g.strokeStyle = C.live; g.lineWidth = 1.5; g.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const cx = x + sx * S, cy = y + sy * S;
      g.moveTo(cx - sx * arm, cy); g.lineTo(cx, cy); g.lineTo(cx, cy - sy * arm);
    }
    g.stroke(); g.restore();
  }
  // The callout: a leader from the cell's upper vertex, up at 60°, then flat under at most two words.
  // o.side = -1 sends it to the left (for a body on the right half, so it never runs under a side panel).
  function callout(g, x, y, r, text, C, k = 1, o = {}) {
    const words = twoWords(text); if (!words) return;
    const sd = o.side === -1 ? -1 : 1, R = r * GEOM.cellScale, v = [x + sd * R * .5, y - R * S60], e = ease(k);
    const up = 26, run = 14, font = o.font || '500 12px "Barlow Condensed","Arial Narrow",sans-serif';
    g.save(); g.font = font; try { g.letterSpacing = '2.4px'; } catch (_) { /* older canvas */ }
    const tw = g.measureText(words).width || words.length * 7;
    const p1 = [v[0] + sd * up * .5, v[1] - up * S60], p2 = [p1[0] + sd * (run + tw + 6), p1[1]], tx = sd > 0 ? p1[0] + run : p2[0] + 6;
    const P = [v, p1, p2], L = polyLen(P);
    g.globalAlpha = o.alpha == null ? 1 : o.alpha;
    g.strokeStyle = C.sheen; g.lineWidth = 1; g.setLineDash([L * e, L]);
    g.beginPath(); tracePath(g, P, 3); g.stroke(); g.setLineDash([]);
    g.fillStyle = C.live; g.beginPath(); g.arc(v[0], v[1], 2.5, 0, TAU); g.fill();
    if (e > .6) {
      g.globalAlpha *= (e - .6) / .4; g.fillStyle = o.color || C.fg; g.textBaseline = 'bottom';
      g.fillText(words, tx, p1[1] - 4);
      if (o.sub) { g.font = '11px "JetBrains Mono",ui-monospace,monospace'; try { g.letterSpacing = '0px'; } catch (_) {} g.fillStyle = C.fg2; g.textBaseline = 'top'; g.fillText(o.sub, tx, p1[1] + 4); }
    }
    g.restore();
  }
  // CRT face: scanlines over the whole picture (only the crt variant has scan > 0)
  function scanlines(g, W, H, C) {
    if (!C.scan) return;
    g.save(); g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgba(0,0,0,${C.scan})`;
    for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
    g.restore();
  }

  return { VARIANTS, MOTION, GEOM, mix, rgba, ease, mute, rajSkin, hexPts, hexPath, chamferPath, route, polyLen, pointAt,
    tracePath, twoWords, field, trace, cell, reticle, callout, scanlines };
});
