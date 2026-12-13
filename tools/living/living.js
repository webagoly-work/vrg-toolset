#!/usr/bin/env node
// living.js - the living console. A read-only watcher that draws an energy-gated cyclic cellular automaton
// in the terminal. Cells are fed by what running processes write to disk:
//   - every Claude Code transcript under ~/.claude/projects (interactive sessions, claude -p night parts, subagents):
//     a tool call, an edit, an error, plain text;
//   - git reflogs (.git/logs/HEAD of the repo and of each worktree): commits, checkouts, merges;
//   - night driver logs (tools/driver/state/*/logs/*/driver.log): part start / ok / FAIL / limit / network wait.
// The rule is almost nothing: a cell with energy advances its colour state when a neighbour is one state ahead
// (Griffeath's cyclic CA) and energy spreads and leaks away. Events pour energy in where they land (the same file
// lands on the same spot), so a working session swirls, a stalled one freezes, a dead one fades to black;
// commits bloom, failures scar red.
// Order on top (P1 + P2): the picture is a map. Every work folder (START's registry) and every folder a recent session
// worked in is an island, laid out like Kodvaros (tools/living/map.js); events land on the file they touch. The ground
// type (code, docs, tests, generated, data) sets the rules' parameters, folder walls hold life in, and each event kind
// stamps its own sign; a passed part, a commit or a start plants a Game-of-Life pattern that stays (core.js). The
// footer's second row is the legend, in Hungarian.
//
//   node tools/living/living.js                    live, Ctrl+C to quit
//   node tools/living/living.js --replay 00:30     replay tonight from 00:30 (local time), --speed 60 (default)
//   node tools/living/living.js --frames 40 --ascii --replay 00:30 --speed 600   test: print the last frame as text
//   node tools/living/living.js --serve [8822]     also stream to a phone on the same Wi-Fi (prints the link; --headless:
//                                                  no terminal picture, --no-labels: no source names, --token <t>,
//                                                  --bind 127.0.0.1: this PC only, for a tunnel; docs/living/PHONE-STREAM.md)
//                                                  /chronicle: the devline chronicle as a page (chronicle.html; this PC needs no token)
//   options: --window 120 (minutes a transcript stays watched), --repo <path> (extra repos), --fps 10, --ascii, --braille (key b), --gource <file> / --gource-export <file> (Gource log),
//            --off map,terrain,signs,life,walkers,channels,pulses,sediment,outline,captions,seismo,labels,ripples,effects,combo,seed,growth
//            (start with these switched off; keys 1-9, 0, s, n, r, e, m, k, f switch them while it runs, the footer's switches
//            row shows them; g cycles the code seed's rendering),
//            --record [file] (every frame into a recording; a name ending in .gz is compressed, --record-max 300 MB;
//            without a name: <Full>\night\living\<date>_<time>.rec.gz), --play [file] (replay one, by default the newest
//            there: space pause, + / - speed, r from the start, q quit; --speed 4 to start faster; with --serve the
//            phone plays it too, --headless: the phone only; the status bands follow it, see strip.js),
//            --seed-render text|half|braille (the code seed's rendering, switch k, key g cycles it),
//            --no-captions (start with captions off; the c key toggles them), --no-outline (no file outline; key v), --no-map (the plain field, no islands), --rebuild-map (rescan now; the map is cached in ~/.vrg-living)
// Reads only. Source is ASCII; block characters are written as \u escapes and only to a VT-capable terminal.
'use strict';
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');
const os = require('os');

const REPO = path.resolve(__dirname, '..', '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const optAll = (k) => argv.reduce((a, v, i) => (v === '--' + k && argv[i + 1] ? a.concat(argv[i + 1]) : a), []);

const FPS = +opt('fps', 10);
const SPEED = +opt('speed', 60);
const WINDOW_MIN = +opt('window', 120);
const FRAMES = +opt('frames', 0);
const ASCII = !!opt('ascii', false) || process.env.VRG_ASCII === '1' || (!FRAMES && !process.stdout.isTTY);
const REPLAY = opt('replay', null);

// ---------- clock ----------
function parseSince(s) {
  if (/^\d{1,2}:\d{2}$/.test(s)) { const [h, m] = s.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); if (d > Date.now()) d.setDate(d.getDate() - 1); return d.getTime(); }
  return Date.parse(s);
}
const T0real = Date.now();
const T0sim = REPLAY ? parseSince(REPLAY) : T0real;
const now = () => REPLAY ? T0sim + (Date.now() - T0real) * SPEED : Date.now();
// in --frames mode the clock follows the frame count, not the wall clock
let frameNo = 0;
const simNow = () => FRAMES ? T0sim + frameNo * (1000 / FPS) * (REPLAY ? SPEED : 1) : now();

// ---------- sources ----------
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const laneKey = (p) => String(p || '?').replace(/\\/g, '/').toLowerCase().split('/').filter(Boolean).slice(-2).join('/');

const lanes = new Map();      // key -> { key, label, hue, last, lastKind, count, meter }
function lane(key, label) {
  let l = lanes.get(key);
  if (!l) { l = { key, label: label || key, hue: (hash(key) % 360), last: 0, lastKind: '', count: 0 }; lanes.set(key, l); }
  return l;
}

const queue = [];             // events with t (ms), lane, kind, spot
// where: the file or folder the event is about (a file for an edit or a read, the working folder otherwise): it decides
// where the event lands on the map (map.js createLocator)
// extra: { needle } the new text of an edit, { line } where a read starts (the file outline finds the function by them)
function emit(t, laneK, label, kind, spot, where, extra) { queue.push(Object.assign({ t, lane: lane(laneK, label), kind, spot: spot || '', where: where || '' }, extra)); }

const tails = new Map();      // file -> { pos, parse, partial }
function tailFile(file, parse, fromStart) {
  let st; try { st = fs.statSync(file); } catch (e) { return; }
  let tf = tails.get(file);
  if (!tf) { tf = { pos: fromStart ? 0 : Math.max(0, st.size - 256 * 1024), parse, partial: '', skipFirst: !fromStart && st.size > 256 * 1024 }; tails.set(file, tf); }
  if (st.size < tf.pos) tf.pos = 0;
  if (st.size === tf.pos) return;
  const fd = fs.openSync(file, 'r');
  try {
    const len = Math.min(st.size - tf.pos, 8 * 1024 * 1024);
    const buf = Buffer.alloc(len); fs.readSync(fd, buf, 0, len, tf.pos); tf.pos += len;
    const lines = (tf.partial + buf.toString('utf8')).split('\n'); tf.partial = lines.pop();
    if (tf.skipFirst) { lines.shift(); tf.skipFirst = false; }
    for (const ln of lines) if (ln.trim()) { try { tf.parse(ln, file); } catch (e) { /* a torn line: skip */ } }
  } finally { fs.closeSync(fd); }
}

