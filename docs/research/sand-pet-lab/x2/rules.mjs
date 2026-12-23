// Sand pet lab, experiment X2: three ways to hold matter.
//   lenia:     a kernel rule that adds and removes matter freely (Chan 2019), values kept in 0..1
//   flow:      the same kernel and growth numbers, but matter is only moved, never made or lost
//              (Flow-Lenia, Plantec et al. 2023, equations 5 to 7; dt 0.2, s 0.65, n 2 as published)
//   particles: a fixed number of particles moving down an energy slope
//              (Particle Lenia, Mordvintsev et al.; equations and default numbers from the project page)
import { rng } from '../x0/worlds.mjs';

// ---- the shared kernel: one smooth ring of radius R, weights summing to 1 ----
export function ring(R) {
  const off = [];
  let sum = 0;
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      const rho = Math.hypot(dx, dy) / R;
      if (rho <= 0 || rho >= 1) continue;
      const w = Math.exp(4 - 1 / (rho * (1 - rho)));
      off.push([dx, dy, w]);
      sum += w;
    }
  return off.map(([dx, dy, w]) => [dx, dy, w / sum]);
}

// K * A on a wrapped grid, through a padded copy so the inner loop has no wrapping.
function potential(A, n, R, kernel, pad, U) {
  const m = n + 2 * R;
  for (let y = 0; y < m; y++) {
    const sy = (y - R + n) % n;
    for (let x = 0; x < m; x++) pad[y * m + x] = A[sy * n + ((x - R + n) % n)];
  }
  const idx = kernel.idx;
  const wt = kernel.wt;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const base = (y + R) * m + (x + R);
      let s = 0;
      for (let k = 0; k < idx.length; k++) s += wt[k] * pad[base + idx[k]];
      U[y * n + x] = s;
    }
}

const growth = (u, mu, sigma) => 2 * Math.exp(-((u - mu) * (u - mu)) / (2 * sigma * sigma)) - 1;

// One random start: the rule's two numbers and a patch of noise in the middle. Both field arms use the same one.
export function start(n, seed) {
  const rand = rng(seed);
  const mu = 0.05 + 0.45 * rand();
  const sigma = 0.001 + 0.199 * rand();
  const A = new Float32Array(n * n);
  const h = 10;
  for (let y = n / 2 - h; y < n / 2 + h; y++) for (let x = n / 2 - h; x < n / 2 + h; x++) A[y * n + x] = rand();
  return { mu, sigma, A };
}

export function field(kind, n, seed, R = 7, dt = 0.2) {
  const { mu, sigma, A: A0 } = start(n, seed);
  let A = A0;
  const off = ring(R);
  const m = n + 2 * R;
  const kernel = { idx: Int32Array.from(off, ([dx, dy]) => dy * m + dx), wt: Float32Array.from(off, (o) => o[2]) };
  const pad = new Float32Array(m * m);
  const U = new Float32Array(n * n);
  const G = new Float32Array(n * n);
  let B = new Float32Array(n * n);
  const s = 0.65;
  const thetaA = 2; // critical mass; the paper's own value was not seen, this one is from a third-party port
  const reach = 5 - s;
  const at = (F, x, y) => F[((y + n) % n) * n + ((x + n) % n)];
  const sobelX = (F, x, y) => at(F, x + 1, y - 1) + 2 * at(F, x + 1, y) + at(F, x + 1, y + 1) - at(F, x - 1, y - 1) - 2 * at(F, x - 1, y) - at(F, x - 1, y + 1);
  const sobelY = (F, x, y) => at(F, x - 1, y + 1) + 2 * at(F, x, y + 1) + at(F, x + 1, y + 1) - at(F, x - 1, y - 1) - 2 * at(F, x, y - 1) - at(F, x + 1, y - 1);
  function step(times = 1) {
    for (let t = 0; t < times; t++) {
      potential(A, n, R, kernel, pad, U);
      for (let i = 0; i < G.length; i++) G[i] = growth(U[i], mu, sigma);
      if (kind === 'lenia') {
        for (let i = 0; i < A.length; i++) A[i] = Math.min(1, Math.max(0, A[i] + dt * G[i]));
        continue;
      }
      B.fill(0);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const a = A[y * n + x];
          if (a <= 0) continue;
          const alpha = Math.min(1, (a / thetaA) * (a / thetaA));
          const fx = (1 - alpha) * sobelX(G, x, y) - alpha * sobelX(A, x, y);
          const fy = (1 - alpha) * sobelY(G, x, y) - alpha * sobelY(A, x, y);
          const mx = x + 0.5 + Math.max(-reach, Math.min(reach, dt * fx));
          const my = y + 0.5 + Math.max(-reach, Math.min(reach, dt * fy));
          for (let cy = Math.floor(my - s); cy <= Math.floor(my + s); cy++) {
            const oy = Math.min(my + s, cy + 1) - Math.max(my - s, cy);
            if (oy <= 0) continue;
            for (let cx = Math.floor(mx - s); cx <= Math.floor(mx + s); cx++) {
              const ox = Math.min(mx + s, cx + 1) - Math.max(mx - s, cx);
              if (ox > 0) B[((cy + n) % n) * n + ((cx + n) % n)] += (a * ox * oy) / (4 * s * s);
            }
          }
        }
      const T = A;
      A = B;
      B = T;
    }
  }
  return { step, frame: () => Float32Array.from(A), mass: () => A.reduce((p, q) => p + q, 0), mu, sigma };
}

