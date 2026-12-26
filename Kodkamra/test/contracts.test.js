// node --test Kodkamra/test/ : the seams not built yet. Their checks exist and refuse what is not theirs; their facts
// are listed as todo, so `npm test` shows what each seam still owes (docs/kodkamra/CONTRACTS.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSolver, checkBackend, checkStage, checkPatchShape } from '../src/modules/contracts.js';
import { kkRng, kkHash, kkMorton, checkParams, fillParams } from '../src/modules/kk-util.js';

const f = () => {};
test('S4 solver: the check asks for the engine calls, a count, and the columns it reads and writes', () => {
  const e = { kind: 'null', n: 0, reads: ['P'], writes: ['P', 'v'], fresh: f, step: f, stir: f, dispose: f };
  assert.equal(checkSolver(e), '');
  assert.match(checkSolver({ ...e, step: 1 }), /step\(\) is missing/);
  assert.match(checkSolver({ ...e, writes: null }), /which columns/);
  assert.match(checkSolver({ fresh: f }), /has a kind/);
});
test('S5 backend, S7\' stage, S8 patch: the checks name what is missing', () => {
  assert.equal(checkBackend({ kind: 'cpu', run: f, dispose: f }), '');
  assert.match(checkBackend({ kind: 'cpu', run: f }), /dispose\(\) is missing/);
  assert.equal(checkStage({ kind: 'page', mount: f, setCamera: f, pick: f, draw: f, dispose: f }), '');
  assert.match(checkStage({ kind: 'page', mount: f }), /setCamera\(\) is missing/);
  assert.equal(checkPatchShape({ target: 'recipe', node: 'n2', param: 'keep', value: 0.3 }), '');
  assert.equal(checkPatchShape({ target: 'look', param: 'size', value: 0.02 }), '');
  assert.match(checkPatchShape({ target: 'recipe', param: 'keep', value: 1 }), /names a node/);
  assert.match(checkPatchShape({ target: 'camera', param: 'x', value: 1 }), /recipe or look/);
});
test('shared maths: the generator repeats, the curve keeps neighbours together, the settings check reads every type', () => {
  const a = kkRng(5), b = kkRng(5);
  for (let i = 0; i < 100; i++) {
    const v = a();
    assert.equal(v, b());
    assert.ok(v >= 0 && v < 1);
  }
  assert.notEqual(kkHash('n1'), kkHash('n2'));
  const lo = [0, 0, 0], hi = [1, 1, 1];
  assert.equal(kkMorton(0, 0, 0, lo, hi), 0);
  assert.equal(kkMorton(1, 1, 1, lo, hi), 2 ** 30 - 1);
  assert.ok(Math.abs(kkMorton(0.1, 0.1, 0.1, lo, hi) - kkMorton(0.11, 0.1, 0.1, lo, hi)) < kkMorton(0.9, 0.9, 0.9, lo, hi) - kkMorton(0.1, 0.1, 0.1, lo, hi));
  const S = { a: { type: 'int', default: 2, min: 0 }, b: { type: 'bool', default: false }, c: { type: 'choice', options: ['x', 'y'], default: 'x' }, d: { type: 'text', default: '' }, e: { type: 'vec3', default: [0, 0, 0] } };
  assert.deepEqual(fillParams(S, { a: 5 }), { a: 5, b: false, c: 'x', d: '', e: [0, 0, 0] });
  assert.equal(checkParams(S, { a: 1, b: true, c: 'y', d: 'hi', e: [1, 2, 3] }), '');
  assert.match(checkParams(S, { a: 1.5 }), /not whole/);
  assert.match(checkParams(S, { a: -1 }), /under 0/);
  assert.match(checkParams(S, { b: 1 }), /true or false/);
  assert.match(checkParams(S, { c: 'z' }), /not one of x, y/);
  assert.match(checkParams(S, { e: [1, 2] }), /three numbers/);
  assert.match(checkParams(S, { a: NaN }), /not a number/);
});

// ---- what each seam still owes: a fact is moved out of this list when a fork can be held to it
test.todo('S1 cloud, fork B: the same columns held on the graphics card read back equal');
test.todo('S4 solver: half a cube of grains stands half high; a fluid lies level; nothing leaves the glass (SandPet engine facts)');
test.todo('S4 solver: the count of points is conserved, and so is heat, across a step');
test.todo('S4 solver: two solvers share a scene through an exchange table and neither reads the other\'s columns');
test.todo('S5 compute: one kernel gives the same numbers on every backend as on the processor, within a tolerance');
test.todo('S6 look: a reference frame matches within a tolerance; a frame budget holds at a stated count');
test.todo('S7\' stage: the cloud\'s centre stays fixed under orbit; pick returns the point drawn under the pointer');
test.todo('S8 director: an invalid patch changes nothing and says why; every patch can be undone');
