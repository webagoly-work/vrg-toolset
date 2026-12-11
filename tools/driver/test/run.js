// The generic driver (tools/driver): spec validation, prompt assembly, the night-review equivalence (against an independent
// port of tools/night/run-night.ps1's Build-Prompt, and against run-driver.ps1 -DryRun itself), the settings, the fence's
// allow and deny paths (both fences, the same cases), the creator and the Kokpit link.
//   node tools/driver/test/run.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const DRV = path.resolve(__dirname, '..');
const REPO = path.resolve(DRV, '..', '..');
const NIGHT = path.join(REPO, 'tools', 'night');
const D = require('../lib.js');
const ND = require('../new-driver.js');
const SPEC = path.join(DRV, 'specs', 'night-review.json');

const tmp = name => fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-driver-' + name + '-'));
const read = f => fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '');
const clone = o => JSON.parse(JSON.stringify(o));
// a spec object placed as if it lived in the specs folder (so its relative templates path resolves)
function specAt(obj, file = SPEC) { const s = clone(obj); Object.defineProperty(s, '__file', { value: file, enumerable: false }); return s; }
const nightObj = () => JSON.parse(read(SPEC));

// ------------------------------------------------------------------ the reference: run-night.ps1 as of 2026-11-30, ported line by line
function nightReference(role, only) {
  const Main = 'H:\\VRG\\Full\\Planner_VRG_U100';
  const WtRoot = Main + '\\.claude\\worktrees';
  const WtQual = WtRoot + '\\night-quality', WtObs = WtRoot + '\\night-observer';
  const Work = role === 'quality' ? WtQual : WtObs;
  const QualDir = WtQual + '\\docs\\night-review\\quality', ObsDir = WtObs + '\\docs\\night-review\\observer';
  const partsDoc = JSON.parse(read(path.join(NIGHT, 'parts.json')));
  assert.equal(partsDoc.format, 'vrg-night-parts');
  let parts = partsDoc.parts;
  if (only) { const keep = only.split(',').map(s => s.trim()); parts = parts.filter(p => keep.includes(p.id)); }
  const Total = parts.length;
  const queue = [];
  if (role === 'observer') queue.push({ id: 'overview', nn: '00', task: 'task-observer-overview.md', part: null });
  if (role === 'quality' && !only) queue.push({ id: 'driverkit', nn: 'DK', task: 'task-quality-driverkit.md', part: null });
  parts.forEach((p, i) => queue.push({ id: p.id, nn: String(i + 1).padStart(2, '0'), task: role === 'quality' ? 'task-quality-part.md' : 'task-observer-part.md', part: p }));
  if (role === 'quality') { queue.push({ id: 'catchup', nn: '98', task: 'task-quality-catchup.md', part: null }); queue.push({ id: 'summary', nn: '00', task: 'task-quality-summary.md', part: null }); }
  else queue.push({ id: 'synthesis', nn: '99', task: 'task-observer-synthesis.md', part: null });
  const R = s => read(path.join(NIGHT, s));
  // VM-19: each run's profile from the night economy (Get-RunProfile), its co-author (CoAuthor-Of) and its arguments
  const E = require(path.join(NIGHT, 'economy.js')), ec = E.load();
  const prof = (item) => E.profile(ec, role, item.id, { part: !!item.part, partProfile: item.part && item.part.profile });
  const coAuthor = (m) => /sonnet/i.test(m) ? 'Claude Sonnet 5.5' : /haiku/i.test(m) ? 'Claude Haiku 5.5' : 'Claude Opus 5.5';
  const args = (item, settingsFile) => {
    const pr = prof(item);
    return ['-p', '--permission-mode', 'auto', '--permission-prompts', 'none', '--model', pr.model, '--effort', pr.effort]
      .concat(/sonnet/i.test(pr.model) ? [] : ['--fallback-model', 'sonnet'], pr.maxBudgetUsd ? ['--max-budget-usd', String(pr.maxBudgetUsd)] : [],
        ['--output-format', 'stream-json', '--verbose', '--settings', '"' + settingsFile + '"', '--add-dir', '"' + (role === 'quality' ? ObsDir : QualDir) + '"']).join(' ');
  };
  const build = (item, attempt) => {
    let text = R('prompt-' + role + '.md').split('{{TASK}}').join(R(item.task));
    const p = item.part;
    const map = {
      '{{WORKTREE}}': Work, '{{OBS_DIR}}': ObsDir, '{{QUAL_DIR}}': QualDir,
      '{{PART_ID}}': item.id, '{{NN}}': item.nn, '{{TOTAL}}': String(Total), '{{ATTEMPT}}': String(attempt),
      '{{PART_TITLE}}': p ? p.title : '',
      '{{PATHS}}': p ? p.paths.map(x => '`' + x + '`').join(', ') : '',
      '{{TEST}}': p && p.test ? p.test : '(none known: look for one)',
      // the work-root built-ins (run-night.ps1 since "runs from any work root"); the co-author follows the run's model,
      // which run-night (and the spec, through its economy) takes from economy.js per run
      '{{MAIN}}': Main, '{{FULL}}': path.win32.dirname(Main), '{{VRG}}': path.win32.dirname(path.win32.dirname(Main)),
      '{{COAUTHOR}}': coAuthor(prof(item).model),
    };
    for (const k of Object.keys(map)) text = text.split(k).join(map[k]);
    return text;
  };
  const deny = [];
  for (const sh of ['Bash', 'PowerShell']) for (const c of ['git push*', 'git merge*', 'git rebase*', 'git checkout*', 'git switch*', 'git worktree*',
    'git reset*', 'git branch -d*', 'git branch -D*', 'git branch -m*', 'git tag*', 'git stash*',
    'git remote*', 'git config*', 'gh *', 'git -C * push*', 'git -C * commit*', 'git -C * merge*']) deny.push(sh + '(' + c + ')');
  const w = Work + '\\.claude';
  deny.push('Edit(//' + w.substring(0, 1).toLowerCase() + w.substring(2).replace(/\\/g, '/') + '/**)');
  return { queue, build, args, prof, deny, allow: role === 'quality' ? Work : ObsDir, otherDocs: role === 'quality' ? ObsDir : QualDir, Work };
}

