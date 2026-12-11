#!/usr/bin/env node
/* Nooro Access Points -> meshes for Unreal (P2).
 * The pillars, clusters and reaching arms of index.html (clusterF, pinfo, axOff, radAt, thought, arm), laid out
 * over the Landscape exactly as the page lays them out, and each pillar's distance field turned into a mesh
 * (surface nets on a 0.5 m grid). Keep the ported functions in step with index.html.
 *
 * Axes as make-heightmap.js: Nooro x right, y up, -z forward; UE X = -z, UE Y = x, UE Z = y; 1 unit = 1 m = 100 cm.
 * Left out, as in the plan: seepage (rings, swellings, shards: uI[3] = 0), the chroma-sand life stages (uPa/uPb).
 * The crowns (cohesion > .72) are not in the pillar meshes: they are two shared shapes, written here as well.
 *
 * Usage: node make-pillars.js [outDir=out/pillars] [step_m=0.5] [only=<index>] [--layout pillar-layout.json]
 *   --layout: the hashes as a browser's GPU computes them (pillar-layout.html); without it, float32 emulation,
 *   which differs from any GPU on part of the cells (see h21 below).
 * Writes <outDir>/pillars.json (manifest) and one .bin per mesh:
 *   uint32 nv, uint32 nt, float32 pos[nv*3] (UE cm, local to the actor), float32 nrm[nv*3],
 *   float32 col[nv*4] (RGBA), float32 uv[nv*2], uint32 tri[nt*3]
 */
const fs = require('fs'), path = require('path');
const li = process.argv.indexOf('--layout');
const LAYOUT_FILE = li > 0 ? process.argv[li + 1] : null;
const args = process.argv.slice(2).filter((a, i, all) => a !== '--layout' && all[i - 1] !== '--layout');
const outDir = path.resolve(args[0] || path.join(__dirname, 'out', 'pillars'));
const H_STEP = +(args[1] || 0.5);
const ONLY = args[2] !== undefined ? +args[2] : -1;
let LAYOUT = null;
if (LAYOUT_FILE) {   // a clean JSON, or Edge's --dump-dom output with "LAYOUT {...}" in it
  const t = fs.readFileSync(LAYOUT_FILE, 'utf8'), m = t.match(/LAYOUT (\{.*?\})<\/pre>/s);
  const L = JSON.parse(m ? m[1].replace(/&quot;/g, '"') : t);
  LAYOUT = { renderer: L.renderer, cell: new Map(L.cells.map(c => [c[0] + ',' + c[1], c])) };
}

