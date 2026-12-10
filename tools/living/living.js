#!/usr/bin/env node
// living.js - the living console (prototype). A read-only watcher that draws an energy-gated cyclic cellular automaton
// in the terminal. Cells are fed by what running processes write to disk:
//   - every Claude Code transcript under ~/.claude/projects (interactive sessions, claude -p night parts, subagents):
//     a tool call, an edit, an error, plain text;
//   - git reflogs (.git/logs/HEAD of the repo and of each worktree): commits, checkouts, merges;
//   - night driver logs (tools/driver/state/*/logs/*/driver.log): part start / ok / FAIL / limit / network wait.
// The rule is almost nothing: a cell with energy advances its colour state when a neighbour is one state ahead
// (Griffeath's cyclic CA) and energy spreads and leaks away. Events pour energy in where they land (the same file
// lands on the same spot), so a working session swirls, a stalled one freezes, a dead one fades to black;
// commits bloom, failures scar red.
//
//   node tools/living/living.js                    live, Ctrl+C to quit
//   node tools/living/living.js --replay 00:30     replay tonight from 00:30 (local time), --speed 60 (default)
//   node tools/living/living.js --frames 40 --ascii --replay 00:30 --speed 600   test: print the last frame as text
//   options: --window 120 (minutes a transcript stays watched), --repo <path> (extra repos), --fps 10, --ascii
// Reads only. Source is ASCII; block characters are written as \u escapes and only to a VT-capable terminal.
'use strict';
const fs = require('fs');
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
const N_STATES = 8;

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
function emit(t, laneK, label, kind, spot) { queue.push({ t, lane: lane(laneK, label), kind, spot: spot || '' }); }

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
        if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(n)) emit(t, key, label, 'edit', fp);
        else if (/^(Bash|PowerShell)$/.test(n)) emit(t, key, label, /git\s+commit/.test(inp.command || '') ? 'commit' : 'cmd', String(inp.command || '').slice(0, 40));
        else if (/^(Read|Grep|Glob)$/.test(n)) emit(t, key, label, 'read', fp || inp.pattern || '');
        else if (/^(Agent|Task)$/.test(n)) emit(t, key, label, 'spawn', inp.description || '');
        else emit(t, key, label, 'tool', n);
      } else if (c.type === 'text' && c.text) emit(t, key, label, 'text', '');
      else if (c.type === 'thinking') emit(t, key, label, 'think', '');
    }
  } else if (j.type === 'user') {
    for (const c of content) if (c.type === 'tool_result' && c.is_error) emit(t, key, label, 'error', '');
  }
}