// ------------------------------------------------------------------ spec validation
test('spec: the night-review spec loads; unknown formats and versions are refused', () => {
  const s = D.loadSpec(SPEC);
  assert.deepEqual(Object.keys(s.roles), ['quality', 'observer']);
  const f = path.join(tmp('fmt'), 'x.json');
  for (const [obj, rx] of [[{ format: 'vrg-night-parts', version: 1 }, /unknown format/], [Object.assign(nightObj(), { version: 2 }), /unknown vrg-driver version 2/], [{}, /unknown format/]]) {
    fs.writeFileSync(f, JSON.stringify(obj));
    assert.throws(() => D.loadSpec(f), rx);
  }
  fs.writeFileSync(f, '{ not json');
  assert.throws(() => D.loadSpec(f), /not readable JSON/);
});

test('spec: validate() names each broken field', () => {
  const ok = specAt(nightObj());
  assert.deepEqual(D.validate(ok), []);
  const cases = [
    [s => { s.name = 'Bad Name'; }, /name:/],
    [s => { s.roles.quality.header = 'nope.md'; }, /roles\.quality\.header: file missing/],
    [s => { s.roles.quality.header = 'task-quality-part.md'; }, /has no \{\{TASK\}\}/],
    [s => { s.roles.quality.writable = []; }, /roles\.quality\.writable/],
    [s => { s.roles.observer.waitFor = 'nobody'; }, /waitFor: names no other role/],
    [s => { delete s.roles.quality.signalsDone; }, /never signals done/],
    [s => { s.roles.quality.queue.open[0].final = true; }, /only closing runs can be final/],
    [s => { s.roles.quality.queue.close[0].id = 'summary'; }, /summary is used twice/],
    [s => { s.roles.quality.queue.close[0].id = 'launcher'; }, /launcher is used twice/],
    [s => { s.roles.quality.queue.close[0].task = 'missing.md'; }, /file missing: missing\.md/],
    [s => { s.placeholders.PART_ID = 'x'; }, /built-in/],
    [s => { s.placeholders.lower = 'x'; }, /UPPER_CASE/],
    [s => { s.deadline.until = '7am'; }, /deadline\.until/],
    [s => { s.retry.maxFailures = 0; }, /retry\.maxFailures/],
    [s => { s.retry.limitPattern = '(?i)(['; }, /limitPattern/],
    [s => { s.parts.file = 'nope.json'; }, /parts file missing/],
    [s => { delete s.parts; }, /names no parts file/],
    [s => { s.roles.quality.queue.parts.kokpit = 'no-such-preset'; }, /no Kokpit preset/],
    [s => { s.roles = {}; }, /at least one role/],
  ];
  for (const [mut, rx] of cases) {
    const s = specAt(nightObj()); mut(s);
    const errs = D.validate(s);
    assert.ok(errs.some(e => rx.test(e)), rx + ' not in: ' + errs.join(' | '));
  }
});

