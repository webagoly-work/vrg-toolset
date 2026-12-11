#!/usr/bin/env node
// Nooro land CA: the rules tested on the CPU (plain Node, no dependencies).
//   node nooro/land/test.js        exit 1 when a check fails
'use strict';
const R = require('./rules.js');

let fails = 0;
function check(name, ok, detail) {
  if (!ok) fails++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  [' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) + ']' : ''));
}
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const rockOf = s => s.cells.filter((v, i) => i % 4 === 0);

// ---- derived integers -------------------------------------------------------------------------------------------
{
  const D = R.derive();
  check('repose 33 deg at 0.1 slab: edge drop 6, corner drop 9', D.thrOrth === 6 && D.thrDiag === 9, [D.thrOrth, D.thrDiag]);
  check('wind east, hop 5 -> hop vector (5,0)', same(D.hop, [5, 0]), D.hop);
  check('shadow thresholds grow with distance (15 deg = 2.68 slabs per cell)', D.shadowThr[0] === 2 && D.shadowThr[9] === 26, D.shadowThr.slice(0, 4));
  const S = R.derive({ windDeg: 90, hop: 3 });
  check('wind 90 deg (down the map), hop 3 -> (0,3)', same(S.hop, [0, 3]), S.hop);
  check('probability thresholds are uint32', R.threshold(0) === 0 && R.threshold(1) === 0xffffffff && R.threshold(0.5) === 2147483648);
}

// ---- the hash ---------------------------------------------------------------------------------------------------
{
  let ones = 0; const N = 20000;
  for (let i = 0; i < N; i++) if (R.hash(7, 3, i, 1) < R.threshold(0.25)) ones++;
  check('hash is roughly uniform (25% threshold hits 23-27%)', ones / N > 0.23 && ones / N < 0.27, (ones / N).toFixed(4));
  check('hash is a pure function', R.hash(1, 2, 3, 4) === R.hash(1, 2, 3, 4) && R.hash(1, 2, 3, 4) !== R.hash(1, 2, 3, 5));
}

// ---- the starting land ------------------------------------------------------------------------------------------
{
  const a = R.init(128, 128, 42), b = R.init(128, 128, 42), c = R.init(128, 128, 43);
  check('init: the same seed gives the same land', same(a.cells, b.cells));
  check('init: another seed gives another land', !same(a.cells, c.cells));
  const k = R.census(R.init(256, 256, 5, { supply: 12 }));
  const mean = k.sand / k.cells;
  check('init: mean sand is about the supply (12 slabs)', mean > 9 && mean < 15, mean.toFixed(2));
  check('init: no carry, no negative cells', k.carry === 0 && a.cells.every(v => v >= 0));
  check('init: an odd grid is refused', (() => { try { R.createState(63, 64, 1); return false; } catch (e) { return true; } })());
}

// ---- mass is conserved ------------------------------------------------------------------------------------------
for (const windDeg of [0, 37, 90, 200, 315]) {
  const s = R.init(64, 64, 9, { supply: 10 }), P = { windDeg, hop: 4 }, D = R.derive(P);
  const m0 = R.census(s).mass, rock0 = rockOf(s);
  let worst = 0, neg = false;
  for (let i = 0; i < 300; i++) {
    R.step(s, P, D);
    worst = Math.max(worst, Math.abs(R.census(s).mass - m0));
    if (s.cells.some(v => v < 0)) neg = true;
  }
  check('mass (sand + carry) conserved over 300 steps, wind ' + windDeg + ' deg', worst === 0, { mass: m0, worstDrift: worst });
  check('no negative sand or carry, bedrock untouched, wind ' + windDeg + ' deg', !neg && same(rockOf(s), rock0));
}

// ---- avalanching: no slope steeper than the repose angle after settling ------------------------------------------
{
  // a spiky field: random towers of sand on rough bedrock
  const s = R.createState(64, 64, 1);
  for (let i = 0; i < 64 * 64; i++) {
    s.cells[i * 4] = R.hash(1, 0, i, 7) % 20;
    s.cells[i * 4 + 1] = R.hash(1, 0, i, 8) % 5 === 0 ? R.hash(1, 0, i, 9) % 200 : R.hash(1, 0, i, 9) % 4;
  }
  const m0 = R.census(s).mass, before = R.reposeExcess(s);
  const cycles = R.settle(s, {}, 20000);
  check('settling ends', cycles > 0, { cycles });
  check('after settling no sand slope is steeper than the repose angle', before > 0 && R.reposeExcess(s) === 0, { before, after: R.reposeExcess(s) });
  check('settling conserves mass', R.census(s).mass === m0);
  // a single tall column on flat ground becomes a cone whose flanks sit at the repose angle
  const c = R.createState(64, 64, 1); c.cells[(32 * 64 + 32) * 4 + 1] = 3000;
  R.settle(c, {}, 20000);
  const h = x => c.cells[(32 * 64 + x) * 4 + 1];
  // 3000 slabs at 6 slabs per cell make a cone about 47 high and 8 wide: steep, not flattened
  const prof = []; for (let x = 24; x <= 40; x++) prof.push(h(x));
  const peak = Math.max(...prof), top = prof.indexOf(peak) + 24;
  let mono = true; for (let x = top; x < 40; x++) if (h(x + 1) > h(x) || h(x) - h(x + 1) > 6) mono = false;
  check('a column settles into a steep cone: peak near the centre, flank falls in steps of at most 6', peak >= 35 && Math.abs(top - 32) <= 1 && mono, prof);
  // bedrock cliffs are not sand: a bare cliff steeper than repose is allowed
  const b = R.createState(8, 8, 1); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) b.cells[(y * 8 + x) * 4] = 50;
  check('a bare bedrock cliff does not count as a slope to settle', R.reposeExcess(b) === 0 && R.settle(b, {}, 10) === 1);
  check('pairMove: never moves more sand than the high cell has', R.pairMove(100, 2, 0, 0, 6) === 2 && R.pairMove(0, 0, 100, 3, 6) === -3);
}

