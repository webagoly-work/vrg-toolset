// Layer 4 tests. Made-up items only. Storage is a Map in memory (the real store is layer 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { typed, id as ID, fingerprint, plain, value } from '../../matter/core/index.mjs';
import * as M from '../core/meaning.mjs';

const mk = name => typed('id', ID.derive('hex/meaning-test', name));
const T = n => typed('id', n);
const store = new Map(), lookup = k => store.get(k) || null;
const put = it => { store.set(it.id.text, M.itemRead(it)); return it; };
const code = fn => { try { fn(); } catch (e) { return e.code; } return null; };

const P1 = mk('person-1'), P2 = mk('person-2'), P3 = mk('person-3'), ANNA = mk('anna'), MARIA = mk('maria'), FAM = mk('family'), WORK = mk('work'), OLDFAM = mk('old-family');
put(M.itemMake({ id: P1, type: T(M.TYPE_OF_TYPES), fields: { name: 'person-1', title: 'name', fields: [
  { key: 'name', kind: 'text', need: true }, { key: 'born', kind: 'when' }, { key: 'height', kind: 'quantity', 'unit-kind': 'length' },
  { key: 'mother', kind: 'id', to: [P1] }, { key: 'phone', kind: 'text' }, { key: 'state', kind: 'text', choices: ['alive', 'dead'] }] } }));
put(M.itemMake({ id: P2, type: T(M.TYPE_OF_TYPES), fields: { name: 'person-2', title: 'full-name', fields: [{ key: 'full-name', kind: 'text', need: true }, { key: 'height', kind: 'quantity', 'unit-kind': 'length' }, { key: 'phones', kind: 'list', of: 'text' }] } }));
put(M.itemMake({ id: P3, type: T(M.TYPE_OF_TYPES), fields: { name: 'person-3', title: 'full-name', fields: [{ key: 'full-name', kind: 'text', need: true }, { key: 'alive', kind: 'yes-no' }] } }));
put(M.itemMake({ id: FAM, type: T(M.TYPE_OF_TAGS), fields: { name: 'család', also: ['family'] } }));
put(M.itemMake({ id: WORK, type: T(M.TYPE_OF_TAGS), fields: { name: 'munka' } }));
put({ ...M.itemMake({ id: OLDFAM, type: T(M.TYPE_OF_TAGS), fields: { name: 'familia' } }), now: FAM });
const maria = put(M.itemMake({ id: MARIA, type: P1, fields: { name: 'Kovácsné Szabó Mária' }, tags: [FAM] }));
const anna = put(M.itemMake({ id: ANNA, type: P1, tags: [WORK, FAM], legend: { [MARIA.text]: 'Kovácsné Szabó Mária' },
  fields: { name: 'Kovács Anna', born: typed('when', '1978-05~'), height: typed('quantity', '172 cm'), mother: MARIA, phone: '+36 1 234 5678', state: 'alive', shoe: 'unknown to the type' } }));
const conv = (name, from, to, steps) => M.itemMake({ id: mk(name), type: T(M.TYPE_OF_CONVERSIONS), fields: { name, from, to, steps } });
const c12 = conv('person 1 to 2', P1, P2, [{ do: 'rename', from: 'name', to: 'full-name' }, { do: 'unit', key: 'height', to: 'm' }, { do: 'rename', from: 'phone', to: 'phones' }, { do: 'wrap', key: 'phones' }]);
const c23 = conv('person 2 to 3', P2, P3, [{ do: 'rename', from: 'state', to: 'alive' }, { do: 'swap', key: 'alive', table: [['alive', true], ['dead', false]] }]);

