// tools/review/push.js - puts .md files in front of the Founder on the phone (MULTI-LEVEL-CONTROL VZ-04; WP M74 Átnézés).
//
//   node tools/review/push.js <file.md> [<file.md> ...] [--kind brief|report|decision|plan|log] [--privacy client]
//                             [--prefix ejjel-2026-12-01-] [--until 11:00] [--dir <review dir>] [--json]
//   node tools/review/push.js --night [--until 11:00]                 the night's standard morning set (as push-to-phone.js)
//   node tools/review/push.js --watch <done-mark-dir> <mark-prefix> <file> ... [--until 11:00]
//       waits until a file named <mark-prefix>*.done newer than this start appears in that folder, then pushes
//
// Replaces tools/night/push-to-phone.js and keeps its command line (that file now forwards here). The old way dropped the
// files on the M12 board as attachments; now each file becomes a `vrg-review-item` v1 (tools/control/formats.js) in the
// review folder, which the phone relay lists to VRG Mobile's Átnézés (relay-review.js). No relay is needed to push: the
// folder is on this PC, and a relay started later lists what is there. --until is kept for the old command lines.
//
// The review folder: <work root>\inbox\review (H:\VRG\Full\inbox\review, next to M12's inbox\board, outside the repo so
// client material never lands in git), VRG_REVIEW_DIR or --dir overrides it. Inside: items\<id>.json + items\<id>.md,
// answers\ (the relay writes), manifests\<stamp>.json (one per push: what went, by sha), applied.json (apply.js).
//
// Rules (CTL-Q7 A, built on the recommended answer): anything internal may be pushed; a file under a client folder
// (jobs\, Shared\, inbox\board\) or marked `privacy: client` in its first lines becomes a client item, which the relay
// does not list unless pushed with --privacy client --release. A secret-looking name is refused. A file already pushed
// with the same SHA-256 is skipped (the manifests are the record). A decisions file (its name says decisions) carries
// its open Q rows as decision cards, read by the Stack's own parser (Stack/lib/layers.js parseDecisionFile).
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const formats = require('../control/formats');

const REPO = path.resolve(__dirname, '..', '..');
const MAX_BYTES = 512 * 1024;
const SECRET = /(^|[\\/])(\.env[^\\/]*|.*\.pem|.*\.key|credentials[^\\/]*\.json|\.credentials\.json|id_rsa[^\\/]*|.*secret[^\\/]*|.*token[^\\/]*)$/i;
const CLIENT_PATH = /[\\/](jobs|Shared|inbox[\\/]board)[\\/]/i;

// The main checkout, from this file's place (tools/review): a worktree's .git file names it
// (gitdir: <main>/.git/worktrees/<name>). Its parent is the work root, which holds inbox/ and night/.
function mainCheckout() {
  const dotGit = path.join(REPO, '.git');
  try {
    if (fs.statSync(dotGit).isFile()) {
      const gitdir = path.resolve(REPO, fs.readFileSync(dotGit, 'utf8').split(/\r?\n/)[0].replace(/^gitdir:\s*/, '').trim());
      return path.dirname(path.dirname(path.dirname(gitdir)));
    }
  } catch (e) { /* no .git: this folder is the checkout */ }
  return REPO;
}
const MAIN = mainCheckout();
function reviewDir(env = process.env) { return path.resolve(env.VRG_REVIEW_DIR || path.join(path.dirname(MAIN), 'inbox', 'review')); }

// --night: the standard morning set from the two night worktrees (as push-to-phone.js had it)
const OBS = path.join(MAIN, '.claude', 'worktrees', 'night-observer', 'docs', 'night-review', 'observer');
const QUAL = path.join(MAIN, '.claude', 'worktrees', 'night-quality', 'docs', 'night-review', 'quality');
const NIGHT_FILES = [path.join(OBS, '99-MORNING.md'), path.join(OBS, '99-META-PROTOCOLS.md'),
  path.join(QUAL, '00-SUMMARY.md'), path.join(QUAL, 'DK-driverkit.md')];

