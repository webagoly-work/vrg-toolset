// node --test nooro/materia/test/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../core/grid.js');
const { FORMS } = require('../core/forms.js');

const glued = ['torus', 'klein', 'projective'];

test('every glued table is one-to-one, even and odd sizes', () => {
  for (const kind of glued) for (const [w, h] of [[8, 6], [7, 5], [32, 32]]) {
    const g = G.create(w, h, kind);
    assert.equal(G.checkBijective(g), -1, kind + ' ' + w + 'x' + h);
  }
});

test('the torus table is the plain wrap', () => {
  const g = G.create(9, 7, 'torus');
  for (let y = 0; y < 7; y++) for (let x = 0; x < 9; x++) {
    const i = y * 9 + x;
    assert.equal(G.step(g, i, 0), y * 9 + (x + 1) % 9);
    assert.equal(G.step(g, i, 1), y * 9 + (x + 8) % 9);
    assert.equal(G.step(g, i, 2), ((y + 1) % 7) * 9 + x);
    assert.equal(G.step(g, i, 3), ((y + 6) % 7) * 9 + x);
  }
});

// The layout of the Nooro land's gluing table (nooro/land/rules.js, topology(), Nooro line commit 451e32ce), restated
// here so the two stay interchangeable: +x, -x, +y, -y; klein mirrors y across the x edge, projective also x across y.
function landTable(w, h, kind) {
  const nb = new Int32Array(w * h * 4), mx = kind !== 'torus', my = kind === 'projective';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    nb[i] = x + 1 < w ? y * w + x + 1 : (mx ? h - 1 - y : y) * w;
    nb[i + 1] = x > 0 ? y * w + x - 1 : (mx ? h - 1 - y : y) * w + w - 1;
    nb[i + 2] = y + 1 < h ? (y + 1) * w + x : (my ? w - 1 - x : x);
    nb[i + 3] = y > 0 ? (y - 1) * w + x : (h - 1) * w + (my ? w - 1 - x : x);
  }
  return nb;
}

test('the tables equal the land gluing layout entry for entry', () => {
  for (const kind of glued) {
    const g = G.create(16, 12, kind);
    assert.deepEqual(Array.from(g.nb), Array.from(landTable(16, 12, kind)), kind);
  }
});

test('fromTable adopts the land table, or a torus for null, and refuses a broken one', () => {
  const k = G.fromTable(16, 12, { kind: 'klein', nb: landTable(16, 12, 'klein') });
  assert.equal(k.kind, 'klein');
  assert.equal(G.fromTable(16, 12, null).kind, 'torus');
  const bad = landTable(16, 12, 'torus'); bad[0] = 5;
  assert.throws(() => G.fromTable(16, 12, { nb: bad }), /one-to-one/);
  assert.throws(() => G.fromTable(16, 12, { nb: new Int32Array(3) }), /Int32Array/);
});

test('the Laplacian conserves the total on every gluing (diffusion keeps its mass)', () => {
  for (const kind of glued) {
    const g = G.create(20, 14, kind), f = new Float64Array(g.n);
    for (let i = 0; i < g.n; i++) f[i] = Math.sin(i * 0.37) + (i % 7);
    const L = G.laplacian(g, f);
    assert.ok(Math.abs(L.reduce((a, b) => a + b, 0)) < 1e-9, kind);
  }
});

test('the open sheet has a zero-flux rim', () => {
  const g = G.create(6, 5, 'open'), f = new Float64Array(g.n).fill(0);
  f[0] = 1;
  assert.equal(G.lap(g, f, 0), -2);   // two real neighbours, two steps that stay put
  assert.equal(G.step(g, 0, 1), 0);
});

test('Klein: stepping +x off the edge lands mirrored in y, and the seam flips y', () => {
  const g = G.create(10, 8, 'klein'), i = 2 * 10 + 9;
  assert.equal(G.step(g, i, 0), (8 - 1 - 2) * 10 + 0);
  assert.deepEqual(G.seamFlip(g, i, 0), { fx: 1, fy: -1 });
  assert.deepEqual(G.seamFlip(G.create(10, 8, 'torus'), i, 0), { fx: 1, fy: 1 });
});

test('order matters at a projective corner (x then y is not y then x)', () => {
  const g = G.create(10, 8, 'projective'), corner = 7 * 10 + 9;
  assert.notEqual(G.walk(g, corner, 1, 1), G.walkYX(g, corner, 1, 1));
  const t = G.create(10, 8, 'torus');
  assert.equal(G.walk(t, corner, 1, 1), G.walkYX(t, corner, 1, 1));
});

test('lap32 follows float32 arithmetic and agrees with lap to float precision', () => {
  const g = G.create(12, 12, 'klein'), f = new Float32Array(g.n);
  for (let i = 0; i < g.n; i++) f[i] = Math.fround(Math.cos(i * 0.21));
  for (let i = 0; i < g.n; i++) {
    const a = G.lap32(g, f, i);
    assert.equal(a, Math.fround(a));
    assert.ok(Math.abs(a - G.lap(g, f, i)) < 1e-5);
  }
});

test('the GLSL helpers name the uniforms the engine binds', () => {
  for (const s of ['uniform highp isampler2D uNb;', 'uniform ivec2 uSize;', 'vec4 lap4(']) assert.ok(G.GLSL.includes(s), s);
});

test('the form registry: unique ids, ranks 1..n, known statuses', () => {
  const ids = new Set(FORMS.map(f => f.id));
  assert.equal(ids.size, FORMS.length);
  assert.deepEqual(FORMS.map(f => f.rank), FORMS.map((_, k) => k + 1));
  for (const f of FORMS) {
    assert.ok(['terv', 'épül', 'kész'].includes(f.status), f.id);
    assert.match(f.id, /^[a-z0-9-]+$/, f.id);
    assert.ok(f.vault.length > 0 && f.shapes && f.model, f.id);
  }
});