// Claude transcript / stream-json line
function parseClaude(ln, file) {
  if (ln.length > 400000) return;
  const j = JSON.parse(ln);
  const t = Date.parse(j.timestamp || '') || null;
  if (!t) return;
  const key = laneKey(j.cwd || path.dirname(file));
  const label = (j.cwd ? laneKey(j.cwd) : path.basename(path.dirname(file))).split('/').pop();
  const content = j.message && Array.isArray(j.message.content) ? j.message.content : [];
  if (j.type === 'assistant') {
    // the meter (after Freehand): context size of the latest turn and output tokens so far, per lane
    const u = j.message && j.message.usage;
    if (u) {
      const l = lane(key, label);
      if (!l.first || t < l.first) l.first = t;
      if (!l.meterT || t >= l.meterT) { l.meterT = t; l.ctx = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); }
      const mid = j.message.id || j.uuid; if (mid !== l.lastMsg) { l.lastMsg = mid; l.out = (l.out || 0) + (u.output_tokens || 0); }
    }
    for (const c of content) {
      if (c.type === 'tool_use') {
        const n = c.name || ''; const inp = c.input || {};
        const fp = inp.file_path || inp.path || inp.notebook_path || '';
        if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(n)) emit(t, key, label, 'edit', fp, fp || j.cwd, { needle: String(inp.new_string || (inp.edits && inp.edits[0] && inp.edits[0].new_string) || inp.content || '').slice(0, 2000) });
        else if (/^(Bash|PowerShell)$/.test(n)) emit(t, key, label, /git\s+commit/.test(inp.command || '') ? 'commit' : 'cmd', String(inp.command || '').slice(0, 40), j.cwd);
        else if (/^(Read|Grep|Glob)$/.test(n)) emit(t, key, label, 'read', fp || inp.pattern || '', fp || j.cwd, { line: +inp.offset || 0 });
        else if (/^(Agent|Task)$/.test(n)) emit(t, key, label, 'spawn', inp.description || '', j.cwd);
        else emit(t, key, label, 'tool', n, j.cwd);
      } else if (c.type === 'text' && c.text) emit(t, key, label, 'text', '', j.cwd);
      else if (c.type === 'thinking') emit(t, key, label, 'think', '', j.cwd);
    }
  } else if (j.type === 'user') {
    for (const c of content) if (c.type === 'tool_result' && c.is_error) emit(t, key, label, 'error', '', j.cwd);
  }
}

// git reflog line: "<old> <new> <who> <unix> <tz>\t<action>: <msg>"
function parseReflog(lanek, label, wt) {
  return (ln) => {
    const m = /^\S+ \S+ .*? (\d{9,11}) [+-]\d{4}\t([^:]+)/.exec(ln); if (!m) return;
    const act = m[2];
    emit(+m[1] * 1000, lanek, label, /commit|merge/.test(act) ? 'commit' : 'git', act, wt, { src: 'git' });
  };
}

// driver.log line: "HH:MM:SS  ok  name ..." ; date from the file's mtime (a log may cross midnight)
function parseDriver(lanek, label, file) {
  return (ln) => {
    const m = /^(\d\d):(\d\d):(\d\d)\s+(.*)$/.exec(ln); if (!m) return;
    const mt = fs.statSync(file).mtime; const d = new Date(mt); d.setHours(+m[1], +m[2], +m[3], 0);
    if (d > mt.getTime() + 60000) d.setDate(d.getDate() - 1);
    const s = m[4];
    const kind = /^ok\b/.test(s) ? 'pass' : /FAIL/.test(s) ? 'fail' : /^-->/.test(s) ? 'start' : /limit|network|wait/i.test(s) ? 'wait' : null;
    if (kind) emit(d.getTime(), lanek, label, kind, s.slice(0, 40), path.join(REPO, 'tools', 'driver'));
  };
}