/* ---------- the page's helpers ---------- */
const f32 = Math.fround, S = Math.sin, C = Math.cos, A = Math.abs, sqrt = Math.sqrt;
const fract = x => x - Math.floor(x);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// h21 in IEEE float32 steps, so the layout matches the page. Its argument must be formed in float32 too (fa below):
// checked 2026-12-11 against the page's own GLSL run in headless Edge: SwiftShader (strict IEEE) agrees on all
// 900 cells; the laptop's AMD 740M differs on 164 hashes but moves about one pillar. h21 is chaotic: forming
// id + .13 in double and rounding after gave another layout on 50 of the Landscape's cells.
const ff = x => f32(x - Math.floor(x));
const fa = (a, b) => f32(f32(a) + f32(b));             // a float32 addition (GLSL id + const)
const fm = (a, b) => f32(f32(a) * f32(b));
function h21(x, y) {
  let px = ff(f32(f32(x) * f32(123.34))), py = ff(f32(f32(y) * f32(456.21)));
  const d = f32(f32(px * f32(px + f32(45.32))) + f32(py * f32(py + f32(45.32))));
  px = f32(px + d); py = f32(py + d);
  return ff(f32(px * py));
}
const rot = (a, x, y) => { const c = C(a), s = S(a); return [c * x + s * y, -s * x + c * y]; }; // mat2(c,-s,s,c)*v
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return mix(b, a, h) - k * h * (1 - h); };
const gmod = (x, y) => x - y * Math.floor(x / y);
const len2 = (x, y) => sqrt(x * x + y * y);
const CELL = 170;
const pathX = z => 60 * S(z * .0021) + 25 * S(z * .0057 + 1);
function dunes0(x, z) {
  const qx = x * .011, qz = z * .011; const wx = qx + .55 * S(qz * 1.3 + 1.7), wz = qz + .55 * S(qx * 1.1 + .4);
  const a = 1 - A(S(wx * .9 + wz * .42)), b = 1 - A(S(wx * 1.7 - wz * .95 + 2.1)), c = S(wx * .37 + wz * .21 + .5);
  return 18 * a ** 1.6 + 7 * b ** 1.6 + 10 * c;
}
function clusterF(x, z) {
  const v = S(x * .0029 + 1.3) * S(z * .0024 + .4) + .6 * S(x * .0061 - z * .0049 + 2.2);
  return sstep(.5, 1.05, v);
}
function pinfo(ix, iz) {
  const G = LAYOUT && LAYOUT.cell.get(ix + ',' + iz);
  const hx = G ? G[3] : h21(fa(ix, .13), fa(iz, .13)), hy = G ? G[4] : h21(fa(ix, 5.71), fa(iz, 5.71));
  const P = { ix, iz };
  P.cx = (ix + .5) * CELL + (hx - .5) * CELL * .3; P.cz = (iz + .5) * CELL + (hy - .5) * CELL * .3;
  P.sd = G ? G[2] : h21(fa(ix, 11.9), fa(iz, 11.9));
  P.e = G ? [G[5], G[6]] : null;
  P.cf = clusterF(P.cx, P.cz);
  P.coh = clamp(mix(.3, .92, P.cf) + (fract(P.sd * 13.7) - .5) * .22, 0, 1);
  P.H = mix(40, 120, P.coh) * (.7 + .6 * fract(P.sd * 7.13)) * (1 + P.cf * 1.3);
  P.on = fract(P.sd * 3.71) < mix(.06, .7, P.cf) && A(P.cx - pathX(P.cz)) > 70;
  return P;
}
function axOff(P, y) {
  const t = clamp(y / P.H, 0, 1), k = 22 * (1 - P.coh * .6) * fract(P.sd * 5.3) * t * t, w = (1 - P.coh) * 5;
  return [C(P.sd * 40) * k + S(y * .05 + P.sd * 9) * w, S(P.sd * 40) * k + C(y * .043 + P.sd * 3) * w];
}
function radAt(P, y) {
  const t = clamp(y / P.H, 0, 1);
  return mix(6, 16, P.coh) * (.75 + .5 * fract(P.sd * 17.3)) * mix(1, .08, Math.pow(t, mix(.45, 1.4, fract(P.sd * 29.1))));
}
/* thought() without seepage and without the crown; q is local to (c.x, -14, c.y). Returns [d, part]. */
function thought(qx, qy, qz, P) {
  let part = 0;
  const bnd = Math.max(len2(qx, qz) - 78, qy - P.H - 40); if (bnd > 4) return [bnd, 0];
  const H = P.H, y = qy, coh = P.coh, sd = P.sd;
  const h1 = fract(sd * 17.3), h2 = fract(sd * 29.1), h3 = fract(sd * 41.7), h4 = fract(sd * 53.9), h5 = fract(sd * 67.3);
  const ao = axOff(P, y); const x0 = qx - ao[0], z0 = qz - ao[1];
  let R = radAt(P, y);
  const segL = mix(8, 28, h3), sf = fract(y / segL);
  if (h4 > .45) R *= .74 + .26 * sstep(0, .14, sf) * sstep(1, .8, sf);
  const tw = y * (h5 - .5) * .09 + sd * 30;
  const r2 = rot(tw, x0, z0);
  const lobes = 1 + Math.floor(h1 * 5);
  const an = Math.atan2(r2[1], r2[0]), rr = len2(r2[0], r2[1]);
  const nn = Math.max(lobes + 1, 3), pa = 6.2832 / nn;
  const lob = R * (.72 + .2 * C(lobes * an));
  const poly = R * .8 * C(pa * .5) / C(gmod(an, pa) - pa * .5);
  let d = rr - (h3 > .5 ? poly : lob);
  d += (1 - coh) * R * .35 * S(an + y * .07 + sd * 7);
  const ns = Math.floor(h2 * 4);
  if (ns > .5) {
    const sec = 6.2832 / ns; const s2 = rot(tw * 1.8 + y * .02, x0, z0);
    const a2 = gmod(Math.atan2(s2[1], s2[0]) + sec * .5, sec) - sec * .5, l2 = len2(s2[0], s2[1]);
    const d2x = C(a2) * l2 - R, d2y = S(a2) * l2;
    let st = len2(d2x, d2y) - R * .2;
    if (coh > .7) {
      const s3 = rot(tw * 3.3 + y * .05, d2x, d2y);
      const a3 = gmod(Math.atan2(s3[1], s3[0]) + 1.0472, 2.0944) - 1.0472, l3 = len2(s3[0], s3[1]);
      st = Math.min(st, len2(C(a3) * l3 - R * .34, S(a3) * l3) - R * .06);
    }
    if (st < d) part = 1;
    d = smin(d, st, R * .12);
  }
  const gap = 1 - coh;
  if (gap > .35) { const L2 = segL * 2.3, gy = fract(y / L2 + sd), w = (gap - .35) * .5; d = Math.max(d, -(A(gy - w * .5) - w * .5) * L2); }
  d += gap * 1.1 * S(qx * .9) * S(qy * .7) * S(qz * .8);
  d = Math.max(d, y - H);
  return [d * .5, part];
}