// ------------------------------------------------------------------ prompt assembly
test('prompts: placeholders, attempts, --only and the smoke prompt', () => {
  const s = D.loadSpec(SPEC);
  const p = D.buildPrompt(s, 'quality', 'launcher', 2, { only: 'launcher,tools' });
  assert.match(p, /Part 01\/2: \*\*launcher\*\* — START launcher, BACKUP, git commit flow/);
  assert.match(p, /Paths in scope: `launcher`, `VRG-DE\.cmd`/);
  assert.match(p, /Attempt: 2\./);
  assert.ok(!/\{\{[A-Z_]+\}\}/.test(p.replace(/`\{\{PLACEHOLDERS\}\}`/g, '')), 'no placeholder left');
  assert.throws(() => D.buildPrompt(s, 'quality', 'driverkit', 1, { only: 'launcher' }), /has no run driverkit/);
  assert.equal(D.buildPrompt(s, 'quality', 'tools', 1, { smoke: true }),
    'Smoke test of the night driver. Run git branch --show-current, reply with that branch name on one line, and end with the line NIGHT-DONE tools');
  const shared = D.buildPrompt(s, 'quality', 'shared-uikit', 1);
  assert.match(shared, /Test hint \(verify it; find the real one if it is wrong\): `\(none known: look for one\)`/);
  assert.throws(() => D.roleContext(s, 'nobody'), /unknown role nobody/);
});

test('prompts: a part\'s extra string fields become {{PART_<FIELD>}}', () => {
  const dir = tmp('extra');
  fs.writeFileSync(path.join(dir, 'h.md'), 'H {{TASK}} {{PART_FOCUS}} {{PART_ID}} {{GOAL}}');
  fs.writeFileSync(path.join(dir, 't.md'), 'T');
  fs.writeFileSync(path.join(dir, 'parts.json'), JSON.stringify({ format: 'vrg-driver-parts', version: 1, parts: [{ id: 'a', title: 'A', paths: ['x'], focus: 'errors' }] }));
  const spec = { format: 'vrg-driver', version: 1, name: 'x', templates: '.', parts: { file: 'parts.json' }, placeholders: { GOAL: 'be good' },
    roles: { one: { worktree: dir, branch: 'b', header: 'h.md', writable: ['{worktree}'], queue: { parts: { task: 't.md' } } } } };
  fs.writeFileSync(path.join(dir, 'driver.json'), JSON.stringify(spec));
  assert.equal(D.buildPrompt(D.loadSpec(path.join(dir, 'driver.json')), 'one', 'a', 1), 'H T errors a be good');
});

test('night-review equivalence: every prompt equals what run-night.ps1 builds (all runs, attempts 1 and 2, with and without -Only)', () => {
  const s = D.loadSpec(SPEC);
  let n = 0;
  for (const role of ['quality', 'observer']) for (const only of ['', 'planner-src,small-tools']) {
    const ref = nightReference(role, only);
    const ctx = D.roleContext(s, role, { only });
    assert.deepEqual(ctx.queue.map(x => x.nn + ' ' + x.id), ref.queue.map(x => x.nn + ' ' + x.id), role + ' queue' + (only ? ' -Only' : ''));
    for (const it of ref.queue) for (const attempt of [1, 2]) {
      assert.equal(D.buildPrompt(s, role, it.id, attempt, { only }), ref.build(it, attempt), role + ' ' + it.id + ' a' + attempt);
      n++;
    }
  }
  assert.ok(n > 130, 'compared ' + n + ' prompts');
});

