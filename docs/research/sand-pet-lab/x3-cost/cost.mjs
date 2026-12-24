// Sand pet lab: a cost of existing for the two bodies kept in X3, as a closed economy.
// The rule taken from the games research: conserve the total, make existing burn it, and give what is burned a
// guaranteed way back to a free pool. Cutting that way back is the starve test of the fourth instrument.
import { rng } from '../x0/worlds.mjs';
import { bins } from '../x3/bodies.mjs';

// ---- 1. turning-law particles with an energy tank ----
// Every particle has a tank (0..1). Existing burns `base` per step, plus `crowd` for every neighbour within the
// radius: a part in a big body costs more than a part alone. What is burned goes to one free pool. Each step every
// particle draws an equal share of `draw` times the pool, as far as its tank has room. An empty particle goes limp:
// it stops steering and drifts at random until its tank is back to `wake`. The total (tanks + pool) never changes.
// from: a state to carry on from (as state() gives it), instead of a fresh scatter. Used by fork() and without().
export function taxedTurning(count, L, seed, tax = { perParticle: 0.6, base: 0.001, crowd: 0.0001, draw: 0.01, wake: 0.2 }, p = { alpha: 180, beta: 17, speed: 0.67, radius: 5 }, from = null) {
  const rand = rng(seed);
  if (from) count = from.X.length;
  const X = from ? Float64Array.from(from.X) : new Float64Array(count);
  const Y = from ? Float64Array.from(from.Y) : new Float64Array(count);
  if (!from) for (let i = 0; i < count; i++) ((X[i] = rand() * L), (Y[i] = rand() * L));
  const H = from ? Float64Array.from(from.H) : Float64Array.from({ length: count }, () => rand() * 2 * Math.PI);
  const drift = rng(seed ^ 0x6a09e667);
  const taxed = tax !== null;
  const E = from ? Float64Array.from(from.E) : new Float64Array(count).fill(taxed ? Math.min(1, tax.perParticle) * 0.5 : 1);
  const limp = from ? Uint8Array.from(from.limp) : new Uint8Array(count);
  const total = from ? from.total : taxed ? tax.perParticle * count : 0;
  let pool = from ? from.pool : taxed ? total - E.reduce((a, b) => a + b, 0) : 0;
  let returns = from ? from.returns : true;
  let lost = from ? from.lost : 0; // burned after the cut: gone for good
  let spent = from ? from.spent : 0; // all energy burned so far
  const turn = new Float64Array(count);
  const near = new Int32Array(count);
  const grid = bins(L, p.radius, X, Y);
  const a = (p.alpha * Math.PI) / 180;
  const b = (p.beta * Math.PI) / 180;
  const wrap = (v) => ((v % L) + L) % L;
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
        near[i] = left + right;
        turn[i] = a + b * (left + right) * Math.sign(left - right);
      }
      if (taxed) {
        // income: an equal share of what the pool gives this step, as far as the tank has room
        const share = (pool * tax.draw) / count;
        for (let i = 0; i < count; i++) {
          const take = Math.min(share, 1 - E[i]);
          E[i] += take;
          pool -= take;
        }
        // upkeep
        for (let i = 0; i < count; i++) {
          if (limp[i]) {
            if (E[i] >= tax.wake) limp[i] = 0;
            continue;
          }
          const burn = Math.min(E[i], tax.base + tax.crowd * near[i]);
          E[i] -= burn;
          spent += burn;
          if (returns) pool += burn;
          else lost += burn;
          if (E[i] <= 0) limp[i] = 1;
        }
      }
      for (let i = 0; i < count; i++) {
        if (limp[i]) H[i] = drift() * 2 * Math.PI;
        else H[i] += turn[i];
        X[i] = wrap(X[i] + p.speed * Math.cos(H[i]));
        Y[i] = wrap(Y[i] + p.speed * Math.sin(H[i]));
      }
    }
  }
  const state = () => ({ X, Y, H, E, limp, total, pool, returns, lost, spent });
  const again = (tag, st) => taxedTurning(0, L, (seed ^ Math.imul(tag, 0x9e3779b1)) >>> 0, tax, p, st);
  return {
    step,
    X,
    Y,
    state,
    // a second world that starts as this one is now and from here on goes its own way
    fork: (tag) => again(tag, state()),
    // wound: every particle for which inside(x, y) holds is thrown to a random place, facing a random way
    scatter(inside) {
      let moved = 0;
      for (let i = 0; i < count; i++)
        if (inside(X[i], Y[i])) {
          X[i] = drift() * L;
          Y[i] = drift() * L;
          H[i] = drift() * 2 * Math.PI;
          moved++;
        }
      return moved / count;
    },
    // loss: a second world like this one, without the particles for which inside(x, y) holds; their energy goes with them
    without(inside, tag) {
      const keep = [];
      for (let i = 0; i < count; i++) if (!inside(X[i], Y[i])) keep.push(i);
      const pickOf = (A, Type) => Type.from(keep, (i) => A[i]);
      let gone = 0;
      if (taxed) for (let i = 0; i < count; i++) if (inside(X[i], Y[i])) gone += E[i];
      const st = { X: pickOf(X, Float64Array), Y: pickOf(Y, Float64Array), H: pickOf(H, Float64Array), E: pickOf(E, Float64Array), limp: pickOf(limp, Uint8Array), total: total - gone, pool, returns, lost, spent };
      return { world: again(tag, st), removed: 1 - keep.length / count };
    },
    count: () => count,
    spent: () => spent,
    starve: () => (returns = false),
    ledger: () => (taxed ? (E.reduce((x, y) => x + y, 0) + pool + lost) / total : 1), // 1 when nothing is made or lost
    limpShare: () => limp.reduce((x, y) => x + y, 0) / count,
    pool: () => pool,
  };
}

