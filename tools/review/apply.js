// tools/review/apply.js - writes the phone's answers back (MULTI-LEVEL-CONTROL VZ-07; WP M74 Átnézés).
//
//   node tools/review/apply.js                     lists the answers waiting for the PC (held), and what became of the rest
//   node tools/review/apply.js --confirm <key> ... writes those answers (<key> = <item>-<n>, as the list shows it)
//   node tools/review/apply.js --all               writes every held answer
//      [--dir <review dir>] [--repo <checkout>] [--no-commit] [--json]
//
// CTL-Q1, built on the recommended B-first: an answer given on the phone is HELD until the PC confirms it here (START C → N,
// "Átnézés: válaszok beírása"). Confirming one:
//   1. the Stack's write gateway (Stack/lib/edit.js, editor 'decisions') previews the one answer line under the Q row and
//      applies it with the preview's hash: refused if the row is already answered, the file changed, or it is not a decisions file;
//   2. that file alone is committed on the current branch: `decision(<id>): <option> (telefonról)` (git commit --only);
//   3. applied.json (vrg-review-applied v1) records the answer as applied (or refused, with the reason), so the relay tells
//      the phone "alkalmazva" and a second run skips it. Idempotent: an answer already in applied.json is never written again.
// Only the newest answer per decision counts; an older held one of the same decision is marked superseded and skipped.
// An answer bound to a text that is no longer the item's (itemSha) is stale and never written.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const formats = require('../control/formats');
const push = require('./push');

const REPO = path.resolve(__dirname, '..', '..');

function readJson(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } }
function writeJson(f, o) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(o, null, 2) + '\n'); fs.renameSync(tmp, f);
}

function loadApplied(dir) {
  const j = readJson(path.join(dir, 'applied.json'));
  return j && formats.validate(j, 'vrg-review-applied').ok ? j : { format: 'vrg-review-applied', version: 1, answers: {} };
}

/** Every answer with its item and its state: held | applied | refused | stale | superseded. */
function pending(dir) {
  const adir = path.join(dir, 'answers');
  const done = loadApplied(dir).answers;
  const all = [];
  for (const n of (fs.existsSync(adir) ? fs.readdirSync(adir) : []).filter(n => /^[a-z0-9-]+-\d+\.json$/.test(n))) {
    const a = readJson(path.join(adir, n));
    if (!a || !formats.validate(a, 'vrg-review-answer').ok) continue;
    const key = n.slice(0, -5);
    const it = readJson(path.join(dir, 'items', a.item + '.json'));
    const item = it && formats.validate(it, 'vrg-review-item').ok ? it : null;
    const d = item && item.decisions.find(x => x.id === a.decision);
    let state = done[key] ? done[key].state : !item || !d ? 'stale' : a.itemSha !== item.body.sha256 ? 'stale' : 'held';
    all.push({ key, answer: a, item, decision: d, state, reason: done[key] && done[key].reason });
  }
  // only the newest held answer per item+decision is live; and none after one was applied
  const byDec = new Map();
  for (const x of all.sort((p, q) => p.answer.at < q.answer.at ? -1 : 1)) {
    const k = x.answer.item + '|' + x.answer.decision;
    const prev = byDec.get(k);
    if (prev && prev.state === 'applied') { if (x.state === 'held') x.state = 'superseded'; continue; }
    if (prev && prev.state === 'held' && x.state === 'held') prev.state = 'superseded';
    byDec.set(k, x);
  }
  return all;
}

