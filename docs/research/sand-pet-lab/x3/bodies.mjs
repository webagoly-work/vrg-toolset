// Sand pet lab, experiment X3: four kinds of body in the same square world with wrapped edges.
// Every particle arm has the same interface: step(times), and X, Y (positions in 0..L).
import { rng } from '../x0/worlds.mjs';

// Neighbour search: a grid of square bins at least `reach` wide. pairs(i, fn) calls fn(j, dx, dy, r2) for
// every other particle within reach, with the shortest way round the wrapped world.
export function bins(L, reach, X, Y) {
  const m = Math.max(1, Math.floor(L / reach));
  const size = L / m;
  const head = new Int32Array(m * m);
  const next = new Int32Array(X.length);
  function fill() {
    head.fill(-1);
    for (let i = 0; i < X.length; i++) {
      const b = (Math.floor(Y[i] / size) % m) * m + (Math.floor(X[i] / size) % m);
      next[i] = head[b];
      head[b] = i;
    }
  }
  const reach2 = reach * reach;
  function pairs(i, fn) {
    const bx = Math.floor(X[i] / size) % m;
    const by = Math.floor(Y[i] / size) % m;
    for (let oy = -1; oy <= 1; oy++)
      for (let ox = -1; ox <= 1; ox++) {
        if (m < 3 && (ox > m - 2 || oy > m - 2)) continue;
        for (let j = head[((by + oy + m) % m) * m + ((bx + ox + m) % m)]; j !== -1; j = next[j]) {
          if (j === i) continue;
          let dx = X[j] - X[i];
          let dy = Y[j] - Y[i];
          if (dx > L / 2) dx -= L;
          else if (dx < -L / 2) dx += L;
          if (dy > L / 2) dy -= L;
          else if (dy < -L / 2) dy += L;
          const r2 = dx * dx + dy * dy;
          if (r2 < reach2) fn(j, dx, dy, r2);
        }
      }
  }
  return { fill, pairs };
}

const wrap = (v, L) => ((v % L) + L) % L;
function scatter(count, L, rand) {
  const X = new Float64Array(count);
  const Y = new Float64Array(count);
  for (let i = 0; i < count; i++) ((X[i] = rand() * L), (Y[i] = rand() * L));
  return { X, Y };
}

// ---- 1. the turning law (Schmickl et al. 2016, "primordial particle systems") ----
// Every particle moves forward at a fixed speed. Each step it turns by alpha + beta * N * sign(R - L), where N is
// the number of others within the radius and R, L those on its right and left. Published: alpha 180 deg, beta 17 deg,
// speed 0.67, radius 5. All particles change at once.
export function turning(count, L, seed, p = { alpha: 180, beta: 17, speed: 0.67, radius: 5 }) {
  const rand = rng(seed);
  const { X, Y } = scatter(count, L, rand);
  const H = Float64Array.from({ length: count }, () => rand() * 2 * Math.PI);
  const turn = new Float64Array(count);
  const grid = bins(L, p.radius, X, Y);
  const a = (p.alpha * Math.PI) / 180;
  const b = (p.beta * Math.PI) / 180;
  function step(times = 1) {
    for (let t = 0; t < times; t++) {
      grid.fill();
      for (let i = 0; i < count; i++) {
        const hx = Math.cos(H[i]);
        const hy = Math.sin(H[i]);
        let left = 0;
        let right = 0;
        grid.pairs(i, (j, dx, dy) => {
          if (hx * dy - hy * dx > 0) left++;
          else right++;
        });
        // the published turn is to the right (clockwise); angles here grow to the left, so the sign is turned round:
        // either way the particle turns toward the side with more neighbours
        turn[i] = a + b * (left + right) * Math.sign(left - right);
      }
      for (let i = 0; i < count; i++) {
        H[i] += turn[i];
        X[i] = wrap(X[i] + p.speed * Math.cos(H[i]), L);
        Y[i] = wrap(Y[i] + p.speed * Math.sin(H[i]), L);
      }
    }
  }
  return { step, X, Y };
}

// The particles as a field: counts in square cells of side `cell`, averaged over 3 by 3 cells, per unit of area.
export function raster(X, Y, L, n) {
  const cell = L / n;
  const C = new Float32Array(n * n);
  for (let i = 0; i < X.length; i++) C[(Math.floor(Y[i] / cell) % n) * n + (Math.floor(X[i] / cell) % n)]++;
  const F = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let s = 0;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) s += C[((y + oy + n) % n) * n + ((x + ox + n) % n)];
      F[y * n + x] = s / (9 * cell * cell);
    }
  return F;
}

