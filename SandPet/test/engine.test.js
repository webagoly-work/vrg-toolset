// The engine contract (engine.js): every engine is checked against the same facts, so a new one is done when these pass.
// Also: what the world means to Echo's solver, its bed read back as a height map, the build's namespaces, the views' texts.
// node test/engine.test.js   (Echo's own tests of its rules run with: node --test test/echo.test.js)
import assert from 'node:assert/strict';
import { newBed, bedFresh } from '../src/modules/bed.js';
import {
  ENGINES,
  ENGINE_NAMES,
  ECHO_COUNTS,
  checkEngine,
  bedEngine,
  grainEngine,
  echoEngine,
  echoCount,
  echoMat,
  echoCtrl,
  echoState,
  echoStir,
  echoSteps,
  topToBed,
} from '../src/modules/engine.js';
import * as ECHO from '../src/modules/echo.js';
import * as ECHOGL from '../src/modules/echo-glsl.js';
import { newMatter, derive } from '../src/modules/matter.js';
import { GLSL } from '../src/modules/shaders.js';
import { viewText, cubeOnlyText, engineText, poolText } from '../src/modules/say.js';
import { newPool, poolPlan, worthOf, heldOf } from '../src/modules/pool.js';
import { build, MODULES, NAMESPACES } from '../build.js';

let n = 0,
  bad = 0;
const test = (name, f) => {
  n++;
  try {
    f();
    console.log('ok ' + name);
  } catch (e) {
    bad++;
    console.log('FAIL ' + name + '\n     ' + String(e.message || e).split('\n')[0]);
  }
};
const MAT = newMatter('sand'),
  MQ = derive(MAT);
const world = (o) => ({
  pull: [0, 1, 0],
  shakeX: 0,
  L: 0,
  vs: 0.5,
  vf: 0.5,
  MQ,
  MAT,
  swirlW: 0,
  shakeE: 0,
  T: 0,
  trueFluid: true,
  count: 16384,
  push: null,
  ...o,
});
let sd = 3;
const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const MAKE = { bed: (B) => bedEngine(B), grains: (B) => grainEngine(B, rnd), echo: (B) => echoEngine(B, { n: 1024 }) };
const fresh = (kind, w) => {
  const B = newBed(48),
    e = MAKE[kind](B);
  bedFresh(B, { vs: w.vs, vf: w.vf, L: w.L });
  e.fresh(w);
  return { B, e };
};
const run = (e, w, sec) => {
  for (let i = 0; i < sec * 60; i++) e.step(1 / 60, w);
};
const shape = (B) => {
  let s = 0,
    lo = 9,
    hi = 0,
    left = 0,
    right = 0;
  for (let j = 4; j < 44; j++)
    for (let i = 4; i < 44; i++) {
      const y = B.h[i + j * 48];
      s += y;
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
      if (i < 24) left += y;
      else right += y;
    }
  return { mean: s / 1600, relief: hi - lo, lean: (right - left) / 800 };
};

