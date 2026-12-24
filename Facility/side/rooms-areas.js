// rooms-areas.js: the special areas around the tall shared hall: the hall itself, the Tower, deep research, the darkroom, the debate room.
// They light up only when that kind of work runs (assign.js has the rule for each).
(function (root) {
  'use strict';
  const VF = root.VF, R = VF.rooms, { screen, lamp } = R.parts;
  const app = () => root.VF.app, sessions = () => (app() && app().S ? app().S.sessions : []);
  // a ring lamp on three wires: brass outside, light inside
  const ring = (A, x, b, rx, ry, k = .3, top) => { const { P, g } = A; for (const u of [-.86, 0, .86]) A.path([[x + rx * u, b + ry * .3], [x + rx * u * .1, top || b + 60]], A.a(P.steel, .8), .5); g.beginPath(); g.ellipse(x, -b, rx, ry, 0, 0, 7); g.strokeStyle = P.out; g.lineWidth = 5; g.stroke(); g.strokeStyle = P.brass; g.lineWidth = 4; g.stroke(); g.beginPath(); g.ellipse(x, -b + 1.4, rx - 1, ry, 0, 0, 7); g.strokeStyle = A.lit ? A.up(P.warm, .55) : P.dim; g.lineWidth = 1.4; g.stroke(); A.glow(x, b, rx * 1.5, P.warm, k); };
  const tree = (A, x, b, s) => { const { P } = A; A.foot(x - 13 * s, 26 * s, b); A.box(x - 11 * s, b, 22 * s, 10 * s, P.concrete, { r: 1 }); A.path([[x, b + 9 * s], [x + 1.5 * s, b + 34 * s]], P.walnut, 3 * s); A.path([[x + 1 * s, b + 26 * s], [x - 9 * s, b + 42 * s]], P.walnut, 1.6 * s); A.path([[x + 1 * s, b + 28 * s], [x + 11 * s, b + 43 * s]], P.walnut, 1.6 * s); for (let i = 0; i < 26; i++) { const a = A.rnd(0, 6.28), r = A.rnd(0, 1); A.disc(x + Math.cos(a) * r * 19 * s, b + (50 + Math.sin(a) * r * 14) * s, A.rnd(3.4, 6.4) * s, A.mix(A.pick([P.leaf, P.leaf2, P.green]), P.shade, A.rnd(0, .25)), 0); } };

  // Nagyprojekt-csarnok: 464 tall. In the middle a house stands inside a house: the great model in its scaffold, a storey for every hand at work.
  const M = { x: 266, w: 84, b: 12, s: 34, n: 6 };
  const storey = (A, i, on) => { const { P } = A, b = M.b + i * M.s, x = M.x, w = M.w - (i > 3 ? 18 : 0), c = [P.white, P.cloth, P.paper, P.white, P.ochre, P.teal][i], h = M.s; A.box(x, b, w, h, A.mix(c, P.dark, on ? .08 : P.night ? .5 : .2)); A.box(x - 2, b, w + 4, 2.4, P.concrete, { flat: 1 }); const n = i > 3 ? 3 : 4, rw = (w - 6) / n; for (let k = 0; k < n; k++) { const rx = x + 3 + k * rw + 1.4, open = (i * 3 + k) % 4; A.box(rx, b + 6, rw - 3, h - 13, on ? A.mix(P.warm, P.white, open * .12) : A.mix(P.dark, P.cool, .12), { flat: 1, lw: .5 }); if (open === 1) A.path([[rx, b + 14], [rx + rw - 3, b + 14]], A.a(P.dark, .5), .7); if (open === 2) A.box(rx + 1.6, b + 6, 5, 8, A.a(P.dark, .55), { flat: 1, line: 0 }); if (open === 3) A.disc(rx + (rw - 3) / 2, b + h - 10, 1.3, on ? P.white : P.dim, 0); } A.path([[x + 1.4, b + 2], [x + 1.4, b + h]], P.red, .8); A.path([[x + 1.4, b + 4], [x + w - 3, b + 4]], P.red, .8); };
  const hook = (A, u, v) => { const { P } = A, x = M.x + 20 + u * 88, b = M.b + M.s * M.n + 40; A.path([[x, b], [x, b - 20 - v * 60]], P.steel, .7); A.box(x - 7, b - 28 - v * 60, 14, 8, P.ochre); A.path([[x - 6, b - 20 - v * 60], [x, b - 14 - v * 60], [x + 6, b - 20 - v * 60]], P.steel, .5); };
  const CARDS = (A, t, n) => { const { P } = A, x = 398, b = 92; for (let c = 0; c < 4; c++) for (let i = 0; i < 6 - ((c * 5) % 4); i++) { const hot = t && Math.floor(t * .35) % 4 === c && i === 0; A.box(x + 5 + c * 32, b + 78 - i * 12.4, 26, 10, hot ? A.up(P.ochre, .3) : A.pick([P.paper, P.paper, P.white, A.mix(P.teal, P.white, .5), A.mix(P.ochre, P.white, .4)]), { flat: 1, lw: .3 }); A.path([[x + 7.4 + c * 32, b + 84.6 - i * 12.4], [x + 22 + c * 32 + (i * 3) % 6, b + 84.6 - i * 12.4]], A.a(P.black, .5), .8); A.path([[x + 7.4 + c * 32, b + 81.4 - i * 12.4], [x + 17 + c * 32 + (i * 5) % 9, b + 81.4 - i * 12.4]], A.a(P.black, .3), .6); } n; };
  R.hall = {
    spots: () => ({ read: [152, 'read', -1], desk: [420, 'write', 1], run: [384, 'operate', -1], comm: [506, 'talk', -1], seats: [[448, 'sit', 1], [482, 'sit', -1], [104, 'sitread', 1]],
      posts: [[232, 'operate', 1], [476, 'write', -1], [44, 'read', -1], [92, 'type', 1], [366, 'operate', -1], [196, 'operate', -1], [532, 'talk', -1], [250, 'read', 1]] }),
    art(A) {
      const { w, h, P, g } = A, c = P.night ? A.mix(P.concrete, P.dark, .3) : A.mix(P.concrete, P.white, .25); A.shell(c, { floor: P.night ? A.mix(P.oak, P.dark, .3) : A.mix(P.oak, P.white, .15), boards: 22, boards2: 1 });
      // ribs of the hall and the light well over the middle
      for (let x = 27; x < w - 14; x += 41) { A.box(x, 8, 9, h - 14, A.mix(c, P.shade, .1), { flat: 1, line: 0 }); A.path([[x, 8], [x, h - 6]], A.a(P.outHi, .5), .6); A.path([[x + 9, 8], [x + 9, h - 6]], A.a(P.shade, .3), .8); } for (const b of [178, 352]) { A.box(12, b, w - 24, 7, A.mix(c, P.shade, .16), { flat: 1, line: 0 }); A.path([[12, b + 7], [w - 12, b + 7]], A.a(P.outHi, .5), .6); }
      A.poly([[234, h - 5], [338, h - 5], [326, h - 26], [246, h - 26]], A.lit ? A.up(P.cool, .25) : A.mix(P.cool, P.dark, .6)); for (let i = 1; i < 6; i++) A.path([[234 + i * 17.3, h - 5], [246 + i * 13.3, h - 26]], P.iron, 1.4); A.glow(286, h - 20, 150, P.cool, .4); A.cone(286, h - 26, 40, 120, P.cool, .2);
      // the sign of the house on the back wall: the open ring
      g.beginPath(); g.arc(286, -372, 25, -1.18, 4.32); g.strokeStyle = P.out; g.lineWidth = 6.4; g.lineCap = 'butt'; g.stroke(); g.strokeStyle = P.brass; g.lineWidth = 5; g.stroke(); A.glow(286, 372, 60, P.warm, .16);
      // long banners on the wall over the research gallery
      for (let i = 0; i < 4; i++) { const x = 34 + i * 46, k = [P.teal, P.copper, P.blue, P.ochre][i], q = A.mix(k, P.dark, P.night ? .42 : .1), b0 = 326 + (i % 2) * 14; A.path([[x - 3, 441], [x + 31, 441]], P.brass, 1.6); A.poly([[x, 440], [x + 28, 440], [x + 28, b0], [x + 14, b0 - 11], [x, b0]], q); A.box(x + 3, b0 + 4, 2, 434 - b0, A.a(P.paper, .22), { flat: 1, line: 0 }); g.beginPath(); if (i === 0) for (let n = 0; n < 3; n++) { g.moveTo(x + 9, -400 + n * 8); g.lineTo(x + 14, -405 + n * 8); g.lineTo(x + 19, -400 + n * 8); } else if (i === 1) { g.moveTo(x + 16, -410); g.lineTo(x + 10, -398); g.lineTo(x + 17, -398); g.lineTo(x + 12, -386); } else if (i === 2) { g.rect(x + 8, -408, 12, 12); g.rect(x + 11, -391, 6, 6); } else { g.arc(x + 14, -397, 7, -1.1, 4.24); } g.strokeStyle = A.a(P.paper, .75); g.lineWidth = 1.5; g.stroke(); A.path([[x + 9, 372], [x + 19, 372]], A.a(P.paper, .4), .8); A.path([[x + 9, 367], [x + 16, 367]], A.a(P.paper, .4), .8); }
      // under the research gallery: shelves of rolled plans, a drawing desk, samples
      A.shelf(16, 6, 62, 78, 5, P.oak, (sx, sb, sw, sh, i) => { if (i % 2) A.binders(sx, sb, sw, sh); else for (let k = 0; k < sw / 6.4 - 1; k++) A.disc(sx + 3.4 + k * 6.4, sb + 3, 2.8, k % 3 ? P.paper : A.mix(P.paper, P.blue, .3)); }); A.table(100, 1.6, 54, 19, P.oak); A.screen(112, 27, 26, 16, 'plan', { stand: 4 }); A.papers(143, 20.8, 5); A.chair(92, 1.2, 1, P.teal); A.drawers(164, 5, 40, 40, 5, P.steel, { cols: 2, label: 1 }); A.crates(167, 45, 34, 15); for (const x of [58, 128, 194]) A.pendant(x, h - 98, { form: 'dome', shade: P.brass, k: .36, wide: 40 }); A.box(96, 56, 52, 26, P.cork, { flat: 1 }); A.notes(98, 57, 46, 22, 9);
      // columns that carry the two rooms hanging in the hall
      for (const x of [226, 340]) { A.box(x, 7, 13, h - 12, A.mix(P.concrete, P.white, .06)); A.path([[x + 4, 8], [x + 4, h - 7]], A.a(P.outHi, .7), 1.2); A.box(x - 2.4, 5, 17.8, 8, P.iron, { flat: 1 }); A.hazard(x, 24, 13, 3); }
      // the great model
      A.foot(M.x - 14, 118); A.box(M.x - 12, 2, 112, 10, P.iron); A.hazard(M.x - 12, 9, 112, 2.4); for (let i = 0; i < M.n; i++) storey(A, i, false);
      const top = M.b + M.n * M.s; for (const x of [M.x - 8, M.x + M.w + 6]) { A.path([[x, 12], [x, top + 10]], P.steel, 1.3); } for (let b = 24; b < top + 8; b += 34) { A.path([[M.x - 11, b], [M.x - 1, b]], P.oak, 2); A.path([[M.x + M.w + 1, b], [M.x + M.w + 10, b]], P.oak, 2); A.path([[M.x - 8, b], [M.x - 1, b + 20]], P.steel, .6); A.path([[M.x + M.w + 6, b], [M.x + M.w, b + 20]], P.steel, .6); }
      A.path([[M.x + 6, top], [M.x + 6, top + 48]], P.ochre, 2.4); A.path([[M.x - 14, top + 40], [M.x + 116, top + 40]], P.ochre, 1.8); A.path([[M.x + 6, top + 48], [M.x - 14, top + 40]], P.ochre, .7); A.path([[M.x + 6, top + 48], [M.x + 90, top + 40]], P.ochre, .7); for (let i = 0; i < 15; i++) A.path([[M.x + 12 + i * 7, top + 40], [M.x + 15.5 + i * 7, top + 43]], P.ochre, .5);
      // the board and the long table
      A.box(394, 78, 138, 118, P.walnut); A.box(398, 82, 130, 110, A.mix(P.cork, P.dark, P.night ? .35 : 0), { flat: 1 }); for (let i = 0; i < 4; i++) A.box(403 + i * 32, 182, 26, 6, [P.dark, P.blue, P.teal, P.green][i], { flat: 1 }); CARDS(A, 0); for (const x of [420, 463, 506]) { A.spot(x, { b: 204, wide: 30, to: 82, k: .2 }); } A.path([[404, 209], [524, 209]], P.iron, 1.4);
      A.table(432, 1.6, 74, 20, P.oak, { d: 13, t: 3 }); A.block(446, 22, 18, 7, 5, P.white); A.block(468, 22, 11, 12, 4, P.teal); A.box(484, 22, 14, 1, P.blue, { flat: 1 }); A.stool(448, 1.4, 12, P.red); A.stool(482, 1.4, 12, P.red); tree(A, 531, 2, .92);
      ring(A, 288, 306, 34, 7, .22, h - 26); ring(A, 442, 258, 66, 12, .32, 290); ring(A, 286, 420, 26, 5, .2, h - 10); A.ambient(P.warm, .05); A.wear(8);
    },
    live(A, t, use) { const lit = Math.min(M.n, use.any); for (let i = 0; i < lit; i++) storey(A, i, true); },
    parts(A, t) { hook(A, (Math.sin(t * .35) + 1) / 2 * .9, (Math.sin(t * .8) + 1) / 2); },
  };

  // Torony: the control room over the hall. One lamp on the board for every session that runs, in the colour of its state.
  const BOARD = (A, x, b, live) => { const { P, g } = A, list = live ? sessions() : [], C = VF.view ? VF.view.COLOR : {}; for (let i = 0; i < 24; i++) { const u = x + 5 + (i % 8) * 7.4, v = b + 24 - Math.floor(i / 8) * 9, s = list[i]; A.box(u - 2.6, v - 2.6, 5.6, 6.4, P.black, { flat: 1, lw: .3 }); g.fillStyle = s ? P[C[s.mark] || 'rest'] : A.a(P.steel, .35); g.fillRect(u - 1.4, -v - 2.4, 3.2, 2); if (s) A.path([[u - 1.6, v - 1.2], [u + 1.8, v - 1.2]], A.a(P.white, .5), .5); } };
  R.tower = {
    spots: w => ({ read: [w * .09, 'read', 1], desk: [w * .33, 'type', 1], run: [w * .66, 'operate', 1], comm: [w * .33, 'talk', 1], seats: [[w * .2, 'sit', 1], [w * .57, 'sit', 1]] }),
    art(A) {
      const { w, h, P, g } = A, c = P.night ? A.mix(P.blue, P.dark, .7) : A.mix(P.blue, P.white, .5); A.shell(c, { floor: A.mix(P.rubber, P.blue, .2) }); for (let b = 10; b < 40; b += 6) A.path([[12, b], [w - 12, b]], A.a(P.shade, .25), .5);
      // slanted glass, the hall behind it
      A.poly([[14, 42], [w * .62, 42], [w * .62 + 5, h - 9], [20, h - 9]], A.mix(P.void, P.blue, .3)); g.save(); g.beginPath(); g.rect(16, -h + 9, w * .62 - 14, h - 51); g.clip(); for (let i = 0; i < 9; i++) A.box(20 + i * 15, 42, 5, 50, A.a(P.concrete, .22), { flat: 1, line: 0 }); g.beginPath(); g.ellipse(72, -66, 25, 5, 0, 0, 7); g.strokeStyle = A.lit ? A.a(P.warm, .75) : A.a(P.brass, .4); g.lineWidth = 1.4; g.stroke(); A.glow(72, 66, 34, P.warm, .26); A.poly([[30, 42], [46, 42], [66, h - 8], [50, h - 8]], A.a(P.white, .07), 0); g.restore(); for (let i = 1; i < 4; i++) A.path([[14 + i * (w * .62 - 14) / 4, 42], [20 + i * (w * .62 - 15) / 4, h - 9]], P.iron, 2);
      // the status board and three clocks
      A.box(w * .665, 40, 62, 36, P.iron, { r: 1 }); BOARD(A, w * .665, 42, 0); for (let i = 0; i < 3; i++) A.clock(w * .7 + i * 19, h - 13, 5);
      // the desk: one long curve of screens
      A.foot(w * .36, 116); A.poly([[w * .37, 1.6], [w * .92, 1.6], [w * .94, 19], [w * .355, 19]], P.steel); A.block(w * .35, 19, w * .6, 2.6, 8, A.mix(P.walnut, P.oak, .3)); for (let i = 0; i < 9; i++) A.disc(w * .39 + i * 12, 12, 1.1, A.lit ? [P.scrInk, P.warm, P.white][i % 3] : P.iron, 0); A.vent(w * .44, 4, 22); A.vent(w * .72, 4, 22);
      A.screen(w * .42, 26, 25, 16, 'radar', { stand: 3 }); A.screen(w * .56, 26, 20, 13, 'term', { stand: 3 }); A.screen(w * .75, 26, 25, 14, 'map', { stand: 3 }); A.path([[w * .4, 22], [w * .385, 31], [w * .4, 34]], P.iron, .9); A.disc(w * .4, 34, 1.4, P.dark); A.mug(w * .7, 22, P.ochre); A.papers(w * .88, 22, 3); A.chair(w * .33, 1.2, 1, P.dark);
      A.shelf(14, 5, 20, 34, 3, P.steel, (sx, sb, sw, sh) => A.binders(sx, sb, sw, sh)); A.tube(w * .42, 54, { k: .16, c: P.cool }); A.wallLamp(w * .96, 60); A.ambient(P.cool, .06);
    },
    live(A, t, use) { const { w } = A; BOARD(A, w * .665, 42, 1); if (use.any) { screen(A, w * .42, 26, 25, 16, 'radar', t); screen(A, w * .56, 26, 20, 13, 'term', t); screen(A, w * .75, 26, 25, 14, 'map', t); } },
  };

  // Mélykutatás: sources on the wall, a string board that joins them, a film reader. Lit low, long evenings.
  const PINS = [[.08, .74], [.26, .4], [.2, .12], [.48, .8], [.52, .3], [.74, .62], [.9, .84], [.88, .2]], JOIN = [[0, 1], [1, 2], [1, 4], [3, 4], [3, 5], [5, 6], [5, 7], [4, 7]];
  const strings = (A, x, b, ww, hh, t) => { const { P } = A, q = i => [x + ww * PINS[i][0], b + hh * PINS[i][1]]; JOIN.forEach(([i, k], n) => A.path([q(i), q(k)], A.a(P.copper, t ? (Math.floor(t * .6) % JOIN.length === n ? 1 : .45) : .7), t && Math.floor(t * .6) % JOIN.length === n ? 1 : .5)); PINS.forEach((p, i) => A.disc(q(i)[0], q(i)[1], 1, P.ochre, 0)); };
  R.research = {
    spots: w => ({ read: [w * .3, 'sitread', 1], desk: [w * .3, 'type', 1], run: [w * .8, 'operate', 1], comm: [w * .6, 'operate', 1], seats: [[w * .2, 'sitread', 1], [w * .9, 'sit', -1], [w * .47, 'sit', -1]], posts: [[w * .6, 'operate', 1], [w * .8, 'operate', 1], [w * .13, 'read', -1], [w * .92, 'read', -1], [w * .47, 'sitread', -1]] }),
    art(A) {
      const { w, h, P } = A, c = P.night ? A.mix(P.teal, P.dark, .66) : A.mix(P.teal, P.white, .5); A.shell(c, { floor: P.night ? A.mix(P.walnut, P.dark, .2) : P.walnut, boards: 13, dado: 22, dadoC: P.night ? A.mix(P.walnut, P.dark, .3) : P.oak }); for (let x = 20; x < w - 14; x += 22) A.box(x, 10, 17, 14, A.up(P.night ? A.mix(P.walnut, P.dark, .3) : P.oak, .04), { flat: 1, lw: .3 });
      A.shelf(14, 6, 38, h - 22, 7, P.walnut, (sx, sb, sw, sh, i) => (i % 3 === 1 ? A.binders(sx, sb, sw, sh) : A.books(sx, sb, sw, sh))); A.box(w * .47, 46, 82, 54, P.walnut); A.box(w * .47 + 2, 48, 78, 50, P.cork, { flat: 1 }); for (const [u, v] of PINS) A.box(w * .47 + 2 + 78 * u - 5, 46 + 50 * v - 5, 10, 8, A.pick([P.paper, P.white, A.mix(P.blue, P.white, .5)]), { flat: 1, lw: .3 }); strings(A, w * .47 + 2, 48, 78, 50, 0);
      for (let i = 0; i < 6; i++) A.screen(w * .245 + (i % 2) * 24, 52 + Math.floor(i / 2) * 16.4, 20, 12.4, ['code', 'graph', 'map', 'bars', 'plan', 'ui'][i], { frame: P.walnut });
      A.table(w * .345, 1.6, 40, 19, P.walnut, { d: 12 }); A.deskLamp(w * .345 + 31, 20.6, -1); A.papers(w * .345 + 8, 20.8, 7); A.papers(w * .345 + 18, 20.8, 3); A.chair(w * .3, 1.2, 1, P.ochre); A.oval(w * .4, 2, 56, 2.4, A.mix(P.red, P.dark, .3), 0);
      // the film reader
      A.box(w * .845, 1.6, 26, 21, P.iron, { r: 1 }); A.box(w * .845 + 2, 22.6, 22, 24, P.steel, { r: 2 }); A.box(w * .845 + 4.4, 26, 17, 15, A.lit ? A.mix(P.warm, P.white, .3) : P.dim, { flat: 1 }); for (let i = 0; i < 5; i++) A.path([[w * .845 + 6, 29 + i * 2.4], [w * .845 + 13 + (i * 5) % 7, 29 + i * 2.4]], A.a(P.dark, .7), .7); A.glow(w * .845 + 13, 33, 30, P.warm, .3); for (const k of [4, 22]) { A.disc(w * .845 + k, 50, 4.4, P.dark); A.disc(w * .845 + k, 50, 1.4, P.steel, 0); }
      A.stool(w * .9, 1.4, 12, P.walnut); A.crates(w * .64, 5, 34, 17, { colors: [P.cork, P.cloth, P.walnut] }); A.pendant(w * .4, 14, { form: 'globe', s: .9, k: .34 }); A.pendant(w * .72, 14, { form: 'globe', s: .9, k: .3 }); A.ambient(P.warm, .06); A.wear(3);
    },
    live(A, t, use) { const { w } = A; if (!use.any) return; const n = Math.floor(t * .5) % 6; for (const i of [n, (n + 3) % 6]) screen(A, w * .245 + (i % 2) * 24, 52 + Math.floor(i / 2) * 16.4, 20, 12.4, ['code', 'graph', 'map', 'bars', 'plan', 'ui'][i], t); strings(A, w * .47 + 2, 48, 78, 50, t); },
  };

  // Előhívó: trays under a red lamp, an enlarger, the line. A print hangs there for every page that went out while this view was open.
  const sheet = (A, x, b, s, i, k = 1) => { const { P, g } = A; g.save(); g.globalAlpha *= k; A.box(x, b, 13 * s, 16 * s, P.paper, { flat: 1, lw: .4 }); const v = i % 5; if (v === 0) { A.box(x + 1.4 * s, b + 8 * s, 10 * s, 6 * s, P.dark, { flat: 1, line: 0 }); A.box(x + 1.4 * s, b + 4 * s, 7 * s, 1.2 * s, P.dark, { flat: 1, line: 0 }); } else if (v === 1) for (let q = 0; q < 4; q++) A.box(x + 1.6 * s + q * 2.6 * s, b + 2 * s, 1.8 * s, (4 + (q * 5) % 8) * s, P.dark, { flat: 1, line: 0 }); else if (v === 2) { A.disc(x + 6.5 * s, b + 9 * s, 4 * s, null, P.dark, 1.2 * s); A.box(x + 2 * s, b + 2 * s, 9 * s, 1 * s, P.dark, { flat: 1, line: 0 }); } else if (v === 3) for (let q = 0; q < 6; q++) A.box(x + (1.6 + (q % 3) * 3.6) * s, b + (3 + Math.floor(q / 3) * 6) * s, 2.8 * s, 4.6 * s, P.dark, { flat: 1, line: 0 }); else { A.poly([[x + 1.4 * s, b + 2 * s], [x + 6 * s, b + 11 * s], [x + 11.6 * s, b + 2 * s]], P.dark, 0); A.disc(x + 9 * s, b + 12 * s, 1.5 * s, P.dark, 0); } g.restore(); };
  R.darkroom = {
    prints: 0, last: -1e9,
    spots: w => ({ read: [w * .9, 'read', -1], desk: [w * .5, 'operate', 1], run: [w * .24, 'operate', -1], comm: [w * .72, 'proud', -1], seats: [[w * .38, 'stand', 1], [w * .92, 'stand', -1]] }),
    art(A) {
      const { w, h, P } = A, red = '#a8283a', c = P.night ? A.mix('#4a1c26', P.dark, .35) : A.mix('#8a4a52', P.white, .3); A.shell(c, { floor: A.mix(c, P.dark, .45) }); A.tiles(9, 9, 7, 44, A.a(P.shade, .2));
      A.table(14, 1.6, 36, 22, P.dark); A.box(17, 23.6, 26, 2, P.white, { flat: 1 }); A.path([[41, 25], [41, 64]], P.steel, 2.4); A.poly([[22, 50], [38, 50], [35, 60], [25, 60]], P.iron); A.box(24, 60, 12, 9, P.iron, { r: 2 }); A.poly([[27, 50], [33, 50], [32, 45], [28, 45]], P.dark); A.path([[30, 60], [41, 57]], P.steel, 1.6); A.cone(30, 45, 2, 9, P.neutral, .3, 26);
      // the wet side: three trays, tongs, a tap
      A.table(w * .54, 1.6, 74, 20, P.steel, { d: 10 }); ['blue', 'ochre', 'white'].forEach((k, i) => { A.poly([[w * .54 + 2 + i * 24, 26.4], [w * .54 + 24 + i * 24, 26.4], [w * .54 + 22 + i * 24, 21.8], [w * .54 + 4 + i * 24, 21.8]], A.mix(P[k], P.white, .35)); A.path([[w * .54 + 4 + i * 24, 25.4], [w * .54 + 22 + i * 24, 25.4]], A.a(P.glassHi, .6), .9); }); A.path([[w * .95, 22], [w * .95, 36], [w * .91, 36], [w * .91, 32]], P.steel, 1.6);
      A.box(w * .3, 40, 40, 1.6, P.oak); A.jars(w * .3 + 1, 41.6, 38, 13, [P.walnut, P.copper, P.walnut, P.dark]); A.path([[52, 70], [w - 14, 72]], P.white, .5); for (let i = 0; i < 7; i++) A.box(60 + i * 15.6, 69.4 + i * .24, 1.4, 3.4, P.oak, { flat: 1, lw: .2 });
      for (const [x, s] of [[w * .42, 1], [w * .8, 1]]) { A.path([[x, h - 2], [x, h - 9]], P.iron, 1); A.box(x - 5, h - 16, 10, 7, P.iron, { r: 1 }); A.box(x - 3.6, h - 15.4, 7.2, 4.4, A.lit ? A.up(red, .45) : A.mix(red, P.dark, .6), { r: 1 }); A.glow(x, h - 14, 78, red, .62 * s); A.cone(x, h - 16, 5, 44, red, .3); } A.ambient(red, .14); A.clock(w * .3 + 53, 47, 5.4);
    },
    live(A, t, use) { const { w } = A, n = Math.min(7, R.darkroom.prints), now = Date.now(), age = (now - R.darkroom.last) / 1000; for (let i = 0; i < n; i++) sheet(A, 54.5 + i * 15.6, 54, .96, R.darkroom.prints - n + i, i === n - 1 ? Math.min(1, age / 6) : 1); if (use.any) { const k = Math.floor(t / 9) % 3, f = (t / 9) % 1; sheet(A, w * .54 + 8 + k * 24, 22.4, .62, 3 + Math.floor(t / 27), k ? 1 : f); lamp; } },
  };

  // Vitaterem: a round table under a ring of light, a microphone at every seat; the one who speaks has the lamp.
  const SEATS = [.2, .32, .68, .8, .1, .9], MICS = [.41, .47, .53, .59];
  R.debate = {
    spots: w => ({ read: [w * .1, 'read', 1], desk: [w * .32, 'sit', 1], run: [w * .8, 'operate', -1], comm: [w * .32, 'sit', 1], seats: SEATS.slice(1, 4).map((k, i) => [w * k, 'sit', i ? -1 : 1]), posts: [[w * .68, 'sit', -1], [w * .2, 'sit', 1], [w * .8, 'sit', -1], [w * .92, 'talk', -1], [w * .08, 'talk', 1]] }),
    art(A) {
      const { w, h, P } = A, c = P.night ? A.mix(P.plum, P.dark, .62) : A.mix(P.plum, P.white, .55); A.shell(c, { floor: A.mix(P.plum, P.dark, .5) }); for (let x = 16; x < w - 16; x += 14) { A.box(x, 11, 11, h - 22, A.mix(P.walnut, P.dark, ((x * 7) % 5) * .07 + (P.night ? .22 : 0)), { flat: 1, lw: .3 }); }
      A.oval(w * .5, 3, 98, 3.4, A.mix(P.ochre, P.plum, .6), 0); A.oval(w * .5, 3, 88, 2.6, A.mix(P.plum, P.dark, .3), 0);
      // two boards: for and against
      for (const [x, c1, s] of [[w * .13, P.teal, 'MELLETTE'], [w * .66, P.copper, 'ELLENE']]) { A.box(x, 48, 50, 38, P.white, { r: 1 }); A.box(x, 78, 50, 8, c1, { flat: 1 }); A.text(s, x + 25, 80, 6, P.white, { align: 'center', weight: 600 }); for (let i = 0; i < 5; i++) A.path([[x + 5, 73 - i * 5], [x + 5 + A.rnd(16, 38), 73 - i * 5]], A.a(P.dark, .6), .9); }
      for (const k of [.2, .32]) { A.path([[w * k, 2], [w * k, 13]], P.iron, 1.6); A.box(w * k - 7, 12, 13, 3, P.ochre, { r: 1 }); A.box(w * k - 9, 13, 3, 16, P.ochre, { r: 1.4 }); } for (const k of [.68, .8]) { A.path([[w * k, 2], [w * k, 13]], P.iron, 1.6); A.box(w * k - 6, 12, 13, 3, P.ochre, { r: 1 }); A.box(w * k + 6, 13, 3, 16, P.ochre, { r: 1.4 }); }
      A.oval(w * .5, 3.4, 20, 2.6, P.iron); A.poly([[w * .5 - 5, 3], [w * .5 + 5, 3], [w * .5 + 9, 18], [w * .5 - 9, 18]], P.walnut); A.oval(w * .5, 19, 39, 4, P.walnut); A.oval(w * .5, 20.4, 39, 4, P.oak); A.oval(w * .5, 20.6, 31, 2.8, A.mix(P.green, P.dark, .2), 0); for (const k of MICS) { A.path([[w * k, 21], [w * k + (k < .5 ? -2 : 2), 28]], P.iron, .7); A.disc(w * k + (k < .5 ? -2 : 2), 28.6, 1.2, P.dark); } A.papers(w * .49, 21, 3); A.mug(w * .44, 21); A.mug(w * .55, 21);
      ring(A, w * .5, h - 26, 34, 5.4, .4, h - 4); A.cone(w * .5, h - 28, 30, 56, P.warm, .2, 18); A.ambient(P.warm, .05); A.wear(2);
    },
    live(A, t, use) { const { w, P } = A; if (use.comm || use.any > 1) { const k = MICS[Math.floor(t / 4.5) % 4]; lamp(A, w * k + (k < .5 ? -2 : 2), 28.6, 1.5, P.warm, .75); } },
  };
  R.areaParts = { ring, tree, sheet };
})(typeof self !== 'undefined' ? self : this);