test('an item is one layer 1 value: it has a fingerprint and survives the text form', () => {
  const back = plain.read(plain.write(anna));
  assert.equal(value.equal(back, anna), true);
  assert.equal(fingerprint.ofValue(back), fingerprint.ofValue(anna));
  assert.equal(M.itemTitle(anna, lookup), 'Kovács Anna');
});
test('item.read refuses only a wrong form or shape, and says where', () => {
  assert.equal(code(() => M.itemRead({ ...anna, form: 'hex/item-9' })), 'item.form');
  assert.equal(code(() => M.itemRead({ ...anna, colour: 'red' })), 'item.shape');
  assert.equal(code(() => M.itemRead({ form: M.FORM, fields: {} })), 'item.shape');
  assert.equal(code(() => M.itemRead({ ...anna, tags: ['family'] })), 'item.shape');
});
test('links have a kind (the field they stand in) and a direction; back-links are found, not stored', () => {
  assert.deepEqual(M.itemLinks(anna).map(l => l.kind + ' -> ' + l.to), [`type -> ${P1.text}`, ...[FAM.text, WORK.text].sort().map(t => `tags -> ${t}`), `mother -> ${MARIA.text}`]);
  assert.deepEqual(M.linksTo(MARIA, [...store.values()]), [{ from: ANNA.text, kind: 'mother', path: ['fields', 'mother'] }]);
  assert.equal(M.linkFollow(mk('nobody'), lookup).item, null);                       // a link to something not here is no error
});
test('tags: several on one item, overlapping, and a merged tag still finds its items', () => {
  const all = [...store.values()];
  assert.deepEqual(M.itemsWithTag(FAM, all, lookup).map(i => i.id.text).sort(), [ANNA.text, MARIA.text].sort());
  assert.deepEqual(M.itemsWithTag(WORK, all, lookup).map(i => i.id.text), [ANNA.text]);
  const old = put(M.itemMake({ id: mk('old-item'), fields: { note: 'x' }, tags: [OLDFAM] }));
  assert.equal(M.itemsWithTag(FAM, [...store.values()], lookup).includes(old), true);
  assert.equal(M.tagMatches(lookup(FAM.text), 'csala\u0301d'), true);
  assert.equal(M.tagMatches(lookup(FAM.text), 'kutya'), false);
});
test('a type is data: an item that describes fields, read with type.read', () => {
  assert.deepEqual(M.typeRead(lookup(P1.text)).fields.map(d => d.key), ['name', 'born', 'height', 'mother', 'phone', 'state']);
  assert.equal(code(() => M.typeRead(anna)), 'type.shape');
  const odd = M.itemMake({ id: mk('odd-1'), type: T(M.TYPE_OF_TYPES), fields: { name: 'odd-1', fields: [{ key: 'x', kind: 'colour' }] } });
  assert.equal(M.typeRead(odd).fields[0].kind, 'any');                               // a kind from a later version is carried, not refused
});
test('checking gives clear messages and never blocks or changes anything', () => {
  assert.deepEqual(M.itemCheck(anna, lookup).map(f => f.code + ' ' + f.path.join('/')), ['fit.undescribed fields/shoe']);
  const bad = M.itemMake({ id: mk('bad'), type: P1, fields: { born: '1978', height: typed('quantity', '60 kg'), state: 'unknown', mother: FAM } });
  const found = M.itemCheck(bad, lookup);
  assert.deepEqual(found.map(f => f.code + ' ' + f.path.join('/')), ['fit.kind fields/born', 'fit.unit fields/height', 'fit.target fields/mother', 'fit.missing fields/name', 'fit.choice fields/state']);
  assert.equal(found[0].message, '"born" should be a when and is a text');
  assert.equal(found[3].message, '"name" is needed by person-1 and is missing');
  assert.deepEqual(M.itemCheck(M.itemMake({ id: mk('lost'), type: mk('no-such-type'), fields: { a: 'b' } }), lookup).map(f => f.code), ['fit.no-type']);
  assert.deepEqual(M.itemCheck(M.itemMake({ id: mk('free'), fields: { a: 'b' } }), lookup), []);
});
test('converting step by step keeps the fields it does not know', () => {
  const out = M.convertApply(anna, [c12]);
  assert.equal(out.fields['full-name'], 'Kovács Anna');
  assert.equal(out.fields.height.text, '1.72 m');
  assert.deepEqual(out.fields.phones, ['+36 1 234 5678']);
  assert.equal(out.fields.shoe, 'unknown to the type');                              // not named by any step: carried
  assert.equal(out.fields.mother.text, MARIA.text);
  assert.equal(out.id.text, ANNA.text); assert.equal(out.type.text, P2.text); assert.deepEqual(out.tags, anna.tags);
  assert.equal(out.origin.from.text, fingerprint.ofValue(anna));
  assert.equal(fingerprint.ofValue(out), fingerprint.ofValue(M.convertApply(plain.read(plain.write(anna)), [c12])));   // the same on every device
  assert.equal(anna.fields.name, 'Kovács Anna');                                     // the original is untouched
});
test('a chain of conversions is applied whole or not at all', () => {
  const out = M.convertApply(anna, [c12, c23]);
  assert.equal(out.type.text, P3.text); assert.equal(out.fields.alive, true);
  assert.deepEqual(out.origin.by.map(x => x.text), [c12.id.text, c23.id.text]);
  assert.deepEqual(M.convertPath(P1, P3, [c23, c12]).map(c => c.id.text), [c12.id.text, c23.id.text]);
  assert.deepEqual(M.convertPath(P1, P1, [c12]), []); assert.equal(M.convertPath(P3, P1, [c12, c23]), null);
  const odd = { ...anna, fields: { ...anna.fields, state: 'missing' } };
  let err; try { M.convertApply(odd, [c12, c23]); } catch (e) { err = e; }
  assert.equal(err.code, 'convert.step'); assert.deepEqual(err.at, { conversion: 1, step: 1 }); assert.match(err.message, /no pair in the table fits/);
  assert.equal(code(() => M.convertApply(anna, [c23])), 'convert.type');
  assert.equal(code(() => M.convertApply(anna, [conv('bad', P1, P2, [{ do: 'guess' }])])), 'convert.unknown-step');
  assert.equal(code(() => M.convertApply(M.itemMake({ id: mk('kg'), type: P1, fields: { name: 'x', height: typed('quantity', '60 kg') } }), [c12])), 'convert.step');
});
test('the outline for layer 8 has id, type, fields, text, links, tags', () => {
  const o = M.itemOutline(anna);
  assert.deepEqual(Object.keys(o), ['id', 'type', 'fields', 'text', 'links', 'tags']);
  assert.deepEqual(o.links, [{ kind: 'mother', to: MARIA.text, by: 'id' }]);
  assert.match(o.text, /Kovács Anna/); assert.equal(o.tags.length, 2);
});
