// Sand pet lab, experiment X1: do structures found under a synchronous tick survive other update orders?
//   node run.mjs     -> prints the tables, writes results.json (about two minutes)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { grayScott, cyclic, life, world, SCHEMES } from './rules.mjs';
import { measure, SETUP } from '../x0/run.mjs';
import { toBytes, order, mean } from '../x0/instruments.mjs';
import { shuffled, rng } from '../x0/worlds.mjs';

const r2 = (x) => Math.round(x * 100) / 100;
const excessOrder = (frame, rand) => order(toBytes(frame)) - order(toBytes(shuffled(frame, rand)));
const changed = (a, b) => a.reduce((k, x, i) => k + (x !== b[i] ? 1 : 0), 0) / a.length;

// ---- Gray-Scott: the X0 instruments, unchanged ----
export function spots(n, seed, scheme) {
  const w = world(grayScott, n, seed, scheme);
  const m = measure({ name: scheme, next: () => (w.step(SETUP.every), w.frame()) }, n, seed);
  const windows = m.activity.filter((a) => a.crossed > 0).length;
  return {
    rule: 'spots',
    scheme,
    n,
    seed,
    lasting: m.lastingAtEnd,
    windows,
    flatFrom: m.flatFrom,
    copies: m.reuse.copies,
    depth: m.reuse.deepest,
    order: r2(m.order - m.orderShadow),
    holds: m.lastingAtEnd > 0 && windows >= 3 && m.reuse.copies >= 5, // the X0 signature of the dividing world
  };
}

// ---- cyclic automaton: waves everywhere, every cell stepping, the picture repeating every K steps ----
export function waves(n, seed, scheme, steps = 600) {
  const w = world(cyclic, n, seed, scheme);
  const rand = rng(seed ^ 77);
  w.step(steps);
  const ch = [];
  const ord = [];
  let a = w.frame();
  const first = a;
  for (let t = 0; t < cyclic.K * 4; t++) {
    w.step(1);
    const b = w.frame();
    ch.push(changed(a, b));
    if (t % 8 === 7) ord.push(excessOrder(b, rand));
    a = b;
  }
  // share of side-by-side pairs in different states: high = fine grain, low = broad bands
  let edges = 0;
  for (let i = 0; i < a.length; i++) {
    const x = i % n;
    if (a[i] !== a[i - x + ((x + 1) % n)]) edges++;
    if (a[i] !== a[(i + n) % a.length]) edges++;
  }
  edges /= 2 * a.length;
  const again = 1 - changed(first, a); // share of cells back where they were after 4 full turns
  const o = { rule: 'waves', scheme, n, seed, changed: r2(mean(ch)), order: r2(mean(ord)), again: r2(again), edges: r2(edges) };
  o.holds = o.order >= 0.3 && o.changed >= 0.05; // patterned and still turning
  o.inStep = o.changed >= 0.9 && o.again >= 0.9; // every cell stepping together, the picture repeating
  return o;
}

// ---- Life: a soup left to settle, and one glider on an empty grid ----
export function soup(n, seed, scheme, steps = 1500) {
  const w = world(life, n, seed, scheme);
  const rand = rng(seed ^ 99);
  w.step(steps);
  const a = w.frame();
  w.step(1);
  const b = w.frame();
  const density = b.reduce((k, x) => k + (x > 0 ? 1 : 0), 0) / b.length;
  return { rule: 'soup', scheme, n, seed, density: r2(density), changed: Math.round(changed(a, b) * 1000) / 1000, order: r2(excessOrder(b, rand)) };
}

export function glider(seed, scheme, n = 64, steps = 80) {
  const s = new Float32Array(n * n);
  for (const [x, y] of [[11, 10], [12, 11], [10, 12], [11, 12], [12, 12]]) s[y * n + x] = 1;
  const w = world(life, n, seed, scheme, [s]);
  w.step(steps);
  let k = 0;
  let sx = 0;
  let sy = 0;
  let minx = n;
  let maxx = -1;
  let miny = n;
  let maxy = -1;
  w.S[0].forEach((v, i) => {
    if (!v) return;
    const x = i % n;
    const y = (i - x) / n;
    k++;
    sx += x;
    sy += y;
    minx = Math.min(minx, x);
    maxx = Math.max(maxx, x);
    miny = Math.min(miny, y);
    maxy = Math.max(maxy, y);
  });
  const moved = k ? Math.hypot(sx / k - 11.2, sy / k - 11.4) : 0;
  // a glider after 80 steps: five cells in a 3-by-3 box, 20 cells down and 20 to the right
  const holds = k === 5 && maxx - minx === 2 && maxy - miny === 2 && Math.abs(moved - 20 * Math.SQRT2) < 2;
  return { rule: 'glider', scheme, seed, cells: k, moved: r2(moved), holds };
}

export function runAll(seeds = [1, 2, 3, 4, 5], n = 64) {
  const rows = [];
  for (const scheme of SCHEMES)
    for (const seed of seeds) rows.push(spots(n, seed, scheme), waves(n, seed, scheme), soup(n, seed, scheme), glider(seed, scheme));
  return rows;
}

export function tables(rows) {
  const g = (rule, scheme) => rows.filter((r) => r.rule === rule && r.scheme === scheme);
  const m = (rs, f) => r2(mean(rs.map(f)));
  const share = (rs, f = (r) => r.holds) => rs.filter(f).length + ' of ' + rs.length;
  const out = [];
  out.push('Gray-Scott spots    holds     lasting  windows  copies  depth  order');
  for (const s of SCHEMES) {
    const rs = g('spots', s);
    out.push(['  ' + s.padEnd(18), share(rs).padEnd(9), String(m(rs, (r) => r.lasting)).padEnd(8), String(m(rs, (r) => r.windows)).padEnd(8), String(m(rs, (r) => r.copies)).padEnd(7), String(m(rs, (r) => r.depth)).padEnd(6), m(rs, (r) => r.order)].join(' '));
  }
  out.push('', 'cyclic automaton    patterned and turning  all in step  changed  order  again  edges');
  for (const s of SCHEMES) {
    const rs = g('waves', s);
    out.push(['  ' + s.padEnd(18), share(rs).padEnd(22), share(rs, (r) => r.inStep).padEnd(12), String(m(rs, (r) => r.changed)).padEnd(8), String(m(rs, (r) => r.order)).padEnd(6), String(m(rs, (r) => r.again)).padEnd(6), m(rs, (r) => r.edges)].join(' '));
  }
  out.push('', 'Life                glider holds  glider cells      soup density  soup changed  soup order');
  for (const s of SCHEMES) {
    const gl = g('glider', s);
    const so = g('soup', s);
    out.push(['  ' + s.padEnd(18), share(gl).padEnd(13), gl.map((r) => r.cells).join(',').padEnd(17), String(m(so, (r) => r.density)).padEnd(13), String(Math.round(mean(so.map((r) => r.changed)) * 1000) / 1000).padEnd(13), m(so, (r) => r.order)].join(' '));
  }
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t0 = Date.now();
  const rows = runAll();
  console.log(tables(rows));
  console.log('\nseconds: ' + r2((Date.now() - t0) / 1000));
  writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify({ format: 'vrg-sandpet-lab-run', version: 1, experiment: 'X1', setup: { ...SETUP, n: 64 }, rows }, null, 1) + '\n');
}
