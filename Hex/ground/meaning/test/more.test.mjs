// Layer 4 through the store interface: built-in types, the legend, growth of types, wider tags. Made-up items only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { typed, id as ID, fingerprint } from '../../matter/core/index.mjs';
import * as M from '../core/index.mjs';
import { memoryStore } from './memory-store.mjs';

const mk = name => typed('id', ID.derive('hex/meaning-test', name));
const T = n => typed('id', n);
const store = memoryStore(M.builtinItems()), lookup = M.needs.lookupOf(store);
const BOOK = mk('book-1'), AUTHOR = mk('author-1'), ECO = mk('eco'), ROSE = mk('rose'), NOVEL = mk('novel'), FICTION = mk('fiction'), BOOKS = mk('books');
store.put(M.itemMake({ id: AUTHOR, type: T(M.TYPE_OF_TYPES), fields: { name: 'author-1', title: 'name', fields: [{ key: 'name', kind: 'text', need: true }] } }));
store.put(M.itemMake({ id: BOOK, type: T(M.TYPE_OF_TYPES), fields: { name: 'book-1', title: 'title', fields: [{ key: 'title', kind: 'text', need: true }, { key: 'by', kind: 'id', to: [AUTHOR] }, { key: 'state', kind: 'text', choices: ['read', 'unread'] }] } }));
store.put(M.itemMake({ id: BOOKS, type: T(M.TYPE_OF_TAGS), fields: { name: 'könyvek' } }));
store.put(M.itemMake({ id: FICTION, type: T(M.TYPE_OF_TAGS), fields: { name: 'szépirodalom', wider: [BOOKS] } }));
store.put(M.itemMake({ id: NOVEL, type: T(M.TYPE_OF_TAGS), fields: { name: 'regény', wider: [FICTION] } }));
store.put(M.itemMake({ id: ECO, type: AUTHOR, fields: { name: 'Umberto Eco' } }));
const rose = store.put(M.itemMake({ id: ROSE, type: BOOK, tags: [NOVEL], fields: { title: 'A rózsa neve', by: ECO, state: 'read' } }));

test('the built-in types are ordinary items that fit their own description', () => {
  for (const b of M.builtinItems()) { M.typeRead(b); assert.deepEqual(M.itemCheck(b, lookup), [], b.fields.name); }
  assert.equal(M.builtinItems()[0].id.text, M.TYPE_OF_TYPES);
  for (const it of M.needs.itemsOf(store)) assert.deepEqual(M.itemCheck(it, lookup), [], it.id.text);
});
test('the legend remembers names, and keeps them when the target is gone', () => {
  const legend = M.itemLegend(rose, lookup);
  assert.equal(legend[ECO.text], 'Umberto Eco'); assert.equal(legend[BOOK.text], 'book-1'); assert.equal(legend[NOVEL.text], 'regény');
  const saved = { ...rose, legend };
  const without = k => (k === ECO.text ? null : lookup(k));
  assert.equal(M.itemLegend(saved, without)[ECO.text], 'Umberto Eco');
  assert.deepEqual(M.itemNeeds(rose)[0], BOOK.text); assert.equal(M.itemNeeds(rose).length, 3);
});
test('a type may only grow, and the reasons are said in words', () => {
  const old = lookup(BOOK.text).fields, grow = fn => { const t = { ...old, fields: old.fields.map(d => ({ ...d, ...(d.choices ? { choices: [...d.choices] } : {}) })) }; fn(t); return M.typeGrows(old, t); };
  assert.equal(grow(t => t.fields.push({ key: 'pages', kind: 'text' })).grows, true);
  assert.equal(grow(t => t.fields[2].choices.push('lent')).grows, true);
  assert.deepEqual(grow(t => t.fields.pop()).why, ['the field "state" was removed']);
  assert.deepEqual(grow(t => { t.fields[1].kind = 'text'; }).why, ['"by" changed its kind from id to text']);
  assert.deepEqual(grow(t => t.fields.push({ key: 'isbn', kind: 'text', need: true })).why, ['the new field "isbn" is needed']);
});
test('wider tags are followed, and a loop is noticed', () => {
  assert.deepEqual(M.tagWider(lookup(NOVEL.text), lookup), { wider: [BOOKS.text, FICTION.text].sort(), loop: false });
  const a = mk('loop-a'), b = mk('loop-b');
  const s2 = memoryStore([M.itemMake({ id: a, type: T(M.TYPE_OF_TAGS), fields: { name: 'a', wider: [b] } }), M.itemMake({ id: b, type: T(M.TYPE_OF_TAGS), fields: { name: 'b', wider: [a] } })]);
  assert.equal(M.tagWider(s2.get(a.text), M.needs.lookupOf(s2)).loop, true);
});
test('a converted item saved to the store leaves the earlier version there; an edit drops the conversion mark', () => {
  const BOOK2 = mk('book-2');
  store.put(M.itemMake({ id: BOOK2, type: T(M.TYPE_OF_TYPES), fields: { name: 'book-2', title: 'title', after: BOOK, fields: [{ key: 'title', kind: 'text', need: true }, { key: 'by', kind: 'list', of: 'id' }, { key: 'read', kind: 'yes-no' }] } }));
  const c = M.itemMake({ id: mk('book 1 to 2'), type: T(M.TYPE_OF_CONVERSIONS), fields: { name: 'book 1 to 2', from: BOOK, to: BOOK2, steps: [{ do: 'wrap', key: 'by' }, { do: 'rename', from: 'state', to: 'read' }, { do: 'swap', key: 'read', table: [['read', true], ['unread', false]] }] } });
  const out = store.put(M.convertApply(rose, [c]));
  assert.deepEqual(M.itemCheck(out, lookup).map(f => f.code), []);
  assert.equal(store.versions(ROSE.text).length, 2);
  assert.equal(fingerprint.ofValue(store.versions(ROSE.text)[0]), out.origin.from.text);         // the result names the version it was made from
  const edited = M.editFields(out, { ...out.fields, read: false });
  assert.equal('origin' in edited, false);
});