// ---- 2. spots in a closed loop ----
// Gray-Scott has a tap (food flows in) and a drain (body matter vanishes). Here nothing flows in or out:
// food u is eaten by body v (u + 2v -> 3v), body decays to waste w at rate `decay`, waste turns back into food at
// rate `back`. u + v + w is the same for ever; `matter` is its mean per cell, the supply.
export function closedSpots(n, seed, c = { matter: 1, decay: 0.1, back: 0.035 }, D = { u: 0.16, v: 0.08, w: 0.16 }) {
  const rand = rng(seed);
  const N = n * n;
  let u = new Float32Array(N).fill(c.matter);
  let v = new Float32Array(N);
  let w = new Float32Array(N);
  for (let b = 0; b < 2; b++) {
    const cx = Math.floor(rand() * n);
    const cy = Math.floor(rand() * n);
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const i = ((cy + dy + n) % n) * n + ((cx + dx + n) % n);
        const body = 0.25 + 0.02 * rand();
        v[i] = body;
        u[i] = c.matter - body; // the body is made out of the food that was there
      }
  }
  let u2 = new Float32Array(N);
  let v2 = new Float32Array(N);
  let w2 = new Float32Array(N);
  let back = c.back;
  let spent = 0; // all the waste turned back into food so far: the supply that flowed
  const total = () => {
    let s = 0;
    for (let i = 0; i < N; i++) s += u[i] + v[i] + w[i];
    return s;
  };
  const start = total();
  function step(times = 1) {
    for (let t = 0; t < times; t++) {
      for (let y = 0; y < n; y++) {
        const yu = ((y + n - 1) % n) * n;
        const yd = ((y + 1) % n) * n;
        const y0 = y * n;
        for (let x = 0; x < n; x++) {
          const l = y0 + ((x + n - 1) % n);
          const r = y0 + ((x + 1) % n);
          const i = y0 + x;
          const eat = u[i] * v[i] * v[i];
          const die = c.decay * v[i];
          const ret = back * w[i];
          spent += ret;
          u2[i] = u[i] + D.u * (u[yu + x] + u[yd + x] + u[l] + u[r] - 4 * u[i]) - eat + ret;
          v2[i] = v[i] + D.v * (v[yu + x] + v[yd + x] + v[l] + v[r] - 4 * v[i]) + eat - die;
          w2[i] = w[i] + D.w * (w[yu + x] + w[yd + x] + w[l] + w[r] - 4 * w[i]) + die - ret;
        }
      }
      let s = u;
      u = u2;
      u2 = s;
      s = v;
      v = v2;
      v2 = s;
      s = w;
      w = w2;
      w2 = s;
    }
  }
  return { step, frame: () => Float32Array.from(v), spent: () => spent, starve: () => (back = 0), ledger: () => total() / start };
}
