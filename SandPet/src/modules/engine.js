// engine: one contract for whatever works out the bed. The cube and the creature are two worlds with one narrow exchange:
//   the cube gives the creature the bed's height map (BED.h), how fluid it is (BED.lq, BED.lqMean) and how hard it is being moved;
//   the creature gives the cube one thing, the ball of its body (world.push), which the bed makes way for.
// An engine is the cube's side. It is made once, told the world each frame, and leaves its answer in BED:
//   kind            its name (ENGINES)
//   n               how many grains it moves (0: it has none of its own)
//   fresh(world)    a new bed for this world (after a change of room, matter or count)
//   step(dt, world) one frame; returns how fluid the bed is (0..1) and has written BED.h, BED.act, BED.lq, BED.lqMean
//   stir(x, y, z)   a finger in the bed at that point of the cube
//   dispose()       give back what it holds
// and for the page, to draw it: grains() -> { n, data } (five numbers a grain: place, size, speed), or what its own kind needs.
// The world: { pull [x, down, z] (cube.js pullOf), shakeX (the sideways rattle), L (how fluid it is asked to be), vs, vf (the room it
// takes as sand and as fluid), MQ, MAT (matter.js), swirlW, shakeE, T, trueFluid, count (the owner's grain setting), push [x,y,z,r] or null,
// held (the bed grains the creature's body holds now) and gave (a queue of [x,y,z]: where grains it shed came to rest) }.
// One pool (pool.js): an engine's n is the whole mass; its bed holds n - held, and e.pool.active says how many that is now.
// No page here: the height-map bed, the processor's grains and Echo's solver on the processor are plain modules, tested with node.
// Echo's solver on the graphics card is the same contract with a WebGL2 context behind it (parts/36-gpu.js).
import { bedFresh, bedStep, HMAX } from './bed.js';
import { newGrains, fillGrains, stepGrains, kickGrains, toHeight } from './grains.js';
import { grainsFor, calm, howFluid, sandParams, packGrains } from './sand.js';
import * as ECHO from './echo.js';
import { newPool, poolPlan } from './pool.js';

export const ENGINES = ['grains', 'gpu', 'bed'];
export const ENGINE_NAMES = { grains: 'Real grains', gpu: 'Fine grains', bed: 'Flowing bed', echo: 'Fine grains (processor)' };
export const SHAKE_PULL = 2.2; // how hard the sideways rattle pulls, against the pull of the tilt
const ENGINE_CALLS = ['fresh', 'step', 'stir', 'dispose'];
// is it an engine? (the same check for every kind; a new engine is done when this and the shared tests pass)
export function checkEngine(e) {
  if (!e || typeof e.kind !== 'string') return 'an engine has a kind';
  for (const k of ENGINE_CALLS) if (typeof e[k] !== 'function') return e.kind + ': ' + k + '() is missing';
  if (!(e.n >= 0)) return e.kind + ': n is not a count';
  return '';
}

