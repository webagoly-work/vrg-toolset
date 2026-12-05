// node --test Vezerlomezo/test/*.test.js — P8: the launch pack's fence, made concrete per work line and carried to the session
// (the ticket, <id>.fence.json for vrg-guard, the settings' permissions.deny). vrg-guard's side: claude plugin test ModKit/vrg-guard.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const M = require('../model.js');
const L = require('../lib/launch.js');
const WL = require('../fixtures/worklines.json');
const REPO = path.join(__dirname, '..', '..');

const MAIN = 'H:\\VRG\\Full\\Planner_VRG_U100';
const pack = over => M.readPack(Object.assign({ format: 'vrg-launch', version: 1, id: 'proba', title: 'Próba' }, over));
const base = { worklines: WL, accountsDir: { A: 'C:\\a' }, repo: MAIN, mods: [], promptText: 'Próba', now: () => new Date(2026, 11, 4, 10, 15, 0), rand: () => 0.5 };

test('fenceResolve: the tokens become this work line\'s folders; an absolute path stays; duplicates go', () => {
  const p = pack({ workpoint: { worktree: 'm65-round2', cwd: 'Mobile' },
    fence: { writable: ['{workpoint}', '{cwd}\\www', '{repo}/docs', '{full}\\notes', 'H:/VRG/Full/jobs/', '{workpoint}\\'], deny: ['git push*', 'gh *', 'git push*'] } });
  const r = M.fenceResolve(p, WL);
  const wt = MAIN + '\\.claude\\worktrees\\m65-round2';
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.writable, [wt, wt + '\\Mobile\\www', MAIN + '\\docs', 'H:\\VRG\\Full\\notes', 'H:\\VRG\\Full\\jobs']);
  assert.deepEqual(r.deny, ['git push*', 'gh *']);
  assert.deepEqual(M.fenceDenyRules(r.deny), ['Bash(git push*)', 'Bash(gh *)', 'PowerShell(git push*)', 'PowerShell(gh *)']);
});

test('fenceResolve refuses: .., a drive root, the backup repos, a relative path, a quote, a deny pattern that is not a command', () => {
  const probs = (writable, deny = []) => M.fenceResolve(pack({ fence: { writable, deny } }), WL).problems;
  assert.match(probs(['{workpoint}\\..\\..'])[0], /\.\./);
  assert.match(probs(['H:\\'])[0], /meghajtó/);
  assert.match(probs(['H:\\VRG\\Backup\\code\\x.git'])[0], /backup/);
  assert.match(probs(['Mobile'])[0], /sem jelző/);
  assert.match(probs(['{workpoint}\\a"b'])[0], /idézőjel/);
  assert.match(probs([], ['*'])[0], /nem tiltható/);
  assert.match(probs([], ['rm $(x)'])[0], /nem tiltható/);
  assert.deepEqual(probs([], []), []);
});

test('preflight: the fence row — go with its counts, info when read-only, NO-GO on a problem; the guard warning names it', () => {
  const st = p => ({ pack: p, worklines: WL, request: 'x', check: null, gate: null, mods: [], accounts: { A: true, B: true } });
  const row = p => M.preflight(st(p)).find(c => c.id === 'fence');
  assert.equal(row(pack({ fence: { writable: ['{workpoint}'], deny: ['git push*'] } })).state, 'go');
  assert.match(row(pack({ fence: { writable: ['{workpoint}'], deny: ['git push*'] } })).hu, /1 mappa, 1 tiltott parancs/);
  assert.equal(row(pack({ fence: { writable: [], deny: [] } })).state, 'info');
  assert.equal(row(pack({ fence: { writable: ['C:\\'], deny: [] } })).state, 'nogo');
  const g = M.preflight(st(pack({ mods: { use: ['vrg-link'] } }))).find(c => c.id === 'guard');
  assert.match(g.hu, /kerítés írható részét/);
  const boxed = M.preflight(st(pack({ session: { target: 'karanten' }, fence: { writable: ['C:\\'], deny: [] } })));
  assert.ok(!boxed.some(c => c.id === 'fence'), 'the Sandbox is its own fence');
});