// git reflog line: "<old> <new> <who> <unix> <tz>\t<action>: <msg>"
function parseReflog(lanek, label) {
  return (ln) => {
    const m = /^\S+ \S+ .*? (\d{9,11}) [+-]\d{4}\t([^:]+)/.exec(ln); if (!m) return;
    const act = m[2];
    emit(+m[1] * 1000, lanek, label, /commit|merge/.test(act) ? 'commit' : 'git', act);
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
    if (kind) emit(d.getTime(), lanek, label, kind, s.slice(0, 40));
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

function discover() {
  const horizon = (REPLAY ? T0sim : Date.now()) - WINDOW_MIN * 60000;
  const fromStart = !!REPLAY;
  for (const f of walk(PROJECTS, 3, [])) {
    if (!f.endsWith('.jsonl') || tails.has(f)) continue;
    let st; try { st = fs.statSync(f); } catch (e) { continue; }
    if (st.mtimeMs >= horizon) tailFile(f, parseClaude, fromStart);
  }
  for (const r of repos) {
    const gd = path.join(r, '.git');
    const heads = [[path.join(gd, 'logs', 'HEAD'), r]];
    const wtDir = path.join(gd, 'worktrees');
    for (const w of fs.existsSync(wtDir) ? fs.readdirSync(wtDir) : []) {
      let wt = ''; try { wt = path.dirname(fs.readFileSync(path.join(gd, 'worktrees', w, 'gitdir'), 'utf8').trim()); } catch (e) { continue; }
      heads.push([path.join(gd, 'worktrees', w, 'logs', 'HEAD'), wt]);
    }
    for (const [h, wt] of heads) if (!tails.has(h) && fs.existsSync(h)) {
      const k = laneKey(wt); tailFile(h, parseReflog(k, k.split('/').pop()), fromStart);
    }
    for (const f of walk(path.join(r, 'tools', 'driver', 'state'), 4, [])) {
      if (path.basename(f) !== 'driver.log' || tails.has(f)) continue;
      const k = 'driver/' + f.split(path.sep).slice(-4, -2).join('/');
      tailFile(f, parseDriver(k, 'driver ' + f.split(path.sep).slice(-4, -3)[0], f), fromStart);
    }
  }
}
function pollAll() { for (const f of tails.keys()) tailFile(f, null, false); }

// ---------- the automaton ----------
// Three layers per pixel, each with a near-empty rule:
//   E  energy: spreads to the 8 neighbours and leaks away (half-life ~17 s at 10 fps). Only events pour it in.
//   S  cyclic state (Griffeath): a cell with energy steps to the next state when a neighbour is one ahead -> swirl.
//   C  colour as a heritable trait (after Phluxel's rule, r/cellular_automata): an empty cell with energy and a living
//      neighbour comes alive (~9% a step, scaled by energy) with the MEAN colour of its living neighbours plus a
//      zero-mean mutation; a living cell starved of energy dies back to black (Evochora's "a lineage lasts as long
//      as it finds energy"). Each session seeds its own colour, so its lineage drifts and seams form where two meet.
//   Scar: an error or a failed part marks red; it heals slowly.
let W = 0, H = 0, S, E, Scar, R, G, B, Live, S2, E2, R2, G2, B2, L2;
function alloc(w, h) {
  W = w; H = h; const n = W * H;
  S = new Uint8Array(n); E = new Float32Array(n); Scar = new Float32Array(n);
  R = new Float32Array(n); G = new Float32Array(n); B = new Float32Array(n); Live = new Uint8Array(n);
  S2 = new Uint8Array(n); E2 = new Float32Array(n); R2 = new Float32Array(n); G2 = new Float32Array(n); B2 = new Float32Array(n); L2 = new Uint8Array(n);
  for (let i = 0; i < n; i++) S[i] = (Math.random() * N_STATES) | 0;
}

const KIND = {          // radius, energy, spores (share of the blob that is seeded alive with the lane colour), scar
  read: [1, 0.25, 0.1, 0], think: [1, 0.15, 0, 0], text: [1, 0.3, 0.2, 0], tool: [2, 0.4, 0.2, 0], cmd: [2, 0.5, 0.3, 0],
  edit: [3, 0.9, 0.5, 0], spawn: [3, 0.7, 0.4, 0], start: [4, 0.8, 0.6, 0], git: [3, 0.6, 0.4, 0],
  commit: [6, 1.0, 0.8, 0], pass: [6, 1.0, 0.8, 0], error: [2, 0.3, 0, 0.7], fail: [6, 0.2, 0, 1], wait: [3, 0.1, 0, 0.3],
};
// columns: a source gets a column of its own the first time it pours energy in (not when its old history is read).
// With more than MAX_SLOTS sources the one silent longest gives its column up. Each column has its own hue, evenly
// spaced, so two sources never share a column or look alike.
const MAX_SLOTS = 6;
const slots = [];
function slotOf(l) {
  let k = slots.indexOf(l); if (k >= 0) return k;
  if (slots.length < MAX_SLOTS) k = slots.length;
  else { k = 0; for (let i = 1; i < slots.length; i++) if (slots[i].last < slots[k].last) k = i; }
  slots[k] = l; l.hue = (k * 360 / MAX_SLOTS + 20) % 360;
  return k;
}
function slotCount() { return Math.max(1, slots.length); }
const mutate = () => (Math.random() + Math.random() - 1) * 28;      // zero-mean (a biased mutation washes the colour out)
const clampC = (v) => v < 45 ? 45 : v > 255 ? 255 : v;
function inject(ev) {
  const [r, en, spore, sc] = KIND[ev.kind] || KIND.tool;
  const slot = slotOf(ev.lane); const n = slotCount(); const lw = W / n;
  const h = hash(ev.spot || String(Math.random()));
  const cx = Math.floor(slot * lw + lw * 0.15 + (h % 1000) / 1000 * lw * 0.7);
  const cy = Math.floor(((h >>> 10) % 1000) / 1000 * H);
  const [lr, lg, lb] = hsv(ev.lane.hue, 0.75, 1);
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (dx * dx + dy * dy > r * r + 1) continue;
    const x = (cx + dx + W) % W, y = (cy + dy + H) % H, i = y * W + x;
    E[i] += en * (1 - E[i]) * 0.6;                                   // saturating: a busy spot stays bright, not white
    if (spore && Math.random() < spore) { Live[i] = 1; R[i] = clampC(lr + mutate()); G[i] = clampC(lg + mutate()); B[i] = clampC(lb + mutate()); S[i] = (Math.random() * N_STATES) | 0; }
    if (sc) Scar[i] = Math.min(1, Scar[i] + sc);
  }
  ev.lane.last = Math.max(ev.lane.last, ev.t); ev.lane.lastKind = ev.kind; ev.lane.lastSpot = ev.spot; ev.lane.count++;
}
function step() {
  for (let y = 0; y < H; y++) {
    const ym = ((y - 1 + H) % H) * W, y0 = y * W, yp = ((y + 1) % H) * W;
    for (let x = 0; x < W; x++) {
      const xm = (x - 1 + W) % W, xp = (x + 1) % W, i = y0 + x;
      const nb = [ym + xm, ym + x, ym + xp, y0 + xm, y0 + xp, yp + xm, yp + x, yp + xp];
      let sum = 0, ahead = 0, live = 0, pr = 0, pg = 0, pb = 0; const nxt = (S[i] + 1) % N_STATES;
      for (const k of nb) { sum += E[k]; if (S[k] === nxt) ahead++; if (Live[k]) { live++; pr += R[k]; pg += G[k]; pb += B[k]; } }
      const e = E[i];
      E2[i] = (e * 0.55 + (sum / 8) * 0.45) * 0.993;                // spread + leak (half-life ~10 s at 10 fps)
      S2[i] = (e > 0.06 && ahead >= 1 && Math.random() < e * 1.6) ? nxt : S[i];
      if (Live[i]) {                                                    // starve: dies when its energy is gone
        const dies = e < 0.03 && Math.random() < 0.02;
        L2[i] = dies ? 0 : 1; R2[i] = R[i]; G2[i] = G[i]; B2[i] = B[i];
      } else if (live && e > 0.05 && Math.random() < 0.09 * Math.min(1, e * 2)) {   // colonise: inherit the mean + mutation
        L2[i] = 1; R2[i] = clampC(pr / live + mutate()); G2[i] = clampC(pg / live + mutate()); B2[i] = clampC(pb / live + mutate());
      } else { L2[i] = 0; }
      Scar[i] *= 0.9993;
    }
  }
  [S, S2] = [S2, S]; [E, E2] = [E2, E]; [R, R2] = [R2, R]; [G, G2] = [G2, G]; [B, B2] = [B2, B]; [Live, L2] = [L2, Live];
}

// ---------- rendering ----------
function hsv(h, s, v) {
  const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)].map((c) => Math.round(c * 255));
}
const laneArr = () => [...lanes.values()];
function colorAt(i) {
  const e = E[i], sc = Scar[i];
  let r = 0, g = 0, b = 0;
  if (Live[i]) {
    // brightness: the energy, with the cyclic state as a shimmer that only moves while there is energy
    const v = 0.18 + 0.82 * Math.pow(Math.min(1, e * 1.5), 0.5) * (0.8 + 0.2 * Math.sin(S[i] * Math.PI * 2 / N_STATES));
    r = R[i] * v; g = G[i] * v; b = B[i] * v;
  } else { const v = Math.min(40, e * 60); r = g = b = v; }        // energy with nothing living on it: a faint grey haze
  if (sc > 0.02) { r = r * (1 - sc) + 200 * sc; g = g * (1 - sc); b = b * (1 - sc) + 20 * sc; }
  return [Math.round(r) & 0xf8, Math.round(g) & 0xf8, Math.round(b) & 0xf8];
}
const RAMP = ' .:-=+*#%@';
function asciiAt(i) {
  if (Scar[i] > 0.2 && Scar[i] > E[i]) return 'x';
  const v = Live[i] ? 0.2 + 0.8 * Math.min(1, E[i] * 1.5) : Math.min(0.15, E[i]);
  return RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))];
}

