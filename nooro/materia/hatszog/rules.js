// Materia form 1: Hatszögmezők -> Kristályhegység (hexagon fields -> the crystal range).
//
// The ground is a Swift-Hohenberg field u: dU/dt = eps*u - (q0^2 + lap)^2 u + g*u^2 - u^3 (Swift & Hohenberg 1977,
// Phys. Rev. A 15, 319; the quadratic term favours hexagons: Cross & Hohenberg 1993, Rev. Mod. Phys. 65, 851).
// Where eps > 0 the flat ground is unstable and grows a hexagonal lattice of rises with one wavelength 2*pi/q0: the
// hexagon fields, basalt-column plains. Lodestones under the ground drive it: a magnet's field B, over the Rosensweig
// threshold B_c of a ferrofluid (Cowley & Rosensweig 1967; the formula from the Ferrit kit, rosensweig() below), raises
// eps, so the hexagons stand up into a range of crystal spikes; under the threshold the field adds nothing.
//
//   eps(x) = eps0 + kappa * clamp(B(x)/B_c - 1, 0, 2)          (the drive; eps0 is the bare ground's own)
//   g(x)   = g0 + gHex * sqrt(max(eps(x) - eps0, 0))           (keeps hexagons stable as eps grows: they need
//                                                                 eps < 16 g^2 / 15 for the hexagon branch)
//
// The step is local, so it runs on any gluing of the shared grid (core/grid.js): the biharmonic term is two passes of
// the five-point Laplacian through the neighbour table, explicit Euler with a small dt (stable for dt < 2 / max
// |eps - (q0^2 - 8/dx^2)^2|). The Ferrit kit's spectral step (FFT, semi-implicit) needs a torus; it is kept in
// ferrit-ref.js only as the reference the tests compare against.
//
// One module for both sides, as the Nooro land does: the GLSL passes below run on the GPU (core/gl.js), cpuStep runs
// the same arithmetic in float32 on the CPU, op for op, and the tests hold the two together.
// Cell state (RGBA32F): r = u, g = lap(u) (written by pass A, read by pass B), b, a unused.
// Drive (RGBA32F still texture): r = eps, g = g, b = B/B_c, a = B in mT.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HatszogRules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const fr = Math.fround;

  const DEFAULTS = {
    q0: 1,                 // wavenumber: one hexagon every 2*pi/q0
    dx: Math.PI / 4,       // cell width: 8 cells per wavelength (as the Ferrit kit)
    dt: 0.012,             // explicit step (stability limit ~0.014 at dx = pi/4, eps <= 0.6)
    eps0: 0.06,            // the bare ground's drive: faint hexagon plains (0 or less = flat ground)
    kappa: 0.25,           // how much eps one unit of B/B_c over the threshold adds
    g0: 0.45,              // quadratic coefficient on the bare ground
    gHex: 1.3,             // extra quadratic with the drive, so the spikes stay hexagonal
    noise: 0.02,           // amplitude of the starting noise
    // the ferrofluid (Ferrit kit defaults): sigma N/m, rho kg/m^3, relative permeability
    sigma: 0.025, rho: 1200, mur: 2,
    // lodestones: positions in cells, strength in mT at the surface right above, depth in cells
    magnets: null          // null = one magnet in the middle (see defaultMagnets)
  };
  const defaultMagnets = (w, h) => [{ x: w * 0.5, y: h * 0.5, mT: 40, depth: w / 5 }];

  // ---- Rosensweig threshold (from the Ferrit kit, ferrocella.js 1.8, Dev Night 2026-12-18; Cowley & Rosensweig
  // 1967; Rosensweig 1985 7.1). SI units in, Bc in tesla.
  function rosensweig({ sigma = 0.025, rho = 1200, deltaRho, g = 9.81, mur = 2 } = {}) {
    const dr = deltaRho == null ? rho : deltaRho, mu0 = 4e-7 * Math.PI, root = Math.sqrt(dr * g * sigma), kc = Math.sqrt(dr * g / sigma);
    return {
      kc, lambdaC: 2 * Math.PI / kc,
      Mc: Math.sqrt((2 / mu0) * (1 + 1 / mur) * root),
      Bc: mur > 1 ? Math.sqrt(2 * mu0 * mur * (mur + 1) * root / ((mur - 1) * (mur - 1))) : Infinity
    };
  }

  // A lodestone is an upright dipole at `depth` cells under the surface. Its |B| at surface distance r, relative to
  // the point straight above (Jackson 5.56: |B| ~ sqrt(1 + 3 cos^2 theta) / rho^3, cos theta = depth / rho):
  //   |B|(r) / |B|(0) = (d/rho)^3 * sqrt(1 + 3 d^2/rho^2) / 2,   rho^2 = r^2 + d^2
  // Distances are taken in the chart, nearest image on the torus (the drive is a still map; see TECH.md part 4).
  function dipoleFalloff(r2, d) {
    const rho2 = r2 + d * d, c2 = d * d / rho2;
    return Math.pow(c2, 1.5) * Math.sqrt(1 + 3 * c2) / 2;
  }

  // the drive map of a grid: Float32Array(n*4) [eps, g, B/Bc, B mT]
  function drive(grid, params) {
    const P = Object.assign({}, DEFAULTS, params || {});
    const mags = P.magnets || defaultMagnets(grid.w, grid.h);
    const BcmT = rosensweig(P).Bc * 1000;
    const out = new Float32Array(grid.n * 4), w = grid.w, h = grid.h, wrapX = grid.kind !== 'open', wrapY = grid.kind !== 'open';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let B = 0;
      for (const m of mags) {
        let dx = Math.abs(x + 0.5 - m.x), dy = Math.abs(y + 0.5 - m.y);
        if (wrapX) dx = Math.min(dx, w - dx);
        if (wrapY) dy = Math.min(dy, h - dy);
        B += m.mT * dipoleFalloff(dx * dx + dy * dy, m.depth);
      }
      const s = B / BcmT, over = Math.min(2, Math.max(0, s - 1));
      const eps = P.eps0 + P.kappa * over;
      const g = P.g0 + P.gHex * Math.sqrt(Math.max(eps - P.eps0, 0));
      const k = (y * w + x) * 4;
      out[k] = eps; out[k + 1] = g; out[k + 2] = s; out[k + 3] = B;
    }
    return { data: out, BcmT };
  }

  // ---- the hash (the land's lowbias32 mixer, Wellons 2018) for the starting noise
  function mix32(x) {
    x = x >>> 0;
    x ^= x >>> 16; x = Math.imul(x, 0x7feb352d) >>> 0;
    x ^= x >>> 15; x = Math.imul(x, 0x846ca68b) >>> 0;
    x ^= x >>> 16;
    return x >>> 0;
  }
  // the starting field: small noise, the same on both sides (it is uploaded), RGBA32F
  function init(grid, seed, params) {
    const P = Object.assign({}, DEFAULTS, params || {});
    const s = new Float32Array(grid.n * 4);
    for (let i = 0; i < grid.n; i++) s[i * 4] = fr(P.noise * (mix32(i ^ mix32(seed >>> 0)) / 2147483648 - 1));
    return s;
  }

  // the constants a step needs, as float32 (handed to the GPU as uniforms, used by the CPU as they are)
  function constants(params) {
    const P = Object.assign({}, DEFAULTS, params || {});
    const dx2 = P.dx * P.dx;
    return { dt: fr(P.dt), q4: fr(Math.pow(P.q0, 4)), c2: fr(2 * P.q0 * P.q0 / dx2), c4: fr(1 / (dx2 * dx2)) };
  }

  // ---- GPU: two passes per step
  const PASS_LAP = `
uniform highp sampler2D uSrc;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 c = texelFetch(uSrc, p, 0);
  o = vec4(c.r, lap4(uSrc, p).r, 0.0, 0.0);
}`;
  const PASS_UPDATE = `
uniform highp sampler2D uSrc;
uniform highp sampler2D uDrive;
uniform float uDt, uQ4, uC2, uC4;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 c = texelFetch(uSrc, p, 0);
  float u = c.r;
  float L = c.g;
  float LL = lap4(uSrc, p).g;
  vec4 k = texelFetch(uDrive, p, 0);
  float lin = (((k.r - uQ4) * u) - (uC2 * L)) - (uC4 * LL);
  float nl = ((k.g * u) * u) - ((u * u) * u);
  o = vec4(u + uDt * (lin + nl), L, 0.0, 0.0);
}`;
  function uniforms(C) { return { uDt: C.dt, uQ4: C.q4, uC2: C.c2, uC4: C.c4 }; }

  // ---- CPU: the same two passes in float32, op for op. state: Float32Array(n*4), changed in place; tmp: scratch
  function cpuStep(grid, state, drv, C, tmp) {
    const n = grid.n, nb = grid.nb;
    tmp = tmp || new Float32Array(n * 4);
    // pass A: g = lap(u)
    for (let i = 0; i < n; i++) {
      const k = i * 4, a = nb[k] * 4, b = nb[k + 1] * 4, c = nb[k + 2] * 4, d = nb[k + 3] * 4;
      tmp[k] = state[k];
      tmp[k + 1] = fr(fr(fr(fr(state[a] + state[b]) + state[c]) + state[d]) - fr(4 * state[k]));
      tmp[k + 2] = 0; tmp[k + 3] = 0;
    }
    // pass B: u += dt * (lin + nl)
    for (let i = 0; i < n; i++) {
      const k = i * 4, a = nb[k] * 4 + 1, b = nb[k + 1] * 4 + 1, c = nb[k + 2] * 4 + 1, d = nb[k + 3] * 4 + 1;
      const u = tmp[k], L = tmp[k + 1];
      const LL = fr(fr(fr(fr(tmp[a] + tmp[b]) + tmp[c]) + tmp[d]) - fr(4 * L));
      const eps = drv[k], g = drv[k + 1];
      const lin = fr(fr(fr(fr(eps - C.q4) * u) - fr(C.c2 * L)) - fr(C.c4 * LL));
      const nl = fr(fr(fr(g * u) * u) - fr(fr(u * u) * u));
      state[k] = fr(u + fr(C.dt * fr(lin + nl)));
      state[k + 1] = L; state[k + 2] = 0; state[k + 3] = 0;
    }
    return tmp;
  }
  function cpuRun(grid, state, drv, C, steps) {
    let tmp = null;
    for (let s = 0; s < steps; s++) tmp = cpuStep(grid, state, drv, C, tmp);
    return state;
  }

  // ---- reading the ground
  // local maxima of u (8 neighbours, x-then-y walks on the table) above `min`
  function peaks(grid, state, min) {
    min = min == null ? 0.05 : min;
    const out = [], nb = grid.nb;
    for (let i = 0; i < grid.n; i++) {
      const u = state[i * 4];
      if (u <= min) continue;
      const xp = nb[i * 4], xm = nb[i * 4 + 1];
      const ring = [xp, xm, nb[i * 4 + 2], nb[i * 4 + 3], nb[xp * 4 + 2], nb[xp * 4 + 3], nb[xm * 4 + 2], nb[xm * 4 + 3]];
      let top = true;
      for (const j of ring) if (state[j * 4] > u || (state[j * 4] === u && j < i)) { top = false; break; }
      if (top) out.push({ i, x: i % grid.w, y: (i / grid.w) | 0, u });
    }
    return out;
  }
  // hexatic order of a set of peaks: mean |<exp(6 i theta)>| over each peak's neighbours within `reach` cells (the
  // Ferrit kit's psi6 idea, on the torus chart with nearest images). 1 = a perfect hexagonal lattice.
  function psi6(grid, pk, reach) {
    reach = reach || 11;
    const w = grid.w, h = grid.h, r2max = reach * reach;
    let sum = 0, cnt = 0;
    for (const a of pk) {
      let re = 0, im = 0, m = 0;
      for (const b of pk) {
        if (a === b) continue;
        let dx = b.x - a.x, dy = b.y - a.y;
        if (dx > w / 2) dx -= w; if (dx < -w / 2) dx += w;
        if (dy > h / 2) dy -= h; if (dy < -h / 2) dy += h;
        if (dx * dx + dy * dy > r2max) continue;
        const t = Math.atan2(dy, dx) * 6; re += Math.cos(t); im += Math.sin(t); m++;
      }
      if (m >= 3) { sum += Math.hypot(re, im) / m; cnt++; }
    }
    return cnt ? sum / cnt : 0;
  }
  // a summary: mean |u|, max u, share of cells over the threshold, peaks
  function census(grid, state, drv) {
    let mean = 0, max = -Infinity, over = 0;
    for (let i = 0; i < grid.n; i++) {
      const u = state[i * 4]; mean += Math.abs(u); if (u > max) max = u;
      if (drv && drv[i * 4 + 2] > 1) over++;
    }
    return { meanAbs: mean / grid.n, max, overShare: over / grid.n };
  }

  return { DEFAULTS, defaultMagnets, rosensweig, dipoleFalloff, drive, init, constants, PASS_LAP, PASS_UPDATE, uniforms,
    cpuStep, cpuRun, peaks, psi6, census, mix32 };
});
