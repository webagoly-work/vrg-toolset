#!/usr/bin/env node
// tools/review/nightq.js - the night's questions for the Founder (MULTI-LEVEL-CONTROL VZ-08; WP M74 Átnézés).
//
// A night run cannot write outside its fence (its own worktree's docs folder), so it ASKS into that folder, and the driver
// COLLECTS at the closing, as the last thing the observer does:
//
//   node tools/review/nightq.js ask --dir <the run's docs dir> --q "<question>" --a "<option>" --b "<option>" [--c ..] [--d ..]
//        [--default B] [--part <part id>] [--why "<one line>"]
//      appends to <dir>/questions.json (vrg-night-questions v1). Used by the night prompts (task-observer-synthesis.md,
//      task-quality-summary.md, the part tasks). Prints the question's number.
//
//   node tools/review/nightq.js collect [--driver night-review --until <yyyy-MM-ddTHH:mm>] [--dirs <d1>,<d2>]
//        [--repo <main checkout>] [--review-dir <dir>] [--no-commit] [--no-push] [--json]
//      takes every question not collected yet from the two night worktrees' docs folders (or --dirs), gives each the next
//      NGT-Q<n> id and writes it as a row under "## Open" in <repo>/docs/night-review/DECISIONS.md (the file is made on
//      the first night), marks the question collected, commits that one file (`night(<run>): NGT-Q4 … NGT-Q6`, git commit
//      --only), pushes the file to the phone (tools/review/push.js, from: driver:<run>) and notes the ids and the push in
//      the run record (tools/driver/runrec.js). Rerunning it adds nothing twice.
//
// The rows are what the Stack's Q layer, the Döntésnapló and the phone read; an answer given on the phone comes back
// through tools/review/apply.js (START C -> N -> 8), like any other decision.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const formats = require('../control/formats');
const push = require('./push');

const REL = 'docs/night-review/DECISIONS.md';
const OPT_KEYS = ['a', 'b', 'c', 'd'];

function readJson(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } }
function writeJson(f, o) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(o, null, 2) + '\n'); fs.renameSync(tmp, f);
}
const one = (s, max) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
const cell = s => one(s, 400).replace(/\|/g, '/');

function load(dir) {
  const f = path.join(dir, 'questions.json');
  const j = readJson(f);
  if (j && formats.validate(j, 'vrg-night-questions').ok) return { f, j };
  if (j && fs.existsSync(f)) fs.renameSync(f, f + '.bad-' + Date.now());      // never lose the run's file, never trust it
  return { f, j: { format: 'vrg-night-questions', version: 1, questions: [] } };
}

/** Adds one question to <dir>/questions.json. -> { ok, n, reason? } */
function ask(o, now = new Date()) {
  if (!o.dir) return { ok: false, reason: '--dir hiányzik' };
  const q = one(o.q, 600);
  const options = OPT_KEYS.map(k => ({ key: k.toUpperCase(), text: one(o[k], 400) })).filter(x => x.text);
  if (!q) return { ok: false, reason: '--q hiányzik' };
  if (options.length < 2) return { ok: false, reason: 'legalább két lehetőség kell (--a, --b)' };
  const def = o.default ? String(o.default).toUpperCase() : 'A';
  if (!options.some(x => x.key === def)) return { ok: false, reason: '--default nem egy lehetőség' };
  const { f, j } = load(path.resolve(o.dir));
  j.questions.push(Object.assign({ question: q, options, default: def, at: now.toISOString() },
    o.part ? { part: one(o.part, 60) } : {}, o.why ? { why: one(o.why, 300) } : {}));
  const v = formats.validate(j, 'vrg-night-questions');
  if (!v.ok) return { ok: false, reason: v.errors.join('; ') };
  writeJson(f, j);
  return { ok: true, n: j.questions.length, file: f };
}

const HEAD = `# Night review — questions for the Founder (NGT)

The questions the night drivers asked (\`tools/review/nightq.js\`, MULTI-LEVEL-CONTROL VZ-08). The closing run of each night
adds its rows under **Open** and sends this file to the phone (VRG Mobile Átnézés): answer there, then START C → N → 8 writes
the answer under its row. The **bold** option is the one the night recommends.

## Open

| # | Question | A | B | C | D |
|---|---|---|---|---|---|
`;

/** The highest NGT-Q number in the text. */
function lastNumber(md) {
  let n = 0;
  for (const m of md.matchAll(/\bNGT-Q(\d{1,3})\b/g)) n = Math.max(n, +m[1]);
  return n;
}