// height `dv` (summed over cells) added to the bed round (x, z), or taken from it when negative
function bedAdd(BED, x, z, dv) {
  const G = BED.G,
    ci = Math.round(((Math.max(-1, Math.min(1, x)) + 1) / 2) * (G - 1)),
    cj = Math.round(((Math.max(-1, Math.min(1, z)) + 1) / 2) * (G - 1)),
    R = 3;
  let cells = 0;
  for (let j = Math.max(0, cj - R); j <= Math.min(G - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(G - 1, ci + R); i++) cells++;
  for (let j = Math.max(0, cj - R); j <= Math.min(G - 1, cj + R); j++)
    for (let i = Math.max(0, ci - R); i <= Math.min(G - 1, ci + R); i++)
      BED.h[i + j * G] = Math.max(0, Math.min(HMAX, BED.h[i + j * G] + dv / cells));
}
// a place on top of the bed, for a grain that comes back with no landing place waiting
function bedSpot(BED, rnd) {
  const x = rnd() * 1.6 - 0.8,
    z = rnd() * 1.6 - 0.8,
    G = BED.G,
    c = Math.round(((x + 1) / 2) * (G - 1)) + Math.round(((z + 1) / 2) * (G - 1)) * G;
  return [x, Math.min(0.9, -1 + BED.h[c] + 0.05), z];
}
// ---- the height-map bed: one surface that slides and sloshes (bed.js)
export function bedEngine(BED) {
  return {
    kind: 'bed',
    n: 0,
    pool: newPool(),
    fresh() {
      this.pool = newPool();
    },
    step(dt, w) {
      // one pool: it has no grains of its own, so the owner's count stands for them; a grain is that share of the bed's volume
      const N = Math.max(1, w.count || 16384),
        plan = poolPlan(this.pool, N, w, { maxTake: Math.ceil(N / 400), maxGive: Math.ceil(N / 400) }),
        share = w.vs + (w.vf - w.vs) * w.L,
        one = (HMAX * share * BED.NC) / N; // one grain, as height summed over the cells
      this.pool.n = N;
      if (plan.active < plan.active0) {
        const k = plan.active0 - plan.active;
        if (plan.first || !w.push) for (let c = 0; c < BED.NC; c++) BED.h[c] = Math.max(0, BED.h[c] - (k * one) / BED.NC);
        else {
          // from round the creature first; what the bed there cannot give comes from all of it
          let before = 0,
            after = 0;
          for (let c = 0; c < BED.NC; c++) before += BED.h[c];
          bedAdd(BED, w.push[0], w.push[2], -k * one);
          for (let c = 0; c < BED.NC; c++) after += BED.h[c];
          const rest = (k * one - (before - after)) / BED.NC;
          if (rest > 1e-9) for (let c = 0; c < BED.NC; c++) BED.h[c] = Math.max(0, BED.h[c] - rest);
        }
      }
      for (const g of plan.give) bedAdd(BED, g[0], g[2], one);
      const gx = w.pull[0] + (w.shakeX || 0) * SHAKE_PULL,
        inBed = plan.active / N; // the bed keeps the room of the grains that are in it
      for (let s = 0; s < 3; s++)
        bedStep(BED, gx, w.pull[2], w.pull[1], { swirlW: w.swirlW, shakeE: w.shakeE, L: w.L, vs: w.vs * inBed, vf: w.vf * inBed, MQ: w.MQ, T: w.T });
      return BED.lqMean;
    },
    stir() {},
    dispose() {},
  };
}

// ---- real grains on the processor: every grain a ball (grains.js)
export function grainEngine(BED, rnd = Math.random) {
  const e = {
    kind: 'grains',
    n: 0,
    Gs: null,
    data: null,
    agit: 0,
    pool: newPool(),
    // one pool: a grain leaves the bed (the last grain takes its number) and the grains round the gap wake
    take(i) {
      const G = e.Gs,
        l = G.n - 1,
        x = G.p[i * 3],
        y = G.p[i * 3 + 1],
        z = G.p[i * 3 + 2],
        rr = 9 * G.r[i] * G.r[i];
      for (const a of [G.p, G.q, G.v, G.an])
        for (let k = 0; k < 3; k++) {
          const t = a[i * 3 + k];
          a[i * 3 + k] = a[l * 3 + k];
          a[l * 3 + k] = t;
        }
      for (const a of [G.rb, G.r, G.aw, G.still, G.mv]) {
        const t = a[i];
        a[i] = a[l];
        a[l] = t;
      }
      G.n = l;
      for (let j = 0; j < l; j++) {
        const dx = G.p[j * 3] - x,
          dy = G.p[j * 3 + 1] - y,
          dz = G.p[j * 3 + 2] - z;
        if (dx * dx + dy * dy + dz * dz < rr) {
          G.aw[j] = 1;
          G.still[j] = 0;
        }
      }
    },
    // and one comes back, set down where the creature shed it
    give(g) {
      const G = e.Gs,
        i = G.n;
      if (i >= e.n) return;
      for (let k = 0; k < 3; k++) {
        G.p[i * 3 + k] = G.q[i * 3 + k] = G.an[i * 3 + k] = Math.max(-0.97, Math.min(0.97, g[k]));
        G.v[i * 3 + k] = 0;
      }
      G.aw[i] = 1;
      G.still[i] = 0;
      G.n = i + 1;
    },
    fresh(w) {
      const n = grainsFor(w.count, w.MAT.grain);
      if (!e.Gs || e.n !== n) {
        e.Gs = newGrains(n);
        e.data = new Float32Array(n * 5);
      }
      e.Gs.n = n;
      e.pool = newPool();
      fillGrains(e.Gs, w.vs, w.MAT.spread, rnd);
      e.Gs.made = w.MAT.grain + '|' + w.MAT.spread;
      e.n = n;
      e.agit = 0;
    },
    step(dt, w) {
      if (!e.Gs || e.n !== grainsFor(w.count, w.MAT.grain) || e.Gs.made !== w.MAT.grain + '|' + w.MAT.spread) e.fresh(w);
      {
        const G = e.Gs,
          plan = poolPlan(e.pool, e.n, w, { maxTake: 8, maxGive: 8, spot: () => bedSpot(BED, rnd) });
        for (let k = plan.active0 - plan.active; k > 0 && G.n > 1; k--) {
          // the grain nearest the creature goes; for a new bed, or with no creature in it, the top one
          let best = 0,
            bd = Infinity;
          const P = plan.first ? null : w.push;
          for (let i = 0; i < G.n; i++) {
            const d = P ? (G.p[i * 3] - P[0]) ** 2 + (G.p[i * 3 + 1] - P[1]) ** 2 + (G.p[i * 3 + 2] - P[2]) ** 2 : -G.p[i * 3 + 1];
            if (d < bd) ((bd = d), (best = i));
          }
          e.take(best);
        }
        for (const g of plan.give) e.give(g);
      }
      e.agit = calm(e.agit, w.MQ.decay, dt);
      const l = howFluid(w.L, e.agit, w.shakeE, w.MQ.loosen);
      stepGrains(
        e.Gs,
        dt,
        sandParams(w.MQ, l, [w.pull[0] + (w.shakeX || 0) * SHAKE_PULL, w.pull[1], w.pull[2]], {
          vol: w.vs + (w.vf - w.vs) * l, // the room the whole pool would take: a grain keeps its size when others leave the bed
          grVol: e.Gs.vol,
          swirlW: w.swirlW,
          trueFluid: w.trueFluid,
          push: w.push || null,
        }),
      );
      toHeight(e.Gs, BED.h, BED.act, BED.G, 3);
      BED.lq.fill(l);
      BED.lqMean = l;
      packGrains(e.Gs, e.data);
      return l;
    },
    stir(x, y, z) {
      if (!e.Gs) return;
      kickGrains(e.Gs, x, y, z, 0.34, 0.5, rnd);
      e.agit = Math.min(1, e.agit + 0.12);
    },
    grains: () => ({ n: e.Gs ? e.Gs.n : 0, data: e.data }),
    dispose() {
      e.Gs = e.data = null;
    },
  };
  return e;
}

// ---- Echo's solver (echo.js): what the world means to it, the same for the processor and the graphics card
export const ECHO_COUNTS = [4096, 8192, 16384, 32768, 65536];
// the count it runs: a power of two (its sort needs one), the nearest of its counts to what is asked
export const echoCount = (want) => ECHO_COUNTS.reduce((a, b) => (Math.abs(Math.log(b / want)) < Math.abs(Math.log(a / want)) ? b : a));
// the matter record's numbers as the solver's: friction (static and kinetic) and the damping of sand and of fluid
export function echoMat(MQ) {
  const muS = Math.max(0.02, Math.min(1.5, (ECHO.HK.muS * MQ.mu) / 0.6));
  return { muS, muK: muS * (ECHO.HK.muK / ECHO.HK.muS), dampSand: ECHO.HK.dampSand, dampFluid: ECHO.HK.dampFluid + 0.06 * MQ.drag };
}
const EYE3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
// its state between frames: where the creature's ball and the finger were a step ago
export const echoState = () => ({ ball: null, finger: null, fingerT: 0 });
// one step's orders. The pull is gravity in the cube's own axes; the rattle is the glass's own acceleration (it also loosens
// the sand, by Echo's rule 3); the creature is its ball; a finger is its small box, held for a moment.
export function echoCtrl(w, st, dt, plan = null) {
  const g = ECHO.HK.g * (w.MQ.g || 1),
    gl = [g * w.pull[0], -g * w.pull[1], g * w.pull[2]],
    m = Math.hypot(gl[0], gl[1], gl[2]) || 1,
    p = w.push,
    ball = { kind: 'ball', on: !!p, c: p ? [p[0], p[1], p[2]] : [0, 9, 0], r: p ? p[3] : 0.1, c0: null },
    f = st.finger,
    box = { kind: 'box', on: !!f && st.fingerT > 0, c: f ? f.slice(0, 3) : [0, 9, 0], half: [0.1, 0.1, 0.1], R: EYE3, R0: EYE3, c0: null },
    off = { kind: 'box', on: false, c: [0, 9, 0], half: [0.1, 0.1, 0.1], R: EYE3, R0: EYE3, c0: [0, 9, 0] };
  ball.c0 = st.ball && p ? st.ball : ball.c.slice();
  box.c0 = f && f.length > 3 ? f.slice(3, 6) : box.c.slice();
  st.ball = p ? ball.c.slice() : null;
  if (f) st.finger = [f[0], f[1], f[2], f[0], f[1], f[2]];
  st.fingerT = Math.max(0, st.fingerT - dt);
  return {
    dt,
    level: w.L,
    room: Math.max(1, w.vf / Math.max(0.02, w.vs)),
    mat: echoMat(w.MQ),
    frame: { gl, A: [-(w.shakeX || 0) * SHAKE_PULL * g, 0, 0], w: [0, 0, 0], al: [0, 0, 0] },
    up: [-gl[0] / m, -gl[1] / m, -gl[2] / m],
    colliders: [ball, box, off],
    pool: plan, // one pool (pool.js): how many grains the bed has now, and where the ones that come back are set down
  };
}
// a finger: its box dips into the bed where it was put and is carried along if it moves
export function echoStir(st, x, y, z) {
  st.finger = st.finger && st.fingerT > 0 ? [x, y - 0.05, z, st.finger[0], st.finger[1], st.finger[2]] : [x, y - 0.05, z, x, y + 0.25, z];
  st.fingerT = 0.25;
}
// The bed seen from above, as the solver hands it over: for each cell of the map the height of its top grain above the floor, that
// grain's phase and agitation, and whether a grain was seen (four numbers a cell). Into BED: holes are closed from their
// neighbours, the map is smoothed once (a grain is a point, the bed is a surface). Returns how fluid the bed is.
export function topToBed(top, BED) {
  const { G, h, act, lq } = BED,
    NC = G * G,
    tmp = BED.dh;
  let sum = 0,
    cnt = 0;
  for (let c = 0; c < NC; c++)
    if (top[c * 4 + 3] > 0) {
      sum += top[c * 4 + 1];
      cnt++;
    }
  const mean = cnt ? sum / cnt : 0;
  for (let j = 0; j < G; j++)
    for (let i = 0; i < G; i++) {
      const c = i + j * G;
      if (top[c * 4 + 3] > 0) {
        tmp[c] = top[c * 4];
        lq[c] = Math.min(1, Math.max(0, top[c * 4 + 1]));
        act[c] = Math.min(1, top[c * 4 + 2]);
        continue;
      }
      let s = 0,
        k = 0;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const ii = i + a,
            jj = j + b;
          if (ii < 0 || jj < 0 || ii >= G || jj >= G) continue;
          const q = ii + jj * G;
          if (top[q * 4 + 3] > 0) {
            s += top[q * 4];
            k++;
          }
        }
      tmp[c] = k ? s / k : 0;
      lq[c] = mean;
      act[c] = 0;
    }
  for (let j = 0; j < G; j++)
    for (let i = 0; i < G; i++) {
      let s = 0,
        k = 0;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const ii = i + a,
            jj = j + b;
          if (ii < 0 || jj < 0 || ii >= G || jj >= G) continue;
          const wt = a || b ? 1 : 4;
          s += tmp[ii + jj * G] * wt;
          k += wt;
        }
      h[i + j * G] = Math.max(0, Math.min(HMAX, s / k));
    }
  BED.lqMean = mean;
  return mean;
}
// Echo's steps are made for sixtieths of a second: a frame is one or two of them
export const echoSteps = (dt) => Math.max(1, Math.min(2, Math.round(dt * 60)));

