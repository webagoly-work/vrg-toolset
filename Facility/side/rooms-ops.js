// rooms-ops.js: Tervezés. An engineer's office: walnut, green lamps, paper, things measured by hand.
(function (root) {
  'use strict';
  const VF = root.VF, R = VF.rooms, { screen, steam, wheel } = R.parts;
  const panel = (A, step = 26, o = {}) => { const { w, h, P } = A, c = P.night ? A.mix(P.walnut, P.dark, .25) : A.mix(P.walnut, P.oak, .45); A.shell(o.wall || c, { floor: P.night ? A.down(P.wood, .25) : P.wood, boards: 11, boards2: 1, dado: o.dado == null ? 26 : o.dado, dadoC: o.wall ? c : A.down(c, .18) }); for (let x = 14 + step * .2; x < w - 16; x += step) { A.box(x, 12, step - 5, 17, A.up(c, .04), { flat: 1, lw: .4 }); if (!o.wall) A.box(x, 37, step - 5, h - 50, A.up(c, .04), { flat: 1, lw: .4 }); } return c; };
  // a wiring plan on paper: rooms, sockets, runs
  const plan = (A, x, b, w, h, c) => { const k = c || A.a(A.P.blue, .9); A.g.lineJoin = 'miter'; A.path([[x + w * .06, b + h * .1], [x + w * .94, b + h * .1], [x + w * .94, b + h * .88], [x + w * .06, b + h * .88], [x + w * .06, b + h * .1]], k, .8); A.path([[x + w * .4, b + h * .1], [x + w * .4, b + h * .5], [x + w * .06, b + h * .5]], k, .6); A.path([[x + w * .62, b + h * .88], [x + w * .62, b + h * .44], [x + w * .94, b + h * .44]], k, .6); A.path([[x + w * .14, b + h * .2], [x + w * .5, b + h * .2], [x + w * .5, b + h * .7], [x + w * .85, b + h * .7]], A.a(A.P.red, .9), .5); for (const [u, v] of [[.14, .2], [.3, .2], [.5, .45], [.7, .7], [.85, .7], [.2, .7]]) A.disc(x + w * u, b + h * v, Math.max(.7, w * .013), A.P.red, 0); };

  // Rajzterem: two tilted boards under green lamps, the plan of the day on the wall.
  const BOARD = (A, x, s = 1) => { const { P } = A; A.foot(x, 46 * s); A.path([[x + 8, 1.5], [x + 21, 24]], P.iron, 1.8); A.path([[x + 38, 1.5], [x + 21, 24]], P.iron, 1.8); A.path([[x + 11, 6.6], [x + 35, 6.6]], P.iron, 1); A.disc(x + 21, 24, 1.8, P.brass); A.poly([[x, 21], [x + 46 * s, 43], [x + 45 * s, 45.4], [x - 1, 23.4]], P.oak); A.poly([[x + 4, 24.6], [x + 42 * s, 43], [x + 41 * s, 44], [x + 3, 25.6]], P.paper); A.path([[x + 10, 28.4], [x + 32, 39]], P.blue, .6); A.poly([[x - 1.6, 21], [x + 2, 20.2], [x + 2, 23], [x - 1.4, 24]], P.wood); A.path([[x + 28, 36], [x + 26, 50], [x + 14, 57]], P.brass, .9); A.poly([[x + 9, 52.6], [x + 18, 58], [x + 15.4, 60.4], [x + 6.4, 56]], P.green); A.glow(x + 11, 50, 28, P.warm, .34); A.cone(x + 11, 54, 5, 22, P.warm, .2, 24); };
  R.drafting = {
    spots: w => ({ read: [w * .1, 'read', 1], desk: [w * .47, 'write', 1], run: [w * .8, 'operate', 1], comm: [w * .92, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; panel(A, 28);
      A.frame(w * .36, 44, 92, 56, P.wood, (x, b, ww, hh) => { A.box(x, b, ww, hh, A.mix(P.paper, P.blue, .12), { flat: 1, line: 0 }); plan(A, x, b, ww, hh); A.box(x + ww - 22, b + 2, 20, 9, P.paper, { flat: 1, lw: .3 }); }); A.spot(w * .42, { wide: 34, to: 46, k: .13 }); A.spot(w * .6, { wide: 34, to: 46, k: .13 });
      // the plan chest with rolls on top
      A.drawers(14, 5, 54, 30, 7, P.oak, { d: 10, label: 1 }); for (let i = 0; i < 6; i++) A.disc(20 + i * 6.4 + (i % 2), 38.4, 2.9, i % 3 ? P.paper : A.mix(P.paper, P.blue, .3)); for (let i = 0; i < 3; i++) A.disc(26 + i * 6.4, 43.6, 2.9, P.paper); A.disc(41, 38.4, 1, P.dark, 0);
      A.box(18, 56, 40, 30, P.cork); A.notes(20, 58, 36, 26, 9);
      BOARD(A, w * .5); BOARD(A, w * .27, .92); A.stool(w * .245, 1.4, 14, P.leaf);
      // the plotter
      A.block(w * .82, 1.6, 40, 25, 8, P.white, { top: P.steel }); A.box(w * .82 + 3, 22, 34, 3, P.dark, { flat: 1 }); A.box(w * .82 + 8, 6, 24, 16, P.paper, { flat: 1 }); plan(A, w * .82 + 9, 7, 22, 13); A.box(w * .82 + 3, 3, 34, 3.6, P.iron, { r: 1.6 });
      A.box(w * .72, 1.6, 10, 15, P.copper, { r: 1 }); for (let i = 0; i < 6; i++) A.path([[w * .72 + 2 + i * 1.3, 15], [w * .72 - 2 + i * 2.8, 40 + A.rnd(0, 9)]], i % 2 ? P.paper : P.oak, 1.7);
      A.clock(w * .755, h - 24, 7); A.path([[w * .86, 60], [w * .86, 88]], P.wood, 1.6); A.path([[w * .845, 86], [w * .875, 86]], P.wood, 2.2); A.poly([[w * .885, 62], [w * .93, 62], [w * .885, 86]], A.a(P.ochre, .35)); A.plant(w - 18, 2, 1, 'tall');
      A.pendant(w * .16, 16, { shade: P.green, k: .34 }); A.pendant(w * .74, 16, { shade: P.green, k: .34 }); A.ambient(P.warm, .07); A.wear(3);
    },
    live(A, t, use) { const { w, P } = A; if (use.run) { const k = (t * .32) % 1; A.box(w * .82 + 4 + 28 * Math.abs(Math.sin(t * 2.1)), 22.4, 4, 2.4, P.ochre, { flat: 1 }); A.box(w * .82 + 8, 6, 24, 16, P.paper, { flat: 1 }); A.g.save(); A.g.beginPath(); A.g.rect(w * .82 + 8, -22, 24, 16 * k); A.g.clip(); plan(A, w * .82 + 9, 7, 22, 13); A.g.restore(); } if (use.desk) { const x = w * .5, k = (Math.sin(t * .9) + 1) / 2; A.path([[x + 14 + k * 16, 30 + k * 7.8], [x + 18 + k * 16, 40 + k * 7.8]], P.brass, 1); A.path([[x + 10, 28.4], [x + 12 + k * 22, 29.4 + k * 10.4]], P.red, .7); } },
  };

  // Árazó: a wall of little drawers, the price board, a scale and an adding machine under a banker's lamp.
  const FLAPS = (A, w, h, t) => { const { P } = A; for (let r = 0; r < 4; r++) { A.box(w * .38, h - 26 - r * 9, 34, 7.4, P.black, { flat: 1, lw: .3 }); for (let i = 0; i < 4; i++) { const x = w * .38 + 40 + i * 7.6, turn = t && Math.floor(t * 1.2 + r * 3) % 8 === i; A.box(x, h - 26 - r * 9, 6.8, 7.4, P.black, { flat: 1, lw: .3 }); A.text(String((r * 7 + i * 3 + (t ? Math.floor(t * .3 + r) : 0)) % 10), x + 3.4, h - 24.6 - r * 9, 6.6, A.lit ? P.neutral : P.dim, { align: 'center', weight: 600 }); if (turn) A.box(x, h - 22.6 - r * 9, 6.8, .8 + 2.6 * Math.abs(Math.sin(t * 9)), P.iron, { flat: 1, line: 0 }); } A.box(w * .38 + 2, h - 23 - r * 9, 14 + (r * 7) % 13, 1.4, A.a(P.neutral, A.lit ? .8 : .3), { flat: 1, line: 0 }); } };
  R.pricing = {
    spots: w => ({ read: [w * .36, 'sitread', 1], desk: [w * .36, 'type', 1], run: [w * .78, 'operate', 1], comm: [w * .9, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; panel(A, 24, { wall: P.night ? A.mix(P.green, P.dark, .55) : A.mix(P.green, P.white, .45), dado: 32 });
      A.drawers(12, 5, 34, h - 22, 11, P.oak, { cols: 4 }); A.box(w * .38 - 4, h - 58, 78, 44, P.walnut); FLAPS(A, w, h, 0);
      A.table(w * .44, 1.6, 64, 19, P.walnut, { d: 10 }); A.box(w * .44, 5, 15, 13, P.walnut); A.deskLamp(w * .44 + 14, 20.6, 1); A.box(w * .44 + 34, 20.6, 11, 6, P.dark, { r: 1 }); for (let i = 0; i < 8; i++) A.disc(w * .44 + 36.4 + (i % 4) * 2.2, 22.4 + Math.floor(i / 4) * 2, .7, P.white, 0); A.curve(w * .44 + 39, 27, w * .44 + 38, 34, w * .44 + 46, 32, P.paper, 1.6); A.papers(w * .44 + 24, 20.8, 6);
      // the scale
      const sx = w * .86; A.box(sx - 7, 20.6, 14, 2, P.brass, { r: 1 }); A.path([[sx, 22], [sx, 42]], P.brass, 1.2); A.path([[sx - 9, 40], [sx + 9, 41.4]], P.brass, 1); for (const k of [-9, 9]) { A.path([[sx + k, 40.6], [sx + k - 3.4, 31]], P.brass, .4); A.path([[sx + k, 40.6], [sx + k + 3.4, 31]], P.brass, .4); A.arc(sx + k, 31, 3.6, Math.PI, 6.283, P.brass, 1); }
      A.chair(w * .36, 1.2, 1, P.red); A.pendant(w * .3, 14, { shade: P.brass, k: .3 }); A.ambient(P.warm, .06); A.wear(2);
    },
    live(A, t, use) { const { w, h, P } = A; if (use.any) FLAPS(A, w, h, t); if (use.desk) A.curve(w * .44 + 39, 27, w * .44 + 36, 36 + 2 * Math.sin(t), w * .44 + 48 + 2 * Math.sin(t * .8), 30, P.paper, 1.6); },
  };

  // Anyagraktár: cable drums, coils, conduit and crates on steel racks; the picking cage runs along its rail.
  const drum = (A, x, b, r, c) => { const { P } = A; A.disc(x, b + r, r, P.wood); A.disc(x, b + r, r * .74, c); for (let k = .34; k < .74; k += .1) A.arc(x, b + r, r * k, 0, 6.3, A.down(c, .25), .4); A.disc(x, b + r, r * .26, P.wood); A.disc(x, b + r, r * .09, P.dark, 0); };
  const cage = (A, x) => { const { h, P } = A; A.box(x - 9, h - 17, 18, 4, P.ochre); A.path([[x, h - 17], [x, h - 34]], P.iron, .8); A.path([[x - 5, h - 34], [x + 5, h - 34], [x + 4, h - 37.6]], P.iron, 1.2); };
  R.store = {
    spots: w => ({ read: [w * .2, 'read', -1], desk: [w * .8, 'write', 1], run: [w * .5, 'operate', -1], comm: [w * .92, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; A.shell(P.night ? A.mix(P.concrete, P.walnut, .35) : A.mix(P.concrete, P.oak, .3), { floor: P.concrete, boards: 40, wall: () => A.bricks(18, 8, 7, h) });
      for (const x of [14, w * .46]) { const ww = w * .38; A.foot(x, ww); for (const k of [x, x + ww / 2, x + ww - 2]) A.box(k, 4, 2, h - 26, P.blue, { flat: 1 }); for (const b of [4, 32, 58]) { A.box(x, b, ww, 2.4, P.ochre, { flat: 1 }); } }
      const L = 14, D = w * .46, ww = w * .38; drum(A, L + 14, 6.4, 11.6, P.red); drum(A, L + 40, 6.4, 10, P.blue); drum(A, L + 60, 6.4, 7.4, P.ochre); A.crates(L + 4, 34.4, ww - 6, 21, { min: 10, max: 18 }); for (let i = 0; i < 5; i++) { A.disc(L + 11 + i * 13, 67, 6.4, null, A.pick([P.white, P.red, P.dark, P.blue]), 2.4); }
      A.crates(D + 4, 6.4, ww * .55, 22, { min: 11, max: 20 }); drum(A, D + ww - 14, 6.4, 11, P.green); for (let i = 0; i < 9; i++) A.box(D + 4, 34.4 + i * 1.9, ww - 8 - (i % 3) * 4, 1.6, i % 2 ? P.white : P.steel, { flat: 1, lw: .25 }); A.crates(D + 4, 60.4, ww - 8, 15, { colors: [P.teal, P.cork, P.steel] });
      A.path([[10, h - 12], [w - 10, h - 12]], P.steel, 2.2); cage(A, w * .5);
      A.table(w * .855, 1.6, 22, 24, P.steel); A.screen(w * .855 + 5, 30, 12, 9, 'bars', { stand: 2 }); A.path([[w * .43, 2], [w * .455, 76]], P.oak, 1.4); A.path([[w * .4, 2], [w * .425, 76]], P.oak, 1.4); for (let i = 0; i < 9; i++) A.path([[w * .4028 + i * .72, 8 + i * 8], [w * .4328 + i * .72, 8 + i * 8]], P.oak, 1);
      A.tube(w * .14, 52, { b: h - 7, c: P.neutral, k: .3 }); A.tube(w * .55, 52, { b: h - 7, c: P.neutral, k: .3 }); A.ambient(P.neutral, .05); A.wear(5);
    },
    live(A, t, use) { const { w, P } = A; if (use.run) { const x = w * (.5 + .34 * Math.sin(t * .55)); A.g.fillStyle = A.a(P.shade, .0); cage(A, x); A.box(x - 4, A.h - 44, 8, 6.4, P.cork); } if (use.desk) screen(A, w * .855 + 5, 30, 12, 9, 'bars', t); },
  };

  // Ügyféltárgyaló: a living room rather than an office: armchairs, the model of the house on the table, coffee.
  const house = (A, x, b, s, glow) => { const { P } = A; A.box(x, b, 17 * s, 9 * s, P.white); A.poly([[x - 1.5, b + 9 * s], [x + 18.5 * s, b + 9 * s], [x + 13 * s, b + 15.4 * s], [x + 4 * s, b + 15.4 * s]], P.red); for (const k of [2.4, 7.4, 12.4]) A.box(x + k * s, b + 3.4 * s, 2.8 * s, 3.4 * s, glow ? A.mix(P.dark, P.warm, glow) : P.dark, { flat: 1, lw: .3 }); };
  R.client = {
    spots: w => ({ read: [w * .27, 'sitread', 1], desk: [w * .56, 'write', -1], run: [w * .84, 'operate', 1], comm: [w * .72, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; panel(A, 22, { wall: P.night ? A.mix(P.plum, P.walnut, .55) : A.mix(P.plum, P.white, .6), dado: 24 }); for (let x = 16; x < w - 14; x += 9) for (let b = 38; b < h - 8; b += 9) A.disc(x + (b / 9 | 0) % 2 * 4.5, b, .6, A.a(P.brass, .5), 0);
      A.oval(w * .43, 2.6, 50, 2.6, P.red); A.oval(w * .43, 2.6, 43, 1.9, A.mix(P.red, P.paper, .3), 0);
      A.frame(w * .33, 52, 38, 26, P.brass, (x, b, ww, hh) => { A.box(x, b, ww, hh, A.mix(P.blue, P.paper, .4), { flat: 1, line: 0 }); A.poly([[x, b], [x, b + 9], [x + 12, b + 17], [x + 22, b + 8], [x + 31, b + 14], [x + ww, b + 6], [x + ww, b]], P.green, 0); A.disc(x + 29, b + 20, 2.6, P.paper, 0); }); A.wallLamp(w * .26, 60); A.wallLamp(w * .63, 60);
      // armchairs round a low table
      A.box(w * .17, 3, 23, 9, P.green, { r: 3 }); A.box(w * .17 - 3, 5, 7, 23, A.down(P.green, .1), { r: 3 }); A.box(w * .17 + 1, 11, 20, 4, A.up(P.green, .08), { r: 1.6 }); A.table(w * .37, 1.6, 34, 12, P.walnut, { d: 7 }); house(A, w * .42, 16, 1); A.mug(w * .385, 14); A.mug(w * .545, 14);
      A.box(w * .64, 3, 21, 9, P.green, { r: 3 }); A.box(w * .64 + 17, 5, 7, 22, A.down(P.green, .1), { r: 3 });
      A.drawers(w * .84, 4, 24, 22, 2, P.walnut, { cols: 2 }); A.box(w * .84 + 3, 28.6, 10, 12, P.iron, { r: 1.4 }); A.box(w * .84 + 5, 29.6, 6, 4, P.black, { flat: 1 }); A.mug(w * .84 + 7, 29.6); for (let i = 0; i < 3; i++) A.mug(w * .84 + 15 + i * 2.8, 28.8); A.plant(20, 2, 1.25, 'fan');
      A.pendant(w * .47, 13, { form: 'dome', shade: P.brass, k: .34, wide: 46 }); A.ambient(P.warm, .10);
    },
    live(A, t, use) { const { w } = A; if (use.comm || use.desk) house(A, w * .42, 16, 1, .6 + .3 * Math.sin(t * .8)); if (use.any) steam(A, w * .39, 17, t, 3, 2.4); if (use.run) steam(A, w * .84 + 8, 34, t, 4, 3.4); wheel; },
  };
})(typeof self !== 'undefined' ? self : this);
