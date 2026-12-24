// rooms-lab.js: Viselkedéslabor. White tile and pale steel, cool light, glass between the watcher and the watched.
(function (root) {
  'use strict';
  const VF = root.VF, R = VF.rooms, { screen, leds, lamp, steam, wheel } = R.parts;
  const tiled = (A, o = {}) => { const { w, h, P } = A, c = o.c || (P.night ? A.mix(P.white, P.dark, .62) : A.mix(P.white, P.cloth, .12)); A.shell(c, { floor: o.floor || A.mix(P.concrete, P.steel, .4), wall: () => { A.tiles(8, 8, 7, o.top || 56, A.a(P.shade, .22)); A.box(0, (o.top || 56), w, 2, o.band || P.teal, { flat: 1, line: 0 }); } }); return c; };

  // Megfigyelő: a dark booth; behind the glass a white room where the subject does its task. Reels record it.
  R.watch = {
    spots: w => ({ read: [w * .2, 'sitread', 1], desk: [w * .2, 'type', 1], run: [w * .84, 'operate', 1], comm: [w * .66, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; A.shell(P.night ? A.mix(P.cloth, P.dark, .55) : A.mix(P.cloth, P.concrete, .4), { floor: P.rubber }); A.panels(17, A.a(P.shade, .25), 7);
      const x = w * .24, b = 34, ww = w * .5, hh = h - 48; A.box(x - 3, b - 3, ww + 6, hh + 6, P.iron, { r: 2 }); A.box(x, b, ww, hh, A.lit ? A.mix(P.white, P.cool, .5) : A.mix(P.white, P.dark, .7), { flat: 1, line: 0 }); A.poly([[x, b], [x + 10, b + 8], [x + ww - 10, b + 8], [x + ww, b]], A.a(P.shade, .16), 0); A.path([[x + 10, b + 8], [x + 10, b + hh]], A.a(P.shade, .25), .5); A.path([[x + ww - 10, b + 8], [x + ww - 10, b + hh]], A.a(P.shade, .25), .5); A.path([[x + 10, b + 8], [x + ww - 10, b + 8]], A.a(P.shade, .25), .5);
      subject(A, x + ww * .5, b, 0); A.poly([[x + ww * .1, b], [x + ww * .34, b + hh], [x + ww * .46, b + hh], [x + ww * .22, b]], A.a('#ffffff', .10), 0); A.glow(x + ww / 2, b + hh / 2, 86, P.cool, .28);
      // the long console under the glass
      A.foot(w * .26, w * .46); A.block(w * .26, 1.6, w * .46, 17, 8, P.iron, { top: P.steel }); for (const [i, k] of [[0, 'scope'], [1, 'code'], [2, 'graph']]) A.screen(w * .29 + i * 28, 6, 20, 10, k); for (let i = 0; i < 14; i++) A.disc(w * .28 + i * 6, 20.6, .8, [P.white, P.ochre, P.teal, P.red][i % 4], 0); A.chair(w * .2, 1.2, 1, P.dark);
      A.box(w * .8, 5, 30, 66, P.steel, { r: 1.4 }); for (const [dx, db] of [[8, 58], [22, 58], [8, 38], [22, 38]]) reel(A, w * .8 + dx, db, 0); for (let i = 0; i < 3; i++) A.gauge(w * .8 + 7 + i * 8, 20, 3, .3 + i * .2); A.box(w * .8 + 4, 8, 22, 6, P.dark, { flat: 1 });
      A.shelf(12, 6, 22, 60, 5, P.steel, (sx, sb, sw, sh) => A.binders(sx, sb, sw, sh)); A.spot(w * .22, { k: .24, wide: 16, c: P.warm }); A.ambient(P.cool, .05);
    },
    live(A, t, use) { const { w, h, P } = A, x = w * .24, b = 34, ww = w * .5, hh = h - 48; if (!use.any) return; A.g.save(); A.g.beginPath(); A.g.rect(x + 11, -b - hh, ww - 22, hh - 9); A.g.rect(x, -b - 9, ww, 9); A.g.clip(); A.box(x + ww * .5 - 24, b + 2, 48, 32, A.mix(P.white, P.cool, .5), { flat: 1, line: 0 }); A.path([[x + ww * .5 - 24, b + 8], [x + ww * .5 + 24, b + 8]], A.a(P.shade, .25), .5); subject(A, x + ww * .5, b, t); A.g.restore(); [[0, 'scope'], [1, 'code'], [2, 'graph']].forEach(([i, k]) => screen(A, w * .29 + i * 28, 6, 20, 10, k, t)); for (const [dx, db] of [[8, 58], [22, 58], [8, 38], [22, 38]]) reel(A, w * .8 + dx, db, t * 1.6); lamp(A, w * .8 + 26, 66, .9, P.red, .8); },
  };
  const reel = (A, x, b, a) => { const { P } = A; A.disc(x, b, 6, P.iron); A.disc(x, b, 5, P.walnut, 0); for (let i = 0; i < 3; i++) A.disc(x + Math.cos(a + i * 2.094) * 3, b + Math.sin(a + i * 2.094) * 3, 1.2, P.steel, 0); A.disc(x, b, 1, P.white, 0); };
  // the subject: a jointed wooden figure sorting blocks
  const subject = (A, x, b, t) => { const { P } = A, k = t ? Math.sin(t * 1.3) : 0, wd = P.oak; A.box(x + 6, b + 5, 17, 1.6, P.steel, { flat: 1 }); A.box(x + 8, b + 1, 1.2, 4, P.steel, { flat: 1 }); A.box(x + 20, b + 1, 1.2, 4, P.steel, { flat: 1 }); for (let i = 0; i < 3; i++) A.box(x + 13 + i * 3, b + 6.6, 2.4, 2.4, [P.red, P.blue, P.ochre][i], { flat: 1, lw: .3 }); A.box(x + 13 + (k > 0 ? 3 : 0), b + 9 + Math.max(0, Math.abs(k) * 3), 2.4, 2.4, P.green, { flat: 1, lw: .3 }); A.path([[x - 1.6, b + 1.4], [x - 1, b + 8], [x, b + 14]], wd, 2); A.path([[x + 2, b + 1.4], [x + 1.4, b + 8], [x, b + 14]], wd, 2); A.box(x - 2.6, b + 13, 5.4, 9.6, wd, { r: 1.8 }); A.path([[x + .6, b + 21], [x + 5, b + 16 + k], [x + 11 + k * 2, b + 13 + Math.abs(k) * 2.4]], wd, 1.7); A.disc(x + .4, b + 26, 3, wd); A.disc(x + 1.8, b + 26.6, .6, P.dark, 0); };

  // Elektronika: the long bench: scopes, irons, a magnifier with its own light, a hundred little drawers.
  R.bench = {
    spots: w => ({ read: [w * .1, 'read', 1], desk: [w * .34, 'type', 1], run: [w * .66, 'operate', 1], comm: [w * .93, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; tiled(A, { top: 40, band: P.ochre }); const x = w * .38, ww = w * .46;
      // the shelf of instruments over the bench
      A.box(x, 52, ww, 2, P.steel); for (const k of [.05, .5, .95]) A.path([[x + ww * k, 54], [x + ww * k, h - 4]], P.steel, 1); for (const [dx, k] of [[6, 'scope'], [36, 'scope']]) { A.box(x + dx, 54, 26, 17, P.white, { r: 1.4 }); A.screen(x + dx + 2.4, 57, 14, 11, k); for (let i = 0; i < 6; i++) A.disc(x + dx + 19.4 + (i % 2) * 3.4, 58 + Math.floor(i / 2) * 4, 1, P.iron, 0); } A.box(x + 68, 54, 24, 12, P.dark, { r: 1 }); A.text('12.04', x + 71, 57.6, 7, A.lit ? P.warm : P.dim, { weight: 600 }); A.box(x + 96, 54, 22, 20, P.steel, { r: 1 }); A.gauge(x + 102, 67, 4, .4); A.gauge(x + 112, 67, 4, .7);
      // the bench: mat, board, iron, vice of helping hands
      A.table(x, 1.6, ww, 19, P.oak, { d: 13, legC: P.steel }); A.poly([[x + 6, 21], [x + 50, 21], [x + 46, 25], [x + 10, 25]], P.green, 0); A.box(x + 18, 24, 20, 1.6, A.mix(P.green, P.dark, .2), { flat: 1 }); for (let i = 0; i < 6; i++) A.box(x + 20 + i * 2.9, 25.6, 1.8, 1.2, P.dark, { flat: 1, line: 0 }); iron(A, x + 44, 0); A.path([[x + 60, 21], [x + 60, 34], [x + 46, 42]], P.steel, 1); A.oval(x + 41, 42, 7.4, 3.2, null, P.white, 1.8); A.glow(x + 41, 40, 32, P.cool, .5); A.cone(x + 41, 41, 6, 13, P.cool, .3, 24);
      for (let i = 0; i < 5; i++) A.box(x + 72 + i * 9, 21, 7, 4.4, [P.red, P.blue, P.ochre, P.teal, P.white][i], { flat: 1, lw: .3 }); A.box(x + 72, 26, 14, 8, P.iron, { r: 1 }); A.cable(x + 86, 28, x + 104, 21, 3, P.red); A.stool(w * .34, 1.4, 11.6, P.dark);
      A.drawers(12, 5, 46, h - 26, 15, P.steel, { cols: 7 }); A.box(12, h - 20, 46, 9, P.cork);
      A.box(w * .865, 5, 24, 60, P.white, { r: 2 }); A.box(w * .865 + 3, 28, 18, 26, P.glass, { flat: 1 }); for (let i = 0; i < 3; i++) A.box(w * .865 + 4, 31 + i * 7, 16, 1, P.steel, { flat: 1 }); A.box(w * .865 + 4, 12, 16, 9, P.iron, { flat: 1 }); A.frame(w * .235, 50, 28, 36, P.iron, (fx, fb, fw, fh) => { A.box(fx, fb, fw, fh, A.mix(P.green, P.dark, .35), { flat: 1, line: 0 }); for (let i = 0; i < 7; i++) A.path([[fx + 3 + i * 3.4, fb + 2], [fx + 3 + i * 3.4, fb + 12 + i * 2], [fx + 8 + i * 2, fb + 20 + i * 2]], P.ochre, .5); });
      A.tube(x + 4, 52, { k: .24 }); A.tube(x + 66, 52, { k: .24 }); A.ambient(P.cool, .06); A.wear(2);
    },
    live(A, t, use) { const { w, P } = A, x = w * .38; if (use.run) { screen(A, x + 8.4, 57, 14, 11, 'scope', t); screen(A, x + 38.4, 57, 14, 11, 'scope', t * .7 + 4); } if (use.desk) { screen(A, x + 8.4, 57, 14, 11, 'scope', t); iron(A, x + 34 + Math.sin(t * .9) * 5, 1); steam(A, x + 30 + Math.sin(t * .9) * 5, 27, t, 4, 2.6, P.white); } },
  };
  const iron = (A, x, on) => { const { P } = A; A.path([[x - 5, on ? 26.6 : 24], [x, on ? 31 : 27]], P.steel, .9); A.path([[x, on ? 31 : 27], [x + 6, on ? 37 : 31]], P.ochre, 2.2); if (on) lamp(A, x - 5, 26.6, .5, P.warm, 1); };

  // Próbapad: racks of little boards that run until something breaks, a warm chamber, a red button.
  const boards = (w, f) => { for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) f(w * .4 + i * 17.4, 17 + j * 18, i * 4 + j); };
  R.burnin = {
    spots: w => ({ read: [w * .13, 'read', 1], desk: [w * .3, 'write', -1], run: [w * .34, 'operate', 1], comm: [w * .93, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; tiled(A, { top: 30, band: P.ochre, c: P.night ? A.mix(P.concrete, P.dark, .3) : P.concrete }); const x = w * .4;
      A.foot(x - 5, 95); for (const k of [x - 5, x + 87]) A.box(k, 4, 2.4, h - 18, P.steel, { flat: 1 }); for (let j = 0; j < 5; j++) A.box(x - 5, 12 + j * 18, 95, 1.6, P.steel, { flat: 1 }); boards(w, (bx, bb, i) => { A.box(bx, bb, 13, 10, P.ochre, { r: .8 }); A.box(bx + 1.4, bb + 1.6, 8.4, 6.8, P.screen, { flat: 1, lw: .3 }); VF.kit.picture(A, bx + 1.4, bb + 1.6, 8.4, 6.8, ['bars', 'graph', 'ui'][i % 3], i, 0, A.lit ? .8 : .25); A.cable(bx + 11, bb, bx + 15, bb + 11, 3, [P.red, P.dark, P.blue][i % 3], .6); }); A.box(x + 78, 13, 8, 66, P.dark, { flat: 1 });
      A.box(12, 5, 32, 52, P.white, { r: 2 }); A.disc(28, 36, 10.4, P.steel); A.disc(28, 36, 8.4, A.lit ? A.mix(P.dark, P.warm, .5) : P.dark); A.glow(28, 36, 26, P.warm, .4); A.box(17, 10, 22, 9, P.iron, { flat: 1 }); A.text('60 °C', 19, 12.4, 5.4, A.lit ? P.warm : P.dim, { weight: 600 });
      A.box(w * .345, 1.6, 9, 24, P.iron, { r: 1 }); A.box(w * .345 - 1, 25, 11, 5, P.ochre, { r: 1 }); A.disc(w * .345 + 4.5, 31, 3, P.red); A.hazard(12, 60, 32, 4); A.vent(18, h - 22, 22, 8);
      A.tube(w * .45, 60, { k: .26 }); A.tube(18, 30, { k: .16 }); A.ambient(P.neutral, .05); A.wear(4);
    },
    live(A, t, use) { const { w, P } = A; if (!use.any) return; boards(w, (bx, bb, i) => { if (i % 3 === Math.floor(t * .8) % 3 || use.run) { A.box(bx + 1.4, bb + 1.6, 8.4, 6.8, P.screen, { flat: 1, lw: .3 }); VF.kit.picture(A, bx + 1.4, bb + 1.6, 8.4, 6.8, ['bars', 'graph', 'ui'][i % 3], i, t + i, .9); } if (Math.sin(t * 2 + i * 1.7) > 0) A.disc(bx + 11.4, bb + 8, .6, P.scrInk, 0); }); wheel(A, 28, 36, 5.4, t * 3, 5, A.a(P.shade, .6)); },
  };

  // Hangfülke: foam wedges, one microphone, a mixing desk that shows every word as light.
  R.voice = {
    spots: w => ({ read: [w * .2, 'read', 1], desk: [w * .52, 'type', 1], run: [w * .52, 'type', 1], comm: [w * .34, 'talk', 1] }),
    art(A) {
      const { w, h, P } = A, c = P.night ? A.mix(P.plum, P.dark, .5) : A.mix(P.plum, P.white, .3); A.shell(c, { floor: A.mix(P.red, P.dark, P.night ? .55 : .2) }); const s = 9.4; for (let i = 0; i < (w - 24) / s; i++) for (let j = 0; j < (h - 18) / s; j++) { const x = 12 + i * s, b = 9 + j * s; if ((i + j) % 2) for (let k = 0; k < 3; k++) A.poly([[x + k * s / 3, b], [x + (k + 1) * s / 3, b], [x + (k + .5) * s / 3, b + s]], A.down(c, .22), 0); else for (let k = 0; k < 3; k++) A.poly([[x, b + k * s / 3], [x, b + (k + 1) * s / 3], [x + s, b + (k + .5) * s / 3]], A.up(c, .06), 0); }
      A.box(w * .1, h - 20, 32, 10, P.dark, { r: 1 }); A.text('ADÁS', w * .1 + 16, h - 17.4, 7.6, A.lit ? P.neutral : P.faint, { align: 'center', weight: 600 }); A.glow(w * .1 + 16, h - 15, 26, P.neutral, .4);
      A.path([[w * .3 + 30, h], [w * .3 + 30, 58], [w * .3 + 17, 42]], P.steel, 1); A.box(w * .3 + 12, 34, 7, 11, P.dark, { r: 3 }); A.path([[w * .3 + 12, 38], [w * .3 + 19, 38]], P.steel, .6); A.oval(w * .3 + 10, 39, 1.2, 6, null, P.steel, .7);
      A.foot(w * .62, 42); A.poly([[w * .62, 1.6], [w * .62 + 40, 1.6], [w * .62 + 40, 26], [w * .62, 19]], P.walnut); A.poly([[w * .62, 19], [w * .62 + 40, 26], [w * .62 + 40, 28], [w * .62, 21]], P.steel); for (let i = 0; i < 9; i++) A.box(w * .62 + 3 + i * 4, 20.8 + i * .7, 1.4, 3.6, P.white, { flat: 1, lw: .25 }); A.box(w * .62 + 12, 32, 26, 14, P.dark, { r: 1 }); vu(A, w * .62 + 14, 34, 22, 10, 0); A.chair(w * .52, 1.2, 1, P.dark);
      A.pendant(w * .42, 14, { k: .36, wide: 24 }); A.ambient(P.warm, .05);
    },
    live(A, t, use) { const { w } = A; if (use.any) vu(A, w * .62 + 14, 34, 22, 10, t); leds; },
  };
  const vu = (A, x, b, w, h, t) => { const { g, P } = A; g.fillStyle = P.screen; g.fillRect(x, -b - h, w, h); for (let i = 0; i < 8; i++) { const v = t ? .2 + .8 * Math.abs(Math.sin(t * (2 + i * .4) + i) * Math.sin(t * .9 + i * .5)) : .15; for (let k = 0; k < 7; k++) { g.fillStyle = k / 7 < v ? (k > 5 ? P.warm : P.scrInk) : A.a(P.scrDim, .5); g.fillRect(x + i * w / 8 + .5, -b - (k + 1) * h / 7 + .3, w / 8 - 1, h / 7 - .6); } } };
})(typeof self !== 'undefined' ? self : this);
