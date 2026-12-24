import test from 'node:test';
import assert from 'node:assert/strict';
// Echo's own tests of Homokkocka (living-space3d, test/homokkocka.test.js at 10b91d2), run here against the pet's copy
// (src/modules/echo.js, echo-glsl.js): only these import lines and one line marked below are changed. They show the copy still keeps the original's rules.
import * as K from '../src/modules/echo.js';
import * as GL from '../src/modules/echo-glsl.js';
const { MARKS, liqEnv } = K;

const near = (a, b, e, msg) => assert.ok(Math.abs(a - b) <= e, (msg || '') + ' ' + a + ' vs ' + b);

test('the front: the level reaches the top of the bed first, then sinks in; never a switch', () => {
  for (const h of [0, 0.3, 1]) { assert.equal(K.frontLevel(0, h), 0); assert.equal(K.frontLevel(1, h), 1); }
  assert.ok(K.frontLevel(0.4, 1) > K.frontLevel(0.4, 0.5) && K.frontLevel(0.4, 0.5) > K.frontLevel(0.4, 0), 'top first');
  let prev = -1, mids = 0;
  for (let L = 0; L <= 1.0001; L += 0.02) { const f = K.frontLevel(L, 0.5); assert.ok(f >= prev - 1e-12, 'monotone in the level'); prev = f; if (f > 0.05 && f < 0.95) mids++; }
  assert.ok(mids >= 5, 'a front passes through in-between values: ' + mids);
  assert.equal(K.bedHeight(0, -1, 0, [0, 1, 0]), 0); assert.equal(K.bedHeight(0, 0, 0, [0, 1, 0]), 1);
  near(K.bedHeight(-1, 0, 0, [1, 0, 0]), 0, 1e-12, 'tilted: "up" follows gravity');
});

test('motion fluidises locally: agitation lifts the target, then relaxes back', () => {
  assert.equal(K.phaseTarget(0, 0.5, 0), 0);
  assert.equal(K.phaseTarget(0, 0.5, 5), 1);
  assert.ok(K.phaseTarget(0.2, 1, 0) > 0 && K.phaseTarget(0.2, 1, 0) < 1);
  assert.equal(K.agitationInput(K.HK.agit.v0 * 0.9, 0, 0), 0, 'a slow grain is not agitated');
  assert.ok(K.agitationInput(K.HK.agit.v0 + 2, 0, 0) > 0.5, 'a fast one is');
  assert.ok(K.agitationInput(0, 2, 0) > 1 && K.agitationInput(0, 0, 2) > 1, 'a moving object, a shaking glass');
  let a = 1; for (let i = 0; i < 120; i++) a = K.agitationStep(a, 0, 1 / 60);
  assert.ok(a < 0.05, 'relaxes in two seconds: ' + a);
  assert.ok(K.colliderInfluence(0, 2, 0.1) === 2 && K.colliderInfluence(1, 2, 0.1) < 0.01, 'reach: near only');
});

test('a grain\u2019s phase follows its target at a finite rate, melting quicker than it settles', () => {
  let up = 0, down = 1;
  for (let i = 0; i < 12; i++) { up = K.relaxPhase(up, 1, 1 / 60); down = K.relaxPhase(down, 0, 1 / 60); }
  assert.ok(up > 0 && up < 1 && down > 0 && down < 1, 'no jump');
  assert.ok(up > 1 - down, 'melts quicker: ' + up.toFixed(3) + ' vs ' + (1 - down).toFixed(3));
  let p = 0; for (let i = 0; i < 600; i++) p = K.relaxPhase(p, 0.7, 1 / 60);
  near(p, 0.7, 1e-3, 'converges');
});