test('night-review equivalence: queue flags, settings, allow-list and claude arguments match run-night.ps1', () => {
  const s = D.loadSpec(SPEC);
  for (const role of ['quality', 'observer']) {
    const ref = nightReference(role, '');
    const p = D.plan(s, role, { state: tmp('plan') });
    assert.deepEqual(p.settings.permissions.deny, ref.deny, role + ' deny rules');
    assert.equal(p.settings.hooks.PreToolUse[0].matcher, 'Edit|Write|MultiEdit|NotebookEdit');
    assert.equal(p.allow, ref.allow);
    assert.equal(p.worktree, ref.Work);
    assert.equal(p.claudeArgs, '-p --permission-mode auto --permission-prompts none --model opus --effort high --fallback-model sonnet ' +
      '--output-format stream-json --verbose --settings "' + p.settingsFile + '" --add-dir "' + ref.otherDocs + '"');
    assert.equal(p.partsDeadlineOffsetMin, role === 'observer' ? -25 : 0);
    assert.equal(!!p.doneFile, role === 'quality');
    assert.equal(!!p.waitForFile, role === 'observer');
    assert.equal(p.retry.limitWaitMin, 20); assert.equal(p.retry.maxFailures, 3); assert.equal(p.retry.finalGraceMin, 90);
    assert.equal(p.env.VRG_NIGHT_ROLE, role);
    for (const it of p.queue) {
      assert.equal(it.sessionName, 'night-' + role + '-' + it.id);
      const isPart = !['overview', 'driverkit', 'catchup', 'summary', 'synthesis'].includes(it.id);
      assert.equal(it.persist, isPart || it.id === 'driverkit', it.id + ' persist');
      assert.equal(it.final, ['summary', 'synthesis'].includes(it.id), it.id + ' final');
      assert.equal(it.timeoutMin, it.id === 'driverkit' ? 160 : 110, it.id + ' timeout');
      // VM-19: the run's model, effort, fallback and cap as run-night.ps1 gives them
      const refItem = ref.queue.find(x => x.id === it.id);
      assert.equal(it.claudeArgs || p.claudeArgs, ref.args(refItem, p.settingsFile), it.id + ' arguments');
      assert.equal(it.profile, ref.prof(refItem).name, it.id + ' profile');
    }
  }
});

test('economy: allow-list, environment, ledger, baseline roles and the test hints reach the plan (VM-18, VM-20)', () => {
  const s = D.loadSpec(SPEC);
  const E = require(path.join(NIGHT, 'economy.js')), ec = E.load();
  for (const role of ['quality', 'observer']) {
    const state = tmp('eco-' + role);
    const p = D.plan(s, role, { state });
    const c = E.config(ec, role, path.win32.dirname(REPO));
    assert.deepEqual(p.settings.permissions.allow, ec.allow, role + ' allow-list');
    for (const [k, v] of Object.entries(c.env)) assert.equal(p.env[k], v, role + ' env ' + k);
    assert.deepEqual(p.pathPrepend, c.pathPrepend);
    assert.equal(p.economy.role, role);
    assert.equal(p.economy.ledger, path.join(path.resolve(state), 'spend.tsv'));
    assert.equal(p.economy.baseline.enabled, role === 'quality' && !!c.baseline.enabled, role + ' baseline');
    assert.ok(p.queue.filter(i => i.test).length > 0, 'parts carry their test hints');
  }
  const bad = JSON.parse(JSON.stringify(s)); bad.economy.baselineRoles = ['nobody'];
  assert.ok(D.validate(bad).some(e => /baselineRoles/.test(e)));
});

