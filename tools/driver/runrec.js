#!/usr/bin/env node
// tools/driver/runrec.js - the run record, `vrg-run` v1 (MULTI-LEVEL-CONTROL §3.1, §3.3; VZ-09).
//
// One record per run, in <work root>\night\runs\<runId>\run.json (VRG_RUNS_DIR overrides the folder): shared by every
// checkout, outside the repo. The drivers (tools\night\run-night.ps1 and the generic tools\driver\run-driver.ps1) call
// this at each step, so the Vezérlőterem, tools/driver/serve.js and the phone (relay driver.*) read state from it
// instead of from logs and marks. Both roles of a night write the same file: every write re-reads it under a lock
// folder and replaces it atomically.
//
//   node tools/driver/runrec.js <event> --driver <id> --role <name> --until <yyyy-MM-ddTHH:mm> [--part <id>] [--note ..]
//        [--wait <min>] [--turns <n>] [--cost <usd>] [--reason ..] [--pid <n>] [--total <n>] [--branch <b>]
//   events: start | part-start | part-ok | part-fail | part-limit | part-skip | closing | finish | stop
//   node tools/driver/runrec.js show [<runId>]        prints a run (the newest without an id)
//
// The run id is the night's date (the deadline less 12 hours) and the driver: 2026-12-04-night-review for a night
// that closes at 07:00 on the 5th. A driver must never stop because of its record: the CLI catches everything, says
// "runrec: ..." and exits 0.
'use strict';
const fs = require('fs');
const path = require('path');
const formats = require('../control/formats');

const REPO = path.resolve(__dirname, '..', '..');
function mainCheckout(repo = REPO) {
  const dotGit = path.join(repo, '.git');
  try {
    if (fs.statSync(dotGit).isFile()) {
      const gitdir = path.resolve(repo, fs.readFileSync(dotGit, 'utf8').split(/\r?\n/)[0].replace(/^gitdir:\s*/, '').trim());
      return path.dirname(path.dirname(path.dirname(gitdir)));
    }
  } catch (e) { /* this folder is the checkout */ }
  return repo;
}
const workRoot = () => path.dirname(mainCheckout());
function runsDir(env = process.env) { return path.resolve(env.VRG_RUNS_DIR || path.join(workRoot(), 'night', 'runs')); }

