import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { START, setAxis } from '../core/mix.mjs';
import { lookOf, tokensFor, specksFor } from '../core/look.mjs';

// the frames are played by hand
async function hand(t) {
  const { createWardrobe } = await import('../ui/wear.mjs');
  let next = null; const seen = { looks: 0, put: [], told: [] };
  const w = createWardrobe({ look: m => { seen.looks++; return lookOf(m); }, put: (changed, specks) => seen.put.push({ changed, specks }), tell: () => seen.told.push(w.worn().tokens['--hx-gap']), frame: f => { assert.equal(next, null, 'one frame is asked for at a time'); next = f; }, pause: 40 });
  t.after(() => w.settle(START));
  return { w, seen, frame() { const f = next; next = null; if (f) f(); } };
}
const west = v => setAxis(START, 'west', v);

test('wear: one mix gives the values and the particles', () => { assert.deepEqual(lookOf(START), { tokens: tokensFor(START), specks: specksFor(START) }); });
test('wear: many steps between two frames are one look, the last one', async t => {
  const { w, seen, frame } = await hand(t);
  w.settle(START); assert.equal(seen.looks, 1); assert.equal(seen.told.length, 1); assert.equal(seen.put[0].changed.length, Object.keys(tokensFor(START)).length);
  for (let i = 1; i <= 20; i++) w.step(west(i / 20));
  assert.equal(seen.looks, 1); frame();
  assert.equal(seen.looks, 2); assert.deepEqual(w.worn(), lookOf(west(1)));
});
test('wear: only what changed is written, and what is written adds up to the look', async t => {
  const { w, seen, frame } = await hand(t), page = {};
  w.settle(START); w.step(setAxis(START, 'detail', .55)); frame(); w.step(west(.7)); frame(); w.settle(west(.7));
  assert.ok(seen.put[1].changed.length < 20, String(seen.put[1].changed.length)); assert.equal(seen.put.at(-1).changed.length, 0);
  for (const { changed } of seen.put) for (const [k, v] of changed) page[k] = v;
  assert.deepEqual(page, tokensFor(west(.7)));
});
test('wear: the feature pages hear a few steps while the hand moves, and the last one at once when it lets go', async t => {
  const { w, seen, frame } = await hand(t);
  w.settle(START);
  for (let i = 0; i < 20; i++) { w.step(west(i / 40)); frame(); }
  assert.equal(seen.told.length, 1); await wait(120); assert.equal(seen.told.length, 2, 'a hand that rests is followed too');
  w.step(west(.9)); w.settle(west(.8)); frame();
  assert.deepEqual(w.worn(), lookOf(west(.8)), 'a frame that comes late changes nothing');
  assert.equal(seen.told.length, 3); await wait(120); assert.equal(seen.told.length, 3);
});
