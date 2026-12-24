// Sand pet lab, experiment X0: the three reference worlds.
// All three are n-by-n grids of one value per cell, wrapped at the edges, and give one frame per sample.
//   dividing: Gray-Scott spots that grow and divide (Pearson 1993; equations below, parameters tuned here)
//   frozen:   one frame of that world, held still
//   noise:    that same frame with its cells shuffled anew at every sample
// So frozen and noise hold exactly the same values; they differ only in order, in space and in time.

export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled(frame, rand) {
  const out = Float32Array.from(frame);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = out[i];
    out[i] = out[j];
    out[j] = t;
  }
  return out;
}

// Gray-Scott:  u' = Du lap(u) - u v^2 + F (1 - u),   v' = Dv lap(v) + u v^2 - (F + k) v
// Five-point Laplacian, forward Euler, dt = 1.
export const SPOTS = { F: 0.035, k: 0.065, Du: 0.16, Dv: 0.08 };

export function grayScott(n, seed, p = SPOTS, blobs = 2) {
  const rand = rng(seed);
  let u = new Float32Array(n * n).fill(1);
  let v = new Float32Array(n * n);
  for (let b = 0; b < blobs; b++) {
    const cx = Math.floor(rand() * n);
    const cy = Math.floor(rand() * n);
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const i = ((cy + dy + n) % n) * n + ((cx + dx + n) % n);
        u[i] = 0.5;
        v[i] = 0.25 + 0.02 * rand();
      }
  }
  let u2 = new Float32Array(n * n);
  let v2 = new Float32Array(n * n);
  let feed = p.F;
  let spent = 0; // all the food that has flowed in so far: the sum of F (1 - u) over cells and steps
  function step(times) {
    for (let s = 0; s < times; s++) {
      for (let y = 0; y < n; y++) {
        const yu = ((y + n - 1) % n) * n;
        const yd = ((y + 1) % n) * n;
        const y0 = y * n;
        for (let x = 0; x < n; x++) {
          const xl = (x + n - 1) % n;
          const xr = (x + 1) % n;
          const i = y0 + x;
          const uu = u[i];
          const vv = v[i];
          const r = uu * vv * vv;
          const fed = feed * (1 - uu);
          spent += fed;
          u2[i] = uu + p.Du * (u[yu + x] + u[yd + x] + u[y0 + xl] + u[y0 + xr] - 4 * uu) - r + fed;
          v2[i] = vv + p.Dv * (v[yu + x] + v[yd + x] + v[y0 + xl] + v[y0 + xr] - 4 * vv) + r - (p.F + p.k) * vv;
        }
      }
      let t = u;
      u = u2;
      u2 = t;
      t = v;
      v = v2;
      v2 = t;
    }
  }
  // starve: no more food flows in; what is there still reacts and still decays as before
  // wipe: where inside(x, y) holds, the body is removed and the food set back to full (bare ground)
  function wipe(inside) {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (inside(x + 0.5, y + 0.5)) ((u[y * n + x] = 1), (v[y * n + x] = 0));
  }
  return { step, frame: () => Float32Array.from(v), spent: () => spent, starve: () => (feed = 0), wipe };
}

// Each world: next() gives the frame of the next sample.
export function dividing(n, seed, every) {
  const gs = grayScott(n, seed);
  return { name: 'dividing', next: () => (gs.step(every), gs.frame()), spent: gs.spent, starve: gs.starve };
}

export function frozen(n, seed, every, heldAt) {
  const gs = grayScott(n, seed);
  gs.step(every * heldAt);
  const held = gs.frame();
  return { name: 'frozen', next: () => held, spent: () => 0, starve: () => {} }; // held for nothing: no supply to cut
}

export function noise(n, seed, every, heldAt) {
  const held = frozen(n, seed, every, heldAt).next();
  const rand = rng(seed ^ 0x9e3779b9);
  return { name: 'noise', next: () => shuffled(held, rand), spent: () => 0, starve: () => {} };
}
