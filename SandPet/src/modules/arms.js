// arms: each arm has a little will of its own, as an octopus's arms do. Nothing central tells an arm what to do next: every arm
// runs its own small round (drift, reach out, feel about at the tip, curl back in) in its own time, so they are never in step.
// An arm that reaches may draw a neighbour after it a moment later. Where several arms reach the same way, the body is drawn
// after them: the arms lead and the body follows. limbs.js turns an arm's state into its direction and shape.
export const DRIFT = 0,
  REACH = 1,
  PROBE = 2,
  CURL = 3,
  ARM_NAMES = ['drifting', 'reaching out', 'feeling about', 'curling in'];
export const ARMED = ['amoeba', 'storm']; // forms whose limbs are such arms; the ideoform too, while its limbs are feelers, stalks or arms
export const newArms = () => ({
  a: Array.from({ length: 9 }, (_, j) => ({ mode: DRIFT, t: 0, dur: 1 + j * 0.7, dir: [1, 0, 0], from: -1 })),
  lead: [0, 0, 0],
  busy: 0,
  count: { reach: 0, drawn: 0 },
});
const unit = (d) => {
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  d[0] /= l;
  d[1] /= l;
  d[2] /= l;
  return d;
};
// one frame. c: L (arms), base(j) -> the arm's own direction (unit, in the body's frame), poi: directions worth reaching for (body's frame),
// mood, still (true = all arms let go and drift), rnd.
export function stepArms(A, dt, t, c) {
  const rnd = c.rnd || Math.random,
    slow = c.mood === 'tired' ? 2.2 : c.mood === 'joyful' || c.mood === 'bored' ? 0.6 : 1,
    L = c.L;
  let lx = 0,
    ly = 0,
    lz = 0,
    n = 0;
  for (let j = 0; j < 9; j++) {
    const a = A.a[j];
    if (j >= L || c.still) {
      a.mode = DRIFT;
      a.t = 0;
      if (j >= L) a.dur = 1 + rnd() * 3;
      continue;
    }
    a.t += dt;
    if (a.t >= a.dur) {
      a.t = 0;
      if (a.mode === DRIFT) {
        a.mode = REACH;
        a.dur = (1.1 + 1.1 * rnd()) * slow;
        A.count.reach++;
        // where to: something worth reaching for, or simply out and a little aside from where the arm already points
        const b = c.base(j);
        if (a.from >= 0) {
          const s = A.a[a.from].dir;
          a.dir = unit([s[0] + b[0] * 0.5 + (rnd() - 0.5) * 0.3, s[1] + b[1] * 0.5 + (rnd() - 0.5) * 0.3, s[2] + b[2] * 0.5 + (rnd() - 0.5) * 0.3]);
          a.from = -1;
          A.count.drawn++;
        } else if (c.poi && c.poi.length && rnd() < 0.4) {
          const p = c.poi[Math.floor(rnd() * c.poi.length)];
          a.dir = unit([p[0] + b[0] * 0.6, p[1] + b[1] * 0.6, p[2] + b[2] * 0.6]);
        } else a.dir = unit([b[0] + (rnd() - 0.5) * 1.5, b[1] + (rnd() - 0.5) * 1.5, b[2] + (rnd() - 0.5) * 1.5]);
        // a neighbour may follow after a moment
        if (L > 1 && rnd() < 0.4) {
          const k = (j + (rnd() < 0.5 ? 1 : L - 1)) % L,
            nb = A.a[k];
          if (nb.mode === DRIFT) {
            nb.from = j;
            nb.t = 0;
            nb.dur = 0.25 + 0.35 * rnd();
          }
        }
      } else if (a.mode === REACH) {
        a.mode = PROBE;
        a.dur = (0.8 + 1.4 * rnd()) * slow;
      } else if (a.mode === PROBE) {
        a.mode = CURL;
        a.dur = (0.7 + 0.7 * rnd()) * slow;
      } else {
        a.mode = DRIFT;
        a.dur = (1.2 + 4.5 * rnd()) * slow;
        a.from = -1;
      }
    }
    if (a.mode === REACH || a.mode === PROBE) {
      lx += a.dir[0];
      ly += a.dir[1];
      lz += a.dir[2];
      n++;
    }
  }
  // the body is drawn where its arms agree
  const k = Math.min(1, dt * 2),
    m = n > 1 ? Math.hypot(lx, ly, lz) / n : 0;
  A.lead[0] += ((n > 1 ? (lx / n) * m : 0) - A.lead[0]) * k;
  A.lead[1] += ((n > 1 ? (ly / n) * m : 0) - A.lead[1]) * k;
  A.lead[2] += ((n > 1 ? (lz / n) * m : 0) - A.lead[2]) * k;
  A.busy = n;
  return A;
}
