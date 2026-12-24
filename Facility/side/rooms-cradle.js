// rooms-cradle.js: Bölcső. The oldest part: brick vaults, dark oak, brass, and everything that has been written down.
(function (root) {
  'use strict';
  const VF = root.VF, R = VF.rooms, { screen, leds, lamp, wheel } = R.parts;
  // brick under a vault carried by oak pilasters
  const vault = (A, bays, o = {}) => {
    const { w, h, P, g } = A, c = o.c || (P.night ? A.mix(P.red, P.dark, .66) : A.mix(P.red, P.paper, .62)); A.shell(c, { floor: P.night ? A.mix(P.walnut, P.dark, .15) : P.walnut, boards: 14, boards2: 1, wall: () => A.bricks(11, 4.6, 7, h, A.a(P.shade, .2)) });
    const bw = (w - 24) / bays, top = h - 4, rise = Math.min(26, h * .2); for (let i = 0; i < bays; i++) { const x = 12 + i * bw; g.beginPath(); g.moveTo(x, -h); g.lineTo(x, -(top - rise)); g.quadraticCurveTo(x + bw * .04, -top, x + bw / 2, -top); g.quadraticCurveTo(x + bw * .96, -top, x + bw, -(top - rise)); g.lineTo(x + bw, -h); g.closePath(); g.fillStyle = A.down(c, .42); g.fill(); g.strokeStyle = P.outHi; g.lineWidth = .7; g.stroke(); }
    for (let i = 0; i <= bays; i++) { const x = 12 + i * bw; A.box(x - 3, 7, 6, h - rise - 8, A.mix(P.walnut, P.oak, .25), { flat: 1 }); A.box(x - 4.4, h - rise - 4, 8.8, 4, P.oak, { flat: 1 }); A.box(x - 4.4, 7, 8.8, 5, P.walnut, { flat: 1 }); } return c;
  };

  // Könyvtár: two storeys of books, a gallery with a brass rail, a ladder that rolls to whoever reads.
  const ladder = (A, x) => { const { P } = A; A.path([[x - 5, 3], [x + 5, 66]], P.oak, 1.6); A.path([[x + 5, 3], [x + 13, 66]], P.oak, 1.6); for (let i = 0; i < 8; i++) A.path([[x - 4 + i * 1.2, 9 + i * 7.4], [x + 5.8 + i, 9 + i * 7.4]], P.oak, 1.1); A.disc(x - 5, 3, 1.4, P.brass); A.disc(x + 5, 3, 1.4, P.brass); };
  R.library = {
    spots: w => ({ read: [w * .3, 'read', -1], desk: [w * .57, 'type', 1], run: [w * .84, 'operate', 1], comm: [w * .93, 'talk', -1], seats: [[w * .5, 'sitread', 1]] }),
    art(A) {
      const { w, h, P } = A; vault(A, 4); const G = 72;
      // lower shelves between the pilasters, upper ones over the gallery
      const bw = (w - 24) / 4; for (let i = 0; i < 4; i++) { const x = 12 + i * bw + 5; if (i !== 2) A.shelf(x, 6.4, bw - 10, G - 12, 5, P.oak, (sx, sb, sw, sh) => A.books(sx, sb, sw, sh, { gap: .04 })); A.shelf(x, G + 4, bw - 10, h - G - 32, 3, P.oak, (sx, sb, sw, sh) => A.books(sx, sb, sw, sh)); }
      A.box(10, G - 2, w - 20, 4, P.walnut); A.path([[10, G + 2], [w - 10, G + 2]], P.brass, .7); A.rail(12, w - 12, G + 2, 11, 8.6); ladder(A, w * .16);
      // the reading alcove: a round window onto the vault, table, green lamps
      const ax = 12 + 2 * bw; A.box(ax + 6, 8, bw - 12, G - 14, A.mix(P.walnut, P.dark, .3), { flat: 1 }); A.frame(ax + bw * .3, 34, bw * .4, 26, P.brass, (x, b, ww, hh) => { A.box(x, b, ww, hh, A.mix(P.paper, P.ochre, .3), { flat: 1, line: 0 }); for (let i = 0; i < 4; i++) A.arc(x + ww / 2, b + hh / 2, 3 + i * 3, 0, 6.3, A.a(P.walnut, .8), .5); A.path([[x, b + hh / 2], [x + ww, b + hh / 2]], A.a(P.walnut, .8), .5); });
      A.table(w * .605, 1.6, 74, 19, P.oak, { d: 11 }); for (const k of [.18, .8]) { const x = w * .605 + 74 * k; A.box(x - 3, 20.6, 6, 1, P.brass, { flat: 1 }); A.path([[x, 21], [x, 30]], P.brass, .9); A.poly([[x - 6.4, 30], [x + 6.4, 30], [x + 4.4, 34], [x - 4.4, 34]], P.green); A.glow(x, 27, 25, P.warm, .5); } A.poly([[w * .605 + 24, 20.8], [w * .605 + 34, 22.6], [w * .605 + 34, 24], [w * .605 + 24, 22.2]], P.paper); A.poly([[w * .605 + 44, 20.8], [w * .605 + 34, 22.6], [w * .605 + 34, 24], [w * .605 + 44, 22.2]], P.paper); A.books(w * .605 + 47, 20.6, 9, 8); A.chair(w * .57, 1.2, 1, P.red);
      // card catalogue
      A.drawers(w * .87, 1.8, 26, 28, 6, P.oak, { cols: 4, label: 1 }); A.box(w * .87 + 8, 30, 10, 5, P.dark, { r: 1 }); A.box(w * .4, 1.8, 19, 9, P.red, { r: 3 }); A.box(w * .4 - 4, 2, 6, 20, P.red, { r: 3 });
      for (let i = 0; i < 4; i++) A.pendant(12 + bw * (i + .5), 16, { form: 'globe', s: .8, k: .4, wide: 40 }); A.ambient(P.warm, .10); A.wear(2);
    },
    live(A, t, use) { const { w, P } = A; if (use.read) { const x = w * (.16 + .1 * (Math.sin(t * .3) + 1) / 2 * (Math.sin(t * .11) > -.4 ? 1 : 0)); A.glow(x, 60, 30, P.warm, .12); } if (use.any) for (const k of [.18, .8]) lamp(A, w * .605 + 74 * k, 29, .8, P.warm, .7); if (use.run) { const k = Math.abs(Math.sin(t * .9)); A.box(w * .87 + 7.2, 16.4, 6, 4, P.oak); A.box(w * .87 + 6 - k, 15.4 - k * 2, 8 + k * 2, 5, P.oak); A.papers(w * .87 + 7, 19.6 - k * 2, 3); } },
  };

  // Városmakett: the code city as a model on a table, its windows lit, a tiny crane at work.
  const CITY = (A, x, b, ww, t) => { const { P } = A, r = VF.kit.rng(77); let p = x + 4, i = 0; while (p < x + ww - 8) { const bw = 5 + r() * 9, bh = 7 + r() * 28 * (1 - Math.abs((p - x) / ww - .5) * 1.1), c = A.mix(P.white, [P.cloth, P.teal, P.ochre, P.copper][Math.floor(r() * 4)], .35); A.block(p, b, bw, bh, 2.4, c); for (let u = 0; u < bw / 3 - 1; u++) for (let v = 0; v < bh / 4 - 1; v++) { const on = t ? Math.sin(i * 2.7 + u * 3.1 + v * 1.9 + t * .5) > .1 : (i + u + v) % 3 === 0; A.box(p + 1.2 + u * 3, b + 1.6 + v * 4, 1.4, 1.9, on && A.lit ? P.warm : A.a(P.shade, .4), { flat: 1, line: 0 }); } p += bw + 1 + r() * 3; i++; } };
  const crane = (A, x, b, a) => { const { P } = A; A.path([[x, b], [x, b + 45]], P.ochre, 1.4); A.path([[x - 8, b + 43], [x + 24, b + 43]], P.ochre, 1); A.path([[x, b + 49], [x - 8, b + 43]], P.ochre, .5); A.path([[x, b + 49], [x + 24, b + 43]], P.ochre, .5); const hx = x + 6 + 15 * a, hb = b + 34 - 6 * a; A.path([[hx, b + 43], [hx, hb]], P.steel, .5); A.box(hx - 2.4, hb - 4, 4.8, 4, P.red, { flat: 1 }); };
  R.citymodel = {
    spots: w => ({ read: [w * .09, 'read', 1], desk: [w * .21, 'operate', 1], run: [w * .86, 'operate', -1], comm: [w * .94, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; vault(A, 3); const x = w * .27, ww = w * .5; A.frame(w * .08, 48, 44, 36, P.oak, (fx, fb, fw, fh) => { A.box(fx, fb, fw, fh, A.mix(P.blue, P.dark, .25), { flat: 1, line: 0 }); for (let i = 0; i < 6; i++) A.path([[fx + 3 + i * 7, fb + 4], [fx + 3 + i * 7, fb + 10 + (i * 7) % 19], [fx + 8 + i * 7, fb + 10 + (i * 7) % 19], [fx + 8 + i * 7, fb + 4]], A.a(P.white, .8), .5); }); A.frame(w * .76, 52, 38, 30, P.oak, (fx, fb, fw, fh) => { A.box(fx, fb, fw, fh, A.mix(P.blue, P.dark, .25), { flat: 1, line: 0 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) A.box(fx + 3 + i * 8.6, fb + 3 + j * 8.6, 6, 6, null, { flat: 1, line: A.a(P.white, .7), lw: .5 }); });
      A.foot(x, ww); A.block(x, 1.6, ww, 20, 12, P.oak, { top: A.mix(P.green, P.paper, .35) }); for (let i = 1; i < 5; i++) A.path([[x + ww * i / 5, 2], [x + ww * i / 5, 21]], P.out, .6); A.box(x + 6, 6, 24, 9, P.brass, { flat: 1 }); CITY(A, x + 3, 23.4, ww - 6, 0);
      A.path([[w * .3, h - 26], [w * .76, h - 26]], P.iron, 1.8); for (let i = 0; i < 4; i++) { const lx = w * .345 + i * w * .125; A.path([[lx, h - 26], [lx, h - 31]], P.iron, .8); A.poly([[lx - 5, h - 36], [lx + 5, h - 36], [lx + 3, h - 31], [lx - 3, h - 31]], P.green); A.glow(lx, h - 37, 40, P.warm, .3); A.cone(lx, h - 36, 4, 20, P.warm, .16, 24); }
      A.drawers(w * .87, 1.8, 22, 26, 5, P.oak, { label: 1 }); A.ambient(P.warm, .07); A.wear(2);
    },
    live(A, t, use) { const { w } = A, x = w * .27, ww = w * .5; if (use.any) CITY(A, x + 3, 23.4, ww - 6, t); },
    parts(A, t) { const { w } = A; crane(A, w * .62, 24, (Math.sin(t * .6) + 1) / 2); },
  };

  // Gömbterem: the sphere that holds the whole graph, rings turning round it.
  const ORB = (A, x, b, r, t) => { const { g, P } = A; const q = g.createRadialGradient(x - r * .3, -b - r * .3, r * .1, x, -b, r); q.addColorStop(0, A.mix(P.screen, P.scrInk, A.lit ? .5 : .15)); q.addColorStop(1, A.mix(P.screen, P.blue, .25)); A.disc(x, b, r, q, P.brass, .8); const rr = VF.kit.rng(9), pts = []; for (let i = 0; i < 26; i++) { const a = rr() * 6.283 + t * .35, v = rr() * 2 - 1, k = Math.sqrt(1 - v * v); if (Math.sin(a) > -.2) pts.push([x + Math.cos(a) * k * r * .93, b + v * r * .93, .5 + .5 * Math.sin(a)]); } for (let i = 1; i < pts.length; i++) if (i % 2) A.path([pts[i - 1], pts[i]], A.a(P.scrInk, A.lit ? .35 : .15), .35); for (const p of pts) A.disc(p[0], p[1], .6 + p[2] * .7, A.a(P.scrInk, A.lit ? .5 + p[2] * .5 : .3), 0); g.lineWidth = 1.3; for (const [k, tilt, c] of [[1.24, .5, P.brass], [1.42, -.42, P.copper]]) { g.save(); g.translate(x, -b); g.rotate(tilt + Math.sin(t * .4 + k) * .25 * (t ? 1 : 0)); g.strokeStyle = c; g.beginPath(); g.ellipse(0, 0, r * k, r * k * (.2 + .1 * Math.sin(t * .6 + k * 3) * (t ? 1 : 0)), 0, 0, 7); g.stroke(); g.restore(); } };
  R.orb = {
    spots: w => ({ read: [w * .13, 'read', 1], desk: [w * .24, 'operate', 1], run: [w * .24, 'operate', 1], comm: [w * .88, 'talk', -1] }),
    art(A) {
      const { w, h, P, g } = A, c = P.night ? A.mix(P.blue, P.dark, .72) : A.mix(P.blue, P.white, .35); A.shell(c, { floor: P.night ? A.mix(P.walnut, P.dark, .3) : P.walnut, boards: 13 }); g.save(); g.beginPath(); g.rect(12, -h + 4, w - 24, h - 12); g.clip(); for (let i = 0; i < 6; i++) { A.arc(w / 2, h * .5, 32 + i * 13, 0, 6.3, A.a(P.brass, .22), .6); } for (let i = 0; i < 70; i++) A.disc(A.rnd(12, w - 12), A.rnd(20, h - 4), A.rnd(.25, .7), A.a(P.white, A.rnd(.2, .7)), 0); g.restore();
      const x = w * .54, b = h * .52; A.oval(x, 6, 40, 4, P.walnut); A.oval(x, 9, 33, 3.4, P.oak); A.poly([[x - 9, 10], [x + 9, 10], [x + 4, 30], [x - 4, 30]], P.brass); A.arc(x, b, 27, -2.6, -.54, P.brass, 2.4); A.glow(x, b, 72, P.scrInk, .32); ORB(A, x, b, 24, 0);
      A.box(w * .28 + 2, 1.6, 9, 23, P.iron, { r: 1 }); A.poly([[w * .28 - 1, 24], [w * .28 + 13, 28], [w * .28 + 13, 30], [w * .28 - 1, 26]], P.steel); A.rail(w * .34, w * .8, 0, 15, 11); for (const k of [.12, .9]) { A.box(w * k - 1.4, 40, 2.8, 5, P.brass); A.glow(w * k, 47, 30, P.warm, .36); A.disc(w * k, 47, 2, A.lit ? P.warm : P.white); } A.ambient(P.cool, .06);
    },
    live(A, t, use) { const { w, h } = A; if (use.any) ORB(A, w * .54, h * .52, 24, t * (use.run ? 1.6 : 1)); leds; wheel; },
  };

  // Előadó: a blackboard, two steps of benches, a projector that throws the lesson on the wall.
  const chalk = (A, x, b, ww, hh, k) => { const { P, g } = A, c = A.a(P.white, .85); g.save(); g.beginPath(); g.rect(x, -b - hh, ww * k, hh); g.clip(); A.box(x + 5, b + hh * .55, 13, 8, null, { flat: 1, line: c, lw: .6 }); A.box(x + 28, b + hh * .62, 13, 8, null, { flat: 1, line: c, lw: .6 }); A.box(x + 28, b + hh * .24, 13, 8, null, { flat: 1, line: c, lw: .6 }); A.path([[x + 18, b + hh * .66], [x + 28, b + hh * .74]], c, .5); A.path([[x + 18, b + hh * .62], [x + 28, b + hh * .36]], c, .5); A.disc(x + 54, b + hh * .55, 6, null, c, .6); A.path([[x + 41, b + hh * .74], [x + 49, b + hh * .6]], c, .5); A.path([[x + 5, b + 5], [x + 22, b + 5]], c, .5); A.path([[x + 5, b + 8.4], [x + 17, b + 8.4]], c, .5); g.restore(); };
  R.school = {
    spots: w => ({ read: [w * .16, 'read', 1], desk: [w * .74, 'write', -1], run: [w * .3, 'operate', 1], comm: [w * .74, 'write', -1], seats: [[w * .16, 'sit', 1], [w * .27, 'sit', 1]] }),
    art(A) {
      const { w, h, P } = A; vault(A, 2, { c: P.night ? A.mix(P.green, P.dark, .58) : A.mix(P.green, P.paper, .6) }); const x = w * .36, b = 33, ww = w * .48, hh = 38; A.box(x - 2.4, b - 2.4, ww + 4.8, hh + 4.8, P.oak); A.box(x, b, ww, hh, P.night ? '#1d2b27' : '#3c5a50', { flat: 1, line: 0 }); chalk(A, x, b, ww, hh, 1); A.box(x, b - 4, ww, 1.6, P.walnut, { flat: 1 }); for (let i = 0; i < 4; i++) A.box(x + 8 + i * 6, b - 2.4, 3.4, 1, [P.white, P.ochre, P.white, P.red][i], { flat: 1, line: 0 });
      A.table(w * .8, 1.6, 20, 26, P.oak); A.papers(w * .8 + 6, 28, 3); for (const [bx, s] of [[w * .1, 1], [w * .22, 1]]) { A.box(bx, 1.6, 15, 12 * s, P.walnut); A.box(bx - 1, 13, 17, 1.8, P.oak); A.path([[bx - .6, 14], [bx - 3, 26]], P.oak, 2); }
      A.pendant(w * .22, 24, { shade: P.green, k: .34 }); A.pendant(w * .6, 13, { shade: P.brass, k: .34 }); A.ambient(P.warm, .07); A.wear(2);
    },
    live(A, t, use) { const { w, P } = A, x = w * .36, b = 33, ww = w * .48, hh = 38; if (use.any) { const k = Math.min(1, (t * .12) % 1.25); A.box(x, b, ww, hh, P.night ? '#1d2b27' : '#3c5a50', { flat: 1, line: 0 }); chalk(A, x, b, ww, hh, k); if (k < 1) A.disc(x + ww * k, b + hh * (.5 + .3 * Math.sin(t * 5)), .9, P.white, 0); } screen; },
  };
})(typeof self !== 'undefined' ? self : this);