/** Inserts rows after the last row of the table under "## Open" (or a new table there). Pure. */
function addRows(md, rows) {
  if (!md) md = HEAD;
  const lines = md.split(/\r?\n/);
  let open = lines.findIndex(l => /^##\s+Open\b/i.test(l));
  if (open < 0) { lines.push('', '## Open', ''); open = lines.length - 2; }
  let i = open + 1;
  while (i < lines.length && !/^\s*\|/.test(lines[i]) && !/^#{1,3}\s/.test(lines[i])) i++;
  if (i >= lines.length || !/^\s*\|/.test(lines[i])) {
    lines.splice(open + 1, 0, '', '| # | Question | A | B | C | D |', '|---|---|---|---|---|---|');
    i = open + 2;
  }
  while (i < lines.length && /^\s*\|/.test(lines[i])) i++;
  lines.splice(i, 0, ...rows);
  return lines.join('\n').replace(/\n*$/, '\n');
}

function rowOf(id, q) {
  const opt = k => { const o = q.options.find(x => x.key === k); return o ? (k === q.default ? `**${cell(o.text)}**` : cell(o.text)) : ''; };
  const tail = [q.part ? `rész: ${cell(q.part)}` : '', q.why ? cell(q.why) : ''].filter(Boolean).join(' · ');
  return `| ${id} | ${cell(q.question)}${tail ? ` _(${tail})_` : ''} | ${opt('A')} | ${opt('B')} | ${opt('C')} | ${opt('D')} |`;
}

function git(repo, args) { return execFileSync('git', ['-C', repo].concat(args), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }

/** Collects the open questions into the decisions file. -> { ok, ids, file, commit?, pushed?, reason? } */
function collect(o = {}) {
  const repo = path.resolve(o.repo || push.MAIN);
  const dirs = (o.dirs && o.dirs.length ? o.dirs : [push.OBS, push.QUAL]).map(d => path.resolve(d));
  const file = path.join(repo, REL);
  let md = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  let n = lastNumber(md);
  const ids = [], rows = [], touched = [];
  for (const d of dirs) {
    if (!fs.existsSync(path.join(d, 'questions.json'))) continue;
    const { f, j } = load(d);
    let changed = false;
    for (const q of j.questions) {
      if (q.collected) continue;
      const id = 'NGT-Q' + (++n);
      rows.push(rowOf(id, q)); ids.push(id); q.collected = id; changed = true;
    }
    if (changed) touched.push({ f, j });
  }
  const run = o.run || null;
  const out = { ok: true, ids, file: REL, run };
  if (rows.length) {
    md = addRows(md, rows);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, md);
    for (const t of touched) writeJson(t.f, t.j);         // only after the rows are safely in the file
    if (o.commit !== false) {
      try {
        git(repo, ['add', '--', REL]);
        git(repo, ['commit', '--only', '-q', '-m', `night(${run || 'driver'}): ${ids[0]}${ids.length > 1 ? ' … ' + ids[ids.length - 1] : ''}\n\n` +
          `The night's questions for the Founder, collected by tools/review/nightq.js at the closing (VZ-08).\n`, '--', REL]);
        out.commit = git(repo, ['rev-parse', 'HEAD']);
      } catch (e) { out.commitError = String(e.stderr || e.message).trim().slice(0, 200); }
    }
  }
  // the file goes to the phone whenever it has open rows (an earlier night's unanswered rows count too)
  if (o.push !== false && fs.existsSync(file)) {
    const r = push.pushAll([file], { dir: o.reviewDir, root: repo, from: run ? 'driver:' + run : 'nightq', kind: 'decision',
      prefix: o.prefix || '' });
    const x = r.results[0];
    out.pushed = x && x.ok ? (x.skipped ? null : x.id) : null;
    if (x && !x.ok) out.pushError = x.reason;
  }
  if (run) {
    try {
      require('../driver/runrec').note(run, { decisions: ids, pushed: out.pushed ? ['item:' + out.pushed] : [] }, o.runsDir ? { dir: o.runsDir } : {});
    } catch (e) { out.recordError = e.message; }
  }
  return out;
}

function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--no-commit') o.commit = false;
    else if (a === '--no-push') o.push = false;
    else if (a === '--json') o.json = true;
    else if (a.startsWith('--')) o[a.slice(2)] = argv[++i];
    else o._.push(a);
  }
  return o;
}

function main(argv) {
  const o = parseArgs(argv);
  const cmd = o._[0];
  if (cmd === 'ask') {
    const r = ask(o);
    console.log(r.ok ? `question ${r.n} noted: ${r.file}` : 'nightq: ' + r.reason);
    return r.ok ? 0 : 2;
  }
  if (cmd === 'collect') {
    let run = o.run || null;
    if (!run && o.driver && o.until) {
      const rr = require('../driver/runrec');
      const u = rr.parseUntil(o.until);
      if (u) run = rr.runIdOf(o.driver, u);
    }
    const r = collect({ repo: o.repo, dirs: o.dirs ? o.dirs.split(',') : null, reviewDir: o['review-dir'], run, commit: o.commit, push: o.push });
    if (o.json) console.log(JSON.stringify(r, null, 2));
    else {
      console.log(r.ids.length ? `night questions: ${r.ids.join(', ')} -> ${r.file}` + (r.commit ? ' (committed ' + r.commit.slice(0, 10) + ')' : '') : 'night questions: none new');
      if (r.commitError) console.log('nightq: not committed: ' + r.commitError);
      if (r.pushed) console.log('pushed to the phone: ' + r.pushed);
      if (r.pushError) console.log('nightq: not pushed: ' + r.pushError);
    }
    return 0;
  }
  console.log('usage: node tools/review/nightq.js ask --dir <dir> --q .. --a .. --b .. [--c ..] [--d ..] [--default X] | collect (see the header)');
  return 2;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { ask, collect, addRows, rowOf, lastNumber, REL, HEAD };
