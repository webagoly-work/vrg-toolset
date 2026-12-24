// Sand pet lab, experiment X4: a trail network (after Jones 2010, "Physarum" transport networks; written from memory
// of the paper's rule, without its one-agent-per-cell collision rule).
// Agents move over a grid of trail. Each step an agent reads the trail at three points ahead (left, centre, right),
// turns toward the strongest, moves one cell forward and lays trail where it lands. The trail spreads to its
// neighbours and fades. Nothing else holds the agents together.
import { rng } from '../x0/worlds.mjs';

export function trailNetwork(n, count, seed, p = { sensorAngle: 22.5, turn: 45, sensorReach: 9, speed: 1, lay: 5, fade: 0.1 }, from = null) {
  const rand = rng(seed);
  if (from) count = from.X.length;
  const X = from ? Float64Array.from(from.X) : Float64Array.from({ length: count }, () => rand() * n);
  const Y = from ? Float64Array.from(from.Y) : Float64Array.from({ length: count }, () => rand() * n);
  const H = from ? Float64Array.from(from.H) : Float64Array.from({ length: count }, () => rand() * 2 * Math.PI);
  let T = from ? Float32Array.from(from.T) : new Float32Array(n * n);
  let T2 = new Float32Array(n * n);
  const sa = (p.sensorAngle * Math.PI) / 180;
  const ta = (p.turn * Math.PI) / 180;
  const wrap = (v) => ((v % n) + n) % n;
  const at = (x, y) => T[Math.floor(wrap(y)) * n + Math.floor(wrap(x))];
  function step(times = 1) {
    for (let t = 0; t < times; t++) {
      for (let i = 0; i < count; i++) {
        const h = H[i];
        const c = at(X[i] + p.sensorReach * Math.cos(h), Y[i] + p.sensorReach * Math.sin(h));
        const l = at(X[i] + p.sensorReach * Math.cos(h + sa), Y[i] + p.sensorReach * Math.sin(h + sa));
        const r = at(X[i] + p.sensorReach * Math.cos(h - sa), Y[i] + p.sensorReach * Math.sin(h - sa));
        if (c < l && c < r) H[i] += rand() < 0.5 ? ta : -ta;
        else if (l > c && l > r) H[i] += ta;
        else if (r > c && r > l) H[i] -= ta;
        X[i] = wrap(X[i] + p.speed * Math.cos(H[i]));
        Y[i] = wrap(Y[i] + p.speed * Math.sin(H[i]));
        T[Math.floor(Y[i]) * n + Math.floor(X[i])] += p.lay;
      }
      for (let y = 0; y < n; y++) {
        const yu = ((y + n - 1) % n) * n;
        const yd = ((y + 1) % n) * n;
        const y0 = y * n;
        for (let x = 0; x < n; x++) {
          const xl = (x + n - 1) % n;
          const xr = (x + 1) % n;
          T2[y0 + x] = ((T[yu + xl] + T[yu + x] + T[yu + xr] + T[y0 + xl] + T[y0 + x] + T[y0 + xr] + T[yd + xl] + T[yd + x] + T[yd + xr]) / 9) * (1 - p.fade);
        }
      }
      const s = T;
      T = T2;
      T2 = s;
    }
  }
  const state = () => ({ X, Y, H, T });
  const again = (tag, st) => trailNetwork(n, 0, (seed ^ Math.imul(tag, 0x9e3779b1)) >>> 0, p, st);
  return {
    step,
    X,
    Y,
    trail: () => T,
    // the trail seen at half the grid's fineness (2 by 2 cells averaged)
    frame() {
      const m = n / 2;
      const F = new Float32Array(m * m);
      for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) F[y * m + x] = (T[2 * y * n + 2 * x] + T[2 * y * n + 2 * x + 1] + T[(2 * y + 1) * n + 2 * x] + T[(2 * y + 1) * n + 2 * x + 1]) / 4;
      return F;
    },
    fork: (tag) => again(tag, state()),
    // wound: the trail is wiped where inside(x, y) holds, and the agents there are thrown to random places
    scatter(inside) {
      let moved = 0;
      for (let i = 0; i < count; i++)
        if (inside(X[i], Y[i])) {
          X[i] = rand() * n;
          Y[i] = rand() * n;
          H[i] = rand() * 2 * Math.PI;
          moved++;
        }
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (inside(x + 0.5, y + 0.5)) T[y * n + x] = 0;
      return moved / count;
    },
    // loss: a second world like this one without the agents inside, and with the trail there wiped
    without(inside, tag) {
      const keep = [];
      for (let i = 0; i < count; i++) if (!inside(X[i], Y[i])) keep.push(i);
      const T3 = Float32Array.from(T);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (inside(x + 0.5, y + 0.5)) T3[y * n + x] = 0;
      const st = { X: Float64Array.from(keep, (i) => X[i]), Y: Float64Array.from(keep, (i) => Y[i]), H: Float64Array.from(keep, (i) => H[i]), T: T3 };
      return { world: again(tag, st), removed: 1 - keep.length / count };
    },
    count: () => count,
  };
}