/* ---------- layout over the Landscape ---------- */
const LX = [-2016, 2016], LZ = [-5282, -1250], EDGE = 20;
const cells = {};
for (let ix = Math.floor(LX[0] / CELL) - 1; ix <= Math.ceil(LX[1] / CELL); ix++)
  for (let iz = Math.floor(LZ[0] / CELL) - 1; iz <= Math.ceil(LZ[1] / CELL); iz++) cells[ix + ',' + iz] = pinfo(ix, iz);
const inLand = P => P.cx > LX[0] + EDGE && P.cx < LX[1] - EDGE && P.cz > LZ[0] + EDGE && P.cz < LZ[1] - EDGE;
const pillars = Object.values(cells).filter(P => P.on && inLand(P)).sort((a, b) => a.iz - b.iz || a.ix - b.ix);

/* ---------- surface nets ---------- */
function meshPillar(P) {
  const h = H_STEP, CS = 4 * h;                     // coarse cells of 4 x 4 x 4 fine cells
  // horizontal bound: the widest the form gets at any height, generously
  let rb = 0; for (let y = 0; y <= P.H; y += 1) { const o = axOff(P, y); rb = Math.max(rb, len2(o[0], o[1]) + radAt(P, y) * 1.9 + 4); }
  rb = Math.min(78, rb);
  // bottom: 3 m under the lowest ground around the pillar (q.y = y + 14)
  let gmin = 1e9; for (let r = 0; r <= rb; r += 4) for (let a = 0; a < 6.2832; a += .3) gmin = Math.min(gmin, dunes0(P.cx + r * C(a), P.cz + r * S(a)));
  const yMin = gmin + 14 - 3, yMax = P.H + 1;
  const sdf = (x, y, z) => { const r = thought(x, y, z, P); return [Math.max(r[0], (yMin - y) * .5), r[1]]; };
  const x0 = -rb - CS, z0 = -rb - CS, y0 = yMin - CS;
  const NCx = Math.ceil((2 * rb + 2 * CS) / CS), NCz = NCx, NCy = Math.ceil((yMax - y0 + CS) / CS);
  // coarse samples
  const cv = new Float32Array((NCx + 1) * (NCz + 1) * (NCy + 1));
  const ci = (I, J, K) => I + (NCx + 1) * (J + (NCz + 1) * K);
  for (let K = 0; K <= NCy; K++) for (let J = 0; J <= NCz; J++) for (let I = 0; I <= NCx; I++)
    cv[ci(I, J, K)] = sdf(x0 + I * CS, y0 + K * CS, z0 + J * CS)[0];
  // coarse cells near the surface
  const keep = new Uint8Array(NCx * NCz * NCy), TH = CS * .9 + .5;
  for (let K = 0; K < NCy; K++) for (let J = 0; J < NCz; J++) for (let I = 0; I < NCx; I++) {
    let mn = 1e9, mx = -1e9;
    for (let c = 0; c < 8; c++) { const v = cv[ci(I + (c & 1), J + (c >> 1 & 1), K + (c >> 2))]; mn = Math.min(mn, v); mx = Math.max(mx, v); }
    if (mn < TH && mx > -TH) keep[I + NCx * (J + NCz * K)] = 1;
  }
  const NX = NCx * 4, NZ = NCz * 4, NY = NCy * 4;
  const kept = (I, J, K) => I >= 0 && J >= 0 && K >= 0 && I < NCx && J < NCz && K < NCy && keep[I + NCx * (J + NCz * K)];
  const needs = (i, j, k) => { // a fine point lies in a kept coarse cell (including the cells it borders)
    const I = Math.floor(i / 4), J = Math.floor(j / 4), K = Math.floor(k / 4);
    const bi = i % 4 === 0 ? [I - 1, I] : [I], bj = j % 4 === 0 ? [J - 1, J] : [J], bk = k % 4 === 0 ? [K - 1, K] : [K];
    for (const a of bi) for (const b of bj) for (const c of bk) if (kept(a, b, c)) return true;
    return false;
  };
  const coarseSign = (i, j, k) => cv[ci(Math.round(i / 4), Math.round(j / 4), Math.round(k / 4))] < 0 ? -1e3 : 1e3;
  const layer = k => { const L = new Float32Array((NX + 1) * (NZ + 1)); const y = y0 + k * h;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++)
      L[i + (NX + 1) * j] = needs(i, j, k) ? sdf(x0 + i * h, y, z0 + j * h)[0] : coarseSign(i, j, k);
    return L; };
  const pos = [], nrm = [], col = [], tri = [];
  const vertexAt = (x, y, z) => {
    const e = .05, g = [sdf(x + e, y, z)[0] - sdf(x - e, y, z)[0], sdf(x, y + e, z)[0] - sdf(x, y - e, z)[0], sdf(x, y, z + e)[0] - sdf(x, y, z - e)[0]];
    const gl = Math.hypot(...g) || 1, part = sdf(x, y, z)[1];
    // GL local -> UE local, centimetres
    pos.push(-z * 100, x * 100, y * 100); nrm.push(-g[2] / gl, g[0] / gl, g[1] / gl);
    col.push(part === 1 ? 1 : 0, P.coh, P.sd, 1);
    return pos.length / 3 - 1;
  };
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  let Lk = layer(0), Lk1 = layer(1), cellPrev = new Int32Array(NX * NZ).fill(-1);
  for (let k = 0; k < NY; k++) {
    const cellCur = new Int32Array(NX * NZ).fill(-1), y = y0 + k * h;
    const val = (L, i, j) => L[i + (NX + 1) * j];
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const v = [val(Lk, i, j), val(Lk, i + 1, j), val(Lk, i, j + 1), val(Lk, i + 1, j + 1), val(Lk1, i, j), val(Lk1, i + 1, j), val(Lk1, i, j + 1), val(Lk1, i + 1, j + 1)];
      let mask = 0; for (let c = 0; c < 8; c++) if (v[c] < 0) mask |= 1 << c;
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (const [a, b] of EDGES) {
        if ((v[a] < 0) === (v[b] < 0)) continue;
        const t = v[a] / (v[a] - v[b]);
        const ax = a & 1, az = a >> 1 & 1, ay = a >> 2, bx = b & 1, bz = b >> 1 & 1, by = b >> 2;
        sx += ax + (bx - ax) * t; sz += az + (bz - az) * t; sy += ay + (by - ay) * t; n++;
      }
      cellCur[i + NX * j] = vertexAt(x0 + (i + sx / n) * h, y + (sy / n) * h, z0 + (j + sz / n) * h);
    }
    // quads: vertical edges of value layer k (cells of layer k), horizontal edges of layer k (cell layers k-1, k)
    const quad = (a, b, c, d, inside0) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (inside0) tri.push(a, b, c, a, c, d); else tri.push(a, c, b, a, d, c); };
    const cc = (arr, i, j) => (i < 0 || j < 0 || i >= NX || j >= NZ) ? -1 : arr[i + NX * j];
    for (let j = 1; j < NZ; j++) for (let i = 1; i < NX; i++) {
      const a = val(Lk, i, j), b = val(Lk1, i, j);           // vertical edge (i,j) k -> k+1: cells (i-1..i, j-1..j, k)
      if ((a < 0) !== (b < 0)) quad(cc(cellCur, i - 1, j - 1), cc(cellCur, i, j - 1), cc(cellCur, i, j), cc(cellCur, i - 1, j), a < 0);
    }
    if (k > 0) for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const a = val(Lk, i, j);
      if (i < NX && j > 0 && j < NZ) { const b = val(Lk, i + 1, j);   // edge along x: cells (i, j-1..j, k-1..k)
        if ((a < 0) !== (b < 0)) quad(cc(cellPrev, i, j - 1), cc(cellPrev, i, j), cc(cellCur, i, j), cc(cellCur, i, j - 1), a < 0); }
      if (j < NZ && i > 0 && i < NX) { const b = val(Lk, i, j + 1);   // edge along z: cells (i-1..i, j, k-1..k)
        if ((a < 0) !== (b < 0)) quad(cc(cellPrev, i - 1, j), cc(cellCur, i - 1, j), cc(cellCur, i, j), cc(cellPrev, i, j), a < 0); }
    }
    cellPrev = cellCur; Lk = Lk1; if (k + 2 <= NY) Lk1 = layer(k + 2);
  }
  orient(pos, nrm, tri);
  return { pos, nrm, col, uv: new Array(pos.length / 3 * 2).fill(0), tri, rb, yMin };
}
/* wind each triangle so Unreal sees its outside: (v1-v0)x(v2-v0), in UE axes, points INTO the form (checked 2026-12-11) */
function orient(pos, nrm, tri) {
  let flipped = 0;
  for (let t = 0; t < tri.length; t += 3) {
    const [a, b, c] = [tri[t], tri[t + 1], tri[t + 2]];
    const ux = pos[3 * b] - pos[3 * a], uy = pos[3 * b + 1] - pos[3 * a + 1], uz = pos[3 * b + 2] - pos[3 * a + 2];
    const vx = pos[3 * c] - pos[3 * a], vy = pos[3 * c + 1] - pos[3 * a + 1], vz = pos[3 * c + 2] - pos[3 * a + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    const nx = nrm[3 * a] + nrm[3 * b] + nrm[3 * c], ny = nrm[3 * a + 1] + nrm[3 * b + 1] + nrm[3 * c + 1], nz = nrm[3 * a + 2] + nrm[3 * b + 2] + nrm[3 * c + 2];
    if (cx * nx + cy * ny + cz * nz > 0) { tri[t + 1] = c; tri[t + 2] = b; flipped++; }
  }
  return flipped;
}

/* ---------- arms ---------- */
function armsFor(A0) {
  const out = [];
  for (const [dx, dz, dir] of [[1, 0, 0], [0, 1, 1]]) {
    const B0 = cells[(A0.ix + dx) + ',' + (A0.iz + dz)];
    if (!B0 || !A0.on || !B0.on || Math.min(A0.coh, B0.coh) < .6) continue;
    const k = fm(dir, 7.1), e = A0.e ? A0.e[dir] : h21(fa(fa(fm(A0.ix, 1.37), k), 2.3), fa(fa(fm(A0.iz, 1.37), k), 2.3));
    if (e < .5) continue;
    const reach = e > .78 ? 1 : mix(.3, .75, (e - .5) / .28);
    const ya = A0.H * mix(.25, .6, fract(e * 7)), yb = B0.H * mix(.25, .6, fract(e * 11));
    const oa = axOff(A0, ya), ob = axOff(B0, yb);
    const a = [A0.cx + oa[0], ya - 14, A0.cz + oa[1]], b = [B0.cx + ob[0], yb - 14, B0.cz + ob[1]];
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (fract(e * 5) - .35) * 35, (a[2] + b[2]) / 2];
    out.push({ from: A0, to: B0, e, reach, a, m, b });
  }
  return out;
}
/* a tube along the quadratic curve a-m-b up to the arm's own reach; uv = (t along it 0..1, radius cm) */
function meshArm(R) {
  const bez = s => [0, 1, 2].map(k => mix(mix(R.a[k], R.m[k], s), mix(R.m[k], R.b[k], s), s));
  const r0 = 2.8, r2 = R.reach < .999 ? .5 : 2.2, rm = mix(r0, r2, .5);
  const rad = t => t < .5 ? mix(r0, rm, t * 2) : mix(rm, r2, t * 2 - 1);
  const NS = 64, NR = 14, pos = [], nrm = [], col = [], uv = [], tri = [];
  let prevN = null;
  const ring = [];
  for (let s = 0; s <= NS; s++) {
    const t = s / NS, p = bez(t * R.reach), q = bez(Math.min(1, t * R.reach + .001)), q0 = bez(Math.max(0, t * R.reach - .001));
    let T = [q[0] - q0[0], q[1] - q0[1], q[2] - q0[2]]; const tl = Math.hypot(...T); T = T.map(v => v / tl);
    let N = prevN || (A(T[1]) < .9 ? [0, 1, 0] : [1, 0, 0]);
    const dt = N[0] * T[0] + N[1] * T[1] + N[2] * T[2]; N = [N[0] - T[0] * dt, N[1] - T[1] * dt, N[2] - T[2] * dt];
    const nl = Math.hypot(...N); N = N.map(v => v / nl); prevN = N;
    const Bv = [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]];
    const r = rad(t), row = [];
    for (let k = 0; k < NR; k++) {
      const an = k / NR * 6.2832, d = [0, 1, 2].map(c => N[c] * C(an) + Bv[c] * S(an));
      const v = [p[0] + d[0] * r - R.a[0], p[1] + d[1] * r - R.a[1], p[2] + d[2] * r - R.a[2]];
      pos.push(-v[2] * 100, v[0] * 100, v[1] * 100); nrm.push(-d[2], d[0], d[1]); col.push(0, Math.min(R.from.coh, R.to.coh), R.e, 1); uv.push(t, r * 100);
      row.push(pos.length / 3 - 1);
    }
    ring.push({ row, p, T });
  }
  for (let s = 0; s < NS; s++) for (let k = 0; k < NR; k++) {
    const a = ring[s].row[k], b = ring[s].row[(k + 1) % NR], c = ring[s + 1].row[(k + 1) % NR], d = ring[s + 1].row[k];
    tri.push(a, b, c, a, c, d);
  }
  // caps: a centre vertex at each end (radius 0 in uv, so the reach shrink leaves it alone)
  for (const [s, sign] of [[0, -1], [NS, 1]]) {
    const { row, p, T } = ring[s], v = [p[0] + T[0] * sign * rad(s / NS) * .6 - R.a[0], p[1] + T[1] * sign * rad(s / NS) * .6 - R.a[1], p[2] + T[2] * sign * rad(s / NS) * .6 - R.a[2]];
    pos.push(-v[2] * 100, v[0] * 100, v[1] * 100); nrm.push(-T[2] * sign, T[0] * sign, T[1] * sign); col.push(0, Math.min(R.from.coh, R.to.coh), R.e, 1); uv.push(s / NS, 0);
    const ctr = pos.length / 3 - 1;
    for (let k = 0; k < NR; k++) tri.push(ctr, row[k], row[(k + 1) % NR]);
  }
  orient(pos, nrm, tri);
  return { pos, nrm, col, uv, tri };
}