for (const kind of Object.keys(MAKE)) {
  test(kind + ': it is an engine, and half a cube of sand stands about half high and stays in the glass', () => {
    const { B, e } = fresh(kind, world());
    assert.equal(checkEngine(e), '');
    assert.equal(e.kind, kind);
    run(e, world(), 4);
    const s = shape(B);
    assert.ok(s.mean > 0.8 && s.mean < 1.3, 'mean height ' + s.mean.toFixed(2));
    assert.ok(
      B.h.every((y) => y >= 0 && y <= 2 && Number.isFinite(y)),
      'every height is in the glass',
    );
    assert.ok(B.lqMean < 0.1, 'it is sand: ' + B.lqMean);
    if (e.grains) {
      const g = e.grains();
      assert.equal(g.data.length, g.n * 5);
      for (let i = 0; i < g.n * 5; i += 5)
        assert.ok(Math.abs(g.data[i]) <= 1 && Math.abs(g.data[i + 1]) <= 1 && Math.abs(g.data[i + 2]) <= 1, 'a grain is outside');
    }
  });
  test(kind + ': tipped, the sand runs to the low side; set upright again it keeps a slope, and as a fluid it lies level', () => {
    const { B, e } = fresh(kind, world());
    run(e, world(), 2);
    run(e, world({ pull: [0.55, 0.83, 0] }), 3);
    assert.ok(shape(B).lean > 0.03, 'it ran to the low side: ' + shape(B).lean.toFixed(2));
    run(e, world(), 4);
    const sand = shape(B);
    assert.ok(sand.relief > 0.12, 'sand keeps a slope: relief ' + sand.relief.toFixed(2));
    run(e, world({ L: 1 }), 7);
    const fluid = shape(B);
    assert.ok(B.lqMean > 0.9, 'it is fluid: ' + B.lqMean.toFixed(2));
    assert.ok(
      fluid.relief < sand.relief * 0.75 && Math.abs(fluid.lean) < 0.1,
      'the fluid lies level: relief ' + fluid.relief.toFixed(2) + ' against ' + sand.relief.toFixed(2),
    );
  });
  test(kind + ': as a fluid with more room it stands higher; a finger and the creature can be put in it without harm', () => {
    const { B, e } = fresh(kind, world({ vs: 0.3, vf: 0.3 }));
    run(e, world({ vs: 0.3, vf: 0.3 }), 3);
    const low = shape(B).mean;
    const w = world({ vs: 0.3, vf: 0.75, L: 1, push: [0.1, -0.6, 0, 0.25] });
    run(e, w, 3);
    e.stir(0.2, -0.3, 0.1);
    run(e, w, 4);
    const high = shape(B).mean;
    assert.ok(high > low * 1.25, 'more room, a higher bed: ' + low.toFixed(2) + ' -> ' + high.toFixed(2));
    assert.ok(B.h.every((y) => y >= 0 && y <= 2 && Number.isFinite(y)));
    e.dispose();
  });
}