const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const pad = n => String(n).padStart(2, '0');
const stamp = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\.md$/, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'doc';
const plain = s => String(s).replace(/\*\*/g, '').replace(/`/g, '').replace(/\s+/g, ' ').trim();

function kindOf(name, decisions) {
  if (decisions.length) return 'decision';
  if (/summary|morning|osszefoglal|reggel|brief/i.test(name)) return 'brief';
  if (/plan|terv/i.test(name)) return 'plan';
  if (/log|naplo/i.test(name)) return 'log';
  return 'report';
}

function titleOf(md, file) {
  const h = /^#\s+(.+)$/m.exec(md);
  return plain(h ? h[1] : path.basename(file)).slice(0, 200);
}

/** The options of one Q row: a table row under a header with A/B/C columns, or "A) … B) …" in its text. */
function optionsOf(lines, it) {
  const row = lines[it.line - 1];
  const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
  if (/^\s*\|/.test(row)) {
    let h = it.line - 2;
    while (h > 0 && /^\s*\|/.test(lines[h - 1])) h--;       // the first line of this table
    const head = cells(lines[h]).map(c => plain(c));
    const own = cells(row);
    const cols = head.map((c, i) => [c, i]).filter(([c]) => /^[A-F]$/.test(c));
    if (cols.length >= 2) {
      const qi = cols[0][1] - 1;
      const question = plain(own[qi] || it.title).slice(0, 600);
      let opts = cols.map(([key, i]) => ({ key, raw: own[i] || '' }));
      const filled = opts.filter(o => plain(o.raw) && !/^[—–-]$/.test(plain(o.raw)));    // an empty or "—" cell is no option
      if (filled.length >= 2) opts = filled;
      let def = opts.find(o => /recommended|ajánlott/i.test(o.raw)) || opts.find(o => /^\*\*/.test(o.raw)) || opts[0];
      return { question, options: opts.map(o => Object.assign({ key: o.key, text: plain(o.raw).slice(0, 400) }, o === def ? { default: true } : {})) };
    }
  }
  const text = plain(it.block.split(/\r?\n/).join(' '));
  const parts = [...text.matchAll(/(?:^|\s)\(?([A-F])[).:]\s+(.+?)(?=\s+\(?[A-F][).:]\s|$)/g)];
  const question = plain(it.title.replace(/^[A-Za-z0-9-]+\s*[·:—-]?\s*/, '')).slice(0, 600) || it.id;
  if (parts.length >= 2) {
    const opts = parts.map(m => ({ key: m[1], text: m[2].slice(0, 400) }));
    const def = opts.find(o => /recommended|ajánlott/i.test(o.text)) || opts[0];
    def.default = true;
    return { question, options: opts };
  }
  return { question, options: ['A', 'B', 'C'].map(k => Object.assign({ key: k, text: '' }, k === 'A' ? { default: true } : {})) };
}

/** The open Q rows of a decisions file, as decision cards. */
function decisionsOf(md, rel) {
  if (!/decisions/i.test(path.basename(rel))) return [];
  const L = require('../../Stack/lib/layers');
  const P = L.parseDecisionFile(md, rel);
  const out = [];
  for (const it of P.items.values()) {
    if (it.answered || out.length >= 40) continue;
    const o = optionsOf(P.lines, it);
    out.push({ id: it.id, question: o.question, options: o.options, file: rel, line: it.line });
  }
  return out;
}

function relOf(abs, root = REPO) {
  const r = path.relative(root, abs);
  return r && !r.startsWith('..') && !path.isAbsolute(r) ? r.replace(/\\/g, '/') : null;
}

function readJson(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } }
function writeJson(f, o) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(o, null, 2) + '\n'); fs.renameSync(tmp, f);
}

/** Every sha already pushed: from the manifests, and from the items themselves (a manifest may be lost). */
function pushedShas(dir) {
  const seen = new Map();
  const mdir = path.join(dir, 'manifests');
  for (const n of (fs.existsSync(mdir) ? fs.readdirSync(mdir) : []).filter(n => n.endsWith('.json'))) {
    const m = readJson(path.join(mdir, n));
    if (m && formats.validate(m, 'vrg-push-manifest').ok) for (const x of m.items) seen.set(x.sha256, x.id);
  }
  const idir = path.join(dir, 'items');
  for (const n of (fs.existsSync(idir) ? fs.readdirSync(idir) : []).filter(n => n.endsWith('.json'))) {
    const it = readJson(path.join(idir, n));
    if (it && it.body && it.body.sha256) seen.set(it.body.sha256, it.id);
  }
  return seen;
}

/**
 * Makes one review item of one .md file. opts: dir, kind, privacy ('client' to mark it), release (a client item listed
 * anyway), prefix (title prefix), from, now (Date), seen (a pushedShas map to share across files), root (the checkout the
 * file belongs to, when it is not this one: the decision rows name their file relative to it, for apply.js --repo).
 * -> { ok, id, sha256, skipped?, reason? }
 */
function pushFile(file, opts = {}) {
  const abs = path.resolve(file);
  const dir = opts.dir || reviewDir();
  if (!/\.md$/i.test(abs)) return { ok: false, reason: 'csak .md: ' + path.basename(abs) };
  if (SECRET.test(abs)) return { ok: false, reason: 'titoknak látszó név, nem megy telefonra: ' + path.basename(abs) };
  let buf;
  try { buf = fs.readFileSync(abs); } catch (e) { return { ok: false, reason: 'nincs meg: ' + abs }; }
  if (buf.length > MAX_BYTES) return { ok: false, reason: `túl nagy (${Math.round(buf.length / 1024)} KB > 512 KB): ` + path.basename(abs) };
  const sha = sha256(buf);
  const seen = opts.seen || pushedShas(dir);
  if (seen.has(sha)) return { ok: true, skipped: true, id: seen.get(sha), sha256: sha };
  const md = buf.toString('utf8');
  const rel = relOf(abs, opts.root ? path.resolve(opts.root) : REPO);
  const decisions = decisionsOf(md, rel || path.basename(abs));
  const now = opts.now || new Date();
  const id = `ri-${stamp(now)}-${slug(path.basename(abs))}-${sha.slice(0, 6)}`;
  const marked = /^\s*(?:<!--\s*)?privacy:\s*client\b/im.test(md.split(/\r?\n/).slice(0, 8).join('\n'));
  const client = opts.privacy === 'client' || marked || CLIENT_PATH.test(abs);
  const item = {
    format: 'vrg-review-item', version: 1, id,
    kind: opts.kind || kindOf(path.basename(abs), decisions),
    title: ((opts.prefix ? opts.prefix : '') + titleOf(md, abs)).slice(0, 200),
    source: { repo: rel ? 'planner' : 'file', path: rel || path.basename(abs) },
    body: { file: `items/${id}.md`, sha256: sha, bytes: buf.length },
    decisions,
    from: opts.from || 'push', at: now.toISOString(), privacy: client ? 'client' : 'internal',
  };
  if (client && opts.release) item.release = true;
  const v = formats.validate(item, 'vrg-review-item');
  if (!v.ok) return { ok: false, reason: 'hibás tétel: ' + v.errors.join('; ') };
  fs.mkdirSync(path.join(dir, 'items'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'items', id + '.md'), buf);
  writeJson(path.join(dir, 'items', id + '.json'), item);
  seen.set(sha, id);
  return { ok: true, id, sha256: sha, privacy: item.privacy, decisions: decisions.length, kind: item.kind };
}

/** Pushes a list; writes one manifest for what went. -> { ok, results, manifest } */
function pushAll(files, opts = {}) {
  const dir = opts.dir || reviewDir();
  const seen = pushedShas(dir);
  const now = opts.now || new Date();
  const results = files.map(f => Object.assign({ file: f }, pushFile(f, Object.assign({}, opts, { dir, seen, now }))));
  const went = results.filter(r => r.ok && !r.skipped);
  let manifest = null;
  if (went.length) {
    manifest = { format: 'vrg-push-manifest', version: 1, target: 'review', at: now.toISOString(), from: opts.from || 'push',
      items: went.map(r => ({ id: r.id, sha256: r.sha256 })) };
    let name = stamp(now), n = 1;
    while (fs.existsSync(path.join(dir, 'manifests', name + '.json'))) name = stamp(now) + '-' + (++n);
    writeJson(path.join(dir, 'manifests', name + '.json'), manifest);
  }
  return { ok: results.every(r => r.ok), results, manifest };
}

function parseArgs(argv) {
  const o = { files: [], prefix: '', until: '11:00', watch: null, kind: null, privacy: null, release: false, dir: null, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--prefix') o.prefix = argv[++i];
    else if (a === '--until') o.until = argv[++i];
    else if (a === '--watch') o.watch = { dir: argv[++i], prefix: argv[++i] };
    else if (a === '--kind') o.kind = argv[++i];
    else if (a === '--privacy') o.privacy = argv[++i];
    else if (a === '--release') o.release = true;
    else if (a === '--dir') o.dir = path.resolve(argv[++i]);
    else if (a === '--json') o.json = true;
    else if (a === '--night') {
      o.files.push(...NIGHT_FILES);
      if (!o.prefix) { const d = new Date(); o.prefix = `Éjjel ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} · `; }
    }
    else o.files.push(a);
  }
  if (o.kind && !formats.KINDS.includes(o.kind)) throw new Error('--kind: ' + formats.KINDS.join('|'));
  return o;
}

function untilTime(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  const t = new Date(); t.setHours(h || 0, m || 0, 0, 0);
  if (t <= new Date()) t.setDate(t.getDate() + 1);
  return t;
}
const log = s => console.log(new Date().toTimeString().slice(0, 8) + '  ' + s);
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main(argv) {
  let o;
  try { o = parseArgs(argv); } catch (e) { console.error(e.message); return 2; }
  if (!o.files.length) { console.error('usage: node tools/review/push.js <file.md> ... | --night  (see the header)'); return 2; }
  if (o.watch) {
    const started = Date.now(), deadline = untilTime(o.until);
    log('watching ' + o.watch.dir + ' for ' + o.watch.prefix + '*.done');
    for (;;) {
      let hit = false;
      try {
        hit = fs.readdirSync(o.watch.dir).some(n => n.startsWith(o.watch.prefix) && n.endsWith('.done') &&
          fs.statSync(path.join(o.watch.dir, n)).mtimeMs > started);
      } catch (e) { /* the folder appears with the first done mark */ }
      if (hit) break;
      if (new Date() >= deadline) { log('no done mark before ' + o.until + '; pushing what exists'); break; }
      await sleep(60 * 1000);
    }
  }
  const existing = o.files.filter(f => fs.existsSync(f));
  for (const f of o.files) if (!fs.existsSync(f)) log('missing, skipped: ' + f);
  const r = pushAll(existing, { dir: o.dir || undefined, kind: o.kind, privacy: o.privacy, release: o.release, prefix: o.prefix });
  if (o.json) console.log(JSON.stringify(r, null, 2));
  else {
    for (const x of r.results) {
      const name = path.basename(x.file);
      if (!x.ok) log('refused: ' + x.reason);
      else if (x.skipped) log('already pushed: ' + name);
      else log(`pushed: ${name} -> ${x.id}` + (x.decisions ? `  (${x.decisions} decisions)` : '') + (x.privacy === 'client' ? '  [client: held]' : ''));
    }
    log('review folder: ' + (o.dir || reviewDir()));
  }
  return r.ok ? 0 : 1;
}

if (require.main === module) main(process.argv.slice(2)).then(c => process.exit(c));

module.exports = { pushFile, pushAll, pushedShas, reviewDir, decisionsOf, optionsOf, parseArgs, main, MAX_BYTES, SECRET, MAIN, OBS, QUAL };
