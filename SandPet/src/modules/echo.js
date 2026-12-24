// homokkocka.js - the sand cube (Homokkocka): a glass cube half filled with chroma sand that changes phase between
// grains and water by the sand sea's rules (src/creator/sandsea.js, from Nooro's chroma water):
//   1. a liquid level, here from the slider (or the auto-swing, which plays one sand sea event's life: the four marks
//      .04 .16 .80 .94, then a rest as sand);
//   2. a front, not a switch: the level reaches the top of the bed first and sinks into it (the sand sea's "from
//      upwind" with "up" for "upwind"), and every grain's own phase follows its target at a finite rate;
//   3. motion fluidises the sand locally: a grain's agitation rises with its speed against the glass, a moving object
//      near it and the glass's own shaking, and relaxes back;
//   4. mass is kept: the phase only changes how grains move; no grain is ever added, dropped or hidden.
// Physics: position-based dynamics (Macklin & Müller, "Position Based Fluids", 2013; Macklin et al., "Unified Particle
// Physics for Real-Time Applications", 2014): a fluid density constraint, and for grains contact plus static / kinetic
// friction (that is what holds an angle of repose), one phase value per grain blending the two. The glass cube's six
// walls and three solid colliders (a ball, a cube, a stirring paddle) close it. The sim runs in the cube's own frame:
// tilting turns gravity, shaking adds the frame's inertial forces.
// Pure (no DOM, no three.js), seeded; the CPU solver here is the fallback path and the reference the GPU shaders
// (src/creator/homokkocka-glsl.js) mirror.
// ---- In the Sand pet (SandPet/src/modules/echo.js) ----------------------------------------------------------------
// A copy of Echo's src/creator/homokkocka.js from living-space3d (commit 10b91d2, 2026-12-19; the read-only reference is on
// branch dn/echo-homokkocka, SandPet/ref/homokkocka/). Changed here, and nothing else:
//   1. sandsea.js is not imported: its MARKS, sm and liqEnv are written out below (same values, same formulas);
//   2. step(ctrl) also takes ctrl.room (how much more room a grain takes as water than as sand; 1 = the original) and
//      ctrl.mat ({ muS, muK, dampSand, dampFluid }; left out = the original HK values), so that the pet's matter record
//      and its sand : fluid ratio reach the solver; wallsAndObjects takes the same mat as a last argument;
//   3. createSim keeps its `fill` for the bed's height (it was already an option; the front now uses it too).
// The page takes this file whole, as the namespace ECHO (build.js), so its names meet no other module's.
export const MARKS = [0.04, 0.16, 0.80, 0.94];         // melts, fully liquid, starts to settle, grain again (sandsea.js)
export const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const liqEnv = (ph, L = MARKS) => sm(L[0], L[1], ph) * (1 - sm(L[2], L[3], ph));

// ---------------------------------------------------------------- constants
export const HK = {
  H: 1,                       // the cube's half size (box units; the page draws one unit as BOX_SCALE world units)
  fill: 0.5,                  // half filled
  g: 9.8,                     // gravity, box units / s²
  dt: 1 / 60,                 // one step
  iters: 2,                   // solver iterations, each: density lambda, push, grain friction (GPU)
  itersCpu: 2,                // the same on the CPU (what the tests check)
  vmax: 9,                    // speed clamp, box units / s
  counts: { gpu: [16384, 32768, 65536], gpuDefault: 32768, reduced: 16384, cpu: 8000, cpuReduced: 5000 },
  muS: 0.85, muK: 0.55,       // grain friction, static / kinetic (between grains and against the glass and objects)
  omega: 1.5,                 // over-relaxation of the averaged grain contacts (Jacobi)
  grip: 1.2,                  // grain friction reaches from this many spacings (the density constraint keeps grains near d)
  maxPush: 0.3,              // the density push of one iteration is capped at this many spacings (no explosive release)
  epsRel: 0.1,                // the density constraint's relaxation, relative to the rest lattice's gradient sum
  scorr: 0.02,                // artificial pressure (tensile instability), as a compression it stands for
  dampFluid: 0.004, dampSand: 0.03,   // velocity damping per step
  sleep: 0.06,                // a grain slower than this (box units / s) does not creep (Macklin 2014, sleeping)
  phase: { melt: 0.35, settle: 0.9 },          // time constants (s) of a grain's phase following its target
  agit: { tau: 0.6, v0: 1.6, kv: 0.45, kc: 0.7, ks: 0.6, a0: 0.25, a1: 1.0, reach: 2.5 },
  swing: { period: 24, life: 0.75, min: 8, max: 60 },   // auto-swing: one sand sea event over 75% of the period, then sand
};

