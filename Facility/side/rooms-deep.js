// rooms-deep.js: Mélyszint and the service rooms. Raw concrete against the rock, machines, the hum of what keeps the rest alive.
(function (root) {
  'use strict';
  const VF = root.VF, R = VF.rooms, { screen, leds, lamp, steam, wheel } = R.parts;
  const raw = (A, o = {}) => { const { w, h, P } = A, c = o.c || (P.night ? A.mix(P.concrete, P.dark, .25) : P.concrete); A.shell(c, { floor: o.floor || A.mix(P.concrete, P.rubber, .4), wall: () => { A.formwork(o.step || 38); for (let i = 0; i < 4; i++) A.stain(A.rnd(20, w - 20), h - A.rnd(4, 20), A.rnd(12, 28)); if (o.wall) o.wall(); } }); return c; };

  // Trezor: the round door, a wall of numbered boxes, the arm that fetches them.
  const DOOR = (A, x, b, r, a) => { const { P } = A; A.disc(x, b, r + 5, P.iron, P.outHi, 1); for (let i = 0; i < 16; i++) A.disc(x + Math.cos(i * .3927) * (r + 2.6), b + Math.sin(i * .3927) * (r + 2.6), 1, P.steel, 0); A.disc(x, b, r, P.steel); A.disc(x, b, r * .84, A.up(P.steel, .08)); for (let i = 0; i < 8; i++) { const k = i * .7854; A.path([[x + Math.cos(k) * r * .5, b + Math.sin(k) * r * .5], [x + Math.cos(k) * r * .8, b + Math.sin(k) * r * .8]], P.iron, 2.6); } A.disc(x, b, r * .46, P.iron); wheel(A, x, b, r * .4, a, 5, P.brass); A.disc(x, b, r * .1, P.brass); };
  const arm = (A, x, y) => { const { h, P } = A; A.path([[x, h - 10], [x, y + 5]], P.steel, 2); A.box(x - 6, h - 13, 12, 4, P.ochre); A.box(x - 5, y, 10, 5, P.ochre); A.path([[x - 4, y], [x - 4, y - 4]], P.steel, 1.2); A.path([[x + 4, y], [x + 4, y - 4]], P.steel, 1.2); };
  R.vault = {
    spots: w => ({ read: [w * .56, 'read', 1], desk: [w * .74, 'write', 1], run: [w * .38, 'operate', -1], comm: [w * .9, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; raw(A); const x0 = w * .5, nx = 7, ny = 8, sw = (w * .43) / nx, sh = (h - 44) / ny; A.box(x0 - 2, 22, w * .43 + 4, h - 36, P.iron); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { A.box(x0 + i * sw + .5, 24 + j * sh, sw - 1, sh - 1, A.mix(P.steel, P.brass, .12 + ((i * 3 + j * 5) % 4) * .08), { flat: 1, lw: .4 }); A.disc(x0 + (i + .5) * sw, 24 + (j + .38) * sh, .9, P.dark, 0); A.box(x0 + i * sw + sw * .3, 24 + (j + .66) * sh, sw * .4, 1.2, P.brass, { flat: 1, line: 0 }); }
      A.path([[x0 - 8, h - 10], [w - 10, h - 10]], P.steel, 2.4); DOOR(A, w * .24, 45, 32, .3); A.poly([[w * .24 - 22, 7], [w * .24 + 22, 7], [w * .24 + 30, 0], [w * .24 - 30, 0]], A.a(P.shade, .25), 0);
      A.table(w * .8, 1.6, 26, 20, P.steel); A.box(w * .8 + 4, 21.6, 16, 5, P.brass, { r: 1 }); A.papers(w * .8 + 8, 26.6, 2); A.hazard(12, 7.4, w * .1, 3); A.tube(w * .52, 64, { k: .24, c: P.neutral }); A.spot(w * .24, { wide: 36, k: .34 }); A.ambient(P.cool, .04); A.wear(4);
    },
    live(A, t, use) { const { w, h, P } = A; h; if (use.any) wheel(A, w * .24, 45, 12.8, use.run ? t * 1.1 : .3 + Math.sin(t * .4) * .2, 5, P.brass); },
    parts(A, t) { arm(A, A.w * (.72 + .18 * Math.sin(t * .5)), A.h * (.5 + .24 * Math.sin(t * .83))); },
  };

  // Szerverterem: two rows of racks, cables on trays overhead, cold blue light on the floor.
  const RACKS = (w, f) => { const n = Math.floor((w - 60) / 34); for (let i = 0; i < n; i++) if (i !== Math.floor(n * .62)) f(20 + i * 34, i); };
  R.servers = {
    spots: w => ({ read: [w * .1, 'read', 1], desk: [w * .57, 'type', 1], run: [w * .3, 'operate', 1], comm: [w * .93, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; raw(A, { floor: A.mix(P.steel, P.dark, P.night ? .4 : .1), step: 44 }); for (let x = 16; x < w; x += 15) A.path([[x, 0], [x * .93 + w * .035, 7.4]], P.out, .4);
      A.box(12, h - 17, w - 24, 2, P.steel); A.box(12, h - 11, w - 24, 1, P.steel, { flat: 1 }); for (let i = 0; i < 5; i++) A.path([[12, h - 13.6 + i * .9], [w - 12, h - 13.6 + i * .9]], [P.blue, P.dark, P.ochre, P.dark, P.teal][i], .8);
      RACKS(w, (x, i) => { A.rack(x, 5, 28, h - 34, { c: i % 3 ? P.dark : P.iron }); for (let k = 0; k < 3; k++) A.cable(x + 6 + k * 7, h - 28, x + 3 + k * 9, h - 15, 2, [P.blue, P.dark, P.ochre][(i + k) % 3], .9); A.glow(x + 14, 8, 26, P.blue, .3); });
      const x = w * .6; A.table(x + 4, 1.6, 30, 18, P.steel); A.screen(x + 9, 26, 19, 13, 'term', { stand: 3 }); A.chair(w * .57, 1.2, 1, P.dark); A.box(x + 6, 48, 26, 18, P.dark, { r: 1 }); VF.kit.picture(A, x + 7, 49, 24, 16, 'graph', 4, 0, A.lit ? .8 : .25);
      A.tube(30, 70, { c: P.cool, k: .2 }); A.tube(w * .4, 70, { c: P.cool, k: .2 }); A.tube(w * .74, 60, { c: P.cool, k: .2 }); A.ambient(P.blue, .10);
    },
    live(A, t, use) { const { w, h, P } = A; if (!use.any) return; RACKS(w, (x, i) => leds(A, x + 19, 8, 7, h - 42, 2, 12, t * (use.run ? 2.4 : 1) + i * 3, i % 4 ? P.scrInk : P.warm)); const x = w * .6; screen(A, x + 9, 26, 19, 13, 'term', t); screen(A, x + 7, 49, 24, 16, 'graph', t); },
  };

  // Szerszámműhely: a wall of tools with their outlines, vice, drill press, lathe.
  const drill = (A, x, k) => { const { P } = A; A.box(x - 2, 21, 20, 2.4, P.iron); A.box(x + 11, 23, 3.4, 34, P.steel); A.box(x - 1, 46, 17, 11, P.green, { r: 2 }); A.box(x + 2.4, 40 - k * 7, 3, 7 + k * 7, P.steel); A.path([[x + 3.9, 40 - k * 7], [x + 3.9, 34 - k * 7]], P.steel, 1); A.path([[x + 14, 50], [x + 20, 57 - k * 9]], P.iron, 1); A.disc(x + 20, 57 - k * 9, 1.4, P.red); };
  R.forge = {
    spots: w => ({ read: [w * .1, 'read', 1], desk: [w * .4, 'operate', 1], run: [w * .66, 'operate', 1], comm: [w * .92, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; raw(A, { c: P.night ? A.mix(P.concrete, P.copper, .22) : A.mix(P.concrete, P.copper, .2) }); const x = w * .2, ww = w * .4; A.box(x, 44, ww, 42, A.mix(P.oak, P.dark, P.night ? .3 : 0)); for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) A.disc(x + 4 + i * (ww - 8) / 8, 48 + j * 8.6, .4, A.a(P.shade, .5), 0);
      for (let i = 0; i < 5; i++) { A.path([[x + 7 + i * 5, 80], [x + 7 + i * 5, 66 - i * 1.4]], P.steel, 1.4); A.disc(x + 7 + i * 5, 81, 1.8, null, P.steel, 1); } A.path([[x + 38, 82], [x + 38, 64]], P.oak, 1.8); A.box(x + 33, 80, 10, 4, P.steel); A.path([[x + 48, 82], [x + 58, 64]], P.red, 1.8); A.path([[x + 58, 82], [x + 48, 64]], P.red, 1.8); A.path([[x + 6, 54], [x + 30, 54]], P.steel, 2.6); A.path([[x + 30, 54], [x + 38, 56]], P.oak, 3); A.arc(x + 52, 54, 6, 0, 5, P.steel, 1.6);
      A.table(w * .46, 1.6, 74, 19.4, P.oak, { d: 11, t: 3, legC: P.walnut }); A.box(w * .46 + 6, 21, 14, 5, P.iron); A.box(w * .46 + 4, 26, 5, 6, P.blue); A.box(w * .46 + 13, 26, 5, 6, P.blue); A.path([[w * .46 + 18, 28], [w * .46 + 24, 28]], P.steel, 1.2);
      A.box(12, 5, 24, 30, P.red, { r: 1 }); for (let i = 0; i < 5; i++) A.box(13.4, 8 + i * 5.2, 21.2, 4, A.up(P.red, .06), { flat: 1, lw: .4 }); A.box(10, 35, 28, 2, P.dark); A.disc(24, 42, 6, P.steel); A.box(20, 36.6, 8, 3, P.iron); A.box(w * .88, 5, 14, 24, P.iron); A.box(w * .88 + 2, 29, 10, 14, P.dark); A.poly([[w * .88 + 3, 43], [w * .88 + 11, 43], [w * .88 + 9, h], [w * .88 + 5, h]], P.iron); A.glow(w * .88 + 7, 36, 26, P.warm, .5); A.box(w * .88 + 4, 31, 6, 8, A.lit ? P.warm : P.dark, { flat: 1 });
      A.pendant(w * .5, 14, { k: .44, wide: 40 }); A.pendant(w * .78, 14, { k: .28 }); A.ambient(P.warm, .05); A.wear(6);
    },
    live(A, t, use) { const { w, P } = A; if (use.run || use.desk) { const k = Math.max(0, Math.sin(t * 1.2)); if (k > .75) for (let i = 0; i < 5; i++) { const a = i * 1.3 + Math.floor(t * 7) * 2.1; A.path([[w * .72 + 4, 25], [w * .72 + 4 + Math.cos(a) * 6, 25 + Math.abs(Math.sin(a)) * 5]], P.warm, .5); } } if (use.any) lamp(A, w * .88 + 7, 35, 2.2, P.warm, .4 + .1 * Math.sin(t * 1.3)); },
    parts(A, t) { drill(A, A.w * .72, Math.max(0, Math.sin(t * 1.2))); },
  };

  // Kapcsolóközpont: the switchboard. Every message in the house could be one of its cords.
  const CORDS = [[1, 6, 'red'], [3, 4, 'ochre'], [0, 5, 'teal'], [2, 7, 'white']];
  R.exchange = {
    spots: w => ({ read: [w * .2, 'read', 1], desk: [w * .36, 'type', 1], run: [w * .36, 'operate', 1], comm: [w * .36, 'talk', 1] }),
    art(A) {
      const { w, h, P } = A; raw(A, { step: 28 }); const x = w * .44; A.foot(x, 46); A.box(x, 4, 46, 72, P.walnut); A.box(x + 3, 34, 40, 38, P.dark, { flat: 1 }); for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { A.disc(x + 6 + i * 4.9, 42 + j * 5, 1.1, P.black, P.brass, .5); A.disc(x + 6 + i * 4.9, 44.4 + j * 5, .5, (i * 5 + j * 3) % 7 === 0 && A.lit ? P.warm : P.iron, 0); } A.block(x - 4, 17, 54, 3, 6, P.oak); for (let i = 0; i < 8; i++) { A.path([[x + 4 + i * 5, 20], [x + 4 + i * 5, 25]], P.brass, 1); A.disc(x + 4 + i * 5, 26, 1, [P.red, P.white, P.teal, P.ochre][i % 4], 0); } CORDS.forEach(([a, b, c], i) => A.cable(x + 4 + a * 5, 26, x + 6 + b * 4.9, 42 + (i * 2 % 6) * 5, 5, P[c], .9)); A.chair(w * .36, 1.2, 1, P.dark);
      A.box(12, 40, 20, 36, P.steel, { r: 1 }); for (let i = 0; i < 6; i++) A.path([[14, 44 + i * 5], [30, 44 + i * 5]], [P.red, P.white, P.blue, P.ochre][i % 4], 1.2); A.pendant(w * .52, 12, { shade: P.green, k: .42 }); A.ambient(P.warm, .05); A.wear(3);
    },
    live(A, t, use) { const { w, P } = A, x = w * .44; if (!use.any) return; for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) if (Math.sin(t * (.7 + ((i + j * 2) % 5) * .3) + i * 1.9 + j * 2.7) > .72) lamp(A, x + 6 + i * 4.9, 44.4 + j * 5, .55, P.warm, 1); const k = Math.floor(t * .5) % CORDS.length, [a, b, c] = CORDS[k], u = Math.min(1, (t * .5 % 1) * 2); A.cable(x + 4 + a * 5, 26, x + 4 + a * 5 + (2 + b * 4.9 - a * 5 + 3) * u, 26 + 21 * u, 5, P[c], 1.1); },
  };

  // Gépészet: the generator and what stands round it. How fast it turns is set by the tokens a minute of the whole house (flows.js).
  const GEN = [.5, 8, 41];                                              // the flywheel: x as a share of the width, floor of the bed, radius
  R.plant = {
    spots: w => ({ read: [w * .1, 'read', 1], desk: [w * .3, 'operate', 1], run: [w * .7, 'operate', -1], comm: [w * .94, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; raw(A, { step: 46, floor: A.mix(P.steel, P.dark, P.night ? .45 : .05) }); A.hazard(12, 7.4, w - 24, 2.6); const gx = w * GEN[0], r = GEN[2], gb = GEN[1] + r + 6;
      // the two round tanks, the pumps and the pipes on the left: the water loop
      for (const [x, tw, th] of [[24, 44, 84], [76, 34, 70]]) { A.foot(x, tw); A.box(x, 5, tw, th, A.mix(P.steel, P.teal, .25), { r: 9 }); for (const b of [18, th - 14]) A.box(x - 1, b, tw + 2, 2.4, P.iron, { flat: 1 }); A.box(x + tw - 9, 20, 3.4, th - 34, P.dark, { r: 1.6 }); } A.pipe([[46, 89], [46, h - 14], [140, h - 14], [140, 30]], 2.4, P.white, { bands: 24 }); A.pipe([[93, 75], [93, h - 24], [152, h - 24], [152, 30]], 2.4, P.copper, { bands: 24 });
      for (const x of [132, 164]) { A.box(x, 5, 26, 5, P.iron); A.box(x + 2, 10, 14, 13, P.teal, { r: 3 }); A.disc(x + 21, 17, 7, P.iron); A.disc(x + 21, 17, 4.4, P.dark, 0); }
      // the generator: bed, stator, flywheel, bearing blocks, exciter
      A.foot(gx - 104, 214); A.box(gx - 100, 5, 206, 9, P.iron); A.hazard(gx - 100, 12, 206, 2); A.box(gx + 30, 14, 66, 56, P.green, { r: 6 }); for (let i = 0; i < 9; i++) A.box(gx + 36 + i * 6.4, 20, 2.4, 44, A.down(P.green, .3), { flat: 1, lw: .3 }); A.box(gx + 50, 70, 24, 8, P.iron, { r: 2 }); A.box(gx + 96, 26, 10, 26, P.steel, { r: 2 }); A.box(gx - 96, 14, 38, 38, P.green, { r: 4 }); for (let i = 0; i < 4; i++) A.path([[gx - 92, 20 + i * 8], [gx - 62, 20 + i * 8]], A.down(P.green, .35), 1.4); A.box(gx - 58, gb - 3, 90, 6, P.steel);
      A.poly([[gx - 16, 14], [gx + 16, 14], [gx + 8, gb], [gx - 8, gb]], P.iron); A.disc(gx, gb, r, P.iron); A.disc(gx, gb, r * .86, A.down(P.iron, .45)); A.text('G1', gx + 100.5, 37, 7, A.a(P.white, .85), { align: 'center', weight: 600 });
      // the desk of gauges and the switch cabinets: what is made, and what goes up
      A.block(gx - 164, 1.6, 40, 24, 8, P.steel); for (let i = 0; i < 3; i++) A.gauge(gx - 156 + i * 12, 38, 5, null); A.box(gx - 164, 26, 40, 19, null, { flat: 1, line: P.iron, lw: 1.6 });
      for (let i = 0; i < 5; i++) { const x = gx + 128 + i * 25; A.box(x, 5, 23, 82, A.mix(P.white, P.steel, .55), { r: 1 }); A.box(x + 3, 58, 17, 22, P.dark, { flat: 1 }); A.box(x + 9, 34, 5, 14, P.black, { r: 1 }); A.path([[x + 11.5, 36], [x + 11.5, i % 3 ? 47 : 40]], P.brass, 2); A.box(x + 3, 9, 17, 16, A.mix(P.white, P.steel, .7), { flat: 1, lw: .4 }); }
      for (let i = 0; i < 3; i++) A.path([[gx + 52 + i * 9, 78], [gx + 52 + i * 9, h - 9 - i * 4], [w - 12, h - 9 - i * 4]], [P.copper, P.dark, P.dark][i], 2.2); A.duct(gx - 120, h - 14, 110, 9); A.path([[gx - 60, h - 5], [gx + 60, h - 5]], P.ochre, 3); A.box(gx - 44, h - 12, 16, 6, P.ochre); A.path([[gx - 36, h - 12], [gx - 36, h - 24]], P.iron, 1); A.arc(gx - 36, h - 26, 2, -2.6, 1.6, P.iron, 1.2);
      for (const x of [.14, .36, .66, .88]) A.pendant(w * x, 16, { shade: P.iron, k: .42, wide: 44 }); A.ambient(P.warm, .05); A.wear(6);
    },
    live() { },
    parts(A) { rotor(A, A.w * GEN[0], GEN[1] + GEN[2] + 6, GEN[2], .4); },      // flows.js puts the running machine here
    GEN,
  };
  const rotor = (A, x, b, r, a) => { const { P } = A; for (let i = 0; i < 6; i++) { const k = a + i * 1.0472; A.poly([[x + Math.cos(k - .16) * r * .2, b + Math.sin(k - .16) * r * .2], [x + Math.cos(k - .1) * r * .8, b + Math.sin(k - .1) * r * .8], [x + Math.cos(k + .1) * r * .8, b + Math.sin(k + .1) * r * .8], [x + Math.cos(k + .16) * r * .2, b + Math.sin(k + .16) * r * .2]], P.steel); } A.disc(x, b, r * .84, null, P.brass, 2.4); A.disc(x, b, r * .22, P.brass); A.disc(x, b, r * .09, P.dark, 0); };
  R.plant.rotor = rotor;

  // Alagút: the service tunnel under the lounge: rails, a cart, a row of bulbs.
  R.tunnel = {
    spots: w => ({ read: [w * .1, 'read', 1], desk: [w * .3, 'operate', 1], run: [w * .5, 'operate', 1], comm: [w * .8, 'talk', -1] }),
    art(A) {
      const { w, h, P, g } = A, c = P.night ? A.mix(P.rock, P.concrete, .3) : A.mix(P.rock, P.concrete, .4); A.shell(c, { floor: A.mix(P.rock, P.dark, .3) }); g.save(); g.beginPath(); g.rect(12, -h + 4, w - 24, h - 11); g.clip(); for (let i = 0; i < 40; i++) { const x = A.rnd(10, w), b = A.rnd(8, h), s = A.rnd(4, 14); A.poly([[x, b], [x + s, b + s * .3], [x + s * 1.2, b + s], [x + s * .3, b + s * .9]], A.mix(c, P.shade, A.rnd(.05, .25)), 0); } g.restore();
      for (let x = 34; x < w - 10; x += 62) { A.path([[x - 15, 7], [x - 13, h - 14], [x, h - 4], [x + 13, h - 14], [x + 15, 7]], P.iron, 2.4); } A.path([[10, 3.4], [w - 10, 3.4]], P.steel, 1.4); for (let x = 16; x < w - 12; x += 9) A.box(x, 1, 5, 1.6, P.walnut, { flat: 1, line: 0 });
      const x = w * .56; A.box(x, 8, 44, 15, P.ochre, { r: 1.4 }); for (const k of [9, 35]) { A.disc(x + k, 6.4, 4, P.iron); A.disc(x + k, 6.4, 1.4, P.steel, 0); } A.crates(x + 4, 23, 36, 13); A.crates(24, 6, 44, 20, { min: 12, max: 20 }); A.pipe([[10, h - 16], [w - 10, h - 16]], 2, P.steel, { bands: 30 }); for (let k = 66; k < w; k += 62) A.pendant(k, 9, { form: 'globe', s: .5, k: .5 }); A.wear(4);
    }, live() { },
  };
})(typeof self !== 'undefined' ? self : this);