function walk(dir, depth, out) {
  let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory() && depth > 0) walk(p, depth - 1, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

const repos = [REPO].concat(optAll('repo').map((r) => path.resolve(r)));
const PROJECTS = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');

// the repo's .git folder; in a worktree .git is a file (gitdir: <main>/.git/worktrees/<name>) and the reflogs of every
// worktree are under the main checkout's .git, so follow it there (commondir)
function gitCommonDir(r) {
  const gd = path.join(r, '.git');
  try {
    if (!fs.statSync(gd).isFile()) return gd;
    const m = /gitdir:\s*(.+)/.exec(fs.readFileSync(gd, 'utf8')); if (!m) return gd;
    const wd = path.resolve(r, m[1].trim());
    let common = wd; try { common = path.resolve(wd, fs.readFileSync(path.join(wd, 'commondir'), 'utf8').trim()); } catch (e) { /* not a linked worktree */ }
    return common;
  } catch (e) { return gd; }
}
function discover() {
  const horizon = (REPLAY ? T0sim : Date.now()) - WINDOW_MIN * 60000;
  const fromStart = !!REPLAY;
  for (const f of walk(PROJECTS, 3, [])) {
    if (!f.endsWith('.jsonl') || tails.has(f)) continue;
    let st; try { st = fs.statSync(f); } catch (e) { continue; }
    if (st.mtimeMs >= horizon) tailFile(f, parseClaude, fromStart);
  }
  for (const r of repos) {
    const gd = gitCommonDir(r);
    const heads = [[path.join(gd, 'logs', 'HEAD'), r]];
    const wtDir = path.join(gd, 'worktrees');
    for (const w of fs.existsSync(wtDir) ? fs.readdirSync(wtDir) : []) {
      let wt = ''; try { wt = path.dirname(fs.readFileSync(path.join(gd, 'worktrees', w, 'gitdir'), 'utf8').trim()); } catch (e) { continue; }
      heads.push([path.join(gd, 'worktrees', w, 'logs', 'HEAD'), wt]);
    }
    for (const [h, wt] of heads) if (!tails.has(h) && fs.existsSync(h)) {
      const k = laneKey(wt); tailFile(h, parseReflog(k, k.split("/").pop(), wt), fromStart);
    }
    for (const f of walk(path.join(r, 'tools', 'driver', 'state'), 4, [])) {
      if (path.basename(f) !== 'driver.log' || tails.has(f)) continue;
      const k = 'driver/' + f.split(path.sep).slice(-4, -2).join('/');
      tailFile(f, parseDriver(k, 'driver ' + f.split(path.sep).slice(-4, -3)[0], f), fromStart);
    }
  }
}
function pollAll() { for (const f of tails.keys()) tailFile(f, null, false); }

// ---------- the automaton (tools/living/core.js, shared with the phone page) ----------
const Core = require('./core.js');
const hsv = Core.hsv;
const RAMP = Core.RAMP;
let W = 0, H = 0, field = null;          // the field, in cells
let CW = 0, CR = 0;                       // the picture, in characters (columns, rows)
function alloc(w, h) { W = w; H = h; if (field) field.resize(w, h); else field = Core.createField(w, h); }
// braille (key b, --braille): 2 x 4 cells per character instead of half-blocks' 1 x 2. Finer dots, but one colour pair per
// character, so the map's ground colours get coarser: good for sparks on dark, off by default. Never in ASCII.
let BRAILLE = false;
const SX = () => (BRAILLE ? 2 : 1), SY = () => (BRAILLE ? 4 : 2);
function allocScreen(cols, rows) { CW = cols; CR = rows; alloc(cols * SX(), rows * SY()); }
// ---------- the map (P1, tools/living/map.js): the work folders as islands, laid out like Kodvaros ----------
// The cached map is used at once; a missing or stale one is rebuilt in the background (a repo scan takes ~30 s) and
// swapped in when ready, also on the phones. Until then events land in the plain field's columns. --no-map: no map.
const MapLib = require('./map.js');
// ---------- the switches (core.js TOGGLES): keys 1-9, 0, s, n (and c, v as before); --off map,walkers,... at start ----------
const SCREEN = { map: true, outline: true, captions: true, seismo: true, labels: true, seed: true };
function featOn(id) { return id in SCREEN ? SCREEN[id] : !field || field.feature(id); }
function setFeat(id, on) {
  if (id in SCREEN) {
    SCREEN[id] = on;
    if (id === 'map' && field) field.setMap(on ? MAP : null);
    if (id === 'outline' && !on && field && !HEADLESS) field.setFocus(null);
    if (id === 'outline') { OUTLINE = on; olDirty = true; recOl = true; }
    if (id === 'captions') CAPTIONS = on;
    if (id === 'seed') olDirty = true;
  } else if (field) field.setFeature(id, on);
  prev = null;
}
const toggle = (id) => setFeat(id, !featOn(id));
function applyOff(list) { for (const id of list) if (Core.TOGGLES.some((t) => t[1] === id)) setFeat(id, false); }
const NOMAP = !!opt('no-map', false);
let MAP = null, locate = null, mapNote = '';
function useMap(m) {
  MAP = MapLib.hydrate(m); locate = MapLib.createLocator(MAP);
  if (field && SCREEN.map) field.setMap(MAP);
  prev = null; mapNote = '';
  if (SERVE) for (const c of clients) sse(c, { map: MapLib.forPhone(MAP, LABELS) });
  if (rec) recWrite({ t: recNow(), x: { map: MapLib.forPhone(MAP, LABELS) } });
}
function initMap() {
  if (NOMAP) return;
  const log = (m) => { mapNote = m; if (HEADLESS) process.stderr.write('living: ' + m + '\n'); };
  const cached = MapLib.loadCached();
  if (cached) useMap(cached);
  if (MapLib.stale(cached) || opt('rebuild-map', false)) { log('map: building (Kodvaros scan)...'); MapLib.buildMap(log).then(useMap, (e) => log('map: ' + e.message)); }
}

// an event about a file lands on that file; one that only knows its working folder (a thought, a reply, a command) lands
// where its session last touched a file in that folder, so each session's work stays in one place on the map
const FILE_KINDS = new Set(['edit', 'read']);
function place(ev) {
  if (!locate) return null;
  const pos = locate(ev.where || '');
  if (!pos) return ev.lane.pos || null;
  if (FILE_KINDS.has(ev.kind) && ev.where && /\.[a-z0-9]+$/i.test(ev.where)) { ev.lane.pos = pos; return pos; }
  return ev.lane.pos && ev.lane.pos.i === pos.i ? ev.lane.pos : pos;
}
// ---------- the Gource feed (idea from Gource's custom log): --gource <file> appends every edit as it happens,
// --gource-export <file> writes the watched window (--window minutes) once and exits. A line is
// unix-time|session|A or M|path|RRGGBB (Gource: gource --log-format custom <file>). Paths are relative to the work root
// (the folder above the repo); a read counts only with --gource-reads. Local files; nothing leaves the PC.
const GOURCE = opt('gource', null), GOURCE_EXPORT = opt('gource-export', null), GOURCE_READS = !!opt('gource-reads', false);
const gourceSeen = new Set();
function gourceLine(ev) {
  if (!(ev.kind === 'edit' || (GOURCE_READS && ev.kind === 'read')) || !ev.where || !/\.[\w]+$/.test(ev.where)) return null;
  const root = path.dirname(REPO), abs = path.resolve(String(ev.where));
  let rel = path.relative(root, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) rel = abs.replace(/^[A-Za-z]:/, '');
  rel = '/' + rel.replace(/\\/g, '/').replace(/^\/+/, '');
  const type = ev.kind === 'edit' && !gourceSeen.has(rel) ? 'A' : 'M'; gourceSeen.add(rel);
  const hue = ev.lane.hue != null ? ev.lane.hue : hash(ev.lane.label || '') % 360;
  const rgb = hsv(hue, 0.7, 1).map((v) => v.toString(16).padStart(2, '0')).join('');
  const who = String(ev.lane.label || 'session').replace(/[|\r\n]/g, ' ');
  return Math.floor(ev.t / 1000) + '|' + who + '|' + type + '|' + rel + '|' + rgb;
}
function gourceFeed(ev) { if (!GOURCE) return; const l = gourceLine(ev); if (l) try { fs.appendFileSync(GOURCE, l + '\n'); } catch (e) { /* the feed is best effort */ } }
function inject(ev) {
  gourceFeed(ev);
  const pos = SCREEN.map ? place(ev) : null;
  const spotHash = hash(ev.spot || String(Math.random()));
  if (field && !HEADLESS) field.inject(ev.lane, ev.kind, pos || spotHash);
  ev.lane.last = Math.max(ev.lane.last, ev.t); ev.lane.lastKind = ev.kind; ev.lane.lastSpot = ev.spot; ev.lane.count++;
  broadcast(ev, spotHash, pos);
  reader.note(ev.t, ev.lane, ev.kind, shortWhere(ev.where), pos);
  if (OUTLINE && focus.note(ev, pos)) { olDirty = true; recOl = true; if (field && !HEADLESS) field.setFocus(pos && pos.f != null ? pos : null); }
}
// ---------- the file outline (tools/living/outline.js): a hot file's functions, the edited one glowing ----------
const Outline = require('./outline.js');
const focus = Outline.createFocus();
let OUTLINE = !opt('no-outline', false);           // the v key turns the panel on and off
let olDirty = false, olShown = null;
const PANEL_W = 38;
// code as the seed (seed.js, switch k): the lower part of the panel shows the file around the edit as an automaton; key g
// cycles its rendering text / half-block / braille (--seed-render <mode>; an ASCII console always shows text)
const Seed = require('./seed.js');
const seed = Seed.createSeed();
let SEED_MODE = Seed.MODES.includes(opt('seed-render', 'text')) ? opt('seed-render', 'text') : 'text';
// the panel's rows: the outline list, and the seed's glyph rows below it (0 when off or too small)
function panelLayout(rows, st) {
  let list = rows - 3;
  const sr = SCREEN.seed && st && st.text && list >= 10 ? Math.max(4, Math.floor(list / 2)) : 0;
  if (sr) list -= sr + 1;
  return { list, seedRows: sr ? sr - 1 : 0 };
}
// the seed follows the focus every tick (not only when drawn, so --frames runs it too)
function seedSync() {
  const st = focus.state(simNow());
  if (!st || !OUTLINE || !SCREEN.seed || CW < PANEL_W + 20) return null;
  const L = panelLayout(CR, st); if (!L.seedRows) return null;
  const mode = ASCII ? 'text' : SEED_MODE, [sx, sy] = Seed.SCALE[mode];
  const e = st.edit, line = e && e.line ? e.line : (e && e.span ? e.span[0] : 1);
  seed.set({ text: st.text, line, seq: e ? e.seq : null, span: e && e.span }, (PANEL_W - 2) * sx, L.seedRows * sy);
  return { st, mode, line };
}
function seedCells(at, st, x0, y0, cols, rows, bg) {
  const sy0 = seedSync(); if (!sy0) return;
  const { mode, line } = sy0, e = st.edit;
  const rgb = e && e.lane && e.lane.hue != null ? hsv(e.lane.hue, 0.75, 1) : [230, 200, 120];
  const head = ('k\u00f3dmag \u00b7 ' + (line ? line + '. sor' : '') + (mode !== 'text' ? ' \u00b7 ' + (mode === 'half' ? 'f\u00e9lblokk' : 'braille') : '') + (seed.busy() ? ' \u00b7 \u00fajran\u0151' : '')).slice(0, cols);
  for (let k = 0; k < cols + 2; k++) at.set((y0 - 1) * CW + x0 - 1 + k, [k > 0 && k <= head.length ? head[k - 1] : ' ', 2, [170, 170, 185], bg]);
  const g = Seed.render(seed, mode, cols, rows, rgb, ASCII);
  for (let y = 0; y < rows; y++) {
    at.set((y0 + y) * CW + x0 - 1, [' ', 2, bg, bg]); at.set((y0 + y) * CW + x0 + cols, [' ', 2, bg, bg]);
    for (let x = 0; x < cols; x++) { const [ch, fg, b] = g[y * cols + x]; at.set((y0 + y) * CW + x0 + x, [ch, 2, fg, b]); }
  }
}
// panel cells for the picture: index -> [char, level, fg, bg]
function outlineCells(at, rows) {
  const st = focus.state(simNow());
  if (field && !HEADLESS && st !== olShown) { if (!st) field.setFocus(null); olShown = st; }
  if (!st || !OUTLINE || CW < PANEL_W + 20 || rows < 8) return;
  const t = simNow(), x0 = CW - PANEL_W - 1, bg = [16, 16, 22];
  const put = (y, x, text, fg) => { for (let k = 0; k < text.length && x + k < CW - 1; k++) at.set(y * CW + x + k, [text[k], 2, fg, bg]); };
  const blank = (y) => put(y, x0, ' '.repeat(PANEL_W), [0, 0, 0]);
  const lay = panelLayout(rows, st), rowsAvail = lay.list, seedRows = lay.seedRows;
  const ol = st.ol, max = Math.max(...ol.rows.map((r) => r.end - r.line + 1), 1);
  let top = 0, hot = -1, hotT = 0;
  ol.rows.forEach((_, k) => { const g = focus.glowOf(k, t); if (g > hotT) { hotT = g; hot = k; } });
  if (ol.rows.length > rowsAvail) top = Math.max(0, Math.min(ol.rows.length - rowsAvail, (hot < 0 ? 0 : hot) - (rowsAvail >> 1)));
  blank(1); put(1, x0 + 1, ('v\u00e1zlat \u00b7 ' + path.basename(st.file) + ' \u00b7 ' + ol.lines + ' sor').slice(0, PANEL_W - 2), [235, 235, 245]);
  const shown = ol.rows.slice(top, top + rowsAvail);
  shown.forEach((r, j) => {
    const k = top + j, y = 2 + j, g = focus.glowOf(k, t), gl = st.glow.get(k);
    blank(y);
    const bar = Math.max(1, Math.round((r.end - r.line + 1) / max * 8));
    const name = ('  '.repeat(r.depth) + r.name).slice(0, PANEL_W - 13).padEnd(PANEL_W - 13);
    let fg = [120, 120, 135];
    if (g > 0 && gl) { const c = hsv(gl.lane.hue, 0.75, 1); fg = c.map((v, n) => Math.round(fg[n] + (v - fg[n]) * g)); }
    put(y, x0 + 1, name, fg);
    put(y, x0 + PANEL_W - 12, (ASCII ? '='.repeat(bar) : '\u2584'.repeat(bar)).padEnd(9) + (g > 0 ? (ASCII ? '<' : '\u25c0') : ' '), fg);
  });
  blank(2 + shown.length);
  if (seedRows) seedCells(at, st, x0 + 1, 2 + rowsAvail + 2, PANEL_W - 2, seedRows, bg);
}
// ---------- reading aids (P5): seismograph and captions in the footer, sediment every hour ----------
const reader = Core.createReader();
let lastHour = 0;
let CAPTIONS = !opt('no-captions', false);        // the c key turns them on and off
// the caption's place: the file and its folder, or the last two folders (this PC only; the phone names districts)
function shortWhere(w) { const p = String(w || '').replace(/\\/g, '/').split('/').filter(Boolean); return p.slice(-2).join('/'); }
// the switches row: each feature's key and name, bright when on, dim when off
function togglesRow(cols) {
  if (ASCII) return Core.TOGGLES.map(([k, id, name]) => k + (featOn(id) ? ':' : '-') + name).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, cols);
  return Core.TOGGLES.map(([k, id, name]) => featOn(id) ? `\x1b[38;2;200;200;210m${k}\x1b[38;2;120;200;140m\u25cf\x1b[38;2;150;150;160m${name}\x1b[0m` : `\x1b[38;2;90;90;100m${k}\u25cb${name}\x1b[0m`).join(' ') +
    (BRAILLE ? ' \x1b[38;2;200;200;210mb\x1b[38;2;120;200;140m\u25cfbraille\x1b[0m' : ' \x1b[38;2;90;90;100mb\u25cbbraille\x1b[0m');
}
function seismoRow(cols) {
  if (!SCREEN.seismo) return '';
  const n = Math.max(10, cols - 14), cells = reader.seismo(simNow(), n);
  if (ASCII) return ('perc/esem. ' + cells.map((c) => ' .:-=+*#%@'[c.level]).join('')).slice(0, cols);
  return '\x1b[38;2;110;110;110mperc/esem.\x1b[0m ' + cells.map((c) => {
    if (!c.level) return ' ';
    const [r, g, b] = c.hue == null ? [150, 150, 150] : hsv(c.hue, 0.6, 0.95);
    return `\x1b[38;2;${r};${g};${b}m${Core.SEISMO[c.level]}`;
  }).join('') + '\x1b[0m';
}
function captionRow(cols) {
  if (!CAPTIONS) return ASCII ? '(feliratok ki: 0 vagy c)' : '\x1b[2m(feliratok ki: 0 vagy c)\x1b[0m';
  const c = reader.caption(Date.now());
  if (!c) return '';
  const age = Math.max(0, simNow() - c.t);
  const text = `${Core.SIGN[c.kind] || '.'} ${Core.KIND_HU[c.kind] || c.kind}  ${c.where}  \u00b7 ${c.lane.label}  \u00b7 ${ago(age)}`;
  if (ASCII) return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u00b7/g, '-').replace(/[^\x00-\x7f]/g, '.').slice(0, cols);
  const [r, g, b] = hsv(c.lane.hue || 0, 0.75, 1);
  return `\x1b[38;2;${r};${g};${b}m${text.slice(0, cols)}\x1b[0m`;
}
const step = () => { if (!HEADLESS) field.step(); };
// the finished picture of this frame (core.js frame(): the cells, then the effect pass), read by the renderers
let fbuf = null;
const colorAt = (i) => [fbuf[i * 3], fbuf[i * 3 + 1], fbuf[i * 3 + 2]];
const asciiAt = (i) => field.asciiAt(i);
const laneArr = () => [...lanes.values()];

