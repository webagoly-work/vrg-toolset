// kit.js: the drawing kit of the side view: two palettes, a seeded random, and the parts rooms are made of.
//   const A = VF.kit.artist(g, palette, { w, h, seed, lit })   g is moved so that (0,0) is the room's floor line at its left wall.
// Every part takes x from the left wall and b = its bottom, measured UP from the floor line, so no room code has a minus sign.
// Nothing here knows about sessions. The same seed always draws the same room: worn corners and mugs stay where they are.
(function (root) {
  'use strict';
  const VF = root.VF = root.VF || {};

  // ---------------------------------------------------------------- numbers and colours
  function rng(seed) { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; }
  const rgbs = new Map();
  function rgb(c) { let v = rgbs.get(c); if (!v) { v = c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g).slice(0, 3).map(Number); rgbs.set(c, v); } return v; }
  const mixes = new Map();
  function mix(a, b, k) { const key = a + b + k; let v = mixes.get(key); if (!v) { const p = rgb(a), q = rgb(b); v = '#' + p.map((x, i) => Math.round(x + (q[i] - x) * k).toString(16).padStart(2, '0')).join(''); if (mixes.size > 6000) mixes.clear(); mixes.set(key, v); } return v; }
  const up = (c, k) => mix(c, '#fff4e2', k), down = (c, k) => mix(c, '#05070a', k);
  function a(c, k) { const v = rgb(c); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + (Math.round(k * 1000) / 1000) + ')'; }

  // ---------------------------------------------------------------- palettes: the house by night, the house by day
  const NIGHT = {
    id: 'night', night: true, sky0: '#070a10', sky1: '#141b24', star: '#cdd8e0', far: '#0f151b', far2: '#131b22', soil0: '#0f1011', soil1: '#070808', strata: '#1a1c1c', rock: '#161819', rockHi: '#262929', grass: '#1d2a20', road: '#15181a',
    cut: '#24282b', cutLo: '#191c1e', cutHatch: '#33383b', edge: '#8d959a', edge2: '#565d62', void: '#0c0e10', voidHi: '#14181b', shaft: '#0e1114', shaftHi: '#1b2126',
    ink: '#e9e7e2', dim: '#a8a6a0', faint: '#7f7f7a', plate: '#0e0f11', plateLine: '#3a3d42', out: 'rgba(233,231,226,.17)', outHi: 'rgba(233,231,226,.34)', shade: '#05070a',
    work: '#6fb7ff', ask: '#f4b740', done: '#7fd48f', rest: '#8f959a', fail: '#ff6a55',
    warm: '#ffd39a', cool: '#cfe4ff', neutral: '#ffeccd', safe: '#ff4a32', grow: '#e3b4ff', lampK: 1, dimWash: 'rgba(6,8,12,.66)', ao: .5,
    wood: '#6e4c32', oak: '#8b6844', walnut: '#4a3324', steel: '#59626a', iron: '#363d43', dark: '#181b1e', black: '#0d0f11', brass: '#b8934f', copper: '#a8674a', white: '#d9d6cf', paper: '#d8d1bf', cork: '#83603f', concrete: '#4c4f50',
    red: '#9c4438', green: '#4a7355', blue: '#41658a', teal: '#3c6f73', plum: '#6a4a63', ochre: '#b58a3c', leaf: '#4c7a4a', leaf2: '#76a35f', cloth: '#4b545d', rubber: '#1b1d1f', skin: ['#e2b48f', '#c98f68', '#a56d49', '#7b4d33', '#efc9a8'],
    glass: 'rgba(175,212,228,.10)', glassHi: 'rgba(225,240,248,.32)', screen: '#0a1317', scrInk: '#8fd3df', scrDim: '#2d5057', mist: 'rgba(190,215,230,.05)' };
  const DAY = {
    id: 'day', night: false, sky0: '#d5dfe4', sky1: '#eef0ec', star: '#ffffff', far: '#c4cfd1', far2: '#b3c0c1', soil0: '#b9ae9d', soil1: '#968b7b', strata: '#a89c8a', rock: '#a59a89', rockHi: '#c9bfae', grass: '#7f9a70', road: '#b0aea7',
    cut: '#4b5053', cutLo: '#3b4043', cutHatch: '#5d6366', edge: '#1f2326', edge2: '#3e4447', void: '#d5d1c7', voidHi: '#e0dcd2', shaft: '#cdcac1', shaftHi: '#dedbd3',
    ink: '#1d2023', dim: '#4d5256', faint: '#6a6f72', plate: '#f8f6f0', plateLine: '#a8a59c', out: 'rgba(28,32,36,.42)', outHi: 'rgba(28,32,36,.65)', shade: '#2a2622',
    work: '#1763b5', ask: '#a86200', done: '#23793a', rest: '#6c7276', fail: '#c12f1c',
    warm: '#ffdca8', cool: '#e4f1ff', neutral: '#fff3dc', safe: '#ff5a40', grow: '#e8c4ff', lampK: .42, dimWash: 'rgba(116,116,112,.40)', ao: .16,
    wood: '#b58c62', oak: '#cfae82', walnut: '#8a6549', steel: '#a4adb3', iron: '#7b848a', dark: '#4e5459', black: '#33383c', brass: '#c9a45c', copper: '#c07e5e', white: '#f7f5ef', paper: '#fbf6e8', cork: '#c39a6b', concrete: '#b9b8b2',
    red: '#c06a58', green: '#7fa583', blue: '#7f9fc0', teal: '#7aa9aa', plum: '#a68299', ochre: '#d3ad62', leaf: '#6b9a62', leaf2: '#94bd78', cloth: '#8c969e', rubber: '#54585b', skin: ['#ecc19d', '#d39d76', '#b27a55', '#8a5a3e', '#f3d2b4'],
    glass: 'rgba(150,190,205,.20)', glassHi: 'rgba(255,255,255,.75)', screen: '#22323a', scrInk: '#a9e3ec', scrDim: '#4c7680', mist: 'rgba(255,255,255,.10)' };

  // ---------------------------------------------------------------- the artist
  function artist(g, P, { w, h, seed = 1, lit = true } = {}) {
    let R = rng(seed);
    const A = { g, P, w, h, lit, seed, up, down, mix, a, reseed(n) { R = rng(seed * 31 + n); } };
    const rnd = (lo = 0, hi = 1) => lo + (hi - lo) * R(); A.rnd = rnd; A.pick = l => l[Math.floor(R() * l.length)]; A.chance = p => R() < p;
    const line = (c, lw) => { g.strokeStyle = c || P.out; g.lineWidth = lw || .5; };
    const LINE = .5;

    // shapes
    A.box = (x, b, ww, hh, c, o = {}) => {
      const y = -(b + hh); g.fillStyle = c; if (o.r) { g.beginPath(); g.roundRect(x, y, ww, hh, o.r); g.fill(); } else g.fillRect(x, y, ww, hh);
      if (!o.flat && hh > 3 && ww > 2) { const k = g.createLinearGradient(0, y, 0, y + hh); k.addColorStop(0, 'rgba(255,246,230,.10)'); k.addColorStop(.35, 'rgba(255,246,230,0)'); k.addColorStop(1, a(P.shade, P.night ? .28 : .13)); g.fillStyle = k; if (o.r) { g.beginPath(); g.roundRect(x, y, ww, hh, o.r); g.fill(); } else g.fillRect(x, y, ww, hh); }
      if (o.line !== 0) { line(o.line, o.lw || LINE); if (o.r) { g.beginPath(); g.roundRect(x, y, ww, hh, o.r); g.stroke(); } else g.strokeRect(x, y, ww, hh); }
    };
    // a box whose top is seen: things lower than the eye
    A.block = (x, b, ww, hh, d, c, o = {}) => { A.poly([[x, b + hh], [x + ww, b + hh], [x + ww - d * .7, b + hh + d * .42], [x + d * .7, b + hh + d * .42]], o.top || up(c, .16), o.line === 0 ? 0 : undefined); A.box(x, b, ww, hh, c, o); };
    A.poly = (pts, c, ln, lw) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], -p[1]) : g.moveTo(p[0], -p[1]))); g.closePath(); if (c) { g.fillStyle = c; g.fill(); } if (ln !== 0) { line(ln, lw || LINE); g.stroke(); } };
    A.path = (pts, c, lw, o = {}) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], -p[1]) : g.moveTo(p[0], -p[1]))); g.strokeStyle = c || P.out; g.lineWidth = lw || LINE; g.lineCap = o.cap || 'butt'; g.lineJoin = o.join || 'round'; g.stroke(); };
    A.disc = (x, b, r, c, ln, lw) => { g.beginPath(); g.arc(x, -b, r, 0, 7); if (c) { g.fillStyle = c; g.fill(); } if (ln !== 0) { line(ln, lw || LINE); g.stroke(); } };
    A.oval = (x, b, rx, ry, c, ln, lw) => { g.beginPath(); g.ellipse(x, -b, rx, ry, 0, 0, 7); if (c) { g.fillStyle = c; g.fill(); } if (ln !== 0) { line(ln, lw || LINE); g.stroke(); } };
    A.arc = (x, b, r, from, to, c, lw) => { g.beginPath(); g.arc(x, -b, r, -to, -from); g.strokeStyle = c || P.out; g.lineWidth = lw || LINE; g.stroke(); };
    A.curve = (x0, b0, cx, cb, x1, b1, c, lw) => { g.beginPath(); g.moveTo(x0, -b0); g.quadraticCurveTo(cx, -cb, x1, -b1); g.strokeStyle = c || P.out; g.lineWidth = lw || LINE; g.lineCap = 'round'; g.stroke(); };
    A.text = (s, x, b, size, c, o = {}) => { g.font = (o.weight || 500) + ' ' + size + 'px ' + (o.font || '"Barlow Condensed","Arial Narrow",sans-serif'); g.textAlign = o.align || 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = c; g.fillText(s, x, -b); };
    // the dark a thing leaves on the floor
    A.foot = (x, ww, b = 1.2) => { g.beginPath(); g.ellipse(x + ww / 2, -b, ww / 2 + 2.5, 2.1, 0, 0, 7); g.fillStyle = a(P.shade, P.night ? .42 : .16); g.fill(); };

    // light: only a room in use has it; the page fades between the two drawings
    const adding = (f) => { if (!lit) return; g.save(); g.globalCompositeOperation = P.night ? 'lighter' : 'soft-light'; f(); g.restore(); };
    A.glow = (x, b, r, c = P.warm, k = .3) => adding(() => { const q = g.createRadialGradient(x, -b, 0, x, -b, r), v = Math.min(1, k * (P.night ? 1 : 1.5)); q.addColorStop(0, a(c, v)); q.addColorStop(.35, a(c, v * .42)); q.addColorStop(1, a(c, 0)); g.fillStyle = q; g.beginPath(); g.rect(1, -h + 1, w - 2, h - 1); g.clip(); g.fillRect(x - r, -b - r, r * 2, r * 2); });
    A.cone = (x, b, top, bot, c = P.warm, k = .2, to = 2) => adding(() => { const q = g.createLinearGradient(0, -b, 0, -to), v = Math.min(1, k * (P.night ? 1 : 1.6)); q.addColorStop(0, a(c, v)); q.addColorStop(1, a(c, v * .12)); g.fillStyle = q; g.beginPath(); g.rect(1, -h + 1, w - 2, h - 1); g.clip(); g.beginPath(); g.moveTo(x - top, -b); g.lineTo(x + top, -b); g.lineTo(x + bot, -to); g.lineTo(x - bot, -to); g.fill();
      const p = g.createRadialGradient(x, -to, 0, x, -to, bot); p.addColorStop(0, a(c, v * .7)); p.addColorStop(1, a(c, 0)); g.save(); g.translate(0, -to); g.scale(1, .13); g.translate(0, to); g.fillStyle = p; g.fillRect(x - bot, -to - bot, bot * 2, bot * 2); g.restore(); });
    const bulb = (x, b, rx, ry, c) => { g.beginPath(); g.ellipse(x, -b, rx, ry, 0, 0, 7); g.fillStyle = lit ? up(c, .5) : mix(P.iron, c, .15); g.fill(); };
    A.pendant = (x, drop, o = {}) => { const s = o.s || 1, c = o.c || P.warm, b = h - drop; A.path([[x, h - 2], [x, b + 5 * s]], P.iron, .7); const shade = o.shade || P.iron;
      if (o.form === 'dome') { g.beginPath(); g.arc(x, -b, 8 * s, Math.PI, 0); g.closePath(); g.fillStyle = shade; g.fill(); line(); g.stroke(); } else if (o.form === 'globe') { A.disc(x, b, 4.4 * s, lit ? up(c, .55) : P.white); } else A.poly([[x - 3 * s, b + 5 * s], [x + 3 * s, b + 5 * s], [x + 8.5 * s, b], [x - 8.5 * s, b]], shade);
      if (o.form !== 'globe') bulb(x, b - .2, 6 * s, 1.1, c); A.glow(x, b - 2, (o.r || 52) * s, c, o.k || .42); A.cone(x, b, 7 * s, o.wide || 34 * s, c, (o.k || .42) * .42); };
    A.tube = (x, ww, o = {}) => { const b = o.b || h - 4, c = o.c || P.cool; A.box(x, b, ww, 1.8, P.steel, { flat: 1 }); g.fillStyle = lit ? up(c, .5) : mix(P.steel, c, .2); g.fillRect(x + 1, -b, ww - 2, 1.1); const n = Math.max(1, Math.round(ww / 26)); for (let i = 0; i < n; i++) A.glow(x + ww * (i + .5) / n, b - 2, o.r || 54, c, (o.k || .26)); A.cone(x + ww / 2, b, ww / 2, ww / 2 + 24, c, (o.k || .26) * .35); };
    A.spot = (x, o = {}) => { const c = o.c || P.warm, b = o.b || h - 5; A.box(x - 2, b, 4, 5, P.iron, { r: .8 }); bulb(x, b, 1.6, .8, c); A.cone(x, b, 1.6, o.wide || 18, c, o.k || .4, o.to || 2); };
    A.deskLamp = (x, b, dir = 1, c = P.warm) => { A.box(x - 3, b, 6, 1, P.iron, { flat: 1 }); A.path([[x, b + 1], [x - 3 * dir, b + 9], [x + 4 * dir, b + 15]], P.brass, .8); A.poly([[x + 2 * dir, b + 17], [x + 7 * dir, b + 14.5], [x + 8.4 * dir, b + 11], [x + 2.6 * dir, b + 13.6]], P.green); A.glow(x + 6 * dir, b + 10, 24, c, .55); };
    // the light that fills the whole room, and a window to the outside (only rooms over the ground have one)
    A.ambient = (c = P.warm, k = .1) => adding(() => { const v = k * (P.night ? 1 : 1.3), q = g.createLinearGradient(0, -h, 0, 0); q.addColorStop(0, a(c, v)); q.addColorStop(1, a(c, v * .55)); g.fillStyle = q; g.fillRect(0, -h, w, h); });
    A.window = (x, b, ww, hh, o = {}) => { const q = g.createLinearGradient(0, -b - hh, 0, -b); q.addColorStop(0, P.sky0); q.addColorStop(1, P.night ? up(P.sky1, .08) : P.sky1); g.fillStyle = q; g.fillRect(x, -b - hh, ww, hh); g.save(); g.beginPath(); g.rect(x, -b - hh, ww, hh); g.clip(); for (let p = x - 4; p < x + ww; ) { const bw = rnd(6, 15), bh = rnd(3, 13); g.fillStyle = P.far2; g.fillRect(p, -b - bh, bw, bh); if (P.night && R() < .6) { g.fillStyle = a(P.warm, .5); g.fillRect(p + bw * .4, -b - bh * .6, 1, 1.2); } p += bw; } g.fillStyle = P.glassHi; g.globalAlpha = .16; g.beginPath(); g.moveTo(x + ww * .1, -b); g.lineTo(x + ww * .35, -b - hh); g.lineTo(x + ww * .5, -b - hh); g.lineTo(x + ww * .25, -b); g.fill(); g.restore(); const n = o.cols || Math.max(1, Math.round(ww / 26)); for (let i = 0; i <= n; i++) A.box(x + ww * i / n - .7, b, 1.4, hh, o.c || P.iron, { flat: 1, line: 0 }); for (const y of o.bars || [0, 1]) A.box(x - .7, b + hh * y - .7, ww + 1.4, 1.4, o.c || P.iron, { flat: 1, line: 0 }); };
    A.wallLamp = (x, b, c = P.warm) => { A.box(x - 1, b - 2, 2, 4, P.brass, { flat: 1 }); A.poly([[x - 3, b + 2], [x + 3, b + 2], [x + 2, b + 6], [x - 2, b + 6]], lit ? up(c, .4) : P.white); A.glow(x, b + 5, 32, c, .42); };

    // the shell: back wall, floor strip, ceiling strip, side walls. d = how deep the room is drawn
    A.d = 12;
    A.shell = (c, o = {}) => {
      const d = A.d, fl = o.floor || down(c, .3), F = d * .62, T = d * .34; A.F = F;
      g.fillStyle = c; g.fillRect(0, -h, w, h);
      const k = g.createLinearGradient(0, -h, 0, 0); k.addColorStop(0, a(P.shade, P.night ? .30 : .05)); k.addColorStop(.45, a(P.shade, 0)); k.addColorStop(1, a(P.shade, P.night ? .22 : .07)); g.fillStyle = k; g.fillRect(0, -h, w, h);
      if (o.wall) { g.save(); g.beginPath(); g.rect(d, -h + T, w - 2 * d, h - F - T); g.clip(); o.wall(); g.restore(); }
      if (o.dado) { A.box(d, F, w - 2 * d, o.dado, o.dadoC || down(c, .16), { line: 0 }); A.path([[d, F + o.dado], [w - d, F + o.dado]], P.outHi, .5); }
      A.poly([[0, 0], [d, F], [d, h - T], [0, h]], down(c, .26)); A.poly([[w, 0], [w - d, F], [w - d, h - T], [w, h]], down(c, .34));
      A.poly([[0, h], [d, h - T], [w - d, h - T], [w, h]], o.ceil || down(c, .42)); A.poly([[0, 0], [d, F], [w - d, F], [w, 0]], fl);
      if (o.boards) { g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(d, -F); g.lineTo(w - d, -F); g.lineTo(w, 0); g.closePath(); g.clip(); for (let x = o.boards / 2; x < w; x += o.boards) A.path([[x, 0], [d + (x / w) * (w - 2 * d), F]], P.out, .4); if (o.boards2) A.path([[0, F * .45], [w, F * .45]], P.out, .35); g.restore(); }
      A.path([[d, F], [w - d, F]], P.outHi, .5);
    };
    // the dark in the corners, last of all
    A.corners = () => { const v = P.ao; const f = (x0, y0, x1, y1, k) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, a(P.shade, k)); q.addColorStop(1, a(P.shade, 0)); g.fillStyle = q; g.fillRect(0, -h, w, h); }; f(0, 0, Math.min(38, w * .3), 0, v); f(w, 0, w - Math.min(38, w * .3), 0, v); f(0, -h, 0, -h + Math.min(34, h * .4), v * .8); };

    // wall finishes
    A.panels = (step, c, b0 = 0, b1 = h) => { for (let x = step * .5; x < w; x += step) A.path([[x, b0], [x, b1]], c || P.out, .4); };
    A.tiles = (sx, sy, b0, b1, c) => { for (let b = b0; b <= b1; b += sy) A.path([[0, b], [w, b]], c || P.out, .3); for (let x = 0; x < w; x += sx) A.path([[x, b0], [x, b1]], c || P.out, .3); };
    A.bricks = (sx, sy, b0, b1, c) => { let k = 0; for (let b = b0; b < b1; b += sy, k++) { A.path([[0, b], [w, b]], c || P.out, .3); for (let x = (k % 2) * sx / 2; x < w; x += sx) A.path([[x, b], [x, b + sy]], c || P.out, .3); } };
    A.formwork = (step = 34) => { A.panels(step); for (let x = step * .5; x < w; x += step) for (const b of [h * .35, h * .68]) { A.disc(x - step * .25, b, .7, a(P.shade, .4), 0); A.disc(x + step * .25, b, .7, a(P.shade, .4), 0); } };
    A.stain = (x, b, r) => { const q = g.createRadialGradient(x, -b, 0, x, -b, r); q.addColorStop(0, a(P.shade, .16)); q.addColorStop(1, a(P.shade, 0)); g.fillStyle = q; g.fillRect(x - r, -b - r, r * 2, r * 2); };
    A.wear = (n = 4) => { for (let i = 0; i < n; i++) { const x = rnd(14, w - 14); if (A.chance(.5)) A.path([[x, rnd(9, 20)], [x + rnd(3, 11), rnd(9, 20)]], a(P.shade, .22), .5); else A.stain(x, rnd(h * .3, h * .9), rnd(8, 22)); } };

    // furniture
    A.table = (x, b, ww, hh, c, o = {}) => { A.foot(x, ww, b + .6); const t = o.t || 2.2; if (o.legs !== 0) for (const lx of o.trestle ? [x + ww * .16, x + ww * .84] : [x + 1.4, x + ww - 3.2]) { if (o.trestle) { A.path([[lx - 5, b], [lx, b + hh], [lx + 5, b]], o.legC || P.iron, 1.2); } else A.box(lx, b, 1.8, hh, o.legC || down(c, .3), { flat: 1 }); } A.block(x, b + hh - t, ww, t, o.d || 9, c); };
    A.drawers = (x, b, ww, hh, rows, c, o = {}) => { A.foot(x, ww, b + .6); A.block(x, b, ww, hh, o.d || 7, c); const cols = o.cols || 1, sh = (hh - 1.6) / rows, sw = (ww - 1.6) / cols; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const dx = x + .8 + j * sw, db = b + .8 + i * sh; A.box(dx + .4, db + .4, sw - .8, sh - .8, up(c, .05), { flat: 1 }); if (o.label && sw > 5) A.box(dx + sw / 2 - 1.8, db + sh * .55, 3.6, Math.min(1.6, sh * .3), P.paper, { flat: 1, line: 0 }); A.box(dx + sw / 2 - Math.min(2, sw * .22), db + sh * .28, Math.min(4, sw * .44), .7, P.brass, { flat: 1, line: 0 }); } };
    A.chair = (x, b, dir = 1, c = P.cloth) => { A.foot(x - 6, 12, b + .4); A.path([[x, b + 2], [x, b + 12]], P.iron, 1.2); for (const k of [-5, 5]) { A.path([[x, b + 2.4], [x + k, b + 1]], P.iron, .9); A.disc(x + k, b + .8, .8, P.rubber, 0); } A.box(x - 5, b + 11.4, 10.4, 2.4, c, { r: 1 }); A.path([[x - 4.6 * dir, b + 13], [x - 6.4 * dir, b + 25]], c, 2.2, { cap: 'round' }); };
    A.stool = (x, b, hh = 12, c = P.wood) => { A.path([[x - 3.6, b], [x - 2, b + hh]], P.iron, .9); A.path([[x + 3.6, b], [x + 2, b + hh]], P.iron, .9); A.path([[x - 3, b + hh * .4], [x + 3, b + hh * .4]], P.iron, .6); A.box(x - 4.4, b + hh, 8.8, 1.7, c, { r: .7 }); };
    A.shelf = (x, b, ww, hh, rows, c, fill) => { A.foot(x, ww, b + .4); A.box(x, b, ww, hh, down(c, .42), { flat: 1 }); const sh = hh / rows; for (let i = 0; i < rows; i++) { if (fill) fill(x + 1.6, b + i * sh + 1.3, ww - 3.2, sh - 2.2, i); A.box(x, b + i * sh, ww, 1.3, c, { flat: 1 }); } A.box(x, b + hh - 1.3, ww, 1.3, c, { flat: 1 }); A.box(x, b, 1.6, hh, up(c, .05), { flat: 1 }); A.box(x + ww - 1.6, b, 1.6, hh, down(c, .1), { flat: 1 }); };
    const SPINES = () => [P.red, P.green, P.blue, P.teal, P.plum, P.ochre, P.walnut, P.paper, P.cloth, P.dark, P.cork];
    A.books = (x, b, ww, hh, o = {}) => { let p = x; const cs = o.colors || SPINES(); while (p < x + ww - 1.4) { if (A.chance(o.gap || .07)) { p += rnd(2, 7); continue; } const bw = Math.min(rnd(1.2, 3.1), x + ww - p), bh = hh * rnd(.62, .96), c = A.pick(cs); if (A.chance(.06) && p + bh * .4 < x + ww) { A.poly([[p, b], [p + bw, b], [p + bw + bh * .28, b + bh * .92], [p + bh * .28, b + bh * .97]], c); p += bw + bh * .3; continue; } A.box(p, b, bw, bh, c, { flat: 1, lw: .25 }); if (bw > 1.8) A.path([[p + .3, b + bh * .78], [p + bw - .3, b + bh * .78]], a(P.paper, .5), .4); p += bw; } };
    A.crates = (x, b, ww, hh, o = {}) => { let p = x; const cs = o.colors || [P.cork, P.oak, P.wood, P.cork]; while (p < x + ww - 4) { const bw = Math.min(rnd(o.min || 7, o.max || 15), x + ww - p), bh = Math.min(hh, rnd(hh * .5, hh)), c = A.pick(cs); A.box(p + .3, b, bw - .6, bh, c); A.path([[p + bw / 2, b], [p + bw / 2, b + bh]], a(P.paper, .22), 1); if (A.chance(.6)) A.box(p + 1.4, b + bh * .3, Math.min(4, bw * .4), bh * .28, P.paper, { flat: 1, line: 0 }); p += bw; } };
    A.binders = (x, b, ww, hh, c) => { const n = Math.floor(ww / 3.4); for (let i = 0; i < n; i++) { if (A.chance(.08)) continue; const q = c || A.pick([P.dark, P.dark, P.blue, P.red, P.cloth]); A.box(x + i * 3.4, b, 3.1, hh * .92, q, { flat: 1, lw: .25 }); A.box(x + i * 3.4 + .7, b + hh * .5, 1.7, hh * .24, P.paper, { flat: 1, line: 0 }); A.disc(x + i * 3.4 + 1.55, b + hh * .2, .5, P.steel, 0); } };
    A.jars = (x, b, ww, hh, cs) => { let p = x; while (p < x + ww - 3) { const r = rnd(1.4, 2.8), jh = hh * rnd(.45, .9), c = A.pick(cs || [P.teal, P.ochre, P.plum, P.green, P.white]); A.box(p, b, r * 2, jh * .82, a(c, .55), { r: .8 }); A.box(p + .5, b + jh * .82, r * 2 - 1, jh * .16, P.iron, { flat: 1, line: 0 }); p += r * 2 + rnd(.4, 1.6); } };
    A.papers = (x, b, n = 3) => { for (let i = 0; i < n; i++) A.box(x + rnd(-1.5, 1.5), b + i * .5, 7, .5, i % 2 ? P.paper : P.white, { flat: 1, lw: .2 }); };
    A.mug = (x, b, c) => { A.box(x, b, 2.2, 2.6, c || A.pick([P.white, P.red, P.teal, P.ochre]), { flat: 1, r: .4 }); A.arc(x + 2.3, b + 1.3, .8, -1.4, 1.4, P.white, .4); };
    A.plant = (x, b, s = 1, kind) => { const k = kind || A.pick(['fan', 'bush', 'tall']); A.foot(x - 4 * s, 8 * s, b + .3); A.poly([[x - 3.6 * s, b + 7 * s], [x + 3.6 * s, b + 7 * s], [x + 2.6 * s, b], [x - 2.6 * s, b]], A.pick([P.white, P.copper, P.iron])); const n = k === 'bush' ? 16 : 9; for (let i = 0; i < n; i++) { const an = k === 'tall' ? rnd(1.2, 1.95) : rnd(.35, 2.8), len = s * (k === 'tall' ? rnd(14, 26) : rnd(8, 17)), ex = x + Math.cos(an) * len, eb = b + 7 * s + Math.sin(an) * len; A.curve(x, b + 7 * s, x + Math.cos(an) * len * .3, b + 7 * s + len * .7, ex, eb, A.pick([P.leaf, P.leaf2, down(P.leaf, .2)]), (k === 'bush' ? 2 : 1.4) * s); } };
    A.hang = (x, len, s = 1) => { A.path([[x, h], [x, h - 6]], P.iron, .5); A.poly([[x - 3.4 * s, h - 6], [x + 3.4 * s, h - 6], [x + 2.4 * s, h - 11], [x - 2.4 * s, h - 11]], P.copper); for (let i = 0; i < 7; i++) { const e = x + rnd(-6, 6) * s; A.curve(x + rnd(-3, 3), h - 7, e, h - 9, e + rnd(-2, 2), h - 10 - len * rnd(.4, 1), A.pick([P.leaf, P.leaf2]), 1); } };

    // machines
    A.screen = (x, b, ww, hh, kind, o = {}) => { A.box(x - 1, b - 1, ww + 2, hh + 2, o.frame || P.dark, { r: 1 }); A.box(x, b, ww, hh, lit ? P.screen : down(P.screen, .3), { flat: 1, line: 0 }); if (o.stand) { A.box(x + ww / 2 - 1, b - 1 - o.stand, 2, o.stand, P.iron, { flat: 1 }); A.box(x + ww / 2 - 5, b - 1.8 - o.stand, 10, 1, P.iron, { flat: 1 }); } VF.kit.picture(A, x, b, ww, hh, kind, seed * 7 + x, 0, lit ? .75 : .25); if (lit) A.glow(x + ww / 2, b + hh / 2, Math.max(ww, hh) * .9, P.scrInk, .12); };
    A.rack = (x, b, ww, hh, o = {}) => { A.foot(x, ww, b + .4); A.block(x, b, ww, hh, 5, o.c || P.dark); const n = Math.floor((hh - 5) / 5.2); for (let i = 0; i < n; i++) { const rb = b + 2.6 + i * 5.2, k = R(); A.box(x + 1.6, rb, ww - 3.2, 4.4, k < .2 ? P.black : P.iron, { flat: 1, lw: .3 }); if (k < .2) continue; if (k < .6) for (let j = 0; j < (ww - 9) / 2.6; j++) A.box(x + 3 + j * 2.6, rb + .8, 1.7, 2.8, P.dark, { flat: 1, line: 0 }); else for (let j = 0; j < 4; j++) A.path([[x + 3, rb + .9 + j * .85], [x + ww - 8, rb + .9 + j * .85]], P.dark, .4); A.disc(x + ww - 4, rb + 2.9, .55, lit ? P.scrInk : P.iron, 0); A.disc(x + ww - 4, rb + 1.4, .55, lit && R() < .5 ? P.warm : P.iron, 0); } };
    A.gauge = (x, b, r, v = .5, c) => { A.disc(x, b, r, P.white, P.iron, .9); for (let i = 0; i <= 6; i++) { const an = Math.PI * (1.2 - i * .2 * 1.166); A.path([[x + Math.cos(an) * r * .7, b + Math.sin(an) * r * .7], [x + Math.cos(an) * r * .86, b + Math.sin(an) * r * .86]], P.black, .3); } if (v != null) { const an = Math.PI * (1.2 - v * 1.4); A.path([[x, b], [x + Math.cos(an) * r * .7, b + Math.sin(an) * r * .7]], c || P.red, .7); } A.disc(x, b, r * .12, P.black, 0); };
    A.pipe = (pts, r, c, o = {}) => { A.path(pts, down(c, .45), r * 2 + .8); A.path(pts, c, r * 2); A.path(pts.map(p => [p[0] - r * .3, p[1] + r * .35]), a(up(c, .5), .5), Math.max(.4, r * .4)); if (o.bands) for (let i = 1; i < pts.length; i++) { const [x0, b0] = pts[i - 1], [x1, b1] = pts[i], n = Math.floor((Math.abs(x1 - x0) + Math.abs(b1 - b0)) / o.bands); for (let k = 1; k < n; k++) { const x = x0 + (x1 - x0) * k / n, b = b0 + (b1 - b0) * k / n; if (x0 === x1) A.box(x - r - .5, b - .6, r * 2 + 1, 1.2, down(c, .3), { flat: 1, lw: .25 }); else A.box(x - .6, b - r - .5, 1.2, r * 2 + 1, down(c, .3), { flat: 1, lw: .25 }); } } };
    A.duct = (x, b, ww, hh = 7) => { A.box(x, b, ww, hh, P.steel); for (let p = x + 12; p < x + ww; p += 16) A.box(p, b - .5, 1.3, hh + 1, up(P.steel, .1), { flat: 1, lw: .3 }); };
    A.cable = (x0, b0, x1, b1, sag, c, lw) => A.curve(x0, b0, (x0 + x1) / 2, Math.min(b0, b1) - sag, x1, b1, c || P.rubber, lw || .8);
    A.clock = (x, b, r = 5) => { A.disc(x, b, r, P.white, P.iron, 1); for (let i = 0; i < 12; i++) { const an = i * Math.PI / 6; A.path([[x + Math.cos(an) * r * .74, b + Math.sin(an) * r * .74], [x + Math.cos(an) * r * .88, b + Math.sin(an) * r * .88]], P.black, .3); } };
    A.frame = (x, b, ww, hh, c, f) => { A.box(x - 1.1, b - 1.1, ww + 2.2, hh + 2.2, c || P.walnut, { flat: 1 }); A.box(x, b, ww, hh, P.paper, { flat: 1, line: 0 }); if (f) { g.save(); g.beginPath(); g.rect(x, -b - hh, ww, hh); g.clip(); f(x, b, ww, hh); g.restore(); } };
    A.notes = (x, b, ww, hh, n = 8) => { for (let i = 0; i < n; i++) { const nx = rnd(x, x + ww - 4), nb = rnd(b, b + hh - 4), s = rnd(3, 5), c = A.pick([P.ochre, P.paper, P.white, P.teal, P.paper]); A.box(nx, nb, s, s, c, { flat: 1, lw: .2 }); for (let k = 0; k < 2; k++) A.path([[nx + .8, nb + s * .35 + k * 1.2], [nx + s - 1, nb + s * .35 + k * 1.2]], a(P.black, .4), .3); } };
    A.door = (x, b, ww = 20, hh = 44, c = P.iron, o = {}) => { A.box(x - 1.4, b, ww + 2.8, hh + 1.6, down(c, .3), { flat: 1 }); A.box(x, b, ww, hh, c); if (o.window !== 0) A.box(x + ww * .55, b + hh * .55, ww * .28, hh * .28, P.night ? P.void : P.glassHi, { flat: 1, r: .6 }); A.disc(x + ww * .14, b + hh * .46, .9, P.brass, 0); };
    A.sofa = (x, b, ww, c) => { A.foot(x, ww, b + .4); A.box(x + 2, b + 8, ww - 4, 11, down(c, .12), { r: 3 }); A.box(x + 3, b + 3, ww - 6, 7, c, { r: 2 }); A.box(x, b + 1.5, 5, 13, up(c, .05), { r: 2.2 }); A.box(x + ww - 5, b + 1.5, 5, 13, up(c, .05), { r: 2.2 }); for (let i = 1; i < Math.round(ww / 18); i++) A.path([[x + ww * i / Math.round(ww / 18), b + 4], [x + ww * i / Math.round(ww / 18), b + 10]], P.out, .4); };
    A.rail = (x0, x1, b = 0, hh = 17, step = 9) => { A.path([[x0, b + hh], [x1, b + hh]], P.steel, 1.2); A.path([[x0, b + hh * .55], [x1, b + hh * .55]], P.steel, .5); for (let x = x0; x <= x1 + .1; x += step) A.path([[x, b], [x, b + hh]], P.steel, .7); };
    A.hazard = (x, b, ww, hh) => { g.save(); g.beginPath(); g.rect(x, -b - hh, ww, hh); g.clip(); g.fillStyle = P.black; g.fillRect(x, -b - hh, ww, hh); for (let p = x - hh; p < x + ww + hh; p += 7) A.poly([[p, b], [p + 3.5, b], [p + 3.5 + hh, b + hh], [p + hh, b + hh]], P.ochre, 0); g.restore(); };
    A.vent = (x, b, ww = 14, hh = 6) => { A.box(x, b, ww, hh, P.iron, { flat: 1 }); for (let i = 1; i < 4; i++) A.path([[x + 1, b + hh * i / 4], [x + ww - 1, b + hh * i / 4]], P.black, .6); };
    A.sign = (s, x, b, c) => { g.font = '600 5px "Barlow Condensed","Arial Narrow",sans-serif'; const n = g.measureText(s).width + 6; A.box(x, b, n, 7.4, P.plate, { flat: 1, r: .6 }); A.text(s, x + 3, b + 2.1, 5, c || P.dim, { weight: 600 }); return n; };
    return A;
  }

  // ---------------------------------------------------------------- what screens show. t = 0 draws a still picture; k = brightness
  function picture(A, x, b, w, h, kind, seed, t, k = 1) {
    const { g, P } = A, c = P.scrInk, R = rng(Math.floor(seed) + 3); g.save(); g.beginPath(); g.rect(x, -b - h, w, h); g.clip(); g.globalAlpha *= k; g.strokeStyle = c; g.fillStyle = c; g.lineWidth = Math.max(.35, h * .03);
    const L = (px, pb, pw, ph) => g.fillRect(x + px, -b - pb - ph, pw, ph);
    if (kind === 'code' || kind === 'term') { const n = Math.max(3, Math.floor(h / 2.6)), off = Math.floor(t * 2.2); for (let i = 0; i < n; i++) { const q = rng(seed + i + off + 1), ind = Math.floor(q() * 3) * w * .07, len = w * (.2 + q() * .55); g.globalAlpha = k * (i === n - 1 ? 1 : .55); L(w * .06 + ind, h - (i + 1) * h / (n + .4), i === n - 1 && t ? len * ((t * 2.2) % 1) : len, h / n * .36); } }
    else if (kind === 'graph') { g.beginPath(); for (let i = 0; i <= 22; i++) { const v = .5 + .28 * Math.sin(i * .7 + t * 1.6 + seed) + .16 * Math.sin(i * 1.9 - t * .9 + seed * 2); g[i ? 'lineTo' : 'moveTo'](x + w * i / 22, -b - h * v); } g.stroke(); g.globalAlpha = k * .3; for (let i = 1; i < 4; i++) L(0, h * i / 4, w, .25); }
    else if (kind === 'scope') { g.beginPath(); for (let i = 0; i <= 34; i++) { const v = .5 + .3 * Math.sin(i * .62 + t * 7 + seed) * (.6 + .4 * Math.sin(i * .13 + t)); g[i ? 'lineTo' : 'moveTo'](x + w * i / 34, -b - h * v); } g.stroke(); g.globalAlpha = k * .22; for (let i = 1; i < 6; i++) L(w * i / 6, 0, .25, h); L(0, h / 2, w, .25); }
    else if (kind === 'bars') { const n = Math.max(4, Math.floor(w / 3)); for (let i = 0; i < n; i++) { const v = .2 + .7 * Math.abs(Math.sin(seed + i * 1.7 + t * .8)); g.globalAlpha = k * (.4 + .5 * (i / n)); L(w * (i + .2) / n, h * .08, w / n * .6, h * .84 * v); } }
    else if (kind === 'radar') { const cx = x + w / 2, cy = -b - h / 2, r = Math.min(w, h) * .45; for (const q of [1, .66, .33]) { g.globalAlpha = k * .4; g.beginPath(); g.arc(cx, cy, r * q, 0, 7); g.stroke(); } g.globalAlpha = k * .8; const an = t * 1.3 + seed; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(an) * r, cy + Math.sin(an) * r); g.stroke(); g.globalAlpha = k * .16; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, an - .7, an); g.fill(); g.globalAlpha = k; for (let i = 0; i < 4; i++) { const q = R() * 6.3, d = R() * r * .85; g.fillRect(cx + Math.cos(q) * d - .5, cy + Math.sin(q) * d - .5, 1, 1); } }
    else if (kind === 'map') { for (let i = 0; i < 4; i++) { g.globalAlpha = k * .5; g.beginPath(); let py = h * (.15 + i * .24); g.moveTo(x, -b - py); for (let q = 1; q <= 6; q++) { py += (R() - .5) * h * .2; g.lineTo(x + w * q / 6, -b - py); } g.stroke(); } g.globalAlpha = k; const px = w * (.2 + .6 * ((Math.sin(t * .4 + seed) + 1) / 2)); g.beginPath(); g.arc(x + px, -b - h * .5, h * .05 + .5, 0, 7); g.fill(); }
    else if (kind === 'plan') { g.globalAlpha = k * .8; g.strokeRect(x + w * .1, -b - h * .86, w * .8, h * .72); g.beginPath(); g.moveTo(x + w * .45, -b - h * .86); g.lineTo(x + w * .45, -b - h * .4); g.moveTo(x + w * .1, -b - h * .48); g.lineTo(x + w * .33, -b - h * .48); g.moveTo(x + w * .62, -b - h * .14); g.lineTo(x + w * .62, -b - h * .5); g.lineTo(x + w * .9, -b - h * .5); g.stroke(); const n = 7; for (let i = 0; i < n; i++) if (!t || (t * .8) % n > i) g.fillRect(x + w * (.16 + .1 * i), -b - h * (.24 + .5 * R()), Math.max(.7, w * .03), Math.max(.7, w * .03)); }
    else if (kind === 'ui') { L(w * .06, h * .84, w * .88, h * .08); g.globalAlpha = k * .5; L(w * .06, h * .08, w * .2, h * .7); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { g.globalAlpha = k * (t && Math.floor(t * .9) % 6 === i + j * 3 ? 1 : .35); L(w * (.31 + i * .22), h * (.1 + j * .36), w * .18, h * .3); } }
    else if (kind === 'cam') { g.globalAlpha = k * .35; L(0, h * .3, w, .3); L(w * .3, 0, .3, h); g.globalAlpha = k * .8; const px = w * (.35 + .3 * Math.sin(t * .5 + seed)); g.beginPath(); g.arc(x + px, -b - h * .52, h * .09, 0, 7); g.fill(); L(px - h * .1, h * .16, h * .2, h * .28); }
    g.restore();
  }

  VF.kit = { rng, hash, rgb, mix, up, down, a, NIGHT, DAY, artist, picture };
})(typeof self !== 'undefined' ? self : this);
