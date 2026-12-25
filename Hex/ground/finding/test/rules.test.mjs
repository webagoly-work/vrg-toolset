// The rules of README.md, one small example each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { number, plain, typed, unit } from '../../matter/core/index.mjs';
import { CODES, Finder, FindingError } from '../core/index.mjs';

const finder = (...items) => { const f = new Finder({ life: 'test' }); for (const it of items) f.put({ type: 'thing', ...it }); return f; };
const ask = (f, where, more) => f.find({ format: 'hex-query', version: 1, ...(where ? { where } : {}), ...more });
const ids = (f, where, more) => ask(f, where, more).hits.map(h => h.id).join(' ');
const refused = (code, at, f) => assert.throws(f, e => { assert.ok(e instanceof FindingError, String(e)); assert.equal(e.code, code, e.message); if (at) assert.equal(e.at, at); assert.ok(CODES[e.code] && e.hint); return true; });

test('words: with or without accents, beginnings, exact accents first, and the reason for the rank', () => {
  const f = finder({ id: 'a', fields: { title: 'Arviz' } }, { id: 'b', fields: { title: 'Árvízvédelem' } }, { id: 'c', fields: { title: 'Napló' }, text: 'Az ÁRVÍZ után' }, { id: 'd', tags: ['árvíz'] }, { id: 'e', fields: { title: 'A\u0301rvi\u0301z' } });
  assert.equal(ids(f, { words: 'árvíz' }), 'e a d b c'); assert.equal(ids(f, { words: 'arviz' }), 'a e d b c'); assert.equal(ids(f, { words: 'ARVIZ', whole: true }), 'a e d c');
  assert.deepEqual(ask(f, { words: 'arviz' }).hits.map(h => h.rank), [24, 18, 12, 9, 6]);
  assert.deepEqual(ask(f, { words: 'arv nap' }).hits, [{ id: 'c', rank: 15, why: [{ word: 'arv', found: 'árvíz', place: 'text', points: 3 }, { word: 'nap', found: 'napló', place: 'title', points: 12 }] }]);
  assert.equal(ids(f, { words: 'viz' }), '');                                              // the middle of a word is not looked at
  const g = finder({ id: 'a', fields: { name: 'Straße, Łódź; NYY-J 3x2,5' } }); for (const w of ['strasse', 'lodz', 'nyy-j', '3x2,5', 'nyy 5']) assert.equal(ids(g, { words: w }), 'a', w);
});
test('fields: like only with like, and a note when a question could never hold', () => {
  const f = finder({ id: 'n', fields: { v: 5 } }, { id: 't', fields: { v: '5' } }, { id: 'x', fields: { v: number.of('5.5') } }, { id: 'm', fields: { v: typed('quantity', '5 m') } }, { id: 'k', fields: { v: typed('quantity', '5 kg') } }, { id: 'l', fields: { v: [1, 9] } }, { id: 'y', fields: { v: true } }, { id: '-', fields: { v: null } });
  assert.equal(ids(f, { field: 'v', is: 5 }), 'n'); assert.equal(ids(f, { field: 'v', from: 5 }), 'l n x'); assert.equal(ids(f, { field: 'v', from: 5, below: 9 }), 'n x', 'one value has to fit both'); assert.equal(ids(f, { field: 'v', is: '5' }), 't');
  assert.equal(ids(f, { field: 'v', is: typed('quantity', '5000 mm') }), 'm'); assert.equal(ids(f, { field: 'v', above: typed('quantity', '4999 g') }), 'k'); assert.equal(ids(f, { field: 'v', exists: false }), '-'); assert.equal(ids(f, { field: 'v', is: true }), 'y');
  assert.deepEqual(ask(f, { field: 'v', is: typed('date', '2026-01-01') }).notes, ['field "v" was asked for day, but it holds number, text, quantity (length), quantity (mass), yes-no']);
  assert.deepEqual(ask(f, { field: 'w', is: 1 }).notes, ['no item has a field "w"']);
  assert.equal(ids(finder({ id: 'a', fields: { v: 'Árvíz' } }), { and: [{ field: 'v', begins: 'arv' }, { field: 'v', contains: 'VIZ' }, { not: { field: 'v', is: 'árvíz' } }] }), 'a');
});
test('quantities: any unit of the kind, also with more digits than layer 1 calculates with, and units not known here', () => {
  const l = t => typed('quantity', t), f = finder({ id: 'a', fields: { l: l('1.234567890123456789012345678901234 [ft_i]') } }, { id: 'b', fields: { l: l('3 m') } }, { id: 'c', fields: { l: l('2 lightyears') } }, { id: 'd', fields: { l: l('7 mm') } });
  assert.equal(ids(f, { field: 'l', above: l('1 [in_i]') }, { order: [{ field: 'l', down: true }] }), 'b a'); assert.equal(ids(f, null, { order: [{ field: 'l' }] }), 'd a b c'); assert.equal(ids(f, { field: 'l', is: l('2 lightyears') }), 'c');
  const units = ['mm', 'm', 'km', '[in_i]', '[ft_i]'], pairs = [['Cel', '[degF]', 'K']].concat([units]);
  for (const list of pairs) for (const u of list) for (const v of list) for (const [x, y] of [['1', '1'], ['0', '32'], ['100', '212'], ['25.4', '1'], ['-40', '-40'], ['3', '0.5']]) assert.equal(ids(finder({ id: 'q', fields: { l: l(`${x} ${u}`) } }), { field: 'l', above: l(`${y} ${v}`) }) === 'q', unit.compare(`${x} ${u}`, `${y} ${v}`) > 0, `${x} ${u} ${y} ${v}`);
});
test('dates: an uncertain one covers days; above and below are certain, from and to may be', () => {
  const f = finder({ id: 'a', fields: { d: typed('date', '1978-06-01') } }, { id: 'b', fields: { d: typed('when', '1978') } }, { id: 'c', fields: { d: typed('when', '1979/..') } }), d = typed('date', '1978-06-01');
  assert.equal(ids(f, { field: 'd', from: d }), 'a b c'); assert.equal(ids(f, { field: 'd', above: d }), 'c'); assert.equal(ids(f, { field: 'd', to: d }), 'a b'); assert.equal(ids(f, { field: 'd', below: typed('when', '1979') }), 'a b'); assert.equal(ids(f, { field: 'd', is: d }), 'a');
  const g = finder({ id: '1', fields: { t: typed('instant', '2026-12-23T09:00:00.5Z') } }, { id: '2', fields: { t: typed('zoned', '2026-12-23T10:00:00+01:00[Europe/Budapest]') } });
  assert.equal(ids(g, null, { order: [{ field: 't' }] }), '2 1'); assert.equal(ids(g, { field: 't', is: typed('instant', '2026-12-23T09:00:00Z') }), '2');
});
test('order: named orders of layer 1, missing last both ways, ties by ID, skip and limit', () => {
  const f = finder({ id: 'a', fields: { t: 'file10', n: 1 } }, { id: 'b', fields: { t: 'file2', n: 2 } }, { id: 'c', fields: { n: 1 } }, { id: 'd', fields: { t: 'csiga', n: 3 } }, { id: 'e', fields: { t: 'cukor' } });
  assert.equal(ids(f, null, { order: [{ field: 't' }] }), 'e d a b c'); assert.equal(ids(f, null, { order: [{ field: 't', as: 'hu-windows-1' }] }), 'e d b a c'); assert.equal(ids(f, null, { order: [{ field: 't', as: 'codepoint-1' }] }), 'd e a b c');
  assert.equal(ids(f, null, { order: [{ field: 't', down: true }] }), 'b a d e c'); assert.equal(ids(f, null, { order: [{ field: 'n', down: true }, { by: 'id', down: true }] }), 'd b c a e'); assert.equal(ids(f), 'a b c d e');
  const p = ask(f, null, { skip: 1, limit: 2 }); assert.deepEqual([p.total, p.hits.map(h => h.id)], [5, ['b', 'c']]); assert.deepEqual([ask(f, null, { limit: 0 }).total, ask(f, null, { limit: 0 }).hits], [5, []]);
});
test('links: neighbours, the way, within N steps, circles, the missing', () => {
  const f = finder({ id: 'a', links: [{ to: 'b' }, { to: 'gone' }] }, { id: 'b', links: [{ to: 'c', kind: 'part-of' }] }, { id: 'c', links: [{ to: 'a' }, { to: 'c' }] }, { id: 'd', links: [{ to: 'c' }, { to: 'gone' }] }, { id: 'e' });
  assert.deepEqual(f.neighbours('a'), [{ id: 'b', kind: 'link', along: 'out' }, { id: 'gone', kind: 'link', along: 'out', missing: true }, { id: 'c', kind: 'link', along: 'in' }]);
  assert.deepEqual(f.way('a', 'd'), [{ id: 'a' }, { id: 'c', kind: 'link', along: 'in' }, { id: 'd', kind: 'link', along: 'in' }]);
  assert.deepEqual(f.way('a', 'c', { along: 'out' }).map(x => x.id), ['a', 'b', 'c']); assert.equal(f.way('a', 'd', { along: 'out' }), null); assert.equal(f.way('a', 'e'), null); assert.deepEqual(f.way('a', 'a'), [{ id: 'a' }]);
  assert.deepEqual(f.within('a', 1), [{ id: 'a', steps: 0 }, { id: 'b', steps: 1 }, { id: 'c', steps: 1 }]); assert.equal(f.within(['a', 'e'], 99).length, 5); assert.deepEqual(f.within('b', 5, { kinds: 'part-of' }).map(x => x.id), ['b', 'c']);
  assert.equal(ids(f, { near: 'a', steps: 1 }), 'a b c'); assert.deepEqual(ask(f, { near: 'gone' }).notes, ['near: no item "gone"']);
  refused('item.unknown', null, () => f.neighbours('gone')); f.put({ id: 'gone', type: 'thing' }); assert.equal(f.way('a', 'gone').length, 2); f.remove('b'); assert.equal(f.neighbours('a')[0].missing, true);
});
test('a chain of 20,000 links does not run out of stack', () => {
  const f = finder(...Array.from({ length: 20000 }, (_, i) => ({ id: String(i), links: [{ to: String((i + 1) % 20000) }] }))); assert.equal(f.way('0', '10000').length, 10001);
});
test('changes: what happened, seen from the position the caller kept', () => {
  const f = finder({ id: 'a' }, { id: 'b' }), p = f.position(), how = q => f.since(q).changes.map(c => c.id + ' ' + c.how).join(', ');
  assert.equal(f.since().whole, true); assert.equal(how(), 'a added, b added'); assert.equal(f.since(p).whole, false); assert.equal(how(p), '');
  assert.equal(f.put({ id: 'a', type: 'thing', fields: {} }).did, 'same'); assert.equal(how(p), '');
  f.put({ id: 'a', type: 'other' }); f.put({ id: 'x', type: 'thing' }); f.remove('x'); f.remove('b'); assert.equal(how(p), 'a changed, b removed'); assert.equal(how(), 'a added');
  f.put({ id: 'b', type: 'thing' }); assert.equal(how(p), 'a changed, b changed');
  assert.equal(f.since({ ...p, life: 'before the restart' }).whole, true); refused('position.ahead', null, () => f.since({ ...p, at: 99 })); refused('position.form', null, () => f.since(3));
});
test('sync touches only what differs, and does nothing at all when an item is bad', () => {
  const f = finder({ id: 'a' }, { id: 'b' }, { id: 'c' }), p = f.position();
  refused('item.shape', null, () => f.sync([{ id: 'z', type: 'thing' }, { id: '' }])); refused('item.shape', null, () => f.sync([{ id: 'z', type: 't' }, { id: 'z', type: 't' }])); assert.equal(f.size, 3); assert.deepEqual(f.since(p).changes, []);
  assert.deepEqual(f.sync([{ id: 'a', type: 'thing' }, { id: 'b', type: 'new' }, { id: 'd', type: 'thing' }]), { added: 1, changed: 1, removed: 1, same: 1, leftOut: [] });
  assert.deepEqual(f.since(p).changes, [{ id: 'c', how: 'removed' }, { id: 'b', how: 'changed' }, { id: 'd', how: 'added' }]);
});
test('a query is refused where it is wrong, and says where', () => {
  const f = finder({ id: 'a' }), bad = (code, at, where) => refused(code, at, () => ask(f, where)), top = (code, at, more) => refused(code, at, () => ask(f, null, more));
  refused('query.format', null, () => f.find({ where: { words: 'a' } })); refused('query.format', null, () => f.find({ format: 'hex-query', version: 2 })); refused('query.value', 'query', () => f.find('árvíz'));
  bad('query.unknown', 'where.and[1]', { and: [{ words: 'a' }, { wrods: 'b' }] }); bad('query.unknown', 'where', { words: 'a', fuzzy: true }); bad('query.unknown', 'where', { field: 'p', over: 3 }); top('query.unknown', 'query', { sort: [] });
  bad('query.condition', 'where', {}); bad('query.condition', 'where', { words: 'a', type: 'b' }); bad('query.condition', 'where', { field: 'p' }); bad('query.condition', 'where', { field: 'p', is: 1, oneOf: [1] });
  bad('query.words', 'where.words', { words: '--' }); bad('query.value', 'where.or', { or: [] }); bad('query.value', 'where.from', { field: 'p', from: 'M' }); bad('query.value', 'where.is', { field: 'p', is: null }); bad('query.value', 'where.near', { near: [] }); bad('query.value', 'where.steps', { near: 'a', steps: -1 }); bad('query.value', 'where.along', { near: 'a', along: 'up' }); bad('query.value', 'where.contains', { field: 'p', contains: '\u0301' });
  top('query.value', 'limit', { limit: 1.5 }); top('query.value', 'order[0].as', { order: [{ field: 't', as: 'hu-2' }] }); top('query.value', 'order[0]', { order: [{}] }); top('query.value', 'order[0].by', { order: [{ by: 'price' }] });
  let deep = { words: 'a' }; for (let i = 0; i < 70; i++) deep = { not: deep }; bad('query.depth', null, deep);
});
test('an item is refused whole, and the one before it stays', () => {
  const f = finder({ id: 'a', fields: { t: 'régi' } }), bad = (code, at, it) => refused(code, at, () => f.put({ id: 'a', type: 'thing', ...it }));
  bad('item.shape', null, { colour: 'red' }); bad('item.shape', 'type', { type: '' }); bad('item.shape', 'fields', { fields: [1] }); bad('item.shape', 'links', { links: [{ too: 'b' }] }); bad('item.shape', 'tags', { tags: [3] });
 assert.equal(ids(f, { words: 'regi' }), 'a');
  const mine = { id: 'b', type: 'thing', fields: { t: ['egy'] }, tags: ['x'] }; f.put(mine); mine.fields.t.push('ketto'); mine.tags.push('y'); assert.equal(ids(f, { words: 'ketto' }), ''); assert.equal(f.remove('b'), 'removed');
  const odd = finder({ id: '__proto__', type: 'constructor', fields: JSON.parse('{"__proto__":"szo","toString":"masik"}'), tags: ['valueOf'] }); assert.equal(ids(odd, { words: 'szo masik' }), '__proto__'); assert.equal(ids(odd, { field: 'hasOwnProperty', exists: true }), '');
});
test('a query is plain data: written as text and read back it asks the same', () => {
  const f = finder({ id: 'a', fields: { d: typed('date', '2026-12-23'), p: number.of('1.5') } });
  const q = plain.read('{"format":"hex-query","version":1,"where":{"and":[{"field":"d","from":{"$date":"2026-12-01"}},{"field":"p","below":1.6}]},"limit":5}');
  assert.equal(f.find(q).total, 1); assert.deepEqual(plain.read(plain.write(q)), q);
});
test('overview tells what there is to ask for', () => {
  const o = finder({ id: 'a', tags: ['x'], fields: { p: [1, 'drága'] } }, { id: 'b', type: 'idea', fields: { p: 2 } }).overview();
  assert.deepEqual([o.items, [...o.types], [...o.tags], [...o.fields.get('p')]], [2, [['thing', 1], ['idea', 1]], [['x', 1]], [['number', 2], ['text', 1]]]);
});