// ---------------------------------------------------------------- seeded random (the sand sea's)
export function rng(seed = 7) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- the phase rules
const clamp01 = (x) => Math.min(1, Math.max(0, x));
// the front: level L (0 sand .. 1 water) reaches a grain at height h01 in the bed (0 floor .. 1 top of the half fill)
// from the top first: the sand sea's clamp(L*1.6 - .6*downwind) with "below the top" for "downwind", smoothstepped
export function frontLevel(L, h01) {
  const t = clamp01(L * 1.6 - 0.6 * (1 - clamp01(h01)));
  return t * t * (3 - 2 * t);
}
// a grain's height in the bed: its position along "up" (against the gravity it feels), 0 at the floor .. 1 at half fill
export function bedHeight(x, y, z, up, H = HK.H, fill = HK.fill) {
  return clamp01(((x * up[0] + y * up[1] + z * up[2]) + H) / (2 * H * fill));
}
// what a grain aims for: the front, or its agitation if that is higher (motion fluidises locally)
export function phaseTarget(L, h01, agit, A = HK.agit) {
  return Math.max(frontLevel(L, h01), sm(A.a0, A.a1, agit));
}
// a grain's phase follows its target: quicker to melt than to settle; never a jump
export function relaxPhase(ph, target, dt, P = HK.phase) {
  const tau = target > ph ? P.melt : P.settle;
  return ph + (target - ph) * (1 - Math.exp(-dt / tau));
}
// what agitates a grain: its speed against the glass above v0, an object moving near it, the glass shaking
// (inertial acceleration beyond what gravity gives), each scaled; it decays with tau and takes the larger
export function agitationInput(speed, colliderInfl, shake, A = HK.agit) {
  return Math.max(A.kv * Math.max(0, speed - A.v0), A.kc * colliderInfl, A.ks * shake);
}
export function agitationStep(a, input, dt, A = HK.agit) {
  return Math.max(a * Math.exp(-dt / A.tau), input);
}
// a moving object's reach: its speed, fading with the distance from its surface (in kernel radii)
export function colliderInfluence(dist, speed, h, A = HK.agit) {
  const q = Math.max(0, dist) / (A.reach * h);
  return speed * Math.exp(-q * q);
}

// ---------------------------------------------------------------- the auto-swing (Automatikus lengetés)
// One sand sea event's life over `life` of the period (liquid level = liqEnv with the four marks), then sand for the
// rest of it. Pausable; the period can change without a jump (the clock keeps its fraction).
export function swingLevel(t, period = HK.swing.period, life = HK.swing.life) {
  const f = ((t % period) + period) % period / period;
  return f < life ? liqEnv(f / life) : 0;
}
export function createSwing({ period = HK.swing.period, on = true, life = HK.swing.life } = {}) {
  const s = {
    on, period, life, t: 0,
    step(dt) { if (s.on) s.t += dt; return s.level(); },
    level() { return swingLevel(s.t, s.period, s.life); },
    pause() { s.on = false; }, resume() { s.on = true; }, toggle() { s.on = !s.on; return s.on; },
    setPeriod(p) {
      const np = Math.min(HK.swing.max, Math.max(HK.swing.min, p));
      const f = ((s.t % s.period) + s.period) % s.period / s.period;
      s.period = np; s.t = f * np;
    },
    // where in the cycle the level is first `L` while rising (to start the swing from the slider's place)
    seek(L) { const L1 = clamp01(L); let best = 0; for (let k = 0; k <= 400; k++) { const f = k / 400 * s.life * 0.5; if (liqEnv(f / s.life) <= L1) best = f; } s.t = best * s.period; },
  };
  return s;
}

// ---------------------------------------------------------------- the grains and the kernel
// the rest spacing that fills `fill` of the cube with n grains
export function spacing(n, H = HK.H, fill = HK.fill) { return Math.cbrt((2 * H) * (2 * H) * (2 * H * fill) / n); }

