// node --test Kodkamra/test/ : seam S7, the morph. Its facts: at(0) is A and at(1) is B; the count is kept or the
// difference is declared; no point leaves the stage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MORPHS, pairedPlan } from '../src/modules/morph-paired.js';
import { checkMorph, checkMorphPlan } from '../src/modules/contracts.js';
import { checkCloud, columnOf, withColumn } from '../src/modules/cloud.js';
import { shapeCloud } from '../src/modules/sources.js';
import { evaluate, stackRecipe } from '../src/modules/recipe.js';

// a cloud's points as sorted rows of place and colour, so two clouds can be compared whatever their order
const rows = (c) => {
  const P = c.columns.P.data,
    C = columnOf(c, 'Cd').data,
    out = [];
  for (let i = 0; i < c.n; i++) out.push([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], C[i * 3], C[i * 3 + 1], C[i * 3 + 2]].join(','));
  return out.sort();
};
const A = evaluate(stackRecipe([['shape', { shape: 'box', n: 3000, size: [2, 1, 1] }], ['colour', { by: 'P', part: 0 }]])),
  B = evaluate(stackRecipe([['shape', { shape: 'torus', n: 3000, size: [3, 0.8, 0] }], ['transform', { move: [4, 1, 0] }], ['colour', { by: 'P', part: 2, from: [1, 0, 0], to: [0, 1, 0] }]]));

