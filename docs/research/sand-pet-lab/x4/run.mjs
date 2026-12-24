// Sand pet lab, experiment X4: after a wound, how much comes back, and how fast?
// Every world is grown, then split into an untouched twin and wounded copies. The wound is the middle quarter of the
// world. What is measured is the matter in bodies inside the wound, against the twin at the same moment.
//   node run.mjs          -> prints each run as it ends and the table, writes results.json (about twenty minutes)
//   node run.mjs spots    -> only that arm (spots, frozen, trail, turning, taxed), replacing its rows
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { grayScott } from '../x0/worlds.mjs';
import { label, mean } from '../x0/instruments.mjs';
import { raster } from '../x3/bodies.mjs';
import { taxedTurning } from '../x3-cost/cost.mjs';
import { trailNetwork } from './trail.mjs';

export const SETUP = { seeds: [1, 2, 3, 4, 5], tail: 20, back: 0.8, hold: 5 };
const r3 = (x) => Math.round(x * 1000) / 1000;
// the wound: the middle quarter of a square world of side `side`
export const middle = (side) => (x, y) => x >= side / 4 && x < (3 * side) / 4 && y >= side / 4 && y < (3 * side) / 4;

// The matter in bodies (patches above the level, three cells or more) inside the wound, and the bodies in the whole frame.
export function look(frame, n, level, cellInside) {
  const { lab, sizes } = label(frame, n, level);
  let inWound = 0;
  for (let i = 0; i < frame.length; i++) if (lab[i] !== -1 && sizes[lab[i]] >= 3 && cellInside[i]) inWound += frame[i];
  return { inWound, bodies: sizes.filter((s) => s >= 3).length };
}

// twin and each of hurts: { next() -> frame }. Follows them together for `samples` samples after the wound and
// gives one result per hurt world. A number is null when the twin has nothing in the wound to compare with.
export function follow(twin, hurts, n, level, samples, S = SETUP) {
  const inside = middle(n);
  const cellInside = Uint8Array.from({ length: n * n }, (_, i) => (inside((i % n) + 0.5, Math.floor(i / n) + 0.5) ? 1 : 0));
  const a = [];
  const bs = hurts.map(() => []);
  for (let s = 0; s < samples; s++) {
    a.push(look(twin.next(), n, level, cellInside));
    hurts.forEach((h, k) => bs[k].push(look(h.next(), n, level, cellInside)));
  }
  return bs.map((b) => {
    const ratio = (from, to, f) => {
      const den = a.slice(from, to).reduce((x, r) => x + f(r), 0);
      return den > 0 ? r3(b.slice(from, to).reduce((x, r) => x + f(r), 0) / den) : null;
    };
    let time = null;
    for (let t = 0; t + S.hold <= samples && time === null; t++) {
      const r = ratio(t, t + S.hold, (x) => x.inWound);
      if (r !== null && r >= S.back) time = t;
    }
    return {
      atOnce: ratio(0, 1, (x) => x.inWound), // one sample after the wound: how much is in it
      recovered: ratio(samples - S.tail, samples, (x) => x.inWound), // over the last samples: wound against twin
      bodies: ratio(samples - S.tail, samples, (x) => x.bodies), // bodies in the whole world against the twin
      time, // samples until the wound holds 0.8 of the twin's matter for five samples running; null = never
    };
  });
}

// ---- the arms ----
const P = { L: 160, n: 80, level: 0.24, count: 2560, every: 120, warm: 100, after: 100 };
const TAX = { perParticle: 0.6, base: 0.001, crowd: 0.0001, draw: 0.01, wake: 0.2 };
function particleArm(name, tax) {
  return (seed) => {
    const base = taxedTurning(P.count, P.L, seed, tax);
    const t0 = Date.now();
    base.step(P.every * P.warm);
    const ms = (Date.now() - t0) / (P.every * P.warm);
    const see = (w) => ({ next: () => (w.step(P.every), raster(w.X, w.Y, P.L, P.n)) });
    const inside = middle(P.L);
    const hurt = base.fork(2);
    const moved = hurt.scatter(inside);
    const cut = base.without(inside, 3);
    const res = follow(see(base.fork(1)), [see(base.fork(4)), see(hurt), see(cut.world)], P.n, P.level, P.after);
    const row = (wound, taken, r) => ({ arm: name, wound, seed, taken: r3(taken), ...r, every: P.every, msPerStep: r3(ms) });
    // the sham: a copy with no wound. What it shows is how far two untouched copies drift apart by themselves.
    const out = [row('none (sham)', 0, res[0]), row('scattered', moved, res[1]), row('removed', cut.removed, res[2])];
    return out;
  };
}

