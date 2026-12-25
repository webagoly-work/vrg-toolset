// map.js - the living console's map (P1): every work folder as an island, laid out exactly as Kodvaros lays out a repo.
//
// The islands are START's work set (launcher/vrg-menu.json): the git repos in `repos` and the work folders in
// `backup.folders` under `backup.from`; a folder missing on this machine is left out. A repo is read by Kodvaros's own
// scanner (CodeCity/scan.js: every file that ever existed, so nothing moves) and laid out by Kodvaros's own squarified
// treemap (CodeCity/src/01-data.js cityModel + 02-layout.js layoutCity, run here in a vm), so a district sits where it
// sits in the 3D city. A plain folder is walked (sizes stand in for line counts) and laid out by the same code. One more
// island, "Egyeb", takes whatever lies outside the work set (another drive, ~/.claude, a C: project).
//
// Version 2 adds each island's import links (P4). Everything is normalised to the island's unit square; core.js fits the islands into whatever screen it draws on.
// The map is cached in ~/.vrg-living/map.json (a repo scan takes ~30 s) and rebuilt in the background when older than
// 12 hours. On this PC only: `roots` (the real paths) never leave it; the phone gets names, rectangles and ground types.
//
//   node tools/living/map.js            build the map now and print a summary
//   node tools/living/map.js --where <path>   show where a path lands
// Our own code (the layout is Kodvaros's, same repo). ASCII source.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { execFileSync, execFile } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..');
const FULL = path.dirname(REPO);
const VRG = path.dirname(FULL);
const CACHE_DIR = path.join(os.homedir(), '.vrg-living');
const CACHE = path.join(CACHE_DIR, 'map.json');
const FORMAT = 'vrg-living-map';
const MAX_AGE = 12 * 3600 * 1000;
const EXCLUDE = new Set(['node_modules', '__pycache__', '.pio', '.cache', '.venv', '.git', '.gradle', 'build', '.idea',
  'Intermediate', 'Saved', 'DerivedDataCache', 'Binaries', '.vs', '.claude']);   // Unreal and IDE caches; .claude holds worktrees

// ---- ground types: c code, d docs, t tests, g generated, x data/other ----
const CODE_EXT = new Set(['js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'kt', 'kts', 'java', 'py', 'go', 'rs', 'c', 'h', 'cpp', 'hpp', 'cc', 'cs',
  'php', 'rb', 'sh', 'cmd', 'bat', 'ps1', 'psm1', 'ino', 'vue', 'svelte', 'dart', 'lua', 'html', 'htm', 'css', 'scss', 'sql', 'gradle']);