test('makeTicket + write: the fence rides on the ticket, in <id>.fence.json (vrg-fence v1) and in the settings', () => {
  const r = L.makeTicket(Object.assign({}, base, { pack: pack({ fence: { writable: ['{workpoint}\\Mobile'], deny: ['git push*'] } }) }));
  assert.ok(r.ok, r.hu);
  assert.deepEqual(r.ticket.fence, { writable: [MAIN + '\\Mobile'], deny: ['git push*'] });
  assert.equal(r.ticket.fenceFile, r.ticket.id + '.fence.json');
  assert.deepEqual(r.settings.permissions.deny, ['Bash(git push*)', 'PowerShell(git push*)']);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-p8-'));
  const w = L.write(dir, r);
  const f = JSON.parse(fs.readFileSync(w.fencePath, 'utf8'));
  assert.deepEqual(f, { format: 'vrg-fence', version: 1, ticket: r.ticket.id, pack: 'proba', writable: [MAIN + '\\Mobile'], deny: ['git push*'] });
  assert.deepEqual(L.recent(dir).map(t => t.id), [r.ticket.id], 'the fence file is not listed as a ticket');
  // no deny patterns: no permissions block; a problem: no ticket
  const plain = L.makeTicket(Object.assign({}, base, { pack: pack({ fence: { writable: ['{workpoint}'], deny: [] } }) }));
  assert.deepEqual(plain.settings, { effortLevel: 'high' });
  const bad = L.makeTicket(Object.assign({}, base, { pack: pack({ fence: { writable: ['{workpoint}\\..'], deny: [] } }) }));
  assert.equal(bad.ok, false); assert.match(bad.hu, /Kerítés/);
  // the Sandbox: the denied commands go in as settings, no fence file (the host's folders mean nothing there)
  const boxed = L.makeTicket(Object.assign({}, base, { pack: pack({ session: { target: 'karanten' }, fence: { writable: ['{workpoint}'], deny: ['gh *'] } }) }));
  assert.ok(boxed.ok, boxed.hu);
  assert.equal(boxed.ticket.fenceFile, null); assert.equal(boxed.fence, null); assert.deepEqual(boxed.settings.permissions.deny, ['Bash(gh *)', 'PowerShell(gh *)']);
});

test('the shipped packs resolve cleanly on the demo work lines', () => {
  for (const n of fs.readdirSync(path.join(REPO, 'control', 'launch')).filter(f => f.endsWith('.json'))) {
    const p = M.readPack(JSON.parse(fs.readFileSync(path.join(REPO, 'control', 'launch', n), 'utf8')));
    if (!p) continue;
    assert.deepEqual(M.fenceResolve(p, WL).problems, [], n);
  }
});

test('vrg-ticket.ps1 passes the fence file on as VRG_FENCE and checks it is the ticket\'s own', () => {
  const ps = fs.readFileSync(path.join(REPO, 'launcher', 'vrg-ticket.ps1'), 'utf8');
  assert.match(ps, /\$t\.fenceFile -ne \(\$t\.id \+ '\.fence\.json'\)/);
  assert.match(ps, /\$fen\.format -ne 'vrg-fence' -or \$fen\.version -ne 1 -or \$fen\.ticket -ne \$t\.id/);
  assert.match(ps, /\$env:VRG_FENCE = /);
  assert.ok(!/[^\x00-\x7F]/.test(ps), 'ASCII only');
});