const poly6 = (r2, h) => { const d = h * h - r2; return d > 0 ? 315 / (64 * Math.PI * h ** 9) * d * d * d : 0; };
// the constants of one particle count: spacing d, radius r, kernel h = 2d, the grid (cell >= h), the rest density of
// the lattice, the density constraint's relaxation, the artificial pressure
export function kernel(n, H = HK.H, fill = HK.fill) {
  const d = spacing(n, H, fill), h = 2 * d, G = Math.max(1, Math.floor(2 * H / h)), cell = 2 * H / G;
  let rho0 = 0, S0 = 0; const K = Math.ceil(h / d);
  for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) for (let k = -K; k <= K; k++) {
    const x = i * d, y = j * d, z = k * d, r2 = x * x + y * y + z * z;
    rho0 += poly6(r2, h);
  }
  for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) for (let k = -K; k <= K; k++) {
    const x = i * d, y = j * d, z = k * d, r = Math.hypot(x, y, z);
    if (r > 0 && r < h) { const gm = 45 / (Math.PI * h ** 6) * (h - r) ** 2 / rho0; S0 += gm * gm; }
  }
  const eps = HK.epsRel * S0, dq = 0.2 * h, wdq = poly6(dq * dq, h);
  return { n, d, r: d / 2, h, G, cell, rho0, S0, eps, wdq, scorrK: HK.scorr / (S0 + eps), k6: 315 / (64 * Math.PI * h ** 9), ks: 45 / (Math.PI * h ** 6) };
}

// the bed: a jittered lattice in the lower half of the cube, bottom layer first, exactly n grains (xyz + phase 0)
export function bed(n, seed = 7, H = HK.H, fill = HK.fill) {
  const d = spacing(n, H, fill), r = d / 2, nx = Math.max(1, Math.floor(2 * H / d)), rnd = rng(seed);
  const off = -H + (2 * H - (nx - 1) * d) / 2, out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const layer = Math.floor(i / (nx * nx)), k = i % (nx * nx), a = k % nx, b = Math.floor(k / nx);
    const j = () => (rnd() - 0.5) * 0.1 * d;
    out[i * 4] = off + a * d + j(); out[i * 4 + 1] = Math.min(H - r, -H + r + layer * d + Math.abs(j())); out[i * 4 + 2] = off + b * d + j(); out[i * 4 + 3] = 0;
  }
  return out;
}
// a cone of grains on the floor, a lattice of spacing d, radius R, slope deg (for the angle of repose check)
export function cone(d, R = 0.85, deg = 35, H = HK.H) {
  const pts = [], tn = Math.tan(deg * Math.PI / 180);
  for (let y = -H + d / 2; y < H; y += d) for (let x = -R; x <= R + 1e-9; x += d) for (let z = -R; z <= R + 1e-9; z += d) {
    const q = Math.hypot(x, z); if (q <= R && y + H - d / 2 <= (R - q) * tn) pts.push(x, y, z, 0);
  }
  return Float32Array.from(pts);
}

// ---------------------------------------------------------------- the frame: gravity and the inertial forces
// The cube turns by q (the world from the cube) and moves; the sim sees gravity in the cube's axes and, from the
// cube's own motion, a linear acceleration A, angular velocity w and angular acceleration al (all in the cube's axes).
export function rotateInv(q, v) {          // q = [x, y, z, w] unit quaternion; returns q^-1 v
  const [x, y, z, w] = q, ix = -x, iy = -y, iz = -z;
  const tx = 2 * (iy * v[2] - iz * v[1]), ty = 2 * (iz * v[0] - ix * v[2]), tz = 2 * (ix * v[1] - iy * v[0]);
  return [v[0] + w * tx + (iy * tz - iz * ty), v[1] + w * ty + (iz * tx - ix * tz), v[2] + w * tz + (ix * ty - iy * tx)];
}
export function localGravity(q, g = HK.g) { return rotateInv(q, [0, -g, 0]); }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// the acceleration a grain at x moving at v feels in the cube's frame
export function frameAccel(x, v, f) {
  const { gl, A = [0, 0, 0], w = [0, 0, 0], al = [0, 0, 0] } = f;
  const e = cross(al, x), c = cross(w, cross(w, x)), co = cross(w, v);
  return [gl[0] - A[0] - e[0] - c[0] - 2 * co[0], gl[1] - A[1] - e[1] - c[1] - 2 * co[1], gl[2] - A[2] - e[2] - c[2] - 2 * co[2]];
}
// how hard the glass shakes a grain, relative to gravity (0 when it only stands or turns slowly)
export function shakeOf(x, f, g = HK.g) {
  const { A = [0, 0, 0], w = [0, 0, 0], al = [0, 0, 0] } = f, e = cross(al, x), c = cross(w, cross(w, x));
  return Math.max(0, Math.hypot(A[0] + e[0] + c[0], A[1] + e[1] + c[1], A[2] + e[2] + c[2]) / g - 0.15);
}