// ---------- the phone stream (--serve) ----------
// A small read-only HTTP server for a phone on the same Wi-Fi: / is phone.html (a black canvas running the same core),
// /events is a Server-Sent Events stream. Only events travel, never file names or commands: the spot goes as its
// hash and its place on the map, the source as a short id (its label too, unless --no-labels; so are the folder names). Every request needs the token (?k=), which is
// kept in ~/.vrg-living-token so a bookmark keeps working; --token sets it.
const SERVE = opt('serve', null);
const HEADLESS = !!SERVE && (!!opt('headless', false) || !process.stdout.isTTY);
const LABELS = !opt('no-labels', false);
const PORT = SERVE === true || SERVE == null ? 8822 : +SERVE;
const BIND = typeof opt('bind', null) === 'string' ? opt('bind', null) : '0.0.0.0';   // 127.0.0.1 behind a tunnel (docs/living/PHONE-STREAM.md, C)
const clients = new Set();
const ring = [];
let TOKEN = '';
let phoneUrl = '';
const laneId = (l) => l.id || (l.id = hash(l.key).toString(36));
function sse(res, obj) { res.write('data: ' + JSON.stringify(obj) + '\n\n'); }
function broadcast(ev, spotHash, pos) {
  if (!SERVE && !rec) return;
  const m = { t: ev.t, k: ev.kind, s: spotHash, l: laneId(ev.lane) };
  if (pos) m.p = pos.f != null ? [pos.i, pos.u, pos.v, pos.f] : [pos.i, pos.u, pos.v];                       // where on the map: island, u, v (no path travels)
  if (rec) recWrite({ t: recNow(), x: { ev: m } });
  if (!SERVE) return;
  ring.push(m); if (ring.length > 400) ring.shift();
  for (const c of clients) sse(c, { ev: m });
}
function metaMsg() {
  const ls = laneArr().filter((l) => l.last).map((l) => ({ l: laneId(l), label: LABELS ? l.label : '', last: l.last, kind: l.lastKind, ctx: l.ctx || 0, out: l.out || 0, first: l.first || 0 }));
  return { meta: { now: simNow(), speed: REPLAY ? SPEED : 1, replay: !!REPLAY, lanes: ls } };
}
// VRG Mobile reaches this server through its paired relay's /p/8822/ proxy (WP A in docs/living/PHONE-STREAM.md). The relay
// lets only paired phones through and marks what it forwards with x-vrg-via: relay. Such a request needs no token when it
// comes from this PC itself and carries no Cloudflare header (a tunnel also connects from this PC, but adds cf-*): a
// phone on the Wi-Fi cannot fake it, because it does not come from 127.0.0.1.
// the outline for the phone: line spans, depths and (with labels) names; never the code
function olMsg() {
  const st = focus.state(simNow());
  if (!st || !OUTLINE) return null;
  return { p: st.pos && st.pos.f != null ? [st.pos.i, st.pos.f] : null, file: LABELS ? path.basename(st.file) : '', lines: st.ol.lines,
    rows: st.ol.rows.map((r) => LABELS ? [r.line, r.end, r.depth, r.name] : [r.line, r.end, r.depth]),
    glow: [...st.glow.entries()].map(([k, g]) => [k, laneId(g.lane), g.t]) };
}
function viaRelay(req) {
  const a = String(req.socket.remoteAddress || '');
  const local = a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
  return local && req.headers['x-vrg-via'] === 'relay' && !Object.keys(req.headers).some((h) => h.startsWith('cf-'));
}
// A plain browser on this PC: loopback and no proxy header at all (a tunnel adds cf-*, the relay x-vrg-via, a proxy
// x-forwarded-for). Only the chronicle page lets it in without the token, so START can open that page directly.
function localBrowser(req) {
  const a = String(req.socket.remoteAddress || '');
  const local = a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
  return local && !Object.keys(req.headers).some((h) => h.startsWith('cf-') || h === 'x-vrg-via' || h === 'x-forwarded-for' || h === 'forwarded');
}
// the devline chronicle as a page (/chronicle, chronicle.html) and its model (/chronicle.json, chronicle.js --json),
// read-only; the model is rebuilt at most every 3 s (it runs git). --no-labels: no commit subjects or log lines.
// --chronicle-state <dir> reads another dev-night state root (tests).
let chronCache = null;
function chronicleJson() {
  const now = Date.now();
  if (chronCache && now - chronCache.at < 3000) return chronCache.body;
  let m = null, err = '';
  try {
    const Chron = require('./chronicle.js');
    const st = opt('chronicle-state', null);
    m = Chron.loadNight({ state: typeof st === 'string' ? st : undefined });
    if (m && !LABELS) m = Chron.stripText(m);
  } catch (e) { err = String(e && e.message || e); }
  const body = JSON.stringify(m || { format: 'vrg-chronicle', version: 1, none: true, err });
  chronCache = { at: now, body };
  return body;
}
function startServer(play) {
  const http = require('http');
  const crypto = require('crypto');
  const tokFile = path.join(os.homedir(), '.vrg-living-token');
  TOKEN = typeof opt('token', null) === 'string' ? opt('token', null) : '';
  if (!TOKEN) { try { TOKEN = fs.readFileSync(tokFile, 'utf8').trim(); } catch (e) { /* first run */ } }
  if (!TOKEN) { TOKEN = crypto.randomBytes(9).toString('base64url'); try { fs.writeFileSync(tokFile, TOKEN); } catch (e) { /* keep it in memory */ } }
  const page = fs.readFileSync(path.join(__dirname, 'phone.html'));
  const core = fs.readFileSync(path.join(__dirname, 'core.js'));
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/core.js') { res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-cache' }); return res.end(core); }
    if ((u.pathname === '/chronicle' || u.pathname === '/chronicle.json') && (u.searchParams.get('k') === TOKEN || viaRelay(req) || localBrowser(req))) {
      if (u.pathname === '/chronicle') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }); return res.end(fs.readFileSync(path.join(__dirname, 'chronicle.html'))); }
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache' }); return res.end(chronicleJson());
    }
    if (u.searchParams.get('k') !== TOKEN && !viaRelay(req)) { res.writeHead(403, { 'content-type': 'text/plain' }); return res.end('403: open the link with its ?k= token\n'); }
    if (u.pathname === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }); return res.end(page); }
    if (u.pathname === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no' });
      res.write('retry: 3000\n\n');
      if (play) play.hello(res);
      else {
        if (MAP) sse(res, { map: MapLib.forPhone(MAP, LABELS) });
        sse(res, { ol: olMsg() });
        if (field && field.growItems().length) sse(res, { grow: field.growItems() });
        sse(res, Object.assign(metaMsg(), { warm: ring }));
      }
      clients.add(res); req.on('close', () => clients.delete(res));
      return;
    }
    res.writeHead(404); res.end();
  });
  srv.on('error', (e) => { process.stderr.write('living: cannot serve on :' + PORT + ' (' + e.code + ')\n'); process.exit(1); });
  srv.listen(PORT, BIND, () => {
    const ips = [];
    for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) ips.push(a.address);
    const urls = (BIND === '0.0.0.0' && ips.length ? ips : [BIND === '0.0.0.0' ? 'localhost' : BIND]).map((ip) => `http://${ip}:${PORT}/?k=${TOKEN}`);
    phoneUrl = urls[0];
    process.stderr.write('living: phone stream on\n' + urls.map((x) => '  ' + x + '\n').join('') + 'living: devline chronicle page: http://localhost:' + PORT + '/chronicle\n');
  });
  if (play) return;                                 // a replay sends its own
  setInterval(() => { const m = metaMsg(); for (const c of clients) sse(c, m); }, 3000);
  let olSent = null;
  setInterval(() => {                               // the outline: when it changed, or once it is gone
    const st = focus.state(simNow());
    if (!olDirty && st === olSent) return;
    olDirty = false; olSent = st;
    const m = { ol: olMsg() }; for (const c of clients) sse(c, m);
  }, 1000);
}

