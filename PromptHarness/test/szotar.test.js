// Kokpit Szótár (PromptHarness/szotar): the dictionary's data, its mirror in SZOTAR.md, the renderer and the page served by serve.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), http = require('http');
const S = require('../szotar/szotar-lib.js');
const B = require('../szotar/build.js');

const DIR = path.join(__dirname, '..', 'szotar');
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'szotar.json'), 'utf8'));

test('szotar.json: vrg-szotar v1, valid, every Kokpit id a real switch, every family used', () => {
  assert.equal(data.format, 'vrg-szotar');
  assert.equal(data.version, 1);
  assert.deepEqual(S.validate(data, { kokpitIds: B.kokpitIds() }), []);
  assert.ok(data.entries.length >= 60, 'at least 60 entries');
  for (const lvl of ['powerword', 'strong', 'weak']) assert.ok(data.entries.some(e => e.strength === lvl), 'some ' + lvl);
});

test('validate refuses a stranger format, a dangling pair, an unknown switch, a missing field', () => {
  assert.match(S.validate({ format: 'other', version: 1 })[0], /format/);
  assert.match(S.validate({ ...data, version: 2 })[0], /version/);
  const bad = JSON.parse(JSON.stringify(data));
  bad.entries[0].pairs = ['sz.scope.nope'];
  bad.entries[1].kokpit = ['rule.nope'];
  delete bad.entries[2].when;
  const errs = S.validate(bad, { kokpitIds: B.kokpitIds() }).join('\n');
  assert.match(errs, /pairs sz\.scope\.nope not found/);
  assert.match(errs, /no Kokpit switch rule\.nope/);
  assert.match(errs, /missing when/);
});

test('SZOTAR.md mirrors szotar.json (build --check) and keeps the insight chapter and the starter guide', () => {
  const { errors, md, current } = B.build();
  assert.deepEqual(errors, []);
  assert.equal(md, current, 'SZOTAR.md is out of date: node PromptHarness/szotar/build.js');
  for (const e of data.entries) assert.ok(current.includes('#### ' + e.word.replace(/</g, '&lt;')), e.id);
  assert.match(current, /## Kezdő útmutató/);
  assert.match(current, /## Miért működnek ezek a szavak/);
});

test('search folds case and accents; the renderer escapes and filters by family', () => {
  assert.ok(S.search(data, 'ERŐFESZÍTÉS').some(e => e.id === 'sz.effort.flag'));
  assert.ok(S.search(data, 'rule.scope').some(e => e.id === 'sz.scope.only-asked'));
  const html = S.renderHtml(data, { family: 'codeword' });
  assert.match(html, /GO &lt;X&gt;/);
  assert.doesNotMatch(html, /<X>/);
  assert.doesNotMatch(html, /data-family="scope"/);
  assert.match(S.renderHtml(data, { q: 'zzzz-nincs' }), /Nincs találat/);
  const evil = JSON.parse(JSON.stringify(data)); evil.entries[0].word = '<img src=x onerror=alert(1)>';
  assert.doesNotMatch(S.renderHtml(evil, {}), /<img/);
});

test('serve.js serves the Szótár page, its data and its renderer; the Kokpit links to it', async () => {
  const { server } = require('../serve.js');
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const get = p => new Promise((res, rej) => http.get({ host: '127.0.0.1', port, path: p, headers: { host: '127.0.0.1:8816' } }, r => {
    let b = ''; r.setEncoding('utf8'); r.on('data', d => { b += d; }); r.on('end', () => res({ status: r.statusCode, body: b, type: r.headers['content-type'] }));
  }).on('error', rej));
  try {
    const page = await get('/szotar.html');
    assert.equal(page.status, 200);
    assert.match(page.body, /<script src="szotar-lib\.js"><\/script>/);
    assert.match(page.body, /fetch\('szotar\.json'/);
    const json = await get('/szotar.json');
    assert.equal(json.status, 200);
    assert.match(json.type, /application\/json/);
    assert.equal(JSON.parse(json.body).entries.length, data.entries.length);
    const lib = await get('/szotar-lib.js');
    assert.equal(lib.status, 200);
    assert.match(lib.body, /VRGSzotar/);
    assert.match((await get('/')).body, /href="szotar\.html"/);
    assert.equal((await get('/szotar/build.js')).status, 404);
  } finally { server.close(); }
});
