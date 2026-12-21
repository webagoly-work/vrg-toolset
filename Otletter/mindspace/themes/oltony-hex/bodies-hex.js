// MindSpace · Öltöny Hex file bodies: one instrument per file category, drawn from the ground up in the hex language.
// Not the Original's lit volumes: these are line instruments on the suit. Rules (README.md §4):
//   - built from hexes (flat top), 60° chamfers and traces that turn at 120°; curves only from rings and arcs
//   - structure in ink (C.fg), secondary lines in C.trace, exactly ONE animated live element in C.live
//   - the category is told by the shape; its own colour (quietened) appears only as the small badge hex at the bottom
//   - hairlines stay hairlines at any size; motion = draw-on, flow, pulse, scan, slow turns; t = 0 is a clean still
// API: draw(category, g, r, t, C, { tint, e, seed }) · BODIES (category → fn) · NAMES · bodyId(category) → 'hx-<cat>'
//      install(OtletterApp) registers every body as family 'filetype-hex' (draw(D, r, a, b, t, e, G) on D.g).
(function (root, factory) {
  const K = typeof module === 'object' && module.exports ? require('./hexkit.js') : root.MindSpaceHexKit;
  const api = factory(K);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MindSpaceHexBodies = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (K) {
  'use strict';
  const TAU = Math.PI * 2, S3 = Math.sqrt(3) / 2;

  // ------------------------------------------------------------ drawing in a 100-unit box (-50..50), hairlines in px
  function mk(g, r, C, o) {
    const s = r / 50, px = v => v / s;
    const P = {
      g, C, s, t: 0, e: o.e == null ? .6 : o.e, tint: o.tint || C.sheen,
      lw(v, c) { g.lineWidth = px(v); g.strokeStyle = c || C.fg; },
      line(...pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke(); },
      poly(pts, fill) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } g.stroke(); },
      hex(x, y, R, rot = 0) { const p = []; for (let i = 0; i < 6; i++) { const a = rot + i * TAU / 6; p.push([x + Math.cos(a) * R, y + Math.sin(a) * R]); } return p; },
      hexS(x, y, R, rot, fill) { P.poly(P.hex(x, y, R, rot || 0), fill); },
      hexF(x, y, R, c, rot) { g.beginPath(); const p = P.hex(x, y, R, rot || 0); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < 6; i++) g.lineTo(p[i][0], p[i][1]); g.closePath(); g.fillStyle = c; g.fill(); },
      cham(x, y, w, h, c = 6) { return [[x + c, y], [x + w - c, y], [x + w, y + c * .58], [x + w, y + h - c * .58], [x + w - c, y + h], [x + c, y + h], [x, y + h - c * .58], [x, y + c * .58]]; },
      dot(x, y, R, c) { g.beginPath(); g.arc(x, y, px(R), 0, TAU); g.fillStyle = c || C.live; g.fill(); },
      ring(x, y, R, a0 = 0, a1 = TAU) { g.beginPath(); g.arc(x, y, R, a0, a1); g.stroke(); },
      flow(on, speed = 1) { if (on) { g.setLineDash([px(6), px(18)]); g.lineDashOffset = -P.t * 20 * speed / s; } else g.setLineDash([]); },
      reveal(len, k) { g.setLineDash([len * k, len]); },
      pulse: (per = 1.6) => .3 + .7 * (.5 + .5 * Math.cos(P.t * TAU / per)),
      loop: (per, ph = 0) => (((P.t + ph) / per) % 1 + 1) % 1,
      text(s, x, y, size, c, w = 500) { g.font = `${w} ${size}px "Barlow Condensed","Arial Narrow",sans-serif`; g.fillStyle = c || C.fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); },
      badge() { P.lw(1, P.tint); P.hexF(0, 44, 5, K.rgba(P.tint, .35)); P.hexS(0, 44, 5); },
    };
    return P;
  }

  // ------------------------------------------------------------ the instruments
  const B = {};
  // szöveg: three chamfered sheets, the lines write themselves, a live caret
  B.text = P => {
    const { C } = P;
    P.lw(1, C.trace); P.poly(P.cham(-24, -34, 44, 60)); P.poly(P.cham(-29, -29, 44, 60));
    P.lw(1.2); P.poly(P.cham(-34, -24, 44, 60), C.bg);
    const k = P.loop(6), rows = [24, 30, 18, 28, 22, 12];
    P.lw(1, C.fg);
    rows.forEach((w, i) => { const kk = Math.max(0, Math.min(1, k * 7 - i)); if (kk > 0) P.line([-28, -14 + i * 7], [-28 + w * kk, -14 + i * 7]); });
    const ci = Math.min(5, Math.floor(k * 7)), cx = -28 + rows[ci] * Math.max(0, Math.min(1, k * 7 - ci));
    P.g.globalAlpha *= P.pulse(.8); P.lw(1.5, C.live); P.line([cx + 2, -17 + ci * 7], [cx + 2, -11 + ci * 7]);
  };
  // dokumentum: a page with a 60° folded corner, two columns, a live bookmark
  B.document = P => {
    const { C } = P;
    P.lw(1.2); P.poly([[-26, -36], [14, -36], [28, -22], [28, 36], [-26, 36]], C.bg);
    P.lw(1, C.trace); P.line([14, -36], [14, -22], [28, -22]);
    P.lw(1, C.fg); for (let i = 0; i < 6; i++) { P.line([-19, -22 + i * 8], [-3, -22 + i * 8]); P.line([3, -14 + i * 8], [21, -14 + i * 8]); }
    const y = 30 + 6 * Math.sin(P.t * 1.3);
    P.lw(1.4, C.live); P.poly([[-20, 34], [-20, y + 8], [-16, y + 4], [-12, y + 8], [-12, 34]], K.rgba(C.live, .15));
  };
  // táblázat: a flower of seven hex cells, a fill runs through them like a formula
  B.spreadsheet = P => {
    const { C } = P, R = 13, cells = [[0, 0]];
    for (let i = 0; i < 6; i++) { const a = TAU / 12 + i * TAU / 6; cells.push([Math.cos(a) * R * 2 * S3, Math.sin(a) * R * 2 * S3]); }
    const k = Math.floor(P.loop(4.2) * 7);
    cells.forEach(([x, y], i) => { P.lw(1.1, i === k ? C.live : C.fg); P.hexS(x, y, R - 1.5, 0, i === k ? K.rgba(C.live, .18) : i < k ? K.rgba(C.fg, .06) : null); });
    P.lw(1, C.trace); P.line([-6, 0], [6, 0]); P.line([0, -6], [0, 6]);
  };
  // bemutató: a wide chamfered screen on a 120° stand; slides sweep through it, progress hexes below
  B.presentation = P => {
    const { C } = P;
    P.lw(1.2); P.poly(P.cham(-38, -30, 76, 44, 8), C.bg);
    P.lw(1, C.trace); P.line([0, 14], [0, 24]); P.line([-14, 32], [0, 24], [14, 32]);
    const k = P.loop(3.6), slide = Math.floor(P.t / 3.6) % 4, off = K.ease(Math.min(1, k * 4)) * 60 - 60;
    P.g.save(); P.g.beginPath(); P.g.rect(-34, -26, 68, 36); P.g.clip();
    P.lw(1, C.fg); [[-24, -16, 30], [-24, -6, 44], [-24, 2, 22]].forEach(([x, y, w]) => P.line([x - off, y], [x + w - off, y]));
    P.lw(1.4, C.live); P.hexS(22 - off, -6, 7);
    P.g.restore();
    for (let i = 0; i < 4; i++) { P.lw(1, i === slide ? C.live : C.trace); P.hexS(-15 + i * 10, 40, 3, 0, i === slide ? C.live : null); }
  };
  // kép: a six-blade hex aperture breathing open and closed
  B.image = P => {
    const { C } = P, open = .35 + .45 * (.5 + .5 * Math.sin(P.t * .9)), R = 34;
    P.lw(1.2); P.hexS(0, 0, R + 4, 0, C.bg);
    const o = P.hex(0, 0, R * open, P.t * .15 + .3);
    for (let i = 0; i < 6; i++) { const a = P.hex(0, 0, R, 0)[i], b = o[i], c = o[(i + 1) % 6]; P.lw(1, C.trace); P.poly([a, b, c]); }
    P.lw(1.4, C.live); P.poly(o, K.rgba(C.live, .1)); P.dot(0, 0, 2.5);
  };
  // nyers fotó: a histogram in a hex well; the live clip marker rides the right edge
  B.raw = P => {
    const { C } = P;
    P.lw(1.2); P.hexS(0, 0, 38, 0, C.bg);
    P.g.save(); P.g.beginPath(); const h = P.hex(0, 0, 36); P.g.moveTo(...h[0]); h.forEach(p => P.g.lineTo(...p)); P.g.clip();
    P.lw(1, C.fg);
    for (let i = 0; i < 15; i++) { const x = -28 + i * 4, v = 6 + 26 * Math.exp(-Math.pow((i - 7 + 3 * Math.sin(P.t * .5)) / 3.4, 2)) + 4 * Math.sin(i * 1.7 + P.t * 1.3); P.line([x, 22], [x, 22 - v]); }
    P.g.restore();
    P.lw(1, C.trace); P.line([-30, 22], [30, 22]);
    P.lw(1.4, C.live); P.line([30, 22], [30, -4]); P.dot(30, -4, 2.2);
  };
  // vektorgrafika: a curve whose handles lie on hex directions; one handle is live and swings
  B.vector = P => {
    const { C } = P, sw = Math.sin(P.t * .8) * .5;
    const a = [-32, 18], b = [32, -12], h1 = [-32 + 24 * Math.cos(-Math.PI / 3 + sw), 18 + 24 * Math.sin(-Math.PI / 3 + sw)], h2 = [8, -12];
    P.lw(1, C.trace); P.line(a, h1); P.line(h2, b);
    P.lw(1.5); P.g.beginPath(); P.g.moveTo(...a); P.g.bezierCurveTo(...h1, ...h2, ...b); P.g.stroke();
    P.lw(1.2); P.hexS(a[0], a[1], 4, 0, C.bg); P.hexS(b[0], b[1], 4, 0, C.bg); P.hexS(h2[0], h2[1], 2.5);
    P.lw(1.4, C.live); P.hexS(h1[0], h1[1], 3, 0, C.live);
  };
  // tervezőfájl: three hex layers in an isometric stack that part and close; the top one is live
  B.design = P => {
    const { C } = P, gap = 8 + 6 * (.5 + .5 * Math.sin(P.t * .7));
    const lay = (y, c, f) => { P.g.save(); P.g.translate(0, y); P.g.scale(1, .5); P.lw(1.2, c); P.hexS(0, 0, 34, 0, f); P.g.restore(); };
    lay(gap * 1.2, C.trace, C.bg); lay(0, C.fg, C.bg); lay(-gap * 1.2, C.live, K.rgba(C.live, .08));
    P.lw(1, C.trace); P.line([-34, -gap * 1.2], [-34, gap * 1.2]); P.line([34, -gap * 1.2], [34, gap * 1.2]);
  };
  // hang: a waveform on a trace between hex caps; the live playhead walks it
  B.audio = P => {
    const { C } = P, k = P.loop(4);
    P.lw(1, C.trace); P.line([-36, 0], [36, 0]);
    P.lw(1.2); P.hexS(-40, 0, 4, 0, C.bg); P.hexS(40, 0, 4, 0, C.bg);
    for (let i = 0; i < 17; i++) {
      const x = -32 + i * 4, v = (6 + 18 * Math.abs(Math.sin(i * .9 + P.t * 2.2) * Math.cos(i * .37 - P.t))) * (1 - Math.abs(i - 8) / 12);
      P.lw(1.2, (i / 16) < k ? C.fg : C.trace); P.line([x, -v], [x, v]);
    }
    const px = -32 + 64 * k; P.lw(1.4, C.live); P.line([px, -28], [px, 28]); P.hexS(px, -31, 3, 0, C.live);
  };
  // kotta: five staff lines through a hex; notes are small hexes; the live one steps along
  B.score = P => {
    const { C } = P;
    P.lw(1.2); P.hexS(0, 0, 40, 0, C.bg);
    P.lw(1, C.trace); for (let i = 0; i < 5; i++) P.line([-30, -12 + i * 6], [30, -12 + i * 6]);
    const notes = [[-20, 6], [-8, -3], [4, 3], [16, -9]], step = Math.floor(P.t * 1.4) % 4;
    notes.forEach(([x, y], i) => { const c = i === step ? C.live : C.fg; P.lw(1.2, c); P.g.save(); P.g.translate(x, y); P.g.scale(1, .75); P.hexF(0, 0, 3.6, c); P.g.restore(); P.line([x + 3, y], [x + 3, y - 16]); });
    P.lw(1, C.fg); P.line([-17, -10], [-5, -19]);
  };
  // videó: a hex frame with perforated edges, a live play triangle, a timeline trace filling below
  B.video = P => {
    const { C } = P, k = P.loop(6);
    P.lw(1.2); P.poly(P.cham(-38, -26, 76, 46, 9), C.bg);
    P.lw(1, C.trace); for (let i = 0; i < 9; i++) { P.poly(P.cham(-33 + i * 8, -23, 4, 3, 1)); P.poly(P.cham(-33 + i * 8, 15, 4, 3, 1)); }
    P.lw(1.4, C.live); P.poly([[-7, -10], [-7, 8], [9, -1]], K.rgba(C.live, .12 + .1 * P.pulse()));
    P.lw(1, C.trace); P.line([-38, 32], [38, 32]); P.lw(1.4, C.fg); P.line([-38, 32], [-38 + 76 * k, 32]); P.hexS(-38 + 76 * k, 32, 2.5, 0, C.fg);
  };
  // forráskód: chevrons and a slash in a hex; tokens type themselves; a live caret blinks
  B.code = P => {
    const { C } = P;
    P.lw(1.2); P.hexS(0, 0, 40, 0, C.bg);
    P.lw(1.6); P.line([-14, -14], [-26, 0], [-14, 14]); P.line([14, -14], [26, 0], [14, 14]);
    P.lw(1.2, C.trace); P.line([6, -18], [-6, 18]);
    const k = P.loop(3); P.lw(1, C.fg); P.line([-8, 26], [-8 + 22 * K.ease(k), 26]);
    if (P.pulse(1) > .6) { P.lw(1.5, C.live); P.line([16, 22], [16, 30]); }
  };
  // szkript: a prompt chevron; packets leave it on a 120° trace
  B.script = P => {
    const { C } = P;
    P.lw(1.2); P.poly(P.cham(-36, -22, 40, 44, 8), C.bg);
    P.lw(1.6); P.line([-26, -8], [-16, 0], [-26, 8]); P.lw(1.2, C.trace); P.line([-12, 10], [-2, 10]);
    const tr = [[4, 0], [16, 0], [26, -17], [40, -17]];
    P.lw(1, C.trace); P.g.beginPath(); K.tracePath(P.g, tr, 3); P.g.stroke();
    P.lw(1.4, C.live); P.flow(true, 1.4); P.g.beginPath(); K.tracePath(P.g, tr, 3); P.g.stroke(); P.flow(false);
    P.dot(40, -17, 2.4);
  };
  // jelölőnyelv: a tree — a root hex and children on 120° branches; a live pulse runs down
  B.markup = P => {
    const { C } = P, root = [0, -26], mid = [[-20, 0], [20, 0]], leaf = [[-32, 24], [-10, 24], [10, 24], [32, 24]];
    P.lw(1, C.trace); mid.forEach(m => P.line(root, m)); P.line(mid[0], leaf[0]); P.line(mid[0], leaf[1]); P.line(mid[1], leaf[2]); P.line(mid[1], leaf[3]);
    P.lw(1.3); P.hexS(...root, 7, 0, C.bg); mid.forEach(m => P.hexS(...m, 5.5, 0, C.bg)); leaf.forEach(l => P.hexS(...l, 4, 0, C.bg));
    const k = P.loop(2.4), path = k < .5 ? [root, mid[1]] : [mid[1], leaf[2 + (Math.floor(P.t / 2.4) % 2)]], kk = (k % .5) * 2;
    P.dot(path[0][0] + (path[1][0] - path[0][0]) * kk, path[0][1] + (path[1][1] - path[0][1]) * kk, 2.4);
  };
  // adat: braces made of half hexes around key → value rows; the live value updates
  B.data = P => {
    const { C } = P, brace = sx => [[sx * 16, -32], [sx * 24, -27], [sx * 24, -7], [sx * 32, 0], [sx * 24, 7], [sx * 24, 27], [sx * 16, 32]];
    P.lw(1.5); P.line(...brace(-1)); P.line(...brace(1));
    for (let i = 0; i < 3; i++) { const y = -12 + i * 12; P.lw(1, C.fg); P.hexF(-12, y, 2.5, C.fg); P.lw(1, C.trace); P.line([-7, y], [2, y]); P.lw(1.2, i === 1 ? C.live : C.fg); P.line([6, y], [6 + (i === 1 ? 6 + 8 * (.5 + .5 * Math.sin(P.t * 2)) : 12), y]); }
  };
  // adatbázis: three flat hex platters on posts; a live scan ring travels down through them
  B.database = P => {
    const { C } = P, pl = y => { P.g.save(); P.g.translate(0, y); P.g.scale(1, .42); P.hexS(0, 0, 30, 0, C.bg); P.g.restore(); };
    P.lw(1, C.trace); P.line([-30, -22], [-30, 22]); P.line([30, -22], [30, 22]);
    P.lw(1.2); pl(22); pl(0); pl(-22);
    const y = -22 + 44 * P.loop(3);
    P.lw(1.4, C.live); P.g.save(); P.g.translate(0, y); P.g.scale(1, .42); P.hexS(0, 0, 33); P.g.restore();
  };
  // archívum: a hex case with a zipper down the middle; the live slider rides it
  B.archive = P => {
    const { C } = P, k = .5 + .5 * Math.sin(P.t * .8), ys = -30 + 60 * k;
    P.lw(1.2); P.hexS(0, 0, 38, Math.PI / 6, C.bg);
    P.lw(1, C.trace); for (let y = -30; y <= 30; y += 5) { const open = y < ys ? 0 : Math.min(4, (y - ys) * .25); P.line([-3 - open, y], [3 + open, y + 2.5]); }
    P.lw(1.4, C.live); P.poly(P.cham(-5, ys - 4, 10, 8, 2), K.rgba(C.live, .2));
  };
  // futtatható: a run triangle inside a ring of six ticks turning — an engine that is on
  B.executable = P => {
    const { C } = P;
    P.lw(1.2); P.hexS(0, 0, 40, 0, C.bg);
    P.lw(1.6, C.trace); for (let i = 0; i < 6; i++) { const a = P.t * .6 + i * TAU / 6; P.line([Math.cos(a) * 24, Math.sin(a) * 24], [Math.cos(a) * 32, Math.sin(a) * 32]); }
    P.lw(1, C.trace); P.ring(0, 0, 24);
    P.lw(1.5, C.live); P.poly([[-8, -12], [-8, 12], [13, 0]], K.rgba(C.live, .1 + .15 * P.pulse()));
  };
  // lemezkép: concentric hex platters turning; a live read arm sweeps in and out
  B.disk = P => {
    const { C } = P;
    for (let i = 0; i < 4; i++) { P.lw(i === 0 ? 1.2 : 1, i === 0 ? C.fg : C.trace); P.hexS(0, 0, 38 - i * 8, P.t * (.2 + i * .05), i === 0 ? C.bg : null); }
    P.lw(1.2); P.hexS(0, 0, 5, 0);
    const a = -.9 + .35 * Math.sin(P.t * .7);
    P.lw(1.4, C.live); P.line([36, 30], [36 + Math.cos(Math.PI + a) * 40, 30 + Math.sin(Math.PI + a) * 40]); P.hexS(36, 30, 3.5, 0, C.bg);
  };
  // betűkészlet: a glyph standing on its guides (cap, x-height, baseline); the live guide pulses
  B.font = P => {
    const { C } = P;
    P.lw(1, C.trace); P.line([-38, -26], [38, -26]); P.line([-38, 22], [38, 22]);
    P.g.save(); P.g.globalAlpha *= P.pulse(2.4); P.lw(1, C.live); P.line([-38, -6], [38, -6]); P.g.restore();
    P.text('Aa', 0, -2, 46, C.fg, 300);
    P.lw(1.2); P.hexS(-38, 22, 2.5, 0, C.bg); P.hexS(38, 22, 2.5, 0, C.bg);
  };
  // 3D modell: a hexagonal prism in wireframe, turning; one live vertex
  B.model3d = P => {
    const { C } = P, a = P.t * .5, top = [], bot = [];
    for (let i = 0; i < 6; i++) { const q = a + i * TAU / 6, x = Math.cos(q) * 28, z = Math.sin(q) * 28; top.push([x, -18 + z * .35]); bot.push([x, 18 + z * .35]); }
    P.lw(1, C.trace); for (let i = 0; i < 6; i++) P.line(top[i], bot[i]);
    P.lw(1.2); P.poly(top); P.poly(bot);
    const v = top.reduce((m, p) => p[1] > m[1] ? p : m, top[0]); P.dot(v[0], v[1], 2.6);
  };
  // műszaki rajz: a hex part with dimension lines and a crosshair; the live dimension measures
  B.cad = P => {
    const { C } = P, R = 22 + 4 * Math.sin(P.t * .6);
    P.lw(1, C.hair); for (let i = -40; i <= 40; i += 10) { P.line([i, -40], [i, 40]); P.line([-40, i], [40, i]); }
    P.lw(1.3); P.hexS(0, 0, R, 0, C.bg); P.lw(1, C.trace); P.line([-6, 0], [6, 0]); P.line([0, -6], [0, 6]); P.ring(0, 0, 4);
    P.lw(1, C.live); P.line([-R, R * S3 + 8], [R, R * S3 + 8]); P.line([-R, R * S3 + 4], [-R, R * S3 + 12]); P.line([R, R * S3 + 4], [R, R * S3 + 12]);
    P.text((R * 2).toFixed(1), 0, R * S3 + 17, 8, C.live, 400);
  };
  // térkép: a patch of hex country; a route walks the cells to a live pin
  B.gis = P => {
    const { C } = P, R = 9, cells = [];
    for (let c = -2; c <= 2; c++) for (let k = -2; k <= 2; k++) { const x = c * R * 1.5, y = k * R * 2 * S3 + (c & 1 ? R * S3 : 0); if (Math.hypot(x, y) < 34) cells.push([x, y]); }
    P.lw(1, C.trace); cells.forEach(([x, y]) => P.hexS(x, y, R - 1));
    const route = [[-27, 15.6], [-13.5, 7.8], [-13.5, -7.8], [0, -15.6], [13.5, -7.8], [27, -15.6]];
    P.lw(1.4, C.fg); P.reveal(K.polyLen(route), K.ease(P.loop(4) * 1.4)); P.line(...route); P.g.setLineDash([]);
    P.lw(1.4, C.live); P.poly([[27, -15.6], [23, -24], [31, -24]], K.rgba(C.live, .3)); P.dot(27, -15.6, 2 + P.pulse());
  };
  // üzenet: a chamfered envelope with a 120° flap; a live packet flies in along a trace
  B.message = P => {
    const { C } = P;
    P.lw(1.2); P.poly(P.cham(-34, -20, 68, 44, 6), C.bg);
    P.lw(1, C.fg); P.line([-34, -16], [0, 4], [34, -16]); P.lw(1, C.trace); P.line([-34, 24], [-10, 6]); P.line([34, 24], [10, 6]);
    const k = P.loop(2.8), x = -50 + 50 * K.ease(k), y = -34 + 30 * K.ease(k);
    P.g.globalAlpha *= 1 - k * .7; P.lw(1.4, C.live); P.hexS(x, y, 3, 0, C.live);
  };
  // naptár: a dial of seven day segments; the live day glows, a hand turns once a minute
  B.calendar = P => {
    const { C } = P, day = Math.floor(P.t / 2) % 7;
    P.lw(1.2); P.hexS(0, 0, 40, 0, C.bg);
    for (let i = 0; i < 7; i++) { const a0 = -Math.PI / 2 + i * TAU / 7 + .06, a1 = a0 + TAU / 7 - .12; P.lw(i === day ? 3 : 2, i === day ? C.live : C.trace); P.ring(0, 0, 28, a0, a1); }
    const h = -Math.PI / 2 + P.t * TAU / 60; P.lw(1.4); P.line([0, 0], [Math.cos(h) * 20, Math.sin(h) * 20]); P.hexS(0, 0, 3, 0, C.bg);
  };
  // tudományos adat: a benzene ring — the hex as a molecule; an electron orbits as the live dot
  B.science = P => {
    const { C } = P, h = P.hex(0, 0, 22, Math.PI / 6);
    P.lw(1.3); P.poly(h);
    P.lw(1, C.fg); for (let i = 0; i < 6; i += 2) { const a = h[i], b = h[i + 1], k = .76; P.line([a[0] * k, a[1] * k], [b[0] * k, b[1] * k]); }
    P.lw(1, C.trace); h.forEach(([x, y]) => P.line([x, y], [x * 1.55, y * 1.55]));
    P.lw(1.1); h.forEach(([x, y]) => P.hexS(x * 1.55, y * 1.55, 3.5, 0, C.bg));
    const a = P.t * 1.2; P.lw(1, C.trace); P.ring(0, 0, 12, a, a + 2.2); P.dot(Math.cos(a + 2.2) * 12, Math.sin(a + 2.2) * 12, 2.4);
  };
  // kulcs, tanúsítvány: a hex shield with a keyhole; a dashed lock ring turns around it, live
  B.security = P => {
    const { C } = P;
    P.lw(1.3); P.poly([[0, -34], [28, -20], [28, 6], [0, 34], [-28, 6], [-28, -20]], C.bg);
    P.lw(1.4); P.ring(0, -4, 6); P.line([-3, 1], [-5, 16], [5, 16], [3, 1]);
    P.lw(1.4, C.live); P.flow(true, .5); P.ring(0, 0, 40, P.t * .4, P.t * .4 + TAU); P.flow(false);
  };
  // hivatkozás: two hex links in a chain; data flows across the joint
  B.link = P => {
    const { C } = P, sw = 3 * Math.sin(P.t * .9);
    P.lw(1.5); P.hexS(-14 - sw, 0, 18, 0); P.lw(1.5, C.fg); P.hexS(14 + sw, 0, 18, 0);
    P.lw(1.4, C.live); P.flow(true, 1.2); P.line([-30, 0], [30, 0]); P.flow(false); P.dot(30 + sw, 0, 2.2);
  };
  // diagram: hex nodes joined by 120° traces; a live packet hops from node to node
  B.diagram = P => {
    const { C } = P, N = [[-28, -16], [0, -28], [28, -16], [-14, 18], [20, 22]], E = [[0, 1], [1, 2], [0, 3], [3, 4], [2, 4]];
    P.lw(1, C.trace); E.forEach(([a, b]) => { P.g.beginPath(); K.tracePath(P.g, K.route(N[a], N[b]), 3); P.g.stroke(); });
    P.lw(1.2); N.forEach(([x, y]) => P.hexS(x, y, 6, 0, C.bg));
    const hop = Math.floor(P.t / 1.2) % E.length, k = P.loop(1.2), [a, b] = E[hop], pt = K.pointAt(K.route(N[a], N[b]), K.ease(k));
    P.dot(pt[0], pt[1], 2.6);
  };
  // ideiglenes: a dashed hex outline that comes and goes — nothing live
  B.temp = P => {
    const { C } = P;
    P.g.globalAlpha *= .45 + .35 * Math.sin(P.t * 1.1);
    P.lw(1, C.fg2); P.g.setLineDash([P.s ? 3 / P.s : 3, P.s ? 5 / P.s : 5]); P.g.lineDashOffset = P.t * 4; P.hexS(0, 0, 30); P.g.setLineDash([]);
    P.lw(1, C.fg3); P.hexS(0, 0, 18, P.t * .1);
  };
  // ismeretlen: a question drawn in strokes inside a hex; the dot is the live part
  B.unknown = P => {
    const { C } = P;
    P.lw(1.2, C.fg2); P.hexS(0, 0, 36, 0, C.bg);
    P.lw(1.6, C.fg2); P.g.beginPath(); P.g.arc(0, -10, 10, Math.PI * 1.05, Math.PI * 2.25); P.g.stroke(); P.line([4, -1], [0, 4], [0, 10]);
    P.dot(0, 19, 2.4 * (.8 + .4 * P.pulse()), C.live);
  };
  // mappa: a chamfered folder with a tab; small hexes inside count its contents, the live one is new
  B.folder = P => {
    const { C } = P;
    P.lw(1.2); P.poly([[-36, -24], [-12, -24], [-6, -16], [36, -16], [36, 26], [-36, 26]], C.bg);
    P.lw(1, C.trace); P.line([-36, -12], [36, -12]);
    const n = 6, k = Math.floor(P.t / 1.5) % n;
    for (let i = 0; i < n; i++) { const x = -22 + (i % 3) * 22, y = (i < 3 ? 0 : 14); P.lw(1.1, i === k ? C.live : C.fg); P.hexS(x, y, 5, 0, i === k ? K.rgba(C.live, .25) : null); }
  };

  const NAMES = {
    text: 'Sorok', document: 'Kódex', spreadsheet: 'Méhsejt', presentation: 'Vetítő', image: 'Írisz', raw: 'Hisztogram', vector: 'Fogantyú',
    design: 'Rétegek', audio: 'Hullám', score: 'Kotta', video: 'Képkocka', code: 'Kacsacsőr', script: 'Prompt', markup: 'Fa', data: 'Kapcsos',
    database: 'Tálcák', archive: 'Cipzár', executable: 'Motor', disk: 'Tányér', font: 'Betűvonal', model3d: 'Hasáb', cad: 'Méret',
    gis: 'Útvonal', message: 'Boríték', calendar: 'Napkör', science: 'Benzol', security: 'Pajzs', link: 'Lánc', diagram: 'Gráf',
    temp: 'Szellem', unknown: 'Kérdés', folder: 'Mappa',
  };

  function draw(cat, g, r, t, C, o = {}) {
    const fn = B[cat] || B.unknown;
    const P = mk(g, r, C, o); P.t = t;
    g.save(); g.scale(P.s, P.s); g.lineJoin = 'round'; g.lineCap = 'round'; g.globalCompositeOperation = 'source-over';
    try { fn(P); g.setLineDash([]); g.globalAlpha = o.alpha == null ? 1 : o.alpha; P.badge(); } finally { g.restore(); }
  }
  const bodyId = cat => 'hx-' + cat;
  function install(App, C) {
    if (!App || !App.bodies) return 0;
    const col = C || K.VARIANTS.suit;
    for (const cat of Object.keys(B)) {
      if (App.bodies.has && App.bodies.has(bodyId(cat))) continue;
      App.bodies.register(bodyId(cat), { label: NAMES[cat], family: 'filetype-hex',
        draw: (D, r, a, b, t, e) => draw(cat, D.g, r, t, col, { tint: a, e }) });
    }
    return Object.keys(B).length;
  }
  return { BODIES: B, NAMES, draw, bodyId, install };
});
