// node --test Kodkamra/test/ : seam S3, the recipe. Its facts: the same recipe and seed give the same cloud; changing
// one node works out again only what is downstream of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OPS, checkOp, checkRecipe, stackRecipe, evaluate, newRecipeCache, RECIPE_FORMAT } from '../src/modules/recipe.js';
import { checkCloud, boundsOf, columnOf, packCloud } from '../src/modules/cloud.js';
import { shapeCloud } from '../src/modules/sources.js';

const near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, (what || '') + ' ' + a + ' is not within ' + e + ' of ' + b);
const SCENE = [
  ['shape', { shape: 'box', n: 4000, size: [2, 1, 1] }],
  ['transform', { move: [0, 1, 0], turn: [0, 90, 0] }],
  ['jitter', { amount: 0.02 }],
  ['thin', { keep: 0.5 }],
  ['colour', { by: 'P', part: 1 }],
];

test('operators: every registered operator keeps the contract, and its defaults fit its own schema', () => {
  for (const [k, o] of Object.entries(OPS)) {
    assert.equal(checkOp(o), '', k);
    assert.equal(o.kind, k);
  }
  assert.ok(Object.keys(OPS).length >= 6);
  assert.match(checkOp({ kind: 'x', inputs: 1, params: {} }), /run\(\) is missing/);
});
test('recipe: the same recipe and seed give the same cloud, byte for byte; another seed gives another', () => {
  const a = evaluate(stackRecipe(SCENE, 11)),
    b = evaluate(stackRecipe(SCENE, 11)),
    c = evaluate(stackRecipe(SCENE, 12));
  assert.equal(checkCloud(a), '');
  assert.deepEqual(packCloud(a), packCloud(b));
  assert.notDeepEqual(a.columns.P, c.columns.P);
});
test('recipe: changing one node works out again only that node and what reads it', () => {
  const cache = newRecipeCache(),
    r = stackRecipe(SCENE, 3);
  evaluate(r, 0, { cache });
  assert.deepEqual(cache.ran, ['n1', 'n2', 'n3', 'n4', 'n5']);
  evaluate(r, 0, { cache });
  assert.deepEqual(cache.ran, [], 'nothing changed, nothing is worked out');
  const r2 = structuredClone(r);
  r2.nodes[3].params.keep = 0.25;
  const out = evaluate(r2, 0, { cache });
  assert.deepEqual(cache.ran, ['n4', 'n5']);
  assert.deepEqual(packCloud(out), packCloud(evaluate(r2)), 'the cached way gives what a fresh run gives');
  const r3 = structuredClone(r2);
  r3.seed = 4;
  evaluate(r3, 0, { cache });
  assert.equal(cache.ran.length, 5, 'a new seed is a new scene');
  assert.equal(cache.map.size, 5, 'the cache holds this recipe only');
});
test('recipe: only an operator that uses the time, and what reads it, follows the time', () => {
  const cache = newRecipeCache(),
    still = stackRecipe(SCENE, 3),
    live = structuredClone(still);
  live.nodes[2].params.speed = 2;
  evaluate(live, 0, { cache });
  const a = evaluate(live, 0.5, { cache });
  assert.deepEqual(cache.ran, ['n3', 'n4', 'n5']);
  assert.notDeepEqual(a.columns.P, evaluate(live, 0).columns.P);
  assert.equal(a.n, evaluate(live, 0).n, 'the same points are kept: it shimmers in place');
});
test('recipe: a graph reads named nodes, and a stack is a graph with one path', () => {
  const g = {
    format: RECIPE_FORMAT,
    version: 1,
    seed: 1,
    nodes: [
      { id: 'ball', op: 'shape', params: { shape: 'sphere', n: 300 } },
      { id: 'slab', op: 'shape', params: { shape: 'box', n: 200, size: [4, 0.1, 4] } },
      { id: 'low', op: 'transform', in: ['slab'], params: { move: [0, -1, 0] } },
      { id: 'both', op: 'merge', in: ['ball', 'low'] },
    ],
  };
  assert.equal(checkRecipe(g), '');
  const c = evaluate(g);
  assert.equal(c.n, 500);
  near(boundsOf(c).lo[1], -1.05, 1e-5, 'the slab is under the ball');
  assert.equal(evaluate({ ...g, out: 'ball' }).n, 300);
});
test('recipe: what cannot run is refused, and says why', () => {
  const r = (nodes, extra) => ({ format: RECIPE_FORMAT, version: 1, nodes, ...extra }),
    ball = { id: 'a', op: 'shape' };
  assert.match(checkRecipe({ format: 'x' }), /not a vrg-recipe/);
  assert.match(checkRecipe(r([ball], { version: 2 })), /version 2/);
  assert.match(checkRecipe(r([])), /no nodes/);
  assert.match(checkRecipe(r([ball, { id: 'a', op: 'thin' }])), /two nodes/);
  assert.match(checkRecipe(r([{ id: 'a', op: 'explode' }])), /no operator explode/);
  assert.match(checkRecipe(r([ball, { id: 'b', op: 'thin', params: { keep: 2 } }])), /b: keep is over 1/);
  assert.match(checkRecipe(r([ball, { id: 'b', op: 'thin', params: { kept: 1 } }])), /no such setting/);
  assert.match(checkRecipe(r([{ id: 'b', op: 'thin' }])), /reads 1 cloud, it is given 0/);
  assert.match(checkRecipe(r([ball, { id: 'b', op: 'merge' }])), /reads 2 clouds, it is given 1/);
  assert.match(checkRecipe(r([{ id: 'b', op: 'thin', in: ['a'] }, ball])), /not before it/);
  assert.match(checkRecipe(r([ball], { out: 'z' })), /out names no node/);
  assert.throws(() => evaluate(r([{ id: 'a', op: 'asset', params: { name: 'house' } }])), /nothing is loaded as "house"/);
});
test('recipe: no operator changes the cloud it is given', () => {
  const house = shapeCloud({ shape: 'box', n: 500, size: [2, 1, 1] }),
    before = packCloud(house);
  for (const op of ['transform', 'crop', 'thin', 'jitter', 'colour', 'attract']) {
    const params = { transform: { move: [1, 2, 3] }, crop: { lo: [-0.5, -1, -1], hi: [0.5, 1, 1] }, attract: { amount: 0.5 } }[op] || {};
    evaluate(stackRecipe([['asset', { name: 'house' }], [op, params]]), 0, { assets: { house } });
    assert.deepEqual(packCloud(house), before, op);
  }
});
test('recipe: a replaced asset is read again', () => {
  const cache = newRecipeCache(),
    r = stackRecipe([['asset', { name: 'x' }], ['thin', { keep: 1 }]]);
  assert.equal(evaluate(r, 0, { cache, assets: { x: shapeCloud({ n: 10 }) } }).n, 10);
  assert.equal(evaluate(r, 0, { cache, assets: { x: shapeCloud({ n: 20 }) } }).n, 20);
});
test('operators: transform, crop, thin, colour and attract do what they say', () => {
  const run = (steps, seed) => evaluate(stackRecipe([['shape', { shape: 'box', n: 6000, size: [2, 1, 1] }], ...steps], seed));
  // a quarter turn about y lays the long side along z; the move lifts it
  let b = boundsOf(run([['transform', { turn: [0, 90, 0], move: [0, 5, 0], scale: [1, 2, 1] }]]));
  [1, 2, 2].forEach((want, k) => near(b.hi[k] - b.lo[k], want, 0.01, 'side ' + k));
  near((b.lo[1] + b.hi[1]) / 2, 5, 0.01, 'lifted');
  // crop keeps one side; inside and outside together are the whole
  const inside = run([['crop', { lo: [0, -9, -9], hi: [9, 9, 9] }]]),
    outside = run([['crop', { lo: [0, -9, -9], hi: [9, 9, 9], keep: 'outside' }]]);
  assert.ok(boundsOf(inside).lo[0] >= 0 && boundsOf(outside).hi[0] < 0);
  assert.equal(inside.n + outside.n, 6000);
  assert.equal(inside.columns.N.data.length, inside.n * 3, 'every column follows the crop');
  // thin keeps about the share asked for
  near(run([['thin', { keep: 0.25 }]]).n / 6000, 0.25, 0.03, 'share kept');
  assert.equal(run([['thin', { keep: 0 }]]).n, 0);
  // colour: the lowest point takes `from`, the highest `to`
  const col = run([['colour', { by: 'P', part: 1, from: [0, 0, 1], to: [1, 0, 0] }]]),
    P = col.columns.P.data,
    C = columnOf(col, 'Cd').data;
  for (let i = 0; i < col.n; i++) near(C[i * 3], P[i * 3 + 1] + 0.5, 1e-5, 'red follows height');
  // attract, in full: every point lands on the sphere; by half: half way there
  const on = run([['attract', { shape: 'sphere', size: [3, 0, 0], amount: 1 }]]).columns.P.data;
  for (let i = 0; i < 6000; i++) near(Math.hypot(on[i * 3], on[i * 3 + 1], on[i * 3 + 2]), 1.5, 1e-3, 'on the sphere');
  const from = run([]).columns.P.data,
    half = run([['attract', { shape: 'sphere', size: [3, 0, 0], amount: 0.5 }]]).columns.P.data;
  for (let i = 0; i < 6000; i += 37) {
    const r0 = Math.hypot(from[i * 3], from[i * 3 + 1], from[i * 3 + 2]);
    near(Math.hypot(half[i * 3], half[i * 3 + 1], half[i * 3 + 2]), (r0 + 1.5) / 2, 2e-3, 'half way');
  }
});
