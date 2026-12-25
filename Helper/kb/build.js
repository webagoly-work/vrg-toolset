#!/usr/bin/env node
// build.js — the Segéd's (VRG Helper's) knowledge base: one JSON the engine answers from, offline.
//
//   node Helper/kb/build.js                write Helper/.cache/helper-kb.json + helper-kb.js (window.VRGHelperKB, for file://)
//   node Helper/kb/build.js --stdout       print the JSON
//   node Helper/kb/build.js --check        build in memory, print the counts, write nothing
//
// { "format": "vrg-helper-kb", "version": 1, built, head, historyFrom, sources, subjects[], units[], commits[], lines[] }
//
// Sources, all read-only (a missing one is listed under `sources` as false, never an error):
//   git        `git log --no-merges` of this repo: each commit's date, title and files. A file counts as work on every
//              subject whose path prefix it falls under (subjects.json `paths`, a catalog unit's `dir:`, a Mobile
//              feature's module folder).
//   subjects   Helper/kb/subjects.json, the main lines with their aliases, GO file and DECISIONS files.
//   catalog    launcher/vrg-catalog.json, every unit the VRG Asztal shows (title, type, status, level, folder).
//   mobile     the Mobile catalogue (kit-core Feature.kt): each feature's title, blurb, stage (Kész / Teszt / Terv), WP.
//   decisions  every DECISIONS.md, parsed by the Stack's own parser (Stack/lib/layers.js parseDecisionFile), so an
//              "open" question here is open in the Döntésnapló too.
//   desktop    docs/desktop/LOG.md: the Desktop's work packages ("## WP-68 … (2026-11-29, …)").
//   devlog     Stack/out/metro-data.js when it exists (on H:, after a stack build): the DevLog lines, their state,
//              next step and last session. It quotes job codes, so the knowledge base stays in Helper/.cache
//              (git-ignored) and goes to a phone only over the paired relay (docs/helper/DECISIONS.md HLP-Q3).
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..');
const OUT_DIR = path.join(REPO, 'Helper', '.cache');
const FORMAT = 'vrg-helper-kb', VERSION = 1;
const MAX_COMMITS = 600;            // kept in the knowledge base (the per-subject counts use the whole history read)
const READ_COMMITS = 5000;          // read from git

const readText = f => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return null; } };
const readJson = f => { const t = readText(f); if (t == null) return null; try { return JSON.parse(t); } catch (e) { return null; } };
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const day = iso => String(iso || '').slice(0, 10);