/* ---------- crowns: an octahedron |x|+|y|+|z| = 6 or a torus (6, .8), tilted as the page tilts them ---------- */
function meshCrown(kind) {
  const pos = [], nrm = [], col = [], uv = [], tri = [];
  const put = (o, n) => { // o in the crown's frame (GL); untilt o.xy by .6, then GL -> UE cm
    const [x, y] = rot(-.6, o[0], o[1]), [nx, ny] = rot(-.6, n[0], n[1]);
    pos.push(-o[2] * 100, x * 100, y * 100); nrm.push(-n[2], nx, ny); col.push(0, 1, 0, 1); uv.push(0, 0); return pos.length / 3 - 1;
  };
  if (kind === 'octa') {
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const n = [sx, sy, sz].map(v => v / sqrt(3));
      tri.push(put([6 * sx, 0, 0], n), put([0, 6 * sy, 0], n), put([0, 0, 6 * sz], n));
    }
  } else {
    const NU = 64, NV = 16, id = (u, v) => u * NV + v;
    for (let u = 0; u < NU; u++) for (let v = 0; v < NV; v++) {
      const a = u / NU * 6.2832, b = v / NV * 6.2832, cr = [C(a), S(a)];
      const n = [cr[0] * C(b), S(b), cr[1] * C(b)];
      put([cr[0] * (6 + .8 * C(b)), .8 * S(b), cr[1] * (6 + .8 * C(b))], n);
    }
    for (let u = 0; u < NU; u++) for (let v = 0; v < NV; v++) {
      const a = id(u, v), b = id((u + 1) % NU, v), c = id((u + 1) % NU, (v + 1) % NV), d = id(u, (v + 1) % NV);
      tri.push(a, b, c, a, c, d);
    }
  }
  orient(pos, nrm, tri);
  return { pos, nrm, col, uv, tri };
}