// run-driver.ps1 itself, in -DryRun: the prompt files it writes must be the reference prompts
const hasPs = process.platform === 'win32' && spawnSync('powershell.exe', ['-NoProfile', '-Command', 'exit 0']).status === 0;
test('run-driver.ps1 -DryRun writes exactly the run-night prompts and runs nothing', { skip: !hasPs && 'no Windows PowerShell here' }, () => {
  const until = new Date(Date.now() + 3 * 3600e3), hh = n => String(n).padStart(2, '0');
  for (const [role, only] of [['quality', ''], ['observer', 'launcher,tools']]) {
    const state = tmp('dry-' + role);
    const r = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(DRV, 'run-driver.ps1'), '-Spec', SPEC, '-Role', role,
      '-DryRun', '-TestMode', '-StateDir', state, '-Until', hh(until.getHours()) + ':' + hh(until.getMinutes())].concat(only ? ['-Only', only] : []), { encoding: 'utf8', timeout: 240000 });
    assert.equal(r.status, 0, 'exit ' + r.status + '\n' + r.stdout + '\n' + r.stderr);
    const ref = nightReference(role, only);
    const logs = path.join(state, 'logs', role);
    const files = fs.readdirSync(logs).filter(f => f.endsWith('.prompt.md'));
    assert.equal(files.length, ref.queue.length, role + ': one prompt per run');
    for (const it of ref.queue) {
      const f = files.find(x => x.startsWith(it.nn + '-' + it.id + '-a1-'));
      assert.ok(f, role + ': no prompt file for ' + it.id);
      assert.equal(read(path.join(logs, f)), ref.build(it, 1), role + ' ' + it.id);
    }
    const log = read(path.join(logs, 'driver.log'));
    assert.equal((log.match(/DRY {2}cmd\.exe/g) || []).length, ref.queue.length);
    assert.ok(log.includes('-n "night-' + role + '-' + ref.queue[1].id + '"'));
    assert.ok(!fs.readdirSync(path.join(state, role)).some(f => f.endsWith('.done')), 'a dry run writes no done marks');
    assert.ok(fs.existsSync(path.join(state, role + '-settings.json')));
  }
});

// ------------------------------------------------------------------ the fence: allow and deny paths, same contract for both copies
function fence(file, envName, allow, input) {
  const env = Object.assign({}, process.env); delete env.VRG_DRIVER_ALLOW; delete env.VRG_NIGHT_ALLOW;
  if (allow !== null) env[envName] = allow;
  const r = spawnSync(process.execPath, [file], { input: typeof input === 'string' ? input : JSON.stringify(input), env, encoding: 'utf8' });
  return { code: r.status, err: r.stderr };
}
for (const [label, file, envName] of [['driver fence', path.join(DRV, 'fence.js'), 'VRG_DRIVER_ALLOW'], ['driver fence (night variable)', path.join(DRV, 'fence.js'), 'VRG_NIGHT_ALLOW'], ['night fence', path.join(NIGHT, 'fence.js'), 'VRG_NIGHT_ALLOW']]) {
  test(label + ': allows inside the area, blocks outside it', () => {
    const area = 'H:\\VRG\\Full\\Planner_VRG_U100\\.claude\\worktrees\\night-quality';
    const docs = 'H:\\VRG\\Full\\Planner_VRG_U100\\.claude\\worktrees\\night-observer\\docs\\night-review\\observer';
    const allow = area + ';' + docs;
    const w = p => ({ tool_name: 'Write', tool_input: { file_path: p } });
    assert.equal(fence(file, envName, allow, w(area + '\\tools\\driver\\x.js')).code, 0, 'inside');
    assert.equal(fence(file, envName, allow, w(area)).code, 0, 'the folder itself');
    assert.equal(fence(file, envName, allow, w(area.toUpperCase() + '\\A.TXT')).code, 0, 'case-insensitive');
    assert.equal(fence(file, envName, allow, w('/h/VRG/Full/Planner_VRG_U100/.claude/worktrees/night-quality/a.md')).code, 0, 'git-bash path');
    assert.equal(fence(file, envName, allow, { tool_name: 'NotebookEdit', tool_input: { notebook_path: docs + '\\n.ipynb' } }).code, 0, 'notebook in the second area');
    assert.equal(fence(file, envName, allow, w(path.join(os.tmpdir(), 'scratch.txt'))).code, 0, 'the temp folder');
    assert.equal(fence(file, envName, allow, { tool_name: 'Edit', tool_input: {} }).code, 0, 'no path: nothing to fence');
    const out = fence(file, envName, allow, w('H:\\VRG\\Full\\Planner_VRG_U100\\CLAUDE.md'));
    assert.equal(out.code, 2, 'the main checkout'); assert.match(out.err, /Blocked by the (driver|night) fence: .*CLAUDE\.md/);
    assert.equal(fence(file, envName, allow, w(area + '-evil\\x.js')).code, 2, 'a sibling with the same prefix');
    assert.equal(fence(file, envName, allow, w(area + '\\..\\night-observer\\src.js')).code, 2, 'climbing out with ..');
    assert.equal(fence(file, envName, allow, w('/h/VRG/Backup/code/x')).code, 2, 'git-bash path outside');
    assert.equal(fence(file, envName, null, w(area + '\\x.js')).code, 2, 'no allow-list: only temp');
    assert.equal(fence(file, envName, allow, 'not json').code, 2, 'unreadable input is blocked');
  });
}