// one pool (pool.js): the creature's body is taken out of the bed, and what it sheds goes back
for (const kind of Object.keys(MAKE)) {
  test(kind + ': one pool: what the creature holds is out of the bed, the bed stands lower for it, and comes back when it is shed', () => {
    const w0 = world({ count: 4096 }),
      { B, e } = fresh(kind, w0);
    run(e, w0, 8);
    const N = e.n || 4096,
      full = shape(B).mean;
    assert.equal(e.pool.active, N, 'nothing held: the whole mass is in the bed');
    const gave = [],
      held = Math.round(N * 0.3),
      w1 = world({ count: 4096, held, gave, push: [0, 0, 0, 0.2] });
    run(e, w1, 5);
    assert.equal(e.pool.active, N - held, 'the bed has given up what the body holds');
    const less = shape(B).mean;
    assert.ok(less < full * 0.87 && less > full * 0.55, 'and stands lower by about that share: ' + full.toFixed(2) + ' -> ' + less.toFixed(2));
    if (e.grains) {
      const g = e.grains();
      let inBed = 0;
      for (let i = 0; i < g.n; i++) if (Math.abs(g.data[i * 5 + 1]) <= 1) inBed++;
      assert.equal(inBed, N - held, 'the grains to draw are the ones in the bed');
    }
    for (let i = 0; i < held; i++) gave.push([0.2 + rnd() * 0.6, -0.2, 0.2 + rnd() * 0.6]); // it falls apart: every grain lands in one corner
    const w2 = world({ count: 4096, held: 0, gave });
    run(e, w2, 14);
    assert.equal(e.pool.active, N, 'all of it is back');
    const back = shape(B).mean;
    assert.ok(Math.abs(back - full) < full * 0.12, 'the bed is whole again: ' + back.toFixed(2) + ' against ' + full.toFixed(2));
    assert.ok(gave.length < 60, 'the landing places were used');
    assert.ok(B.h.every((y) => y >= 0 && y <= 2 && Number.isFinite(y)));
  });
}
test('pool: the plan: a new bed gives up the whole share at once, then a few a step; a body is at most a quarter of the pool', () => {
  const P = newPool(),
    gave = [[1, 2, 3]];
  let p = poolPlan(P, 1000, { held: 200, gave });
  assert.deepEqual([p.first, p.active0, p.active, p.give.length], [true, 1000, 800, 0]);
  p = poolPlan(P, 1000, { held: 300, gave }, { maxTake: 16 });
  assert.deepEqual([p.first, p.active0, p.active], [false, 800, 784]);
  p = poolPlan(P, 1000, { held: 0, gave }, { maxGive: 4, spot: () => [9, 9, 9] });
  assert.deepEqual(
    [p.active0, p.active, p.give],
    [
      784,
      788,
      [
        [1, 2, 3],
        [9, 9, 9],
        [9, 9, 9],
        [9, 9, 9],
      ],
    ],
  );
  assert.equal(poolPlan(newPool(), 1000, { held: 9999 }).active, 500, 'never more than half the pool');
  assert.deepEqual([worthOf(8192, 32768), worthOf(8192, 65536), worthOf(8192, 4096), worthOf(8192, 3000)], [1, 1, 8, 11]);
  assert.equal(heldOf(8192, worthOf(8192, 32768), 32768), 8192);
  assert.equal(heldOf(8192, worthOf(8192, 3000), 3000), 745);
  assert.match(
    poolText({ n: 3000, worth: 11, held: 700, bed: 2300 }, 'both'),
    /One mass of 3,000 grains: 2,300 in the bed, 700 in the creature \(one bed grain makes 11/,
  );
  assert.equal(poolText({ n: 1, worth: 1, held: 0, bed: 1 }, 'pet'), '');
});
test('the contract: what is not an engine is told why', () => {
  assert.match(checkEngine(null), /kind/);
  assert.match(checkEngine({ kind: 'x', n: 0, fresh() {}, step() {}, stir() {} }), /dispose/);
  assert.match(checkEngine({ kind: 'x', fresh() {}, step() {}, stir() {}, dispose() {} }), /count/);
  assert.ok(ENGINES.every((k) => ENGINE_NAMES[k]));
});
test('echo: the count is a power of two near what is asked; the matter record reaches its friction and damping', () => {
  assert.deepEqual([echoCount(3000), echoCount(16384), echoCount(40000), echoCount(999999)], [4096, 16384, 32768, 65536]);
  for (const c of ECHO_COUNTS) assert.equal(c & (c - 1), 0);
  const sand = echoMat(MQ),
    beads = echoMat(derive(newMatter('beads'))),
    honey = echoMat(derive(newMatter('honey')));
  assert.ok(Math.abs(sand.muS - ECHO.HK.muS) < 0.05 && Math.abs(sand.muK - ECHO.HK.muK) < 0.05, "sand is Echo's own sand: " + sand.muS);
  assert.ok(beads.muS < sand.muS * 0.6, 'glass beads hold less: ' + beads.muS);
  assert.ok(honey.dampFluid > sand.dampFluid * 3, 'honey is thick: ' + honey.dampFluid);
});
test('echo: the world in its words: the pull is gravity in the cube, the rattle the glass moving, the creature its ball, a finger its box', () => {
  const st = echoState();
  let c = echoCtrl(world({ pull: [0.6, 0.8, 0], shakeX: 0.5, L: 0.4, vs: 0.25, vf: 0.75, push: [0.1, 0.2, 0.3, 0.2] }), st, 1 / 60);
  assert.ok(c.frame.gl[0] > 0 && c.frame.gl[1] < 0 && Math.abs(Math.hypot(...c.frame.gl) - ECHO.HK.g * MQ.g) < 0.01);
  assert.ok(Math.abs(c.up[0] * c.frame.gl[0] + c.up[1] * c.frame.gl[1]) > 9 && c.up[1] > 0, 'up is against the pull');
  assert.ok(c.frame.A[0] < 0, 'the rattle is the glass accelerating');
  assert.equal(c.level, 0.4);
  assert.ok(Math.abs(c.room - 3) < 1e-9, 'Aqua-Terra: three times the room as water');
  assert.deepEqual([c.colliders.length, c.colliders[0].on, c.colliders[1].on, c.colliders[2].on], [3, true, false, false]);
  assert.deepEqual(c.colliders[0].c0, [0.1, 0.2, 0.3], 'a ball that has just come has not moved');
  c = echoCtrl(world({ push: [0.2, 0.2, 0.3, 0.2] }), st, 1 / 60);
  assert.deepEqual(c.colliders[0].c0, [0.1, 0.2, 0.3], 'where it was a step ago');
  echoStir(st, 0.3, 0, 0.3);
  c = echoCtrl(world(), st, 1 / 60);
  assert.ok(c.colliders[1].on && c.colliders[1].c0[1] > c.colliders[1].c[1], 'the finger comes down into the bed');
  assert.equal(c.colliders[0].on, false);
  for (let i = 0; i < 30; i++) c = echoCtrl(world(), st, 1 / 60);
  assert.equal(c.colliders[1].on, false, 'and is gone after a moment');
  assert.deepEqual([echoSteps(1 / 60), echoSteps(1 / 30), echoSteps(0.2)], [1, 2, 2]);
});
test('echo: its bed from above becomes the height map: holes are closed, the map is smooth, the phase is kept', () => {
  const B = newBed(48),
    top = new Float32Array(48 * 48 * 4);
  for (let j = 0; j < 48; j++)
    for (let i = 0; i < 48; i++) {
      const c = (i + j * 48) * 4;
      if ((i + j) % 5 === 0) continue; // holes
      top[c] = 1;
      top[c + 1] = i < 24 ? 0 : 1;
      top[c + 3] = 1;
    }
  const mean = topToBed(top, B);
  assert.ok(Math.abs(mean - 0.5) < 0.05);
  assert.ok(
    B.h.every((y) => Math.abs(y - 1) < 0.02),
    'no hole is left in the bed',
  );
  assert.ok(B.lq[6 + 5 * 48] === 0 && B.lq[41 + 40 * 48] === 1);
});
test('echo on the graphics card: the passes for a count and a fill compile as text with the uniforms the driver sets', () => {
  const s = ECHOGL.sources(4096, 0.3);
  assert.ok(Math.abs(s.k.d - ECHO.spacing(4096, 1, 0.3)) < 1e-12 && s.W * s.TH === 4096);
  assert.match(s.solve, /const float FILL = 0\.300000000/);
  for (const p of ['solve', 'friction', 'update']) assert.match(s[p], /uniform vec4 uMat;/);
  assert.match(s.lambda, /uRoom/);
  assert.match(s.lambda, /uniform sampler2D uX, uK, uC, uP;/);
  assert.match(s.heightVS, /uniform float uPt, uSc;/);
  assert.match(s.keys, /x\.y > PARK_AT \? float\(G \* G \* G\)/);
  assert.match(s.update, /uniform vec4 uGive\[16\];/);
  assert.match(s.update, /if \(id >= uActive\)/);
  assert.match(GLSL.gpuGrains[0], /if\(tp\.y>10\.\)gl_Position=vec4\(2\.,2\.,2\.,1\.\);\}$/);
  assert.equal(ECHOGL.bitonicPasses(4096).length, 78);
  const vs = GLSL.gpuGrains[0];
  assert.doesNotMatch(vs, /in vec4 aP/);
  assert.match(vs, /texelFetch\(uPT,tc,0\)/);
  assert.doesNotMatch(vs.slice(vs.indexOf('void main')), /\buL\b/, 'every grain has its own phase');
  assert.equal(GLSL.gpuGrains[1], GLSL.grains[1]);
});
test('the page takes Echo whole: one object a module, its names meeting no other', () => {
  const html = build(),
    js = html.slice(html.indexOf('<script>') + 8, html.indexOf('</script>'));
  assert.deepEqual(NAMESPACES, { echo: 'ECHO', 'echo-glsl': 'ECHOGL' });
  for (const m of Object.keys(NAMESPACES)) assert.ok(MODULES.includes(m));
  assert.match(js, /const ECHO = \(\(\) => \{/);
  assert.match(js, /return \{ MARKS, .*HK, .*createSim.* \};\n\}\)\(\);/);
  assert.match(js, /const ECHOGL = \(\(\) => \{/);
  assert.match(js, /return \{ texSize, sources, bitonicPasses, bitonicSortCPU \};/);
  assert.ok(MODULES.indexOf('echo') < MODULES.indexOf('echo-glsl') && MODULES.indexOf('echo-glsl') < MODULES.indexOf('engine'));
});
test('say: the three views and the engines in words', () => {
  assert.match(viewText('cube'), /Only the cube/);
  assert.match(viewText('pet'), /Only the creature/);
  assert.match(viewText('both'), /each feels the other/);
  assert.equal(cubeOnlyText('Sand', 0.5), 'The cube alone. Sand, 50% full.');
  assert.match(engineText('gpu', 32768, true, 12), /^32,768 grains moved on the graphics card, each drawn as 12 fine grains/);
});

console.log('\n' + (n - bad) + '/' + n + ' passed');
process.exit(bad ? 1 : 0);