test('the auto-swing plays one sand sea event (the four marks), then sand; pausable, period adjustable', () => {
  assert.deepEqual(K.MARKS, MARKS);
  const P = 20, life = K.HK.swing.life;
  assert.equal(K.swingLevel(0, P), 0);
  assert.equal(K.swingLevel(P * life * 0.5, P), 1, 'water in the middle of the event');
  assert.equal(K.swingLevel(P * (life + 0.1), P), 0, 'sand in the rest');
  near(K.swingLevel(P * life * 0.1, P), liqEnv(0.1), 1e-12, 'the sand sea\u2019s envelope');
  assert.equal(K.swingLevel(P * 3 + P * life * 0.5, P), 1, 'periodic');
  // smooth: no step bigger than a smoothstep allows
  let prev = 0, maxStep = 0; for (let t = 0; t <= P; t += P / 2000) { const L = K.swingLevel(t, P); maxStep = Math.max(maxStep, Math.abs(L - prev)); prev = L; }
  assert.ok(maxStep < 0.02, 'a smooth sweep: ' + maxStep);
  const s = K.createSwing({ period: P });
  s.step(P * life * 0.5); assert.equal(s.level(), 1);
  s.pause(); s.step(5); assert.equal(s.level(), 1, 'paused holds');
  s.resume(); s.setPeriod(40); near(s.t, 40 * life * 0.5, 1e-9, 'the period changes, the place in the cycle stays');
  s.setPeriod(1); assert.equal(s.period, K.HK.swing.min);
  s.seek(0.5); near(s.level(), 0.5, 0.03, 'seek: start from the slider\u2019s level');
});

test('the grains and the kernel: a lattice filling half the cube, a grid no finer than the kernel', () => {
  for (const n of [8000, 16384, 32768, 65536]) {
    const k = K.kernel(n);
    near(n * k.d ** 3, 4, 1e-9, 'n d\u00b3 = half the cube');
    assert.ok(k.cell >= k.h - 1e-12 && Math.abs(k.cell * k.G - 2) < 1e-12, 'cell ' + k.cell + ' >= h ' + k.h);
    assert.ok(k.rho0 > 0 && k.S0 > 0 && k.eps > 0 && k.scorrK > 0);
  }
  const b = K.bed(5000, 3);
  assert.equal(b.length, 5000 * 4);
  assert.deepEqual(K.bed(500, 3), K.bed(500, 3), 'seeded');
  let top = -9; for (let i = 0; i < 5000; i++) { for (let c = 0; c < 3; c++) assert.ok(Math.abs(b[i * 4 + c]) <= 1); top = Math.max(top, b[i * 4 + 1]); assert.equal(b[i * 4 + 3], 0); }
  near(top, 0, K.kernel(5000).d * 1.6, 'filled to the middle');
});

test('the frame: gravity turns with the glass, shaking and turning add inertial forces', () => {
  assert.deepEqual(K.localGravity([0, 0, 0, 1]), [0, -K.HK.g, 0]);
  const s = Math.SQRT1_2, g = K.localGravity([0, 0, s, s]);       // the glass turned 90° about z
  near(g[0], -K.HK.g, 1e-9); near(g[1], 0, 1e-9);
  const a = K.frameAccel([0, 0, 0], [0, 0, 0], { gl: [0, -9.8, 0], A: [3, 0, 0] });
  assert.deepEqual(a, [-3, -9.8, 0], 'the glass pushed right: grains lag left');
  const c = K.frameAccel([1, 0, 0], [0, 0, 0], { gl: [0, 0, 0], w: [0, 2, 0] });
  near(c[0], 4, 1e-9, 'centrifugal outward');
  assert.equal(K.shakeOf([0, 0, 0], { gl: [0, -9.8, 0] }), 0);
  assert.ok(K.shakeOf([0, 0, 0], { gl: [0, -9.8, 0], A: [20, 0, 0] }) > 1);
});

test('the objects: distance, push-out and how they carry the grains they touch', () => {
  const ball = { kind: 'ball', c: [0, 0, 0], r: 0.3, c0: [-0.1, 0, 0] };
  near(K.colliderDist(ball, [0.5, 0, 0]), 0.2, 1e-12);
  const [p, n, pen] = K.colliderPush(ball, [0.1, 0, 0], 0.02);
  near(p[0], 0.32, 1e-12); assert.deepEqual(n, [1, 0, 0]); near(pen, 0.22, 1e-12);
  assert.deepEqual(K.colliderCarry(ball, [0, 0, 0]), [0.1, 0, 0]);
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1], R90 = [0, 1, 0, -1, 0, 0, 0, 0, 1];   // 90° about z, column-major
  const box = { kind: 'box', c: [0, 0, 0], half: [0.5, 0.05, 0.3], R: R90, c0: [0, 0, 0], R0: I };
  near(K.colliderDist(box, [0, 0.6, 0]), 0.1, 1e-12, 'turned: the long side stands up');
  const [q, m] = K.colliderPush(box, [0.03, 0.2, 0], 0.01);
  near(q[0], 0.06, 1e-12, 'pushed out through the nearest face'); near(m[0], 1, 1e-12);
  const carried = K.colliderCarry(box, [0.4, 0, 0]);
  near(carried[0], 0, 1e-12); near(carried[1], 0.4, 1e-12, 'a turn carries the grains round');
  assert.ok(K.colliderSpeed(box, [0.4, 0, 0], 1 / 60) > 20);
});

