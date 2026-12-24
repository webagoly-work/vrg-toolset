// rooms.js: the list of room kinds. A kind is { spots(w, h) → { read, desk, run, comm: [x, pose, dir], seats?, posts? }, art(A), live(A, t, use) }.
//   art   the still picture (drawn twice: lit and dark)     live   what moves, and only while somebody uses it: use.read, use.desk, use.run, use.comm
//   parts(A, t, use)   a machine's moving part, drawn always (faint in the dark); t stands still while nobody works there, so it stops where it is
//   seats = where helpers wait and where the lounge's guests sit; posts = a working place for each helper, in rooms made for many
//   dir 1 = the figure looks right. Poses are in people.js. The kinds themselves are in rooms-<division>.js.
(function (root) {
  'use strict';
  const VF = root.VF = root.VF || {}, R = VF.rooms = VF.rooms || {};
  // the parts of `live` that many rooms share
  R.parts = {
    // a screen that runs: covers the still picture of the same place
    screen(A, x, b, w, h, kind, t, k = 1) { const { g, P } = A; g.fillStyle = P.screen; g.fillRect(x, -b - h, w, h); VF.kit.picture(A, x, b, w, h, kind, A.seed * 7 + x, t, k); },
    // small lamps that go on and off, each at its own slow beat
    leds(A, x, b, w, h, nx, ny, t, c) { const { g, P } = A; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const on = Math.sin(t * (1.1 + ((i * 7 + j * 13) % 5) * .5) + i * 2.3 + j * 1.7) > .15; g.fillStyle = on ? c || P.scrInk : A.a(P.shade, .5); g.fillRect(x + w * (i + .5) / nx - .5, -b - h * (j + .5) / ny - .5, 1.1, 1.1); } },
    steam(A, x, b, t, n = 4, r = 5, c) { const { g, P } = A; for (let i = 0; i < n; i++) { const k = (t * .22 + i / n) % 1; g.fillStyle = A.a(c || P.white, .10 * (1 - k)); g.beginPath(); g.arc(x + Math.sin(k * 5 + i * 2) * 3, -b - k * 26, r * (.4 + k), 0, 7); g.fill(); } },
    wheel(A, x, b, r, t, n = 6, c) { const { g, P } = A; g.strokeStyle = c || P.steel; g.lineWidth = Math.max(.6, r * .12); g.beginPath(); g.arc(x, -b, r, 0, 7); g.stroke(); g.beginPath(); for (let i = 0; i < n; i++) { const an = t + i * 6.2832 / n; g.moveTo(x, -b); g.lineTo(x + Math.cos(an) * r, -b + Math.sin(an) * r); } g.stroke(); },
    lamp(A, x, b, r, c, k = 1) { const { g } = A; g.fillStyle = A.a(c, k); g.beginPath(); g.arc(x, -b, r, 0, 7); g.fill(); const q = g.createRadialGradient(x, -b, 0, x, -b, r * 5); q.addColorStop(0, A.a(c, .4 * k)); q.addColorStop(1, A.a(c, 0)); g.fillStyle = q; g.fillRect(x - r * 5, -b - r * 5, r * 10, r * 10); },
  };
  // for a kind that has no drawing yet
  R.plain = {
    spots: w => ({ read: [w * .16, 'read', -1], desk: [w * .42, 'type', 1], run: [w * .68, 'operate', 1], comm: [w * .88, 'talk', -1] }),
    art(A) { const { w, h, P } = A; A.shell(P.concrete); A.formwork(); A.table(w * .46, 2, 44, 19, P.wood); A.screen(w * .46 + 10, 27, 22, 14, 'code', { stand: 3 }); A.chair(w * .42 - 1, 2, 1); A.rack(w * .72, 2, 24, 62); A.shelf(8, 2, 26, 70, 5, P.steel, (x, b, ww, hh) => A.binders(x, b, ww, hh)); A.pendant(w * .5, 22); A.wear(); },
    live(A, t, use) { const { w } = A; if (use.desk) R.parts.screen(A, w * .46 + 10, 27, 22, 14, 'code', t); if (use.run) R.parts.leds(A, w * .72 + 2, 8, 20, 50, 5, 9, t); },
  };
})(typeof self !== 'undefined' ? self : this);