function git(repo, args) { return execFileSync('git', ['-C', repo].concat(args), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }

/** Writes one held answer. -> { ok, key, state, commit?, file?, line?, reason? } */
function applyOne(x, opts) {
  const repo = path.resolve(opts.repo || REPO);
  const edit = opts.edit || require('../../Stack/lib/edit');
  const a = x.answer, d = x.decision;
  if (!d.file) return { ok: false, key: x.key, state: 'refused', reason: 'a döntésnek nincs fájlja (nem decisions fájlból jött)' };
  const opt = d.options.find(o => o.key === a.option);
  const op = { editor: 'decisions', file: d.file, id: d.id, choice: a.option, text: opt ? opt.text : '',
    note: [a.note, 'telefonról'].filter(Boolean).join(' · '), page: 'atnezes' };
  const ctx = { repo, threadsFile: path.join(repo, 'notes', 'devlog', 'threads.js'), log: opts.log || null };
  let pv, done;
  try { pv = edit.preview(op, ctx); done = edit.apply(op, pv.hash, ctx); } catch (e) {
    return { ok: false, key: x.key, state: 'refused', reason: (e.code ? e.code + ' ' : '') + e.message };
  }
  let commit = null;
  if (opts.commit !== false) {
    const msg = `decision(${d.id}): ${a.option} (telefonról)\n\n${(opt && opt.text || '').slice(0, 300)}\n` +
      (a.note ? `\nMegjegyzés: ${a.note}\n` : '') + `\nAnswered on the phone (VRG Mobile Átnézés), ${a.at}; confirmed on the PC with tools/review/apply.js.\n`;
    try {
      git(repo, ['add', '--', done.file]);
      git(repo, ['commit', '--only', '-q', '-m', msg, '--', done.file]);
      commit = git(repo, ['rev-parse', 'HEAD']);
    } catch (e) {
      return { ok: true, key: x.key, state: 'applied', file: done.file, line: done.at, commit: null, reason: 'beírva, de a commit nem sikerült: ' + String(e.stderr || e.message).trim().slice(0, 200) };
    }
  }
  return { ok: true, key: x.key, state: 'applied', file: done.file, line: done.at, commit, answer: done.answer };
}

/** Confirms the given keys (or every held one with all:true). -> { ok, results } */
function confirm(opts = {}) {
  const dir = path.resolve(opts.dir || push.reviewDir());
  const list = pending(dir);
  const want = opts.all ? list.filter(x => x.state === 'held') : (opts.keys || []).map(k => list.find(x => x.key === k) || { key: k, state: 'missing' });
  const rec = loadApplied(dir);
  const results = [];
  for (const x of want) {
    if (rec.answers[x.key]) { results.push({ ok: true, key: x.key, state: rec.answers[x.key].state, skipped: true }); continue; }
    if (x.state !== 'held') { results.push({ ok: false, key: x.key, state: x.state, reason: x.state === 'missing' ? 'nincs ilyen válasz' : 'nem várakozik (' + x.state + ')' }); continue; }
    const r = applyOne(x, opts);
    rec.answers[x.key] = Object.assign({ state: r.state, at: new Date().toISOString() },
      r.commit ? { commit: r.commit } : {}, r.file ? { file: r.file, line: r.line } : {}, r.reason ? { reason: r.reason } : {});
    writeJson(path.join(dir, 'applied.json'), rec);
    results.push(r);
    if (r.state === 'applied') ledger(opts, x, r);
  }
  return { ok: results.every(r => r.ok), results };
}

// one line for Clementine's ledger, when the work root has one (H:\VRG\Full\_admin\council\ledger.jsonl)
function ledger(opts, x, r) {
  const f = opts.ledger === undefined ? path.join(path.dirname(path.resolve(opts.repo || REPO)), '_admin', 'council', 'ledger.jsonl') : opts.ledger;
  if (!f || !fs.existsSync(path.dirname(f))) return;
  try {
    fs.appendFileSync(f, JSON.stringify({ at: new Date().toISOString(), department: 'control', kind: 'decision', id: x.decision.id,
      option: x.answer.option, via: 'phone', commit: r.commit, tool: 'tools/review/apply.js' }) + '\n');
  } catch (e) { /* the ledger is a courtesy */ }
}

function main(argv) {
  const o = { keys: [], all: false, commit: true, json: false, dir: null, repo: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--confirm') { while (argv[i + 1] && !argv[i + 1].startsWith('--')) o.keys.push(argv[++i]); }
    else if (a === '--all') o.all = true;
    else if (a === '--no-commit') o.commit = false;
    else if (a === '--json') o.json = true;
    else if (a === '--dir') o.dir = path.resolve(argv[++i]);
    else if (a === '--repo') o.repo = path.resolve(argv[++i]);
    else { console.error('unknown argument: ' + a); return 2; }
  }
  const dir = o.dir || push.reviewDir();
  if (!o.all && !o.keys.length) {
    const list = pending(dir);
    if (o.json) { console.log(JSON.stringify(list.map(x => ({ key: x.key, state: x.state, decision: x.answer.decision, option: x.answer.option, note: x.answer.note, at: x.answer.at, reason: x.reason })), null, 2)); return 0; }
    const held = list.filter(x => x.state === 'held');
    console.log(`Atnezes: ${held.length} valasz var a PC-re (${dir})`);
    for (const x of list) {
      console.log(`  ${x.state.padEnd(10)} ${x.key}  ${x.answer.decision} = ${x.answer.option}` + (x.answer.note ? `  "${x.answer.note.slice(0, 60)}"` : '') + (x.reason ? `  (${x.reason.slice(0, 80)})` : ''));
    }
    if (held.length) console.log('Beiras: node tools/review/apply.js --all   (vagy --confirm <kulcs>)');
    return 0;
  }
  const r = confirm(Object.assign({}, o, { dir }));
  if (o.json) console.log(JSON.stringify(r, null, 2));
  else for (const x of r.results) console.log(`  ${x.state.padEnd(10)} ${x.key}` + (x.commit ? '  ' + x.commit.slice(0, 10) : '') + (x.skipped ? '  (mar megvolt)' : '') + (x.reason ? '  ' + x.reason : ''));
  return r.ok ? 0 : 1;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));

module.exports = { pending, confirm, applyOne, main };