// the legend (Hungarian): the signs, then the ground types
function legendRow(cols) {
  const signs = Core.LEGEND.map(([c, t], k) => [ASCII ? ['+', 'o', '>', '#', 'O', '~', 'x', '@', '*'][k] : c, t, k === 3 ? Core.LIFE_RGB[1] : k === 4 ? Core.LIFE_RGB[2] : k === 5 ? Core.LIFE_RGB[3] : k === 6 ? [220, 60, 60] : k === 7 ? [255, 255, 255] : k === 8 ? [136, 232, 248] : [220, 220, 220]]);
  const ground = MAP ? Object.entries(Core.GROUND_NAMES).map(([g, t]) => [ASCII ? '.' : '\u2588', t, Core.GROUND[g][4].map((v) => Math.min(255, v * 4))]) : [];
  if (ASCII) return (signs.map(([c, t]) => c + ' ' + t).join('  ') + (ground.length ? '  | ' + ground.map(([, t]) => t).join(' ') : '') + (mapNote ? '  ' + mapNote : '')).slice(0, cols);
  const seg = ([c, t, rgb]) => `\x1b[38;2;${rgb[0]};${rgb[1]};${rgb[2]}m${c}\x1b[0m\x1b[38;2;130;130;130m ${t}\x1b[0m`;
  return signs.map(seg).join('  ') + (ground.length ? '   ' + ground.map(seg).join(' ') : '') + (mapNote ? '   \x1b[33m' + mapNote + '\x1b[0m' : '');
}