// ---- the same seed gives the same field -------------------------------------------------------------------------
{
  const P = { windDeg: 20, hop: 5, supply: 14 };
  const run = seed => { const s = R.init(512, 512, seed, P), D = R.derive(P); for (let i = 0; i < 6; i++) R.step(s, P, D); return s; };
  const t0 = Date.now(), a = run(77), b = run(77), c = run(78);
  check('512 x 512, 6 steps: the same seed gives the same field', same(a.cells, b.cells), (Date.now() - t0) + ' ms for three runs');
  check('512 x 512, 6 steps: another seed gives another field', !same(a.cells, c.cells));
  const k = R.census(a);
  check('512 x 512: sand is lifted and in flight after 6 steps', k.carry > 0, k);
}

// ---- the wind carries sand downwind -----------------------------------------------------------------------------
{
  // one heap on flat bare bedrock; the sand's circular mean position moves along the wind and not across it
  const N = 128, P = { windDeg: 0, hop: 5 }, D = R.derive(P);
  const s = R.createState(N, N, 3);
  for (let y = 54; y < 74; y++) for (let x = 10; x < 30; x++) s.cells[(y * N + x) * 4 + 1] = 6;
  R.settle(s, P, 1000);
  const centre = () => {
    let cx = 0, sx = 0, cy = 0, sy = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4, m = s.cells[i + 1] + s.cells[i + 2], ax = 2 * Math.PI * x / N, ay = 2 * Math.PI * y / N;
      cx += m * Math.cos(ax); sx += m * Math.sin(ax); cy += m * Math.cos(ay); sy += m * Math.sin(ay);
    }
    const f = (c, s) => ((Math.atan2(s, c) / (2 * Math.PI)) * N + N) % N;
    return [f(cx, sx), f(cy, sy)];
  };
  const [x0, y0] = centre();
  for (let i = 0; i < 120; i++) R.step(s, P, D);
  const [x1, y1] = centre();
  check('wind east moves the heap east, not north or south', x1 - x0 > 5 && Math.abs(y1 - y0) < 2, { dx: +(x1 - x0).toFixed(1), dy: +(y1 - y0).toFixed(1) });
}

// ---- the lee shadow catches everything and is not eroded --------------------------------------------------------
{
  const N = 32, P = { windDeg: 0, hop: 2, pErode: 1, pSand: 0, pBare: 0 }, D = R.derive(P);
  const s = R.createState(N, N, 1);
  for (let y = 0; y < N; y++) s.cells[(y * N + 10) * 4] = 40;          // a wall of bedrock at x = 10
  for (let y = 0; y < N; y++) s.cells[(y * N + 9) * 4 + 2] = 3;        // three slabs in flight just upwind of x = 11
  for (let y = 0; y < N; y++) s.cells[(y * N + 11) * 4 + 1] = 2;       // sand in the lee at x = 11
  for (let y = 0; y < N; y++) s.cells[(y * N + 25) * 4 + 1] = 2;       // sand far from the wall at x = 25
  R.windPass(s, D);
  const at = (x, ch) => s.cells[(5 * N + x) * 4 + ch];
  check('in the lee shadow every arriving slab drops, nothing is lifted', at(11, 1) === 5 && at(11, 2) === 0, [at(11, 1), at(11, 2)]);
  check('outside the shadow sand is lifted (pErode 1) and nothing drops (pSand 0)', at(25, 1) === 1 && at(25, 2) === 1, [at(25, 1), at(25, 2)]);
}

// ---- the stub layers --------------------------------------------------------------------------------------------
{
  const want = ['chroma', 'moisture', 'attention', 'ash', 'life'];
  const stubs = R.LAYERS.filter(l => l.status === 'stub').map(l => l.id);
  check('the other layers are named stubs: ' + want.join(', '), same(stubs, want), stubs);
  const o = { x: 1 };
  check('a stub step changes nothing', want.every(id => R.STUBS[id](o) === o && o.x === 1));
  check('every layer is documented (holds, rule, carries)', R.LAYERS.every(l => l.holds && l.rule && l.carries));
}

// ---- the page ---------------------------------------------------------------------------------------------------
{
  const fs = require('fs'), path = require('path');
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const rules = fs.readFileSync(path.join(__dirname, 'rules.js'), 'utf8').replace(/\r\n/g, '\n');
  const b = html.indexOf('// <land-rules>'), e = html.indexOf('// </land-rules>');
  const copy = b < 0 || e < b ? null : html.slice(html.indexOf('\n', b) + 1, e).replace(/\r\n/g, '\n');
  check('the page carries the current rules.js (else: node nooro/land/build.js)', copy === rules);
  const urls = [...html.matchAll(/https?:\/\/[^\s"'`)<>]+/g)].map(m => m[0]).filter(u => !/^https:\/\/fonts\.(googleapis|gstatic)\.com(\/|$)/.test(u));
  check('the page asks the network for nothing but the realm\'s fonts', urls.length === 0, urls);
  check('the page loads no other script file', !/<script[^>]+src=/i.test(html));
  check('the page binds no K (it belongs to the Akashic Records)', !/k === '[kK]'/.test(html));
  check('the page respects prefers-reduced-motion', /prefers-reduced-motion/.test(html) && /reduce \|\|/.test(html));
}

console.log(fails ? '\n' + fails + ' check(s) failed' : '\nall checks pass');
process.exit(fails ? 1 : 0);