test('mass is kept: every grain stays, in the glass, finite, through shaking and stirring', () => {
  const n = 1200, sim = K.createSim(n, { seed: 5 });
  const ball = { kind: 'ball', on: true, c: [-0.4, -0.3, 0], c0: [-0.4, -0.3, 0], r: 0.25 };
  const pad = { kind: 'box', on: true, c: [0.3, -0.4, 0], c0: [0.3, -0.4, 0], half: [0.3, 0.25, 0.03], R: [1, 0, 0, 0, 1, 0, 0, 0, 1], R0: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
  for (let s = 0; s < 90; s++) {
    const t = s / 60;
    ball.c0 = ball.c; ball.c = [-0.4 + 0.3 * Math.sin(t * 6), -0.3, 0.2 * Math.cos(t * 6)];
    const a = t * 4, R = [Math.cos(a), 0, -Math.sin(a), 0, 1, 0, Math.sin(a), 0, Math.cos(a)]; pad.R0 = pad.R; pad.R = R;
    sim.step({ level: s > 45 ? 1 : 0.2, frame: { gl: K.localGravity([0, 0, Math.sin(0.3 * Math.sin(t * 9)), Math.cos(0.3 * Math.sin(t * 9))]), A: [25 * Math.sin(t * 30), 0, 0], w: [0, 0, 0.6], al: [0, 0, 3] }, colliders: [ball, pad] });
  }
  const st = sim.stats();
  assert.equal(st.n, n); assert.equal(st.inside, n, 'all in the glass, none lost or NaN');
  assert.equal(sim.x.length, n * 3);
});

test('grains hold a slope (angle of repose), water lies flat', () => {
  const d = 0.09, start = K.cone(d, 0.85, 35), n = start.length / 4;
  // the pile's surface by radius band (0.1 wide), and the slope fitted over bands 1..6
  const slope = (sim) => {
    const b = new Array(9).fill(-1);
    for (let i = 0; i < n; i++) { const q = Math.hypot(sim.x[i * 3], sim.x[i * 3 + 2]), k = Math.min(8, Math.floor(q / 0.1)); b[k] = Math.max(b[k], sim.x[i * 3 + 1] + 1); }
    const pts = [1, 2, 3, 4, 5, 6].map((k) => [k * 0.1 + 0.05, b[k]]), mx = pts.reduce((a, p) => a + p[0], 0) / 6, my = pts.reduce((a, p) => a + p[1], 0) / 6;
    return -Math.atan(pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0)) * 180 / Math.PI;
  };
  const run = (level) => {
    const sim = K.createSim(n, { start, fill: n * d ** 3 / 8 });
    assert.ok(Math.abs(sim.k.d - d) < 1e-9);
    const before = slope(sim);
    for (let s = 0; s < 150; s++) sim.step({ level, frame: { gl: [0, -K.HK.g, 0] } });
    let mv = 0; for (let i = 0; i < n; i++) mv += Math.hypot(sim.v[i * 3], sim.v[i * 3 + 1], sim.v[i * 3 + 2]);
    return { before, after: slope(sim), st: sim.stats(), mv: mv / n };
  };
  const sand = run(0), water = run(1);
  near(sand.before, 35, 2, 'built at 35°');
  assert.equal(water.st.share, 1, 'level 1: all water'); assert.equal(sand.st.share, 0, 'level 0: still sand');
  assert.equal(sand.st.inside, n); assert.equal(water.st.inside, n);
  assert.ok(sand.after > 22, 'sand keeps a slope: ' + sand.after.toFixed(1) + '°');
  assert.ok(sand.mv < 0.02, 'and comes to rest: ' + sand.mv.toFixed(3));
  assert.ok(Math.abs(water.after) < 8, 'water lies flat: ' + water.after.toFixed(1) + '°');
});