// the footer: one row per active session, a meter after Freehand's (context size, output tokens, time up)
const ago = (ms) => ms < 0 ? 'now' : ms < 60000 ? Math.round(ms / 1000) + 's' : ms < 3600000 ? Math.round(ms / 60000) + 'm' : Math.floor(ms / 3600000) + 'h' + String(Math.round(ms % 3600000 / 60000)).padStart(2, '0');
const kfmt = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(n);
const FOOT = 8;
function growNote() {
  if (!field || !featOn('growth')) return '';
  const g = field.growStats();
  return g.day ? '  \u00b7 ma: ' + g.commits + ' commit, ' + g.hours + ' akt\u00edv \u00f3ra' : '';
}
function footerRows(cols) {
  const t = simNow();
  const ls = laneArr().filter((l) => l.last && l.last <= t).sort((a, b) => b.last - a.last).slice(0, FOOT - 5);
  const clock = new Date(t).toTimeString().slice(0, 8) + (REPLAY ? '  replay x' + SPEED : '  live') + (rec ? '  \u25cf rec' : '') + '  ' + lanes.size + ' sources, ' + tails.size + ' files' + (phoneUrl ? '  phone: ' + phoneUrl + ' (' + clients.size + ')' : '') + growNote();
  const rows = [ASCII ? clock : `\x1b[38;2;140;140;140m${clock}\x1b[0m`, legendRow(cols), togglesRow(cols), seismoRow(cols), captionRow(cols)];
  for (const l of ls) {
    const age = t - l.last; const mood = age < 90000 ? 'alive' : age < 600000 ? 'quiet' : 'still';
    const meter = l.ctx ? `ctx ${kfmt(l.ctx)}  out ${kfmt(l.out)}` : '';
    const cb = field && !HEADLESS && featOn('combo') ? Math.round(field.combo(l)) : 0;      // the streak (switch m)
    const up = l.first ? 'up ' + ago(t - l.first) : '';
    const spot = String(l.lastSpot || '').replace(/\s+/g, ' ').split(/[\\/]/).pop().slice(0, 28);
    const combo = cb ? 'komb\u00f3 x' + cb + ' ' : '';
    const plain = `${l.label.slice(0, 26).padEnd(26)} ${mood.padEnd(5)} ${ago(age).padStart(5)}  ${(l.lastKind || '-').padEnd(6)} ${meter.padEnd(20)} ${up.padEnd(9)} ${combo}${spot}`;
    if (ASCII) { rows.push(('# ' + plain).normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, cols)); continue; }
    const [r, g, b] = hsv(l.hue, 0.75, 1); const mc = mood === 'alive' ? '32' : mood === 'quiet' ? '33' : '31';
    rows.push((`\x1b[38;2;${r};${g};${b}m\u25a0\x1b[0m ${l.label.slice(0, 26).padEnd(26)} \x1b[${mc}m${mood.padEnd(5)} ${ago(age).padStart(5)}\x1b[0m  ` +
      `${(l.lastKind || '-').padEnd(6)} \x1b[2m${meter.padEnd(20)} ${up.padEnd(9)}\x1b[0m ${combo ? `\x1b[1;38;2;${r};${g};${b}m${combo}\x1b[0m` : ''}\x1b[2m${spot}\x1b[0m`));
  }
  while (rows.length < FOOT) rows.push('');
  return rows;
}

// the map's names (islands bright, districts dim) as characters over the picture: character cell -> [char, level]
function labelCells(rows) {
  const at = new Map();
  outlineCells(at, rows);
  if (!field || !MAP || !SCREEN.map || !SCREEN.labels) return at;
  for (const l of field.labels()) {
    const row = Math.floor(l.y / SY()); if (row < 0 || row >= rows) continue;
    const room = Math.floor(l.w / SX());
    if (l.level > 0 && l.text.length + 1 > room) continue;          // a district name that no longer fits is left out
    const text = l.text.slice(0, Math.max(0, room)), x1 = Math.floor(l.x / SX());
    for (let k = 0; k < text.length; k++) { const x = x1 + k; if (x >= 0 && x < CW && !at.has(row * CW + x)) at.set(row * CW + x, [text[k], l.level]); }
  }
  return at;
}

let prev = null;
function render() {
  const rows = CR;
  const labels = labelCells(rows);
  if (ASCII) {
    const order = ' .:-=+*#%@|';
    const lines = [];
    for (let y = 0; y < H; y += 2) {
      let s = '';
      for (let x = 0; x < W; x++) {
        const lab = labels.get((y / 2) * W + x); if (lab) { s += lab[0]; continue; }
        const a = asciiAt(y * W + x), b = asciiAt((y + 1) * W + x); s += order.indexOf(a) >= order.indexOf(b) ? a : b;
      }
      lines.push(s);
    }
    return lines.concat(footerRows(CW)).join('\n');
  }
  fbuf = field.frame(fbuf);                      // the effect pass runs here, before the diff below decides what to flush
  let out = ''; const cur = new Array(CW * rows);
  if (BRAILLE) {
    const cells = new Array(8);
    for (let y = 0; y < rows; y++) {
      let lastPos = -2;
      for (let x = 0; x < CW; x++) {
        const lab = labels.get(y * CW + x);
        for (let k = 0; k < 8; k++) cells[k] = colorAt((4 * y + (k >> 1)) * W + 2 * x + (k & 1));
        const [ch, fg0, bg0] = Core.brailleCell(cells);
        const key = (lab ? 'L' + lab[0] + lab[1] + (lab[2] || '') + ';' + (lab[3] || '') : '') + ch + fg0.join(',') + ';' + bg0.join(',');
        cur[y * CW + x] = key;
        if (prev && prev[y * CW + x] === key) continue;
        if (lastPos !== x - 1) out += `\x1b[${y + 1};${x + 1}H`;
        if (lab) {
          const bg = lab[3] || bg0, fg = lab[2] || (lab[1] === 0 ? [235, 235, 245] : [150, 150, 165]);
          out += `\x1b[38;2;${fg[0]};${fg[1]};${fg[2]}m\x1b[48;2;${bg[0]};${bg[1]};${bg[2]}m${lab[1] === 0 ? '\x1b[1m' : ''}${lab[0]}\x1b[22m`;
        } else out += `\x1b[38;2;${fg0[0]};${fg0[1]};${fg0[2]}m\x1b[48;2;${bg0[0]};${bg0[1]};${bg0[2]}m${ch}`;
        lastPos = x;
      }
    }
    prev = cur;
    return out + '\x1b[0m' + footerRows(CW).map((r, k) => `\x1b[${rows + 1 + k};1H\x1b[2K` + r).join('');
  }
  for (let y = 0; y < rows; y++) {
    let lastPos = -2;
    for (let x = 0; x < W; x++) {
      const top = colorAt(2 * y * W + x), bot = colorAt((2 * y + 1) * W + x);
      const lab = labels.get(y * W + x);
      const key = (lab ? 'L' + lab[0] + lab[1] + (lab[2] || '') + ';' + (lab[3] || '') : '') + top.join(',') + ';' + bot.join(',');
      cur[y * W + x] = key;
      if (prev && prev[y * W + x] === key) continue;
      if (lastPos !== x - 1) out += `\x1b[${y + 1};${x + 1}H`;
      if (lab) {
        const bg = lab[3] || [(top[0] + bot[0]) >> 1, (top[1] + bot[1]) >> 1, (top[2] + bot[2]) >> 1];
        const fg = lab[2] || (lab[1] === 0 ? [235, 235, 245] : [150, 150, 165]);
        out += `\x1b[38;2;${fg[0]};${fg[1]};${fg[2]}m\x1b[48;2;${bg[0]};${bg[1]};${bg[2]}m${lab[1] === 0 ? '\x1b[1m' : ''}${lab[0]}\x1b[22m`;
      } else out += `\x1b[38;2;${top[0]};${top[1]};${top[2]}m\x1b[48;2;${bot[0]};${bot[1]};${bot[2]}m\u2580`;
      lastPos = x;
    }
  }
  prev = cur;
  return out + '\x1b[0m' + footerRows(CW).map((r, k) => `\x1b[${rows + 1 + k};1H\x1b[2K` + r).join('');
}

// ---------- record and replay (idea from terminaltexteffects; own code) ----------
// A recording is JSON lines: a header { format: 'vrg-living-rec', version: 1, cols, rows, fps, braille, t0, started },
// then a line a frame { t: ms since the start, s: the picture's own clock, d: what was written }. Frames are written
// as the screen got them (only what changed), so a full frame starts the recording and follows every { t, size }.
// Lines { t, x } carry what the phone stream sends (x = { map } / { ev } / { meta } every 3 s / { ol }), so --play
// --serve can replay it on the phone, which runs its own automaton from the events. A headless --serve records only these.
// Version 2 (2026-12-13, the day's tree): adds { t, x: { grow: [[t, source id, 'c' | 'h'], ...] } } lines, the growth
// items as they come (the first one after the map holds the day so far). This console reads versions 1 and 2.
const REC_DIR = path.join(path.dirname(REPO), 'night', 'living');
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()); };
const REC_FILE = opt('record', null) === true ? path.join(REC_DIR, stamp() + '.rec.gz') : typeof opt('record', null) === 'string' ? opt('record', null) : null;
const REC_MAX = (+opt('record-max', 300) || 300) * 1048576;
let rec = null, recOl = true;
function recOpen(cols, rows) {
  fs.mkdirSync(path.dirname(path.resolve(REC_FILE)), { recursive: true });
  const out = fs.createWriteStream(REC_FILE);
  const z = /\.gz$/i.test(REC_FILE) ? zlib.createGzip() : null;
  if (z) z.pipe(out);
  rec = { out, z, t0: Date.now() };
  prev = null;
  recWrite({ format: 'vrg-living-rec', version: 2, cols, rows, fps: FPS, braille: BRAILLE, t0: simNow(), started: new Date().toISOString() });
  recWrite({ t: 0, size: [cols, rows] });
  if (MAP) recWrite({ t: 0, x: { map: MapLib.forPhone(MAP, LABELS) } });
  if (field && field.growItems().length) recWrite({ t: 0, x: { grow: field.growItems() } });
  recOl = true;
}
function recTick() {                              // the phone stream's clock and outline, into the recording
  if (!rec) return;
  const t = recNow();
  if (rec.meta == null || t - rec.meta >= 3000) { rec.meta = t; recWrite({ t, x: metaMsg() }); }
  if (recOl) { recOl = false; recWrite({ t, x: { ol: olMsg() } }); }
}
const recNow = () => FRAMES ? Math.round(frameNo * 1000 / FPS) : Date.now() - rec.t0;
function recWrite(o) {
  if (!rec) return;
  (rec.z || rec.out).write(JSON.stringify(o) + '\n');
  if (rec.out.bytesWritten > REC_MAX) { recClose(); mapNote = 'rec: ' + Math.round(REC_MAX / 1048576) + ' MB, stopped'; }
}
const recFrame = (d) => { if (!rec) return; recTick(); if (rec && d) recWrite({ t: recNow(), s: simNow(), d }); };
function recClose(done) {
  const r = rec; rec = null;
  if (!r) { if (done) done(); return; }
  r.out.on('finish', () => { if (done) done(); });
  (r.z || r.out).end();
}