// ---- particles ----
const peak = (x, mu, sigma) => Math.exp(-(((x - mu) / sigma) * ((x - mu) / sigma)));
function kernelWeight(mu, sigma) {
  // so that the kernel's integral over the plane is 1 (as calc_K_weight on the project page)
  const a = Math.max(mu - 4 * sigma, 0);
  const b = mu + 4 * sigma;
  let sum = 0;
  for (let i = 0; i <= 50; i++) {
    const r = a + ((b - a) * i) / 50;
    sum += peak(r, mu, sigma) * r * (i === 0 || i === 50 ? 0.5 : 1);
  }
  return 1 / (sum * ((b - a) / 50) * 2 * Math.PI);
}

export function particles(seed, count = 200, dt = 0.1) {
  const rand = rng(seed);
  // the published rule is mu_k 4, sigma_k 1, mu_g 0.6, sigma_g 0.15, c_rep 1; a random start draws round those
  const p = { muK: 2 + 4 * rand(), sigmaK: 0.5 + rand(), muG: 0.2 + 0.8 * rand(), sigmaG: 0.05 + 0.25 * rand(), cRep: 1 };
  p.wK = kernelWeight(p.muK, p.sigmaK);
  const X = new Float64Array(count);
  const Y = new Float64Array(count);
  for (let i = 0; i < count; i++) ((X[i] = (rand() - 0.5) * 12), (Y[i] = (rand() - 0.5) * 12));
  const ux = new Float64Array(count);
  const uy = new Float64Array(count);
  const rx = new Float64Array(count);
  const ry = new Float64Array(count);
  const Uv = new Float64Array(count);
  function step(times = 1) {
    for (let t = 0; t < times; t++) {
      ux.fill(0);
      uy.fill(0);
      rx.fill(0);
      ry.fill(0);
      Uv.fill(peak(0, p.muK, p.sigmaK) * p.wK);
      for (let i = 0; i < count; i++)
        for (let j = i + 1; j < count; j++) {
          const dx = X[i] - X[j];
          const dy = Y[i] - Y[j];
          const r = Math.sqrt(dx * dx + dy * dy) + 1e-10;
          const k = peak(r, p.muK, p.sigmaK) * p.wK;
          Uv[i] += k;
          Uv[j] += k;
          const dk = (k * -2 * (r - p.muK)) / (p.sigmaK * p.sigmaK) / r; // dK/dr over r
          ux[i] += dk * dx;
          uy[i] += dk * dy;
          ux[j] -= dk * dx;
          uy[j] -= dk * dy;
          if (r < 1) {
            const f = (-p.cRep * (1 - r)) / r; // dR/dr over r
            rx[i] += f * dx;
            ry[i] += f * dy;
            rx[j] -= f * dx;
            ry[j] -= f * dy;
          }
        }
      for (let i = 0; i < count; i++) {
        const g = peak(Uv[i], p.muG, p.sigmaG);
        const dg = (g * -2 * (Uv[i] - p.muG)) / (p.sigmaG * p.sigmaG);
        X[i] += dt * (dg * ux[i] - rx[i]); // velocity = -(grad R - grad G)
        Y[i] += dt * (dg * uy[i] - ry[i]);
      }
    }
  }
  // seen as a field: each particle a soft dot, on an n-by-n window of unit cells round the starting point
  function frame(n = 64) {
    const F = new Float32Array(n * n);
    for (let i = 0; i < count; i++) {
      const cx = X[i] + n / 2;
      const cy = Y[i] + n / 2;
      for (let y = Math.floor(cy) - 2; y <= Math.floor(cy) + 2; y++)
        for (let x = Math.floor(cx) - 2; x <= Math.floor(cx) + 2; x++) {
          if (x < 0 || y < 0 || x >= n || y >= n) continue;
          const d2 = (x + 0.5 - cx) * (x + 0.5 - cx) + (y + 0.5 - cy) * (y + 0.5 - cy);
          F[y * n + x] += 0.5 * Math.exp(-d2);
        }
    }
    return F;
  }
  const inside = (n = 64) => X.reduce((k, x, i) => k + (Math.abs(x) < n / 2 && Math.abs(Y[i]) < n / 2 ? 1 : 0), 0) / count;
  return { step, frame, inside, p, X, Y };
}
