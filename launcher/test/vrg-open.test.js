// vrg-open.test.js - the link opener (launcher/vrg-open.js) and the Asztal's link door (Dashboard/shell/lib/opendoor.js).
// No network: the door is a real server on 127.0.0.1 in a temp folder; browsers are never started (launch is faked).
//   node --test launcher/test/vrg-open.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

const V = require('../vrg-open.js');
const D = require('../../Dashboard/shell/lib/opendoor.js');

const tmpHome = () => fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-open-'));
const doorFile = home => { const d = path.join(home, 'founder'); fs.mkdirSync(d, { recursive: true }); return path.join(d, D.DOOR_FILE); };

async function withDoor(onOpen, fn) {
  const home = tmpHome();
  const opened = [];
  const door = D.createOpenDoor({ http, fs, crypto, file: doorFile(home), onOpen: async p => { opened.push(p); return onOpen(p); } });
  await door.start();
  try { await fn({ home, door, opened, env: { VRG_DESK_HOME: home } }); } finally { door.stop(); fs.rmSync(home, { recursive: true, force: true }); }
}
function raw(port, { method = 'POST', path: p = '/open', headers = {}, body = '' } = {}) {
  return new Promise((res, rej) => {
    const rq = http.request({ host: '127.0.0.1', port, path: p, method, headers: Object.assign({ 'content-length': Buffer.byteLength(body) }, headers) }, r => {
      let b = ''; r.setEncoding('utf8'); r.on('data', d => { b += d; }); r.on('end', () => res({ status: r.statusCode, json: JSON.parse(b || 'null') }));
    });
    rq.on('error', rej); rq.end(body);
  });
}

test('classify: http(s) urls, files, refusals', () => {
  assert.deepEqual(V.classify('https://index.hu/'), { kind: 'url', value: 'https://index.hu/' });
  assert.equal(V.classify('https://a:b@x.hu/').err, 'credentials');
  assert.equal(V.classify('https://user@x.hu/').err, 'credentials');
  assert.equal(V.classify('javascript:alert(1)').err, 'scheme');
  assert.equal(V.classify('file:///C:/x.html').err, 'scheme');
  assert.equal(V.classify('ftp://x.hu/').err, 'scheme');
  assert.equal(V.classify('').err, 'empty');
  assert.equal(V.classify('C:\\nope\\x.html', { exists: () => false }).err, 'missing');
  assert.deepEqual(V.classify('C:\\a\\b.html', { exists: () => true }), { kind: 'file', value: path.resolve('C:\\a\\b.html') });
});

test('plan: Opera GX, then Zen, then the system default; only existing exes; one Opera', () => {
  const env = { VRG_FULL: 'X:\\Full', LOCALAPPDATA: 'X:\\L' };
  const all = V.plan('https://a.hu/', { env, exists: () => true }).map(s => s.id);
  assert.deepEqual(all, process.platform === 'win32' ? ['opera', 'zen', 'default'] : ['opera', 'zen']);
  const noFull = V.plan('https://a.hu/', { env, exists: p => p.startsWith('X:\\L') });
  assert.equal(noFull[0].exe, path.join('X:\\L', 'Programs', 'Opera GX', 'opera.exe'));
  assert.deepEqual(V.plan('https://a.hu/', { env, exists: () => true, only: 'zen' }).map(s => s.id), ['zen']);
  assert.ok(V.plan('https://a.hu/', { env, exists: () => true }).every(s => s.args[s.args.length - 1] === 'https://a.hu/'));
});

