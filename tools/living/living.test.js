// living.test.js - the living console's core: events light the field, silence starves it, sources get their own columns.
//   node --test tools/living/living.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Core = require('./core.js');

function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); }
const lit = (f) => { let n = 0; for (let i = 0; i < f.W * f.H; i++) { const c = f.colorAt(i); if (c[0] + c[1] + c[2] > 60) n++; } return n; };

test('an edit lights its spot; silence dies back to black', () => {
  const f = Core.createField(60, 40, rng(1));
  assert.strictEqual(lit(f), 0, 'starts black');
  const lane = { last: 0 };
  for (let k = 0; k < 6; k++) f.inject(lane, 'edit', Core.hash('a.js'));
  for (let k = 0; k < 20; k++) f.step();
  const busy = lit(f);
  assert.ok(busy > 20, 'alive after edits: ' + busy);
  for (let k = 0; k < 3000; k++) f.step();
  assert.ok(lit(f) < busy / 10, 'starved after silence: ' + lit(f));
});

test('two sources, two columns, two hues', () => {
  const f = Core.createField(60, 40, rng(2));
  const a = { last: 1 }, b = { last: 2 };
  f.inject(a, 'cmd', 1); f.inject(b, 'cmd', 1);
  assert.deepStrictEqual([f.slotOf(a), f.slotOf(b)], [0, 1]);
  assert.notStrictEqual(a.hue, b.hue);
});

test('past MAX_SLOTS the longest-silent source gives its column up', () => {
  const f = Core.createField(60, 40, rng(3));
  const ls = Array.from({ length: Core.MAX_SLOTS }, (_, i) => ({ last: 100 + i }));
  ls.forEach((l) => f.slotOf(l));
  ls[3].last = 1;                                   // the quietest
  const late = { last: 999 };
  assert.strictEqual(f.slotOf(late), 3);
});

test('a failure scars red', () => {
  const f = Core.createField(30, 30, rng(4));
  f.inject({ last: 0 }, 'fail', 12345);
  let red = 0; for (let i = 0; i < 900; i++) { const c = f.colorAt(i); if (c[0] > 120 && c[1] < 60) red++; }
  assert.ok(red > 20, 'red pixels: ' + red);
});
