// rooms-surface.js: Felszín. Above the ground: daylight or the night outside, light plaster, oak, glass.
(function (root) {
  'use strict';
  const VF = root.VF, R = VF.rooms, { screen, leds, lamp } = R.parts;

  // Fogadó: the way in. Reception under the ring of the logo, globe lamps, a wall of glass to the street.
  R.lobby = {
    spots: w => ({ read: [w * .13, 'read', -1], desk: [w * .4, 'type', 1], run: [w * .7, 'operate', 1], comm: [w * .56, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A, wall = A.mix(P.white, P.oak, .38);
      A.shell(P.night ? A.down(wall, .5) : wall, { floor: A.mix(P.concrete, P.white, .3), boards: 24, boards2: 1 });
      A.window(w * .6, 12, w * .36, h - 32, { bars: [0, .62, 1] }); A.window(16, 58, 52, h - 82, { cols: 2 });
      // the slatted wall and the ring over the desk
      for (let x = w * .27; x < w * .565; x += 4.6) A.box(x, 8, 2.6, h - 18, A.mix(P.walnut, P.oak, .35), { flat: 1, lw: .25 });
      const cx = w * .42, cb = h * .66; A.disc(cx, cb, 21, P.plate, 0); A.g.lineCap = 'round'; for (const [r, lw, c] of [[19, 3.4, P.brass], [13.4, 1.2, P.brass]]) A.arc(cx, cb, r, -.9, 4.05, c, lw); A.disc(cx, cb, 5, A.lit ? P.neutral : P.iron, 0); A.glow(cx, cb, 58, P.warm, .5);
      // reception: a long counter with a stone top
      A.foot(w * .435, 78); A.block(w * .435, 1.5, 78, 22, 10, A.mix(P.walnut, P.dark, .3), { top: P.white }); for (let i = 0; i < 6; i++) A.box(w * .435 + 3 + i * 12.4, 4, 10.4, 16, A.mix(P.walnut, P.wood, .4), { flat: 1, lw: .3 }); A.box(w * .435 - 2, 23, 82, 2, P.white);
      A.screen(w * .435 + 12, 29, 20, 13, 'ui', { stand: 2 }); A.plant(w * .435 + 70, 25, .55, 'bush'); A.papers(w * .435 + 44, 25.2, 4); A.chair(w * .4, 1);
      // the notice board, a bench, plants, the turnstile
      A.frame(18, 14, 44, 34, P.iron, (x, b, ww, hh) => { A.box(x, b, ww, hh, P.cork, { flat: 1, line: 0 }); A.notes(x + 2, b + 2, ww - 5, hh - 5, 10); });
      A.box(w * .62, 8, 52, 4, P.oak); A.box(w * .62 + 4, 1.5, 3, 7, P.iron, { flat: 1 }); A.box(w * .62 + 45, 1.5, 3, 7, P.iron, { flat: 1 }); A.box(w * .62, 12, 52, 3, P.teal, { r: 1.4 });
      A.box(w * .735, 1.5, 12, 24, P.steel, { r: 1.5 }); A.screen(w * .735 + 2, 15, 8, 7, 'ui'); A.path([[w * .735 + 12, 18], [w * .735 + 25, 18]], P.steel, 1.6);
      A.plant(w - 30, 2, 1.45, 'tall'); A.plant(76, 2, .9, 'fan'); A.clock(w * .585, h - 26, 6.5);
      for (const [x, d] of [[w * .2, 26], [w * .33, 18], [w * .67, 22], [w * .84, 30]]) A.pendant(x, d, { form: 'globe', k: .34, wide: 30 });
      A.ambient(P.warm, .10); A.text('VARLER', cx, 28, 7, P.night ? A.a(P.ink, .7) : P.white, { align: 'center', weight: 600 });
    },
    live(A, t, use) { const { w } = A; if (use.desk || use.comm) screen(A, w * .435 + 12, 29, 20, 13, 'ui', t); if (use.run) screen(A, w * .735 + 2, 15, 8, 7, 'ui', t * 1.4); },
  };

  // Asztal-stúdió: the desktop itself is made here: panes of the interface hang on the wall like sheets, one wide desk of screens.
  const PANES = [[0, 0, 34, 22], [37, 0, 26, 30], [0, 25, 34, 24], [66, 6, 30, 20], [37, 33, 26, 16], [66, 29, 30, 20]];
  R.deskstudio = {
    spots: w => ({ read: [w * .1, 'read', 1], desk: [w * .3, 'type', 1], run: [w * .74, 'operate', 1], comm: [w * .9, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A, wall = P.night ? A.mix(P.cloth, P.dark, .35) : A.mix(P.white, P.cloth, .25);
      A.shell(wall, { floor: P.oak, boards: 13, wall: () => A.bricks(15, 6.2, 7, h, A.a(P.white, .10)) });
      A.window(16, h - 40, 60, 26, { cols: 3 });
      // the wall of panes, on two rails
      const x0 = w * .49, b0 = 34; for (const y of [b0 + 14, b0 + 44]) A.path([[x0 - 6, y], [w - 14, y]], P.steel, .8); PANES.forEach(([x, y, a, c], i) => { if (x0 + x + a > w - 12) return; A.box(x0 + x - .8, b0 + y - .8, a + 1.6, c + 1.6, P.dark, { r: 1 }); A.box(x0 + x, b0 + y, a, c, A.mix(P.screen, P.teal, .16 + (i % 3) * .1), { flat: 1, line: 0 }); VF.kit.picture(A, x0 + x + 2, b0 + y + 2, a - 4, c - 4, i % 3 === 1 ? 'code' : 'ui', i * 5, 0, A.lit ? .7 : .25); }); A.glow(x0 + 50, b0 + 24, 72, P.scrInk, .16);
      // the desk
      A.table(w * .345, 1.6, 84, 19, P.oak, { d: 11, legC: P.iron }); for (const [x, ww, k] of [[w * .345 + 6, 22, 'ui'], [w * .345 + 31, 30, 'code'], [w * .345 + 64, 14, 'plan']]) A.screen(x, 26, ww, ww > 20 ? 15 : 19, k, { stand: 2.4 }); A.mug(w * .345 + 58, 21); A.box(w * .345 + 8, 21, 15, 1.1, P.dark, { flat: 1 }); A.chair(w * .3, 1.2, 1, P.teal);
      A.shelf(12, 6.4, 25, 50, 4, P.oak, (x, b, ww, hh, i) => (i % 2 ? A.crates(x, b, ww, hh) : A.books(x, b, ww, hh))); A.plant(24, 57, .7, 'fan');
      A.box(w * .77, 1.6, 9, 27, P.iron, { r: 1 }); A.box(w * .77 - 3, 27, 15, 3.4, P.steel, { r: 1 }); leds0(A, w * .77 - 1, 28);
      A.sofa(w - 46, 1.6, 34, P.ochre); A.pendant(w * .5, 14, { form: 'dome', k: .5 }); A.pendant(w * .22, 20, { form: 'dome', k: .3 }); A.ambient(P.warm, .09); A.wear(2);
    },
    live(A, t, use) { const { w, P } = A, x0 = w * .49, b0 = 34; if (use.desk) { screen(A, w * .345 + 6, 26, 22, 15, 'ui', t); screen(A, w * .345 + 31, 26, 30, 15, 'code', t); } if (use.any) { const i = Math.floor(t * .35) % PANES.length, [x, y, a, c] = PANES[i]; if (x0 + x + a < w - 12) A.box(x0 + x, b0 + y, a, c, A.a(P.scrInk, .05 + .05 * Math.sin((t * .35 % 1) * Math.PI)), { flat: 1, line: P.scrInk, lw: .7 }); } if (use.run) leds(A, w * .77 - 1, 27.5, 11, 2.4, 5, 1, t * 2); },
  };
  const leds0 = (A, x, b) => { for (let i = 0; i < 4; i++) A.disc(x + 1.6 + i * 2.8, b + .8, .7, [A.P.white, A.P.ochre, A.P.teal, A.P.red][i], 0); };

  // Készülékműhely: phones and tablets on test: a wall of them, all awake at once.
  const farm = (w, f) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) f(w * .5 + i * 10.6, 34 + j * 16.4, (i * 5 + j * 3) % 7 === 0 ? 9.4 : 6.4, 12, i * 3 + j); };
  R.devices = {
    spots: w => ({ read: [w * .09, 'read', 1], desk: [w * .27, 'type', 1], run: [w * .72, 'operate', 1], comm: [w * .92, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; A.shell(A.mix(P.blue, P.concrete, P.night ? .62 : .5), { floor: A.mix(P.rubber, P.concrete, .35), dado: 20, dadoC: A.mix(P.blue, P.dark, P.night ? .55 : .1) });
      A.box(w * .5 - 5, 29, 94, 54, P.dark, { r: 2 }); farm(w, (x, b, ww, hh, i) => { A.box(x - .6, b - .8, ww + 1.2, hh + 1.6, P.black, { r: 1 }); A.box(x, b, ww, hh, A.mix(P.screen, [P.blue, P.teal, P.plum][i % 3], .3), { flat: 1, line: 0 }); VF.kit.picture(A, x, b, ww, hh, i % 2 ? 'ui' : 'code', i, 0, A.lit ? .8 : .25); }); A.glow(w * .72, 56, 70, P.scrInk, .2);
      A.table(w * .52, 1.6, 84, 20, P.white, { legC: P.steel }); for (let i = 0; i < 5; i++) { const x = w * .52 + 6 + i * 15; A.box(x, 22, i % 2 ? 5 : 10, 1, P.black, { flat: 1 }); A.cable(x + 3, 22, x + 9, 33, 4, P.rubber, .6); }
      A.table(w * .32, 1.6, 34, 19, P.oak); A.screen(w * .32 + 8, 25, 19, 13, 'code', { stand: 2.4 }); A.chair(w * .27, 1.2, 1, P.blue); A.deskLamp(w * .32 + 30, 20.6, -1);
      A.drawers(12, 6, 30, 44, 7, P.steel, { cols: 2, label: 1 }); A.crates(13, 52, 28, 12); A.frame(w * .27, 48, 26, 20, P.iron, (x, b, ww, hh) => { A.box(x, b, ww, hh, A.mix(P.blue, P.paper, .5), { flat: 1, line: 0 }); for (let i = 0; i < 3; i++) A.box(x + 4 + i * 7, b + 4, 4.4, 11, P.paper, { r: .6 }); });
      A.tube(w * .2, 40, { k: .22 }); A.tube(w * .6, 60, { k: .26 }); A.ambient(P.cool, .08); A.wear(3);
    },
    live(A, t, use) { const { w, P } = A; if (use.run) farm(w, (x, b, ww, hh, i) => { if ((Math.floor(t * 1.5) + i * 5) % 9 < 3) { A.box(x, b, ww, hh, P.screen, { flat: 1, line: 0 }); VF.kit.picture(A, x, b, ww, hh, i % 2 ? 'ui' : 'code', i, t + i, 1); } }); if (use.desk) screen(A, w * .32 + 8, 25, 19, 13, 'code', t); if (use.run) lamp(A, w * .5 - 1, 32, .7, P.scrInk, .5 + .5 * Math.sin(t * 2)); },
  };
})(typeof self !== 'undefined' ? self : this);
