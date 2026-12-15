#!/usr/bin/env node
'use strict';
/* Napló recorder: tails the forks' Claude Code transcripts (read only) and saves their Napló as files.

     node tools/naplo/naplo.js --night <state/<night> dir> --codes Pike,Lumen --repo <main checkout>
          [--since <ISO>] [--projects <dir>]... [--interval 30] [--until 08:00] [--stop-when <file>] [--once]

   Writes <night>/<Code>/naplo/naplo.{jsonl,md} and <night>/naplo-all.{jsonl,md}, each whole and by rename, so a
   killed recorder loses at most one interval. It never creates <night>/<Code>: that folder appearing is how the
   night's scripts know a fork was opened. Stops at --until, when --stop-when exists, or when <night>/naplo.stop does. */
const fs = require('fs'), path = require('path'), os = require('os');
const L = require('./lib');

function args(argv) {
  const o = { projects: [], interval: 30 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].replace(/^--/, '');
    if (k === 'once') o.once = true;
    else if (k === 'projects') o.projects.push(argv[++i]);
    else o[k] = argv[++i];
  }
  return o;
}

function defaultProjects(repo) {
  const cand = [process.env.CLAUDE_CONFIG_DIR, path.join(os.homedir(), '.claude'), path.join(path.dirname(repo), 'home', 'claude-account-b')];
  return [...new Set(cand.filter(Boolean).map((d) => path.resolve(d, 'projects')))];
}

/* Claude Code names a project folder after its path, every other character turned into '-' */
const mangle = (p) => path.resolve(p).replace(/[^A-Za-z0-9]/g, '-');

function createRecorder(opt) {
  const Model = L.loadModel();
  const forks = opt.codes.map((code) => ({ code, sessions: new Map(), written: '' }));
  let allWritten = '';
  const warn = opt.warn || ((m) => console.error(new Date().toISOString() + ' ' + m));

  function transcripts(code) {
    const want = (mangle(opt.repo) + '--claude-worktrees-' + code).toLowerCase(), out = [];
    opt.projects.forEach((root) => {
      let dirs = [];
      try { dirs = fs.readdirSync(root).filter((d) => d.toLowerCase() === want); } catch { return; }
      dirs.forEach((d) => fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith('.jsonl')).forEach((f) => {
        const file = path.join(root, d, f);
        if (!opt.since || fs.statSync(file).mtimeMs >= opt.since) out.push(file);
      }));
    });
    return out;
  }

  /* feed the model the whole lines added since last time; a half-written last line waits */
  function tail(sess, file, agent) {
    let pos = sess.pos.get(file) || 0;
    const size = fs.statSync(file).size;
    if (size <= pos) return;
    const fd = fs.openSync(file, 'r');
    try {
      const buf = Buffer.alloc(size - pos);
      const n = fs.readSync(fd, buf, 0, buf.length, pos);
      const end = buf.lastIndexOf(10, n - 1);
      if (end < 0) return;
      buf.toString('utf8', 0, end).split('\n').forEach((line) => {
        try { sess.model.add(line, agent); } catch (e) { warn('bad line in ' + file + ': ' + e.message); }
      });
      sess.pos.set(file, pos + end + 1);
    } finally { fs.closeSync(fd); }
  }

  function read(fork) {
    transcripts(fork.code).forEach((file) => {
      const id = path.basename(file, '.jsonl');
      let s = fork.sessions.get(file);
      if (!s) fork.sessions.set(file, (s = { id, model: Model.create(), pos: new Map() }));
      tail(s, file, 'root');
      const sub = path.join(file.slice(0, -6), 'subagents');
      let names = [];
      try { names = fs.readdirSync(sub).filter((f) => f.endsWith('.jsonl')); } catch { /* none */ }
      names.forEach((f) => tail(s, path.join(sub, f), f.slice(0, -6)));
    });
    const out = [];
    fork.sessions.forEach((s) => L.entriesOf(s.model, s.id).forEach((e) => out.push(e)));
    return out.sort(L.byTime);
  }

  function put(file, text) {
    fs.writeFileSync(file + '.tmp', text);
    fs.renameSync(file + '.tmp', file);
  }

  /* one pass over every fork; a failure in one never stops the others */
  function tick() {
    const all = [];
    forks.forEach((fork) => {
      try {
        const entries = read(fork);
        entries.forEach((e) => all.push(Object.assign({ fork: fork.code }, e)));
        const home = path.join(opt.night, fork.code);
        if (!entries.length || !fs.existsSync(home)) return;
        let log = '';
        try { log = fs.readFileSync(path.join(home, 'log.md'), 'utf8'); } catch { /* not yet */ }
        const jsonl = L.toJsonl(entries.map((e) => Object.assign({ fork: fork.code }, e)));
        const md = L.forkMd(fork.code, entries, L.batchesOf(log, opt.day));
        if (jsonl + md === fork.written) return;
        const dir = path.join(home, 'naplo');
        fs.mkdirSync(dir, { recursive: true });
        put(path.join(dir, 'naplo.jsonl'), jsonl);
        put(path.join(dir, 'naplo.md'), md);
        fork.written = jsonl + md;
      } catch (e) { warn(fork.code + ': ' + e.message); }
    });
    try {
      all.sort(L.byTime);
      const jsonl = L.toJsonl(all);
      if (all.length && jsonl !== allWritten) {
        put(path.join(opt.night, 'naplo-all.jsonl'), jsonl);
        put(path.join(opt.night, 'naplo-all.md'), L.allMd(path.basename(opt.night), all));
        allWritten = jsonl;
      }
    } catch (e) { warn('all: ' + e.message); }
    return all.length;
  }
  return { tick };
}

/* the next HH:MM after now, local time */
function nextClock(hhmm, now) {
  const [h, m] = hhmm.split(':').map(Number), d = new Date(now);
  d.setHours(h, m, 0, 0);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.getTime();
}

function main(argv) {
  const o = args(argv);
  if (!o.night || !o.codes || !o.repo) { console.error('need --night <dir> --codes A,B --repo <dir>'); process.exit(2); }
  o.night = path.resolve(o.night);
  o.codes = o.codes.split(',').map((s) => s.trim()).filter(Boolean);
  o.projects = o.projects.length ? o.projects : defaultProjects(o.repo);
  o.since = o.since ? Date.parse(o.since) : 0;
  const d = new Date(o.since || Date.now());
  o.day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const rec = createRecorder(o);
  const say = (m) => console.log(new Date().toISOString() + ' ' + m);
  if (o.once) { say('entries: ' + rec.tick()); return; }
  const until = o.until ? nextClock(o.until, Date.now()) : Infinity;
  const stopFiles = [path.join(o.night, 'naplo.stop')].concat(o['stop-when'] ? [path.resolve(o['stop-when'])] : []);
  let last = 0;
  const finish = (why) => { const n = rec.tick(); say('stopped (' + why + '), entries: ' + n); process.exit(0); };
  ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP'].forEach((s) => process.on(s, () => finish(s)));
  say('recording ' + o.codes.join(',') + ' · pid ' + process.pid + ' · until ' + (o.until ? new Date(until).toString() : 'stopped'));
  const loop = () => {
    const stop = stopFiles.find((f) => fs.existsSync(f));
    if (stop) return finish(path.basename(stop));
    if (Date.now() >= until) return finish(o.until);
    if (Date.now() - last >= Number(o.interval) * 1000) {
      const n = rec.tick(); last = Date.now();
      say('tick, entries: ' + n);
    }
    setTimeout(loop, Math.min(2000, Number(o.interval) * 1000));
  };
  loop();
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { createRecorder, nextClock, mangle, args };