test('door: check() refuses wrong path, method, host, any Origin, a bad token, non-JSON', () => {
  const token = 'a'.repeat(64), port = 5000;
  const ok = { host: '127.0.0.1:5000', 'x-vrg-token': token, 'content-type': 'application/json' };
  assert.equal(D.check({ method: 'POST', path: '/open', headers: ok, port, token }).ok, true);
  assert.equal(D.check({ method: 'POST', path: '/x', headers: ok, port, token }).err, 'not-found');
  assert.equal(D.check({ method: 'GET', path: '/open', headers: ok, port, token }).err, 'method');
  assert.equal(D.check({ method: 'POST', path: '/open', headers: { ...ok, host: 'evil.hu:5000' }, port, token }).err, 'host');
  assert.equal(D.check({ method: 'POST', path: '/open', headers: { ...ok, origin: 'https://evil.hu' }, port, token }).err, 'origin');
  assert.equal(D.check({ method: 'POST', path: '/open', headers: { ...ok, origin: 'null' }, port, token }).err, 'origin');
  assert.equal(D.check({ method: 'POST', path: '/open', headers: { ...ok, 'x-vrg-token': 'b'.repeat(64) }, port, token }).err, 'token');
  assert.equal(D.check({ method: 'POST', path: '/open', headers: { ...ok, 'content-type': 'text/plain' }, port, token }).err, 'type');
});

test('door: parseBody', () => {
  assert.deepEqual(D.parseBody('{"url":"https://x.hu/a"}'), { kind: 'url', value: 'https://x.hu/a' });
  assert.equal(D.parseBody('{"url":"https://a:b@x.hu/"}').err, 'credentials');
  assert.equal(D.parseBody('{"url":"javascript:1"}').err, 'url');
  assert.equal(D.parseBody('{"file":"C:\\\\a\\\\b.html"}').kind, 'file');
  assert.equal(D.parseBody('{"file":"..\\\\b.html"}').err, 'file');
  assert.equal(D.parseBody('{"file":"C:\\\\a\\\\b.exe"}').err, 'file');
  assert.deepEqual(D.parseBody('{"group":"devnight"}'), { kind: 'group', value: 'devnight' });
  assert.equal(D.parseBody('nope').err, 'json');
});

test('door file: written with format + version, read back, removed on stop; unknown format refused', async () => {
  await withDoor(async () => ({}), async ({ home, door }) => {
    const f = doorFile(home);
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    assert.equal(j.format, 'vrg.open-door'); assert.equal(j.version, 1); assert.equal(j.port, door.port());
    assert.deepEqual(D.readDoor(fs.readFileSync(f, 'utf8')), { port: j.port, token: j.token, pid: process.pid });
    assert.equal(D.readDoor(JSON.stringify({ ...j, format: 'other' })), null);
    assert.equal(D.readDoor(JSON.stringify({ ...j, version: 2 })), null);
    door.stop();
    assert.equal(fs.existsSync(f), false);
  });
});

test('door over http: no token / an Origin is refused, the right knock opens', async () => {
  await withDoor(async p => ({ opened: 'pane', url: p.value }), async ({ door, opened, home }) => {
    const port = door.port();
    const tok = JSON.parse(fs.readFileSync(doorFile(home), 'utf8')).token;
    const h = { host: '127.0.0.1:' + port, 'content-type': 'application/json' };
    assert.equal((await raw(port, { headers: h, body: '{"url":"https://x.hu/"}' })).status, 403);
    assert.equal((await raw(port, { headers: { ...h, 'x-vrg-token': tok, origin: 'https://evil.hu' }, body: '{"url":"https://x.hu/"}' })).status, 403);
    assert.equal(opened.length, 0);
    const r = await raw(port, { headers: { ...h, 'x-vrg-token': tok }, body: '{"url":"https://x.hu/"}' });
    assert.equal(r.status, 200); assert.equal(r.json.ok, true);
    assert.deepEqual(opened, [{ kind: 'url', value: 'https://x.hu/' }]);
    assert.equal((await raw(port, { headers: { ...h, 'x-vrg-token': tok }, body: 'x'.repeat(9000) })).status, 413);
  });
});