// ---- 2. the attraction matrix ("Particle Life"; written from memory of the common open implementations) ----
// K kinds of particle. Each pair of kinds has a number in -1..1: how much the first is drawn to the second.
// Very close, everything repels. Speed is damped every step.
export function matrix(count, L, seed, matrixSeed = seed, p = { kinds: 4, reach: 8, core: 0.3, dt: 0.02, halfLife: 0.04, force: 10 }) {
  const rand = rng(seed);
  const pick = rng(matrixSeed ^ 0x7f4a7c15);
  const M = Array.from({ length: p.kinds }, () => Array.from({ length: p.kinds }, () => pick() * 2 - 1));
  const { X, Y } = scatter(count, L, rand);
  const kind = Uint8Array.from({ length: count }, () => Math.floor(rand() * p.kinds));
  const VX = new Float64Array(count);
  const VY = new Float64Array(count);
  const grid = bins(L, p.reach, X, Y);
  const damp = Math.pow(0.5, p.dt / p.halfLife);
  function step(times = 1) {
    for (let t = 0; t < times; t++) {
      grid.fill();
      for (let i = 0; i < count; i++) {
        let fx = 0;
        let fy = 0;
        const row = M[kind[i]];
        grid.pairs(i, (j, dx, dy, r2) => {
          const d = Math.sqrt(r2) + 1e-9;
          const r = d / p.reach;
          const f = r < p.core ? r / p.core - 1 : row[kind[j]] * (1 - Math.abs(2 * r - 1 - p.core) / (1 - p.core));
          fx += (f * dx) / d;
          fy += (f * dy) / d;
        });
        VX[i] = VX[i] * damp + fx * p.reach * p.force * p.dt;
        VY[i] = VY[i] * damp + fy * p.reach * p.force * p.dt;
      }
      for (let i = 0; i < count; i++) {
        X[i] = wrap(X[i] + VX[i] * p.dt, L);
        Y[i] = wrap(Y[i] + VY[i] * p.dt, L);
      }
    }
  }
  return { step, X, Y, M };
}

// ---- 3. the energy slope (Particle Lenia; equations and numbers from its project page, as in X2) ----
// gathered: start in one square patch at the density of the project page's own example (200 in 12 by 12),
// instead of scattered over the whole world.
export function slope(count, L, seed, gathered = false, p = { muK: 4, sigmaK: 1, wK: 0.022, muG: 0.6, sigmaG: 0.15, cRep: 1, dt: 0.1 }) {
  const rand = rng(seed);
  const { X, Y } = scatter(count, L, rand);
  if (gathered) {
    const side = Math.min(L, Math.sqrt(count / (200 / 144)));
    for (let i = 0; i < count; i++) ((X[i] = L / 2 + (X[i] / L - 0.5) * side), (Y[i] = L / 2 + (Y[i] / L - 0.5) * side));
  }
  const reach = p.muK + 4 * p.sigmaK;
  const grid = bins(L, reach, X, Y);
  const peak = (x, mu, sigma) => Math.exp(-(((x - mu) / sigma) * ((x - mu) / sigma)));
  const self = peak(0, p.muK, p.sigmaK) * p.wK;
  const VX = new Float64Array(count);
  const VY = new Float64Array(count);
  function step(times = 1) {
    for (let t = 0; t < times; t++) {
      grid.fill();
      for (let i = 0; i < count; i++) {
        let U = self;
        let ux = 0;
        let uy = 0;
        let rx = 0;
        let ry = 0;
        grid.pairs(i, (j, dx, dy, r2) => {
          const r = Math.sqrt(r2) + 1e-10;
          const k = peak(r, p.muK, p.sigmaK) * p.wK;
          U += k;
          const dk = (k * -2 * (r - p.muK)) / (p.sigmaK * p.sigmaK) / r; // dK/dr over r; d r / d x_i = -dx / r
          ux -= dk * dx;
          uy -= dk * dy;
          if (r < 1) {
            rx += (p.cRep * (1 - r) * dx) / r;
            ry += (p.cRep * (1 - r) * dy) / r;
          }
        });
        const g = peak(U, p.muG, p.sigmaG);
        const dg = (g * -2 * (U - p.muG)) / (p.sigmaG * p.sigmaG);
        VX[i] = dg * ux - rx; // velocity = -(grad R - grad G)
        VY[i] = dg * uy - ry;
      }
      for (let i = 0; i < count; i++) {
        X[i] = wrap(X[i] + p.dt * VX[i], L);
        Y[i] = wrap(Y[i] + p.dt * VY[i], L);
      }
    }
  }
  return { step, X, Y };
}