// the footer: one row per active session, a meter after Freehand's (context size, output tokens, time up)
const ago = (ms) => ms < 0 ? 'now' : ms < 60000 ? Math.round(ms / 1000) + 's' : ms < 3600000 ? Math.round(ms / 60000) + 'm' : Math.floor(ms / 3600000) + 'h' + String(Math.round(ms % 3600000 / 60000)).padStart(2, '0');
const kfmt = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(n);
const FOOT = 4;
function footerRows(cols) {
  const t = simNow();
  const ls = laneArr().filter((l) => l.last && l.last <= t).sort((a, b) => b.last - a.last).slice(0, FOOT - 1);
  const clock = new Date(t).toTimeString().slice(0, 8) + (REPLAY ? '  replay x' + SPEED : '  live') + '  ' + lanes.size + ' sources, ' + tails.size + ' files';
  const rows = [ASCII ? clock : `\x1b[38;2;140;140;140m${clock}\x1b[0m`];
  for (const l of ls) {
    const age = t - l.last; const mood = age < 90000 ? 'alive' : age < 600000 ? 'quiet' : 'still';
    const meter = l.ctx ? `ctx ${kfmt(l.ctx)}  out ${kfmt(l.out)}` : '';
    const up = l.first ? 'up ' + ago(t - l.first) : '';
    const spot = String(l.lastSpot || '').replace(/\s+/g, ' ').split(/[\\/]/).pop().slice(0, 28);
    const plain = `${l.label.slice(0, 26).padEnd(26)} ${mood.padEnd(5)} ${ago(age).padStart(5)}  ${(l.lastKind || '-').padEnd(6)} ${meter.padEnd(20)} ${up.padEnd(9)} ${spot}`;
    if (ASCII) { rows.push(('# ' + plain).slice(0, cols)); continue; }
    const [r, g, b] = hsv(l.hue, 0.75, 1); const mc = mood === 'alive' ? '32' : mood === 'quiet' ? '33' : '31';
    rows.push((`\x1b[38;2;${r};${g};${b}m\u25a0\x1b[0m ${l.label.slice(0, 26).padEnd(26)} \x1b[${mc}m${mood.padEnd(5)} ${ago(age).padStart(5)}\x1b[0m  ` +
      `${(l.lastKind || '-').padEnd(6)} \x1b[2m${meter.padEnd(20)} ${up.padEnd(9)} ${spot}\x1b[0m`));
  }
  while (rows.length < FOOT) rows.push('');
  return rows;
}