test('vrg-open: a running Asztal takes the link, no browser starts', async () => {
  await withDoor(async p => ({ opened: 'pane', url: p.value }), async ({ env, opened }) => {
    const launched = [];
    const r = await V.open('https://index.hu/', { env, launchFn: async s => { launched.push(s); return true; } });
    assert.equal(r.ok, true); assert.equal(r.via, 'asztal');
    assert.deepEqual(opened, [{ kind: 'url', value: 'https://index.hu/' }]);
    assert.equal(launched.length, 0);
    const g = await V.open('', { env, group: 'devnight', launchFn: async () => true });
    assert.equal(g.via, 'asztal'); assert.deepEqual(opened[1], { kind: 'group', value: 'devnight' });
  });
});

test('vrg-open: web.inner off -> falls back to the first outside browser', async () => {
  await withDoor(async () => ({ ok: false, err: 'inner-off', hu: 'ki' }), async ({ env }) => {
    const launched = [];
    const r = await V.open('https://index.hu/', { env: { ...env, VRG_FULL: 'X:\\F', LOCALAPPDATA: 'X:\\L' }, exists: p => /zen\.exe$/.test(p), launchFn: async s => { launched.push(s.id); return true; } });
    assert.equal(r.via, 'zen'); assert.deepEqual(launched, ['zen']);
    assert.deepEqual(r.tried.map(t => t.via), ['asztal', 'zen']);
  });
});

test('vrg-open: no Asztal, no browser -> the URL is given back with code 3; a failed launch tries the next', async () => {
  const env = { VRG_DESK_HOME: path.join(os.tmpdir(), 'vrg-open-none-' + process.pid), VRG_FULL: 'X:\\F', LOCALAPPDATA: 'X:\\L' };
  const r = await V.open('https://index.hu/', { env, exists: () => false, launchFn: async () => false });
  assert.equal(r.ok, false); assert.equal(r.code, 3); assert.equal(r.target, 'https://index.hu/');
  assert.equal(r.tried[0].err, 'no-door');
  const seq = [];
  const r2 = await V.open('https://index.hu/', { env, exists: () => true, launchFn: async s => { seq.push(s.id); return s.id === 'zen'; } });
  assert.equal(r2.via, 'zen'); assert.deepEqual(seq, ['opera', 'zen']);
});

test('vrg-open: a credentials link is refused before anything is asked (code 2)', async () => {
  let knocked = false;
  const r = await V.open('https://a:b@x.hu/', { knockFn: async () => { knocked = true; return { ok: true }; }, launchFn: async () => true });
  assert.equal(r.ok, false); assert.equal(r.code, 2); assert.equal(knocked, false);
});

test('vrg-open: a stale door file (nothing listening) falls back', async () => {
  const home = tmpHome();
  try {
    const f = doorFile(home);
    const srv = http.createServer(); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port; await new Promise(r => srv.close(r));
    fs.writeFileSync(f, JSON.stringify({ format: 'vrg.open-door', version: 1, port, token: 'c'.repeat(64), pid: 1 }));
    const r = await V.knock({ kind: 'url', value: 'https://x.hu/' }, { env: { VRG_DESK_HOME: home } });
    assert.equal(r.ok, false); assert.equal(r.fallback, true); assert.equal(r.err, 'no-answer');
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test('tab groups: devnight = Munkavaszon, then the chronicle when registered, else the living console', () => {
  const G = require('../../Dashboard/shell/lib/tabgroups.js');
  assert.ok(G.list().some(g => g.id === 'devnight'));
  const menu = require('../vrg-menu.json');
  const has = id => menu.servers.some(s => s.id === id);
  assert.deepEqual(G.resolve('devnight', has), ['munkavaszon', 'elo']);
  assert.deepEqual(G.resolve('devnight', id => ['munkavaszon', 'kronika', 'elo'].includes(id)), ['munkavaszon', 'kronika']);
  assert.deepEqual(G.resolve('devnight', id => id === 'elo'), ['elo']);
  assert.deepEqual(G.resolve('nincsilyen', has), []);
  assert.deepEqual(G.resolve('toString', () => true), []);
  const ports = Object.fromEntries(menu.servers.map(s => [s.id, s.port]));
  assert.equal(ports.munkavaszon, 8810);
});
