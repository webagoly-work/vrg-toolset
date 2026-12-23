// The index against a plain scan, on random items, while items come, change and go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Finder } from '../core/index.mjs';
import { plain } from '../../matter/core/index.mjs';
import { scan } from './scan.mjs';
import { condition, made, rng } from './made-up.mjs';

const ask = (f, where, more) => f.find({ format: 'hex-query', version: 1, where, ...more });
for (const seed of [1, 2, 3, 4]) test(`the index answers as the plain scan does, seed ${seed}`, () => {
  const r = rng(seed), f = new Finder({ life: 'a' }), COUNT = 120; let now = new Map(), found = 0, asked = 0;
  for (let round = 0; round < 60; round++) {
    for (let k = round ? r.below(12) : COUNT; k > 0; k--) {
      const n = round ? r.below(COUNT) : k, it = made(r, n, COUNT);
      if (round && !r.below(3)) assert.equal(f.remove(it.id), now.delete(it.id) ? 'removed' : 'absent');
      else { assert.deepEqual(f.put(it), { did: now.has(it.id) ? 'changed' : 'added', leftOut: [] }); now.set(it.id, it); }
    }
    for (let k = 0; k < 25; k++) {
      const where = condition(r, COUNT), want = scan([...now.values()], where), got = ask(f, where, { order: [{ by: 'rank', down: true }] });
      assert.deepEqual(got.hits.map(h => [h.id, h.rank || 0]), want, plain.write(where));
      assert.equal(got.total, want.length); asked++; if (want.length) found++;
      for (const h of got.hits) if (h.why) assert.equal(h.why.reduce((s, w) => s + w.points, 0), h.rank);
    }
  }
  assert.ok(found > asked / 2, 'most questions should find something');
  // Built anew from the same items, it is the same index.
  const g = new Finder({ life: 'b' }); for (const it of now.values()) g.put(it);
  f.text.settle(); g.text.settle();
  const inside = x => x.text.row.map(w => [w.exact, w.list.map(e => x.items[Math.floor(e / 8)].id + ' ' + e % 8).sort()]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  assert.deepEqual(inside(f), inside(g)); assert.equal(f.text.words.size, g.text.words.size);
  assert.deepEqual([...f.links.into.keys()].sort(), [...g.links.into.keys()].sort());
  // Everything removed leaves nothing behind.
  for (const id of now.keys()) f.remove(id);
  f.text.settle(); assert.deepEqual([f.size, f.text.words.size, f.text.row.length, f.links.into.size], [0, 0, 0, 0]);
});
test('a caller that only follows the changes always ends up with the same items', () => {
  const r = rng(9), f = new Finder({ life: 'a' }), callers = [1, 3, 7].map(every => ({ every, has: new Map(), at: undefined })), COUNT = 40; let now = new Map();
  for (let round = 0; round < 300; round++) {
    for (let k = r.below(6); k > 0; k--) { const it = made(r, r.below(COUNT), COUNT); if (r.below(2)) { f.remove(it.id); now.delete(it.id); } else { f.put(it); now.set(it.id, it); } }
    for (const c of callers) if (round % c.every === 0) {
      const s = f.since(c.at); if (s.whole) c.has.clear();
      for (const { id, how } of s.changes) {
        assert.equal(c.has.has(id), how !== 'added', `${id} ${how}`);
        if (how === 'removed') c.has.delete(id); else c.has.set(id, f.get(id));
      }
      c.at = JSON.parse(JSON.stringify(s.position));                                      // a position can be written down
      assert.deepEqual([...c.has.keys()].sort(), [...now.keys()].sort()); for (const [id, it] of c.has) assert.equal(it, f.get(id));
      assert.deepEqual(f.since(c.at).changes, []);
    }
  }
});
