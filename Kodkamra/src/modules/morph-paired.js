// morph: how one cloud becomes another (seam S7). A morph is { kind, params (a schema), plan(A, B, opts) -> M } and
//   M = { kind, n, extra: { a, b }, bounds: { lo, hi }, at(u) -> cloud, atBeat(beat) -> cloud }
// at(0) is A and at(1) is B; n is the greater of the two counts, and `extra` declares how many points of the smaller
// cloud are there twice. No point leaves `bounds`, the box round both clouds.
// Fork A "Paired": both clouds are put in order along a space-filling curve (each inside its own box, so two shapes in
// different places still pair part to part), the k-th of one goes to the k-th of the other. Every point starts a little
// after or before its neighbours (stagger) and swings out on the way (noise), so the change reads as a cloud, not a slide.
// It runs on beats, as the Sand pet's change of form does: opts.beats says how many the whole change takes.
import { newCloud, withColumn, columnOf, boundsOf, CLOUD_TYPES } from './cloud.js';
import { kkRng, kkMorton, kkSmooth, kkClamp, fillParams } from './kk-util.js';

// the points' numbers in the order of the curve
function pairedOrder(c) {
  const { lo, hi } = boundsOf(c),
    P = c.columns.P.data,
    code = new Uint32Array(c.n),
    idx = new Uint32Array(c.n);
  for (let i = 0; i < c.n; i++) {
    code[i] = kkMorton(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], lo, hi);
    idx[i] = i;
  }
  return idx.sort((a, b) => code[a] - code[b] || a - b);
}
export const PAIRED_PARAMS = {
  seed: { type: 'int', default: 1, min: 0 },
  noise: { type: 'number', default: 0.15, min: 0, max: 2 }, // how far a point swings out, as a share of its journey
  stagger: { type: 'number', default: 0.5, min: 0, max: 4 }, // how much later the last point starts than the first, in whole changes
  beats: { type: 'number', default: 4, min: 0.01, max: 4096 },
};
export function pairedPlan(A, B, opts = {}) {
  if (!A.n || !B.n) throw new Error('morph: an empty cloud cannot be paired');
  if (A.units !== B.units || A.up !== B.up) throw new Error('morph: the two clouds differ in units or in up');
  const o = fillParams(PAIRED_PARAMS, opts),
    n = Math.max(A.n, B.n),
    oa = pairedOrder(A),
    ob = pairedOrder(B),
    ia = new Uint32Array(n),
    ib = new Uint32Array(n),
    rnd = kkRng(o.seed),
    late = new Float32Array(n),
    swing = new Float32Array(n * 3),
    ba = boundsOf(A),
    bb = boundsOf(B),
    bounds = { lo: ba.lo.map((v, k) => Math.min(v, bb.lo[k])), hi: ba.hi.map((v, k) => Math.max(v, bb.hi[k])) },
    PA = A.columns.P.data,
    PB = B.columns.P.data;
  for (let k = 0; k < n; k++) {
    ia[k] = oa[Math.floor((k * A.n) / n)];
    ib[k] = ob[Math.floor((k * B.n) / n)];
    late[k] = rnd();
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z),
      d = Math.hypot(PB[ib[k] * 3] - PA[ia[k] * 3], PB[ib[k] * 3 + 1] - PA[ia[k] * 3 + 1], PB[ib[k] * 3 + 2] - PA[ia[k] * 3 + 2]) * o.noise;
    swing.set([r * Math.cos(a) * d, z * d, r * Math.sin(a) * d], k * 3);
  }
  // every column either cloud has, each read with its default where it is missing
  const names = [...new Set([...Object.keys(A.columns), ...Object.keys(B.columns)])].filter((name) => {
    try {
      const x = columnOf(A, name), y = columnOf(B, name);
      return x.size === y.size && x.type === y.type;
    } catch {
      return false; // a column only one has, with no default: it cannot be carried across
    }
  });
  const cols = names.map((name) => ({ name, a: columnOf(A, name), b: columnOf(B, name) }));
  const M = {
    kind: 'paired',
    n,
    extra: { a: n - A.n, b: n - B.n },
    bounds,
    beats: o.beats,
    at(u) {
      const uu = kkClamp(u, 0, 1);
      let c = newCloud(n, { units: A.units, up: A.up });
      for (const { name, a, b } of cols) {
        const size = a.size,
          out = new CLOUD_TYPES[a.type](n * size),
          isP = name === 'P';
        for (let k = 0; k < n; k++) {
          const s = kkSmooth(uu * (1 + o.stagger) - o.stagger * late[k]),
            arc = isP ? Math.sin(Math.PI * s) : 0;
          for (let j = 0; j < size; j++) {
            let v = a.data[ia[k] * size + j] * (1 - s) + b.data[ib[k] * size + j] * s;
            if (isP) v = kkClamp(v + swing[k * 3 + j] * arc, bounds.lo[j], bounds.hi[j]);
            out[k * size + j] = v;
          }
        }
        c = withColumn(c, name, size, a.type, out);
      }
      return c;
    },
    atBeat(beat) {
      return M.at(beat / o.beats);
    },
  };
  return M;
}
// the registry (a new morph is done when checkMorph and the morph facts pass)
export const MORPHS = { paired: { kind: 'paired', params: PAIRED_PARAMS, plan: pairedPlan } };