const DOC_EXT = new Set(['md', 'txt', 'rst', 'adoc', 'pdf', 'docx', 'odt']);
function classOf(p) {
  const s = p.toLowerCase();
  if (/(^|\/)(dist|out|vendor|generated|\.next|coverage)\//.test(s) || /\.min\.(js|css)$/.test(s)) return 'g';
  if (/(^|\/)(tests?|spec|__tests__|e2e)\//.test(s) || /[.-](test|spec)\.[a-z]+$/.test(s) || /(^|\/)spec-[^/]+\.js$/.test(s)) return 't';
  const ext = (s.match(/\.([a-z0-9]+)$/) || [])[1] || '';
  if (DOC_EXT.has(ext)) return 'd';
  if (CODE_EXT.has(ext)) return 'c';
  return 'x';
}

// ---- Kodvaros's layout, run in a sandbox ----
let LAYOUT = null;
function kodvaros() {
  if (LAYOUT) return LAYOUT;
  const ctx = vm.createContext({ Math, Map, Set, console, Array, Object, Number, String, Infinity });
  for (const f of ['01-data.js', '02-layout.js']) vm.runInContext(fs.readFileSync(path.join(REPO, 'CodeCity', 'src', f), 'utf8'), ctx, { filename: f });
  LAYOUT = (city) => { ctx.city = city; vm.runInContext('var __M = cityModel(city); layoutCity(__M);', ctx); return ctx.__M; };
  return LAYOUT;
}

// ---- the work set from START's registry ----
function workRoots() {
  const menu = JSON.parse(fs.readFileSync(path.join(REPO, 'launcher', 'vrg-menu.json'), 'utf8'));
  const tok = (s) => String(s).replace(/\{repo\}/g, REPO).replace(/\{full\}/g, FULL).replace(/\{vrg\}/g, VRG).replace(/\{appdata\}/g, () => process.env.APPDATA || '{appdata}');
  const out = [];
  const seen = new Set();
  const add = (name, p, git) => { const r = path.resolve(tok(p)); if (seen.has(r.toLowerCase()) || !fs.existsSync(r)) return; seen.add(r.toLowerCase()); out.push({ name, path: r, git }); };
  for (const r of menu.repos || []) add(r.name, r.path, true);
  const b = menu.backup || {};
  // a folder is a name under 'from', or { name, path }: one that lives elsewhere (as in launcher/backup.ps1)
  for (const f of b.folders || []) typeof f === 'string' ? add(f, path.join(tok(b.from || '{full}'), f), false) : add(f.name, f.path, false);
  for (const r of out) if (r.git && !fs.existsSync(path.join(r.path, '.git'))) r.git = false;
  return out;
}

// the folders Claude sessions worked in lately (transcripts of the last 14 days) that lie outside the work set: each gets
// an island of its own (walked as a plain folder), so a Nooro or C:\\VRG session has its own place instead of Egyeb
function sessionRoots(work) {
  const base = path.join(os.homedir(), '.claude', 'projects');
  const out = [], seen = new Set(work.map((r) => r.path.toLowerCase()));
  const inside = (p) => [...seen].some((r) => p === r || p.startsWith(r + path.sep));
  const alias = substAliases();
  let dirs = []; try { dirs = fs.readdirSync(base); } catch (e) { return out; }
  for (const d of dirs) {
    let newest = null;
    try { for (const f of fs.readdirSync(path.join(base, d))) if (f.endsWith('.jsonl')) { const st = fs.statSync(path.join(base, d, f)); if (!newest || st.mtimeMs > newest.t) newest = { f, t: st.mtimeMs }; } } catch (e) { continue; }
    if (!newest || Date.now() - newest.t > 14 * 86400000) continue;
    let head = ''; try { const fd = fs.openSync(path.join(base, d, newest.f), 'r'); const b = Buffer.alloc(65536); head = b.toString('utf8', 0, fs.readSync(fd, b, 0, b.length, 0)); fs.closeSync(fd); } catch (e) { continue; }
    const m = /"cwd":"((?:[^"\\]|\\.)*)"/.exec(head); if (!m) continue;
    let cwd = JSON.parse('"' + m[1] + '"');
    if (/^\/[a-z]\//i.test(cwd)) cwd = cwd[1] + ':' + cwd.slice(2);
    cwd = path.resolve(cwd.replace(/[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$/, ''));
    for (const [drive, target] of alias) { const t = target.replace(/\//g, path.sep); if (cwd.toLowerCase() === t || cwd.toLowerCase().startsWith(t + path.sep)) cwd = drive.toUpperCase() + cwd.slice(t.length); }   // subst: C:\\VRG-H\\x is H:\\x
    const k = cwd.toLowerCase();
    if (inside(k) || k === os.homedir().toLowerCase() || /^[a-z]:\\?$/i.test(cwd) || !fs.existsSync(cwd)) continue;
    seen.add(k); out.push({ name: path.basename(cwd), path: cwd, git: false, session: true });
  }
  return out;
}

// a plain folder as a Kodvaros city: sizes stand in for line counts
function folderCity(root, name) {
  const files = [];
  const walk = (dir, rel, depth) => {
    if (files.length >= 6000 || depth > 10) return;
    let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const e of ents) {
      if (files.length >= 6000) return;
      const p = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) { if (!EXCLUDE.has(e.name)) walk(path.join(dir, e.name), p, depth + 1); continue; }
      if (!e.isFile()) continue;
      let size = 0; try { size = fs.statSync(path.join(dir, e.name)).size; } catch (x) { continue; }
      // a text file weighs its lines (~40 bytes each, at most 3000), anything else a little (at most 100): binaries and
      // archives would otherwise outweigh every repo
      const text = /^[cdt]$/.test(classOf(p));
      const loc = Math.max(1, Math.min(text ? 3000 : 100, Math.round(size / (text ? 40 : 2000))));
      files.push({ p, lang: 'Other', loc, maxLoc: loc });
    }
  };
  walk(root, '', 0);
  return { repo: { name }, files };
}

function gitCity(root) {
  return new Promise((resolve, reject) => {
    const out = path.join(CACHE_DIR, 'scan-' + path.basename(root).replace(/[^\w.-]/g, '_') + '.city.json');
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    execFile(process.execPath, [path.join(REPO, 'CodeCity', 'scan.js'), root, '--out', out], { maxBuffer: 1 << 26, windowsHide: true, timeout: 300000 }, (err) => {
      if (err) return reject(err);
      try { resolve(JSON.parse(fs.readFileSync(out, 'utf8'))); } catch (e) { reject(e); }
    });
  });
}

const r4 = (n) => Math.round(n * 10000) / 10000;

// one island from a laid-out Kodvaros model: districts to depth 3 (with their main ground type) and every live building
function island(model, meta) {
  const side = model.side, x0 = -side / 2;
  const norm = (r) => [r4((r.x - x0) / side), r4((r.z - x0) / side), r4(r.w / side), r4(r.h / side)];
  const dirs = [], files = [], index = {};
  const walk = (d) => {
    const tally = {};
    for (const f of d.files) {
      if (f.gone || !f.rect) continue;
      const cls = classOf(f.p);
      tally[cls] = (tally[cls] || 0) + (f.w || 1);
      index[f.p.toLowerCase()] = files.length;
      files.push(norm(f.rect).concat(cls));
    }
    for (const c of d.dirs.values()) { const t = walk(c); for (const k in t) tally[k] = (tally[k] || 0) + t[k]; }
    if (d.depth >= 1 && d.depth <= 3 && d.rect) {
      const t = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
      dirs.push({ p: d.path, d: d.depth, r: norm(d.rect), t: t ? t[0] : 'x' });
    }
    return tally;
  };
  walk(model.root);
  const dirIndex = {}; dirs.forEach((d, k) => { dirIndex[d.p.toLowerCase()] = k; });
  return Object.assign({ w: Math.max(1, model.root.inner || 1), dirs, files, index, dirIndex }, meta);
}

// P4: the import links Kodvaros's scanner found (files[].imp: relative imports, script tags, markdown links), as pairs of
// building indices [importer, imported]; at most 6000 an island
function links(city, isl) {
  const out = [];
  for (const cf of city.files) {
    if (!cf.imp || cf.gone) continue;
    const a = isl.index[cf.p.toLowerCase()]; if (a == null) continue;
    for (const j of cf.imp) { const t = city.files[j]; const b = t && !t.gone ? isl.index[t.p.toLowerCase()] : null; if (b != null && b !== a) out.push([a, b]); }
    if (out.length >= 6000) break;
  }
  return out;
}

async function buildMap(log) {
  const L = kodvaros();
  const islands = [];
  const work = workRoots();
  for (const r of work.concat(sessionRoots(work))) {
    const t = Date.now();
    let city;
    try { city = r.git ? await gitCity(r.path) : folderCity(r.path, r.name); }
    catch (e) { if (log) log(`map: ${r.name} skipped (${e.message.split('\n')[0]})`); continue; }
    if (!city.files.length) continue;
    const model = L(city);
    const name = r.git ? path.basename(r.path) : r.name;                     // a repo by its folder name (its top folders are districts)
    const isl = island(model, { id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, kind: r.git ? 'repo' : r.session ? 'session' : 'folder', root: r.path });
    isl.links = links(city, isl);
    islands.push(isl);
    if (log) log(`map: ${r.name} ${city.files.length} files, ${Date.now() - t} ms`);
  }
  islands.push({ id: 'egyeb', name: 'Egy\u00e9b', kind: 'other', root: null, w: 0, dirs: [], files: [], index: {}, dirIndex: {} });
  const map = { format: FORMAT, version: 2, built: new Date().toISOString(), islands };
  try { fs.mkdirSync(CACHE_DIR, { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify(map)); } catch (e) { /* in memory only */ }
  return map;
}

function loadCached() {
  try {
    const m = JSON.parse(fs.readFileSync(CACHE, 'utf8'));
    if (m.format !== FORMAT || m.version !== 2 || !Array.isArray(m.islands)) return null;
    return m;
  } catch (e) { return null; }
}
const stale = (m) => !m || Date.now() - Date.parse(m.built || 0) > MAX_AGE;

// what the phone gets: no real paths; with labels off, no names either
function forPhone(map, labels) {
  return {
    format: FORMAT, version: 2, built: map.built,
    islands: map.islands.map((s, k) => ({ name: labels ? s.name : '', kind: s.kind, w: s.w,
      dirs: s.dirs.map((d) => ({ p: labels ? d.p : '', d: d.d, r: d.r, t: d.t })), files: s.files, links: s.links || [] })),
  };
}

// ---- where a path lands: {i: island, u, v} in the island's unit square ----
function substAliases() {
  if (process.platform !== 'win32') return [];
  try {
    return execFileSync('subst', [], { encoding: 'utf8', windowsHide: true }).split(/\r?\n/).map((l) => /^([A-Z]):\\: => (.+)$/i.exec(l.trim()))
      .filter(Boolean).map((m) => [m[1].toLowerCase() + ':', m[2].replace(/\\/g, '/').replace(/\/$/, '').toLowerCase()]);
  } catch (e) { return []; }
}
const hash = (s) => { s = String(s); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

function createLocator(map) {
  const alias = substAliases();
  const canon = (p) => {
    let s = String(p || '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
    if (/^\/[a-z]\//.test(s)) s = s[1] + ':' + s.slice(2);                    // /h/VRG -> h:/VRG (Git Bash)
    for (const [drive, target] of alias) if (s === target || s.startsWith(target + '/')) s = drive + s.slice(target.length);
    return s.replace(/\/\.claude\/worktrees\/[^/]+(?=\/|$)/, '');            // a worktree is its repo
  };
  const roots = map.islands.map((s, i) => ({ i, root: s.root ? canon(s.root) : null })).filter((r) => r.root).sort((a, b) => b.root.length - a.root.length);
  const other = map.islands.length - 1;
  const inRect = (r, h, margin) => [r4(r[0] + r[2] * (margin + (h % 997) / 997 * (1 - 2 * margin))), r4(r[1] + r[3] * (margin + ((h >>> 10) % 991) / 991 * (1 - 2 * margin)))];
  return function locate(where) {
    if (!where) return null;
    const s = canon(where);
    const h = hash(s);
    const hit = roots.find((r) => s === r.root || s.startsWith(r.root + '/'));
    if (!hit) { const [u, v] = inRect([0, 0, 1, 1], h, 0.1); return { i: other, u, v }; }
    const isl = map.islands[hit.i];
    const rel = s.slice(hit.root.length + 1);
    if (rel && isl.index[rel] != null) { const [u, v] = inRect(isl.files[isl.index[rel]], h, 0.3); return { i: hit.i, u, v, f: isl.index[rel] }; }
    for (let p = rel; p; p = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '') {
      if (isl.dirIndex[p] != null) { const [u, v] = inRect(isl.dirs[isl.dirIndex[p]].r, h, 0.15); return { i: hit.i, u, v }; }
    }
    const [u, v] = inRect([0, 0, 1, 1], h, 0.1);
    return { i: hit.i, u, v };
  };
}

// index fields are rebuilt after loading from the cache (they are not sent anywhere)
function hydrate(map) {
  for (const s of map.islands) {
    if (!s.index) { s.index = {}; }
    if (!s.dirIndex) { s.dirIndex = {}; s.dirs.forEach((d, k) => { s.dirIndex[d.p.toLowerCase()] = k; }); }
  }
  return map;
}

module.exports = { sessionRoots, buildMap, loadCached, stale, forPhone, createLocator, hydrate, workRoots, classOf, CACHE };

if (require.main === module) {
  const a = process.argv.slice(2);
  const wi = a.indexOf('--where');
  (async () => {
    const map = wi >= 0 && loadCached() ? hydrate(loadCached()) : await buildMap((m) => console.log(m));
    if (wi >= 0) { console.log(JSON.stringify(createLocator(map)(a[wi + 1]))); return; }
    for (const s of map.islands) console.log(`${s.name.padEnd(22)} ${s.kind.padEnd(7)} weight ${Math.round(s.w)}  districts ${s.dirs.length}  buildings ${s.files.length}`);
    console.log('cached in ' + CACHE);
  })().catch((e) => { console.error(e); process.exit(1); });
}
