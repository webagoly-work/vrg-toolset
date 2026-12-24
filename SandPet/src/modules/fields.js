// fields: a small sheet of living pattern. Two substances react and spread on a grid that wraps round at its edges, and from
// that alone come spots that hold their distance, divide and drift (Gray-Scott), or one substance that settles into stripes
// of one width (Swift-Hohenberg). Nothing places the pattern; it forms itself, differently for every seed. Turn the reaction
// down and it blurs away. The equations are the textbook ones, as VisualPDE.com shows them (docs/sand-pet/FIELDS.md); the
// code is ours. No page.
export const PATTERNS = ['spots', 'stripes', 'none'];
export const PATTERN_NAMES = { spots: 'Spots', stripes: 'Stripes', none: 'Scattered' };
// a small random number maker, so that a seed always gives the same pattern
export function seeded(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), a | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
export const newSheet = (w, h) => ({
  w,
  h,
  n: w * h,
  u: new Float32Array(w * h),
  v: new Float32Array(w * h),
  a: new Float32Array(w * h),
  b: new Float32Array(w * h),
  kind: '',
  seed: 0,
  age: 0,
  acc: 0,
});
// begin a pattern: spots from a few drops of the second substance, stripes from faint noise
export function sowSheet(F, kind, seed) {
  const r = seeded(seed);
  F.kind = kind;
  F.seed = seed;
  F.age = 0;
  F.acc = 0;
  if (kind === 'spots') {
    F.u.fill(1);
    F.v.fill(0);
    for (let d = 0, n = Math.max(3, Math.round(F.n / 180)); d < n; d++) {
      const cx = Math.floor(r() * F.w),
        cy = Math.floor(r() * F.h);
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const c = ((cx + i + F.w) % F.w) + ((cy + j + F.h) % F.h) * F.w;
          F.u[c] = 0.5;
          F.v[c] = 0.25 + 0.1 * r();
        }
    }
  } else {
    for (let c = 0; c < F.n; c++) ((F.u[c] = (r() - 0.5) * 0.2), (F.v[c] = 0));
  }
  return F;
}
// the spread of a substance: how much each cell differs from its four neighbours, on a sheet that wraps round
function spread(F, s, out) {
  const { w, h } = F;
  for (let j = 0; j < h; j++) {
    const up = ((j + h - 1) % h) * w,
      dn = ((j + 1) % h) * w,
      row = j * w;
    for (let i = 0; i < w; i++) {
      const l = (i + w - 1) % w,
        rr = (i + 1) % w;
      out[row + i] = s[row + l] + s[row + rr] + s[up + i] + s[dn + i] - 4 * s[row + i];
    }
  }
}
// Gray-Scott, one step: u feeds v (u v v), u is fed, v is removed. react 1 is the living pattern; at 0 nothing reacts, v dies away and
// u evens out: the pattern dissolves.
const GSC = { f: 0.035, k: 0.065, Du: 0.16, Dv: 0.08 };
function spotsStep(F, react) {
  const { u, v, a, b, n } = F;
  spread(F, u, a);
  spread(F, v, b);
  for (let c = 0; c < n; c++) {
    const uvv = u[c] * v[c] * v[c] * react;
    u[c] += GSC.Du * a[c] - uvv + GSC.f * (1 - u[c]);
    v[c] += GSC.Dv * b[c] + uvv - (GSC.f + GSC.k) * v[c];
  }
}
// Swift-Hohenberg, one step: u grows where it waves at one width (q) and is held back by its own cube. react scales the growth (r):
// below zero nothing can grow and the stripes sink away.
const SHC = { r: 0.3, q: 1.0, dt: 0.03 };
function stripesStep(F, react) {
  const { u, v, a, b, n } = F,
    r = SHC.r * (react * 2 - 1);
  spread(F, u, a);
  for (let c = 0; c < n; c++) v[c] = SHC.q * u[c] + a[c]; // (q + lap) u
  spread(F, v, b);
  for (let c = 0; c < n; c++) u[c] += SHC.dt * (r * u[c] - (SHC.q * v[c] + b[c]) - u[c] * u[c] * u[c]);
}
export function stepSheet(F, steps, react) {
  const k = react == null ? 1 : react;
  for (let s = 0; s < steps; s++) {
    if (F.kind === 'spots') spotsStep(F, k);
    else if (F.kind === 'stripes') stripesStep(F, k);
    F.age++;
  }
  return F;
}
// how many steps a pattern needs to be there from nothing, and how many it takes each second while it lives (it drifts slowly)
export const GROWN = { spots: 2600, stripes: 2200, none: 0 },
  PACE = { spots: 30, stripes: 12, none: 0 };
// time goes by: the pattern lives on at its own slow pace, whatever the frame rate; never more than a few steps at once
export function liveSheet(F, dt, react) {
  F.acc += dt * (PACE[F.kind] || 0);
  const steps = Math.min(8, Math.floor(F.acc));
  F.acc -= Math.floor(F.acc);
  return stepSheet(F, steps, react);
}
// the pattern at a cell and at a point (x, y in 0..1, wrapping): about 0 where there is none, about 1 at the middle of a spot or stripe
export const sheetAt = (F, c) => (F.kind === 'spots' ? Math.min(1, F.v[c] * 3.2) : F.kind === 'stripes' ? Math.min(1, Math.max(0, F.u[c] * 1.6)) : 0);
export function sheetSample(F, x, y) {
  const fx = (((x % 1) + 1) % 1) * F.w,
    fy = (((y % 1) + 1) % 1) * F.h,
    i = Math.floor(fx) % F.w,
    j = Math.floor(fy) % F.h,
    i1 = (i + 1) % F.w,
    j1 = (j + 1) % F.h,
    tx = fx - Math.floor(fx),
    ty = fy - Math.floor(fy);
  return (
    (sheetAt(F, i + j * F.w) * (1 - tx) + sheetAt(F, i1 + j * F.w) * tx) * (1 - ty) +
    (sheetAt(F, i + j1 * F.w) * (1 - tx) + sheetAt(F, i1 + j1 * F.w) * tx) * ty
  );
}
// how much pattern there is at all (0..1): the share of the sheet it covers
export function sheetAlive(F) {
  let m = 0;
  for (let c = 0; c < F.n; c++) if (sheetAt(F, c) > 0.5) m++;
  return m / F.n;
}
// is every number on it still a number, and within bounds?
export function sheetSound(F) {
  for (let c = 0; c < F.n; c++) if (!(Math.abs(F.u[c]) < 4) || !(Math.abs(F.v[c]) < 4)) return false;
  return true;
}
// a pattern ready-grown for a seed
export const grownSheet = (w, h, kind, seed) => stepSheet(sowSheet(newSheet(w, h), kind, seed), GROWN[kind] || 0, 1);