// ---------------------------------------------------------------- colliders (in the cube's frame)
// { kind: 'ball', on, c, r, c0 } or { kind: 'box', on, c, half, R, c0, R0 }; R, R0: column-major 3x3, collider -> cube
const mulT = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
const mul = (R, q) => [R[0] * q[0] + R[3] * q[1] + R[6] * q[2], R[1] * q[0] + R[4] * q[1] + R[7] * q[2], R[2] * q[0] + R[5] * q[1] + R[8] * q[2]];
// signed distance from a collider's surface (negative inside)
export function colliderDist(col, x) {
  if (col.kind === 'ball') return Math.hypot(x[0] - col.c[0], x[1] - col.c[1], x[2] - col.c[2]) - col.r;
  const q = mulT(col.R, [x[0] - col.c[0], x[1] - col.c[1], x[2] - col.c[2]]);
  const o = [Math.abs(q[0]) - col.half[0], Math.abs(q[1]) - col.half[1], Math.abs(q[2]) - col.half[2]];
  return Math.hypot(Math.max(o[0], 0), Math.max(o[1], 0), Math.max(o[2], 0)) + Math.min(Math.max(o[0], o[1], o[2]), 0);
}
// where the collider carried a point that sat at x0 when the step began (its own motion this step)
export function colliderCarry(col, x0) {
  if (col.kind === 'ball') return [x0[0] + col.c[0] - col.c0[0], x0[1] + col.c[1] - col.c0[1], x0[2] + col.c[2] - col.c0[2]];
  const q = mulT(col.R0, [x0[0] - col.c0[0], x0[1] - col.c0[1], x0[2] - col.c0[2]]), p = mul(col.R, q);
  return [p[0] + col.c[0], p[1] + col.c[1], p[2] + col.c[2]];
}
// push a grain of radius rad out of the collider; returns [x, n, pen] (pen 0: no contact)
export function colliderPush(col, x, rad) {
  if (col.kind === 'ball') {
    const dx = x[0] - col.c[0], dy = x[1] - col.c[1], dz = x[2] - col.c[2], L = Math.hypot(dx, dy, dz), R = col.r + rad;
    if (L >= R) return [x, null, 0];
    const n = L > 1e-9 ? [dx / L, dy / L, dz / L] : [0, 1, 0];
    return [[col.c[0] + n[0] * R, col.c[1] + n[1] * R, col.c[2] + n[2] * R], n, R - L];
  }
  const q = mulT(col.R, [x[0] - col.c[0], x[1] - col.c[1], x[2] - col.c[2]]), b = [col.half[0] + rad, col.half[1] + rad, col.half[2] + rad];
  if (Math.abs(q[0]) >= b[0] || Math.abs(q[1]) >= b[1] || Math.abs(q[2]) >= b[2]) return [x, null, 0];
  let a = 0, m = Infinity; for (let k = 0; k < 3; k++) { const s = b[k] - Math.abs(q[k]); if (s < m) { m = s; a = k; } }
  const sg = q[a] >= 0 ? 1 : -1; q[a] = sg * b[a];
  const nl = [0, 0, 0]; nl[a] = sg;
  const p = mul(col.R, q), n = mul(col.R, nl);
  return [[p[0] + col.c[0], p[1] + col.c[1], p[2] + col.c[2]], n, m];
}
// a collider's speed this step at its surface nearest x (translation and turn), box units / s
export function colliderSpeed(col, x, dt) {
  const c = colliderCarry(col, x);
  return Math.hypot(c[0] - x[0], c[1] - x[1], c[2] - x[2]) / dt;
}

