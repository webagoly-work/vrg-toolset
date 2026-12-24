// rooms-look.js: Látvány. A north-light studio brought underground: white plaster, colour only where it is being chosen.
(function (root) {
  'use strict';
  const VF = root.VF, R = VF.rooms, { screen, wheel } = R.parts;
  const studio = (A, o = {}) => { const { w, h, P } = A, c = P.night ? A.mix(P.white, P.dark, .6) : P.white; A.shell(c, { floor: P.night ? A.mix(P.oak, P.dark, .25) : A.mix(P.oak, P.white, .3), boards: 12, boards2: 1 }); const x = o.x || w * .1, ww = o.ww || w * .36; A.poly([[x, h - 6], [x + ww, h - 6], [x + ww - 9, h - 20], [x + 9, h - 20]], A.lit ? P.cool : A.mix(P.cool, P.dark, .7)); for (let i = 1; i < 5; i++) A.path([[x + ww * i / 5, h - 6], [x + 9 + (ww - 18) * i / 5, h - 20]], P.iron, 1); A.glow(x + ww / 2, h - 16, 90, P.cool, .34); A.cone(x + ww / 2, h - 20, ww * .42, ww * .62, P.cool, .16); return c; };
  const HUES = P => [P.red, P.copper, P.ochre, P.leaf2, P.green, P.teal, P.blue, P.plum, P.walnut, P.oak, P.cloth, P.white];

  // Műterem: swatches, sheets of letters, an easel with today's page on it.
  const SW = (A, x, b, hot) => { const { P } = A; HUES(P).forEach((c, i) => { const u = i % 6, v = Math.floor(i / 6); for (let k = 0; k < 3; k++) A.box(x + u * 10.4, b + v * 25 + k * 7.4, 9.4, 6.6, A.mix(c, k === 0 ? P.shade : k === 2 ? '#ffffff' : c, k === 1 ? 0 : .28), { flat: 1, lw: i * 3 + k === hot ? 1.4 : .3, line: i * 3 + k === hot ? P.ink : undefined }); }); };
  const page = (A, x, b, w, h, t) => { const { P } = A; A.box(x, b, w, h, P.paper, { flat: 1, lw: .4 }); A.box(x + 3, b + h - 8, w * .5, 3.4, P.dark, { flat: 1, line: 0 }); const k = t ? Math.floor(t * .7) % 3 : 0; A.box(x + 3, b + h * .36, w - 6, h * .36, HUES(P)[(k * 4 + 5) % 12], { flat: 1, line: 0 }); for (let i = 0; i < 3; i++) A.box(x + 3, b + 3 + i * 2.8, (w - 6) * (i === 2 ? 1 : .6 + i * .1), 1, A.a(P.dark, .5), { flat: 1, line: 0 }); };
  R.atelier = {
    spots: w => ({ read: [w * .1, 'read', 1], desk: [w * .475, 'write', 1], run: [w * .66, 'type', 1], comm: [w * .92, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; studio(A, { x: w * .3, ww: w * .36 }); SW(A, 16, 34, -1);
      for (const [x, s, l] of [[w * .295, 26, 'Aa'], [w * .295 + 32, 26, 'gy']]) { A.box(x, 48, 28, 32, x > w * .36 ? P.dark : P.paper, { flat: 1 }); A.text(l, x + 14, 57, s * .8, x > w * .36 ? P.paper : P.dark, { align: 'center', weight: 600, font: 'Georgia,serif' }); }
      const x = w * .52; A.path([[x - 4, 1.6], [x + 12, 66]], P.oak, 1.8); A.path([[x + 30, 1.6], [x + 14, 66]], P.oak, 1.8); A.path([[x - 1, 18], [x + 27, 18]], P.oak, 2.2); page(A, x - 1, 20, 28, 36, 0);
      A.table(w * .7, 1.6, 62, 19, P.white, { d: 11, trestle: 1, legC: P.oak }); A.screen(w * .7 + 10, 26, 28, 18, 'ui', { stand: 3 }); for (let i = 0; i < 5; i++) A.path([[w * .7 + 47 + i * 1.8, 21], [w * .7 + 45 + i * 2.8, 33 + (i * 3) % 5]], HUES(P)[i * 2], 1.2); A.box(w * .7 + 45, 20.6, 11, 8, P.copper, { r: 1 }); A.chair(w * .66, 1.2, 1, P.ochre);
      A.shelf(w * .905, 5, 22, 62, 6, P.oak, (sx, sb, sw, sh, i) => { for (let k = 0; k < 4; k++) A.disc(sx + 2.6 + k * 4.6, sb + sh * .4, Math.min(2.2, sh * .38), HUES(P)[(i * 3 + k) % 12]); }); for (const [bx, c] of [[w * .245, P.teal], [w * .275, P.red]]) { A.foot(bx - 5, 10); A.box(bx - 5, 1.6, 10, 11, c, { r: 1 }); A.box(bx - 5.6, 11.6, 11.2, 1.6, P.steel, { flat: 1 }); } A.stool(w * .19, 1.4, 14, P.oak); A.pendant(w * .77, 22, { form: 'dome', shade: P.white, k: .4 }); A.pendant(w * .12, 14, { form: 'dome', shade: P.white, k: .34 }); A.ambient(P.neutral, .09); A.wear(1);
    },
    live(A, t, use) { const { w } = A; if (use.any) SW(A, 16, 34, Math.floor(t * .9) % 36); if (use.desk) page(A, w * .52 - 1, 20, 28, 36, t); if (use.run) screen(A, w * .7 + 10, 26, 28, 18, 'ui', t); },
  };

  // Makettműhely: a printer that builds the ring layer by layer, models on the wall, a cutter.
  const printer = (A, x, k) => { const { P } = A; A.box(x, 21, 40, 3, P.iron); for (const u of [1, 36.6]) A.box(x + u, 24, 2.4, 36, P.steel, { flat: 1 }); A.box(x, 58, 40, 3, P.steel); A.box(x + 5, 24, 30, 1.6, P.dark, { flat: 1 }); A.g.save(); A.g.beginPath(); A.g.rect(x, -25.6 - 22 * k, 40, 22 * k); A.g.clip(); A.arc(x + 20, 36.6, 8.6, 0, 6.3, P.brass, 3.2); A.disc(x + 20, 36.6, 2.6, P.white, 0); A.g.restore(); const b = 27 + 22 * k; A.path([[x + 2, b + 4], [x + 38, b + 4]], P.steel, 1.4); return b; };
  R.modelshop = {
    spots: w => ({ read: [w * .1, 'read', 1], desk: [w * .34, 'write', 1], run: [w * .62, 'operate', 1], comm: [w * .92, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; studio(A, { x: w * .36, ww: w * .3 }); A.shelf(12, 6, 44, h - 26, 5, P.oak, (sx, sb, sw, sh, i) => { let p = sx + 2; while (p < sx + sw - 7) { const s = A.rnd(5, 9), k = Math.floor(A.rnd(0, 4)), c = A.mix(P.white, A.pick(HUES(P)), .3); if (k === 0) A.block(p, sb, s, Math.min(sh * .7, s), 2, c); else if (k === 1) A.disc(p + s / 2, sb + s / 2, s / 2, c); else if (k === 2) A.poly([[p, sb], [p + s, sb], [p + s / 2, sb + Math.min(sh * .8, s * 1.2)]], c); else A.arc(p + s / 2, sb + s / 2, s / 2 - .8, -.8, 4, P.brass, 1.5); p += s + A.rnd(1.6, 4); } i; });
      A.table(w * .38, 1.6, 38, 23, P.oak); A.box(w * .38 + 4, 24.6, 26, 1, P.green, { flat: 1 }); A.block(w * .38 + 8, 25.6, 10, 8, 3, P.white); A.path([[w * .38 + 22, 26], [w * .38 + 30, 29]], P.steel, 1.2); A.table(w * .66, 1.6, 44, 19.4, P.white, { legC: P.steel }); for (let i = 0; i < 3; i++) { A.disc(w * .915, 20 + i * 17, 6.4, HUES(P)[[0, 5, 2][i]]); A.disc(w * .915, 20 + i * 17, 2, P.dark, 0); } A.frame(w * .4, 48, 30, 24, P.oak, (x, b, ww, hh) => { A.box(x, b, ww, hh, P.dark, { flat: 1, line: 0 }); A.arc(x + ww / 2, b + hh / 2, 8, -.9, 4.05, P.brass, 2); });
      A.tube(w * .62, 50, { k: .24, c: P.neutral }); A.ambient(P.neutral, .08); A.wear(2);
    },
    live() { },
    parts(A, t) { const { w, P } = A, x = w * .66 + 2, k = (t * .045) % 1.08, v = Math.min(1, k); const b = printer(A, x, v), hx = x + 20 + 13 * Math.sin(t * 3.1); A.box(hx - 3, b, 6, 6, P.dark, { r: 1 }); A.path([[hx, b], [hx, b - 2]], P.brass, 1); wheel; },
  };
})(typeof self !== 'undefined' ? self : this);
