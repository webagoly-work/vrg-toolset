// rooms-special.js: the rooms round the hall where work is tried, measured, kept apart, or over: laboratory, test hall, clean room, cells, lounge.
(function (root) {
  'use strict';
  const VF = root.VF, R = VF.rooms, { screen, leds, lamp, steam, wheel } = R.parts;

  // Laboratórium: white tiles, glass, a fume cupboard; two samples side by side, because measuring here means comparing.
  const flask = (A, x, b, s, c, k = .5) => { const { P, g } = A; g.beginPath(); g.moveTo(x - 1.6 * s, -b - 13 * s); g.lineTo(x - 1.6 * s, -b - 8 * s); g.lineTo(x - 6 * s, -b); g.lineTo(x + 6 * s, -b); g.lineTo(x + 1.6 * s, -b - 8 * s); g.lineTo(x + 1.6 * s, -b - 13 * s); g.closePath(); g.save(); g.clip(); A.box(x - 7 * s, b, 14 * s, 8.6 * s * k * 1.4, A.a(c, .85), { flat: 1, line: 0 }); g.restore(); g.strokeStyle = P.glassHi; g.lineWidth = .8; g.stroke(); A.path([[x - 2.2 * s, b + 13 * s], [x + 2.2 * s, b + 13 * s]], P.glassHi, 1); };
  R.laboratory = {
    spots: w => ({ read: [w * .1, 'read', 1], desk: [w * .77, 'type', 1], run: [w * .42, 'operate', 1], comm: [w * .93, 'talk', -1], seats: [[w * .33, 'operate', -1], [w * .62, 'stand', -1]], posts: [[w * .33, 'operate', -1], [w * .62, 'write', -1], [w * .1, 'read', 1]] }),
    art(A) {
      const { w, h, P } = A, c = P.night ? A.mix(P.white, P.dark, .58) : A.mix(P.white, P.teal, .06); A.shell(c, { floor: A.mix(P.steel, P.teal, P.night ? .1 : .05), wall: () => A.tiles(8, 8, 7, h, A.a(P.shade, .16)), dado: 0 }); A.box(12, 40, w - 24, 3, A.mix(P.teal, P.dark, P.night ? .2 : 0), { flat: 1, line: 0 });
      // the fume cupboard
      A.box(16, 5, 54, 24, A.mix(P.teal, P.white, .3)); A.path([[43, 6], [43, 28]], P.out, .5); A.box(16, 29, 54, 48, P.iron); A.box(19, 32, 48, 34, A.lit ? A.mix(P.dark, P.cool, .3) : P.dark, { flat: 1 }); A.glow(43, 60, 34, P.cool, .4); A.path([[19, 54], [67, 54]], P.steel, 1.4); A.box(34, 77, 18, h - 80, P.steel); flask(A, 32, 32.6, .9, P.teal); A.path([[48, 32], [48, 52]], P.steel, 1.2); flask(A, 56, 36, .8, P.ochre); A.box(51, 32.6, 10, 3, P.iron);
      // the long bench
      A.block(w * .36, 1.6, 98, 19, 9, A.mix(P.white, P.teal, P.night ? .22 : .12), { top: P.dark }); for (let i = 1; i < 5; i++) A.path([[w * .36 + i * 19.6, 3], [w * .36 + i * 19.6, 19]], P.out, .5); for (let i = 0; i < 5; i++) A.box(w * .36 + 7 + i * 19.6, 14, 6, 1.2, P.steel, { flat: 1, line: 0 });
      const mx = w * .36 + 32; A.box(mx - 8, 21, 17, 3, P.dark, { r: 1 }); A.path([[mx + 5, 23], [mx + 7, 34], [mx, 42]], P.dark, 3); A.path([[mx - 3, 31], [mx + 1, 42]], P.steel, 3.4); A.box(mx - 7, 27, 12, 1.4, P.iron, { flat: 1 });
      A.box(w * .36 + 50, 21, 26, 4, P.oak, { flat: 1 }); for (let i = 0; i < 6; i++) { A.box(w * .36 + 52 + i * 4, 23, 2.4, 11, A.a(P.glassHi, .4), { r: 1, lw: .4 }); A.box(w * .36 + 52 + i * 4, 23, 2.4, 3 + (i * 5) % 6, [P.teal, P.teal, P.ochre, P.ochre, P.plum, P.plum][i], { flat: 1, line: 0 }); } flask(A, w * .36 + 88, 21, 1, P.plum);
      A.box(w * .37, 60, 92, 1.6, P.steel); A.jars(w * .37 + 2, 61.6, 88, 15, [P.teal, P.ochre, P.plum, P.white, P.blue, P.walnut]); A.box(w * .37, 82, 92, 1.6, P.steel); A.jars(w * .37 + 2, 83.6, 62, 12);
      // A and B: the comparison, drawn as two curves
      A.box(w * .75, 50, 56, 38, P.white, { r: 1 }); A.path([[w * .75 + 6, 55], [w * .75 + 6, 84]], P.dark, .7); A.path([[w * .75 + 6, 55], [w * .75 + 51, 55]], P.dark, .7); A.curve(w * .75 + 6, 57, w * .75 + 26, 60, w * .75 + 50, 80, P.teal, 1.2); A.curve(w * .75 + 6, 57, w * .75 + 28, 72, w * .75 + 50, 70, P.ochre, 1.2); A.text('A', w * .75 + 46, 82, 5, P.teal, { weight: 600 }); A.text('B', w * .75 + 46, 64, 5, P.ochre, { weight: 600 });
      A.table(w * .81, 1.6, 34, 19, P.white, { legC: P.steel }); A.screen(w * .81 + 6, 26, 22, 14, 'graph', { stand: 3 }); A.chair(w * .77, 1.2, 1, P.teal); A.box(w * .3, 1.6, 12, 26, P.steel, { r: 1 }); A.gauge(w * .3 + 6, 21, 3.6, .4);
      for (const x of [.1, .4, .72]) A.tube(w * x, 52, { k: .22, c: P.neutral }); A.ambient(P.cool, .05); A.wear(1);
    },
    live(A, t, use) { const { w, P } = A; if (use.any) { for (let i = 0; i < 4; i++) { const k = (t * .6 + i * .25) % 1; A.disc(32 + Math.sin(i * 3 + t) * 2.4, 33 + k * 8, .7 + k * .5, A.a(P.white, .7 * (1 - k)), 0); } steam(A, 56, 48, t, 3, 2, P.cool); } if (use.run) lamp(A, w * .36 + 30, 28.6, 1.1, P.warm, .6); if (use.desk) screen(A, w * .81 + 6, 26, 22, 14, 'graph', t); },
  };

  // Kísérleti csarnok: the load frame, the swinging hammer, glass between them and whoever watches.
  const hammer = (A, x, b, a) => { const { P } = A, r = 58, ex = x + Math.sin(a) * r, eb = b - Math.cos(a) * r; A.path([[x, b], [ex, eb]], P.steel, 2.6); A.disc(ex, eb, 9, P.iron); A.disc(ex, eb, 4, P.ochre); A.disc(x, b, 3.4, P.brass); };
  const press = (A, x, k) => { const { P } = A, b = 74 - k * 13; A.box(x, b, 62, 9, P.ochre); A.box(x + 25, b - 14, 12, 14, P.steel); A.box(x + 22, b - 17, 18, 4, P.iron); A.box(x + 27, b + 9, 8, 116 - b - 9, P.steel, { flat: 1 }); return b - 17; };
  R.testhall = {
    spots: w => ({ read: [w * .77, 'read', -1], desk: [w * .83, 'type', 1], run: [w * .39, 'operate', -1], comm: [w * .94, 'talk', -1], seats: [[w * .72, 'stand', -1], [w * .62, 'stand', -1]], posts: [[w * .43, 'operate', 1], [w * .71, 'write', -1], [w * .06, 'read', 1]] }),
    art(A) {
      const { w, h, P } = A; A.shell(P.night ? A.mix(P.concrete, P.dark, .2) : P.concrete, { floor: A.mix(P.concrete, P.ochre, .1), wall: () => A.formwork(42) }); A.box(12, 7, w - 24, 26, A.mix(P.ochre, P.concrete, P.night ? .62 : .5), { flat: 1, line: 0 }); A.hazard(12, 33, w - 24, 3.4);
      // the load frame with a test piece in it
      const x = w * .14; A.foot(x - 6, 74); A.box(x - 6, 3, 74, 12, P.blue); A.box(x - 2, 15, 8, 104, P.blue); A.box(x + 56, 15, 8, 104, P.blue); A.box(x - 6, 116, 74, 11, P.blue); for (let i = 0; i < 8; i++) { A.disc(x + 2, 24 + i * 12, 1.2, P.dark, 0); A.disc(x + 60, 24 + i * 12, 1.2, P.dark, 0); } A.box(x + 17, 15, 28, 5, P.iron); A.box(x + 22, 20, 18, 21, A.mix(P.white, P.steel, .3)); A.box(x + 25, 24, 12, 13, P.dark, { flat: 1 });
      // the hammer
      const hx = w * .53; A.path([[hx - 26, 2], [hx, 104]], P.iron, 4); A.path([[hx + 26, 2], [hx, 104]], P.iron, 4); A.path([[hx - 18, 34], [hx + 18, 34]], P.iron, 2); A.box(hx - 34, 2, 68, 4, P.iron); A.box(hx + 13, 6, 9, 28, P.white); A.path([[hx + 13, 20], [hx + 22, 20]], P.red, 1.2); A.arc(hx, 104, 12, 3.6, 5.8, A.a(P.white, .6), .8);
      // the glass and the desk
      A.box(w * .685, 2, 3, 92, A.a(P.glassHi, .5)); A.box(w * .68, 2, 6, 5, P.iron); A.path([[w * .6, 2], [w * .625, 34]], P.iron, 1.4); A.path([[w * .65, 2], [w * .625, 34]], P.iron, 1.4); A.box(w * .605, 34, 13, 9, P.dark, { r: 1 }); A.box(w * .592, 36, 5, 5, P.iron); A.table(w * .865, 1.6, 34, 19, P.steel); A.screen(w * .865 + 5, 26, 24, 15, 'scope', { stand: 3 }); A.chair(w * .83, 1.2, 1, P.dark); A.box(w * .75, 60, 62, 34, P.dark, { r: 1 }); VF.kit.picture(A, w * .75 + 2, 62, 58, 30, 'graph', 5, 0, A.lit ? .8 : .25);
      A.crates(14, 5, 22, 26); A.duct(w * .5, h - 15, w * .46, 8); A.path([[12, h - 8], [w * .46, h - 8]], P.ochre, 3); for (const k of [.24, .54, .84]) A.pendant(w * k, 18, { shade: P.iron, k: .42, wide: 48 }); A.sign('PRÓBA', w * .57, h - 34, P.ochre); A.wear(6);
    },
    parts(A, t) { const { w } = A; press(A, w * .14, (Math.sin(t * .9) + 1) / 2); hammer(A, w * .53, 104, -.8 * Math.cos(t * 1.5)); },
    live(A, t, use) { const { w } = A; if (use.any) { screen(A, w * .865 + 5, 26, 24, 15, 'scope', t); screen(A, w * .75 + 2, 62, 58, 30, 'graph', t); } },
  };

  // Tiszta tér: filtered air from the whole ceiling, strip curtains, an arm that does what hands may not.
  const robot = (A, x, b, a1, a2) => { const { P } = A, x1 = x + Math.cos(a1) * 30, b1 = b + 12 + Math.sin(a1) * 30, x2 = x1 + Math.cos(a2) * 26, b2 = b1 + Math.sin(a2) * 26; A.box(x - 9, b, 18, 6, P.iron, { r: 1 }); A.box(x - 6, b + 6, 12, 8, P.white, { r: 2 }); A.path([[x, b + 12], [x1, b1]], P.outHi, 9); A.path([[x, b + 12], [x1, b1]], P.white, 7.6); A.path([[x1, b1], [x2, b2]], P.outHi, 7); A.path([[x1, b1], [x2, b2]], P.white, 5.6); A.disc(x, b + 12, 5, P.ochre); A.disc(x1, b1, 4.2, P.ochre); A.disc(x2, b2, 3, P.iron); A.path([[x2 - 2, b2], [x2 - 3, b2 - 6]], P.steel, 1.4); A.path([[x2 + 2, b2], [x2 + 3, b2 - 6]], P.steel, 1.4); return [x2, b2]; };
  R.cleanroom = {
    spots: w => ({ read: [w * .3, 'read', 1], desk: [w * .8, 'type', 1], run: [w * .36, 'operate', 1], comm: [w * .93, 'talk', -1], seats: [[w * .72, 'stand', -1]] }),
    art(A) {
      const { w, h, P } = A, c = P.night ? A.mix(P.white, P.blue, .5) : A.mix(P.white, P.blue, .06); A.shell(P.night ? A.mix(c, P.dark, .35) : c, { floor: A.mix(P.white, P.steel, P.night ? .7 : .3), ceil: P.white }); for (let x = 12; x < w - 12; x += 26) { A.box(x + 1, h - 9, 24, 5, P.white, { flat: 1, lw: .4 }); A.vent(x + 4, h - 8.4, 18, 3.4); } A.panels(34, A.a(P.shade, .2)); for (let x = 20; x < w; x += 9) A.path([[x, 1], [x * .94 + w * .03, 7]], A.a(P.shade, .3), .3);
      // the lock: suits on hooks, strips
      A.box(14, 6, 38, 84, A.a(P.cool, .10), { flat: 1 }); A.path([[17, 78], [49, 78]], P.steel, 1.4); for (let i = 0; i < 3; i++) { const x = 22 + i * 11; A.poly([[x - 4, 30], [x + 4, 30], [x + 5, 66], [x + 2, 73], [x - 2, 73], [x - 5, 66]], P.white); A.path([[x, 31], [x, 70]], P.out, .4); A.disc(x, 75, 2.6, P.white); A.path([[x, 77], [x, 79]], P.steel, .7); } for (let i = 0; i < 6; i++) A.box(54 + i * 3.4, 3, 3, 92, A.a(P.glassHi, .28), { flat: 1, lw: .2 });
      // the table, the piece under the arm
      A.block(w * .4, 1.6, 84, 20, 9, P.white, { top: P.steel }); A.oval(w * .4 + 30, 24, 11, 2, A.mix(P.scrInk, P.white, .3)); A.oval(w * .4 + 30, 24, 8, 1.3, P.blue, 0); A.box(w * .39, 46, 40, 30, P.dark, { r: 1 }); VF.kit.picture(A, w * .39 + 1, 47, 38, 28, 'plan', 8, 0, A.lit ? .8 : .25);
      A.table(w * .845, 1.6, 26, 19, P.white, { legC: P.steel }); A.screen(w * .845 + 3, 26, 20, 13, 'ui', { stand: 3, frame: P.white }); A.stool(w * .8, 1.4, 12, P.blue); A.box(w * .83, 52, 32, 26, P.white, { r: 2 }); A.disc(w * .83 + 16, 65, 9, A.a(P.cool, .4), P.steel, 1.2); for (const k of [.24, .5, .76]) A.tube(w * k - 16, 38, { b: h - 11, k: .26, c: P.cool }); A.ambient(P.cool, .10);
    },
    live(A, t, use) { const { w, P } = A; if (!use.any) return; screen(A, w * .39 + 1, 47, 38, 28, 'plan', t); screen(A, w * .845 + 3, 26, 20, 13, 'ui', t); P; },
    parts(A, t, use) { const { w, P } = A, [x, b] = robot(A, w * .4 + 66, 23, 1.9 + .22 * Math.sin(t * .7), 3.5 + .3 * Math.sin(t * 1.1)); if (use.any) lamp(A, x, b - 7, .9, P.scrInk, .8); },
  };

  // Elkülönítő: six cells of one plan, and none like the next: wall, lamp, and the one thing on the wall are their own.
  const CELL = [
    { c: 'cloth', lamp: 'cone', on(A, w) { A.clock(w - 17, 70, 5); A.path([[13, 20], [13, 66]], A.P.ochre, 1); for (let i = 0; i < 8; i++) A.path([[12, 24 + i * 5], [15, 24 + i * 5]], A.P.ochre, .7); } },
    { c: 'green', lamp: 'dome', on(A, w) { A.box(w - 24, 60, 13, 17, A.P.paper, { flat: 1 }); for (let i = 0; i < 12; i++) A.box(w - 22.6 + (i % 4) * 2.8, 62 + Math.floor(i / 4) * 3.4, 1.8, 2.2, A.P.dim, { flat: 1, line: 0 }); A.box(w - 24, 73, 13, 4, A.P.blue, { flat: 1, line: 0 }); } },
    { c: 'copper', lamp: 'globe', on(A, w) { A.path([[w - 26, 66], [w - 10, 66]], A.P.walnut, 2); A.poly([[w - 23, 65], [w - 15, 65], [w - 13, 36], [w - 25, 36]], A.P.walnut); } },
    { c: 'blue', lamp: 'tube', on(A, w) { A.box(w - 22, 62, 9, 14, A.P.dark, { r: 1 }); A.curve(w - 22, 66, w - 28, 50, w - 20, 60, A.P.dark, 1); A.box(w - 24, 70, 13, 3, A.P.black, { r: 1.4 }); } },
    { c: 'plum', lamp: 'dome', on(A, w) { A.box(w - 26, 58, 17, 3, A.P.oak); A.books(w - 25, 61, 15, 9); A.box(12, 62, 9, 6, A.P.dark, { r: 1 }); A.disc(22, 65, 2, A.P.black); } },
    { c: 'ochre', lamp: 'cone', on(A, w) { A.plant(w - 16, 2, .9, 'tall'); A.frame(w - 26, 62, 13, 13, A.P.brass, (x, b, ww, hh) => A.poly([[x, b], [x + 5, b + 8], [x + ww, b]], A.P.green, 0)); } },
  ];
  R.cell = {
    spots: w => ({ read: [w * .84, 'read', -1], desk: [w * .33, 'type', 1], run: [w * .33, 'operate', 1], comm: [w * .72, 'talk', -1] }),
    art(A, r) {
      const { w, h, P } = A, v = CELL[((r.seed || 91) - 91) % CELL.length], c = A.mix(P[v.c], P.night ? P.dark : P.concrete, P.night ? .62 : .5); A.shell(c, { floor: A.mix(P.concrete, P.dark, P.night ? .4 : .1), wall: () => (r.seed % 2 ? A.panels(17, A.a(P.shade, .22)) : A.tiles(8, 8, 7, h, A.a(P.shade, .16))) });
      // the one-way window: whoever walks by outside is seen in it, faintly
      A.box(21, 31, w - 42, 32, P.iron, { r: 1 }); A.box(24, 34, w - 48, 26, A.mix(P.void, P.cool, A.lit ? .12 : .04), { flat: 1, line: 0 }); A.poly([[28, 34], [35, 34], [43, 60], [36, 60]], A.a(P.white, .05), 0);
      A.table(w * .44, 1.6, 30, 19, P.steel); A.screen(w * .44 + 7, 26, 17, 11, r.seed % 2 ? 'code' : 'term', { stand: 3 }); A.chair(w * .33, 1.2, 1, P.iron); A.mug(w * .44 + 26, 20.8); if (r.seed % 3) A.papers(w * .44 + 2, 20.8, 1 + r.seed % 4); v.on(A, w);
      if (v.lamp === 'tube') A.tube(w * .3, 34, { k: .3, c: P.cool }); else A.pendant(w * .56, 15, { form: v.lamp === 'cone' ? '' : v.lamp, shade: v.lamp === 'dome' ? P[v.c] : P.iron, k: .46, wide: 28, s: .9 }); A.disc(w - 9, h - 8, 1.4, A.lit ? P.white : P.iron, 0); A.wear(3);
    },
    live(A, t, use, r) { const { w } = A; if (use.any) screen(A, w * .44 + 7, 26, 17, 11, r.seed % 2 ? 'code' : 'term', t); },
  };

  // Pihenő: sofas, a counter, an aquarium. Fourteen places, each for one session that has finished.
  const fish = (A, x, b, s, c, d) => { A.g.beginPath(); A.g.ellipse(x, -b, 3 * s, 1.5 * s, 0, 0, 7); A.g.fillStyle = c; A.g.fill(); A.poly([[x - 2.6 * s * d, b], [x - 5 * s * d, b + 1.6 * s], [x - 5 * s * d, b - 1.6 * s]], c, 0); };
  R.lounge = {
    spots: w => ({ read: [30, 'sitread', 1], desk: [50, 'sit', 1], run: [124, 'stand', 1], comm: [112, 'stand', 1], seats: [[33, 'sitread', 1], [262, 'sit', -1], [70, 'sit', -1], [217, 'sitread', 1], [130, 'sit', 1], [51, 'sit', 1], [243, 'sitread', -1], [150, 'sit', -1], [290, 'stand', -1], [100, 'stand', 1], [169, 'stand', 1], [16, 'stand', 1], [278, 'sit', -1], [202, 'stand', -1]] }),
    art(A) {
      const { w, h, P } = A, c = P.night ? A.mix(P.copper, P.dark, .66) : A.mix(P.copper, P.paper, .66); A.shell(c, { floor: P.night ? A.mix(P.walnut, P.dark, .2) : P.oak, boards: 15, boards2: 1, dado: 20, dadoC: P.night ? A.mix(P.walnut, P.dark, .35) : P.walnut }); for (let x = 20; x < w - 14; x += 17) for (let b = 36; b < h - 6; b += 11) A.arc(x + ((b / 11 | 0) % 2) * 8, b, 4, 0, 3.14, A.a(P.brass, .22), .6);
      A.oval(52, 2.4, 44, 2.6, A.mix(P.teal, P.dark, .2), 0); A.sofa(22, 2, 60, P.teal); A.table(86, 1.6, 15, 11, P.walnut); A.mug(91, 13); A.frame(28, 52, 24, 32, P.brass, (x, b, ww, hh) => { A.box(x, b, ww, hh, P.paper, { flat: 1, line: 0 }); A.disc(x + 12, b + 20, 7, P.red, 0); A.box(x, b, ww, 11, P.blue, { flat: 1, line: 0 }); }); A.frame(58, 58, 20, 20, P.walnut, (x, b, ww) => { for (let i = 0; i < 5; i++) A.path([[x, b + 2 + i * 4], [x + ww, b + 5 + i * 3]], [P.teal, P.ochre, P.plum, P.green, P.copper][i], 2.4); });
      // the counter
      A.block(112, 5, 54, 23, 8, P.walnut, { top: P.white }); for (let i = 1; i < 6; i++) A.path([[112 + i * 9, 6], [112 + i * 9, 27]], P.out, .4); A.box(118, 30, 14, 14, P.steel, { r: 1.4 }); A.box(120.6, 31, 8.6, 5, P.dark, { flat: 1 }); A.disc(141, 34, 3.6, P.white); A.path([[141, 30], [141, 31]], P.steel, 2); for (let i = 0; i < 4; i++) A.mug(148 + i * 3.6, 30); A.box(114, 58, 50, 1.6, P.oak); A.jars(116, 59.6, 46, 12, [P.copper, P.green, P.ochre, P.white]); A.box(114, 76, 50, 1.6, P.oak); for (let i = 0; i < 6; i++) A.box(117 + i * 8, 77.6, 5, 5, P.white, { r: 1, flat: 1 }); A.stool(130, 1.4, 12, P.red); A.stool(150, 1.4, 12, P.red);
      // the aquarium
      A.box(176, 5, 46, 20, P.walnut); A.box(176, 25, 46, 32, A.lit ? A.mix(P.blue, P.scrInk, .3) : A.mix(P.blue, P.dark, .5), { lw: 1 }); A.box(176, 25, 46, 4, P.oak, { flat: 1, line: 0 }); for (let i = 0; i < 6; i++) { const x = 181 + i * 7; A.curve(x, 29, x + A.rnd(-5, 5), 36, x + A.rnd(-3, 3), A.rnd(40, 50), A.pick([P.leaf, P.leaf2]), 1.4); } A.box(174, 57, 50, 4, P.walnut); A.glow(199, 44, 46, P.cool, .42); A.poly([[180, 26], [188, 57], [193, 57], [185, 26]], A.a(P.white, .12), 0);
      A.sofa(232, 2, 56, P.plum); A.table(212, 1.6, 0.1, .1, P.walnut); A.box(210, 3, 15, 10, P.ochre, { r: 3 }); A.box(208, 5, 5, 22, P.ochre, { r: 2.4 }); A.path([[297, 2], [297, 60]], P.brass, 1.2); A.poly([[290, 60], [304, 60], [301, 70], [293, 70]], A.lit ? A.up(P.warm, .3) : P.paper); A.glow(297, 62, 46, P.warm, .5); A.frame(240, 54, 40, 24, P.brass, (x, b, ww, hh) => { A.box(x, b, ww, hh, A.mix(P.blue, P.paper, .3), { flat: 1, line: 0 }); A.poly([[x, b], [x + 10, b + 13], [x + 18, b + 6], [x + 30, b + 17], [x + ww, b + 4], [x + ww, b]], P.green, 0); }); A.plant(106, 3, 1, 'fan');
      for (const x of [52, 139, 260]) A.pendant(x, 15, { form: 'globe', s: .9, k: .4, wide: 40 }); A.ambient(P.warm, .10);
    },
    live(A, t) { const { P } = A; for (let i = 0; i < 4; i++) { const v = .22 + i * .06, k = Math.sin(t * v + i * 1.9), d = Math.cos(t * v + i * 1.9) >= 0 ? 1 : -1; fish(A, 199 + k * (15 - i), 34 + i * 5 + Math.sin(t * .5 + i) * 1.2, .8 + (i % 2) * .25, [P.ochre, P.copper, P.white, P.ochre][i], d); } leds; wheel; },
  };
})(typeof self !== 'undefined' ? self : this);
