// node --test Vezerlomezo/test — the pure model: packs, the pad, the command, the Modok station, preflight and the verdict.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const M = require('../model.js');
const WL = require('../fixtures/worklines.json');

const pack = over => M.readPack(Object.assign({ format: 'vrg-launch', version: 1, id: 't', title: 'T' }, over));

test('readPack refuses other formats and newer versions, fills defaults', () => {
  assert.equal(M.readPack(null), null);
  assert.equal(M.readPack({ format: 'vrg-harness-workspace', version: 1 }), null);
  assert.equal(M.readPack({ format: 'vrg-launch', version: 2 }), null);
  const p = pack({});
  assert.equal(p.workpoint.kind, 'repo');
  assert.equal(p.workpoint.worktree, null);
  assert.equal(p.session.permissionMode, 'default');
  assert.deepEqual(p.mods.use, M.KNOWN_MODS);
});

test('readPack sanitises: no bypass mode, no ../ cwd, no absolute cwd, bad id becomes a slug', () => {
  const p = pack({ id: 'Rossz ID!', title: 'Árvíztűrő tükörfúrógép', session: { permissionMode: 'bypassPermissions', effort: 'ultra' }, workpoint: { cwd: '../../etc' } });
  assert.equal(p.id, 'arvizturo-tukorfurogep');
  assert.equal(p.session.permissionMode, 'default');
  assert.equal(p.session.effort, 'high');
  assert.equal(p.workpoint.cwd, '.');
  assert.equal(pack({ workpoint: { cwd: 'C:\\Windows' } }).workpoint.cwd, '.');
  assert.equal(pack({ workpoint: { cwd: 'Mobile/www' } }).workpoint.cwd, 'Mobile/www');
});