const EVENTS = ['start', 'part-start', 'part-ok', 'part-fail', 'part-limit', 'part-skip', 'closing', 'finish', 'stop'];
const pad = n => String(n).padStart(2, '0');
const localIso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** "2026-12-05T07:00" (local) -> Date; "07:00" -> its next occurrence after now. */
function parseUntil(u, now = new Date()) {
  let m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(String(u || ''));
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  m = /^(\d\d):(\d\d)$/.exec(String(u || ''));
  if (!m) return null;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), +m[1], +m[2]);
  if (d <= now) d.setDate(d.getDate() + 1);
  return d;
}
/** The night's id: the date of (deadline - 12 h) and the driver. */
function runIdOf(driver, until) {
  const d = new Date(until.getTime() - 12 * 3600e3);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${driver}`;
}

function readJson(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } }
function writeAtomic(f, o) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(o, null, 2) + '\n');
  fs.renameSync(tmp, f);
}
function sleepMs(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }
/** Runs fn under <dir>/.lock (a folder: mkdir is atomic on every file system); a lock older than 30 s is stale. */
function withLock(dir, fn) {
  const lock = path.join(dir, '.lock');
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 0; ; i++) {
    try { fs.mkdirSync(lock); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      try { if (Date.now() - fs.statSync(lock).mtimeMs > 30e3) { fs.rmdirSync(lock); continue; } } catch (x) { continue; }
      if (i > 60) throw new Error('run record locked: ' + lock);
      sleepMs(50);
    }
  }
  try { return fn(); } finally { try { fs.rmdirSync(lock); } catch (e) { /* gone */ } }
}

const FINISHED = ['done', 'done-partial', 'stopped', 'skipped'];
/** The run's state from its roles' (§3.3): every role finished -> done / done-partial / stopped; else the busiest. */
function derive(run) {
  const rs = Object.values(run.roles || {});
  if (!rs.length) return 'planned';
  if (rs.every(r => FINISHED.includes(r.state))) {
    if (run.stopRequested && rs.some(r => r.state !== 'done')) return 'stopped';
    return rs.every(r => r.state === 'done') ? 'done' : 'done-partial';
  }
  if (rs.some(r => r.state === 'running')) return 'running';
  if (rs.some(r => r.state === 'waiting-limit')) return 'waiting-limit';
  if (rs.some(r => r.state === 'closing')) return 'closing';
  return 'running';
}

/** Applies one event to a run object (pure apart from the clock); returns the run. */
function apply(run, ev, now = new Date()) {
  const at = now.toISOString();
  const role = ev.role;
  if (ev.event !== 'stop' && !role) throw new Error('--role missing');
  const R = role ? (run.roles[role] = run.roles[role] || { state: 'running', current: null, parts: {} }) : null;
  const P = ev.part ? (R.parts[ev.part] = R.parts[ev.part] || { state: 'pending', attempts: 0 }) : null;
  if (/^part-/.test(ev.event) && !P) throw new Error('--part missing');
  switch (ev.event) {
    case 'start':
      Object.assign(R, { state: 'running', started: at, current: null }, ev.pid ? { pid: ev.pid } : {}, ev.total != null ? { total: ev.total } : {},
        ev.branch ? { branch: ev.branch } : {});
      delete R.finished;
      break;
    case 'part-start': P.state = 'running'; P.attempts = (P.attempts || 0) + 1; P.started = at; R.current = ev.part; R.state = 'running'; break;
    case 'part-ok':
      P.state = 'done'; P.finished = at; R.current = null; R.state = 'running';
      if (ev.turns != null) P.turns = ev.turns;
      if (ev.cost != null) P.costUsd = ev.cost;
      { const m = /turns=(\d+) cost=\$?([\d.,]+)/.exec(String(ev.note || ''));          // the drivers' own note: "exit=0 turns=41 cost=$1.20"
        if (m && P.turns == null) P.turns = +m[1];
        if (m && P.costUsd == null) P.costUsd = +m[2].replace(',', '.'); }
      break;
    case 'part-fail': P.state = 'failed'; P.failures = (P.failures || 0) + 1; R.current = null; break;
    case 'part-limit':
      P.state = 'limit'; P.attempts = Math.max(0, (P.attempts || 1) - 1); R.state = 'waiting-limit'; R.current = ev.part;
      run.limits = (run.limits || []).concat([{ role, at, waitMin: ev.wait || 0 }]).slice(-40);
      break;
    case 'part-skip': if (P.state !== 'done') { P.state = 'skipped'; P.reason = ev.reason || 'skipped'; } break;
    case 'closing': R.state = 'closing'; break;
    case 'finish': {
      const parts = Object.values(R.parts);
      R.state = parts.some(p => p.state !== 'done') ? 'done-partial' : 'done'; R.current = null; R.finished = at;
      break;
    }
    case 'stop': run.stopRequested = at; break;
    default: throw new Error('unknown event ' + ev.event);
  }
  if (P && ev.note) P.note = String(ev.note).slice(0, 300);
  run.state = derive(run);
  run.updated = at;
  return run;
}

/** Records one event; creates the run on its first. -> the run */
function record(ev, opts = {}) {
  if (!EVENTS.includes(ev.event)) throw new Error('unknown event ' + ev.event);
  if (!formats.DRIVER_ID.test(String(ev.driver || ''))) throw new Error('--driver bad');
  const now = opts.now || new Date();
  const until = ev.until instanceof Date ? ev.until : parseUntil(ev.until, now);
  if (!until && !ev.run) throw new Error('--until missing (yyyy-MM-ddTHH:mm)');
  const id = ev.run || runIdOf(ev.driver, until);
  if (!formats.RUN_ID.test(id)) throw new Error('run id bad: ' + id);
  const dir = path.join(opts.dir || runsDir(), id);
  return withLock(dir, () => {
    const f = path.join(dir, 'run.json');
    let run = readJson(f);
    if (run && !formats.validate(run, 'vrg-run').ok) run = null;            // a damaged record starts over, never stops a night
    run = run || { format: 'vrg-run', version: 1, id, driver: ev.driver, state: 'planned', until: until ? localIso(until) : null,
      created: now.toISOString(), roles: {}, limits: [], decisions: [], pushed: [] };
    apply(run, ev, now);
    writeAtomic(f, run);
    return run;
  });
}

/** Adds decision ids and pushed manifests to a run (tools/review/nightq.js at the closing). */
function note(id, add, opts = {}) {
  const dir = path.join(opts.dir || runsDir(), id);
  if (!formats.RUN_ID.test(id) || !fs.existsSync(path.join(dir, 'run.json'))) return null;
  return withLock(dir, () => {
    const f = path.join(dir, 'run.json');
    const run = readJson(f);
    if (!run || !formats.validate(run, 'vrg-run').ok) return null;
    for (const k of ['decisions', 'pushed']) if (add[k]) run[k] = Array.from(new Set((run[k] || []).concat(add[k])));
    run.updated = (opts.now || new Date()).toISOString();
    writeAtomic(f, run);
    return run;
  });
}

function read(id, opts = {}) {
  if (!formats.RUN_ID.test(String(id || ''))) return null;
  const r = readJson(path.join(opts.dir || runsDir(), id, 'run.json'));
  return r && formats.validate(r, 'vrg-run').ok ? r : null;
}
/** The short form the lists use: per role its state, current part and counts. */
function summary(r) {
  const roles = {};
  for (const [name, v] of Object.entries(r.roles)) {
    const ps = Object.values(v.parts);
    const n = s => ps.filter(p => p.state === s).length;
    roles[name] = { state: v.state, current: v.current || null, done: n('done'), failed: n('failed'), skipped: n('skipped'),
      total: v.total != null ? v.total : ps.length };
  }
  return { id: r.id, driver: r.driver, state: r.state, until: r.until, updated: r.updated || r.created, stopRequested: r.stopRequested || null,
    roles, decisions: (r.decisions || []).length, limits: (r.limits || []).length };
}
/** Every run, newest first (by id: the date leads). */
function list(opts = {}) {
  const dir = opts.dir || runsDir();
  let names = [];
  try { names = fs.readdirSync(dir).filter(n => formats.RUN_ID.test(n)); } catch (e) { return []; }
  return names.sort().reverse().slice(0, opts.limit || 30).map(n => read(n, { dir })).filter(Boolean);
}

function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) o[a.slice(2)] = argv[i + 1] != null && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    else o._.push(a);
  }
  return o;
}

function main(argv) {
  const o = parseArgs(argv);
  const cmd = o._[0];
  if (cmd === 'show') {
    const r = o._[1] ? read(o._[1]) : list({ limit: 1 })[0];
    process.stdout.write(r ? JSON.stringify(r, null, 2) + '\n' : 'runrec: no run\n');
    return 0;
  }
  const num = v => (v == null || v === true || v === '' || isNaN(Number(v)) ? undefined : Number(v));
  const ev = { event: cmd, driver: o.driver, role: o.role, until: o.until, run: o.run, part: o.part, note: o.note, reason: o.reason,
    wait: num(o.wait), turns: num(o.turns), cost: num(o.cost), pid: num(o.pid), total: num(o.total), branch: o.branch };
  const r = record(ev);
  if (cmd === 'start') process.stdout.write('run record: ' + path.join(runsDir(), r.id, 'run.json') + '\n');
  return 0;
}

if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (e) { process.stdout.write('runrec: ' + e.message + '\n'); process.exitCode = 0; }
}
module.exports = { record, note, read, list, summary, apply, derive, runIdOf, parseUntil, runsDir, workRoot, mainCheckout, EVENTS };