// ------------------------------------------------------------------ the server: a launch writes the fence file
const { createServer } = require('../serve.js');
test('POST /api/launch (fixtures): the ticket names its fence file and the file is beside it', async () => {
  const packsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-p8-packs-')), ticketsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-p8-t-'));
  for (const n of fs.readdirSync(path.join(REPO, 'control', 'launch'))) if (n.endsWith('.json')) fs.copyFileSync(path.join(REPO, 'control', 'launch', n), path.join(packsDir, n));
  const srv = createServer({ fixtures: true, packsDir, ticketsDir, runsDir: fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-p8-r-')), port: 1 }).server;
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port; srv.setPort(port);
  const call = (method, p, body) => new Promise((resolve, reject) => {
    const data = body == null ? null : JSON.stringify(body);
    const q = http.request({ host: '127.0.0.1', port, method, path: p, headers: Object.assign({ host: 'localhost:' + port }, data ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {}) }, res => {
      let s = ''; res.setEncoding('utf8'); res.on('data', c => { s += c; }); res.on('end', () => resolve(JSON.parse(s)));
    });
    q.on('error', reject); if (data) q.write(data); q.end();
  });
  try {
    const token = (await call('GET', '/api/config')).token;
    const gm = JSON.parse(fs.readFileSync(path.join(packsDir, 'go-mobile.json'), 'utf8'));
    gm.fence = JSON.parse(fs.readFileSync(path.join(packsDir, 'ejszakai-resz.json'), 'utf8')).fence;   // the night part's tighter fence
    gm.prompt.workspace.prompts[0].text = 'GO MOBILE: próbarész a kerítéssel.';
    const r = await call('POST', '/api/launch', { pack: gm, acks: ['dirty', 'automain', 'containDirty', 'guard', 'gate'], token });
    assert.equal(r.ok, true, r.hu + ' ' + JSON.stringify((r.checks || []).filter(c => c.state !== 'go')));
    const f = JSON.parse(fs.readFileSync(path.join(ticketsDir, r.ticket.fenceFile), 'utf8'));
    assert.equal(f.format, 'vrg-fence'); assert.deepEqual(f.deny, gm.fence.deny);
    const set = JSON.parse(fs.readFileSync(path.join(ticketsDir, r.ticket.settingsFile), 'utf8'));
    assert.ok(set.permissions.deny.includes('Bash(git push*)'));
  } finally {
    await new Promise(r => srv.close(r));
  }
});

