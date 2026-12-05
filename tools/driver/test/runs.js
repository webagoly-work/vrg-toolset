#!/usr/bin/env node
// tools/driver/test/runs.js - run records, driver control and the night's questions (MULTI-LEVEL-CONTROL VZ-08, VZ-09).
//   runrec.js: the run id, every event and the derived run state, two roles in one record, the lock, a damaged record;
//   control.js: the allow-list, start (dry) refused while running, stop writes the STOP file and the record;
//   serve.js: the routes on a real port, local only, a foreign Origin refused;
//   nightq.js: ask -> questions.json, collect -> NGT-Q rows under "## Open", one-file commit, the phone item with its
//   decisions (push.js), the run record notes them; rerun adds nothing; apply.js writes an answer back.
// Everything in the temp folder; no process is started (VRG_DRIVER_DRY).
//   node tools/driver/test/runs.js
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..', '..');
const F = require('../../control/formats');
const runrec = require('../runrec');
const { createControl, drivers } = require('../control');
const { createServer } = require('../serve');
const nightq = require('../../review/nightq');
const push = require('../../review/push');
const apply = require('../../review/apply');

let fails = 0, count = 0;
const ok = (c, m) => { count++; console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-runs-'));
const RUNS = path.join(TMP, 'runs');
const git = (repo, args) => execFileSync('git', ['-C', repo].concat(args), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function req(port, method, p, body, headers) {
  return new Promise((res, rej) => {
    const data = body ? JSON.stringify(body) : null;
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}) }, s => {
      let b = ''; s.on('data', d => b += d); s.on('end', () => { let j = null; try { j = JSON.parse(b); } catch (e) { } res({ status: s.statusCode, json: j, body: b }); });
    });
    r.on('error', rej); if (data) r.write(data); r.end();
  });
}

