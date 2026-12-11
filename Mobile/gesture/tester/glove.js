// Kézjel teszter · Kesztyű (WP M76): a skin animation. With the option on, a snap puts a glove on the hand: ~550
// triangle facets fly out of a point of light in the palm, each folded flat on its hinge, and unfold like origami,
// palm first, joint by joint to the fingertips; the next snap folds them up again, fingertips first, and they pack
// back into the palm's centre. The mesh is rebuilt every frame from the 21 landmarks (palm fan subdivided once,
// a quad strip per finger segment widened across the bone, a cap at each tip, a cuff at the wrist), so it follows
// the hand. Colour follows which side faces the camera (warm = palm, cool = back), as the hand drawing does.
{
  'use strict';
  const A = window.__kezjelTester, { bus } = A, $ = (id) => document.getElementById(id), clamp = A.clamp;
  const cfg = A.cfg;
  const G = { on: false, from: 0, t: 0, dir: 0, last: 0, lostAt: 0 };   // dir: +1 growing, -1 shrinking
  const GROW = 1500, LEVELS = 5.4;                          // ms for the whole hand; palm 0 … fingertip caps 4.x

  // snap = toggle (a camera snap and its fused twin come ~0–250 ms apart: one toggle)
  bus.on((e) => {
    if (!cfg().glove || !e.key.startsWith('snap:') || e.key === 'snap:mic') return;
    if (e.t - G.last < 700) return;
    G.last = e.t;
    const p = progress(e.t);
    G.dir = G.on ? -1 : 1; G.on = !G.on; G.from = p; G.t = e.t;
    bus.emit(G.on ? 'glove:on' : 'glove:off');
  });
  function progress(t) {                                    // 0 = bare hand, LEVELS = fully gloved
    const k = (t - G.t) / GROW * LEVELS;
    return G.dir > 0 ? Math.min(LEVELS, G.from + k) : G.dir < 0 ? Math.max(0, G.from - k) : (G.on ? LEVELS : 0);
  }

  // the mesh, in stage pixels: [a, b, c, level]. Dense on purpose (~550 facets): the palm fan split twice, a 3 × 4
  // grid of cells per finger segment, a fan cap at each tip, the cuff split twice.
  const CHAINS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
  const WID = [0.21, 0.19, 0.2, 0.18, 0.15];                // half-width at the base, × palm width
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const lerp2 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  function split(t, n, out, lvOf) {                          // each triangle into four by its edge midpoints, n times
    if (!n) { out.push([t[0], t[1], t[2], lvOf(t)]); return; }
    const [a, b, c] = t, ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    for (const q of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) split(q, n - 1, out, lvOf);
  }
  function mesh(P) {
    const tris = [], pw = Math.hypot(P[5][0] - P[17][0], P[5][1] - P[17][1]) || 1;
    const c = [0, 1, 5, 9, 13, 17].reduce((s, i) => [s[0] + P[i][0] / 6, s[1] + P[i][1] / 6], [0, 0]);
    const out = (p, k) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k];
    const far = Math.max(...[0, 1, 5, 9, 13, 17].map((i) => Math.hypot(P[i][0] - c[0], P[i][1] - c[1]))) * 1.12 || 1;
    const byDist = (base, span) => (t) => { const m = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3]; return base + span * Math.hypot(m[0] - c[0], m[1] - c[1]) / far; };
    // palm: a fan round the centre, split twice; the level grows with the distance from the centre
    const ring = [0, 1, 5, 9, 13, 17].map((i) => out(P[i], 1.12));
    for (let i = 0; i < ring.length; i++) split([c, ring[i], ring[(i + 1) % ring.length]], 2, tris, byDist(0, 0.95));
    // wrist cuff: a band behind the wrist, across the forearm
    const fw = [P[0][0] - P[9][0], P[0][1] - P[9][1]], fl = Math.hypot(...fw) || 1, u = [fw[0] / fl, fw[1] / fl], n = [-u[1], u[0]];
    const w0 = P[0], cw = pw * 0.55, back = pw * 0.32;
    const c1 = [w0[0] + n[0] * cw, w0[1] + n[1] * cw], c2 = [w0[0] - n[0] * cw, w0[1] - n[1] * cw];
    const c3 = [c1[0] + u[0] * back, c1[1] + u[1] * back], c4 = [c2[0] + u[0] * back, c2[1] + u[1] * back];
    split([c1, c3, c4], 2, tris, byDist(0.7, 0.5)); split([c1, c4, c2], 2, tris, byDist(0.7, 0.5));
    // fingers: per segment a grid of 3 slices along the bone × 4 lanes across it, then a fan cap past the tip
    CHAINS.forEach((ch, fi) => {
      const pts = ch.map((i) => P[i]), lanes = [];
      for (let j = 0; j < pts.length; j++) {
        const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        const w = pw * WID[fi] * (1 - 0.13 * j), nx = -dy / l, ny = dx / l;
        lanes.push({ row: [-1, -0.5, 0, 0.5, 1].map((k) => [pts[j][0] + nx * w * k, pts[j][1] + ny * w * k]), d: [dx / l, dy / l], w });
      }
      const S = 3;
      for (let j = 0; j < pts.length - 1; j++) for (let s2 = 0; s2 < S; s2++) {
        const r0 = lanes[j].row.map((q, i) => lerp2(q, lanes[j + 1].row[i], s2 / S)), r1 = lanes[j].row.map((q, i) => lerp2(q, lanes[j + 1].row[i], (s2 + 1) / S));
        const lv = 1 + j + s2 / S;
        for (let i = 0; i < 4; i++) {
          if ((i + s2) % 2) { tris.push([r0[i], r0[i + 1], r1[i], lv], [r0[i + 1], r1[i + 1], r1[i], lv + 0.12]); }
          else { tris.push([r0[i], r1[i + 1], r1[i], lv + 0.06], [r0[i], r0[i + 1], r1[i + 1], lv]); }
        }
      }
      const e = lanes[pts.length - 1], tip = pts[pts.length - 1], arc = [];
      for (let k = 0; k <= 4; k++) { const a = Math.PI * (k / 4 - 0.5); const ca = Math.cos(a), sa = Math.sin(a); arc.push([tip[0] + (e.d[0] * ca - e.d[1] * sa) * e.w * 1.05, tip[1] + (e.d[1] * ca + e.d[0] * sa) * e.w * 1.05]); }
      for (let k = 0; k < 4; k++) tris.push([tip, arc[k], arc[k + 1], 4 + k * 0.08]);
    });
    return { tris, c };
  }
  // the hand's colour: warm palm, cool back; the paper's other face (a facet still folded over) a shade darker
  const INKS = { palm: [212, 180, 143], back: [169, 186, 211] };
  const hash = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
  const ease = (k) => k * k * (3 - 2 * k);
  // One facet at local progress u (0 = packed in the palm's centre, 1 = lying flat in place). First it flies out from
  // the centre, still folded flat onto its hinge (the edge nearest the palm) and turning; then it unfolds about that
  // hinge like origami. Folding up runs the same path backwards, fingertips first.
  function facet(t, u, c, spin) {
    const [a, b, cc] = t;
    const E = [[a, b, cc], [b, cc, a], [cc, a, b]];
    let best = E[0], bd = Infinity;
    for (const e of E) { const m = mid(e[0], e[1]), dd = Math.hypot(m[0] - c[0], m[1] - c[1]); if (dd < bd) { bd = dd; best = e; } }
    const [h1, h2, ap] = best, hx = h2[0] - h1[0], hy = h2[1] - h1[1], hl = hx * hx + hy * hy || 1;
    const k = ((ap[0] - h1[0]) * hx + (ap[1] - h1[1]) * hy) / hl, foot = [h1[0] + hx * k, h1[1] + hy * k];
    const U = 0.42;                                           // the share of the time spent flying out
    const th = u < U ? Math.PI : Math.PI * (1 - ease((u - U) / (1 - U)));
    const co = Math.cos(th), si = Math.sin(th), ln = Math.hypot(ap[0] - foot[0], ap[1] - foot[1]);
    const ap2 = [foot[0] + (ap[0] - foot[0]) * co, foot[1] + (ap[1] - foot[1]) * co - si * ln * 0.28];   // lifted while upright
    let pts = [h1, h2, ap2];
    if (u < U) {                                              // flying out from the centre, shrunk and turning
      const s = ease(u / U), r = (1 - s) * spin, cr = Math.cos(r), sr = Math.sin(r);
      pts = pts.map((q) => { const x = (q[0] - c[0]) * s, y = (q[1] - c[1]) * s; return [c[0] + x * cr - y * sr, c[1] + x * sr + y * cr]; });
    }
    return { pts, co, si };
  }
  A.HOOKS.draw.push((g, px, d, t) => {
    if (!cfg().glove) return;
    const h = A.lastHand();
    if (!h) { if (!G.lostAt) G.lostAt = t; if (G.on && t - G.lostAt > 1500) { G.on = false; G.dir = 0; } return; }
    G.lostAt = 0;
    const p = progress(t);
    if (p <= 0.001) return;
    const P = h.image.map((q) => px(q)), { tris, c } = mesh(P), sd = A.sideOf(h), ink = sd.back ? INKS.back : INKS.palm;
    const moving = G.dir !== 0 && (t - G.t) / GROW * LEVELS < LEVELS + 1.5;
    g.lineJoin = 'round';
    // the core: a point of light in the palm while the glove is packed or packing
    const packed = clamp(1 - p / 1.2, 0, 1);
    if (moving && packed > 0) {
      const r = (3 + 9 * packed) * d; g.fillStyle = `rgba(242,242,239,${0.25 + 0.6 * packed})`; g.beginPath(); g.arc(c[0], c[1], r, 0, 6.283); g.fill();
      g.strokeStyle = `rgba(${ink[0]},${ink[1]},${ink[2]},${0.8 * packed})`; g.lineWidth = 1 * d; g.beginPath(); g.arc(c[0], c[1], r * 2.2, 0, 6.283); g.stroke();
    }
    // draw the facets still folded (or flying) last, so they lie on top like paper being laid down
    const list = [];
    tris.forEach((tr, i) => {
      const u = clamp((p - tr[3] - hash(i) * 0.35) / 1.25, 0, 1); if (u <= 0) return;
      list.push([tr, u, i]);
    });
    list.sort((x, y) => y[1] - x[1]);
    for (const [tr, u, i] of list) {
      const f = u >= 1 ? { pts: tr.slice(0, 3), co: 1, si: 0 } : facet(tr, u, c, (hash(i + 7) - 0.5) * 3);
      const [A1, B1, C1] = f.pts, light = 0.5 + 0.5 * f.co, edge = u < 1 && moving;
      const tone = f.co < 0 ? 0.55 : 1;                          // the paper's back face
      g.beginPath(); g.moveTo(...A1); g.lineTo(...B1); g.lineTo(...C1); g.closePath();
      g.fillStyle = `rgba(${Math.round(ink[0] * tone)},${Math.round(ink[1] * tone)},${Math.round(ink[2] * tone)},${(edge ? 0.12 + 0.2 * f.si : 0.07 + 0.05 * light)})`; g.fill();
      g.strokeStyle = edge ? `rgba(242,242,239,${0.55 + 0.4 * f.si})` : `rgba(${ink[0]},${ink[1]},${ink[2]},0.62)`;
      g.lineWidth = (edge ? 0.9 : 0.55) * d; g.stroke();
    }
  });

  // the toggle (bar chip)
  const ui = () => { $('bGlove').textContent = cfg().glove ? 'kesztyű: be' : 'kesztyű: ki'; $('bGlove').classList.toggle('on', !!cfg().glove); };
  $('bGlove').addEventListener('click', () => { cfg().glove = !cfg().glove; if (!cfg().glove) { G.on = false; G.dir = 0; } A.save(); ui(); });
  ui();
  A.glove = { G, mesh, progress };
}
