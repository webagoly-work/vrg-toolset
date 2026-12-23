// Sand pet lab, experiment X1: three rules, each steppable in three update orders.
//   sync:  every cell reads the old state, all change at once
//   order: cells are visited one by one in a fresh random order each step; each sees the changes made so far
//   half:  each cell changes with probability 0.5, reading the old state; two such passes count as one step
// So every scheme gives each cell one update per step on average.
import { rng } from '../x0/worlds.mjs';

// A rule: fields (how many values per cell), init(n, rand) -> [Float32Array...], and
// cell(S, i, n, out): writes the cell's next values into out[0..fields-1], reading only S.
export const grayScott = {
  name: 'Gray-Scott spots',
  fields: 2,
  p: { F: 0.035, k: 0.065, Du: 0.16, Dv: 0.08 },
  init(n, rand) {
    const u = new Float32Array(n * n).fill(1);
    const v = new Float32Array(n * n);
    for (let b = 0; b < 2; b++) {
      const cx = Math.floor(rand() * n);
      const cy = Math.floor(rand() * n);
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const i = ((cy + dy + n) % n) * n + ((cx + dx + n) % n);
          u[i] = 0.5;
          v[i] = 0.25 + 0.02 * rand();
        }
    }
    return [u, v];
  },
  cell(S, i, n, out) {
    const u = S[0];
    const v = S[1];
    const p = this.p;
    const x = i % n;
    const y0 = i - x;
    const l = y0 + ((x + n - 1) % n);
    const r = y0 + ((x + 1) % n);
    const up = (i - n + n * n) % (n * n);
    const dn = (i + n) % (n * n);
    const uu = u[i];
    const vv = v[i];
    const re = uu * vv * vv;
    out[0] = uu + p.Du * (u[up] + u[dn] + u[l] + u[r] - 4 * uu) - re + p.F * (1 - uu);
    out[1] = vv + p.Dv * (v[up] + v[dn] + v[l] + v[r] - 4 * vv) + re - (p.F + p.k) * vv;
  },
  show: (S) => S[1],
};

const moore = (i, n) => {
  const x = i % n;
  const y = (i - x) / n;
  const xl = (x + n - 1) % n;
  const xr = (x + 1) % n;
  const yu = ((y + n - 1) % n) * n;
  const yd = ((y + 1) % n) * n;
  const y0 = y * n;
  return [yu + xl, yu + x, yu + xr, y0 + xl, y0 + xr, yd + xl, yd + x, yd + xr];
};

// Cyclic automaton: K states in a ring; a cell steps to the next state when a neighbour is already there.
export const cyclic = {
  name: 'cyclic automaton',
  fields: 1,
  K: 8,
  init(n, rand) {
    return [new Float32Array(n * n).map(() => Math.floor(rand() * this.K))];
  },
  cell(S, i, n, out) {
    const s = S[0];
    const next = (s[i] + 1) % this.K;
    out[0] = s[i];
    for (const j of moore(i, n))
      if (s[j] === next) {
        out[0] = next;
        return;
      }
  },
  show(S) {
    return S[0].map((x) => (x / this.K) * 0.5);
  },
};

// Conway's Life: the known case of a rule whose structures depend on the synchronous tick.
export const life = {
  name: 'Life',
  fields: 1,
  density: 0.35,
  init(n, rand) {
    return [new Float32Array(n * n).map(() => (rand() < this.density ? 1 : 0))];
  },
  cell(S, i, n, out) {
    const s = S[0];
    let k = 0;
    for (const j of moore(i, n)) k += s[j];
    out[0] = k === 3 || (k === 2 && s[i] === 1) ? 1 : 0;
  },
  show: (S) => S[0].map((x) => x * 0.49),
};

export const SCHEMES = ['sync', 'order', 'half'];

export function world(rule, n, seed, scheme, start) {
  const rand = rng(seed);
  const S = start || rule.init(n, rand);
  const pick = rng(seed ^ 0x2545f491); // the update order has its own stream, so every scheme starts from the same state
  const N = n * n;
  const buf = S.map(() => new Float32Array(N));
  const out = new Float32Array(rule.fields);
  const perm = Uint32Array.from({ length: N }, (_, i) => i);
  const chosen = new Uint8Array(N);
  function pass(prob) {
    for (let i = 0; i < N; i++) {
      chosen[i] = prob >= 1 || pick() < prob ? 1 : 0;
      if (!chosen[i]) continue;
      rule.cell(S, i, n, out);
      for (let f = 0; f < S.length; f++) buf[f][i] = out[f];
    }
    for (let f = 0; f < S.length; f++) for (let i = 0; i < N; i++) if (chosen[i]) S[f][i] = buf[f][i];
  }
  function step(times = 1) {
    for (let t = 0; t < times; t++) {
      if (scheme === 'sync') pass(1);
      else if (scheme === 'half') (pass(0.5), pass(0.5));
      else {
        for (let i = N - 1; i > 0; i--) {
          const j = Math.floor(pick() * (i + 1));
          const k = perm[i];
          perm[i] = perm[j];
          perm[j] = k;
        }
        for (let q = 0; q < N; q++) {
          const i = perm[q];
          rule.cell(S, i, n, out);
          for (let f = 0; f < S.length; f++) S[f][i] = out[f];
        }
      }
    }
  }
  return { step, S, frame: () => Float32Array.from(rule.show(S)), name: rule.name + ' / ' + scheme };
}
