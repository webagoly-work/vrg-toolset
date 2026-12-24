// rooms-apps.js: Alkalmazások. A field station: painted steel, riveted ribs, maps, instruments, canvas, post.
(function (root) {
  'use strict';
  const VF = root.VF, R = VF.rooms, { screen, lamp, wheel } = R.parts;
  // the station's shell: a teal steel hull with ribs and rivets, lighter above the rail
  const hull = (A, o = {}) => { const { w, h, P } = A, c = o.c || (P.night ? A.mix(P.teal, P.dark, .42) : A.mix(P.teal, P.white, .5)); A.shell(c, { floor: o.floor || A.mix(P.rubber, P.steel, .3), dado: o.dado == null ? 22 : o.dado, dadoC: o.dadoC || A.down(c, .3) }); const n = Math.max(2, Math.round(w / 44)); for (let i = 1; i < n; i++) { const x = w * i / n; A.box(x - 1.5, 7, 3, h - 11, A.up(c, .07), { flat: 1, lw: .3 }); for (let b = 13; b < h - 8; b += 8) A.disc(x, b, .5, A.a(P.shade, .5), 0); } A.path([[12, h - 11], [w - 12, h - 11]], A.a(P.shade, .4), .6); return c; };

  // Térképterem: one wall is the map. A route is drawn on it while somebody reads.
  const MAP = [w => w * .27, 26, w => w * .5, h => h - 42], ROUTE = [[.08, .2], [.2, .42], [.33, .36], [.46, .62], [.6, .55], [.74, .78], [.9, .7]];
  R.maproom = {
    spots: w => ({ read: [w * .3, 'read', 1], desk: [w * .14, 'type', 1], run: [w * .64, 'operate', 1], comm: [w * .92, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; hull(A); const x = MAP[0](w), b = MAP[1], ww = MAP[2](w), hh = MAP[3](h);
      A.box(x - 2.4, b - 2.4, ww + 4.8, hh + 4.8, P.brass); A.box(x, b, ww, hh, A.mix(P.blue, P.paper, .52), { flat: 1, line: 0 });
      const land = (pts, c) => A.poly(pts.map(([u, v]) => [x + ww * u, b + hh * v]), c, A.a(P.shade, .5), .5); land([[0, 0], [0, .62], [.12, .8], [.24, .7], [.36, .92], [.52, .82], [.6, .62], [.5, .4], [.56, .18], [.42, 0]], A.mix(P.green, P.paper, .42)); land([[.66, 1], [.7, .8], [.86, .86], [1, .62], [1, 1]], A.mix(P.ochre, P.paper, .5)); land([[.72, 0], [.78, .24], [.92, .34], [1, .2], [1, 0]], A.mix(P.green, P.paper, .5));
      A.g.save(); A.g.beginPath(); A.g.rect(x, -b - hh, ww, hh); A.g.clip(); for (let k = 1; k < 5; k++) A.oval(x + ww * .27, b + hh * .44, ww * .05 * k, hh * .085 * k, null, A.a(P.walnut, .4), .4); for (let i = 1; i < 8; i++) A.path([[x + ww * i / 8, b], [x + ww * i / 8, b + hh]], A.a(P.dark, .18), .3); for (let i = 1; i < 5; i++) A.path([[x, b + hh * i / 5], [x + ww, b + hh * i / 5]], A.a(P.dark, .18), .3); A.curve(x, b + hh * .3, x + ww * .3, b + hh * .1, x + ww * .5, b + hh * .4, A.a(P.blue, .8), 1.2); A.g.restore();
      for (const [u, v] of ROUTE) A.disc(x + ww * u, b + hh * v, 1.1, P.red); for (const k of [.2, .5, .8]) A.spot(x + ww * k, { wide: 26, to: b + 4, k: .2, c: P.neutral });
      // the chart chest and globe; a desk with a light table
      A.drawers(w * .8, 4, 38, 24, 6, P.oak, { d: 8, label: 1 }); A.path([[w * .8 + 19, 31], [w * .8 + 19, 37]], P.brass, 1.6); A.arc(w * .8 + 19, 47, 12, -1.9, 1.5, P.brass, 1); A.disc(w * .8 + 19, 47, 10.4, A.mix(P.blue, P.paper, .35)); A.oval(w * .8 + 16, 50, 4.4, 4, A.mix(P.green, P.paper, .3), 0); A.oval(w * .8 + 23, 43, 3, 3.6, A.mix(P.green, P.paper, .3), 0);
      A.table(w * .17, 1.6, 42, 19, P.oak); A.screen(w * .17 + 11, 26, 22, 14, 'map', { stand: 3 }); A.chair(w * .14, 1.2, 1, P.ochre); for (let i = 0; i < 4; i++) A.path([[12 + i * 2.4, 46], [11 + i * 2.4, 82]], i % 2 ? P.paper : P.cork, 2.2); A.box(10, 44, 13, 3, P.iron);
      A.block(w * .5, 1.6, 48, 18, 9, P.iron, { top: A.lit ? P.neutral : P.steel }); A.glow(w * .5 + 24, 21, 34, P.neutral, .3); A.pendant(w * .16, 16, { form: 'dome', shade: P.teal, k: .36 }); A.pendant(w * .88, 16, { form: 'dome', shade: P.teal, k: .3 }); A.ambient(P.warm, .06); A.wear(2);
    },
    live(A, t, use) { const { w, h, P } = A, x = MAP[0](w), b = MAP[1], ww = MAP[2](w), hh = MAP[3](h); if (use.any) { const k = Math.min(ROUTE.length - 1, (t * .5) % (ROUTE.length + 2)), n = Math.floor(k), pts = ROUTE.slice(0, n + 1).map(([u, v]) => [x + ww * u, b + hh * v]); if (n < ROUTE.length - 1) { const p = ROUTE[n], q = ROUTE[n + 1], f = k - n; pts.push([x + ww * (p[0] + (q[0] - p[0]) * f), b + hh * (p[1] + (q[1] - p[1]) * f)]); } if (pts.length > 1) A.path(pts, P.red, 1.3); const e = pts[pts.length - 1]; A.disc(e[0], e[1], 2, P.red, P.paper, .6); } if (use.desk) screen(A, w * .17 + 11, 26, 22, 14, 'map', t); },
  };

  // Meteorológia: barometer, rain radar, the drum that writes the day, a porthole of sky.
  R.weather = {
    spots: w => ({ read: [w * .16, 'read', 1], desk: [w * .4, 'write', 1], run: [w * .68, 'operate', 1], comm: [w * .9, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; hull(A, { c: P.night ? A.mix(P.blue, P.dark, .45) : A.mix(P.blue, P.white, .55), dado: 18 });
      const cx = w * .28, cb = h - 36; A.disc(cx, cb, 18, P.brass); A.disc(cx, cb, 15, A.mix(P.sky1, P.blue, .3)); A.g.save(); A.g.beginPath(); A.g.arc(cx, -cb, 15, 0, 7); A.g.clip(); for (const [x, b, r] of [[-8, -5, 7], [0, -2, 8], [9, -6, 7], [4, 8, 4]]) A.oval(cx + x, cb + b, r * 1.3, r * .7, A.a(P.white, .5), 0); A.g.restore(); for (let i = 0; i < 8; i++) A.disc(cx + Math.cos(i * .785) * 16.6, cb + Math.sin(i * .785) * 16.6, .7, P.walnut, 0);
      A.box(w * .6, 5, 38, 56, P.iron, { r: 2 }); A.disc(w * .6 + 19, 42, 15, P.screen); VF.kit.picture(A, w * .6 + 4, 27, 30, 30, 'radar', 3, 0, A.lit ? .8 : .3); A.glow(w * .6 + 19, 42, 34, P.scrInk, .2); for (let i = 0; i < 4; i++) A.gauge(w * .6 + 6.6 + i * 8.4, 16, 3.3, .2 + i * .2); A.box(w * .6, 62, 38, 2, P.steel);
      A.table(w * .44 - 2, 1.6, 24, 22, P.oak); A.box(w * .44, 24, 20, 2, P.walnut); A.box(w * .44 + 3, 26, 14, 10, P.paper, { r: 1 }); for (let i = 0; i < 4; i++) A.path([[w * .44 + 3, 27.6 + i * 2.2], [w * .44 + 17, 27.6 + i * 2.2]], A.a(P.blue, .5), .3); A.path([[w * .44 + 18.6, 26], [w * .44 + 18.6, 39], [w * .44 + 12, 34]], P.brass, .7);
      A.box(12, 5, 15, 40, P.walnut, { r: 2 }); A.gauge(19.5, 36, 5.6, .62); A.box(18, 10, 3, 20, P.white, { r: 1.4 }); A.box(18.8, 10.6, 1.4, 11, P.red, { flat: 1, line: 0 }); A.path([[w - 22, h - 4], [w - 22, h - 16]], P.iron, 1.2); cups(A, 0); A.pendant(w * .48, 12, { form: 'dome', k: .4 }); A.ambient(P.cool, .07); A.wear(2);
    },
    live(A, t, use) { const { w, P } = A; if (use.run || use.read) { A.g.save(); A.g.beginPath(); A.g.arc(w * .6 + 19, -42, 14.6, 0, 7); A.g.clip(); screen(A, w * .6 + 4, 27, 30, 30, 'radar', t); A.g.restore(); } if (use.any) { cups(A, t * 3); A.box(w * .44 + 3, 26, 14, 10, P.paper, { r: 1 }); const pts = []; for (let i = 0; i <= 14; i++) pts.push([w * .44 + 3 + i, 31 + 2.6 * Math.sin(i * .8 + t * 1.4) * Math.sin(i * .3 + t * .5)]); A.path(pts, P.red, .5); } },
  };
  const cups = (A, a) => { const { w, h, P } = A, x = w - 22, b = h - 18; for (let i = 0; i < 3; i++) { const k = Math.cos(a + i * 2.094) * 9; A.path([[x, b], [x + k, b]], P.brass, .8); A.disc(x + k, b, 2, P.copper); } A.disc(x, b, 1.4, P.brass); };

  // Mérőállomás: a tent inside the house: tripod, laser, packs on hooks, a piece of wall to measure.
  R.field = {
    spots: w => ({ read: [w * .1, 'read', 1], desk: [w * .3, 'type', 1], run: [w * .58, 'operate', 1], comm: [w * .92, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A, c = P.night ? A.mix(P.ochre, P.dark, .55) : A.mix(P.ochre, P.white, .55); A.shell(c, { floor: P.night ? A.mix(P.wood, P.dark, .3) : A.mix(P.oak, P.paper, .2), boards: 16 });
      // canvas folds hung from a ridge pole
      for (let i = 0; i < 12; i++) { const x = w * i / 11; A.curve(x, h, x + (x < w / 2 ? 9 : -9), h * .6, x + (x < w / 2 ? 2 : -2), 8, A.a(P.shade, .22), .8); } A.poly([[0, h], [w, h], [w, h - 9], [w * .75, h - 15], [w * .5, h - 8], [w * .25, h - 15], [0, h - 9]], A.up(c, .08)); A.path([[0, h - 5], [w, h - 5]], P.wood, 2.4);
      // the bare wall with sockets marked on it
      const x = w * .72; A.box(x, 6, w * .22, 66, P.white); A.bricks(9, 4.6, 6, 6, P.out); A.box(x + 5, 6, 15, 42, A.mix(P.wood, P.white, .3)); for (const [u, v] of [[27, 14], [33, 14], [27, 44], [38, 52]]) { A.box(x + u, v, 4, 4, P.paper); A.disc(x + u + 2, v + 2, 1.1, P.dark, 0); } A.path([[x + 29, 18], [x + 29, 44]], P.red, .5); A.path([[x + 31, 46], [x + 40, 46], [x + 40, 52]], P.red, .5);
      const tx = w * .63; for (const k of [-8, 8, 1]) A.path([[tx + k, 1.6], [tx, 27]], k === 1 ? P.iron : P.ochre, 1.4); A.box(tx - 4, 27, 8, 7, P.dark, { r: 1 }); A.disc(tx + 4.4, 30.6, 1.3, P.red, 0);
      A.table(w * .34, 1.6, 40, 18, P.oak, { trestle: 1 }); A.box(w * .34 + 9, 19.8, 19, 1.4, P.dark, { flat: 1 }); A.poly([[w * .34 + 10, 21], [w * .34 + 27, 21], [w * .34 + 30, 33], [w * .34 + 13, 33]], P.dark); A.poly([[w * .34 + 11.6, 22], [w * .34 + 26, 22], [w * .34 + 28.6, 32], [w * .34 + 14, 32]], P.screen); A.stool(w * .3, 1.4, 12, P.leaf); A.papers(w * .34 + 31, 19.8, 3);
      A.path([[12, 60], [w * .29, 60]], P.wood, 2.2); for (const [i, c2] of [[0, P.red], [1, P.green], [2, P.blue]]) { const bx = 18 + i * 14; A.path([[bx + 4, 60], [bx + 4, 55]], P.iron, .8); A.box(bx, 34, 10, 21, c2, { r: 3 }); A.box(bx + 1.6, 36, 6.8, 7, A.down(c2, .2), { r: 1.2 }); } A.crates(14, 5, 42, 17, { min: 12, max: 20 }); for (let i = 0; i < 2; i++) { A.arc(24 + i * 16, 23, 5, 0, 3.14, i ? P.ochre : P.white, 4); A.path([[18 + i * 16, 23], [31 + i * 16, 23]], i ? P.ochre : P.white, 1); }
      A.pendant(w * .42, 20, { form: 'globe', k: .5, wide: 40 }); A.pendant(w * .84, 14, { k: .26 }); A.ambient(P.warm, .09); A.wear(3);
    },
    live(A, t, use) { const { w, P } = A, x = w * .72, tx = w * .63; if (use.run || use.desk) { const v = 30 + 15 * Math.sin(t * .8), u = 26 + 12 * Math.sin(t * .47); A.g.globalAlpha *= .8; A.path([[tx + 4.4, 30.6], [x + u, v]], P.red, .45); A.disc(x + u, v, 1, P.red, 0); A.path([[x, v], [x + w * .22, v]], A.a(P.red, .35), .35); } if (use.desk) { A.g.save(); A.g.beginPath(); [[11.6, 22], [26, 22], [28.6, 32], [14, 32]].forEach((p, i) => A.g[i ? 'lineTo' : 'moveTo'](w * .34 + p[0], -p[1])); A.g.clip(); screen(A, w * .34 + 11, 22, 18, 10, 'plan', t); A.g.restore(); } },
  };

  // Posta: pigeonholes, a sorting table, sacks, and the tube the letters fall from.
  R.post = {
    spots: w => ({ read: [w * .16, 'read', 1], desk: [w * .46, 'write', 1], run: [w * .62, 'operate', 1], comm: [w * .86, 'talk', -1] }),
    art(A) {
      const { w, h, P } = A; hull(A, { c: P.night ? A.mix(P.copper, P.dark, .55) : A.mix(P.copper, P.white, .6), dado: 20 });
      const x0 = 14, nx = 8, ny = 6, sw = w * .44 / nx, sh = (h - 44) / ny; A.box(x0 - 2, 30, w * .44 + 4, h - 40, P.walnut); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { A.box(x0 + i * sw + .6, 31.5 + j * sh, sw - 1.2, sh - 1.4, P.dark, { flat: 1, lw: .25 }); const n = A.rnd() < .7 ? 1 + Math.floor(A.rnd(0, 4)) : 0; for (let k = 0; k < n; k++) A.box(x0 + i * sw + 1.2 + k * 1.1, 31.9 + j * sh, .9, sh * A.rnd(.5, .8), A.pick([P.paper, P.white, P.paper, P.ochre]), { flat: 1, line: 0 }); }
      A.drawers(12, 5, w * .3, 20, 3, P.oak, { cols: 3, label: 1 });
      A.table(w * .5, 1.6, 50, 22, P.oak, { d: 11 }); for (let i = 0; i < 5; i++) A.box(w * .5 + 5 + i * 8.6, 23.8 + (i % 2) * .8, 6.8, 1, i % 2 ? P.white : P.paper, { flat: 1, lw: .25 }); A.box(w * .5 + 34, 24, 9, 9, P.iron, { r: 1 }); A.disc(w * .5 + 38.5, 34, 1.8, P.wood);
      A.pipe([[w * .74, h], [w * .74, 58], [w * .8, 52], [w * .8, 44]], 3, P.brass, { bands: 14 }); A.poly([[w * .8 - 7, 38], [w * .8 + 7, 38], [w * .8 + 4, 45], [w * .8 - 4, 45]], P.brass);
      for (const [x, c, s] of [[w * .86, P.cork, 1], [w * .93, P.paper, .85]]) { A.foot(x - 9 * s, 18 * s); A.poly([[x - 9 * s, 1.6], [x + 9 * s, 1.6], [x + 7.4 * s, 21 * s], [x + 2.6 * s, 23 * s], [x - 2.6 * s, 23 * s], [x - 7.4 * s, 21 * s]], c); A.path([[x - 3, 22 * s], [x + 3, 22 * s]], P.red, 1.2); }
      A.clock(w * .62, h - 20, 6); A.pendant(w * .58, 12, { shade: P.green, k: .4 }); A.pendant(w * .24, 10, { shade: P.green, k: .26 }); A.ambient(P.warm, .07); A.wear(2); wheel;
    },
    live(A, t, use) { const { w, P } = A; if (use.any) for (let i = 0; i < 3; i++) { const k = (t * .4 + i / 3) % 1, b = 38 - k * k * 14; A.g.save(); A.g.translate(w * .8 + Math.sin(k * 7 + i) * 3, -b); A.g.rotate(Math.sin(k * 6 + i * 2) * .5); A.g.globalAlpha *= 1 - k * k * k; A.box(-3, -1.8, 6, 3.6, i % 2 ? P.white : P.paper, { flat: 1, lw: .3 }); A.g.restore(); } lamp; },
  };
})(typeof self !== 'undefined' ? self : this);