function readRecording(file) {
  let buf = fs.readFileSync(file);
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
  const lines = buf.toString('utf8').split('\n').filter(Boolean);
  let head = null; try { head = JSON.parse(lines[0]); } catch (e) { /* not JSON */ }
  if (!head || head.format !== 'vrg-living-rec') throw new Error(file + ': not a living-console recording');
  if (!(head.version <= 2)) throw new Error(file + ': recording version ' + head.version + ' is newer than this console');
  const frames = [];
  for (const l of lines.slice(1)) { try { frames.push(JSON.parse(l)); } catch (e) { break; } }   // a cut-off last line ends it
  return { head, frames };
}
// a message that stays readable in a window of its own (START opens one): it waits for a key there
function stop(msg) {
  process.stderr.write('living: ' + msg + '\n');
  if (!process.stdin.isTTY || !process.stdout.isTTY) process.exit(1);
  process.stderr.write('(a key closes this window)\n');
  process.stdin.setRawMode(true); process.stdin.once('data', () => process.exit(1));
}
function newestRecording() {
  let names = []; try { names = fs.readdirSync(REC_DIR).filter((n) => /\.rec(\.gz)?$/i.test(n)); } catch (e) { /* no folder yet */ }
  names.sort((a, b) => fs.statSync(path.join(REC_DIR, b)).mtimeMs - fs.statSync(path.join(REC_DIR, a)).mtimeMs);
  return names.length ? path.join(REC_DIR, names[0]) : null;
}
function play(file) {
  if (file === true) { file = newestRecording(); if (!file) return stop('no recording in ' + REC_DIR + ' yet (START C > R makes one)'); }
  let r; try { r = readRecording(file); } catch (e) { return stop(e.message); }
  const { head, frames } = r, w = process.stdout;
  const screen = !!w.isTTY && !HEADLESS;
  if (!screen && !SERVE) { for (const fr of frames) if (fr.d) w.write(fr.d); return; }   // piped: the frames as they are
  let speed = argv.includes('--speed') ? SPEED : 1, k = 0, clock = 0, paused = false, last = Date.now(), ended = false, curS = head.t0 || 0;
  const total = frames.length ? frames[frames.length - 1].t : 0;
  // the phone: what it would have been sent up to here (map, outline, clock and lanes, the last 400 events)
  const ph = { map: null, ol: null, meta: null, ring: [], grow: [] };
  const metaNow = () => ({ meta: Object.assign({ lanes: [] }, ph.meta, { now: curS, replay: true, paused: paused || ended,
    speed: paused || ended ? 0 : ((ph.meta && ph.meta.speed) || 1) * speed }) });
  const toPhones = (o) => { for (const c of clients) sse(c, o); };
  if (SERVE) startServer({ hello(res) { if (ph.map) sse(res, { map: ph.map }); sse(res, { ol: ph.ol }); if (ph.grow.length) sse(res, { grow: ph.grow }); sse(res, Object.assign(metaNow(), { warm: ph.ring })); } });
  const take = (fr) => {
    if (fr.s) curS = fr.s;
    const x = fr.x; if (!x) return;
    if (x.meta) { ph.meta = x.meta; if (x.meta.now) curS = x.meta.now; if (SERVE) toPhones(metaNow()); return; }
    if (x.map) ph.map = x.map;
    if ('ol' in x) ph.ol = x.ol;
    if (x.ev) { ph.ring.push(x.ev); if (ph.ring.length > 400) ph.ring.shift(); }
    if (Array.isArray(x.grow)) ph.grow.push(...x.grow);
    if (SERVE) toPhones(x);
  };
  const small = screen && ((w.columns || 0) < head.cols || (w.rows || 0) < head.rows) ? '  (window smaller than the recording: ' + head.cols + 'x' + head.rows + ')' : '';
  const hhmm = (ms) => new Date(ms).toTimeString().slice(0, 8);
  const title = () => { if (!screen) return; w.write('\x1b]0;VRG living replay ' + (paused ? 'paused' : 'x' + speed) + '  ' + (curS ? hhmm(curS) : '') +
    '  ' + Math.round(100 * clock / Math.max(1, total)) + '%' + (ended ? '  end - r again, q quit' : '') + (phoneUrl ? '  phone (' + clients.size + '): ' + phoneUrl : '') + small + '\x07'); };
  // the status bands follow the replay (strip.js): its clock and last 20 minutes of events, twice a second
  const { REPLAY_NOW } = require('./strip.js');
  const bandFile = REPLAY_NOW(); let bandAt = 0;
  const band = (force) => {
    if (process.env.VRG_LIVE_BAND === '0') return;
    const t = Date.now(); if (!force && t - bandAt < 500) return; bandAt = t;
    const evs = []; for (let i = ph.ring.length - 1; i >= 0 && ph.ring[i].t >= curS - 1200000; i--) evs.push([ph.ring[i].t, ph.ring[i].k]);
    const o = { format: 'vrg-living-replay-now', version: 1, file: path.basename(file), now: curS, pid: process.pid, written: t,
      speed: Math.round(((ph.meta && ph.meta.speed) || 1) * speed * 100) / 100, paused, ended, events: evs.reverse() };
    try { fs.mkdirSync(path.dirname(bandFile), { recursive: true }); fs.writeFileSync(bandFile + '.tmp', JSON.stringify(o)); fs.renameSync(bandFile + '.tmp', bandFile); } catch (e) { /* the band is best effort */ }
  };
  const bandGone = () => { try { if (JSON.parse(fs.readFileSync(bandFile, 'utf8')).pid === process.pid) fs.unlinkSync(bandFile); } catch (e) { /* not ours or gone */ } };
  const changed = () => { title(); if (SERVE) toPhones(metaNow()); band(true); };
  if (screen) w.write('\x1b[?1049h\x1b[?25l\x1b[2J');
  else process.stderr.write('living: replaying ' + path.basename(file) + ' to the phone (Ctrl+C stops)\n');
  const bye = () => { bandGone(); if (screen) w.write('\x1b[0m\x1b[?25h\x1b[?1049l\x1b]0;\x07'); process.exit(0); };
  process.on('SIGINT', bye); process.on('SIGTERM', bye);
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true);
    process.stdin.on('data', (d) => {
      const ch = String.fromCharCode(d[0]);
      if (d[0] === 3 || d[0] === 27 || ch === 'q') bye();
      else if (ch === ' ') paused = !paused;
      else if (ch === '+' || ch === '=') speed = Math.min(256, speed * 2);
      else if (ch === '-') speed = Math.max(0.25, speed / 2);
      else if (ch === 'r') {                        // from the start: the phones start over too (they reload)
        k = 0; clock = 0; ended = false; curS = head.t0 || 0; Object.assign(ph, { map: null, ol: null, meta: null, ring: [], grow: [] });
        if (screen) w.write('\x1b[2J');
        if (SERVE) toPhones({ reset: true });
      }
      changed();
    });
  }
  let n = 0;
  setInterval(() => {
    const now = Date.now(); if (!paused && !ended) clock += (now - last) * speed; last = now;
    let out = '';
    while (k < frames.length && frames[k].t <= clock) { const fr = frames[k++]; take(fr); out += fr.size ? '\x1b[2J' : (fr.d || ''); }
    if (screen && out) w.write('\x1b[?2026h' + out + '\x1b[?2026l');
    if (k >= frames.length && !ended) { ended = true; changed(); if (!screen) process.stderr.write('living: end of the recording\n'); }
    if (++n % 15 === 0) title();
    if (SERVE && n % 180 === 0) toPhones(metaNow());
    band(false);
  }, 1000 / 60);
  title();
}