// ------------------------------------------------------------------ the guard's rules as blocks (ModKit/vrg-guard/blocks.json)
const { createSources } = require('../lib/sources.js');
const U = require('../lib/runs.js');
test('blocks.json and vrg-guard\'s code name the same blocks, and lock the same ones', () => {
  const cat = JSON.parse(fs.readFileSync(path.join(REPO, 'ModKit', 'vrg-guard', 'blocks.json'), 'utf8'));
  const ts = fs.readFileSync(path.join(REPO, 'ModKit', 'vrg-guard', 'hooks', 'rules.ts'), 'utf8');
  const ids = JSON.parse('[' + /BLOCK_IDS = \[([^\]]*)\]/.exec(ts)[1].replace(/'/g, '"') + ']');
  const locked = JSON.parse('[' + /LOCKED: ReadonlySet<string> = new Set\(\[([^\]]*)\]\)/.exec(ts)[1].replace(/'/g, '"') + ']');
  assert.equal(cat.format, 'vrg-modkit-blocks'); assert.equal(cat.version, 1);
  assert.deepEqual(cat.blocks.map(b => b.id), ids);
  assert.deepEqual(cat.blocks.filter(b => b.locked).map(b => b.id).sort(), locked.sort());
  const reg = fs.readFileSync(path.join(REPO, 'ModKit', 'vrg-guard', 'hooks', 'register.ts'), 'utf8');
  for (const id of ids.filter(i => !locked.includes(i))) assert.match(reg, new RegExp("isOn\\('" + id + "'\\)"), id + ' is gated in register.ts');
});

test('sources: /api/mods carries each mod\'s blocks; a profile\'s off map is read in a safe shape', () => {
  const src = createSources({ repo: REPO, full: path.dirname(REPO), accountsDir: {} });
  const g = src.mods().find(m => m.name === 'vrg-guard');
  assert.ok(g.blocks.length >= 8 && g.blocks.find(b => b.id === 'fence').locked);
  assert.deepEqual(src.mods().find(m => m.name === 'vrg-band').blocks.filter(b => b.locked).map(b => b.id), ['backup-alarm', 'copy-alarm']);   // P9
  for (const p of src.profiles()) assert.deepEqual(p.off, {}, p.id + ': the shipped profiles switch nothing off');
});

const MODS = [{ name: 'vrg-guard', dir: MAIN + '\\ModKit\\vrg-guard', blocks: [{ id: 'crlf', locked: false }, { id: 'move-warn', locked: false }, { id: 'fence', locked: true }] }];
test('blocksOff: known and unlocked only, for mods in use; the preflight lists them and warns about the rest', () => {
  const p = pack({ mods: { use: ['vrg-guard'], load: 'plugin-dir', off: { 'vrg-guard': ['move-warn', 'crlf', 'fence', 'nincs'], 'vrg-band': ['x'] } } });
  assert.deepEqual(p.mods.off, { 'vrg-band': ['x'], 'vrg-guard': ['crlf', 'fence', 'move-warn', 'nincs'] });
  const bo = M.blocksOff(p, MODS);
  assert.deepEqual(bo.off, { 'vrg-guard': ['crlf', 'move-warn'] });
  assert.deepEqual(bo.bad, ['vrg-guard:fence (zárolt)', 'vrg-guard:nincs (ismeretlen)']);
  const checks = M.preflight({ pack: p, worklines: WL, request: 'x', check: null, gate: null, mods: MODS, accounts: { A: true } });
  assert.equal(checks.find(c => c.id === 'blocks').state, 'warn');
  assert.match(checks.find(c => c.id === 'blocksOff').hu, /vrg-guard: crlf, move-warn/);
});

test('makeTicket: switched-off blocks go into the settings as the mod\'s option, under both plugin names', () => {
  const p = pack({ mods: { use: ['vrg-guard'], load: 'plugin-dir', off: { 'vrg-guard': ['move-warn', 'fence'] } } });
  const r = L.makeTicket(Object.assign({}, base, { pack: p, mods: MODS }));
  assert.ok(r.ok, r.hu);
  assert.deepEqual(r.settings.pluginConfigs, { 'vrg-guard': { options: { off: 'move-warn' } }, 'vrg-guard@vrg': { options: { off: 'move-warn' } } });
  assert.deepEqual(r.ticket.blocksOff, { 'vrg-guard': ['move-warn'] });
  const none = L.makeTicket(Object.assign({}, base, { pack: pack({ mods: { use: ['vrg-guard'], load: 'plugin-dir' } }), mods: MODS }));
  assert.equal(none.settings.pluginConfigs, undefined);
});

test('a pack without switched-off blocks keeps its revision; profiles carry and compare their off maps', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(REPO, 'control', 'launch', 'go-mobile.json'), 'utf8'));
  const p = M.readPack(raw);
  assert.ok(!('off' in p.mods), 'no empty off map in the pack');
  assert.equal(U.rev(p), U.rev(M.readPack(Object.assign({}, raw, { mods: Object.assign({}, raw.mods, { off: {} }) }))));
  const prof = { id: 'csendes', use: ['vrg-guard'], load: 'installed', off: { 'vrg-guard': ['move-warn'] } };
  const q = M.applyProfile(M.readPack(raw), prof);
  assert.deepEqual(q.mods.off, { 'vrg-guard': ['move-warn'] });
  assert.equal(M.profileOf(q, [prof]).id, 'csendes');
  delete q.mods.off;
  assert.equal(M.profileOf(q, [prof]), null, 'the same mods without the off map are another choice');
  assert.ok(!('off' in M.applyProfile(q, { id: 'x', use: ['vrg-guard'], load: 'installed' }).mods));
});