// What layer 4 hands over (itemOutline), copied by hand with made-up content: a person, the description of its type, and an item without a type.
const PERSON = 'KVGQ-ZNVW-RASB-HQYV-3J5G', PERSON_1 = 'TYPE-OF-PERSONS', TYPE_1 = 'TYPE-OF-TYPES', LOOSE = 'WITHOUT-A-TYPE';
const outlines = [
  { id: PERSON, type: PERSON_1, fields: { name: ['Kovács Anna'], born: typed('date', '1978-05-01'), employer: typed('id', PERSON) }, text: 'Kovács Anna', links: [{ kind: 'employer', to: 'FIRM', by: 'id' }, { kind: 'photo', to: 'sha-256:00', by: 'fingerprint' }], tags: [] },
  { id: PERSON_1, type: TYPE_1, fields: { name: 'person-1', title: 'name', meaning: { en: 'A human being.', hu: 'Egy ember.' }, fields: [{ key: 'name', kind: 'list', of: 'text', need: true, meaning: { en: 'the name' } }, { key: 'born', kind: 'date' }, { key: 'employer', kind: 'id', to: [typed('id', PERSON)] }] }, text: 'person-1', links: [], tags: [] },
  { id: LOOSE, type: null, fields: { name: 'loose', label: { en: 'type', hu: 'típus' } }, text: 'loose', links: [], tags: [] },
];
test('the outlines of layer 4 go in as they are: links with by, maps opened into dotted names, no type', () => {
  const f = new Finder({ life: 'test' }); for (const o of outlines) assert.deepEqual(f.put(o), { did: 'added', leftOut: [] }, o.id);
  assert.equal(ids(f, { words: 'kovacs' }), PERSON); assert.deepEqual(f.neighbours(PERSON)[0], { id: 'FIRM', kind: 'employer', along: 'out', missing: true });
  assert.equal(ids(f, { field: 'meaning.hu', contains: 'ember' }), PERSON_1); assert.equal(ids(f, { field: 'fields.key', is: 'born' }), PERSON_1); assert.equal(ids(f, { field: 'fields.meaning.en', is: 'the name' }), PERSON_1); assert.equal(ids(f, { field: 'fields.to', is: typed('id', PERSON) }), PERSON_1); assert.equal(ids(f, { field: 'label.hu', begins: 'tip' }), LOOSE);
  assert.deepEqual(f.get(PERSON_1).fields['fields.key'], ['name', 'born', 'employer']); assert.equal(f.get(PERSON_1).fields['meaning.en'], 'A human being.');
  assert.equal(ids(f, { type: null }), LOOSE); assert.equal(ids(f, { type: [null, TYPE_1] }), PERSON_1 + ' ' + LOOSE); assert.equal(ids(f, { not: { type: null } }), `${PERSON} ${PERSON_1}`); assert.equal(f.overview().types.get(null), 1);
  for (const down of [false, true]) assert.equal(ids(f, null, { order: [{ by: 'type', down }] }).split(' ').pop(), LOOSE, 'no type comes last');
  assert.equal(f.put(outlines[1]).did, 'same'); for (const o of outlines) f.remove(o.id); assert.deepEqual([f.text.words.size, f.links.into.size], [0, 0]);
});
test('a value that cannot be searched is left out and named; the rest of the item is found', () => {
  let deep = 'x'; for (let i = 0; i < 80; i++) deep = [deep];
  const bad = { id: 'a', type: 't', fields: { ok: 'jó', half: 'x\ud800', part: 0.1, m: { f: () => 1, n: 'belül' }, l: [1, 0.5, 3], deep }, text: 'y\ud800' }, f = new Finder({ life: 'test' }), r = f.put(bad);
  assert.equal(r.did, 'added'); assert.deepEqual(r.leftOut.map(x => x.at), ['fields.half', 'fields.part', 'fields.m.f', 'fields.l', 'fields.deep…', 'text']); assert.ok(r.leftOut.every(x => x.why));
  assert.equal(ids(f, { words: 'jo belul' }), 'a'); assert.equal(ids(f, { field: 'l', is: 3 }), 'a'); assert.equal(ids(f, { field: 'half', exists: true }), '');
  assert.deepEqual(f.sync([bad]).leftOut[0], { id: 'a', ...r.leftOut[0] }); assert.equal(f.sync([bad]).same, 1);
  const two = finder({ id: 'b', fields: { 'a.b': 1, a: { b: 2 }, e: [], z: { ['__proto__']: 'q' } } }); assert.deepEqual(two.get('b').fields['a.b'], [1, 2]); assert.equal(ids(two, { field: 'e', exists: false }), 'b');
});