(async () => {
  // ---- runrec.js ----
  console.log('runrec.js');
  const until = new Date(2026, 11, 5, 7, 0);
  ok(runrec.runIdOf('night-review', until) === '2026-12-04-night-review', 'the id is the night\'s date: 07:00 on the 5th -> 2026-12-04');
  ok(runrec.runIdOf('night-review', new Date(2026, 11, 5, 23, 30)) === '2026-12-05-night-review', 'a late deadline keeps its own date');
  ok(+runrec.parseUntil('2026-12-05T07:00') === +until, 'parseUntil reads the drivers\' yyyy-MM-ddTHH:mm');
  const now = new Date(2026, 11, 4, 22, 0);
  ok(runrec.parseUntil('07:00', now).getDate() === 5 && runrec.parseUntil('23:00', now).getDate() === 4, 'parseUntil HH:mm is the next occurrence');
  const D = { dir: RUNS };
  const ev = (event, role, more) => runrec.record(Object.assign({ event, driver: 'night-review', role, until: '2026-12-05T07:00' }, more || {}), D);
  let r = ev('start', 'quality', { pid: 4242, total: 3, branch: 'wt/night-quality' });
  ok(r.state === 'running' && r.roles.quality.pid === 4242 && r.until === '2026-12-05T07:00', 'start: the run is created, running');
  ev('start', 'observer', { total: 3 });
  ev('part-start', 'quality', { part: 'planner-src' });
  r = ev('part-ok', 'quality', { part: 'planner-src', note: 'exit=0 [opus] turns=41 cost=$1.20 success' });
  const ps = r.roles.quality.parts['planner-src'];
  ok(ps.state === 'done' && ps.attempts === 1 && ps.turns === 41 && ps.costUsd === 1.2, 'part-ok: done, with turns and cost read from the driver\'s note');
  ev('part-start', 'quality', { part: 'launcher' });
  r = ev('part-limit', 'quality', { part: 'launcher', wait: 20 });
  ok(r.roles.quality.state === 'waiting-limit' && r.limits.length === 1 && r.roles.quality.parts.launcher.attempts === 0, 'part-limit: waiting, the limit noted, not an attempt');
  ok(r.state === 'running', 'the run is still running while the other role runs');
  ev('part-start', 'quality', { part: 'launcher' });
  ev('part-fail', 'quality', { part: 'launcher', note: 'exit=1' });
  r = ev('part-skip', 'quality', { part: 'tools', reason: 'deadline' });
  ok(r.roles.quality.parts.launcher.failures === 1 && r.roles.quality.parts.tools.state === 'skipped', 'part-fail and part-skip recorded');
  ev('closing', 'quality'); r = ev('finish', 'quality');
  ok(r.roles.quality.state === 'done-partial', 'finish with a failed part: done-partial');
  ev('part-start', 'observer', { part: 'overview' }); ev('part-ok', 'observer', { part: 'overview' });
  r = ev('closing', 'observer');
  ok(r.state === 'closing', 'one role done, the other closing: closing');
  r = ev('finish', 'observer');
  ok(r.state === 'done-partial' && F.validate(r, 'vrg-run').ok, 'both finished: done-partial, a valid vrg-run');
  const list = runrec.list(D);
  ok(list.length === 1 && runrec.summary(list[0]).roles.quality.done === 1 && runrec.summary(list[0]).roles.quality.total === 3, 'list + summary: counts per role');
  // the lock: a fresh one waits, a stale one is broken
  const dir = path.join(RUNS, '2026-12-04-night-review');
  fs.mkdirSync(path.join(dir, '.lock'));
  const old = new Date(Date.now() - 60e3); fs.utimesSync(path.join(dir, '.lock'), old, old);
  r = ev('start', 'quality');
  ok(r.roles.quality.state === 'running' && !fs.existsSync(path.join(dir, '.lock')), 'a stale lock is broken, the event lands');
  // a damaged record starts over rather than stop the night
  fs.writeFileSync(path.join(dir, 'run.json'), '{"format":"vrg-run","version":1,"id":"nope"');
  r = ev('start', 'observer');
  ok(r.roles.observer && !r.roles.quality, 'a damaged record starts over');
  ok(runrec.read('../etc', D) === null && runrec.read('2026-12-04-night-review', D).id === '2026-12-04-night-review', 'read refuses a bad id');
  const cli = execFileSync(process.execPath, [path.join(REPO, 'tools/driver/runrec.js'), 'part-ok', '--driver', 'night-review'],
    { encoding: 'utf8', env: Object.assign({}, process.env, { VRG_RUNS_DIR: RUNS }) });
  ok(/^runrec: /.test(cli), 'the CLI never fails a driver: a bad call says "runrec: ..." and exits 0');
  execFileSync(process.execPath, [path.join(REPO, 'tools/driver/runrec.js'), 'stop', '--driver', 'night-review', '--run', '2026-12-04-night-review'],
    { env: Object.assign({}, process.env, { VRG_RUNS_DIR: RUNS }) });
  ok(runrec.read('2026-12-04-night-review', D).stopRequested, 'the CLI records a stop');

  // ---- formats ----
  console.log('formats');
  const cat = JSON.parse(fs.readFileSync(path.join(REPO, 'Mobile/catalogue/drivers.json'), 'utf8'));
  ok(F.validate(cat, 'vrg-drivers').ok && drivers().length >= 1, 'Mobile/catalogue/drivers.json is a valid vrg-drivers');
  ok(!F.validate({ format: 'vrg-drivers', version: 1, drivers: [{ id: 'x', title: 't', start: '../evil.cmd', stop: 's', until: '7:00', roles: ['a'] }] }).ok, 'a start path with .. and a bad time are refused');
  ok(!F.validate({ format: 'vrg-run', version: 2, id: '2026-12-04-x', driver: 'x', state: 'done', roles: {} }).ok, 'a newer vrg-run is refused');
  ok(!F.validate({ format: 'vrg-night-questions', version: 1, questions: [{ question: 'q', options: [{ key: 'A', text: 'a' }], default: 'A' }] }).ok, 'a question with one option is refused');

  // ---- control.js ----
  console.log('control.js');
  const STOP = path.join(TMP, 'STOP');
  const C = createControl({ dry: true, runsDir: path.join(TMP, 'runs2'), stopFile: () => STOP, now: () => new Date(2026, 11, 4, 21, 0) });
  ok(C.drivers().map(d => d.id).includes('night-review'), 'drivers: the allow-list');
  ok(C.start({ driver: 'rm-rf' }).code === 403, 'start: an unknown driver is refused (403)');
  ok(C.start({ driver: 'night-review', until: '7' }).code === 400, 'start: until must be HH:mm');
  let s = C.start({ driver: 'night-review', until: '06:30' });
  ok(s.ok && s.dry && s.run === '2026-12-04-night-review' && /start-night\.cmd$/.test(s.cmd[0]) && s.cmd[1] === '06:30', 'start (dry): the driver\'s .cmd with the time, the run id it will write');
  runrec.record({ event: 'start', driver: 'night-review', role: 'quality', until: '2026-12-05T06:30' }, { dir: C.runsDir });
  ok(C.start({ driver: 'night-review' }).code === 409, 'start: refused while that night\'s run is going');
  ok(C.stop({ run: 'nope' }).code === 404, 'stop: an unknown run is 404');
  const C2 = createControl({ runsDir: C.runsDir, stopFile: () => STOP });
  s = C2.stop({ run: '2026-12-04-night-review', by: 'teszt' });
  ok(s.ok && fs.readFileSync(STOP, 'utf8').startsWith('STOP ') && runrec.read(s.run, { dir: C.runsDir }).stopRequested, 'stop: the STOP file is written and the request recorded');
  runrec.record({ event: 'part-skip', driver: 'night-review', role: 'quality', until: '2026-12-05T06:30', part: 'tools', reason: 'stop' }, { dir: C.runsDir });
  runrec.record({ event: 'finish', driver: 'night-review', role: 'quality', until: '2026-12-05T06:30' }, { dir: C.runsDir });
  ok(C2.stop({ run: '2026-12-04-night-review' }).code === 409 && runrec.read('2026-12-04-night-review', { dir: C.runsDir }).state === 'stopped', 'a finished run: stop refused; stopped early -> state stopped');

  // ---- serve.js ----
  console.log('serve.js');
  const srv = createServer(C);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  let g = await req(port, 'GET', '/api/drivers');
  ok(g.status === 200 && g.json.drivers[0].id === 'night-review', 'GET /api/drivers');
  g = await req(port, 'GET', '/api/runs');
  ok(g.status === 200 && g.json.runs[0].id === '2026-12-04-night-review' && g.json.runs[0].roles.quality, 'GET /api/runs: summaries');
  g = await req(port, 'GET', '/api/runs/2026-12-04-night-review');
  ok(g.status === 200 && g.json.run.format === 'vrg-run', 'GET /api/runs/<id>: the record');
  g = await req(port, 'GET', '/api/runs/zzz');
  ok(g.status === 404, 'an unknown run: 404');
  g = await req(port, 'POST', '/api/runs', { driver: 'night-review', until: '05:00' });
  ok(g.status === 200 && g.json.dry && g.json.until === '05:00', 'POST /api/runs: started (dry)');
  g = await req(port, 'POST', '/api/runs', { driver: 'night-review' }, { Origin: 'http://evil.example' });
  ok(g.status === 403, 'a POST from another origin is refused');
  g = await req(port, 'GET', '/api/runs', null, { Host: 'evil.example' });
  ok(g.status === 403, 'a foreign Host header (DNS rebinding) is refused');
  g = await req(port, 'GET', '/');
  ok(g.status === 200 && /Hajtómű/.test(g.body) && /2026-12-04-night-review/.test(g.body), 'GET /: the status page');
  srv.close();

  // ---- nightq.js ----
  console.log('nightq.js');
  const TR = path.join(TMP, 'repo');
  fs.mkdirSync(TR);
  git(TR, ['init', '-q']); git(TR, ['config', 'user.email', 't@t']); git(TR, ['config', 'user.name', 't']);
  fs.writeFileSync(path.join(TR, 'a.txt'), 'x'); git(TR, ['add', '.']); git(TR, ['commit', '-q', '-m', 'init']);
  const OBS = path.join(TMP, 'obs'), QUAL = path.join(TMP, 'qual');
  ok(!nightq.ask({ dir: OBS, q: 'Egy?', a: 'csak egy' }).ok, 'ask: one option is refused');
  ok(!nightq.ask({ dir: OBS, q: 'X?', a: 'a', b: 'b', default: 'C' }).ok, 'ask: a default that is not an option is refused');
  ok(nightq.ask({ dir: OBS, q: 'Merge the router fix | tonight?', a: 'Yes', b: 'After the tests', default: 'B', part: 'planner-src' }).n === 1, 'ask: noted (1)');
  nightq.ask({ dir: QUAL, q: 'Keep the old shim?', a: 'Keep', b: 'Remove', c: 'Remove next month', default: 'C', why: 'two callers left' });
  ok(F.validate(JSON.parse(fs.readFileSync(path.join(OBS, 'questions.json'), 'utf8')), 'vrg-night-questions').ok, 'questions.json is a valid vrg-night-questions');
  // an earlier night's row is there: numbering goes on
  fs.mkdirSync(path.join(TR, 'docs/night-review'), { recursive: true });
  fs.writeFileSync(path.join(TR, nightq.REL), nightq.HEAD + '| NGT-Q7 | Old question | **a** | b |  |  |\n');
  git(TR, ['add', '.']); git(TR, ['commit', '-q', '-m', 'old']);
  const RRUN = path.join(TMP, 'runs3');
  runrec.record({ event: 'start', driver: 'night-review', role: 'observer', until: '2026-12-05T07:00' }, { dir: RRUN });
  const REV = path.join(TMP, 'review');
  const c1 = nightq.collect({ repo: TR, dirs: [OBS, QUAL], reviewDir: REV, run: '2026-12-04-night-review', runsDir: RRUN });
  ok(c1.ids.join(',') === 'NGT-Q8,NGT-Q9' && c1.commit, 'collect: the next ids after NGT-Q7, committed');
  const md = fs.readFileSync(path.join(TR, nightq.REL), 'utf8');
  ok(/\| NGT-Q8 \| Merge the router fix \/ tonight\? _\(rész: planner-src\)_ \| Yes \| \*\*After the tests\*\* \|/.test(md), 'the row: the question (| escaped), the part, the default in bold');
  ok(md.indexOf('NGT-Q7') < md.indexOf('NGT-Q8') && md.indexOf('NGT-Q9') < md.length && !/\n\n\| NGT-Q8/.test(md), 'the rows join the Open table');
  ok(git(TR, ['log', '-1', '--format=%s']) === 'night(2026-12-04-night-review): NGT-Q8 … NGT-Q9' &&
    git(TR, ['show', '--name-only', '--format=', 'HEAD']) === nightq.REL, 'one commit, that one file');
  const L = require(path.join(REPO, 'Stack/lib/layers'));
  const P = L.parseDecisionFile(md, nightq.REL);
  ok(['NGT-Q7', 'NGT-Q8', 'NGT-Q9'].every(id => P.items.get(id) && !P.items.get(id).answered), 'the Stack reads three open NGT rows');
  const it = JSON.parse(fs.readFileSync(path.join(REV, 'items', c1.pushed + '.json'), 'utf8'));
  const d8 = it.decisions.find(d => d.id === 'NGT-Q8'), d9 = it.decisions.find(d => d.id === 'NGT-Q9');
  ok(it.from === 'driver:2026-12-04-night-review' && it.kind === 'decision', 'the phone item comes from the driver');
  ok(d8.options.length === 2 && d8.options.find(o => o.default).key === 'B' && d9.options.length === 3 && d9.options.find(o => o.default).key === 'C',
    'its cards: empty cells are no option, the bold one is the default');
  const rec = runrec.read('2026-12-04-night-review', { dir: RRUN });
  ok(rec.decisions.join(',') === 'NGT-Q8,NGT-Q9' && rec.pushed[0] === 'item:' + c1.pushed, 'the run record notes the ids and the push');
  const qs = JSON.parse(fs.readFileSync(path.join(OBS, 'questions.json'), 'utf8')).questions;
  ok(qs[0].collected === 'NGT-Q8', 'the question is marked collected');
  const c2 = nightq.collect({ repo: TR, dirs: [OBS, QUAL], reviewDir: REV, run: '2026-12-04-night-review', runsDir: RRUN });
  ok(c2.ids.length === 0 && !c2.commit && c2.pushed === null && git(TR, ['rev-list', '--count', 'HEAD']) === '3', 'rerun: nothing new, no commit, no second push');
  // the answer comes back like any other: apply.js writes it under the table
  const RRv = require(path.join(REPO, 'Planner/projects/varler-planner/tools/relay-review.js'));
  const rv = RRv.createReview({ dir: REV, roots: [] });
  const ans = rv.answer({ item: it.id, itemSha: it.body.sha256, decision: 'NGT-Q8', option: 'A', note: 'ma este', nonce: crypto.randomBytes(12).toString('hex') }, 'teszt');
  ok(ans.ok && ans.state === 'held', 'a phone answer to NGT-Q8 is held');
  const ap = apply.confirm({ dir: REV, repo: TR, all: true, ledger: null });
  if (!ap.ok) console.log(JSON.stringify(ap.results));
  ok(ap.ok && ap.results[0].state === 'applied' && git(TR, ['log', '-1', '--format=%s']) === 'decision(NGT-Q8): A (telefonról)', 'apply.js writes it back: decision(NGT-Q8): A');
  ok(L.parseDecisionFile(fs.readFileSync(path.join(TR, nightq.REL), 'utf8'), nightq.REL).items.get('NGT-Q8').answered, 'and the Stack reads NGT-Q8 as answered');
  // a fresh file when none exists
  const TR2 = path.join(TMP, 'repo2'); fs.mkdirSync(TR2); git(TR2, ['init', '-q']);
  const OBS2 = path.join(TMP, 'obs2');
  nightq.ask({ dir: OBS2, q: 'First?', a: 'x', b: 'y' });
  const c3 = nightq.collect({ repo: TR2, dirs: [OBS2], commit: false, push: false });
  ok(c3.ids[0] === 'NGT-Q1' && /^# Night review/.test(fs.readFileSync(path.join(TR2, nightq.REL), 'utf8')), 'the first night makes the file with its header, NGT-Q1');
  ok(nightq.addRows('# X\n\nno open section\n', ['| NGT-Q1 | q | a | b |  |  |']).includes('## Open\n\n| # | Question | A | B | C | D |'), 'addRows adds an Open table when the file has none');

  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n${count - fails}/${count} ok` + (fails ? `, ${fails} FAILED` : ''));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
