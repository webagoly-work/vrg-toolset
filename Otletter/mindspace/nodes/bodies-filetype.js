// MindSpace · the file-type bodies (family 'filetype'): one node design per kind of file (DESIGN.md §14-§15).
// Drawn in the Original's language, on the Tér's own draw kit (HARNESS.md §2.2): a halo in the deep colour, a lit
// structure (light from the upper left, the source's LV / HV vectors), additive highlights, slow motion scaled by energy.
// No text on the canvas: a body says what it is by its shape. Each body draws centred at (0,0) at radius r.
// Browser: registers 'ft-<name>' into OtletterApp.bodies when the draw kit is there. Node: require() → { make, NAMES }.
'use strict';
(function (root) {
  const TAU = Math.PI * 2;

  function make(K) {
    const { korong, golyo, mix, R3, dot, nrm, cross, LV, HV, SO, LI } = K;
    const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
    const lerp = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u);
    // a point on a quad P0 P1 (top) P3 P2 (bottom): u across, v down
    const quadAt = (P, u, v) => lerp(lerp(P[0], P[1], u), lerp(P[3], P[2], u), v);
    function path(g, pts, S) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] * S, p[1] * S) : g.moveTo(p[0] * S, p[1] * S)); g.closePath(); }
    function line(D, p, q, S, col, w, al) { const g = D.g; g.strokeStyle = col; g.lineWidth = w; g.globalAlpha = D.A * al; g.beginPath(); g.moveTo(p[0] * S, p[1] * S); g.lineTo(q[0] * S, q[1] * S); g.stroke(); g.globalAlpha = 1; }

    // a lit flat face, two-sided (pages, cards, frames)
    function sheet(D, pts, S, a, b, alpha, edge) {
      const g = D.g; let n = nrm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); if (n[2] < 0) n = n.map(v => -v);
      const l = .2 + .8 * Math.max(0, dot(n, LV)), sp = Math.pow(Math.max(0, dot(n, HV)), 18);
      SO(); g.globalAlpha = D.A * alpha; g.fillStyle = mix(mix(b, '#000000', .45), a, l * .85); path(g, pts, S); g.fill();
      if (sp > .03) { g.globalAlpha = D.A * Math.min(.6, sp); g.fillStyle = '#ffffff'; g.fill(); }
      if (edge) { g.globalAlpha = D.A * edge; g.strokeStyle = mix(a, '#ffffff', .5); g.lineWidth = .8; g.stroke(); }
      g.globalAlpha = 1; LI();
    }
    // a convex mesh centred on 0, lit like the source's crystal (back faces faint, front faces lit, white edges)
    function mesh(D, V, F, ax, ay, S, a, b, o = {}) {
      const g = D.g, P = V.map(v => R3(v, ax, ay));
      const L = F.map(f => { const pts = f.map(i => P[i]), c = [0, 1, 2].map(k => pts.reduce((s, p) => s + p[k], 0) / pts.length);
        let n = nrm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); if (dot(n, c) < 0) n = n.map(v => -v); return { pts, n, z: c[2] }; })
        .sort((p, q) => p.z - q.z);
      SO();
      for (const f of L) {
        const front = f.n[2] >= 0, l = .2 + .8 * Math.max(0, dot(f.n, LV)), sp = Math.pow(Math.max(0, dot(f.n, HV)), 18);
        g.globalAlpha = D.A * (front ? (o.front ?? .5) : (o.back ?? .28)); g.fillStyle = mix(mix(b, '#000000', .4), a, l); path(g, f.pts, S); g.fill();
        if (sp > .02 && front) { g.globalAlpha = D.A * Math.min(.85, sp); g.fillStyle = '#ffffff'; g.fill(); }
        g.globalAlpha = D.A * (front ? (o.edge ?? .55) : .2); g.strokeStyle = o.stroke || '#ffffff'; g.lineWidth = o.lw || .8; g.stroke();
      }
      g.globalAlpha = 1; LI(); return P;
    }
    function wire(D, V, E, ax, ay, S, col, lw, alpha) {
      const g = D.g, P = V.map(v => R3(v, ax, ay)); g.strokeStyle = col; g.lineWidth = lw;
      for (const [i, j] of E) { const p = P[i], q = P[j]; g.globalAlpha = D.A * alpha * ((p[2] + q[2]) > 0 ? 1 : .35); g.beginPath(); g.moveTo(p[0] * S, p[1] * S); g.lineTo(q[0] * S, q[1] * S); g.stroke(); }
      g.globalAlpha = 1; return P;
    }
    // a card facing outward on a carousel (presentation, film)
    function carousel(n, R, w, h, ax, phase) {
      const out = [];
      for (let k = 0; k < n; k++) {
        const f = k / n * TAU + phase, c = [Math.sin(f) * R, 0, Math.cos(f) * R], tx = [Math.cos(f), 0, -Math.sin(f)];
        const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => R3([c[0] + tx[0] * w * u, v * h, c[2] + tx[2] * w * u], ax, 0));
        out.push({ P, k, z: R3(c, ax, 0)[2] });
      }
      return out.sort((p, q) => p.z - q.z);
    }

    const CUBE_V = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
    const CUBE_F = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]];
    const CUBE_E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    const OCT_V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    const OCT_F = [[0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2], [1, 4, 2], [1, 3, 4], [1, 5, 3], [1, 2, 5]];
    const PHI = (1 + Math.sqrt(5)) / 2;
    const ICO_V = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]].map(v => { const l = Math.hypot(...v); return v.map(x => x / l); });
    const ICO_F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const BRACE = [[.16, -1], [.02, -.94], [.02, -.2], [-.12, 0], [.02, .2], [.02, .94], [.16, 1]];
    const SPECTRUM = ['#ff4f7b', '#ff7a2c', '#ffe36b', '#9dff7a', '#6be4ff', '#a46bff'];

    // ---------- geometry: precomputed per file (seeded), like the source's geo()
    const GEOM = {
      gorbe(rr) { const c = []; let s = [rr() * 1.4 - .7, rr() * 1.4 - .7, rr() - .5]; for (let k = 0; k < 3; k++) { const p = () => [rr() * 1.6 - .8, rr() * 1.6 - .8, rr() * 1.2 - .6], e = p(); c.push([s, p(), p(), e]); s = e; } return { c }; },
      zarojel(rr) { return { tok: [0, 1, 2, 3].map(() => Array.from({ length: 1 + (rr() * 3 | 0) }, () => .06 + rr() * .1)) }; },
      halo(rr) {
        const N = [{ p: [0, -.72, 0], d: 0, par: -1 }];
        for (let i = 0; i < 3; i++) { const an = i / 3 * TAU + rr() * .4; N.push({ p: [Math.cos(an) * .55, -.1, Math.sin(an) * .55], d: 1, par: 0, s: rr() }); const pi = N.length - 1, m = 2 + (rr() * 2 | 0);
          for (let j = 0; j < m; j++) { const a2 = an + (j - (m - 1) / 2) * .55; N.push({ p: [Math.cos(a2) * .95, .52, Math.sin(a2) * .95], d: 2, par: pi, s: rr() }); } }
        return { N };
      },
      gubo(rr) { return { bands: Array.from({ length: 5 }, () => [rr() * 3, rr() * 6.283, (rr() - .5) * 1.4]) }; },
      foldgomb(rr) {
        const track = []; let p = nrm([rr() - .5, rr() - .5, rr() + .3]), d = nrm(cross(p, [0, 1, 0]));
        for (let i = 0; i < 40; i++) { track.push(p.map(v => v * 1.01)); const n2 = nrm(cross(p, d)), turn = (rr() - .5) * .7; d = nrm(d.map((v, k) => v + n2[k] * turn)); p = nrm(p.map((v, k) => v + d[k] * .09)); const dp = dot(d, p); d = nrm(d.map((v, k) => v - p[k] * dp)); }
        return { track };
      },
      pontfelho(rr) { const pts = []; for (let i = 0; i < 260; i++) { const u = i / 260, an = u * TAU * 3 + rr() * .4, rad = .45 + (rr() - .5) * .15; pts.push([Math.cos(an) * rad, (u - .5) * 1.6, Math.sin(an) * rad, rr()]); } return { pts }; },
      csillagkep(rr) {
        const s = []; for (let i = 0; i < 8; i++) { const u = rr() * 2 - 1, an = rr() * TAU, q = Math.sqrt(1 - u * u), d = .35 + rr() * .5; s.push([Math.cos(an) * q * d, u * d * .8, Math.sin(an) * q * d]); }
        const e = []; for (let i = 1; i < s.length; i++) { let best = 0, bd = 1e9; for (let j = 0; j < i; j++) { const dd = Math.hypot(...sub(s[i], s[j])); if (dd < bd) { bd = dd; best = j; } } e.push([best, i]); }
        return { s, e };
      },
      kod(rr) { return { w: Array.from({ length: 9 }, () => [.2 + rr() * .5, .1 + rr() * .3, .4 + rr() * .6, rr() * TAU, .3 + rr() * .3, rr() < .5]) }; },
      halmaz(rr) { return { o: Array.from({ length: 9 }, () => ({ a: rr() * TAU, d: .35 + rr() * .5, v: .2 + rr() * .4, i: (rr() - .5) * .5, s: .08 + rr() * .07, c: rr() * 4 | 0 })) }; },
      kotta(rr) { return { n: Array.from({ length: 8 }, () => (rr() * 9 | 0) - 4) }; },
    };

    // ---------- the bodies: (D, r, a = bright colour, b = deep colour, t = time s, e = energy 0..1, G = geometry)
    const RAJZ = {
      // text: three sheets with lines of light, a cursor glow reading down the front one
      tekercs(D, r, a, b, t, e) {
        const g = D.g, S = r * .9, ax = .28, ay = Math.sin(t * .35) * .55 + .15, w = .58, h = .76, rd = t * .9 * (.5 + e); korong(0, 0, r * 1.4, b, .22);
        const sheets = [0, 1, 2].map(k => { const z = (k - 1) * .16, dy = (1 - k) * .07, dx = (k - 1) * .05, P = [[-w + dx, -h + dy, z], [w + dx, -h + dy, z], [w + dx, h + dy, z], [-w + dx, h + dy, z]].map(p => R3(p, ax, ay)); return { k, P, dx, dy, zz: z, z: (P[0][2] + P[2][2]) / 2 }; }).sort((p, q) => p.z - q.z);
        for (const s of sheets) {
          sheet(D, s.P, S, a, b, .45 + .15 * s.k, .45);
          for (let i = 0; i < 6; i++) { const y = -h + .22 + i * .24 + s.dy, len = .35 + .55 * ((i * 37 + s.k * 11) % 10) / 10, x0 = -w + .14 + s.dx, x1 = x0 + len * (2 * w - .28);
            line(D, R3([x0, y, s.zz], ax, ay), R3([x1, y, s.zz], ax, ay), S, s.k === 2 ? a : mix(a, b, .5), Math.max(.7, r * .022), .22 + (Math.floor(rd % 6) === i && s.k === 2 ? .45 : 0)); }
        }
        const i = Math.floor(rd % 6), u = rd % 1, len = .35 + .55 * ((i * 37 + 22) % 10) / 10, p = R3([-w + .19 + u * len * (2 * w - .28), -h + .15 + i * .24, .16], ax, ay);
        korong(p[0] * S, p[1] * S, r * .12, '#ffffff', .8);
      },
      // document: a codex standing open, one leaf turning
      kodex(D, r, a, b, t, e) {
        const g = D.g, S = r * .85, w = .62, h = .78, ax = .32, ay = Math.sin(t * .25) * .45; korong(0, 0, r * 1.45, b, .24);
        const open = .55 + .35 * (.5 + .5 * Math.sin(t * .5)), tl = Math.PI / 2 + open, tr = Math.PI / 2 - open;
        const leaf = th => { const x = Math.cos(th) * w, z = -Math.sin(th) * w * .9; return [[0, -h, 0], [x, -h, z], [x, h, z], [0, h, 0]].map(p => R3(p, ax, ay)); };
        const f = (t * .22 * (.5 + e)) % 1, ff = f * f * (3 - 2 * f);
        const L = [{ P: leaf(tl), k: 0, lines: 1 }, { P: leaf(tl - .08), k: 1 }, { P: leaf(tr + .08), k: 1 }, { P: leaf(tr), k: 0, lines: 1 }, { P: leaf(tr + (tl - tr) * ff), k: 2 }]
          .map(o => Object.assign(o, { z: (o.P[1][2] + o.P[2][2]) / 2 })).sort((p, q) => p.z - q.z);
        for (const o of L) {
          sheet(D, o.P, S, o.k === 2 ? mix(a, '#ffffff', .3) : a, b, o.k ? .42 : .6, .4);
          if (o.lines) for (let i = 0; i < 5; i++) line(D, quadAt(o.P, .18, .25 + i * .12), quadAt(o.P, .82 - (i % 3) * .12, .25 + i * .12), S, mix(a, '#ffffff', .4), Math.max(.6, r * .018), .35);
        }
        const sp = R3([0, -h - .04, 0], ax, ay); korong(sp[0] * S, sp[1] * S, r * .16, a, .8); korong(sp[0] * S, sp[1] * S, r * .06, '#ffffff', .9); void g;
      },
      // spreadsheet: two layers of cells, a wave of light running through them
      racs(D, r, a, b, t, e) {
        const S = r * .95, ax = .62 + .08 * Math.sin(t * .4), ay = t * .18 + .4; korong(0, 0, r * 1.4, b, .22);
        const C = []; for (let k = 0; k < 2; k++) for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) C.push({ p: R3([(i - 2.5) * .26, (j - 1.5) * .26, (k - .5) * .32], ax, ay), i, j, k });
        const lw = Math.max(.6, r * .014);
        for (let k = 0; k < 2; k++) {
          for (let j = 0; j < 4; j++) line(D, C[k * 24 + j * 6].p, C[k * 24 + j * 6 + 5].p, S, k ? a : b, lw, k ? .28 : .14);
          for (let i = 0; i < 6; i++) line(D, C[k * 24 + i].p, C[k * 24 + 18 + i].p, S, k ? a : b, lw, k ? .28 : .14);
        }
        C.sort((p, q) => p.p[2] - q.p[2]);
        for (const c of C) { const w = .5 + .5 * Math.sin(t * 2 * (.5 + e) - c.i * .7 - c.j * .9 + c.k * 1.3); korong(c.p[0] * S, c.p[1] * S, r * (.06 + .05 * w), w > .93 ? '#ffffff' : c.k ? a : b, (.25 + .55 * w) * (c.p[2] > 0 ? 1 : .6)); }
      },
      // presentation: slides on a slow carousel
      lapsor(D, r, a, b, t, e) {
        const S = r * .95; korong(0, 0, r * 1.4, b, .22);
        for (const cd of carousel(5, .5, .34, .24, .3, t * .3 * (.5 + e))) {
          const front = cd.z > 0; sheet(D, cd.P, S, a, b, front ? .62 : .3, front ? .55 : .25);
          const m = quadAt(cd.P, .5, .35); korong(m[0] * S, m[1] * S, r * .09, cd.k % 2 ? a : '#ffffff', front ? .7 : .3);
          line(D, quadAt(cd.P, .2, .7), quadAt(cd.P, .8, .7), S, mix(a, '#ffffff', .4), Math.max(.6, r * .02), front ? .45 : .15);
        }
      },
      // raster image: a prism, a white beam in, the spectrum out
      prizma(D, r, a, b, t, e) {
        const g = D.g, S = r * .8, ax = .18, ay = Math.sin(t * .4) * .45; korong(0, 0, r * 1.3, b, .25);
        const V = []; for (const z of [-.38, .38]) for (const [x, y] of [[0, -.62], [.54, .32], [-.54, .32]]) V.push([x, y, z]);
        line(D, [-1.9, .05], [-.28, -.12], S, '#ffffff', Math.max(1, r * .035), .7);
        mesh(D, V, [[0, 1, 2], [3, 5, 4], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]], ax, ay, S, a, b, { front: .42, back: .2 });
        const ox = .3 * S, oy = .02 * S;
        for (let i = 0; i < 6; i++) { const an = -.32 + i * .12 + Math.sin(t * .8 + i) * .015, L = r * (1.5 + .25 * Math.sin(t * 1.3 + i * .7)), x1 = ox + Math.cos(an) * L, y1 = oy + Math.sin(an) * L, gr = g.createLinearGradient(ox, oy, x1, y1);
          gr.addColorStop(0, SPECTRUM[i]); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = D.A * (.5 + .2 * e); g.strokeStyle = gr; g.lineWidth = Math.max(1, r * .05); g.beginPath(); g.moveTo(ox, oy); g.lineTo(x1, y1); g.stroke(); }
        g.globalAlpha = 1; korong(ox, oy, r * .2, '#ffffff', .6);
      },
      // vector: joined Bézier curves with their handles and anchors
      gorbe(D, r, a, b, t, e, G) {
        const g = D.g, S = r * .95, ax = .3, ay = t * .2 * (.5 + e); korong(0, 0, r * 1.4, b, .22);
        G.c.forEach((cv, ci) => {
          const P = cv.map((p, i) => R3([p[0] + Math.sin(t * .7 + i + ci) * .07, p[1] + Math.cos(t * .6 + i * 1.3) * .07, p[2]], ax, ay));
          g.strokeStyle = ci === 1 ? b : a; g.lineWidth = Math.max(.8, r * .035); g.globalAlpha = D.A * .85; g.beginPath();
          for (let k = 0; k <= 32; k++) { const u = k / 32, m = 1 - u, x = m * m * m * P[0][0] + 3 * m * m * u * P[1][0] + 3 * m * u * u * P[2][0] + u * u * u * P[3][0], y = m * m * m * P[0][1] + 3 * m * m * u * P[1][1] + 3 * m * u * u * P[2][1] + u * u * u * P[3][1]; k ? g.lineTo(x * S, y * S) : g.moveTo(x * S, y * S); }
          g.stroke(); g.globalAlpha = 1;
          for (const [i, j] of [[0, 1], [3, 2]]) line(D, P[i], P[j], S, '#ffffff', Math.max(.5, r * .012), .4);
          const s = Math.max(2, r * .05); g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.globalAlpha = D.A * .7; for (const i of [1, 2]) g.strokeRect(P[i][0] * S - s / 2, P[i][1] * S - s / 2, s, s); g.globalAlpha = 1;
          for (const i of [0, 3]) korong(P[i][0] * S, P[i][1] * S, r * .1, '#ffffff', .85);
        });
      },
      // raw photo: a lens iris breathing open and shut
      lencse(D, r, a, b, t, e) {
        const g = D.g, R = r * .62, n = 7, rot = t * .15, open = .32 + .22 * (.5 + .5 * Math.sin(t * .7 * (.5 + e))), ap = R * open, LA = Math.atan2(LV[1], LV[0]); korong(0, 0, r * 1.45, b, .24);
        SO(); g.save(); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip(); g.globalAlpha = D.A; g.fillStyle = '#06050d'; g.fillRect(-R, -R, 2 * R, 2 * R);
        for (let k = 0; k < n; k++) { const a0 = rot + k / n * TAU, a1 = a0 + TAU / n, l = .3 + .7 * Math.max(0, Math.cos((a0 + a1) / 2 - LA));
          g.beginPath(); g.moveTo(Math.cos(a0) * ap, Math.sin(a0) * ap); g.lineTo(Math.cos(a1) * ap, Math.sin(a1) * ap); g.lineTo(Math.cos(a1 + .7) * R * 1.1, Math.sin(a1 + .7) * R * 1.1); g.lineTo(Math.cos(a0 + .7) * R * 1.1, Math.sin(a0 + .7) * R * 1.1); g.closePath();
          g.fillStyle = mix(mix(b, '#000000', .6), a, l * .55); g.fill(); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1; g.stroke(); }
        g.restore();
        const gr = g.createLinearGradient(-R, -R, R, R); gr.addColorStop(0, '#f4f1ff'); gr.addColorStop(.35, mix(a, '#9a96a8', .5)); gr.addColorStop(.7, '#2e2b3a'); gr.addColorStop(1, '#14121c');
        g.strokeStyle = gr; g.lineWidth = R * .16; g.globalAlpha = D.A; g.beginPath(); g.arc(0, 0, R * 1.06, 0, TAU); g.stroke(); g.globalAlpha = 1; LI();
        korong(0, 0, ap * 1.1, a, .55); korong(-ap * .25, -ap * .3, ap * .35, '#ffffff', .5); korong(R * .35, R * .4, R * .12, '#ffffff', .25);
      },
      // audio: a sphere in a ring of spectrum bars
      rezges(D, r, a, b, t, e) {
        const g = D.g, n = 72, sp = k => .5 * Math.abs(Math.sin(k * .37 + t * 3 * (.5 + e))) + .5 * Math.abs(Math.sin(k * .11 - t * 1.7)); korong(0, 0, r * 1.5, b, .25);
        let bass = 0; const bars = [];
        for (let k = 0; k < n; k++) { const th = k / n * TAU, s = sp(k), L = .12 + .42 * s; bass += s; bars.push({ p: R3([Math.cos(th) * .55, 0, Math.sin(th) * .55], 1.05, t * .2), q: R3([Math.cos(th) * (.55 + L), 0, Math.sin(th) * (.55 + L)], 1.05, t * .2), k, s }); }
        bass /= n; g.lineCap = 'round';
        const bar = o => line(D, o.p, o.q, r, o.k % 2 ? a : b, Math.max(.8, r * .032), (.25 + .55 * o.s) * (o.p[2] > 0 ? 1 : .45));
        bars.filter(o => o.p[2] <= 0).forEach(bar);
        SO(); g.globalAlpha = D.A; golyo(0, 0, r * .34 * (1 + .08 * bass), a); g.globalAlpha = 1; LI(); korong(0, 0, r * .6, a, .25 + .2 * bass);
        bars.filter(o => o.p[2] > 0).forEach(bar); g.lineCap = 'butt'; korong(-r * .12, -r * .14, r * .12, '#ffffff', .5);
      },
      // score / MIDI: a bending staff, notes hopping along it
      kotta(D, r, a, b, t, e, G) {
        const g = D.g, S = r * .9, ax = .25, ay = Math.sin(t * .3) * .5, wave = x => Math.sin(x * 2.4 + t * .8) * .22; korong(0, 0, r * 1.4, b, .22);
        g.lineWidth = Math.max(.6, r * .014); g.strokeStyle = a;
        for (let k = 0; k < 5; k++) { const y = (k - 2) * .11; g.globalAlpha = D.A * .45; g.beginPath(); for (let i = 0; i <= 30; i++) { const x = -1 + i / 15, p = R3([x, y, wave(x)], ax, ay); i ? g.lineTo(p[0] * S, p[1] * S) : g.moveTo(p[0] * S, p[1] * S); } g.stroke(); }
        g.globalAlpha = 1; SO();
        G.n.forEach((n, i) => { const x = -.8 + i * .23, jump = Math.max(0, Math.sin(t * 2 * (.5 + e) - i * .8)) * .08, y = n * .055 - jump, p = R3([x, y, wave(x)], ax, ay), q = R3([x + .07, y - .32, wave(x + .07)], ax, ay);
          g.globalAlpha = D.A; g.strokeStyle = mix(a, '#ffffff', .4); g.lineWidth = Math.max(.8, r * .02); g.beginPath(); g.moveTo(p[0] * S + r * .06, p[1] * S); g.lineTo(q[0] * S, q[1] * S); g.stroke(); golyo(p[0] * S, p[1] * S, r * .075, i % 2 ? a : b); });
        g.globalAlpha = 1; LI(); korong(0, 0, r * .5, a, .15);
      },
      // video: film frames orbiting a lit triangle
      filmszalag(D, r, a, b, t, e) {
        const g = D.g, S = r * .95; korong(0, 0, r * 1.5, b, .22);
        const fr = carousel(10, .82, .17, .13, .42, t * .4 * (.5 + e));
        const frame = o => { const fz = o.z > 0; sheet(D, o.P, S, o.k % 3 ? b : a, '#14121f', fz ? .7 : .35, fz ? .5 : .2); const m = quadAt(o.P, .5, .5); korong(m[0] * S, m[1] * S, r * .07, o.k % 2 ? a : '#ffffff', fz ? .55 : .25);
          for (const v of [.08, .92]) for (const u of [.2, .5, .8]) { const p = quadAt(o.P, u, v); korong(p[0] * S, p[1] * S, r * .018, '#ffffff', fz ? .7 : .3); } };
        fr.filter(o => o.z <= 0).forEach(frame);
        korong(0, 0, r * .7, a, .4); SO(); g.globalAlpha = D.A * .95; const T = r * .32, gr = g.createRadialGradient(-T * .2, -T * .2, 0, 0, 0, T * 1.2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.5, mix(a, '#ffffff', .4)); gr.addColorStop(1, b);
        g.fillStyle = gr; g.beginPath(); g.moveTo(-T * .55, -T * .8); g.lineTo(T * .9, 0); g.lineTo(-T * .55, T * .8); g.closePath(); g.fill(); g.globalAlpha = 1; LI();
        fr.filter(o => o.z > 0).forEach(frame);
      },
      // source code: two braces turning, tokens typed between them, a blinking cursor
      zarojel(D, r, a, b, t, e, G) {
        const g = D.g, S = r * .78, ax = .12, ay = Math.sin(t * .35) * .7; korong(0, 0, r * 1.4, b, .22);
        const draw = P => { g.beginPath(); g.moveTo(P[0][0] * S, P[0][1] * S); for (let i = 1; i < P.length - 1; i++) g.quadraticCurveTo(P[i][0] * S, P[i][1] * S, (P[i][0] + P[i + 1][0]) / 2 * S, (P[i][1] + P[i + 1][1]) / 2 * S); g.lineTo(P[P.length - 1][0] * S, P[P.length - 1][1] * S); };
        g.lineCap = 'round';
        for (const side of [-1, 1]) { const P = BRACE.map(([x, y]) => R3([side * (.6 - x), y * .85, 0], ax, ay)); g.strokeStyle = side < 0 ? a : b; g.globalAlpha = D.A * .25; g.lineWidth = r * .16; draw(P); g.stroke(); g.globalAlpha = D.A * .95; g.lineWidth = Math.max(1, r * .055); draw(P); g.stroke(); }
        g.lineWidth = Math.max(1, r * .045);
        G.tok.forEach((row, ri) => { const y = -.45 + ri * .3, vis = Math.floor((t * 1.6 * (.5 + e) + ri * 1.7) % (row.length + 3)); let x = -.36 + (ri % 2) * .08;
          for (let k = 0; k < Math.min(vis, row.length); k++) { const L = row[k], p = R3([x, y, 0], ax, ay), q = R3([x + L, y, 0], ax, ay); g.strokeStyle = [a, '#ffffff', b][(k + ri) % 3]; g.globalAlpha = D.A * .75; g.beginPath(); g.moveTo(p[0] * S, p[1] * S); g.lineTo(q[0] * S, q[1] * S); g.stroke(); x += L + .07; }
          if (vis <= row.length && Math.sin(t * 6) > 0) { const p = R3([x, y - .07, 0], ax, ay), q = R3([x, y + .07, 0], ax, ay); g.strokeStyle = '#ffffff'; g.globalAlpha = D.A * .9; g.beginPath(); g.moveTo(p[0] * S, p[1] * S); g.lineTo(q[0] * S, q[1] * S); g.stroke(); } });
        g.globalAlpha = 1; g.lineCap = 'butt';
      },
      // script / shell: a comet on its loop around a prompt
      csova(D, r, a, b, t, e) {
        const g = D.g, sp = 1.1 * (.5 + e), Rx = r * .82, Ry = r * .38, tilt = -.35; korong(0, 0, r * 1.35, b, .2);
        g.strokeStyle = a; g.lineWidth = Math.max(1.2, r * .05); g.lineCap = 'round'; g.globalAlpha = D.A * .75; g.beginPath(); g.moveTo(-r * .2, -r * .16); g.lineTo(-r * .02, 0); g.lineTo(-r * .2, r * .16); g.stroke();
        if (Math.sin(t * 5) > 0) { g.globalAlpha = D.A * .9; g.strokeStyle = '#ffffff'; g.beginPath(); g.moveTo(r * .06, r * .17); g.lineTo(r * .24, r * .17); g.stroke(); }
        g.lineCap = 'butt'; g.globalAlpha = 1;
        for (let j = 22; j >= 0; j--) { const f = t * sp - j * .07, x = Math.cos(f) * Rx, y = Math.sin(f) * Ry, k = 1 - j / 22;
          korong(x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt), r * (.05 + .13 * k * k), j < 3 ? '#ffffff' : j % 2 ? a : b, (.15 + .75 * k) * (Math.sin(f) > -.2 ? 1 : .6)); }
      },
      // markup / web: a document tree, pulses running down its branches
      halo(D, r, a, b, t, e, G) {
        const g = D.g, S = r * .85, ax = .25, ay = t * .25 * (.5 + e); korong(0, 0, r * 1.45, b, .22);
        const P = G.N.map(n => R3(n.p, ax, ay));
        G.N.forEach((n, i) => { if (n.par < 0) return; const p = P[n.par], q = P[i]; line(D, p, q, S, mix(a, b, n.d / 2), Math.max(.7, r * .022), .4); const u = (t * .6 + n.s) % 1; korong((p[0] + (q[0] - p[0]) * u) * S, (p[1] + (q[1] - p[1]) * u) * S, r * .05, '#ffffff', .8); });
        SO(); g.globalAlpha = D.A; G.N.map((n, i) => ({ n, q: P[i] })).sort((x, y) => x.q[2] - y.q[2]).forEach(({ n, q }) => golyo(q[0] * S, q[1] * S, r * (.15 - n.d * .035), n.d === 0 ? mix(a, '#ffffff', .3) : n.d === 1 ? a : b));
        g.globalAlpha = 1; LI(); korong(P[0][0] * S, P[0][1] * S, r * .3, a, .4);
      },
      // data / config: nested cubes turning against each other, a solid core
      kockafurt(D, r, a, b, t, e) {
        const sp = .5 + e; korong(0, 0, r * 1.45, b, .22);
        const P1 = wire(D, CUBE_V.map(v => v.map(x => x * .62)), CUBE_E, .5, t * .2 * sp, r, b, Math.max(.7, r * .02), .7);
        wire(D, CUBE_V.map(v => v.map(x => x * .43)), CUBE_E, .3 + Math.sin(t * .3) * .2, -t * .3 * sp, r, a, Math.max(.7, r * .022), .75);
        mesh(D, CUBE_V.map(v => v.map(x => x * .24)), CUBE_F, .7, t * .45 * sp, r, a, b, { front: .6, back: .25 });
        P1.forEach(p => p[2] > 0 && korong(p[0] * r, p[1] * r, r * .07, '#ffffff', .6)); korong(0, 0, r * .25, a, .4);
      },
      // database: three stacked platters, rings of data between them, lights on the side
      henger(D, r, a, b, t, e) {
        const g = D.g, R = r * .62, ry = R * .3, hh = r * .26, gap = r * .1, bob = Math.sin(t * .8) * r * .04; korong(0, 0, r * 1.45, b, .24);
        for (let k = 0; k < 3; k++) {
          const yb = r * .62 - k * (hh + gap) + bob, yt = yb - hh;
          SO(); g.globalAlpha = D.A;
          const sg = g.createLinearGradient(-R, 0, R, 0); sg.addColorStop(0, mix(a, '#ffffff', .25)); sg.addColorStop(.35, a); sg.addColorStop(.75, mix(b, '#000000', .35)); sg.addColorStop(1, mix(b, '#000000', .7));
          g.fillStyle = sg; g.beginPath(); g.moveTo(-R, yt); g.lineTo(-R, yb); g.ellipse(0, yb, R, ry, 0, Math.PI, 0, true); g.lineTo(R, yt); g.closePath(); g.fill();
          const tg = g.createRadialGradient(-R * .3, yt - ry * .3, 0, 0, yt, R); tg.addColorStop(0, mix(a, '#ffffff', .5)); tg.addColorStop(1, mix(a, b, .5));
          g.fillStyle = tg; g.beginPath(); g.ellipse(0, yt, R, ry, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1; LI();
          for (let i = 0; i < 3; i++) { const on = .5 + .5 * Math.sin(t * 4 * (.5 + e) + i * 1.9 + k * 2.3); korong(-R * .55 + i * R * .18, yb - hh * .45 + ry * .6, r * .035, on > .6 ? '#ffffff' : a, .3 + .6 * on); }
          if (k < 2) { const ph = .5 + .5 * Math.sin(t * 3 - k * 1.5); g.globalAlpha = D.A * .35 * ph; g.strokeStyle = a; g.lineWidth = Math.max(1, r * .03); g.beginPath(); g.ellipse(0, yt - gap / 2, R * 1.05, ry * 1.05, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
        }
      },
      // archive: a cocoon tied with turning bands, squeezed and released
      gubo(D, r, a, b, t, e, G) {
        const g = D.g, sq = 1 - .05 * Math.sin(t * 2 * (.5 + e)), Rx = r * .55, Ry = r * .55 * sq; korong(0, 0, r * 1.45, b, .25);
        const bands = G.bands.map(([bx, by, v]) => { const pts = []; for (let i = 0; i <= 48; i++) { const an = i / 48 * TAU; pts.push(R3([Math.cos(an), 0, Math.sin(an)], bx, by + t * v * .3)); } return pts; });
        const band = (pts, front) => { g.strokeStyle = a; g.lineWidth = Math.max(1, r * .05); for (let i = 0; i < 48; i++) { const p = pts[i], q = pts[i + 1]; if ((p[2] > 0) !== front) continue; g.globalAlpha = D.A * (front ? .85 : .22); g.beginPath(); g.moveTo(p[0] * Rx * 1.04, p[1] * Ry * 1.04); g.lineTo(q[0] * Rx * 1.04, q[1] * Ry * 1.04); g.stroke(); } g.globalAlpha = 1; };
        bands.forEach(p => band(p, false));
        SO(); g.globalAlpha = D.A; const gr = g.createRadialGradient(-Rx * .35, -Ry * .4, 0, 0, 0, Rx); gr.addColorStop(0, mix(a, '#ffffff', .55)); gr.addColorStop(.35, mix(a, b, .5)); gr.addColorStop(1, mix(b, '#000000', .75));
        g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, Rx, Ry, 0, 0, TAU); g.fill(); g.globalAlpha = 1; LI();
        bands.forEach(p => band(p, true)); const c = bands[0][12]; if (c[2] > 0) korong(c[0] * Rx * 1.04, c[1] * Ry * 1.04, r * .12, '#ffd27a', .9); korong(-r * .2, -r * .22, r * .14, '#ffffff', .45);
      },
      // executable / package: a hot core in a turning octahedral shell, three sparks orbiting
      reaktor(D, r, a, b, t, e) {
        const ph = (t * (.8 + e)) % 1, beat = 1 + .25 * Math.exp(-ph * 8), S = r * .72; korong(0, 0, r * 1.6, b, .28);
        korong(0, 0, r * .55 * beat, a, .7); korong(0, 0, r * .25 * beat, '#ffffff', .9);
        mesh(D, OCT_V, OCT_F, .35 + Math.sin(t * .3) * .2, t * .4 * (.5 + e), S, a, b, { front: .32, back: .12, edge: .7 });
        for (let k = 0; k < 3; k++) { const an = t * (1.2 + k * .4) + k * 2.1; for (let j = 0; j < 5; j++) { const q = R3([Math.cos(an - j * .12) * 1.15, 0, Math.sin(an - j * .12) * 1.15], .4 + k * 1.1, k * .9); korong(q[0] * S, q[1] * S, r * (j ? .06 - .01 * j : .09), j ? b : '#ffffff', (q[2] > 0 ? .9 : .4) - j * .12); } }
      },
      // disk image: an optical disc tilting, its iridescence turning
      lemez(D, r, a, b, t, e) {
        const g = D.g, R = r * .68, k = .34 + .12 * Math.sin(t * .3), rot = t * .6 * (.5 + e), IR = [SPECTRUM[0], SPECTRUM[2], SPECTRUM[3], SPECTRUM[4], SPECTRUM[5], a]; korong(0, 0, r * 1.4, b, .24);
        g.save(); g.scale(1, k); SO(); g.globalAlpha = D.A;
        const gr = g.createRadialGradient(0, 0, R * .15, 0, 0, R); gr.addColorStop(0, '#2e2b3a'); gr.addColorStop(.2, mix('#cfc8d8', a, .3)); gr.addColorStop(.95, mix('#9a96a8', b, .3)); gr.addColorStop(1, '#14121c');
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); LI();
        for (let i = 0; i < 24; i++) { const a0 = rot + i / 24 * TAU; g.strokeStyle = IR[i % IR.length]; g.globalAlpha = D.A * (.12 + .18 * Math.max(0, Math.cos(a0 * 2 - rot))); g.lineWidth = R * .5; g.beginPath(); g.arc(0, 0, R * .6, a0, a0 + TAU / 24 + .01); g.stroke(); }
        SO(); g.globalAlpha = D.A; g.fillStyle = '#06050d'; g.beginPath(); g.arc(0, 0, R * .15, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.5; g.stroke(); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
        g.restore(); g.globalAlpha = 1; LI(); korong(-R * .45, -R * k * .3, R * .25, '#ffffff', .35);
      },
      // font: a glyph turning on its guides (baseline, x-height, cap height)
      glifa(D, r, a, b, t, e) {
        const g = D.g, sx = Math.cos(t * .45 * (.5 + e)), w = Math.max(.06, Math.abs(sx)), fs = r * 1.05; korong(0, 0, r * 1.4, b, .24);
        for (const [y, al] of [[.3, .45], [-.12, .25], [-.48, .25]]) line(D, [-.95, y], [.95, y], r, a, 1, al);
        SO(); g.save(); g.scale(w, 1); g.globalAlpha = D.A; g.font = `800 ${fs}px Syne, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
        const gr = g.createLinearGradient(0, -fs * .6, 0, fs * .3); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.5, mix(a, '#ffffff', .3)); gr.addColorStop(1, b);
        g.fillStyle = gr; g.fillText('Ag', 0, r * .3); g.strokeStyle = sx < 0 ? mix(b, '#ffffff', .4) : 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.strokeText('Ag', 0, r * .3);
        g.restore(); g.globalAlpha = 1; LI(); korong(-r * .35 * w, -r * .3, r * .15, '#ffffff', .35);
      },
      // 3D model: a lit icosahedron wireframe, its vertices glowing
      drotvaz(D, r, a, b, t, e) {
        const S = r * .7; korong(0, 0, r * 1.4, b, .22);
        const P = mesh(D, ICO_V, ICO_F, .4 + .2 * Math.sin(t * .35), t * .3 * (.5 + e), S, a, b, { front: .3, back: .1, edge: .85, stroke: mix(a, '#ffffff', .5) });
        P.forEach((p, i) => p[2] > 0 && korong(p[0] * S, p[1] * S, r * (.06 + .03 * Math.sin(t * 2 + i)), i % 3 ? a : '#ffffff', .7));
      },
      // CAD: a box on a grid, dimension lines, a crosshair on its corner
      tervrajz(D, r, a, b, t, e) {
        const g = D.g, S = r * .62, ax = .42, ay = -.65 + Math.sin(t * .25 * (.5 + e)) * .3; korong(0, 0, r * 1.4, b, .2);
        for (let i = -3; i <= 3; i++) { line(D, R3([i * .35, .62, -1.05], ax, ay), R3([i * .35, .62, 1.05], ax, ay), S, a, 1, .1); line(D, R3([-1.05, .62, i * .35], ax, ay), R3([1.05, .62, i * .35], ax, ay), S, a, 1, .1); }
        mesh(D, CUBE_V.map(([x, y, z]) => [x * .8, y * .55 + .07, z * .55]), CUBE_F, ax, ay, S, a, b, { front: .22, back: .08, edge: .9, stroke: a, lw: Math.max(.8, r * .02) });
        const dim = (p, q, off) => { const P = R3(p.map((v, i) => v + off[i]), ax, ay), Q = R3(q.map((v, i) => v + off[i]), ax, ay); line(D, P, Q, S, '#ffffff', 1, .55);
          const dx = Q[0] - P[0], dy = Q[1] - P[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * .1, ny = dx / L * .1; for (const E of [P, Q]) line(D, [E[0] - nx, E[1] - ny], [E[0] + nx, E[1] + ny], S, '#ffffff', 1, .55); };
        dim([-.8, .62, .55], [.8, .62, .55], [0, .12, .12]); dim([-.8, -.48, .55], [-.8, .62, .55], [-.14, 0, .08]);
        const c = R3([.8, -.48, .55], ax, ay), pu = .5 + .5 * Math.sin(t * 3), x = c[0] * S, y = c[1] * S;
        g.strokeStyle = a; g.lineWidth = 1; g.globalAlpha = D.A * (.4 + .5 * pu); g.beginPath(); g.moveTo(x - r * .12, y); g.lineTo(x + r * .12, y); g.moveTo(x, y - r * .12); g.lineTo(x, y + r * .12); g.stroke(); g.globalAlpha = 1; korong(x, y, r * .07, '#ffffff', .5 + .4 * pu);
      },
      // map / geodata: a globe with meridians, a track walked on it, a pin at its end
      foldgomb(D, r, a, b, t, e, G) {
        const g = D.g, R = r * .62, ax = .35, ay = t * .2 * (.5 + e); korong(0, 0, r * 1.45, b, .26);
        SO(); g.globalAlpha = D.A; const gr = g.createRadialGradient(-R * .35, -R * .4, 0, 0, 0, R); gr.addColorStop(0, mix(b, '#ffffff', .35)); gr.addColorStop(.5, mix(b, '#000000', .45)); gr.addColorStop(1, mix(b, '#000000', .85));
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.globalAlpha = 1; LI();
        const front = pts => { g.beginPath(); let on = false; for (const p of pts) { if (p[2] > 0) { on ? g.lineTo(p[0] * R, p[1] * R) : g.moveTo(p[0] * R, p[1] * R); on = true; } else on = false; } g.stroke(); };
        g.strokeStyle = a; g.lineWidth = Math.max(.6, r * .012); g.globalAlpha = D.A * .35;
        for (let m = 0; m < 6; m++) { const pts = []; for (let i = 0; i <= 32; i++) { const an = i / 32 * TAU; pts.push(R3(R3([Math.cos(an), Math.sin(an), 0], 0, m / 6 * Math.PI), ax, ay)); } front(pts); }
        for (let l = 1; l < 5; l++) { const y = -1 + l * .4, q = Math.sqrt(1 - y * y), pts = []; for (let i = 0; i <= 32; i++) { const an = i / 32 * TAU; pts.push(R3([Math.cos(an) * q, y, Math.sin(an) * q], ax, ay)); } front(pts); }
        const T = G.track.map(p => R3(p, ax, ay)); g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1, r * .025); g.globalAlpha = D.A * .85; front(T); g.globalAlpha = 1;
        const h = T[Math.floor((t * 6) % T.length)]; if (h[2] > 0) korong(h[0] * R, h[1] * R, r * .08, a, .9); const end = T[T.length - 1]; if (end[2] > 0) korong(end[0] * R, end[1] * R, r * .12, '#ffffff', .8);
        g.globalAlpha = D.A * .5; g.strokeStyle = a; g.lineWidth = R * .06; g.beginPath(); g.arc(0, 0, R * 1.02, 3.4, 5.6); g.stroke(); g.globalAlpha = 1;
      },
      // message / contact: an envelope whose flap opens, the letter rising out of it
      level(D, r, a, b, t, e) {
        const g = D.g, S = r * .85, w = .72, h = .46, P = v => R3(v, .18, Math.sin(t * .4) * .55); korong(0, 0, r * 1.4, b, .24);
        const op = .25 + 2.3 * (.5 + .5 * Math.sin(t * .6 * (.5 + e))), rise = Math.max(0, op - 1.3) * .45;
        const back = [[-w, -h, 0], [w, -h, 0], [w, h, 0], [-w, h, 0]].map(P), tip = P([0, -h + Math.cos(op) * h, Math.sin(op) * h]), flap = [P([-w, -h, .03]), P([w, -h, .03]), tip];
        const letter = [[-w * .82, -h * .85 - rise, .01], [w * .82, -h * .85 - rise, .01], [w * .82, h * .5 - rise, .01], [-w * .82, h * .5 - rise, .01]].map(P);
        sheet(D, back, S, mix(b, '#000000', .3), b, .7, .4);
        if (op > 1.57) sheet(D, flap, S, a, b, .55, .5);
        sheet(D, letter, S, '#fff4ea', mix(a, '#ffffff', .5), .85, .3);
        for (let i = 0; i < 3; i++) line(D, quadAt(letter, .12, .2 + i * .18), quadAt(letter, .88 - i * .15, .2 + i * .18), S, b, Math.max(.6, r * .016), .5);
        sheet(D, [[-w, h, .02], [w, h, .02], [w, -h * .12, .02], [0, h * .3, .02], [-w, -h * .12, .02]].map(P), S, a, b, .85, .5);
        if (op <= 1.57) sheet(D, flap, S, mix(a, '#ffffff', .15), b, .9, .5);
        korong(tip[0] * S, tip[1] * S, r * .11, mix(a, '#ff4f7b', .4), .9); korong(tip[0] * S, tip[1] * S, r * .05, '#ffffff', .8); void g;
      },
      // calendar: a dial of days, today lit, a hand going round
      napora(D, r, a, b, t, e) {
        const g = D.g, R = r * .68, sw = Math.cos(Math.sin(t * .3) * .5), sp = .5 + e; korong(0, 0, r * 1.45, b, .24);
        g.save(); g.scale(sw, 1); SO(); g.globalAlpha = D.A;
        const gr = g.createRadialGradient(-R * .3, -R * .35, 0, 0, 0, R); gr.addColorStop(0, mix(b, '#ffffff', .25)); gr.addColorStop(1, mix(b, '#000000', .75));
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.strokeStyle = a; g.lineWidth = R * .06; g.globalAlpha = D.A * .9; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
        g.strokeStyle = '#ffffff'; for (let i = 0; i < 12; i++) { const an = i / 12 * TAU; g.lineWidth = i % 3 ? 1 : 2; g.globalAlpha = D.A * (i % 3 ? .4 : .8); g.beginPath(); g.moveTo(Math.cos(an) * R * .78, Math.sin(an) * R * .78); g.lineTo(Math.cos(an) * R * .9, Math.sin(an) * R * .9); g.stroke(); }
        g.globalAlpha = 1; LI();
        const today = Math.floor((t * .25 * sp) % 31); for (let d = 0; d < 31; d++) { const an = d / 31 * TAU - Math.PI / 2, on = d === today; korong(Math.cos(an) * R * .62, Math.sin(an) * R * .62, R * (on ? .09 : .035), on ? '#ffffff' : a, on ? .95 : .45); }
        const hand = t * .5 * sp - Math.PI / 2; SO(); g.strokeStyle = mix(a, '#ffffff', .5); g.lineWidth = Math.max(1, r * .03); g.lineCap = 'round'; g.globalAlpha = D.A; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(hand) * R * .5, Math.sin(hand) * R * .5); g.stroke(); g.lineCap = 'butt'; g.globalAlpha = 1; LI();
        korong(0, 0, R * .12, '#ffffff', .8); g.restore(); korong(-R * .35 * sw, -R * .4, R * .18, '#ffffff', .3);
      },
      // scientific data: a point cloud (a helix of samples) on three axes
      pontfelho(D, r, a, b, t, e, G) {
        const g = D.g, S = r * .85, ax = .35, ay = t * .25 * (.5 + e); korong(0, 0, r * 1.4, b, .22);
        for (const [v, c] of [[[1, 0, 0], a], [[0, -1, 0], b], [[0, 0, 1], '#ffffff']]) { const o = R3([-.8, .9, -.8], ax, ay), q = R3([-.8 + v[0] * .7, .9 + v[1] * .7, -.8 + v[2] * .7], ax, ay); line(D, o, q, S, c, 1, .5); korong(q[0] * S, q[1] * S, r * .04, c, .7); }
        for (const p of G.pts) { const q = R3([p[0], p[1] + Math.sin(t + p[3] * 6) * .02, p[2]], ax, ay), near = (q[2] + 1) / 2;
          if (p[3] > .94) korong(q[0] * S, q[1] * S, r * .06, '#ffffff', .6 * near + .2); else { g.globalAlpha = D.A * (.3 + .6 * near); g.fillStyle = p[3] < .5 ? a : b; g.fillRect(q[0] * S - .9, q[1] * S - .9, 1.8, 1.8); } }
        g.globalAlpha = 1;
      },
      // key / certificate: a hexagonal seal with a keyhole, a ring of runes turning
      pecset(D, r, a, b, t, e) {
        const g = D.g, R = r * .58, sw = Math.cos(Math.sin(t * .35) * .6); korong(0, 0, r * 1.5, b, .26);
        g.save(); g.rotate(t * .3 * (.5 + e)); g.lineWidth = Math.max(1, r * .03);
        for (let i = 0; i < 24; i++) { const an = i / 24 * TAU; g.strokeStyle = i % 2 ? a : b; g.globalAlpha = D.A * (.35 + .35 * Math.sin(t * 2 + i)); g.beginPath(); g.arc(0, 0, R * 1.4, an, an + (i % 3 ? .08 : .16)); g.stroke(); }
        g.restore(); g.globalAlpha = 1;
        g.save(); g.scale(sw, 1); SO(); g.globalAlpha = D.A; g.beginPath(); for (let i = 0; i < 6; i++) { const an = i / 6 * TAU - Math.PI / 2; g.lineTo(Math.cos(an) * R, Math.sin(an) * R); } g.closePath();
        const gr = g.createLinearGradient(-R, -R, R, R); gr.addColorStop(0, mix(a, '#ffffff', .5)); gr.addColorStop(.45, a); gr.addColorStop(1, mix(b, '#000000', .5)); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.2; g.stroke();
        g.fillStyle = '#06050d'; g.beginPath(); g.arc(0, -R * .15, R * .2, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-R * .09, -R * .08); g.lineTo(R * .09, -R * .08); g.lineTo(R * .15, R * .42); g.lineTo(-R * .15, R * .42); g.closePath(); g.fill();
        g.restore(); g.globalAlpha = 1; LI(); const pu = .5 + .5 * Math.sin(t * 2.4); korong(0, 0, R * .35, a, .25 + .3 * pu); korong(-R * .4 * sw, -R * .45, R * .2, '#ffffff', .4);
      },
      // link / shortcut: a portal of rings falling inward, sparks drawn in
      kapu(D, r, a, b, t, e) {
        const g = D.g, R = r * .85, sp = .5 + e; korong(0, 0, r * 1.5, b, .3);
        for (let k = 0; k < 9; k++) { const f = ((k / 9) + t * .18 * sp) % 1, rr = R * (1 - f); g.strokeStyle = mix(a, b, f); g.globalAlpha = D.A * Math.sin(f * Math.PI) * .7; g.lineWidth = Math.max(.8, r * .03 * (1 - f) + .6); g.beginPath(); g.ellipse(0, 0, Math.max(.1, rr), Math.max(.1, rr * .42), Math.sin(t * .2) * .3 + f * .8, 0, TAU); g.stroke(); }
        g.globalAlpha = 1;
        for (let i = 0; i < 24; i++) { const f = ((i / 24) + t * .12 * sp) % 1, an = i * 2.4 + f * 5, d = R * (1 - f); korong(Math.cos(an) * d, Math.sin(an) * d * .42, r * .04 * (1 - f) + 1, i % 2 ? a : '#ffffff', .8 * Math.sin(f * Math.PI)); }
        korong(0, 0, r * .4, a, .55); korong(0, 0, r * .14, '#ffffff', .95);
      },
      // diagram / mind map: a constellation, stars joined nearest-first
      csillagkep(D, r, a, b, t, e, G) {
        const g = D.g, S = r * .9, ax = .3, ay = t * .15 * (.5 + e); korong(0, 0, r * 1.4, b, .2);
        const P = G.s.map(p => R3(p, ax, ay)); g.lineWidth = Math.max(.6, r * .015);
        for (const [i, j] of G.e) { const p = P[i], q = P[j], gr = g.createLinearGradient(p[0] * S, p[1] * S, q[0] * S, q[1] * S); gr.addColorStop(0, a); gr.addColorStop(1, b); g.strokeStyle = gr; g.globalAlpha = D.A * .45; g.beginPath(); g.moveTo(p[0] * S, p[1] * S); g.lineTo(q[0] * S, q[1] * S); g.stroke(); }
        g.globalAlpha = 1;
        P.forEach((p, i) => { const tw = .6 + .4 * Math.sin(t * (1.3 + i * .3) + i * 7), x = p[0] * S, y = p[1] * S, m = r * (i ? .05 : .08); korong(x, y, m * 3, i % 2 ? a : b, .45 * tw);
          g.globalAlpha = D.A * .6 * tw; g.fillStyle = '#ffffff'; g.fillRect(x - m * 2.4, y - .5, m * 4.8, 1); g.fillRect(x - .5, y - m * 2.4, 1, m * 4.8); g.globalAlpha = 1; korong(x, y, m, '#ffffff', .95); });
      },
      // design file: layers spreading apart and closing, a shape on each
      retegek(D, r, a, b, t, e) {
        const S = r * .8, ax = .95, ay = t * .2 * (.5 + e) + .6, s = .14 + .1 * (.5 + .5 * Math.sin(t * .6)); korong(0, 0, r * 1.4, b, .22);
        const L = [0, 1, 2, 3].map(k => { const y = (1.5 - k) * s, P = [[-.7, y, -.5], [.7, y, -.5], [.7, y, .5], [-.7, y, .5]].map(p => R3(p, ax, ay)); return { k, P, z: (P[0][2] + P[2][2]) / 2 }; }).sort((p, q) => p.z - q.z);
        for (const o of L) { sheet(D, o.P, S, mix(a, b, o.k / 3), '#14121f', .42, .6); const c = quadAt(o.P, .35 + .1 * o.k, .4 + .08 * o.k); korong(c[0] * S, c[1] * S, r * (.1 + .03 * o.k), o.k === 3 ? '#ffffff' : mix(a, b, o.k / 3), .7); }
      },
      // unknown / temporary: a mist that has not taken a shape yet
      kod(D, r, a, b, t, e, G) {
        korong(0, 0, r * 1.2, b, .18);
        for (const w of G.w) { const an = t * w[2] * .3 * (.5 + e) + w[3]; korong(Math.cos(an) * w[0] * r, Math.sin(an * 1.3) * w[1] * r, r * w[4], w[5] ? a : '#a39fc4', .16 + .08 * Math.sin(t + w[3])); }
        korong(0, 0, r * .3, a, .25);
      },
      // folder: a cluster of small bodies orbiting a common centre
      halmaz(D, r, a, b, t, e, G) {
        const g = D.g; korong(0, 0, r * 1.4, b, .22); korong(0, 0, r * .3, a, .3);
        const O = G.o.map(o => { const an = o.a + t * o.v * (.5 + e); return { q: R3([Math.cos(an) * o.d, Math.sin(an * 2 + o.a) * .08, Math.sin(an) * o.d], .4 + o.i, 0), o }; }).sort((p, q) => p.q[2] - q.q[2]);
        for (const { q, o } of O) { const c = [a, b, mix(a, b, .5), '#ffffff'][o.c]; korong(q[0] * r, q[1] * r, r * o.s * 2.2, c, .3 * (q[2] > 0 ? 1 : .5)); SO(); g.globalAlpha = D.A * (q[2] > 0 ? 1 : .6); golyo(q[0] * r, q[1] * r, r * o.s, c); g.globalAlpha = 1; LI(); }
      },
    };

    const LABELS = {
      tekercs: 'tekercs', kodex: 'kódex', racs: 'rács', lapsor: 'lapsor', prizma: 'prizma', gorbe: 'görbe', lencse: 'lencse',
      rezges: 'rezgés', kotta: 'kotta', filmszalag: 'filmszalag', zarojel: 'zárójel', csova: 'csóva', halo: 'háló',
      kockafurt: 'kockafürt', henger: 'henger', gubo: 'gubó', reaktor: 'reaktor', lemez: 'lemez', glifa: 'glifa',
      drotvaz: 'drótváz', tervrajz: 'tervrajz', foldgomb: 'földgömb', level: 'levél', napora: 'napóra', pontfelho: 'pontfelhő',
      pecset: 'pecsét', kapu: 'kapu', csillagkep: 'csillagkép', retegek: 'rétegek', kod: 'köd', halmaz: 'halmaz',
    };
    return { RAJZ, GEOM, LABELS };
  }

  const NAMES = ['tekercs', 'kodex', 'racs', 'lapsor', 'prizma', 'gorbe', 'lencse', 'rezges', 'kotta', 'filmszalag', 'zarojel', 'csova', 'halo',
    'kockafurt', 'henger', 'gubo', 'reaktor', 'lemez', 'glifa', 'drotvaz', 'tervrajz', 'foldgomb', 'level', 'napora', 'pontfelho', 'pecset', 'kapu',
    'csillagkep', 'retegek', 'kod', 'halmaz'];

  // the Tér's body-plugin interface: geometry(rnd, T, idea) once per idea, draw(D, r, a, b, t, e, G) each frame
  function install(App) {
    const { RAJZ, GEOM, LABELS } = make(App.draw);
    for (const k of NAMES) {
      App.bodies.register('ft-' + k, {
        label: LABELS[k], family: 'filetype',
        geometry: (rr, T, idea) => (GEOM[k] ? GEOM[k](rr, T, idea) : {}),
        draw: (D, r, a, b, t, e, G) => RAJZ[k](D, r, a, b, t, e, G),
      });
    }
  }

  if (typeof module === 'object' && module.exports) module.exports = { make, NAMES, install };
  else if (root.OtletterApp && root.OtletterApp.draw && root.OtletterApp.bodies) install(root.OtletterApp);
})(typeof globalThis !== 'undefined' ? globalThis : this);