// ---- Echo's solver on the processor: the reference the graphics card mirrors, and the fallback where it cannot run
// the pool's plan for Echo's solver: a grain that comes back with no landing place waiting is set down on the bed's top
export function echoPlan(pool, n, w, BED) {
  return poolPlan(pool, n, w, {
    maxTake: 64,
    spot: () => bedSpot(BED, Math.random),
  });
}
export function echoEngine(BED, o = {}) {
  const e = {
    kind: 'echo',
    n: 0,
    pool: newPool(),
    sim: null,
    st: echoState(),
    data: null,
    top: new Float32Array(BED.G * BED.G * 4),
    made: '',
    fresh(w) {
      const n = o.n || Math.min(4096, echoCount(w.count || 4096));
      e.sim = ECHO.createSim(n, { fill: Math.max(0.05, Math.min(0.95, w.vs)), seed: o.seed || 7 });
      e.n = n;
      e.data = new Float32Array(n * 5);
      e.made = String(w.vs);
      e.st = echoState();
      e.pool = newPool();
    },
    step(dt, w) {
      if (!e.sim || e.made !== String(w.vs)) e.fresh(w);
      const steps = echoSteps(dt),
        plan = echoPlan(e.pool, e.n, w, BED),
        S = e.sim;
      // one pool: the grains numbered `active` and up are out of the bed, parked far above it and apart from each other; one that
      // comes back is set down where the creature shed it (the graphics card does the same in its update pass)
      for (let i = plan.active0; i < plan.active; i++) {
        const g = plan.give[i - plan.active0];
        for (let k = 0; k < 3; k++) ((S.x[i * 3 + k] = g[k]), (S.v[i * 3 + k] = 0));
        S.ph[i] = 0;
      }
      for (let s = 0; s < steps; s++) {
        S.step(echoCtrl(w, e.st, 1 / 60, plan));
        for (let i = plan.active; i < e.n; i++) {
          S.x[i * 3] = ((i % 64) - 32) * 4;
          S.x[i * 3 + 1] = 50;
          S.x[i * 3 + 2] = ((i >> 6) - 32) * 4;
          S.v[i * 3] = S.v[i * 3 + 1] = S.v[i * 3 + 2] = 0;
        }
      }
      const { x, v, ph, ag, k, n } = e.sim,
        G = BED.G,
        top = e.top,
        room = Math.max(1, w.vf / Math.max(0.02, w.vs));
      top.fill(0);
      // a grain covers the cells within its own spacing: fewer grains than cells still make a whole surface
      const reach = Math.max(0, Math.ceil(((k.d * 0.6) / 2) * (G - 1)));
      for (let i = 0; i < n; i++) {
        const d5 = i * 5;
        e.data[d5 + 1] = 50;
        if (i >= plan.active) continue;
        const ci = Math.round(((x[i * 3] + 1) / 2) * (G - 1)),
          cj = Math.round(((x[i * 3 + 2] + 1) / 2) * (G - 1)),
          y = x[i * 3 + 1] + 1 + k.r;
        for (let b = -reach; b <= reach; b++)
          for (let a = -reach; a <= reach; a++) {
            const ii = ci + a,
              jj = cj + b;
            if (ii < 0 || jj < 0 || ii >= G || jj >= G) continue;
            const c = (ii + jj * G) * 4;
            if (!top[c + 3] || y > top[c]) {
              top[c] = y;
              top[c + 1] = ph[i];
              top[c + 2] = ag[i];
              top[c + 3] = 1;
            }
          }
        const d = i * 5;
        e.data[d] = x[i * 3];
        e.data[d + 1] = x[i * 3 + 1];
        e.data[d + 2] = x[i * 3 + 2];
        e.data[d + 3] = k.r * (1 + (Math.cbrt(room) - 1) * ph[i]);
        e.data[d + 4] = Math.hypot(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]);
      }
      return topToBed(top, BED);
    },
    stir(x, y, z) {
      echoStir(e.st, x, y, z);
    },
    grains: () => ({ n: e.n, data: e.data }),
    dispose() {
      e.sim = e.data = null;
    },
  };
  return e;
}
