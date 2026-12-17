// The local search page's routes, offline: same service as the MCP, fixtures behind a fake fetch.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { createWebServer, slugTitle } = require('../web');
const { setup } = require('./helpers');

function req(port, path, { method = 'GET', body, host } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, path, method,
      headers: { Host: host || `127.0.0.1:${port}`, ...(body ? { 'Content-Type': 'application/json' } : {}) } }, res => {
      let b = '';
      res.setEncoding('utf8');
      res.on('data', d => { b += d; });
      res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body: b, json: () => JSON.parse(b) }));
    });
    r.on('error', reject);
    if (body) r.write(JSON.stringify(body));
    r.end();
  });
}

async function withServer(fn) {
  const s = setup();
  const srv = createWebServer({ svc: s.svc, store: s.store });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  try { await fn(srv.address().port, s); } finally { await new Promise(r => srv.close(r)); s.cleanup(); }
}

test('listens on 127.0.0.1 and answers only a local Host', () => withServer(async (port) => {
  const bad = await req(port, '/', { host: 'evil.example' });
  assert.equal(bad.status, 421);
  const page = await req(port, '/');
  assert.equal(page.status, 200);
  assert.match(page.type, /text\/html/);
  assert.match(page.body, /VRG Alkatrész-kereső/);
  assert.match(page.body, /forrása: <b>daniella\.hu<\/b>/);
  assert.doesNotMatch(page.body, /static\.daniella\.hu|daniella-logo/i, 'no Daniella assets');
  const css = await req(port, '/fekete.css');
  assert.match(css.type, /text\/css/);
  assert.match(css.body, /--fk-bg/);
  assert.equal((await req(port, '/nope')).status, 404);
}));

test('/api/search finds the five test parts (exact code match first)', () => withServer(async (port) => {
  for (const [q, code] of [['A9L15688', 'SCHA9L15688'], ['A9Z51440', 'SCHA9Z51440'], ['SLJL-AC230-SZP', 'TRASLJLAC230SZP'], ['069715L', 'LEG069715L'], ['555259', 'LEG555259']]) {
    const r = await req(port, '/api/search?q=' + encodeURIComponent(q));
    assert.equal(r.status, 200);
    const j = r.json();
    assert.equal(j.results[0].code, code, q);
    assert.equal(j.results[0].match, 'code');
    assert.match(j.results[0].url, /^https:\/\/www\.daniella\.hu\//);
    assert.ok(j.results[0].title.length > 5);
  }
  const words = (await req(port, '/api/search?q=' + encodeURIComponent('jelzőlámpa zöld tracon'))).json();
  assert.ok(words.results.some(x => x.code === 'TRASLJLAC230Z'));
  assert.equal((await req(port, '/api/search?q=')).status, 400);
}));

test('/api/product reads stock; /api/search then shows it from the cache', () => withServer(async (port, s) => {
  const p = (await req(port, '/api/product?code=TRASLJLAC230SZP')).json();
  assert.equal(p.stock.status, 'ask_staff');
  assert.equal(p.stock.shops_total, 13);
  const n = s.calls.length;
  const r = (await req(port, '/api/search?q=SLJL-AC230-SZP')).json();
  assert.equal(r.results[0].name, p.name);
  assert.equal(r.results[0].stock.central, 0);
  assert.equal(typeof r.results[0].cached_min, 'number');
  assert.equal(s.calls.length, n, 'search never fetches');
}));

test('/api/bom runs bom_check', () => withServer(async (port) => {
  const r = await req(port, '/api/bom', { method: 'POST', body: { text: '3 - SPD - (A9L15688)\n4 - iPF 3P - (A9L15582)', alternatives: 'none' } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json().lines.map(l => l.verdict), ['ok', 'orderable']);
  assert.equal((await req(port, '/api/bom', { method: 'POST', body: { text: '' } })).status, 400);
}));

test('slugTitle', () => {
  assert.equal(slugTitle('https://www.daniella.hu/kismegszakito-1c-10a-a9f74110-schneider-keszlet-erejeig-id-scha9f74110'), 'kismegszakito 1c 10a a9f74110 schneider');
});