/* Surface nets leave a few edges shared by four faces; Geometry Script's DynamicMesh refuses such triangles (holes).
   Give each triangle that would be an edge's third face its own copies of its vertices: same place, no crack. */
function unshare(m) {
  const E = new Map(), key = (a, b) => a < b ? a * 4294967296 + b : b * 4294967296 + a;
  let split = 0;
  for (let t = 0; t < m.tri.length; t += 3) {
    const v = [m.tri[t], m.tri[t + 1], m.tri[t + 2]];
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
    const ks = [key(v[0], v[1]), key(v[1], v[2]), key(v[2], v[0])];
    if (ks.some(k => (E.get(k) || 0) >= 2)) {
      for (let c = 0; c < 3; c++) {
        const s = v[c], n = m.pos.length / 3;
        m.pos.push(m.pos[3 * s], m.pos[3 * s + 1], m.pos[3 * s + 2]); m.nrm.push(m.nrm[3 * s], m.nrm[3 * s + 1], m.nrm[3 * s + 2]);
        m.col.push(m.col[4 * s], m.col[4 * s + 1], m.col[4 * s + 2], m.col[4 * s + 3]); m.uv.push(m.uv[2 * s], m.uv[2 * s + 1]);
        m.tri[t + c] = n;
      }
      split++;
    } else ks.forEach(k => E.set(k, (E.get(k) || 0) + 1));
  }
  m.tri = m.tri.filter((_, i, a) => { const t = i - i % 3; return a[t] !== a[t + 1] && a[t + 1] !== a[t + 2] && a[t] !== a[t + 2]; });
  return split;
}

