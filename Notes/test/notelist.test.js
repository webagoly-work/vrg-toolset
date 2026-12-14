// VRG Jegyzetek · Listák (WP M78): the Desktop page's list rules against the shared cases (the phone's
// kit-core NoteListTest runs the same file). Run: node --test Notes/test/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const L = require('../lib/notelist.js');

const kit = L.kitFrom(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'catalog', 'listkit.json'), 'utf8')));
const cases = JSON.parse(fs.readFileSync(path.join(__dirname, 'list-cases.json'), 'utf8'));
assert.equal(cases.format, 'vrg-list-cases');

const only = i => Object.fromEntries(Object.entries({ name: i.name, qty: i.qty, unit: i.unit, price: i.price, cat: i.cat, note: i.note })
  .filter(([, v]) => v != null && v !== ''));

test('parse', () => { for (const c of cases.parse) assert.deepEqual(only(L.parse(c.in, kit)), c.out, c.in); });
test('line', () => { for (const c of cases.line) assert.equal(L.line({ done: false, qty: null, unit: null, price: null, cat: null, note: '', ...c.in }), c.out); });
test('line ⇄ parse round trip', () => {
  for (const c of cases.parse) {
    const a = L.parse(c.in, kit), b = L.parse(L.line(a).slice(6), kit);
    assert.deepEqual(only(b), only(a), c.in);
  }
});
test('categorize', () => { for (const c of cases.categorize) assert.equal(kit.categorize(c.in, c.learned), c.out, c.in); });
test('isList', () => { for (const c of cases.isList) assert.equal(L.isList(c.in), c.out, JSON.stringify(c.in)); });
test('add', () => {
  for (const c of cases.add) {
    const r = L.add(c.body, c.text, kit, c.learned);
    if (c.out === null) { assert.equal(r, null); continue; }
    assert.equal(r.body, c.out, c.text);
    assert.equal(r.merged, c.merged, c.text);
  }
});
test('step', () => { for (const c of cases.step) assert.equal(L.step(c.body, c.line, c.dir, kit), c.out, c.body); });
test('clearDone', () => { for (const c of cases.clearDone) assert.equal(L.clearDone(c.body, kit), c.out); });
test('sections', () => {
  for (const c of cases.sections) {
    const s = L.sections(L.items(c.body, kit), kit, c.sort, c.order, {}, !!c.hideDone)
      .map(x => [x.done ? 'kesz' : x.cat ? x.cat.id : ''].concat(x.items.map(i => i.name)));
    assert.deepEqual(s, c.out, c.sort);
  }
});
test('totals', () => {
  for (const c of cases.totals) {
    const t = L.totals(L.items(c.body, kit));
    for (const k of Object.keys(c.out)) assert.equal(t[k], c.out[k], k);
  }
});
test('suggest', () => {
  for (const c of cases.suggest) {
    const s = L.suggest(c.query, c.bodies, L.items(c.current, kit), kit);
    assert.deepEqual(s.map(x => x.name), c.out, c.query);
    if (c.onList) assert.deepEqual(s.map(x => x.onList), c.onList);
  }
});
test('toggle, remove, move, setAll, plain', () => {
  const b = '# Lista\n- [ ] Tej · 2 l\n- [ ] Kenyér';
  assert.equal(L.toggle(b, 1, kit), '# Lista\n- [x] Tej · 2 l\n- [ ] Kenyér');
  assert.equal(L.remove(b, 2, kit), '# Lista\n- [ ] Tej · 2 l');
  assert.equal(L.move(b, 2, 1), '# Lista\n- [ ] Kenyér\n- [ ] Tej · 2 l');
  assert.equal(L.setAll(b, true, kit), '# Lista\n- [x] Tej · 2 l\n- [x] Kenyér');
  assert.equal(L.toggle(b, 0, kit), b, 'a heading is not an item');
  assert.equal(L.plain('Bolt', L.toggle(b, 2, kit), kit), 'Bolt\n☐ Tej – 2 l');
});
test('the kit refuses an unknown format', () => {
  assert.throws(() => L.kitFrom({ format: 'x', version: 1 }));
  assert.throws(() => L.kitFrom({ format: 'vrg-listkit', version: 2 }));
});
