// node --test Vezerlomezo/test — P3 E6: flight rules (lib/rules.js), fired from lib/link.js, saved through POST /api/rules.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const R = require('../lib/rules.js');
const { createLink } = require('../lib/link.js');
const { createServer } = require('../serve.js');

test('read: refuses a foreign format or version, drops bad rules, clamps triage', () => {
  assert.equal(R.read({ format: 'x', version: 1 }).ok, false);
  assert.equal(R.read({ format: 'vrg-flight-rules', version: 2 }).ok, false);
  const r = R.read({ format: 'vrg-flight-rules', version: 1, triage: { stallMin: -5, contextPct: 90 }, rules: [
    { id: 'jo', metric: 'turnTools', op: '>=', value: 5, action: 'stop' },
    { id: 'jo', metric: 'turnTools', op: '>=', value: 6, action: 'stop' },            // duplicate id
    { id: 'rossz-metrika', metric: 'rm -rf', op: '>=', value: 1, action: 'stop' },
    { id: 'rossz-akcio', metric: 'turns', op: '>=', value: 1, action: 'delete' },
    { id: '../x', metric: 'turns', op: '>=', value: 1, action: 'warn' },
  ] });
  assert.ok(r.ok);
  assert.deepEqual(r.rules.map(x => x.id), ['jo']);
  assert.equal(r.triage.stallMin, R.TRIAGE.stallMin);
  assert.equal(r.triage.contextPct, 90);
  assert.ok(R.read(R.DEFAULTS).rules.length >= 4);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'control', 'flight-rules.json'), 'utf8')).rules.map(x => x.id), R.DEFAULTS.rules.map(x => x.id));
});

test('link: a stop rule fires once per turn through the andon answer; a warn rule only sends its note; a new turn re-arms', () => {
  let t = 0;
  const rules = [
    { id: 'tiltas-2', on: true, metric: 'turnRefusals', op: '>=', value: 2, action: 'stop', note: 'Állj, kérdezz.' },
    { id: 'csend-1', on: true, metric: 'idleMin', op: '>=', value: 1, action: 'warn', note: 'Csend.' },
    { id: 'ki', on: false, metric: 'turns', op: '>=', value: 0, action: 'stop', note: 'kikapcsolva' },
  ];
  const K = createLink({ now: () => t, rules: () => rules });
  K.event({ session: 'flight01', kind: 'turn-start', turn: 'a' });
  K.event({ session: 'flight01', kind: 'tool', tool: 'Bash', denied: true });
  const a = K.event({ session: 'flight01', kind: 'tool', tool: 'Bash', denied: true });
  assert.deepEqual([a.stop, a.note], [true, 'Állj, kérdezz.']);
  assert.equal(K.event({ session: 'flight01', kind: 'tool', tool: 'Bash', denied: true }).stop, false);   // once per turn
  t += 61000;
  const w = K.event({ session: 'flight01', kind: 'ping' });
  assert.deepEqual([w.stop, w.note], [false, 'Csend.']);
  assert.deepEqual(K.list()[0].fired.map(f => f.id), ['tiltas-2', 'csend-1']);
  K.event({ session: 'flight01', kind: 'turn-end', reason: 'aborted' });
  K.event({ session: 'flight01', kind: 'turn-start', turn: 'b' });
  assert.equal(K.list()[0].turnRefusals, 0);
  K.event({ session: 'flight01', kind: 'tool', tool: 'Bash', denied: true });
  assert.equal(K.event({ session: 'flight01', kind: 'tool', tool: 'Bash', denied: true }).stop, true);
  assert.equal(K.event({ session: 'idle0001', kind: 'ping' }).note, null);   // not working: no rule fires
});

// ---- the endpoint
let srv, port, rulesFile;
test.before(async () => {
  rulesFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-rules-')), 'flight-rules.json');
  const s = createServer({ fixtures: true, packsDir: path.join(__dirname, '..', '..', 'control', 'launch'), ticketsDir: fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-t-')), rulesFile });
  srv = s.server;
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  port = srv.address().port; srv.setPort(port);
});
test.after(() => new Promise(r => srv.close(r)));
const call = (method, p, body) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: Object.assign({ host: 'localhost:' + port }, data ? { 'content-type': 'application/json' } : {}) }, res => {
    let s = ''; res.on('data', c => { s += c; }); res.on('end', () => resolve({ code: res.statusCode, json: JSON.parse(s) }));
  });
  r.on('error', reject); if (data) r.write(data); r.end();
});

test('GET/POST /api/rules: defaults when the file is missing, the token, a refused format, then the board obeys the saved rules', async () => {
  const g = (await call('GET', '/api/rules')).json;
  assert.ok(g.ok && g.rules.length >= 4 && g.metrics.turnTools);
  const { token } = (await call('GET', '/api/config')).json;
  const mine = { format: 'vrg-flight-rules', version: 1, triage: g.triage, rules: [{ id: 'egy-eszkoz', on: true, metric: 'turnTools', op: '>=', value: 1, action: 'stop', note: 'Egy is sok.' }] };
  assert.equal((await call('POST', '/api/rules', { rules: mine, token: 'x' })).code, 400);
  assert.equal((await call('POST', '/api/rules', { rules: { format: 'other' }, token })).code, 400);
  const ok = await call('POST', '/api/rules', { rules: mine, token });
  assert.equal(ok.code, 200);
  assert.equal(JSON.parse(fs.readFileSync(rulesFile, 'utf8')).rules[0].id, 'egy-eszkoz');
  await call('POST', '/api/link', { session: 'rulecafe', kind: 'turn-start', turn: 'z' });
  const a = (await call('POST', '/api/link', { session: 'rulecafe', kind: 'tool', tool: 'Read' })).json;
  assert.deepEqual([a.stop, a.note], [true, 'Egy is sok.']);
});