// ---------------------------------------------------------------- the CPU solver (the fallback path, the reference)
// createSim(n, opts) -> { n, k, x, v, ph, ag, step(ctrl), stats() }
//   ctrl: { level, dt, frame: { gl, A, w, al }, colliders: [...] }  (the cube's frame, see above)
//   start: the grains' first places (xyz + phase per grain), else the half-filled bed
export function createSim(n, { seed = 7, start = null, iters = HK.itersCpu, H = HK.H, fill = HK.fill } = {}) {
  const k = kernel(n, H, fill);
  const x = new Float32Array(n * 3), v = new Float32Array(n * 3), ph = new Float32Array(n), ag = new Float32Array(n);
  const p = new Float32Array(n * 3), p2 = new Float32Array(n * 3), lam = new Float32Array(n);
  if (!start) start = bed(n, seed, H, fill);
  for (let i = 0; i < n; i++) { x[i * 3] = start[i * 4]; x[i * 3 + 1] = start[i * 4 + 1]; x[i * 3 + 2] = start[i * 4 + 2]; }
  const G = k.G, cells = G * G * G, cellStart = new Int32Array(cells + 1), order = new Int32Array(n), cellOf = new Int32Array(n);
  const lo = -H + k.r, hi = H - k.r, h2 = k.h * k.h, d = k.d, df = HK.grip * d, gw = (df - d) / 2;
  const cellIdx = (px, py, pz) => {
    const cx = Math.min(G - 1, Math.max(0, Math.floor((px + H) / k.cell))), cy = Math.min(G - 1, Math.max(0, Math.floor((py + H) / k.cell))), cz = Math.min(G - 1, Math.max(0, Math.floor((pz + H) / k.cell)));
    return (cz * G + cy) * G + cx;
  };
  function grid(P) {
    cellStart.fill(0);
    for (let i = 0; i < n; i++) { const c = cellIdx(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); cellOf[i] = c; cellStart[c + 1]++; }
    for (let c = 0; c < cells; c++) cellStart[c + 1] += cellStart[c];
    const fillAt = cellStart.slice(0, cells);
    for (let i = 0; i < n; i++) order[fillAt[cellOf[i]]++] = i;
  }
  // the neighbour lists, once a step: every other grain within 1.1 h in the 27 cells around (the iterations re-check h)
  const MAXN = 96, nbS = new Int32Array(n + 1), nb = new Int32Array(n * MAXN), r2l = 1.21 * k.h * k.h;
  function neighbours(P) {
    let w = 0;
    for (let i = 0; i < n; i++) {
      nbS[i] = w; const c = cellOf[i], cx = c % G, cy = Math.floor(c / G) % G, cz = Math.floor(c / (G * G)), xi = P[i * 3], yi = P[i * 3 + 1], zi = P[i * 3 + 2], cap = w + MAXN;
      for (let z = Math.max(0, cz - 1); z <= Math.min(G - 1, cz + 1); z++) for (let y = Math.max(0, cy - 1); y <= Math.min(G - 1, cy + 1); y++) {
        const a = (z * G + y) * G + Math.max(0, cx - 1), b = (z * G + y) * G + Math.min(G - 1, cx + 1);
        for (let q = cellStart[a]; q < cellStart[b + 1] && w < cap; q++) {
          const j = order[q]; if (j === i) continue;
          const rx = xi - P[j * 3], ry = yi - P[j * 3 + 1], rz = zi - P[j * 3 + 2];
          if (rx * rx + ry * ry + rz * rz < r2l) nb[w++] = j;
        }
      }
    }
    nbS[n] = w;
  }
  const sim = {
    n, k, x, v, ph, ag, steps: 0,
    step(ctrl) {
      const room = ctrl.room ?? 1, M = ctrl.mat || HK;
      const dt = ctrl.dt ?? HK.dt, L = ctrl.level ?? 0, fr = ctrl.frame || { gl: [0, -HK.g, 0] }, cols = (ctrl.colliders || []).filter((c) => c.on !== false);
      // predict
      for (let i = 0; i < n; i++) {
        const xi = [x[i * 3], x[i * 3 + 1], x[i * 3 + 2]], vi = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]], a = frameAccel(xi, vi, fr);
        let vx = vi[0] + a[0] * dt, vy = vi[1] + a[1] * dt, vz = vi[2] + a[2] * dt; const s = Math.hypot(vx, vy, vz);
        if (s > HK.vmax) { vx *= HK.vmax / s; vy *= HK.vmax / s; vz *= HK.vmax / s; }
        // not clamped here: the walls do it in the solve, where the grains' friction against the glass sees how far they pressed
        p[i * 3] = xi[0] + vx * dt; p[i * 3 + 1] = xi[1] + vy * dt; p[i * 3 + 2] = xi[2] + vz * dt;
      }
      grid(p); neighbours(p);
      const self = k.k6 * h2 * h2 * h2, x0 = [0, 0, 0], q = [0, 0, 0];
      let A = p, B = p2;
      for (let it = 0; it < iters; it++) {
        // the density constraint's lambda per grain
        for (let i = 0; i < n; i++) {
          const xi = A[i * 3], yi = A[i * 3 + 1], zi = A[i * 3 + 2]; let rho = self, gx = 0, gy = 0, gz = 0, sg = 0;
          for (let m = nbS[i]; m < nbS[i + 1]; m++) {
            const j = nb[m], rx = xi - A[j * 3], ry = yi - A[j * 3 + 1], rz = zi - A[j * 3 + 2], r2 = rx * rx + ry * ry + rz * rz;
            if (r2 >= h2) continue;
            const dd = h2 - r2; rho += k.k6 * dd * dd * dd;
            if (r2 < 1e-14) continue;
            const r = Math.sqrt(r2), gm = -k.ks * (k.h - r) * (k.h - r) / r / k.rho0;
            gx += gm * rx; gy += gm * ry; gz += gm * rz; sg += gm * gm * r2;
          }
          const C = Math.max(0, rho * (1 + (room - 1) * ph[i]) / k.rho0 - 1);   // as water a grain asks for `room` times the room
          lam[i] = -C / (sg + gx * gx + gy * gy + gz * gz + k.eps);
        }
        // positions: fluid push (weighted by the pair's phase), grain contacts and friction (by the rest), then walls and objects
        for (let i = 0; i < n; i++) {
          const xi = A[i * 3], yi = A[i * 3 + 1], zi = A[i * 3 + 2], pi = ph[i];
          const dix = xi - x[i * 3], diy = yi - x[i * 3 + 1], diz = zi - x[i * 3 + 2];
          let fx = 0, fy = 0, fz = 0, cx = 0, cy = 0, cz = 0, nc = 0;
          for (let m = nbS[i]; m < nbS[i + 1]; m++) {
            const j = nb[m], rx = xi - A[j * 3], ry = yi - A[j * 3 + 1], rz = zi - A[j * 3 + 2], r2 = rx * rx + ry * ry + rz * rz;
            if (r2 >= h2 || r2 < 1e-14) continue;
            const r = Math.sqrt(r2), w = 0.5 * (pi + ph[j]);
            {  // incompressible in both phases: sand does not pack denser than water, so the change never has to blow it apart
              const dd = h2 - r2, wq = k.k6 * dd * dd * dd / k.wdq, sc = k.scorrK * wq * wq * wq * wq;
              const gm = -k.ks * (k.h - r) * (k.h - r) / r, s = (lam[i] + lam[j] - sc) * gm;
              fx += s * rx; fy += s * ry; fz += s * rz;
            }
            if (w < 1 && r < d) {   // grains touch at d: pushed apart if closer
              const pen = d - r, u = 1 - w;
              cx += u * 0.5 * pen * rx / r; cy += u * 0.5 * pen * ry / r; cz += u * 0.5 * pen * rz / r; nc++;
            }
          }
          fx /= k.rho0; fy /= k.rho0; fz /= k.rho0;
          const fl = Math.hypot(fx, fy, fz), fm = HK.maxPush * d; if (fl > fm) { fx *= fm / fl; fy *= fm / fl; fz *= fm / fl; }
          let nx = xi + fx, ny = yi + fy, nz = zi + fz;
          if (nc > 0) { nx += HK.omega * cx / nc; ny += HK.omega * cy / nc; nz += HK.omega * cz / nc; }
          if (cols.length || nx < lo + gw || nx > hi - gw || ny < lo + gw || ny > hi - gw || nz < lo + gw || nz > hi - gw) {
            q[0] = nx; q[1] = ny; q[2] = nz; x0[0] = x[i * 3]; x0[1] = x[i * 3 + 1]; x0[2] = x[i * 3 + 2];
            const c = wallsAndObjects(q, x0, pi, cols, k.r, lo, hi, gw, M); nx = c[0]; ny = c[1]; nz = c[2];
          }
          B[i * 3] = nx; B[i * 3 + 1] = ny; B[i * 3 + 2] = nz;
        }
        // grain friction, after the push (so the push's own sideways part is held too): every pair of grains within
        // df of each other (the density constraint keeps them near d) removes their relative sideways move of the step,
        // all of it below the static limit, part of it above; it adds up over the grains a grain grips, but never
        // undoes more than the grain's own move
        for (let i = 0; i < n; i++) {
          const xi = B[i * 3], yi = B[i * 3 + 1], zi = B[i * 3 + 2], pi = ph[i];
          let tx2 = 0, ty2 = 0, tz2 = 0;
          const dix = xi - x[i * 3], diy = yi - x[i * 3 + 1], diz = zi - x[i * 3 + 2];
          if (pi < 1) for (let m = nbS[i]; m < nbS[i + 1]; m++) {
            const j = nb[m], w = 0.5 * (pi + ph[j]); if (w >= 1) continue;
            const rx = xi - B[j * 3], ry = yi - B[j * 3 + 1], rz = zi - B[j * 3 + 2], r2 = rx * rx + ry * ry + rz * rz;
            if (r2 >= df * df || r2 < 1e-14) continue;
            const r = Math.sqrt(r2), nx = rx / r, ny = ry / r, nz = rz / r, pf = df - r;
            const ex = dix - (B[j * 3] - x[j * 3]), ey = diy - (B[j * 3 + 1] - x[j * 3 + 1]), ez = diz - (B[j * 3 + 2] - x[j * 3 + 2]);
            const en = ex * nx + ey * ny + ez * nz, tx = ex - en * nx, ty = ey - en * ny, tz = ez - en * nz, lt = Math.hypot(tx, ty, tz);
            const f = (1 - w) * 0.5 * (lt < M.muS * pf ? 1 : Math.min(M.muK * pf / Math.max(lt, 1e-12), 1));
            tx2 -= f * tx; ty2 -= f * ty; tz2 -= f * tz;
          }
          const tl = Math.hypot(tx2, ty2, tz2), tm = Math.hypot(dix, diy, diz);
          if (tl > tm) { tx2 *= tm / tl; ty2 *= tm / tl; tz2 *= tm / tl; }
          A[i * 3] = Math.min(hi, Math.max(lo, xi + tx2)); A[i * 3 + 1] = Math.min(hi, Math.max(lo, yi + ty2)); A[i * 3 + 2] = Math.min(hi, Math.max(lo, zi + tz2));
        }
      }
      // velocities, sleeping, agitation, phase
      const up = (() => { const g = fr.gl, m = Math.hypot(g[0], g[1], g[2]) || 1; return [-g[0] / m, -g[1] / m, -g[2] / m]; })();
      for (let i = 0; i < n; i++) {
        let px = A[i * 3], py = A[i * 3 + 1], pz = A[i * 3 + 2];
        if (!Number.isFinite(px + py + pz)) { px = x[i * 3]; py = x[i * 3 + 1]; pz = x[i * 3 + 2]; }
        let vx = (px - x[i * 3]) / dt, vy = (py - x[i * 3 + 1]) / dt, vz = (pz - x[i * 3 + 2]) / dt; let s = Math.hypot(vx, vy, vz);
        if (ph[i] < 0.3 && s < HK.sleep) { px = x[i * 3]; py = x[i * 3 + 1]; pz = x[i * 3 + 2]; vx = vy = vz = 0; s = 0; }
        const damp = 1 - (M.dampSand + (M.dampFluid - M.dampSand) * ph[i]);
        vx *= damp; vy *= damp; vz *= damp;
        x[i * 3] = px; x[i * 3 + 1] = py; x[i * 3 + 2] = pz; v[i * 3] = vx; v[i * 3 + 1] = vy; v[i * 3 + 2] = vz;
        const xi = [px, py, pz];
        let infl = 0; for (const c of cols) infl = Math.max(infl, colliderInfluence(colliderDist(c, xi), colliderSpeed(c, xi, dt), k.h));
        ag[i] = agitationStep(ag[i], agitationInput(s, infl, shakeOf(xi, fr)), dt);
        ph[i] = relaxPhase(ph[i], phaseTarget(L, bedHeight(px, py, pz, up, H, fill), ag[i]), dt);
      }
      sim.steps++;
    },
    stats() { return stats(x, ph, n, H); },
  };
  return sim;
}