// ---------- growth (core.js, key f): the day's tree ----------
// Every source that did anything in an hour grows a twig for that hour; a commit in a git reflog (not a 'git commit'
// typed in a session, which the reflog also sees) grows a branch. Only today and yesterday count (yesterday's tree
// goes into the sediment when today's starts). New items go to the phones and into the recording ({ x: { grow } }).
function growFrom(ev, now) {
  if (!field || !ev.t) return;
  const day0 = new Date(now); day0.setHours(0, 0, 0, 0);
  if (ev.t < day0.getTime() - 86400000) return;
  const id = laneId(ev.lane), its = [[ev.t, id, 'h']];
  if (ev.kind === 'commit' && ev.src === 'git') its.push([ev.t, id, 'c']);
  const added = field.addGrowth(its);
  if (!added.length) return;
  if (rec) recWrite({ t: recNow(), x: { grow: added } });
  if (SERVE) for (const c of clients) sse(c, { grow: added });
  prev = null;
}

// ---------- main loop ----------
function tick() {
  const t = simNow();
  queue.sort((a, b) => a.t - b.t);
  let k = 0; while (k < queue.length && queue[k].t <= t) k++;
  const due = queue.splice(0, k);
  // in live mode history older than the window start counts only towards the footer, faded in at reduced strength
  for (const ev of due) {
    growFrom(ev, t);
    if (t - ev.t > 180000) { ev.lane.last = Math.max(ev.lane.last, ev.t); ev.lane.lastKind = ev.kind; continue; }
    inject(ev);
  }
  const hr = Math.floor(t / 3600000);              // sediment: what lives at the turn of each hour leaves a layer
  if (lastHour && hr !== lastHour && field && !HEADLESS) field.settle();
  lastHour = hr;
  if (SCREEN.seed && OUTLINE && !HEADLESS && seedSync()) seed.step();
  step(); frameNo++;
}

function main() {
  const PLAY = opt('play', null);
  if (PLAY) return play(PLAY);
  const cols = FRAMES ? +opt('cols', 100) : (process.stdout.columns || 100);
  const rows = FRAMES ? +opt('rows', 24) : (process.stdout.rows || 30);
  BRAILLE = !ASCII && !HEADLESS && !!opt('braille', false);
  allocScreen(cols, rows - FOOT);
  applyOff([].concat(...optAll('off').map((v) => String(v).split(','))).map((s) => s.trim()).filter(Boolean));
  if (NOMAP) SCREEN.map = false;
  if (!CAPTIONS) SCREEN.captions = false;
  if (!OUTLINE) SCREEN.outline = false;
  initMap();
  discover();
  if (SERVE) startServer();
  if (REC_FILE && ASCII && !HEADLESS) { process.stderr.write('living: --record needs a colour terminal (not --ascii)\n'); process.exit(1); }
  if (REC_FILE) { recOpen(CW, CR + FOOT); mapNote = 'rec: ' + path.basename(REC_FILE); }
  if (HEADLESS) {
    setInterval(() => { pollAll(); }, 1000);
    setInterval(() => { discover(); }, 10000);
    setInterval(() => { tick(); recTick(); }, 1000 / FPS);
    if (rec) { const end = () => recClose(() => process.exit(0)); process.on('SIGINT', end); process.on('SIGTERM', end); }
    return;
  }
  if (GOURCE_EXPORT) {
    pollAll(); queue.sort((a, b) => a.t - b.t);
    const lines = queue.map(gourceLine).filter(Boolean);
    fs.writeFileSync(GOURCE_EXPORT, lines.join('\n') + (lines.length ? '\n' : ''));
    process.stderr.write('living: ' + lines.length + ' Gource lines -> ' + GOURCE_EXPORT + '\n'); process.exit(0);
  }
  if (FRAMES) {
    for (let f = 0; f < FRAMES; f++) { if (f % 20 === 0) pollAll(); tick(); if (rec) recFrame(render()); }
    process.stdout.write(render() + '\n'); recClose(); return;
  }
  const w = process.stdout;
  w.write('\x1b[?1049h\x1b[?25l\x1b[2J');
  const bye = () => { w.write('\x1b[0m\x1b[?25h\x1b[?1049l'); recClose(() => process.exit(0)); setTimeout(() => process.exit(0), 3000); };
  process.on('SIGINT', bye); process.on('SIGTERM', bye);
  if (process.stdin.isTTY) { process.stdin.setRawMode(true); process.stdin.on('data', (d) => { if (d[0] === 3 || d[0] === 113 || d[0] === 27) return bye(); const ch = String.fromCharCode(d[0]).toLowerCase();
    if (ch === 'c') toggle('captions'); else if (ch === 'v') toggle('outline');
    else if (ch === 'g' && !ASCII) { SEED_MODE = Seed.MODES[(Seed.MODES.indexOf(SEED_MODE) + 1) % Seed.MODES.length]; prev = null; }
    else if (ch === 'b' && !ASCII) { BRAILLE = !BRAILLE; allocScreen(CW, CR); prev = null; w.write('\x1b[2J'); if (rec) recWrite({ t: recNow(), size: [CW, CR + FOOT], braille: BRAILLE }); }
    else { const t = Core.TOGGLES.find((x) => x[0] === ch); if (t) toggle(t[1]); } }); }
  w.on('resize', () => { allocScreen(w.columns, w.rows - FOOT); prev = null; w.write('\x1b[2J'); if (rec) recWrite({ t: recNow(), size: [w.columns, w.rows] }); });
  setInterval(() => { pollAll(); }, 1000);
  setInterval(() => { discover(); }, 10000);
  setInterval(() => { tick(); const fr = render(); if (rec) recFrame(fr); w.write('\x1b[?2026h' + fr + '\x1b[?2026l'); }, 1000 / FPS);   // synchronized output: no tearing in Windows Terminal
}
main();
