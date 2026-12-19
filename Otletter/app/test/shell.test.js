// node --test Otletter/app/test/
// The shell's pure parts: the registries, the offline engine, serve.js and its store API.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os');
const { loadApp } = require('../tools/load-app.js');
const { createServer } = require('../serve.js');
const O = require('../../core/otlettar-core.js');

test('registries: register checks ids and required methods; planned stubs can be replaced once', () => {
  const { App } = loadApp({ registries: [] });
  assert.throws(() => App.bodies.register('Bad Id', { draw() {} }), /bad id/);
  assert.throws(() => App.bodies.register('x', {}), /needs draw/);
  assert.throws(() => App.inputs.register('x', {}), /needs start/);
  assert.throws(() => App.sync.register('x', { load() {} }), /needs save/);
  assert.throws(() => App.providers.register('x', {}), /needs request/);
  App.engines.register('stub', { planned: true });
  App.engines.register('stub', { seeds() { return []; } });          // a feature replaces its stub
  assert.equal(App.engines.get('stub').planned, false);
  assert.throws(() => App.engines.register('stub', {}), /twice/);
  assert.match(App.newId(), /^[a-z0-9]{4,24}$/, 'ids pass the capsule rule');
});

test('the 12 prototype bodies are registered with the prototype family and a draw()', () => {
  const { App, O: Oc } = loadApp();
  const forms = Object.keys(Oc.FORMAK);
  for (const f of forms) {
    const b = App.bodies.get(f);
    assert.ok(b && !b.planned, 'body ' + f);
    assert.equal(b.family, 'prototype');
    assert.equal(b.label, Oc.FORMAK[f]);
    assert.equal(typeof b.geometry, 'function');
  }
  // geometry is deterministic for the same seeded rnd
  const T = Oc.bodyOf('egy spirálgalaxis a térben', null);
  const g1 = App.bodies.get('spiral').geometry(App.draw.rnd(42), T), g2 = App.bodies.get('spiral').geometry(App.draw.rnd(42), T);
  assert.deepEqual(JSON.parse(JSON.stringify(g1)), JSON.parse(JSON.stringify(g2)));
  // the chooser keeps the prototype's form unless a non-prototype family body is named
  assert.equal(App.bodies.chooser({ body: { form: 'lang', family: null } }, { forma: 'lang' }), 'lang');
  assert.equal(App.bodies.chooser({ body: { form: 'nincs-ilyen', family: 'living-ferro' } }, { forma: 'atom' }), 'atom');
});

test('offline engine: embody = bodyOf, three seed templates, fusion text and title; deterministic', async () => {
  const { App } = loadApp();
  const s = O.newStore();
  const a = O.addIdea(s, 'Egy kis kert a tetőn', { id: 'aaaa1', now: 1 }), b = O.addIdea(s, 'Napelem a kerítésen', { id: 'bbbb2', now: 2 });
  const plain = v => JSON.parse(JSON.stringify(v));   // the app runs in its own vm realm
  assert.deepEqual(plain(await App.engines.call('offline', 'embody', 'Egy kis kert a tetőn')), O.bodyOf('Egy kis kert a tetőn', null));
  const seeds = plain(await App.engines.call('offline', 'seeds', a, s));
  assert.deepEqual(seeds.map(x => x.title), ['Kicsiben kezdve', 'Fordított irány', 'Kinek szólna']);
  assert.ok(seeds.every(x => x.text.includes('Egy kis kert a')));
  assert.deepEqual(plain(await App.engines.call('offline', 'seeds', a, s)), seeds, 'same input, same seeds');
  const f = await App.engines.call('offline', 'fuse', a, b, s);
  assert.match(f.title, / × /);
  assert.ok(f.text.includes(a.text) && f.text.includes(b.text));
  // a planned engine falls back to offline
  assert.deepEqual(plain(await App.engines.call('generative', 'seeds', a, s)), seeds);
  assert.equal(await App.engines.call('offline', 'nincs', a), null);
});

function listen(srv) { return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port))); }
async function req(port, method, p, body) {
  const r = await fetch(`http://127.0.0.1:${port}${p}`, { method, body, redirect: 'manual' });
  return { status: r.status, text: method === 'HEAD' ? '' : await r.text(), type: r.headers.get('content-type'), location: r.headers.get('location') };
}

test('serve.js: static files from Otletter/, no way out, no store API without --store', async () => {
  const srv = createServer({}); const port = await listen(srv);
  try {
    assert.equal((await req(port, 'GET', '/')).location, '/app/');
    const page = await req(port, 'GET', '/app/');
    assert.equal(page.status, 200); assert.match(page.type, /text\/html/); assert.match(page.text, /<title>Ötlettér<\/title>/);
    assert.equal((await req(port, 'GET', '/core/otlettar-core.js')).status, 200);
    assert.match((await req(port, 'GET', '/app/fonts/Inter-Regular-latin.woff2')).type, /font\/woff2/);
    const up = await req(port, 'GET', '/app/../../README.md');   // URL normalisation: this is Otletter/README.md
    assert.equal(up.status, 200); assert.match(up.text, /^# Ötlettér/);
    assert.equal((await req(port, 'GET', '/%2e%2e/%2e%2e/CLAUDE.md')).status, 404, 'normalised to Otletter/CLAUDE.md, which does not exist');
    const raw = await new Promise(r => require('http').get({ host: '127.0.0.1', port, path: '/..%5c..%5c..%5cCLAUDE.md' }, x => { x.resume(); r(x.statusCode); }));
    assert.ok(raw === 403 || raw === 404, 'an encoded backslash cannot climb out (got ' + raw + ')');
    if (path.sep === '\\') assert.equal(raw, 403);
    assert.equal((await req(port, 'GET', '/.gitignore')).status, 403);
    assert.equal((await req(port, 'HEAD', '/app/api/store')).status, 404);
    assert.deepEqual(JSON.parse((await req(port, 'GET', '/app/api/info')).text), { format: 'otletter-serve', version: 1, store: false });
    assert.equal((await req(port, 'POST', '/app/')).status, 405);
  } finally { srv.close(); }
});

test('serve.js --store: GET 204 before the first save, PUT checks the format, GET gives it back', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'otletter-')), file = path.join(dir, 'test.store.json');
  const srv = createServer({ store: file }); const port = await listen(srv);
  try {
    assert.equal((await req(port, 'HEAD', '/app/api/store')).status, 200);
    assert.equal(JSON.parse((await req(port, 'GET', '/app/api/info')).text).store, true);
    assert.equal((await req(port, 'GET', '/app/api/store')).status, 204);
    assert.equal((await req(port, 'PUT', '/app/api/store', '{"format":"vrg-mindmap","version":1,"ideas":[],"links":[]}')).status, 400);
    assert.equal((await req(port, 'PUT', '/app/api/store', 'nem json')).status, 400);
    assert.ok(!fs.existsSync(file), 'a refused store is not written');
    const s = O.newStore(); O.addIdea(s, 'egy ötlet a fájlban', { id: 'ffff1', now: 1 });
    assert.equal((await req(port, 'PUT', '/app/api/store', O.serialize(s))).status, 204);
    const back = await req(port, 'GET', '/app/api/store');
    assert.equal(back.status, 200);
    assert.deepEqual(O.readStore(back.text).ideas.map(i => i.id), ['ffff1']);
  } finally { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