// the glass's six walls, then each object: push out, and grains (by 1 - phase) hold on by friction against what they touch
// gw: the grip margin (a grain within gw of a wall grips it, as grains grip each other from HK.grip spacings)
export function wallsAndObjects(q, x0, phi, cols, rad, lo, hi, gw = 0, M = HK) {
  const sand = 1 - phi;
  let c = [Math.min(hi, Math.max(lo, q[0])), Math.min(hi, Math.max(lo, q[1])), Math.min(hi, Math.max(lo, q[2]))];
  const pen = [0, 0, 0];
  for (let a = 0; a < 3; a++) pen[a] = Math.max(0, lo + gw - q[a], q[a] - (hi - gw));
  const pm = Math.max(pen[0], pen[1], pen[2]);
  if (pm > 0 && sand > 0) {
    const t = [pen[0] > 0 ? 0 : c[0] - x0[0], pen[1] > 0 ? 0 : c[1] - x0[1], pen[2] > 0 ? 0 : c[2] - x0[2]], lt = Math.hypot(t[0], t[1], t[2]);
    const f = sand * (lt < M.muS * pm ? 1 : Math.min(M.muK * pm / Math.max(lt, 1e-12), 1));
    c = [c[0] - f * t[0], c[1] - f * t[1], c[2] - f * t[2]];
  }
  for (const col of cols) {
    const [p, n, pn] = colliderPush(col, c, rad);
    if (!pn) continue;
    c = p;
    if (sand > 0) {
      const carried = colliderCarry(col, x0), e = [c[0] - carried[0], c[1] - carried[1], c[2] - carried[2]], en = e[0] * n[0] + e[1] * n[1] + e[2] * n[2];
      const t = [e[0] - en * n[0], e[1] - en * n[1], e[2] - en * n[2]], lt = Math.hypot(t[0], t[1], t[2]);
      const f = sand * (lt < M.muS * pn ? 1 : Math.min(M.muK * pn / Math.max(lt, 1e-12), 1));
      c = [c[0] - f * t[0], c[1] - f * t[1], c[2] - f * t[2]];
    }
    c = [Math.min(hi, Math.max(lo, c[0])), Math.min(hi, Math.max(lo, c[1])), Math.min(hi, Math.max(lo, c[2]))];
  }
  return c;
}

// the count (mass: every grain, in the glass, finite), the share in the water phase (> .5) and the mean phase
export function stats(x, ph, n, H = HK.H) {
  let inside = 0, liquid = 0, sum = 0;
  for (let i = 0; i < n; i++) {
    const a = x[i * 3], b = x[i * 3 + 1], c = x[i * 3 + 2];
    if (Number.isFinite(a + b + c) && Math.abs(a) <= H && Math.abs(b) <= H && Math.abs(c) <= H) inside++;
    if (ph[i] > 0.5) liquid++; sum += ph[i];
  }
  return { n, inside, liquid, share: n ? liquid / n : 0, mean: n ? sum / n : 0 };
}

// the hash deep link: #homokkocka or #homokkocka=<level 0..1> (a number held on the slider, the swing off)
export function parseHash(hash) {
  const h = String(hash || '').replace(/^#/, ''), [m, v] = h.split('=');
  if (m !== 'homokkocka') return null;
  if (v === undefined || v === '') return { level: null };
  const L = Number(String(v).replace(',', '.'));
  return { level: Number.isFinite(L) ? clamp01(L) : null };
}