/* ------------------------------------------------------------------ git */
// `git log` of every branch → [{ sha, date, title, files, branch }] (newest first). branch = '' for a commit the checked-out
// branch holds, else the branch git reached it by (--source), so work on a side line (wt/technician-pack) counts and says where
// it is. `run` is injectable for the tests.
function gitLog(repo, { run = (args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }), n = READ_COMMITS } = {}) {
  let out, onHead;
  try {
    onHead = new Set(run(['rev-list', '-n', String(n), 'HEAD']).split('\n').map(x => x.trim().slice(0, 7)).filter(Boolean));
    out = run(['log', 'HEAD', '--branches', '--remotes', '--source', '--no-merges', '-n', String(n), '--date=iso-strict', '--format=%x1e%h%x1f%cI%x1f%S%x1f%s', '--name-only']);
  } catch (e) { return null; }
  const commits = [];
  for (const rec of out.split('\x1e')) {
    if (!rec.trim()) continue;
    const [head, ...rest] = rec.split('\n');
    const [sha, date, src, title] = head.split('\x1f');
    if (!sha || !date) continue;
    const branch = onHead.has(sha.slice(0, 7)) ? '' : String(src || '').replace(/^refs\/(heads|remotes)\//, '').replace(/^origin\//, '').replace(/^HEAD$/, '');
    commits.push({ sha, date, title: title || '', branch, files: rest.map(x => x.trim()).filter(Boolean).map(f => f.replace(/^"|"$/g, '')) });
  }
  // --branches walks in commit-date order; the knowledge base wants the newest by date first
  commits.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  return commits;
}
function gitHead(repo) {
  try { return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(); } catch (e) { return ''; }
}

/* ------------------------------------------------------------------ the Mobile catalogue (Feature.kt) */
const FEATURE_RE = /FeatureInfo\(\s*"([^"]+)",\s*"((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)",\s*Group\.(\w+),\s*Stage\.(\w+),\s*"([^"]*)"/g;
const STAGE = { LIVE: 'live', BETA: 'beta', PLANNED: 'planned' };
function mobileFeatures(text) {
  if (!text) return null;
  const out = []; let m;
  FEATURE_RE.lastIndex = 0;
  while ((m = FEATURE_RE.exec(text))) out.push({ id: m[1], title: m[2], blurb: m[3].replace(/\\"/g, '"'), glyph: m[4], group: m[5].toLowerCase(), stage: STAGE[m[6]] || m[6].toLowerCase(), wp: m[7] });
  return out;
}

/* ------------------------------------------------------------------ DECISIONS files */
function decisionFiles(repo) {
  const out = [];
  const walk = (dir, depth) => {
    if (depth > 3) return;
    let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const e of ents) {
      if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'Vendor' || e.name === 'go-archive') continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else if (/^DECISIONS\.md$/i.test(e.name)) out.push(path.relative(repo, p).split(path.sep).join('/'));
    }
  };
  walk(repo, 0);
  return out.sort();
}
// [{ id, title, file, line, state: 'open' | 'default' }] — answered ones are left out
function openDecisions(repo, files) {
  let parse;
  try { parse = require(path.join(repo, 'Stack', 'lib', 'layers.js')).parseDecisionFile; } catch (e) { return null; }
  const out = [];
  for (const rel of files) {
    const txt = readText(path.join(repo, rel)); if (txt == null) continue;
    let items; try { items = parse(txt, rel).items; } catch (e) { continue; }
    for (const it of items.values()) {
      if (it.answered) continue;
      out.push({ id: it.id, title: clip(it.title.replace(/^[A-Z0-9-]+\s*[—:.·-]*\s*/, ''), 140), file: rel, line: it.line, state: it.byDefault ? 'default' : 'open' });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ the Desktop's WP log */
function desktopWps(text) {
  if (!text) return null;
  const out = [];
  const re = /^##\s+(WP-\d+[a-z]?)\s+(.*?)\s*\((\d{4}-\d{2}-\d{2})[^)]*\)\s*$/gm; let m;
  while ((m = re.exec(text))) out.push({ id: m[1], title: clip(m[2], 120), date: m[3] });
  return out.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id, 'en', { numeric: true }));
}

/* ------------------------------------------------------------------ the DevLog lines (Stack/out/metro-data.js, H: only) */
function devlogLines(file) {
  const txt = readText(file); if (txt == null) return null;
  const box = { window: {} };
  try { vm.runInNewContext(txt, box, { timeout: 2000 }); } catch (e) { return null; }
  const M = box.window.METRO;
  if (!M || !Array.isArray(M.lines)) return null;
  return Array.from(M.lines).filter(l => l && !l.pseudo).map(l => ({   // copied out of the sandbox's realm
    id: String(l.id), name: clip(l.name, 100), brief: clip(l.brief, 240), status: String(l.status || ''), hu: String(l.hu || l.status || ''),
    open: !!l.open, next: clip(l.next, 240), remaining: Array.from(l.remaining || []).slice(0, 6).map(r => clip(r, 140)),
    last: l.last || '', quiet: l.quiet == null ? null : l.quiet,
  }));
}

/* ------------------------------------------------------------------ the GO file's one-line purpose */
function goPurpose(repo, file) {
  const t = readText(path.join(repo, file)); if (t == null) return null;
  const h = /^#\s+(.*)$/m.exec(t);
  return h ? clip(h[1].replace(/^GO\s+[A-Z]+\s*[—-]\s*/, ''), 160) : null;
}

/* ------------------------------------------------------------------ the build */
// Everything injectable, so the tests run on fixtures: { repo, commits, catalog, subjectsDoc, featureText, decisions, wpLog, lines, now }
function build(o = {}) {
  const repo = o.repo || REPO;
  const now = o.now || new Date();
  const sources = {};
  const subjectsDoc = o.subjectsDoc || readJson(path.join(repo, 'Helper', 'kb', 'subjects.json'));
  if (!subjectsDoc || subjectsDoc.format !== 'vrg-helper-subjects') throw new Error('Helper/kb/subjects.json is missing or not a vrg-helper-subjects file');
  const catalog = o.catalog !== undefined ? o.catalog : readJson(path.join(repo, 'launcher', 'vrg-catalog.json'));
  const features = o.featureText !== undefined ? mobileFeatures(o.featureText)
    : mobileFeatures(readText(path.join(repo, 'Mobile', 'android', 'kit-core', 'src', 'main', 'kotlin', 'hu', 'vrg', 'mobile', 'core', 'Feature.kt')));
  const commits = o.commits !== undefined ? o.commits : gitLog(repo);
  const decisions = o.decisions !== undefined ? o.decisions : openDecisions(repo, decisionFiles(repo));
  const wps = o.wpLog !== undefined ? desktopWps(o.wpLog) : desktopWps(readText(path.join(repo, 'docs', 'desktop', 'LOG.md')));
  const lines = o.lines !== undefined ? o.lines : devlogLines(path.join(repo, 'Stack', 'out', 'metro-data.js'));
  sources.git = !!commits; sources.catalog = !!catalog; sources.mobile = !!features; sources.decisions = !!decisions;
  sources.desktopLog = !!wps; sources.devlog = !!lines;

  /* subjects: the hand-written ones first, then catalog units and Mobile features that join none of them */
  const subjects = [], byId = new Map();
  const add = s => { subjects.push(s); byId.set(s.id, s); return s; };
  const joinedCatalog = new Map(), joinedMobile = new Map();
  for (const s of subjectsDoc.subjects) {
    const subj = add({ id: s.id, kind: 'line', hu: s.hu, en: s.en, aliases: [...new Set([s.hu, s.en, ...(s.aliases || [])])],
      paths: (s.paths || []).slice(), go: s.go || null, branch: s.branch || '', decisionFiles: (s.decisions || []).slice() });
    for (const c of s.catalog || []) joinedCatalog.set(c, subj.id);
    for (const m of s.mobile || []) joinedMobile.set(m, subj.id);
  }
  const units = [];
  for (const it of (catalog && catalog.items) || []) {
    const dir = ((it.from || []).find(f => /^dir:/.test(f)) || '').slice(4);
    // a unit joins a line named in subjects.json `catalog`, or the line whose folder is exactly its folder (Map/kocka stays its own)
    const byDir = dir ? subjects.find(s => s.kind === 'line' && s.paths.includes(dir + '/')) : null;
    const unit = { id: it.id, hu: (it.title && it.title.hu) || it.id, en: (it.title && it.title.en) || '', type: it.type || '', qualifier: it.qualifier || '',
      status: it.status || '', level: it.level || '', parent: it.parent || '', group: it.group || '', dir: dir || '',
      subject: joinedCatalog.get(it.id) || (byDir && !byDir.unit ? byDir.id : '') };
    units.push(unit);
    if (unit.subject) {
      const s = byId.get(unit.subject); s.status = unit.status; s.type = unit.type; s.qualifier = unit.qualifier; s.unit = unit.id;
      for (const a of [unit.hu, unit.en]) if (a && !s.aliases.includes(a)) s.aliases.push(a);
      if (dir && !s.paths.some(p => p === dir + '/')) s.paths.push(dir + '/');
    } else if (dir && !byId.has('u:' + it.id)) {
      unit.subject = 'u:' + it.id;
      add({ id: 'u:' + it.id, kind: 'unit', hu: unit.hu, en: unit.en, aliases: [...new Set([unit.hu, unit.en].filter(Boolean))], paths: [dir + '/'],
        status: unit.status, type: unit.type, qualifier: unit.qualifier, unit: it.id, go: null, decisionFiles: [] });
    }
  }
  for (const f of features || []) {
    const mod = 'Mobile/android/feature-' + f.id + '/';
    const info = { id: f.id, title: f.title, blurb: clip(f.blurb, 220), stage: f.stage, wp: f.wp };
    const joined = joinedMobile.get(f.id);
    if (joined) { const s = byId.get(joined); (s.mobile = s.mobile || []).push(info); continue; }
    const hasMod = o.featureText !== undefined || fs.existsSync(path.join(repo, mod));
    add({ id: 'm:' + f.id, kind: 'mobile', hu: f.title, en: '', aliases: [f.title, f.id], paths: hasMod ? [mod, 'docs/mobile/WP/' + f.wp + '.md'] : ['docs/mobile/WP/' + f.wp + '.md'],
      mobile: [info], parentSubject: 'mobile', go: null, decisionFiles: [] });
  }

  /* git → per subject: last work, counts; the newest commits kept whole */
  const t = now.getTime(), DAY = 864e5;
  const owners = files => {
    const ids = new Set();
    for (const f of files) for (const s of subjects) if (s.paths.some(p => f === p || f.startsWith(p))) ids.add(s.id);
    return [...ids];
  };
  const kept = [];
  for (const s of subjects) { s.last = null; s.n7 = 0; s.n30 = 0; s.nAll = 0; s.recent = []; }
  (commits || []).forEach((c, i) => {
    const ids = owners(c.files);
    const age = (t - Date.parse(c.date)) / DAY;
    for (const id of ids) {
      const s = byId.get(id);
      if (!s.last) s.last = { sha: c.sha, date: c.date, title: clip(c.title, 160), branch: c.branch || '' };
      s.nAll++; if (age <= 7) s.n7++; if (age <= 30) s.n30++;
      if (s.recent.length < 5) s.recent.push(c.sha);
    }
    if (i < MAX_COMMITS) kept.push({ sha: c.sha, date: c.date, title: clip(c.title, 200), branch: c.branch || '', subjects: ids, files: c.files.length });
  });

  /* decisions → their subject (by file) */
  const fileOwner = new Map();
  for (const s of subjects) for (const f of s.decisionFiles) fileOwner.set(f, s.id);
  for (const d of decisions || []) {
    const sid = fileOwner.get(d.file) || owners([d.file])[0] || '';
    d.subject = sid;
    if (sid) (byId.get(sid).open = byId.get(sid).open || []).push({ id: d.id, title: d.title, file: d.file, line: d.line, state: d.state });
  }

  /* the GO files' purpose; the Desktop's WPs; DevLog lines joined by name */
  for (const s of subjects) if (s.go) s.goPurpose = o.goPurpose ? o.goPurpose(s.go) : goPurpose(repo, s.go);
  if (wps && byId.has('desktop')) byId.get('desktop').wps = wps.slice(0, 12);

  const out = {
    format: FORMAT, version: VERSION, built: now.toISOString(), head: o.head !== undefined ? o.head : gitHead(repo),
    historyFrom: commits && commits.length ? day(commits[commits.length - 1].date) : '',
    sources, subjects: subjects.map(s => { delete s.decisionFiles; return s; }), units, commits: kept,
    decisions: (decisions || []).map(d => ({ id: d.id, title: d.title, file: d.file, line: d.line, state: d.state, subject: d.subject })),
    lines: lines || [],
  };
  return out;
}

function write(kb, dir = OUT_DIR) {
  fs.mkdirSync(dir, { recursive: true });
  const json = JSON.stringify(kb);
  const tmp = path.join(dir, 'helper-kb.json.tmp');
  fs.writeFileSync(tmp, json); fs.renameSync(tmp, path.join(dir, 'helper-kb.json'));
  const js = '// GENERATED by Helper/kb/build.js — the Segéd knowledge base for pages opened from file://. Local only: never commit.\n' +
    'window.VRGHelperKB = ' + json.replace(/</g, '\\u003c') + ';\n';
  fs.writeFileSync(path.join(dir, 'helper-kb.js.tmp'), js); fs.renameSync(path.join(dir, 'helper-kb.js.tmp'), path.join(dir, 'helper-kb.js'));
  return { json: path.join(dir, 'helper-kb.json'), js: path.join(dir, 'helper-kb.js'), bytes: json.length };
}

function summary(kb) {
  const s = kb.sources;
  return `subjects ${kb.subjects.length}, units ${kb.units.length}, commits ${kb.commits.length} (history from ${kb.historyFrom || '-'}), ` +
    `open decisions ${kb.decisions.filter(d => d.state === 'open').length}, DevLog lines ${kb.lines.length}; sources: ` +
    Object.keys(s).map(k => k + (s[k] ? '' : ' (none)')).join(', ');
}

module.exports = { build, write, summary, gitLog, mobileFeatures, desktopWps, devlogLines, openDecisions, decisionFiles, FORMAT, VERSION };

if (require.main === module) {
  const kb = build();
  if (process.argv.includes('--stdout')) { process.stdout.write(JSON.stringify(kb, null, 1) + '\n'); }
  else if (process.argv.includes('--check')) { console.log(summary(kb)); }
  else { const w = write(kb); console.log(summary(kb)); console.log(`wrote ${path.relative(process.cwd(), w.json)} (${Math.round(w.bytes / 1024)} KB) and helper-kb.js`); }
}
