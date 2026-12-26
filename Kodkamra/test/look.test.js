// node --test Kodkamra/test/ : seam S6, the look. Its facts here: every uniform a look wants set and every attribute it
// feeds is declared in its program text. The fact that needs a graphics card (a reference frame) waits for the stage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS, newLook, lookParams, checkLook, glslDeclares, LOOK_FORMAT } from '../src/modules/look.js';
import { checkLookKind } from '../src/modules/contracts.js';
import { CLOUD_DEFAULTS } from '../src/modules/cloud.js';

const ENV = { vp: new Float32Array(16), px: 800, t: 1.5, near: 1, far: 5 };

test('looks: every registered look keeps the contract', () => {
  for (const [k, l] of Object.entries(LOOKS)) {
    assert.equal(checkLookKind(l), '', k);
    assert.equal(l.kind, k);
    assert.equal(checkLook(newLook(k)), '', 'its defaults are a look');
  }
  assert.match(checkLookKind({ kind: 'x', params: {}, uniforms() {} }), /no program text/);
});
for (const [kind, l] of Object.entries(LOOKS)) {
  test(kind + ': every uniform it wants set is declared in its programs, and none is declared that is never set', () => {
    const both = l.glsl.vs + '\n' + l.glsl.fs,
      set = l.uniforms(lookParams(newLook(kind)), ENV);
    assert.ok(Object.keys(set).length >= 5);
    for (const [u, v] of Object.entries(set)) {
      assert.ok(glslDeclares(both, 'uniform', u), kind + ' has no uniform ' + u);
      assert.ok(v !== undefined && !(typeof v === 'number' && Number.isNaN(v)), u + ' has no value');
    }
    for (const m of both.matchAll(/\buniform\s+\w+\s+([^;]+);/g)) for (const name of m[1].split(',')) assert.ok(name.trim() in set, kind + ' declares ' + name.trim() + ' but never sets it');
  });
  test(kind + ': every attribute it feeds is an input of the vertex program, from a column that is always there', () => {
    for (const [a, col] of Object.entries(l.attributes)) {
      assert.ok(glslDeclares(l.glsl.vs, 'in', a), kind + ' has no attribute ' + a);
      assert.ok(col === 'P' || CLOUD_DEFAULTS[col], a + ' reads ' + col + ', which a cloud may lack');
    }
    for (const m of l.glsl.vs.matchAll(/\bin\s+\w+\s+([^;]+);/g)) for (const name of m[1].split(',')) assert.ok(name.trim() in l.attributes, name.trim() + ' is never fed');
  });
  test(kind + ': both programs are WebGL2 text, and what the vertex program hands on the fragment program takes', () => {
    for (const t of [l.glsl.vs, l.glsl.fs]) assert.ok(t.startsWith('#version 300 es\n'));
    for (const m of l.glsl.vs.matchAll(/\bout\s+(\w+)\s+(\w+);/g)) assert.ok(glslDeclares(l.glsl.fs, 'in', m[2]), 'the fragment program does not take ' + m[2]);
    const open = (t, ch) => t.split(ch).length - 1;
    for (const t of [l.glsl.vs, l.glsl.fs]) {
      assert.equal(open(t, '{'), open(t, '}'));
      assert.equal(open(t, '('), open(t, ')'));
    }
  });
}
test('look record: defaults are filled in; a setting out of range, an unknown one, kind, format or version is refused', () => {
  const look = newLook('sprites', { size: 0.05, glow: true });
  assert.equal(look.format, LOOK_FORMAT);
  assert.equal(checkLook(look), '');
  const p = lookParams(look);
  assert.equal(p.size, 0.05);
  assert.equal(p.soft, 0.6);
  assert.equal(LOOKS.sprites.blend(p), 'add');
  assert.equal(LOOKS.sprites.uniforms(p, ENV).uGlow, 1);
  assert.match(checkLook(newLook('sprites', { size: 5 })), /size is over 1/);
  assert.match(checkLook(newLook('sprites', { tint: [2, 0, 0] })), /not a colour/);
  assert.match(checkLook(newLook('sprites', { sparkle: 1 })), /no such setting/);
  assert.match(checkLook(newLook('oil')), /no look of kind oil/);
  assert.match(checkLook({ ...look, version: 2 }), /version 2/);
  assert.match(checkLook({ ...look, format: 'vrg-recipe' }), /not a vrg-look/);
});
test('glslDeclares reads lists and arrays, and is not fooled by a longer name', () => {
  const t = 'uniform float uA,uB;uniform vec3 uFire[9];in vec3 aP;';
  assert.ok(glslDeclares(t, 'uniform', 'uB') && glslDeclares(t, 'uniform', 'uFire') && glslDeclares(t, 'in', 'aP'));
  assert.ok(!glslDeclares(t, 'uniform', 'u') && !glslDeclares(t, 'uniform', 'aP'));
});
