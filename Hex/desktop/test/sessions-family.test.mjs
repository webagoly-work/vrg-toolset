// Who stands under whom on the session page: the rules of family.mjs, and that every source has its words. Made-up sessions only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { family } from '../features/sessions/family.mjs';
import { order, counts } from '../features/sessions/logic.mjs';
import { createLinks } from '../connectors/claude-code/links.mjs';
import { T } from '../features/sessions/text.mjs';

const s = (id, parent = '', state = 'running', o = {}) => ({ id, parent, state, sure: true, why: 'turn', title: id, lastAt: 0, askedAt: 0, doneAt: 0, startedAt: 0, call: null, ...o });
const ids = l => l.map(x => x.id).join(' ');

test('family: with no links nothing changes', () => {
  const l = [s('a'), s('b', '', 'idle'), { ...s('c'), parent: undefined }], f = family(l);
  assert.deepEqual(f.all, l); assert.deepEqual(f.listed(), l); assert.deepEqual(f.kids('a'), []); assert.deepEqual(f.path('a'), []); assert.equal(f.parent('a'), null);
  assert.equal(f.get('x'), null); assert.deepEqual(f.path(null), []); assert.deepEqual(family([]).all, []);
});
test('family: any session with one under it is an orchestrator, at every level', () => {
  const f = family([s('leaf', 'mid'), s('top'), s('mid', 'top', 'idle'), s('other'), s('done', 'top', 'ended')]);
  assert.equal(ids(f.kids('top')), 'mid done'); assert.equal(ids(f.kids('mid')), 'leaf'); assert.equal(ids(f.path('leaf')), 'top mid'); assert.equal(f.parent('leaf').id, 'mid');
  assert.deepEqual(f.counts('top'), { all: 3, waiting: 0, maybe: 0, running: 1 }); assert.deepEqual(f.counts('mid'), { all: 1, waiting: 0, maybe: 0, running: 1 }); assert.equal(f.counts('leaf').all, 0);
  assert.equal(ids(f.listed()), 'top other', 'one row for the family'); assert.equal(ids(f.shown('top')), 'mid done');
});
test('family: whoever waits has a row of its own, and shows on the top page too', () => {
  const f = family([s('top'), s('mid', 'top'), s('asks', 'mid', 'waiting'), s('perhaps', 'mid', 'waiting', { sure: false }), s('kid', 'top', 'waiting')]);
  assert.equal(ids(f.listed()), 'top asks perhaps kid'); assert.equal(ids(f.shown('top')), 'mid kid asks perhaps', 'its own ones once, then those further down');
  assert.deepEqual(f.counts('top'), { all: 4, waiting: 2, maybe: 1, running: 1 });
});
test('family: a bad link never hides a session', () => {
  const l = [s('self', 'self'), s('a', 'b'), s('b', 'c'), s('c', 'a'), s('hangs', 'a'), s('orphan', 'gone'), s('fine', 'orphan')], f = family(l);
  assert.equal(ids(f.listed()), 'self a b c orphan', 'a loop and a missing parent: each stands on its own'); assert.equal(ids(f.path('hangs')), 'a'); assert.equal(ids(f.kids('orphan')), 'fine');
  const reached = new Set(f.listed().flatMap(x => [x.id, ...f.below(x.id).map(y => y.id)])); assert.equal(reached.size, l.length);
  for (let n = 0; n < 300; n++) {                                   // any links at all: everybody is reached, once
    const many = Array.from({ length: 12 }, (x, i) => s('n' + i, 'n' + Math.floor(Math.random() * 14), 'idle')), g = family(many), seen = g.listed().flatMap(x => [x.id, ...g.below(x.id).map(y => y.id)]);
    assert.equal(seen.length, 12, JSON.stringify(many.map(x => x.parent))); assert.equal(new Set(seen).size, 12);
  }
});
test('family: an orchestrator shows its own state, or, when chosen, that work goes on under it', () => {
  const l = [s('top', '', 'idle', { why: 'done', doneAt: 5 }), s('mid', 'top', 'idle'), s('leaf', 'mid'), s('off', '', 'ended'), s('kid', 'off'), s('ask', '', 'waiting'), s('kid2', 'ask'), s('calm', '', 'idle'), s('kid3', 'calm', 'ended')];
  assert.equal(family(l).get('top').state, 'idle'); assert.deepEqual(counts(family(l).all), { waiting: 1, running: 3 });
  const f = family(l, { carry: true }); assert.deepEqual([f.get('top').state, f.get('top').why, f.kids('top')[0].state], ['running', 'under', 'running']); assert.equal(f.path('leaf')[0].state, 'running');
  assert.deepEqual(['off', 'ask', 'calm'].map(k => f.get(k).state), ['ended', 'waiting', 'idle'], 'only a finished turn is carried over'); assert.equal(l[0].state, 'idle', 'the list it was given stays as it is');
  assert.equal(ids(order(f.listed())).split(' ')[0], 'ask'); assert.ok(T.why.under);
});
test('text: every source that can be switched has its words, and the totals read well', () => {
  const l = createLinks({ home: 'C:\\nincs-ilyen-mappa', store: { get: () => undefined } }).list();
  assert.ok(l.length >= 2);
  for (const x of l.filter(y => !y.always)) { assert.ok(T.sources[x.id].name && T.sources[x.id].about, x.id); assert.equal(typeof T.sources[x.id].seen(x), 'string'); }
  assert.equal(T.sources.notes.seen({ state: 'ok', read: 3, bad: 1, skipped: 0 }), '3 jegyzet · 1 hibás, kihagyva');
  assert.deepEqual(T.family.line({ all: 5, waiting: 1, maybe: 0, running: 3 }).map(p => p[0]), ['5 alatta', '1 vár rád', '3 dolgozik']);
});