test('the slider moves the phase, and the grains settle back when it returns', () => {
  const sim = K.createSim(600, { seed: 9 });
  for (let s = 0; s < 90; s++) sim.step({ level: 1, frame: { gl: [0, -K.HK.g, 0] } });
  assert.ok(sim.stats().share > 0.95, 'water: ' + sim.stats().share);
  for (let s = 0; s < 300; s++) sim.step({ level: 0, frame: { gl: [0, -K.HK.g, 0] } });
  assert.ok(sim.stats().share < 0.05, 'sand again: ' + sim.stats().share);
  assert.equal(sim.stats().inside, 600);
});

test('the change never blows the bed apart: sand packs no denser than water', () => {
  const sim = K.createSim(1500, { seed: 4 });
  const p95 = () => { const ys = []; for (let i = 0; i < sim.n; i++) ys.push(sim.x[i * 3 + 1]); ys.sort((a, b) => a - b); return ys[Math.floor(ys.length * 0.95)]; };
  const top0 = p95();
  for (let s = 0; s < 60; s++) sim.step({ level: 0, frame: { gl: [0, -K.HK.g, 0] } });
  assert.ok(p95() > top0 - 0.25, 'sand holds its height: ' + p95().toFixed(3) + ' from ' + top0.toFixed(3));
  for (let s = 0; s < 60; s++) sim.step({ level: 1, frame: { gl: [0, -K.HK.g, 0] } });
  assert.ok(p95() < top0 + 0.1, 'water stays in its half: ' + p95().toFixed(3));
  let vmax = 0; for (let i = 0; i < sim.n * 3; i++) vmax = Math.max(vmax, Math.abs(sim.v[i]));
  assert.ok(vmax < 3, 'no grain flies: ' + vmax.toFixed(2));
});

test('the GPU passes: the bitonic network sorts (cell, grain); the shaders carry the CPU solver\u2019s constants', () => {
  const r = K.rng(11), keys = Array.from({ length: 256 }, (_, i) => [Math.floor(r() * 30), i]);
  const out = GL.bitonicSortCPU(keys);
  for (let i = 1; i < out.length; i++) assert.ok(out[i - 1][0] < out[i][0] || (out[i - 1][0] === out[i][0] && out[i - 1][1] < out[i][1]), 'sorted at ' + i);
  assert.deepEqual(out.map((k) => k[1]).sort((a, b) => a - b), keys.map((k) => k[1]), 'a permutation: no grain lost or doubled');
  assert.equal(GL.bitonicPasses(32768).length, 120);
  for (const n of K.HK.counts.gpu) {
    const s = GL.sources(n), [W, TH] = GL.texSize(n);
    assert.equal(W * TH, n, 'one texel per grain, no padding on the GPU');
    for (const name of ['predict', 'keys', 'sort', 'reorder', 'table','lambda', 'solve', 'friction', 'update', 'stats', 'drawVS', 'drawFS']) {
      assert.ok(s[name].startsWith('#version 300 es'), name + ': GLSL ES 3.00, version first');
      assert.ok(!/\bNaN\b|Infinity|undefined/.test(s[name]), name + ': every constant is a number');
    }
    assert.match(s.solve, new RegExp('#define G ' + s.k.G + '\\b')); assert.match(s.solve, /#define MUS uMat\.x/);   // changed with the copy: friction is a uniform here (the original: /MUS = 0\.85/)
    assert.ok(s.cells === s.k.G ** 3 && s.CW * s.CH >= s.cells, 'the cell table holds every cell');
    assert.ok(!/discard/.test(s.drawVS), 'mass is kept: the vertex shader never hides a grain');
  }
});

test('the deep link: #homokkocka and #homokkocka=<level>', () => {
  assert.deepEqual(K.parseHash('#homokkocka'), { level: null });
  assert.deepEqual(K.parseHash('#homokkocka=0.35'), { level: 0.35 });
  assert.deepEqual(K.parseHash('homokkocka=0,5'), { level: 0.5 });
  assert.deepEqual(K.parseHash('#homokkocka=7'), { level: 1 });
  assert.equal(K.parseHash('#f3=meissner'), null);
});