test('the shipped packs in control/launch all read', () => {
  const dir = path.join(__dirname, '..', '..', 'control', 'launch');
  const files = fs.readdirSync(dir).filter(n => n.endsWith('.json'));
  assert.ok(files.length >= 3);
  for (const n of files) assert.ok(M.readPack(JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8'))), n);
});

test('pad ⇄ session round-trips every effort and mode', () => {
  for (const effort of M.EFFORTS) for (const permissionMode of M.PERM_MODES) {
    assert.deepEqual(M.padToSession(M.sessionToPad({ effort, permissionMode })), { effort, permissionMode });
  }
  assert.deepEqual(M.padToSession({ x: 0, y: 0 }), { effort: 'low', permissionMode: 'plan' });
  assert.deepEqual(M.padToSession({ x: 1, y: 1 }), { effort: 'max', permissionMode: 'auto' });
});

test('workpointOf finds main, a worktree, the free folder; null for a missing one', () => {
  assert.equal(M.workpointOf(pack({}), WL).id, 'main');
  assert.equal(M.workpointOf(pack({ workpoint: { worktree: 'm65-round2' } }), WL).id, 'wt:m65-round2');
  assert.equal(M.workpointOf(pack({ workpoint: { kind: 'free' } }), WL).id, 'free');
  assert.equal(M.workpointOf(pack({ workpoint: { worktree: 'nincs-ilyen' } }), WL), null);
});

test('command: terminal lines, account B sets CLAUDE_CONFIG_DIR, plugin-dir per mod, quotes escaped', () => {
  const ctx = { worklines: WL, accountsDir: { A: 'C:\\a', B: "H:\\VRG\\Full\\home\\claude-account-b" }, repo: 'H:\\VRG\\Full\\Planner_VRG_U100' };
  const a = M.command(pack({ workpoint: { cwd: 'Mobile/www' } }), ctx);
  assert.equal(a.lines[0], "Set-Location -LiteralPath 'H:\\VRG\\Full\\Planner_VRG_U100\\Mobile\\www'");
  assert.equal(a.lines[1], "$vrgSettings = Join-Path $env:TEMP 'vrg-effort-high.json'; Set-Content -LiteralPath $vrgSettings -Encoding ASCII -Value '{\"effortLevel\":\"high\"}'");
  assert.equal(a.lines[2], 'claude --model opus --permission-mode default --settings $vrgSettings');
  const b = M.command(pack({ session: { account: 'B' }, mods: { use: ['vrg-guard'], load: 'plugin-dir' } }), ctx);
  assert.match(b.lines[0], /^\$env:CLAUDE_CONFIG_DIR = 'H:\\VRG/);
  assert.match(b.text, /--plugin-dir 'H:\\VRG\\Full\\Planner_VRG_U100\\ModKit\\vrg-guard'/);
  const q = M.command(pack({}), { worklines: [{ id: 'main', kind: 'local', isMain: true, name: "O'Brien", path: "C:\\O'Brien" }] });
  assert.match(q.text, /'C:\\O''Brien'/);
  const missing = M.command(pack({ workpoint: { worktree: 'nincs' } }), ctx);
  assert.ok(missing.notes.some(n => /nem található/.test(n)));
  assert.ok(!/Set-Location/.test(missing.text));
});

test('command: other targets give text, the night target a parts.json line', () => {
  const ctx = { worklines: WL };
  assert.match(M.command(pack({ session: { target: 'felho' } }), ctx).text, /claude\.ai\/code/);
  assert.match(M.command(pack({ session: { target: 'asztal' } }), ctx).text, /VRG Asztal/);
  const n = M.command(pack({ id: 'resz-1', title: 'Rész', session: { target: 'ejszaka' }, workpoint: { cwd: 'Planner' } }), ctx);
  assert.deepEqual(JSON.parse(n.text), { id: 'resz-1', title: 'Rész', paths: ['Planner'], test: '' });
  assert.ok(n.notes.some(x => /automatikus mód/.test(x)));
});

test('modsStation: on with the guard, warn without it or for an unknown mod, off when empty', () => {
  const mods = [{ name: 'vrg-guard', version: '0.1.0' }, { name: 'vrg-band', version: '0.1.0' }, { name: 'vrg-link', version: '0.1.0' }];
  assert.equal(M.modsStation(pack({}), mods).state, 'on');
  assert.equal(M.modsStation(pack({ mods: { use: ['vrg-band'] } }), mods).state, 'warn');
  assert.equal(M.modsStation(pack({ mods: { use: ['vrg-guard', 'idegen'] } }), mods).state, 'warn');
  assert.equal(M.modsStation(pack({ mods: { use: [] } }), mods).state, 'off');
  assert.equal(M.modsStation(pack({}), mods).id, 'mods');
});

test('preflight + verdict: nogo without a request, hold on a warning, go once acknowledged', () => {
  const base = { worklines: WL, check: { warnings: [] }, gate: { verdict: 'context', effective: 'context' }, mods: [], accounts: { A: true, B: true } };
  const c0 = M.preflight(Object.assign({ pack: pack({}), request: '' }, base));
  assert.equal(M.verdict(c0, []), 'nogo');
  const c1 = M.preflight(Object.assign({ pack: pack({}), request: 'GO MOBILE' }, base));
  assert.equal(c1.find(c => c.id === 'dirty').state, 'warn');
  assert.equal(M.verdict(c1, []), 'hold');
  assert.equal(M.verdict(c1, new Set(['dirty'])), 'go');
});

test('preflight: gate vs workpoint, backup repo, auto on main, missing account', () => {
  const p = over => pack(over);
  const st = (pk, gate, extra) => M.preflight(Object.assign({ pack: pk, worklines: WL, request: 'x', check: null, gate, mods: [], accounts: { A: true, B: false } }, extra));
  assert.equal(st(p({ workpoint: { kind: 'free' } }), { effective: 'context' }).find(c => c.id === 'gate').state, 'warn');
  assert.equal(st(p({}), { effective: 'independent' }).find(c => c.id === 'gate').state, 'warn');
  const bk = [{ id: 'main', kind: 'local', isMain: true, name: 'x', path: 'H:\\VRG\\Backup\\code\\x', alarm: 'backup', dirty: 0, ahead: 0 }];
  assert.equal(st(p({}), null, { worklines: bk }).find(c => c.id === 'workpoint').state, 'nogo');
  assert.ok(st(p({ session: { permissionMode: 'auto' } }), null).some(c => c.id === 'automain'));
  assert.ok(st(p({ session: { account: 'B' } }), null).some(c => c.id === 'account' && c.state === 'warn'));
  assert.ok(st(p({ mods: { use: [] } }), null).some(c => c.id === 'guard'));
});

test('VM-09 profiles: applyProfile sets mods + load, profileOf finds the match, a hand edit is "egyéni"', () => {
  const profiles = [
    { id: 'founder-local', title: 'Helyi', use: ['vrg-guard', 'vrg-band', 'vrg-link'], load: 'installed' },
    { id: 'night', title: 'Éjszaka', use: ['vrg-guard', 'vrg-link'], load: 'plugin-dir' },
  ];
  const p = pack({});
  assert.equal(M.profileOf(p, profiles).id, 'founder-local');     // the default mods are the founder-local profile
  M.applyProfile(p, profiles[1]);
  assert.deepEqual([p.mods.use, p.mods.load, p.mods.profile], [['vrg-guard', 'vrg-link'], 'plugin-dir', 'night']);
  assert.equal(M.profileOf(p, profiles).id, 'night');
  assert.match(M.modsStation(p, [{ name: 'vrg-guard', version: '0.1.0' }, { name: 'vrg-link', version: '0.1.0' }], profiles).detail, /^Éjszaka · 2 mod · --plugin-dir/);
  p.mods.use = ['vrg-guard'];
  assert.equal(M.profileOf(p, profiles), null);
  assert.equal(M.readPack({ format: 'vrg-launch', version: 1, mods: { profile: '../x' } }).mods.profile, '');
  assert.equal(M.readPack({ format: 'vrg-launch', version: 1, mods: { profile: 'night' } }).mods.profile, 'night');
});

test('P3 E3 triage: blocked → burning → stalled → working → done, from cards and from linked sessions', () => {
  const now = Date.parse('2026-12-03T21:40:30Z');
  const card = o => Object.assign({ live: true, updated: '2026-12-03T21:40:00Z', turns: 3, context: { pct: 20 }, cost: { huf: 100 }, perm: null }, o);
  assert.equal(M.triageCard(card({ perm: { question: 'Bash?' } }), null, now).state, 'blocked');
  assert.equal(M.triageCard(card({ context: { pct: 85 } }), null, now).state, 'burning');
  assert.equal(M.triageCard(card({ cost: { huf: 5000 } }), null, now).state, 'burning');
  assert.equal(M.triageCard(card({ cost: { huf: 5000 } }), { budgetHuf: 0 }, now).state, 'working');
  assert.equal(M.triageCard(card({ updated: '2026-12-03T21:20:00Z' }), null, now).state, 'stalled');
  assert.equal(M.triageCard(card({}), null, now).ink, 'active');
  assert.equal(M.triageCard(card({ live: false }), null, now).state, 'done');
  const s = o => Object.assign({ live: true, working: true, turns: 1, actAt: now - 1000, turnRefusals: 0, stopPending: false }, o);
  assert.equal(M.triageLink(s({ turnRefusals: 3 }), null, now).state, 'blocked');
  assert.equal(M.triageLink(s({ actAt: now - 11 * 60000 }), null, now).state, 'stalled');
  assert.equal(M.triageLink(s({ stopPending: true }), null, now).state, 'stopping');
  assert.equal(M.triageLink(s({ working: false }), null, now).hu, 'KÉSZ · VÁR');
  assert.equal(M.triageLink(s({ live: false }), null, now).state, 'idle');
  assert.ok(M.TRIAGE_ORDER.indexOf('blocked') < M.TRIAGE_ORDER.indexOf('working'));
});