/* ---------- write ---------- */
function writeBin(file, m) {
  m.split = unshare(m);
  const nv = m.pos.length / 3, nt = m.tri.length / 3;
  const buf = Buffer.alloc(8 + nv * (12 + 12 + 16 + 8) + nt * 12); let o = 0;
  buf.writeUInt32LE(nv, o); o += 4; buf.writeUInt32LE(nt, o); o += 4;
  for (const arr of [m.pos, m.nrm, m.col, m.uv]) for (const v of arr) { buf.writeFloatLE(v, o); o += 4; }
  for (const v of m.tri) { buf.writeUInt32LE(v, o); o += 4; }
  fs.writeFileSync(file, buf);
  return { nv, nt, split: m.split };
}
const ue = (x, y, z) => [+(-z * 100).toFixed(1), +(x * 100).toFixed(1), +(y * 100).toFixed(1)];
fs.mkdirSync(outDir, { recursive: true });
const man = { format: 'nooro-pillars', version: 1, source: 'nooro/index.html pinfo/thought/arm', stepMetres: H_STEP,
  hashes: LAYOUT ? 'GPU: ' + LAYOUT.renderer : 'float32 emulation',
  axes: 'UE X = -z, UE Y = x, UE Z = y; mesh positions are local to location_cm, in cm',
  vertexColour: 'R strand (1) or body (0), G cohesion, B seed', armUV: 'u = t along the arm (0..1 of its own reach), v = radius cm',
  pillars: [], arms: [], crowns: [] };