const T = { n: 160, count: 3840, level: 13.5, every: 20, warm: 100, after: 100 }; // level: twice the mean trail of a full world
function trailArm(seed) {
  const base = trailNetwork(T.n, T.count, seed);
  const t0 = Date.now();
  base.step(T.every * T.warm);
  const ms = (Date.now() - t0) / (T.every * T.warm);
  const see = (w) => ({ next: () => (w.step(T.every), w.frame()) });
  const inside = middle(T.n);
  const hurt = base.fork(2);
  const moved = hurt.scatter(inside);
  const cut = base.without(inside, 3);
  const res = follow(see(base.fork(1)), [see(base.fork(4)), see(hurt), see(cut.world)], T.n / 2, T.level, T.after);
  const row = (wound, taken, r) => ({ arm: 'trail', wound, seed, taken: r3(taken), ...r, every: T.every, msPerStep: r3(ms) });
  const out = [row('none (sham)', 0, res[0]), row('scattered', moved, res[1]), row('removed', cut.removed, res[2])];
  return out;
}

const G = { n: 64, level: 0.15, every: 100, warm: 120, after: 120 };
function spotsArm(seed) {
  const twin = grayScott(G.n, seed);
  const hurt = grayScott(G.n, seed);
  const t0 = Date.now();
  twin.step(G.every * G.warm);
  const ms = (Date.now() - t0) / (G.every * G.warm);
  hurt.step(G.every * G.warm);
  const before = hurt.frame().reduce((a, b) => a + b, 0);
  hurt.wipe(middle(G.n));
  const taken = 1 - hurt.frame().reduce((a, b) => a + b, 0) / before;
  const see = (w) => ({ next: () => (w.step(G.every), w.frame()) });
  const sham = grayScott(G.n, seed);
  sham.step(G.every * G.warm);
  const res = follow(see(twin), [see(sham), see(hurt)], G.n, G.level, G.after);
  const row = (wound, tk, r) => ({ arm: 'spots', wound, seed, taken: r3(tk), ...r, every: G.every, msPerStep: r3(ms) });
  return [row('none (sham)', 0, res[0]), row('wiped', taken, res[1])];
}

// The control that must not heal: one frame of the spots world, held still, with the same wound.
function frozenArm(seed) {
  const gs = grayScott(G.n, seed);
  gs.step(G.every * G.warm);
  const held = gs.frame();
  const before = held.reduce((a, b) => a + b, 0);
  gs.wipe(middle(G.n));
  const wounded = gs.frame();
  return [{ arm: 'frozen', wound: 'wiped', seed, taken: r3(1 - wounded.reduce((a, b) => a + b, 0) / before), ...follow({ next: () => held }, [{ next: () => wounded }], G.n, G.level, G.after)[0], every: G.every, msPerStep: 0 }];
}

export const ARMS = { frozen: frozenArm, spots: spotsArm, trail: trailArm, turning: particleArm('turning', null), taxed: particleArm('taxed', TAX) };

export function table(rows) {
  const out = ['arm      wound        runs  taken  after one sample  recovered (low to high)  bodies  back to 0.8 in (samples)  steps    ms/step'];
  for (const key of [...new Set(rows.map((r) => r.arm + '|' + r.wound))]) {
    const all = rows.filter((r) => r.arm + '|' + r.wound === key);
    const g = all.filter((r) => r.recovered !== null); // runs where the twin had something in the wound
    const m = (f) => (g.length ? String(r3(mean(g.map(f)))) : '-');
    const healed = g.map((r) => r.time).filter((t) => t !== null);
    const time = healed.length ? r3(mean(healed)) + ' (' + healed.length + ' of ' + g.length + ')' : 'never';
    const span = g.length ? m((r) => r.recovered) + ' (' + Math.min(...g.map((r) => r.recovered)) + ' to ' + Math.max(...g.map((r) => r.recovered)) + ')' : '-';
    out.push([all[0].arm.padEnd(8), all[0].wound.padEnd(12), (g.length + '/' + all.length).padEnd(5), m((r) => r.taken).padEnd(6), m((r) => r.atOnce).padEnd(17), span.padEnd(24), m((r) => r.bodies).padEnd(7), time.padEnd(25), String(healed.length ? Math.round(mean(healed) * all[0].every) : '-').padEnd(8), m((r) => r.msPerStep)].join(' '));
  }
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const only = process.argv[2] ? process.argv[2].split(',') : Object.keys(ARMS);
  const file = new URL('./results.json', import.meta.url);
  const rows = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).rows.filter((r) => !only.includes(r.arm)) : [];
  for (const arm of only)
    for (const seed of SETUP.seeds)
      for (const row of ARMS[arm](seed)) {
        rows.push(row);
        console.log(JSON.stringify(row));
        writeFileSync(file, JSON.stringify({ format: 'vrg-sandpet-lab-run', version: 1, experiment: 'X4', setup: SETUP, rows }, null, 1) + '\n');
      }
  console.log('\n' + table(rows));
}