test('morphs: every registered morph keeps the contract, and so does its plan', () => {
  for (const [k, m] of Object.entries(MORPHS)) {
    assert.equal(checkMorph(m), '', k);
    assert.equal(checkMorphPlan(m.plan(A, B)), '', k);
  }
  assert.match(checkMorph({ kind: 'x', params: {} }), /plan\(\) is missing/);
});
for (const [kind, m] of Object.entries(MORPHS)) {
  test(kind + ': at(0) is A and at(1) is B, place and colour, point for point', () => {
    const M = m.plan(A, B);
    assert.equal(M.n, 3000);
    assert.deepEqual(M.extra, { a: 0, b: 0 });
    assert.deepEqual(rows(M.at(0)), rows(A));
    assert.deepEqual(rows(M.at(1)), rows(B));
    assert.deepEqual(rows(M.at(-3)), rows(A), 'before the start it is A');
    assert.deepEqual(rows(M.at(7)), rows(B), 'after the end it is B');
  });
  test(kind + ': unequal counts: the greater is kept and the difference declared; no point of either is lost', () => {
    const small = shapeCloud({ shape: 'sphere', n: 1000 }),
      M = m.plan(A, small),
      end = M.at(1);
    assert.equal(M.n, 3000);
    assert.deepEqual(M.extra, { a: 0, b: 2000 });
    assert.deepEqual(rows(M.at(0)), rows(A));
    assert.deepEqual([...new Set(rows(end))], rows(small), 'every point of B is there, some more than once');
    const back = m.plan(small, A);
    assert.deepEqual(back.extra, { a: 2000, b: 0 });
    assert.deepEqual(rows(back.at(1)), rows(A));
  });
  test(kind + ': on the way every cloud is whole and no point leaves the box round A and B', () => {
    const M = m.plan(A, B, { noise: 1.5, stagger: 2 });
    for (let u = 0; u <= 1.0001; u += 0.05) {
      const c = M.at(u),
        P = c.columns.P.data;
      assert.equal(checkCloud(c), '');
      assert.equal(c.n, M.n);
      for (let i = 0; i < c.n * 3; i++) assert.ok(P[i] >= M.bounds.lo[i % 3] - 1e-6 && P[i] <= M.bounds.hi[i % 3] + 1e-6, 'a point left at u=' + u);
    }
  });
  test(kind + ': the same seed plans the same change; it runs on beats', () => {
    const M = m.plan(A, B, { seed: 9, beats: 8 }),
      N = m.plan(A, B, { seed: 9, beats: 8 });
    assert.deepEqual(M.at(0.37).columns.P, N.at(0.37).columns.P);
    assert.notDeepEqual(M.at(0.37).columns.P, m.plan(A, B, { seed: 10 }).at(0.37).columns.P);
    assert.deepEqual(M.atBeat(2).columns.P, M.at(0.25).columns.P);
    assert.deepEqual(rows(M.atBeat(8)), rows(B));
  });
  test(kind + ': half way the cloud is between the two, and a column only one has is carried from its default', () => {
    const M = m.plan(A, B, { noise: 0, stagger: 0 }),
      P = M.at(0.5).columns.P.data;
    let cx = 0;
    for (let i = 0; i < M.n; i++) cx += P[i * 3] / M.n;
    assert.ok(Math.abs(cx - 2) < 0.1, 'the centre is half way between 0 and 4: ' + cx);
    const big = withColumn(B, 'size', 1, 'f32', new Float32Array(B.n).fill(3)),
      S = m.plan(A, big, { stagger: 0 }).at(0.5).columns.size.data;
    assert.ok(S.every((v) => Math.abs(v - 2) < 1e-6), 'size goes from the default 1 to 3');
  });
  test(kind + ': an empty cloud, or two that differ in units, is refused', () => {
    assert.throws(() => m.plan(A, shapeCloud({ n: 100, units: 'mm' })), /differ/);
    assert.throws(() => m.plan(A, evaluate(stackRecipe([['shape', {}], ['thin', { keep: 0 }]]))), /empty/);
  });
}
// the card's arithmetic (look.js MORPH_GLSL), written out here in single precision as a graphics card works it
function cardAt(card, u) {
  const f = Math.fround,
    n = card.n,
    P = new Float32Array(n * 3),
    C = new Float32Array(n * 3),
    aP = card.a.columns.P.data, bP = card.b.columns.P.data,
    aC = columnOf(card.a, 'Cd').data, bC = columnOf(card.b, 'Cd').data;
  for (let k = 0; k < n; k++) {
    const x = Math.min(1, Math.max(0, f(f(u * (1 + card.stagger)) - f(card.stagger * card.way[k * 4 + 3])))),
      s = f(x * x * (3 - 2 * x)),
      arc = f(Math.sin(Math.PI * s));
    for (let d = 0; d < 3; d++) {
      P[k * 3 + d] = Math.min(card.bounds.hi[d], Math.max(card.bounds.lo[d], f(aP[k * 3 + d] + (bP[k * 3 + d] - aP[k * 3 + d]) * s + card.way[k * 4 + d] * arc)));
      C[k * 3 + d] = f(aC[k * 3 + d] + (bC[k * 3 + d] - aC[k * 3 + d]) * s);
    }
  }
  return { P, C };
}
for (const [kind, m] of Object.entries(MORPHS)) {
  test(kind + ': what it hands a graphics card gives the same change as at(u), to a hundred-thousandth, with unequal counts too', () => {
    for (const [X, Y] of [[A, B], [A, shapeCloud({ shape: 'sphere', n: 1000 })]]) {
      const M = m.plan(X, Y, { noise: 0.4, stagger: 1.5, seed: 3 }),
        card = M.card();
      assert.equal(card.n, M.n);
      assert.equal(card.a.n, M.n);
      assert.equal(card.b.n, M.n);
      assert.equal(card.way.length, M.n * 4);
      for (const u of [0, 0.1, 0.37, 0.5, 0.8, 1]) {
        const ref = M.at(u),
          got = cardAt(card, u),
          rP = ref.columns.P.data,
          rC = columnOf(ref, 'Cd').data;
        let worst = 0;
        for (let i = 0; i < M.n * 3; i++) worst = Math.max(worst, Math.abs(rP[i] - got.P[i]), Math.abs(rC[i] - got.C[i]));
        assert.ok(worst < 1e-5, 'at u=' + u + ' the card is off by ' + worst);
      }
    }
  });
}
test('paired: the pairing is part to part, so the points travel less than a random pairing would make them', () => {
  const a = shapeCloud({ shape: 'box', n: 4000, size: [2, 2, 2], seed: 1 }),
    b = shapeCloud({ shape: 'box', n: 4000, size: [2, 2, 2], seed: 2 }),
    M = pairedPlan(a, b, { noise: 0, stagger: 0 }),
    p0 = M.at(0).columns.P.data,
    p1 = M.at(1).columns.P.data;
  let paired = 0,
    random = 0;
  for (let i = 0; i < 4000; i++) {
    const j = (i * 1237 + 811) % 4000;
    paired += Math.hypot(p1[i * 3] - p0[i * 3], p1[i * 3 + 1] - p0[i * 3 + 1], p1[i * 3 + 2] - p0[i * 3 + 2]);
    random += Math.hypot(p1[j * 3] - p0[i * 3], p1[j * 3 + 1] - p0[i * 3 + 1], p1[j * 3 + 2] - p0[i * 3 + 2]);
  }
  assert.ok(paired < random / 3, 'paired ' + (paired / 4000).toFixed(3) + ' against random ' + (random / 4000).toFixed(3));
});
