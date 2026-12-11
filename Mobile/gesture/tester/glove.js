// Kézjel teszter · Kesztyű (WP M76): a skin animation. With the option on, a snap puts a glove on the hand: a
// triangle mesh grows from the palm outwards, joint by joint to the fingertips, the edge of the growth lit; the next
// snap takes it off the same way back. The mesh is rebuilt every frame from the 21 landmarks (palm fan subdivided once,
// a quad strip per finger segment widened across the bone, a cap at each tip, a cuff at the wrist), so it follows
// the hand. Colour follows which side faces the camera (warm = palm, cool = back), as the hand drawing does.
{
  'use strict';
  const A = window.__kezjelTester, { bus } = A, $ = (id) => document.getElementById(id), clamp = A.clamp;
  const cfg = A.cfg;
  const G = { on: false, from: 0, t: 0, dir: 0, last: 0, lostAt: 0 };   // dir: +1 growing, -1 shrinking
  const GROW = 950, LEVELS = 5.2;                           // ms for the whole hand; palm 0 … fingertip caps 4.x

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

  // the mesh, in stage pixels: [a, b, c, level]
  const CHAINS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
  const WID = [0.21, 0.19, 0.2, 0.18, 0.15];                // half-width at the base, × palm width
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  function mesh(P) {
    const tris = [], pw = Math.hypot(P[5][0] - P[17][0], P[5][1] - P[17][1]) || 1;
    const c = [0, 1, 5, 9, 13, 17].reduce((s, i) => [s[0] + P[i][0] / 6, s[1] + P[i][1] / 6], [0, 0]);
    const out = (p, k) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k];
    // palm: a fan round the centre, each triangle split in four (the faceted look), slightly beyond the bones
    const ring = [0, 1, 5, 9, 13, 17].map((i) => out(P[i], 1.12));
    for (let i = 0; i < ring.length; i++) {
      const a = c, b = ring[i], d = ring[(i + 1) % ring.length], ab = mid(a, b), bd = mid(b, d), da = mid(d, a);
      tris.push([a, ab, da, 0], [ab, b, bd, 0.35], [da, bd, d, 0.35], [ab, bd, da, 0.2]);
    }
    // wrist cuff: a band behind the wrist, across the forearm
    const fw = [P[0][0] - P[9][0], P[0][1] - P[9][1]], fl = Math.hypot(...fw) || 1, u = [fw[0] / fl, fw[1] / fl], n = [-u[1], u[0]];
    const w0 = P[0], cw = pw * 0.55, back = pw * 0.32;
    const c1 = [w0[0] + n[0] * cw, w0[1] + n[1] * cw], c2 = [w0[0] - n[0] * cw, w0[1] - n[1] * cw];
    const c3 = [c1[0] + u[0] * back, c1[1] + u[1] * back], c4 = [c2[0] + u[0] * back, c2[1] + u[1] * back], cm = mid(c3, c4);
    tris.push([c1, c3, w0, 0.6], [c3, cm, w0, 0.9], [cm, c4, w0, 0.9], [c4, c2, w0, 0.6]);
    // fingers: a strip per segment, tapering, then a cap past the tip
    CHAINS.forEach((ch, fi) => {
      const pts = ch.map((i) => P[i]), side = [];
      for (let j = 0; j < pts.length; j++) {
        const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        const w = pw * WID[fi] * (1 - 0.13 * j);
        side.push([[pts[j][0] - dy / l * w, pts[j][1] + dx / l * w], [pts[j][0] + dy / l * w, pts[j][1] - dx / l * w], [dx / l, dy / l], w]);
      }
      for (let j = 0; j < pts.length - 1; j++) {
        const [l0, r0] = side[j], [l1, r1] = side[j + 1], m0 = pts[j], m1 = pts[j + 1], lv = 1 + j;
        tris.push([l0, m0, l1, lv], [m0, m1, l1, lv + 0.25], [m0, r0, m1, lv], [r0, r1, m1, lv + 0.25]);
      }
      const e = side[pts.length - 1], tip = pts[pts.length - 1], cap = [tip[0] + e[2][0] * e[3] * 1.1, tip[1] + e[2][1] * e[3] * 1.1];
      tris.push([e[0], tip, cap, 4], [tip, e[1], cap, 4]);
    });
    return tris;
  }
  // the hand's colour: warm palm, cool back
  const INKS = { palm: [212, 180, 143], back: [169, 186, 211] };
  A.HOOKS.draw.push((g, px, d, t) => {
    if (!cfg().glove) return;
    const h = A.lastHand();
    if (!h) { if (!G.lostAt) G.lostAt = t; if (G.on && t - G.lostAt > 1500) { G.on = false; G.dir = 0; } return; }
    G.lostAt = 0;
    const p = progress(t);
    if (p <= 0.001) return;
    const P = h.image.map((q) => px(q)), tris = mesh(P), sd = A.sideOf(h), ink = sd.back ? INKS.back : INKS.palm;
    const growing = G.dir !== 0 && (t - G.t) / GROW * LEVELS < LEVELS + 1;
    g.lineJoin = 'round';
    for (const [a, b, c, lv] of tris) {
      const k = clamp(p - lv, 0, 1); if (k <= 0) continue;
      const e = k * k * (3 - 2 * k), cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3;
      const s = (q) => [cx + (q[0] - cx) * e, cy + (q[1] - cy) * e];
      const A1 = s(a), B1 = s(b), C1 = s(c), edge = growing && k < 1;   // the growth front glows
      g.beginPath(); g.moveTo(...A1); g.lineTo(...B1); g.lineTo(...C1); g.closePath();
      g.fillStyle = `rgba(${ink[0]},${ink[1]},${ink[2]},${(edge ? 0.22 : 0.09) * e})`; g.fill();
      g.strokeStyle = edge ? `rgba(242,242,239,${0.95 * e})` : `rgba(${ink[0]},${ink[1]},${ink[2]},${0.75 * e})`;
      g.lineWidth = (edge ? 1.2 : 0.7) * d; g.stroke();
    }
    if (growing) {                                          // a few sparks on the front's vertices
      g.fillStyle = 'rgba(242,242,239,.9)';
      for (const [a, , , lv] of tris) { const k = p - lv; if (k > 0 && k < 0.5) { g.beginPath(); g.arc(a[0], a[1], 1.4 * d, 0, 6.283); g.fill(); } }
    }
  });

  // the toggle (bar chip)
  const ui = () => { $('bGlove').textContent = cfg().glove ? 'kesztyű: be' : 'kesztyű: ki'; $('bGlove').classList.toggle('on', !!cfg().glove); };
  $('bGlove').addEventListener('click', () => { cfg().glove = !cfg().glove; if (!cfg().glove) { G.on = false; G.dir = 0; } A.save(); ui(); });
  ui();
  A.glove = { G, mesh, progress };
}
