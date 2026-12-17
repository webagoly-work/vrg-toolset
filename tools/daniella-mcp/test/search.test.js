// The local index: sitemap sample -> index text -> search.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { parseSitemap } = require('../lib/parse');
const S = require('../lib/search');

const entries = parseSitemap(fs.readFileSync(path.join(__dirname, 'fixtures', 'sitemap-sample.xml'), 'utf8'));
const idx = S.loadIndex(S.serializeIndex(entries, '2026-12-16T10:00:00.000Z'));

test('index round trip keeps every product once and carries format + version', () => {
  const text = S.serializeIndex(entries.concat(entries), '2026-12-16T10:00:00.000Z');
  assert.match(text, /^# vrg-daniella-index 1 2026-12-16T10:00:00.000Z \d+\n/);
  assert.equal(S.loadIndex(text).count, entries.length);
  assert.throws(() => S.loadIndex('# something-else 1\n'), /not a vrg-daniella-index/);
  assert.throws(() => S.loadIndex('# vrg-daniella-index 9 x 0\n'), /version 9/);
});

test('part numbers find their product as a code match, first', () => {
  for (const [q, code] of [['A9L15688', 'SCHA9L15688'], ['a9z51440', 'SCHA9Z51440'], ['SLJL-AC230-SZP', 'TRASLJLAC230SZP'],
    ['069715L', 'LEG069715L'], ['555259', 'LEG555259'], [' sljl ac230 szp ', 'TRASLJLAC230SZP']]) {
    const r = S.search(idx, q);
    assert.equal(r[0].code, code, q);
    assert.equal(r[0].match, 'code', q);
    assert.match(r[0].url, /^https:\/\/www\.daniella\.hu\/[a-z0-9-]+-id-[a-z0-9]+$/);
  }
});

test('the Daniella code itself works too', () => {
  assert.equal(S.search(idx, 'LEG069715L')[0].code, 'LEG069715L');
});

test('a part number without its suffix letter finds the product in the slug', () => {
  const r = S.search(idx, '069715');
  assert.equal(r[0].code, 'LEG069715L');
  assert.equal(r[0].match, 'part');
});

test('words: accents ignored, all words must be in the slug', () => {
  const r = S.search(idx, 'jelzőlámpa zöld tracon', 10);
  assert.ok(r.length >= 2);
  assert.ok(r.every(x => x.match === 'words'));
  assert.ok(r.some(x => x.code === 'TRASLJLAC230Z'));
  assert.equal(S.search(idx, 'jelzőlámpa lila').length, 0);
});

test('limit and empty query', () => {
  assert.equal(S.search(idx, 'acti9 ipf', 2).length, 2);
  assert.deepEqual(S.search(idx, '  -- '), []);
});

test('urlForCode', () => {
  assert.equal(S.urlForCode(idx, 'TRASLJLAC230P'), 'https://www.daniella.hu/sorolhato-ledes-jelzolampa-voros-tracon-sljl-ac230-p-id-trasljlac230p');
  assert.equal(S.urlForCode(idx, 'SCHA9K24440'), null);
});
