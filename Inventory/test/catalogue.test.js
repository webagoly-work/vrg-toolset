// Catalogue entries from a material list (data/vrg-catalogue-additions.json,
// folded in by tools/catalogue-add.js): a known product, nothing more.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

import { validateItem } from '../src/core/schema.js';

const ROOT = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));
const adds = read('vrg-catalogue-additions.json');
const doc = read('vrg-inventory.json');
const reg = read('vrg-id-registry.json');

test('the additions file says what it is', () => {
  assert.equal(adds.format, 'vrg-catalogue-additions');
  assert.equal(adds.version, 1);
  assert.ok(adds.items.length > 0);
});

test('every addition is in the catalogue under the id the registry gave it', () => {
  for (const a of adds.items) {
    const id = reg.map[a.key];
    assert.match(id || '', /^VRG-\d{4,}$/, a.key + ' has a registry id');
    const it = doc.items.find(i => i.vrg_id === id);
    assert.ok(it, a.key + ' is in vrg-inventory.json');
    assert.equal(it.legacy_id, a.key);
    assert.equal(it.marka_gyarto, a.marka_gyarto);
    assert.equal(it.gyartoi_cikkszam, a.gyartoi_cikkszam);
    assert.deepEqual(validateItem(it, 0), [], a.key + ' keeps the schema');
  }
  assert.equal(doc.items.filter(i => i.legacy_id.startsWith('CAT-')).length, adds.items.length, 'no stray entries');
});

test('a catalogue entry has no price, no vendor, no orders and nothing on hand', () => {
  for (const it of doc.items.filter(i => i.legacy_id.startsWith('CAT-'))) {
    assert.deepEqual(it.vendors, {}, it.vrg_id);
    assert.equal(it.becsult_ar.netto_huf, null, it.vrg_id);
    assert.equal(it.felhasznalas.rendelesek_szama, 0, it.vrg_id);
    assert.equal(it.felhasznalas.osszes_rendelt_mennyiseg, 0, it.vrg_id);
    assert.equal(it.kategoria.al, null, 'an official category comes from a vendor, not from a list');
  }
});

test('an unverified part number says so', () => {
  for (const a of adds.items.filter(x => x.ellenorizendo)) {
    assert.match(a.forras, /ellenőrizendő/, a.key);
  }
});

test('no addition duplicates an item that came from an order document', () => {
  const ordered = doc.items.filter(i => !i.legacy_id.startsWith('CAT-'));
  for (const a of adds.items) {
    assert.ok(!ordered.some(i => i.marka_gyarto === a.marka_gyarto && i.gyartoi_cikkszam === a.gyartoi_cikkszam), a.key);
  }
});
