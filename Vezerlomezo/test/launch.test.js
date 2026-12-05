// node --test Vezerlomezo/test — P2 (VM-07): tickets, the one-shot prompt claim, POST /api/launch with an injected spawn.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const L = require('../lib/launch.js');
const M = require('../model.js');
const WL = require('../fixtures/worklines.json');
const { createServer } = require('../serve.js');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-ticket-'));
const pack = over => M.readPack(Object.assign({ format: 'vrg-launch', version: 1, id: 'proba', title: 'Próba' }, over));
const base = { worklines: WL, accountsDir: { A: 'C:\\a', B: 'H:\\VRG\\Full\\home\\claude-account-b' }, repo: 'H:\\VRG\\Full\\Planner_VRG_U100',
  mods: [{ name: 'vrg-guard', dir: 'H:\\VRG\\Full\\Planner_VRG_U100\\ModKit\\vrg-guard' }], promptText: 'Szia "világ" & | <x>',
  now: () => new Date(2026, 11, 3, 21, 40, 5), rand: () => 0.5 };

test('makeTicket: paths come from the work line and ModKit, never from the pack', () => {
  const r = L.makeTicket(Object.assign({ pack: pack({ workpoint: { worktree: 'm65-round2', cwd: 'Mobile' }, mods: { use: ['vrg-guard'], load: 'plugin-dir' }, session: { account: 'B' } }) }, base));
  assert.ok(r.ok, r.hu);
  assert.match(r.ticket.id, /^20261203-214005-[a-z0-9]{4}$/);
  assert.equal(r.ticket.dir, WL.find(w => w.id === 'wt:m65-round2').path + '\\Mobile');
  assert.deepEqual(r.ticket.plugins, ['H:\\VRG\\Full\\Planner_VRG_U100\\ModKit\\vrg-guard']);
  assert.equal(r.ticket.configDir, 'H:\\VRG\\Full\\home\\claude-account-b');
  assert.deepEqual(r.settings, { effortLevel: 'high', permissions: { deny: ['Bash(git push --force*)', 'Bash(git reset --hard*)', 'PowerShell(git push --force*)', 'PowerShell(git reset --hard*)'] } });   // P8: the default fence's commands
  assert.equal(r.prompt, base.promptText);
  assert.ok(!JSON.stringify(r.ticket).includes('világ'), 'the prompt is not in the ticket');
});

test('makeTicket refuses: other targets, missing / backup / cloud / pruned work points, unknown mods, empty or huge prompts', () => {
  const no = (over, extra) => { const r = L.makeTicket(Object.assign({}, base, { pack: pack(over) }, extra)); assert.equal(r.ok, false); return r.hu; };
  no({ session: { target: 'felho' } });
  no({ workpoint: { worktree: 'nincs' } });
  no({ workpoint: { worktree: 'cloudflare-ecosystem' } });
  no({}, { worklines: [{ id: 'main', kind: 'local', isMain: true, name: 'x', path: 'H:\\VRG\\Backup\\code\\x', alarm: 'backup' }] });
  no({ mods: { use: ['idegen'], load: 'plugin-dir' } });
  no({}, { promptText: '   ' });
  no({}, { promptText: 'x'.repeat(L.MAX_PROMPT + 1) });
  no({ session: { account: 'B' } }, { accountsDir: { A: 'x' } });
  assert.equal(L.makeTicket(Object.assign({}, base, { pack: { format: 'vrg-launch', version: 1, session: { permissionMode: 'bypassPermissions' } } })).ticket.permissionMode, 'default');
});

test('write, recent and claim: the prompt is handed over once, not after it expired', () => {
  const dir = tmp();
  const made = L.makeTicket(Object.assign({ pack: pack({}) }, base, { now: () => new Date() }));
  const files = L.write(dir, made);
  assert.ok(fs.existsSync(files.ticketPath) && fs.existsSync(files.promptPath) && fs.existsSync(files.settingsPath));
  assert.equal(L.recent(dir)[0].id, made.ticket.id);
  assert.equal(L.recent(dir)[0].claimed, false);
  const c = L.claim(dir, made.ticket.id);
  assert.ok(c.ok);
  assert.equal(c.text, base.promptText);
  assert.equal(L.claim(dir, made.ticket.id).ok, false);
  assert.equal(L.recent(dir)[0].claimed, true);
  assert.equal(L.claim(dir, '../../etc/passwd').ok, false);
  const old = L.makeTicket(Object.assign({ pack: pack({}) }, base, { now: () => new Date(Date.now() - 3600e3), rand: () => 0.1 }));
  L.write(dir, old);
  assert.equal(L.claim(dir, old.ticket.id).ok, false);
});

test('spawnArgs runs the ticket script with the ticket path', () => {
  const [exe, args] = L.spawnArgs('/r', '/t/x.json');
  assert.equal(exe, 'powershell.exe');
  assert.deepEqual(args.slice(-3), [path.join('/r', 'launcher', 'vrg-ticket.ps1'), '-Ticket', '/t/x.json']);
});

// ---- the endpoint
let srv, port, spawned = [], ticketsDir;
test.before(async () => {
  ticketsDir = tmp();
  const s = createServer({ fixtures: true, packsDir: path.join(__dirname, '..', '..', 'control', 'launch'), ticketsDir, spawn: (exe, args) => { spawned.push([exe, args]); return true; } });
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

test('POST /api/launch: token, server-side preflight, then a ticket and one spawn', async () => {
  const { token } = (await call('GET', '/api/config')).json;
  const gm = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'control', 'launch', 'go-mobile.json'), 'utf8'));
  gm.prompt.workspace.prompts[0].text = 'GO MOBILE: folytasd az M16-ot, futtasd a teszteket.';
  assert.equal((await call('POST', '/api/launch', { pack: gm, acks: ['dirty'], token: 'x'.repeat(32) })).code, 400);
  const held = await call('POST', '/api/launch', { pack: gm, acks: [], token });
  assert.equal(held.json.verdict, 'hold');
  assert.equal(spawned.length, 0);
  const ok = await call('POST', '/api/launch', { pack: gm, acks: ['dirty'], token });
  assert.equal(ok.code, 200, ok.json.hu);
  assert.equal(ok.json.started, true);
  assert.equal(spawned.length, 1);
  assert.equal(spawned[0][1].at(-1), path.join(ticketsDir, ok.json.id + '.json'));
  const empty = JSON.parse(JSON.stringify(gm)); empty.prompt.workspace.prompts[0].text = '';
  assert.equal((await call('POST', '/api/launch', { pack: empty, acks: ['dirty'], token })).json.verdict, 'nogo');
  const list = (await call('GET', '/api/launches')).json.launches;
  assert.equal(list[0].id, ok.json.id);
  const c = (await call('GET', '/api/ticket?id=' + ok.json.id)).json;
  assert.ok(c.ok && /M16/.test(c.text));
  assert.equal((await call('GET', '/api/ticket?id=' + ok.json.id)).json.ok, false);
});