const t0 = Date.now();
pillars.forEach((P, n) => {
  const name = `SM_AP_${String(n).padStart(3, '0')}`;
  const rec = { name, cell: [P.ix, P.iz], location_cm: ue(P.cx, -14, P.cz), coh: +P.coh.toFixed(4), seed: +P.sd.toFixed(4),
    cluster: +P.cf.toFixed(3), height_m: +P.H.toFixed(1) };
  if (ONLY < 0 || ONLY === n) {
    const m = meshPillar(P); Object.assign(rec, writeBin(path.join(outDir, name + '.bin'), m), { radius_m: +m.rb.toFixed(1) });
    console.log(name, 'H', P.H.toFixed(0), 'coh', P.coh.toFixed(2), 'tris', rec.nt, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  }
  man.pillars.push(rec);
  if (P.coh > .72) {
    const at = axOff(P, P.H);
    man.crowns.push({ pillar: name, kind: fract(P.sd * 17.3) > .5 ? 'octa' : 'torus', location_cm: ue(P.cx + at[0], P.H + 20 - 14, P.cz + at[1]),
      yaw_deg: +((P.sd * 5) * 180 / Math.PI % 360).toFixed(2), phase: +(P.sd * 9).toFixed(3) });
  }
});
let na = 0;
for (const P of pillars) for (const R of armsFor(P)) {
  if (pillars.indexOf(R.to) < 0) continue;        // its neighbour stands off the Landscape
  const name = `SM_APArm_${String(na++).padStart(2, '0')}`;
  const rec = { name, from: man.pillars[pillars.indexOf(P)].name, to: (man.pillars[pillars.indexOf(R.to)] || {}).name || null,
    location_cm: ue(...R.a), reach: +R.reach.toFixed(3), arrives: R.reach > .999 };
  if (ONLY < 0) Object.assign(rec, writeBin(path.join(outDir, name + '.bin'), meshArm(R)));
  man.arms.push(rec);
}
if (ONLY < 0) for (const k of ['octa', 'torus']) man[`crown_${k}`] = writeBin(path.join(outDir, `SM_APCrown_${k}.bin`), meshCrown(k));
man.counts = { pillars: man.pillars.length, inClusters: pillars.filter(P => P.cf > .3).length, crowns: man.crowns.length, arms: man.arms.length };
fs.writeFileSync(path.join(outDir, 'pillars.json'), JSON.stringify(man, null, 1));
console.log('wrote', outDir, JSON.stringify(man.counts), ((Date.now() - t0) / 1000).toFixed(0) + 's');