// ------------------------------------------------------------------ the creator
test('creator: scaffolds a valid spec folder (folders split, a read-only role, CRLF launcher, Kokpit preset)', () => {
  const out = path.join(tmp('new'), 'docs-sweep');
  const res = ND.build({ name: 'Docs Sweep', goal: 'Bring every README in line with its code', roles: 'builder,reviewer:ro', split: 'folders:PromptHarness', until: '06:30', out, kokpit: 'p.review', main: 'H:\\VRG\\Full\\Planner_VRG_U100' });
  const spec = ND.write(res, false);
  assert.equal(spec.name, 'docs-sweep');
  assert.deepEqual(Object.keys(spec.roles), ['builder', 'reviewer']);
  assert.equal(spec.roles.reviewer.waitFor, 'builder');
  assert.equal(spec.roles.builder.signalsDone, true);
  assert.deepEqual(D.allowList(spec, 'reviewer'), ['H:\\VRG\\Full\\Planner_VRG_U100\\.claude\\worktrees\\docs-sweep-reviewer\\docs\\docs-sweep\\reviewer']);
  const ctx = D.roleContext(spec, 'builder');
  assert.deepEqual(ctx.parts.map(p => p.id), ['test']);
  assert.deepEqual(ctx.queue.map(x => x.id), ['test', 'summary']);
  const p = D.buildPrompt(spec, 'builder', 'test', 1);
  assert.match(p, /Bring every README in line with its code/);
  assert.match(p, /Paths: `PromptHarness\/test`/);
  assert.match(p, /RUN-DONE test/);
  assert.match(p, /## Kérés/, 'dressed by the Kokpit preset');
  assert.ok(!/\{\{[A-Z_]+\}\}/.test(p), 'no placeholder left');
  const cmd = fs.readFileSync(path.join(out, 'start.cmd'), 'latin1');
  assert.ok(cmd.includes('\r\n') && !/[^\r]\n/.test(cmd), 'start.cmd is CRLF throughout');
  assert.ok(!/[^\x00-\x7F]/.test(cmd), 'start.cmd is ASCII');
  assert.match(cmd, /worktree add -b wt\/docs-sweep-builder \.claude\/worktrees\/docs-sweep-builder main/);
  assert.match(cmd, /-Role reviewer -Until %UNTIL%/);
  assert.ok(cmd.indexOf('-Role reviewer') < cmd.indexOf('-Role builder'), 'the waiting role opens first');
  assert.throws(() => ND.write(res, false), /already has a driver\.json/);
  assert.doesNotThrow(() => ND.write(res, true));
});

test('creator: list and none splits, bad answers refused', () => {
  const base = tmp('new2');
  const a = ND.write(ND.build({ name: 'two', roles: 'solo', split: 'list:Hub,Map/kocka,Map', out: path.join(base, 'a') }), false);
  assert.deepEqual(D.roleContext(a, 'solo').parts.map(p => p.id), ['hub', 'kocka', 'map']);
  const b = ND.write(ND.build({ name: 'three', roles: 'solo', split: 'none', out: path.join(base, 'b') }), false);
  assert.deepEqual(D.roleContext(b, 'solo').queue.map(x => x.id), ['work', 'summary']);
  assert.match(D.buildPrompt(b, 'solo', 'work', 1), /The main run \(attempt 1/);
  const c = ND.write(ND.build({ name: 'four', roles: 'q', split: 'parts:tools/night/parts.json', out: path.join(base, 'c') }), false);
  assert.equal(D.roleContext(c, 'q').total, 31);
  assert.throws(() => ND.build({ name: 'x', roles: 'a:ro', split: 'none' }), /at least one role must be writable/);
  assert.throws(() => ND.build({ name: 'x', roles: 'a,a', split: 'none' }), /twice/);
  assert.throws(() => ND.build({ name: '', split: 'none' }), /--name/);
  assert.throws(() => ND.build({ name: 'x', split: 'none', until: '25:00' }), /--until/);
  assert.throws(() => ND.build({ name: 'x', split: 'heap:1' }), /unknown split/);
  assert.equal(ND.mainCheckout('H:\\VRG\\Full\\Planner_VRG_U100\\.claude\\worktrees\\night-quality'), 'H:\\VRG\\Full\\Planner_VRG_U100');
  assert.equal(ND.mainCheckout('H:\\VRG\\Full\\Planner_VRG_U100'), 'H:\\VRG\\Full\\Planner_VRG_U100');
});

test('creator: the command line writes, validates and refuses', () => {
  const out = path.join(tmp('cli'), 'cli-drv');
  const r = spawnSync(process.execPath, [path.join(DRV, 'new-driver.js'), '--yes', '--name', 'cli-drv', '--roles', 'w', '--split', 'none', '--out', out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /role w: 2 runs/);
  assert.ok(!/[^\x00-\x7F]/.test(r.stdout), 'ASCII console output');
  const v = spawnSync(process.execPath, [path.join(DRV, 'driver.js'), 'validate', '--spec', path.join(out, 'driver.json')], { encoding: 'utf8' });
  assert.equal(v.status, 0, v.stderr);
  const bad = spawnSync(process.execPath, [path.join(DRV, 'new-driver.js'), '--yes', '--name', 'cli-drv', '--roles', 'w', '--split', 'none', '--out', out], { encoding: 'utf8' });
  assert.equal(bad.status, 2); assert.match(bad.stderr, /already has a driver\.json/);
});

// ------------------------------------------------------------------ the Kokpit link
test('Kokpit link: a spec names a preset (built-in or from an exported presets file); the template keeps its placeholders', () => {
  const s = specAt(nightObj());
  s.roles.quality.queue.parts.kokpit = { preset: 'p.fix' };
  const p = D.buildPrompt(s, 'quality', 'launcher', 1);
  assert.match(p, /Part 04\/31: \*\*launcher\*\*/, 'the placeholders were filled after dressing');
  assert.match(p, /## Kérés/);
  const { E } = { E: require(path.join(REPO, 'PromptHarness', 'engine.js'))(require(path.join(REPO, 'PromptHarness', 'catalog.js'))) };
  const dir = tmp('kok');
  const presets = { format: 'vrg-harness-presets', version: 1, presets: [E.preset('Éjszakai javítás', { on: ['perm.edit', 'rule.tests'] })] };
  fs.writeFileSync(path.join(dir, 'kokpit-sablonok.json'), JSON.stringify(presets));
  const s2 = specAt(nightObj());
  s2.roles.quality.queue.parts.kokpit = { preset: 'Éjszakai javítás', file: path.join(dir, 'kokpit-sablonok.json') };
  assert.deepEqual(D.validate(s2), []);
  assert.ok(D.kokpitPick(s2, s2.roles.quality.queue.parts.kokpit).pick.on.includes('rule.tests'));
  s2.roles.quality.queue.parts.kokpit = { preset: 'nincs ilyen', file: path.join(dir, 'kokpit-sablonok.json') };
  assert.ok(D.validate(s2).some(e => /no Kokpit preset nincs ilyen/.test(e)));
  fs.writeFileSync(path.join(dir, 'other.json'), JSON.stringify({ format: 'something', version: 1 }));
  s2.roles.quality.queue.parts.kokpit = { preset: 'x', file: path.join(dir, 'other.json') };
  assert.ok(D.validate(s2).some(e => /unknown format something/.test(e)));
  // the Kokpit's own export: a driver task template with the placeholders kept
  const t = E.driverTask({ text: 'Part {{NN}}: {{PART_ID}}', pick: { on: ['rule.tests'] } });
  const dir2 = tmp('kok2');
  fs.writeFileSync(path.join(dir2, 'task.md'), t.text);
  fs.writeFileSync(path.join(dir2, 'h.md'), '{{TASK}}');
  fs.writeFileSync(path.join(dir2, 'parts.json'), JSON.stringify({ format: 'vrg-driver-parts', version: 1, parts: [{ id: 'p1', title: 'P', paths: ['a'] }] }));
  fs.writeFileSync(path.join(dir2, 'driver.json'), JSON.stringify({ format: 'vrg-driver', version: 1, name: 'k', templates: '.', parts: { file: 'parts.json' },
    roles: { r: { worktree: dir2, branch: 'b', header: 'h.md', writable: ['{worktree}'], queue: { parts: { task: 'task.md' } } } } }));
  const out = D.buildPrompt(D.loadSpec(path.join(dir2, 'driver.json')), 'r', 'p1', 1);
  assert.match(out, /Part 01: p1/);
});

test('per-run effort and model: a part or a run lowers its own, the rest keep the role\'s; a bad value is refused', () => {
  const dir = tmp('effort');
  fs.writeFileSync(path.join(dir, 'h.md'), '{{TASK}}');
  fs.writeFileSync(path.join(dir, 't.md'), 'Part {{PART_ID}}');
  const parts = [{ id: 'big', title: 'B', paths: ['a'] }, { id: 'doc', title: 'D', paths: ['b'], effort: 'medium', timeoutMin: 60 }];
  const write = (ps, close) => {
    fs.writeFileSync(path.join(dir, 'parts.json'), JSON.stringify({ format: 'vrg-driver-parts', version: 1, parts: ps }));
    fs.writeFileSync(path.join(dir, 'driver.json'), JSON.stringify({ format: 'vrg-driver', version: 1, name: 'e', templates: '.', parts: { file: 'parts.json' },
      roles: { r: { worktree: dir, branch: 'b', header: 'h.md', writable: ['{worktree}'], queue: { parts: { task: 't.md' }, close: close || [] } } } }));
    return D.loadSpec(path.join(dir, 'driver.json'));
  };
  const pl = D.plan(write(parts, [{ id: 'sum', nn: '00', task: 't.md', final: true, effort: 'low', model: 'sonnet' }]), 'r', { state: path.join(dir, 'state') });
  const [big, doc, sum] = pl.queue;
  assert.equal(big.claudeArgs, undefined, 'an unchanged run uses the role\'s arguments');
  assert.match(pl.claudeArgs, /--model opus --effort high/);
  assert.match(doc.claudeArgs, /--model opus --effort medium/);
  assert.equal(doc.timeoutMin, 60);
  assert.equal(doc.claudeArgs.replace('--effort medium', '--effort high'), pl.claudeArgs, 'only the effort differs');
  assert.match(sum.claudeArgs, /--model sonnet --effort low/);
  assert.throws(() => D.plan(write([{ id: 'x', title: 'X', paths: ['a'], effort: 'huge' }]), 'r', { state: path.join(dir, 'state') }), /effort must be one of/);
});

// every prompt of every spec in tools/driver/specs: no {{PLACEHOLDER}} left unfilled (2026-12-10: {{MAIN}}, {{FULL}},
// {{VRG}} and {{COAUTHOR}} had reached the night-review prompts as literal text)
test('prompts: no spec leaves a placeholder unfilled in any run', () => {
  const dir = path.join(DRV, 'specs');
  const specs = fs.readdirSync(dir, { withFileTypes: true }).map((e) => e.isDirectory() ? path.join(dir, e.name, 'driver.json') : e.name.endsWith('.json') ? path.join(dir, e.name) : null)
    .filter((f) => f && fs.existsSync(f) && JSON.parse(read(f)).format === 'vrg-driver');
  assert.ok(specs.length >= 1);
  for (const f of specs) {
    const s = D.loadSpec(f);
    for (const role of Object.keys(s.roles)) for (const it of D.roleContext(s, role, {}).queue) {
      const left = D.buildPrompt(s, role, it.id, 1, {}).replace(/`\{\{PLACEHOLDERS\}\}`/g, '').match(/\{\{[A-Z_]+\}\}/g);
      assert.equal(left, null, path.relative(dir, f) + ' ' + role + ' ' + it.id + ': ' + (left || []).join(' '));
    }
  }
});
