// node --test Vezerlomezo/test — the server in fixtures mode on a free port, packs in a throwaway folder.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { createServer } = require('../serve.js');

let srv, port, packsDir;
test.before(async () => {
  packsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-packs-'));
  for (const n of fs.readdirSync(path.join(__dirname, '..', '..', 'control', 'launch'))) if (n.endsWith('.json')) fs.copyFileSync(path.join(__dirname, '..', '..', 'control', 'launch', n), path.join(packsDir, n));
  const s = createServer({ fixtures: true, packsDir, port: 1 });
  srv = s.server;
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  port = srv.address().port;
  srv.setPort(port);
});
test.after(() => new Promise(r => srv.close(r)));

function req(method, p, { body, host, type } = {}) {
  return new Promise((resolve, reject) => {
    const data = body == null ? null : typeof body === 'string' ? body : JSON.stringify(body);
    const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: Object.assign({ host: host || 'localhost:' + port }, data ? { 'content-type': type || 'application/json', 'content-length': Buffer.byteLength(data) } : {}) }, res => {
      let s = ''; res.setEncoding('utf8'); res.on('data', c => { s += c; });
      res.on('end', () => { let json = null; try { json = JSON.parse(s); } catch (e) { /* text */ } resolve({ code: res.statusCode, type: res.headers['content-type'], text: s, json }); });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

test('a foreign Host header is refused (DNS rebinding)', async () => {
  assert.equal((await req('GET', '/api/config', { host: 'evil.example:' + port })).code, 403);
});

test('the page and its whitelisted files are served; anything else is 404', async () => {
  const page = await req('GET', '/');
  assert.equal(page.code, 200);
  assert.match(page.type, /text\/html/);
  assert.match(page.text, /Vezérlőmező/);
  for (const p of ['/mezo.js', '/mezo.css', '/model.js', '/cockpit.js', '/engine.js', '/path.js', '/fui/fui.js', '/fui/iso.js', '/fui/tokens.css']) assert.equal((await req('GET', p)).code, 200, p);
  assert.equal((await req('GET', '/serve.js')).code, 404);
  assert.equal((await req('GET', '/../CLAUDE.md')).code, 404);
  assert.equal((await req('GET', '/api/nincs')).code, 404);
});

test('fixtures: situation, worklines, sessions, night; config says fixtures', async () => {
  assert.equal((await req('GET', '/api/config')).json.fixtures, true);
  assert.equal((await req('GET', '/api/situation')).json.host, 'VRG-PC');
  assert.ok((await req('GET', '/api/worklines')).json.worklines.some(w => w.kind === 'free'));
  assert.ok((await req('GET', '/api/sessions')).json.cards.some(c => c.perm));
  assert.equal((await req('GET', '/api/night')).json.available, true);
});

test('live readers answer without throwing: mods, signals, env, lists', async () => {
  const mods = (await req('GET', '/api/mods')).json.mods;
  assert.ok(mods.some(m => m.name === 'vrg-guard'));
  assert.ok(mods.some(m => m.name === 'vrg-link'));
  const profiles = (await req('GET', '/api/mods')).json.profiles;
  assert.deepEqual(profiles.map(p => p.id), ['founder-local', 'guard-only', 'night']);
  assert.equal(profiles.find(p => p.id === 'night').load, 'plugin-dir');
  assert.equal((await req('GET', '/api/signals')).code, 200);
  assert.equal((await req('GET', '/api/env?account=B')).code, 200);
  assert.equal((await req('GET', '/api/lists')).code, 200);
});

test('POST needs a JSON body type; the gate answers the Vezérlő shape', async () => {
  assert.equal((await req('POST', '/api/gate', { body: 'request=x', type: 'application/x-www-form-urlencoded' })).code, 415);
  const g = (await req('POST', '/api/gate', { body: { request: 'GO MOBILE folytasd az M16-ot', text: 'GO MOBILE folytasd az M16-ot', mode: 'auto' } })).json;
  assert.equal(g.ok, true);
  assert.ok(['context', 'independent', 'unsure'].includes(g.verdict));
  assert.ok(['free', 'repo'].includes(g.cwd));
  assert.equal(typeof g.prompt, 'string');
  assert.equal((await req('POST', '/api/gate', { body: { request: '' } })).json.ok, false);
});

test('packs: list, save a new one, refuse a stranger', async () => {
  const l = (await req('GET', '/api/packs')).json;
  assert.ok(l.packs.some(p => p.id === 'go-mobile'));
  const ok = await req('POST', '/api/packs', { body: { pack: { format: 'vrg-launch', version: 1, id: 'proba', title: 'Próba' } } });
  assert.equal(ok.code, 200);
  assert.ok(fs.existsSync(path.join(packsDir, 'proba.json')));
  assert.equal((await req('POST', '/api/packs', { body: { pack: { format: 'idegen', version: 1 } } })).code, 400);
});

test('other methods are 405', async () => {
  assert.equal((await req('DELETE', '/api/packs')).code, 405);
});
