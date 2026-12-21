// MindSpace · the Original rule in code: frontend changes start off and only a person turns them on;
// backend functions switch on their own and each has a frontend expression.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('../features/switches.js');

const memory = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

test('the feature list obeys the rule (audit is clean)', () => {
  assert.deepStrictEqual(S.audit(), []);
});

test('a fresh start is the Original: theme original, every frontend change off, backends on', () => {
  const sw = S.createSwitches(memory());
  assert.strictEqual(sw.value('theme'), 'original');
  for (const f of S.FEATURES) {
    if (f.layer === 'frontend' && f.kind !== 'choice') assert.strictEqual(sw.isOn(f.id), false, f.id);
    if (f.layer === 'backend') assert.strictEqual(sw.isOn(f.id), true, f.id);
  }
});

test('code cannot turn a frontend change on; a person can', () => {
  const sw = S.createSwitches(memory());
  assert.strictEqual(sw.set('files.nodes', true).ok, false);
  assert.strictEqual(sw.set('files.nodes', true, { by: 'code' }).ok, false);
  assert.strictEqual(sw.isOn('files.nodes'), false);
  assert.strictEqual(sw.set('files.nodes', true, { by: 'person' }).ok, true);
  assert.strictEqual(sw.isOn('files.nodes'), true);
});

test('a backend switches independently, and its expression hides while it is off', () => {
  const sw = S.createSwitches(memory());
  sw.set('files.nodes', true, { by: 'person' });
  assert.strictEqual(sw.set('files.classify', false).ok, true);       // code may change a backend
  assert.strictEqual(sw.isOn('files.nodes'), false);                   // the expression follows
  sw.set('files.classify', true);
  assert.strictEqual(sw.isOn('files.nodes'), true);                    // and comes back as the person left it
});

test('choices are checked, gestures hold no state, unknown ids throw', () => {
  const sw = S.createSwitches(memory());
  assert.strictEqual(sw.set('theme', 'neon', { by: 'person' }).ok, false);
  assert.strictEqual(sw.set('switchboard', true, { by: 'person' }).ok, false);
  assert.throws(() => sw.set('nope', true));
});

test('the state survives a reload in its own format, and a foreign record is ignored', () => {
  const st = memory();
  S.createSwitches(st).set('files.nodes', true, { by: 'person' });
  const rec = JSON.parse(st.getItem(S.KEY));
  assert.strictEqual(rec.format, 'mindspace-switches'); assert.strictEqual(rec.version, 1);
  assert.strictEqual(S.createSwitches(st).isOn('files.nodes'), true);
  st.setItem(S.KEY, JSON.stringify({ format: 'something-else', version: 1, on: { 'files.nodes': true } }));
  assert.strictEqual(S.createSwitches(st).isOn('files.nodes'), false);
});

test('reset returns the frontend to the Original', () => {
  const sw = S.createSwitches(memory());
  sw.set('files.nodes', true, { by: 'person' }); sw.set('files.import', false);
  sw.reset();
  assert.strictEqual(sw.isOn('files.nodes'), false);
  assert.strictEqual(sw.isOn('files.import'), false);                 // a code reset leaves backends as they were
});

test('audit catches a backend without an expression and a frontend that starts on', () => {
  const errs = S.audit([{ id: 'x', layer: 'backend', default: true }, { id: 'y', layer: 'frontend', default: true }]);
  assert.ok(errs.some(e => /x: names no frontend expression/.test(e)));
  assert.ok(errs.some(e => /y: a frontend switch starts off/.test(e)));
});
