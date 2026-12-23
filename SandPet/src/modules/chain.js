import { LC } from './limbs.js';
// chain: the weight of a limb. limbs.js says where each joint of a limb means to be; here every joint also has inertia.
// The root goes where the body takes it at once; each joint after it wants its pose from the joint before it, is held more
// loosely the nearer the tip, drags in what surrounds it, and never stretches from its neighbour (a spring-bone chain). So a movement of the body runs down the limb as a wave that
// arrives late and overshoots a little at the tip: follow-through, the thing a formula drawn fresh each frame cannot have.
// A limb that must do a job (a leg that walks, a wing that beats, a taut strand) shows little of this; hair, arms, fins and
// trails show all of it.
// Joints sit closer together toward the tip (about 3 : 1 root to tip), as on the Founder's traced reference strand.
export const VMAX = 1.8;
export const NODES = 13; // joints per limb, root included
export const nodeS = (i) => {
  const u = i / (NODES - 1);
  return u + 0.5 * u * (1 - u);
}; // where joint i sits along the limb, 0..1
export const newChains = () => ({
  x: new Float32Array(9 * NODES * 3),
  v: new Float32Array(9 * NODES * 3),
  d: new Float32Array(9 * NODES * 3),
  T: new Float32Array(9 * NODES * 3),
  ok: new Uint8Array(9),
  g: new Float32Array(9),
});
// how firmly a limb holds its pose, from what it is doing: a leg that walks, a wing that beats or a taut strand is firm; hair, arms and trails are loose
export const firmOf = (p) => Math.max(0, Math.min(1, p[14] * 2.2 + p[13] * 9 + p[16] * 5 + p[12] * 2 + (p[1] < 0.004 ? 0.8 : 0)));
// one frame. K: the skeleton in the world (skeleton.js toWorld), whose limb bones say which limb and joints they join. o: L (limbs),
// drag (1 = air, more in fluid), loose (0..1, how much weight shows; 0 = the old stiff limbs). Moves the limb bones of K in place.
export function swayLimbs(C, K, dt, o) {
  const L = o.L,
    T = C.T,
    x = C.x,
    v = C.v,
    d = C.d,
    N = NODES;
  if (!(dt > 0) || o.loose <= 0) {
    C.ok.fill(0);
    return C;
  }
  for (let b = 0; b < K.n; b++) {
    const j = K.lj[b];
    if (j < 0 || K.na[b] === K.nb[b]) continue;
    const o3 = b * 3,
      ia = (j * N + K.na[b]) * 3,
      ib = (j * N + K.nb[b]) * 3;
    for (let k = 0; k < 3; k++) {
      T[ia + k] = K.a[o3 + k];
      T[ib + k] = K.b[o3 + k];
    }
  }
  const sub = Math.max(2, Math.min(8, Math.ceil(dt / 0.006))),
    h = dt / sub; // small steps, so a slow frame cannot make it jitter
  for (let j = 0; j < 9; j++) {
    if (j >= L) {
      C.ok[j] = 0;
      continue;
    }
    const q = j * N * 3;
    let snap = !C.ok[j];
    if (!snap) {
      const e = q + (N - 1) * 3;
      if (Math.hypot(x[e] - T[e], x[e + 1] - T[e + 1], x[e + 2] - T[e + 2]) > 0.9) snap = true;
    }
    if (snap) {
      for (let i = 0; i < N * 3; i++) {
        x[q + i] = T[q + i];
        v[q + i] = 0;
        d[q + i] = 0;
      }
      C.ok[j] = 1;
      continue;
    }
    const firm = firmOf(LC[j]);
    C.g[j] = (1 - firm) * (1 - firm);
    const tipK = o.loose <= 0 ? 900 : (7 + 520 * firm) / o.loose,
      rootK = Math.max(300, tipK),
      kr = o.loose <= 0 ? 0 : 45,
      zeta = (0.6 + 0.35 * firm) * o.drag;
    for (let s = 0; s < sub; s++) {
      x[q] = T[q];
      x[q + 1] = T[q + 1];
      x[q + 2] = T[q + 2];
      for (let i = 1; i < N; i++) {
        const p = q + i * 3,
          u = nodeS(i),
          w = (1 - u) * (1 - u),
          k = tipK + (rootK - tipK) * w,
          c = 2 * zeta * Math.sqrt(k + kr);
        let len = 0; // damped enough that a wobble dies as it runs down the limb instead of growing
        const ox = x[p],
          oy = x[p + 1],
          oz = x[p + 2];
        for (let a = 0; a < 3; a++) {
          const t = T[p + a] - T[p - 3 + a];
          len += t * t;
          v[p + a] = (v[p + a] + (k * (T[p + a] - x[p + a]) + kr * (x[p - 3 + a] + t - x[p + a])) * h) / (1 + c * h);
        }
        {
          const sp = Math.hypot(v[p], v[p + 1], v[p + 2]),
            f = sp > VMAX ? VMAX / sp : 1;
          x[p] += v[p] * f * h;
          x[p + 1] += v[p + 1] * f * h;
          x[p + 2] += v[p + 2] * f * h;
        } // no whip-crack: a tip never outruns what its grains can follow   // it wants its place, and its pose from the joint before it, wherever that joint now is
        // it never stretches: keep each joint at its distance from the one before; its speed is what it really moved
        len = Math.sqrt(len);
        const dx = x[p] - x[p - 3],
          dy = x[p + 1] - x[p - 2],
          dz = x[p + 2] - x[p - 1],
          dl = Math.hypot(dx, dy, dz);
        if (dl > 1e-7) {
          const f = len / dl;
          x[p] = x[p - 3] + dx * f;
          x[p + 1] = x[p - 2] + dy * f;
          x[p + 2] = x[p - 1] + dz * f;
        }
        v[p] = (x[p] - ox) / h;
        v[p + 1] = (x[p + 1] - oy) / h;
        v[p + 2] = (x[p + 2] - oz) / h;
      }
    }
  }
  const same = C.sig === K.sig;
  C.sig = K.sig;
  // lay the difference over the bones (a rib across a blade moves with its joint)
  for (let b = 0; b < K.n; b++) {
    const j = K.lj[b];
    if (j < 0 || j >= L) continue;
    const o3 = b * 3,
      ia = (j * N + K.na[b]) * 3,
      ib = (j * N + K.nb[b]) * 3;
    const g = C.g[j];
    for (let k = 0; k < 3; k++) {
      const da = g * (x[ia + k] - T[ia + k]),
        db = g * (x[ib + k] - T[ib + k]);
      K.a[o3 + k] += da;
      K.b[o3 + k] += db;
      if (same) {
        K.va[o3 + k] += da / dt;
        K.vb[o3 + k] += db / dt;
      }
    }
  } // toWorld measured each bone's speed from where it stood last frame, which already held last frame's difference
  for (let i = 0; i < L * N * 3; i++) d[i] = x[i] - T[i];
  return C;
}