let prev = null;
function render() {
  const rows = H / 2;
  if (ASCII) {
    const lines = [];
    for (let y = 0; y < H; y += 2) { let s = ''; for (let x = 0; x < W; x++) { const a = asciiAt(y * W + x), b = asciiAt((y + 1) * W + x); s += RAMP.indexOf(a) >= RAMP.indexOf(b) || a === 'x' ? a : b; } lines.push(s); }
    return lines.concat(footerRows(W)).join('\n');
  }
  let out = ''; const cur = new Array(W * rows);
  for (let y = 0; y < rows; y++) {
    let lastPos = -2;
    for (let x = 0; x < W; x++) {
      const top = colorAt(2 * y * W + x), bot = colorAt((2 * y + 1) * W + x);
      const key = top.join(',') + ';' + bot.join(',');
      cur[y * W + x] = key;
      if (prev && prev[y * W + x] === key) continue;
      if (lastPos !== x - 1) out += `\x1b[${y + 1};${x + 1}H`;
      out += `\x1b[38;2;${top[0]};${top[1]};${top[2]}m\x1b[48;2;${bot[0]};${bot[1]};${bot[2]}m\u2580`;
      lastPos = x;
    }
  }
  prev = cur;
  return out + '\x1b[0m' + footerRows(W).map((r, k) => `\x1b[${rows + 1 + k};1H\x1b[2K` + r).join('');
}

// ---------- main loop ----------
function tick() {
  const t = simNow();
  queue.sort((a, b) => a.t - b.t);
  let k = 0; while (k < queue.length && queue[k].t <= t) k++;
  const due = queue.splice(0, k);
  // in live mode history older than the window start counts only towards the footer, faded in at reduced strength
  for (const ev of due) {
    if (t - ev.t > 180000) { ev.lane.last = Math.max(ev.lane.last, ev.t); ev.lane.lastKind = ev.kind; continue; }
    inject(ev);
  }
  step(); frameNo++;
}

function main() {
  const cols = FRAMES ? +opt('cols', 100) : (process.stdout.columns || 100);
  const rows = FRAMES ? +opt('rows', 24) : (process.stdout.rows || 30);
  alloc(cols, (rows - FOOT) * 2);
  discover();
  if (FRAMES) { for (let f = 0; f < FRAMES; f++) { if (f % 20 === 0) pollAll(); tick(); } process.stdout.write(render() + '\n'); return; }
  const w = process.stdout;
  w.write('\x1b[?1049h\x1b[?25l\x1b[2J');
  const bye = () => { w.write('\x1b[0m\x1b[?25h\x1b[?1049l'); process.exit(0); };
  process.on('SIGINT', bye); process.on('SIGTERM', bye);
  if (process.stdin.isTTY) { process.stdin.setRawMode(true); process.stdin.on('data', (d) => { if (d[0] === 3 || d[0] === 113 || d[0] === 27) bye(); }); }
  w.on('resize', () => { alloc(w.columns, (w.rows - FOOT) * 2); prev = null; w.write('\x1b[2J'); });
  setInterval(() => { pollAll(); }, 1000);
  setInterval(() => { discover(); }, 10000);
  setInterval(() => { tick(); w.write('\x1b[?2026h' + render() + '\x1b[?2026l'); }, 1000 / FPS);   // synchronized output: no tearing in Windows Terminal
}
main();
