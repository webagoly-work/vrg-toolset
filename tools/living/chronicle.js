#!/usr/bin/env node
// chronicle.js - the devline chronicle: a living view of a Dev Night. Time runs left to right. Each repo's base branch
// is a line; under it every devline (dn/<code>) of the night is a lane of its own that forks off the base when its
// worktree was made, carries its commits and its log.md batches as nodes, and joins the base again where Tower merged
// it. Under the drawing runs the living console's automaton (core.js): every node, as it appears, pours energy into
// the field at its place, plants life, sends a ripple and calls the lane's walker, so a busy devline glows and a quiet
// one goes dark.
// Sources, read-only: the dev-night registry (<state>/<night>/devlines.json), each devline's log.md in its state folder,
// and git (log --first-parent of the base and of each dn/<code> branch; a merged and deleted branch is found through
// its merge commit on the base).
//
//   node tools/living/chronicle.js                      live (polls every 5 s), the newest night; q quits
//   node tools/living/chronicle.js --replay [secs]      the night replayed in secs seconds (default 60): space pause,
//                                                       r from the start, q quit; --loop starts again at the end
//   node tools/living/chronicle.js --night 2026-12-12   a given night; --state <dir> another state root
//   node tools/living/chronicle.js --json               the model (lanes, nodes, times) as JSON, then exits
//   node tools/living/chronicle.js --frames 40 --ascii  test: the last frame as text (--now <ISO> fixes the clock)
//   switches (keys): w weather (the automaton under the drawing), b batches (log.md nodes), n names, x time axis;
//   --off weather,batches start with some off.
// Our own code; ASCII source (Hungarian text as \u escapes).
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');
const Core = require('./core.js');

// the chronicle's own switches, in the TOGGLES shape: key, id, name (Hungarian), whose
const TOGGLES = [
  ['w', 'weather', 'id\u0151j\u00e1r\u00e1s', 'chronicle'], ['b', 'batches', 'k\u00f6tegek', 'chronicle'],
  ['n', 'labels', 'nevek', 'chronicle'], ['x', 'axis', 'id\u0151tengely', 'chronicle'],
];
const LEGEND = [['o', 'commit'], ['|', 'k\u00f6teg (napl\u00f3)'], ['\u25c6', '\u00f6sszef\u00e9s\u00fcl\u00e9s'], ['\u2571', 'el\u00e1gaz\u00e1s']];
const KIND_HU = { commit: 'commit', batch: 'k\u00f6teg', merge: '\u00f6sszef\u00e9s\u00fcl\u00e9s', fork: 'el\u00e1gaz\u00e1s' };

// ---------- sources ----------
function stateRoot() { return path.join(os.homedir(), '.claude', 'skills', 'dev-night', 'state'); }
// the night folder: the given one, else the newest that has a registry
function findNight(root, night) {
  if (night) { const d = path.join(root, night); return fs.existsSync(path.join(d, 'devlines.json')) ? d : null; }
  let names = []; try { names = fs.readdirSync(root); } catch (e) { return null; }
  names = names.filter((n) => /^\d{4}-\d{2}-\d{2}$/.test(n) && fs.existsSync(path.join(root, n, 'devlines.json'))).sort();
  return names.length ? path.join(root, names[names.length - 1]) : null;
}
const stripBom = (s) => String(s).replace(/^\ufeff/, '');
function readRegistry(file) {
  const raw = JSON.parse(stripBom(fs.readFileSync(file, 'utf8')));
  const list = Array.isArray(raw) ? raw : raw && Array.isArray(raw.devlines) ? raw.devlines : [];
  return list.filter((d) => d && d.code).map((d) => ({
    code: String(d.code), repo: String(d.repo || path.basename(d.repoPath || '') || 'repo'), repoPath: d.repoPath || '',
    base: d.base || 'main', branch: d.branch || 'dn/' + String(d.code).toLowerCase(), created: d.created ? Date.parse(d.created) : NaN,
    status: d.status || '', state: d.state || '', closed: d.closed ? Date.parse(d.closed) : NaN,
  }));
}

// log.md batch lines: a time (HH:MM, or a date and a time) near the start of a line that is not a heading of the file.
// A bare HH:MM is put on the day that keeps it closest after ref (the devline's start), a few hours back allowed.
function parseLog(text, ref) {
  const out = [];
  for (const ln of stripBom(text || '').split(/\r?\n/)) {
    const m = /^\s*(?:[-*#>]+\s*)?(?:\*\*)?\s*(?:(\d{4}-\d{2}-\d{2})[ T])?(\d{1,2}):(\d{2})(?::\d{2})?\b\s*(?:\*\*)?\s*[\u00b7:|\-\u2013\u2014]*\s*(.*)$/.exec(ln);
    if (!m) continue;
    const h = +m[2], mi = +m[3]; if (h > 23 || mi > 59) continue;
    let t;
    if (m[1]) { const d = new Date(m[1] + 'T00:00:00'); d.setHours(h, mi, 0, 0); t = d.getTime(); }
    else {
      const base = new Date(isFinite(ref) ? ref : Date.now()); base.setHours(h, mi, 0, 0); t = base.getTime();
      if (isFinite(ref)) { while (t < ref - 6 * 3600e3) t += 86400e3; while (t > ref + 30 * 3600e3) t -= 86400e3; }
    }
    out.push({ t, text: m[4].trim() });
  }
  return out.sort((a, b) => a.t - b.t);
}

function gitRun(repo, args) {
  try { return cp.execFileSync('git', ['-C', repo].concat(args), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }); }
  catch (e) { return ''; }
}
// first-parent history of a ref, newest first: [{h, p: [parents], t (ms), s (subject)}]
function firstParent(git, repo, ref, n) {
  const out = git(repo, ['log', '--first-parent', '-n', String(n), '--format=%H%x09%P%x09%ct%x09%s', ref, '--']);
  return out.split('\n').filter(Boolean).map((l) => { const [h, p, t, ...s] = l.split('\t'); return { h, p: p ? p.split(' ') : [], t: +t * 1000, s: s.join('\t') }; });
}

// ---------- the model ----------
// reg: readRegistry's list. opts: { now (ms), git (repo, args) -> stdout, readLog (dev) -> text|null, depth }
function buildModel(reg, opts) {
  opts = opts || {};
  const git = opts.git || gitRun, now = opts.now || Date.now(), depth = opts.depth || 3000;
  const readLog = opts.readLog || ((d) => { try { return fs.readFileSync(path.join(d.state, 'log.md'), 'utf8'); } catch (e) { return null; } });
  const bases = [], lanes = [];
  const byBase = new Map();
  for (const d of reg) {
    const key = (d.repoPath || d.repo).toLowerCase() + '|' + d.base;
    let b = byBase.get(key);
    if (!b) {
      const list = d.repoPath ? firstParent(git, d.repoPath, d.base, depth) : [];
      b = { id: d.repo + ':' + d.base, repo: d.repo, repoPath: d.repoPath, base: d.base, list, set: new Map(list.map((c) => [c.h, c])), nodes: [] };
      byBase.set(key, b); bases.push(b);
    }
    // the branch tip: its ref, else the second parent of a merge on the base that names it
    let tip = d.repoPath ? git(d.repoPath, ['rev-parse', '--verify', '-q', 'refs/heads/' + d.branch]).trim() : '';
    if (!tip) { const m = b.list.find((c) => c.p.length > 1 && c.s.toLowerCase().includes(d.branch.toLowerCase())); if (m) tip = m.p[1]; }
    const commits = []; let fork = null;
    if (tip) {
      for (const c of firstParent(git, d.repoPath, tip, depth)) { if (b.set.has(c.h)) { fork = c; break; } commits.push(c); }
    }
    commits.reverse();
    const own = new Set(commits.map((c) => c.h));
    const joins = b.list.filter((c) => c.p.length > 1 && (own.has(c.p[1]) || (tip && c.p[1] === tip))).map((c) => ({ t: c.t, h: c.h, s: c.s })).sort((x, y) => x.t - y.t);
    const tFork = isFinite(d.created) ? d.created : commits.length ? commits[0].t - 60e3 : fork ? fork.t : now;
    const nodes = commits.map((c) => ({ t: c.t, kind: 'commit', h: c.h, s: c.s }));
    for (const e of parseLog(readLog(d), tFork)) nodes.push({ t: e.t, kind: 'batch', s: e.text });
    nodes.sort((x, y) => x.t - y.t);
    const closed = /closed|merged|done/i.test(d.status);
    const end = joins.length && closed ? joins[joins.length - 1].t : isFinite(d.closed) ? d.closed : now;
    lanes.push({ code: d.code, base: b.id, branch: d.branch, status: d.status, fork: { t: tFork, h: fork ? fork.h : null }, nodes, joins, end: Math.max(end, tFork) });
  }
  // the window: from a little before the first fork to now (or the last thing that happened, if later)
  let t0 = Infinity, t1 = now;
  for (const l of lanes) { t0 = Math.min(t0, l.fork.t); for (const n of l.nodes) { t0 = Math.min(t0, n.t); t1 = Math.max(t1, n.t); } for (const j of l.joins) t1 = Math.max(t1, j.t); }
  if (!isFinite(t0)) t0 = now - 3600e3;
  const pad = Math.max(5 * 60e3, (t1 - t0) * 0.04); t0 -= pad;
  for (const b of bases) {
    for (const c of b.list) {
      if (c.t < t0 || c.t > t1) continue;
      const from = c.p.length > 1 ? lanes.find((l) => l.base === b.id && l.joins.some((j) => j.h === c.h)) : null;
      b.nodes.push({ t: c.t, kind: c.p.length > 1 ? 'merge' : 'commit', h: c.h, s: c.s, from: from ? from.code : null });
    }
    b.nodes.sort((x, y) => x.t - y.t);
  }
  return {
    format: 'vrg-chronicle', version: 1, t0, t1, now,
    bases: bases.map((b) => ({ id: b.id, repo: b.repo, base: b.base, nodes: b.nodes })),
    lanes,
  };
}

// ---------- layout and drawing (pixels: W x H, two per character row) ----------
const G = { base: 1, lane: 2, link: 3, commit: 4, batch: 5, merge: 6, now: 7, bcommit: 8 };
const ASCII_OF = { 0: '', 1: '=', 2: '-', 3: '/', 4: 'o', 5: '|', 6: '*', 7: ':', 8: '.' };
const PRIO = [0, 2, 1, 3, 6, 5, 7, 0.5, 4];        // which glyph wins when two pixels share a character
// tracks: each base, then its lanes; y on even pixel rows so a lane and its name share a character row
function layout(model, W, H, labelW) {
  const tracks = [];
  for (const b of model.bases) { tracks.push({ kind: 'base', ref: b }); for (const l of model.lanes) if (l.base === b.id) tracks.push({ kind: 'lane', ref: l }); }
  const top = 2, avail = Math.max(2, H - top - 2);
  let gap = Math.floor(avail / Math.max(1, tracks.length)); gap = Math.max(2, Math.min(8, gap - (gap % 2)));
  tracks.forEach((tr, k) => { tr.y = Math.min(H - 2, top + k * gap); });
  const x0 = labelW, x1 = W - 2, span = Math.max(1, model.t1 - model.t0);
  const X = (t) => Math.max(x0, Math.min(x1, Math.round(x0 + (t - model.t0) / span * (x1 - x0))));
  return { tracks, X, gap, x0, x1 };
}

function createChronicle(W, H, opts) {
  opts = opts || {};
  const rnd = opts.rnd || Math.random;
  const field = Core.createField(W, H, rnd);
  for (const id of ['terrain', 'channels', 'pulses']) field.setFeature(id, false);
  const sw = { weather: true, batches: true, labels: true, axis: true };
  const coreLane = new Map();                     // code or base id -> a core.js lane ({ last, hue })
  const seen = new Set();                         // nodes already poured into the field
  let model = null, L = null, labelW = 0, lastEvent = null;
  const glyph = new Uint8Array(W * H), col = new Uint32Array(W * H);
  const laneOf = (id) => { let l = coreLane.get(id); if (!l) { l = { last: 0, key: id }; coreLane.set(id, l); field.slotOf(l); } return l; };
  const hueRGB = (id, v) => Core.hsv(laneOf(id).hue, 0.7, v);
  const nodeKey = (id, n) => id + '|' + n.kind + '|' + (n.h || '') + '|' + n.t + '|' + (n.s || '');

  function setModel(m) {
    model = m;
    labelW = 2 + Math.min(14, Math.max(4, ...m.bases.map((b) => b.repo.length + b.base.length + 2), ...m.lanes.map((l) => l.code.length + 2)));
    L = layout(m, W, H, labelW);
    for (const tr of L.tracks) laneOf(tr.kind === 'base' ? tr.ref.id : tr.ref.code);
  }
  // every node up to cursor t, oldest first, with where it lands
  function events(t) {
    const out = [];
    for (const tr of L.tracks) {
      if (tr.kind === 'base') { for (const n of tr.ref.nodes) if (n.t <= t) out.push({ id: tr.ref.id, n, x: L.X(n.t), y: tr.y }); continue; }
      const l = tr.ref;
      if (l.fork.t <= t) out.push({ id: l.code, n: { t: l.fork.t, kind: 'fork', s: l.branch }, x: L.X(l.fork.t), y: tr.y });
      for (const n of l.nodes) if (n.t <= t && (sw.batches || n.kind !== 'batch')) out.push({ id: l.code, n, x: L.X(n.t), y: tr.y });
    }
    return out.sort((a, b) => a.n.t - b.n.t);
  }
  // pour into the field what is new up to t; quiet: mark it seen without pouring (what happened long ago)
  const CORE_KIND = { commit: 'commit', batch: 'pass', merge: 'commit', fork: 'start' };
  function feed(t, quietBefore) {
    for (const e of events(t)) {
      const k = nodeKey(e.id, e.n); if (seen.has(k)) continue; seen.add(k);
      lastEvent = e;
      if (quietBefore != null && e.n.t < quietBefore) continue;
      const lane = laneOf(e.id); lane.last = e.n.t;
      if (sw.weather) field.inject(lane, CORE_KIND[e.n.kind] || 'tool', { x: e.x, y: e.y });
    }
  }
  function step() { if (sw.weather) field.step(); }

  // the drawing up to cursor t
  function draw(t) {
    glyph.fill(0); col.fill(0);
    const put = (x, y, g, rgb) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (PRIO[g] >= PRIO[glyph[i]]) { glyph[i] = g; col[i] = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]; } };
    const hline = (xa, xb, y, g, rgb) => { for (let x = xa; x <= xb; x++) put(x, y, g, rgb); };
    const seg = (xa, ya, xb, yb, g, rgb) => { const n = Math.max(Math.abs(xb - xa), Math.abs(yb - ya), 1); for (let s = 0; s <= n; s++) put(Math.round(xa + (xb - xa) * s / n), Math.round(ya + (yb - ya) * s / n), g, rgb); };
    const xt = L.X(t);
    const baseY = new Map();
    for (const tr of L.tracks) if (tr.kind === 'base') { baseY.set(tr.ref.id, tr.y); hline(L.x0, xt, tr.y, G.base, [70, 80, 105]); }
    for (const tr of L.tracks) {
      if (tr.kind !== 'lane') continue;
      const l = tr.ref; if (l.fork.t > t) continue;
      const by = baseY.get(l.base), fx = L.X(l.fork.t), dim = hueRGB(l.code, 0.5);
      const ex = L.X(Math.min(t, l.end));
      const dx = Math.max(1, Math.min(tr.y - by, ex - fx));            // the fork leaves the base on a diagonal
      seg(fx, by, fx + dx, tr.y, G.link, dim);
      hline(fx + dx, Math.max(fx + dx, ex), tr.y, G.lane, dim);
      for (const j of l.joins) if (j.t <= t) { const jx = L.X(j.t); seg(Math.max(fx + dx, jx - Math.max(1, tr.y - by)), tr.y, jx, by, G.link, dim); }
    }
    for (const e of events(t)) {
      const { x, y, n } = e;
      if (n.kind === 'fork') continue;
      if (n.kind === 'batch') { const c = [235, 190, 90]; put(x, y - 1, G.batch, c); put(x, y, G.batch, c); put(x, y + 1, G.batch, c); continue; }
      if (n.kind === 'merge') { const c = [250, 220, 120]; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + a, y + b, G.merge, c); continue; }
      if (e.id.includes(':')) { put(x, y, G.bcommit, [150, 160, 190]); continue; }     // a commit straight on the base
      const c = hueRGB(e.id, 1); put(x, y, G.commit, c); put(x - 1, y, G.commit, c); put(x + 1, y, G.commit, c); put(x, y - 1, G.commit, c);
    }
    if (xt < L.x1) for (let y = 0; y < H; y += 2) put(xt, y, G.now, [60, 60, 70]);
  }
  const OVER = { 1: 0.85, 2: 0.8, 3: 0.8, 4: 1, 5: 1, 6: 1, 7: 0.5, 8: 1 };
  function colorAt(i) {
    const w = sw.weather ? field.colorAt(i) : [0, 0, 0];
    const g = glyph[i]; if (!g) return w;
    const a = OVER[g], c = col[i];
    return [((c >> 16) & 255) * a + w[0] * (1 - a), ((c >> 8) & 255) * a + w[1] * (1 - a), (c & 255) * a + w[2] * (1 - a)].map((v) => Math.round(Math.min(255, v)));
  }
  // names at the start of each track: Map(character index -> [char, level, fg])
  function labels(cols) {
    const out = new Map(); if (!sw.labels) return out;
    for (const tr of L.tracks) {
      const row = tr.y >> 1;
      const id = tr.kind === 'base' ? tr.ref.id : tr.ref.code;
      const joined = tr.kind === 'lane' && tr.ref.joins.length;
      const text = (tr.kind === 'base' ? tr.ref.repo + ' ' + tr.ref.base : ' ' + tr.ref.code + (joined ? ' \u2713' : '')).slice(0, labelW - 1);
      const fg = tr.kind === 'base' ? [200, 205, 225] : hueRGB(id, 1);
      for (let k = 0; k < text.length && k < cols; k++) out.set(row * cols + k, [text[k], tr.kind === 'base' ? 0 : 1, fg]);
    }
    return out;
  }
  function axisRow(cols) {
    const row = new Array(cols).fill(' ');
    if (!sw.axis || !model) return row.join('');
    const span = model.t1 - model.t0, step = [5, 10, 15, 30, 60, 120, 240, 480].map((m) => m * 60e3).find((s) => span / s <= Math.max(2, (cols - labelW) / 8)) || 960 * 60e3;
    for (let t = Math.ceil(model.t0 / step) * step; t <= model.t1; t += step) {
      const x = L.X(t), s = '\u2502' + new Date(t).toTimeString().slice(0, 5);
      if (x + s.length > cols) break;
      if (row.slice(x, x + s.length + 1).some((c) => c !== ' ')) continue;
      for (let k = 0; k < s.length; k++) row[x + k] = s[k];
    }
    return row.join('');
  }
  function caption() {
    if (!lastEvent) return '';
    const e = lastEvent, who = e.id.includes(':') ? e.id.split(':')[1] : e.id;
    const what = e.n.kind === 'merge' && e.n.from ? e.n.from : (e.n.s || '');
    return new Date(e.n.t).toTimeString().slice(0, 5) + ' ' + who + ' \u00b7 ' + KIND_HU[e.n.kind] + (what ? ': ' + what : '');
  }
  function setSwitch(id, on) {
    if (!(id in sw)) return; sw[id] = !!on;
    if (id === 'weather' && !on) { field.resize(W, H); }
  }
  return { W, H, field, setModel, feed, step, draw, colorAt, labels, axisRow, caption, setSwitch, sw, model: () => model, layout: () => L, glyphAt: (i) => glyph[i], laneOf };
}

// ---------- terminal output ----------
// half-blocks, only what changed since the last frame (as living.js)
function renderHalf(ch, cols, rows, prev) {
  let out = ''; const cur = new Array(cols * rows); const W = ch.W; const labels = ch.labels(cols);
  for (let y = 0; y < rows; y++) {
    let lastPos = -2;
    for (let x = 0; x < cols; x++) {
      const top = ch.colorAt(2 * y * W + x), bot = ch.colorAt((2 * y + 1) * W + x);
      const lab = labels.get(y * cols + x);
      const key = (lab ? 'L' + lab[0] + lab[2] : '') + top.join(',') + ';' + bot.join(',');
      cur[y * cols + x] = key;
      if (prev && prev[y * cols + x] === key) continue;
      if (lastPos !== x - 1) out += `\x1b[${y + 1};${x + 1}H`;
      if (lab) {
        const bg = [(top[0] + bot[0]) >> 2, (top[1] + bot[1]) >> 2, (top[2] + bot[2]) >> 2], fg = lab[2];
        out += `\x1b[38;2;${fg[0]};${fg[1]};${fg[2]}m\x1b[48;2;${bg[0]};${bg[1]};${bg[2]}m${lab[1] === 0 ? '\x1b[1m' : ''}${lab[0]}\x1b[22m`;
      } else out += `\x1b[38;2;${top[0]};${top[1]};${top[2]}m\x1b[48;2;${bot[0]};${bot[1]};${bot[2]}m\u2580`;
      lastPos = x;
    }
  }
  return { out: out + '\x1b[0m', cur };
}
// text only (tests, a pipe): the drawing's glyphs, the field as a faint ramp, the names on top
function renderAscii(ch, cols, rows) {
  const W = ch.W, labels = ch.labels(cols), lines = [];
  const PR = [0, 2, 1, 3, 6, 5, 7, 0.5, 4];
  for (let y = 0; y < rows; y++) {
    let s = '';
    for (let x = 0; x < cols; x++) {
      const lab = labels.get(y * cols + x); if (lab) { s += lab[0]; continue; }
      const a = ch.glyphAt(2 * y * W + x), b = ch.glyphAt((2 * y + 1) * W + x);
      const g = PR[a] >= PR[b] ? a : b;
      if (g) { s += ASCII_OF[g]; continue; }
      const c = ch.colorAt(2 * y * W + x), d = ch.colorAt((2 * y + 1) * W + x);
      const v = Math.max(c[0] + c[1] + c[2], d[0] + d[1] + d[2]);
      s += v > 300 ? ':' : v > 90 ? '.' : ' ';
    }
    lines.push(s.replace(/\s+$/, ''));
  }
  return lines;
}
function footer(ch, cols, extra) {
  const sw = TOGGLES.map(([k, id, name]) => k + ' ' + name + (ch.sw[id] ? '' : ' (ki)')).join('  ');
  const leg = LEGEND.map(([s, m]) => s + ' ' + m).join('  ');
  return [ch.axisRow(cols), (ch.caption() || ' ').slice(0, cols), (leg + '   ' + sw + (extra ? '   ' + extra : '')).slice(0, cols)];
}

// ---------- main ----------
// the model of a night as the page view and --json give it: { state, night, now } (all optional) -> model, or null when
// there is no registry. The registry is read again each call (a devline opened meanwhile appears).
function loadNight(o) {
  o = o || {};
  const nightDir = findNight(o.state || stateRoot(), o.night || null);
  if (!nightDir) return null;
  const reg = readRegistry(path.join(nightDir, 'devlines.json'));
  for (const d of reg) if (!d.state) d.state = path.join(nightDir, d.code);
  const m = buildModel(reg, { now: o.now || Date.now(), git: o.git });
  m.night = path.basename(nightDir);
  return m;
}
// the model without any text (commit subjects, log lines, merge messages): for a viewer that gets no labels
function stripText(m) {
  const n = (x) => Object.assign({}, x, { s: '' });
  return Object.assign({}, m, {
    bases: m.bases.map((b) => Object.assign({}, b, { nodes: b.nodes.map(n) })),
    lanes: m.lanes.map((l) => Object.assign({}, l, { nodes: l.nodes.map(n), joins: l.joins.map(n) })),
  });
}

function main(argv) {
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
  const root = typeof opt('state', null) === 'string' ? opt('state') : stateRoot();
  const nightDir = findNight(root, typeof opt('night', null) === 'string' ? opt('night') : null);
  if (!nightDir) { process.stderr.write('no Dev Night registry under ' + root + '\n'); return 1; }
  const fixedNow = typeof opt('now', null) === 'string' ? Date.parse(opt('now')) : null;
  const load = () => loadNight({ state: root, night: path.basename(nightDir), now: fixedNow || Date.now() });
  if (opt('json', false)) { process.stdout.write(JSON.stringify(load(), null, 1) + '\n'); return 0; }

  const FRAMES = +opt('frames', 0), ASCII = !!opt('ascii', false) || (!FRAMES && !process.stdout.isTTY);
  const REPLAY = opt('replay', null), LOOP = !!opt('loop', false);
  const cols = FRAMES ? +opt('cols', 100) : (process.stdout.columns || 100), rows = FRAMES ? +opt('rows', 24) : (process.stdout.rows || 30);
  const FOOT = 3, prow = Math.max(4, rows - FOOT);
  let seed = 7; const rnd = FRAMES ? () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296) : Math.random;
  const ch = createChronicle(cols, prow * 2, { rnd });
  const off = typeof opt('off', null) === 'string' ? opt('off').split(',') : [];
  for (const id of off) ch.setSwitch(id.trim(), false);
  let model = load(); ch.setModel(model);
  const replaySecs = REPLAY === true ? 60 : REPLAY ? +REPLAY || 60 : 0;
  let cursor = replaySecs ? model.t0 : model.now, paused = false;
  const advance = (dtMs) => { if (replaySecs && !paused) cursor = Math.min(model.t1, cursor + (model.t1 - model.t0) * dtMs / (replaySecs * 1000)); };
  if (!replaySecs) ch.feed(cursor, cursor - 15 * 60e3);         // live: the last 15 minutes pour in, older is history

  if (FRAMES) {
    for (let k = 0; k < FRAMES; k++) { advance(100); ch.feed(cursor); ch.step(); }
    ch.draw(cursor);
    process.stdout.write(renderAscii(ch, cols, prow).concat(footer(ch, cols)).join('\n') + '\n');
    return 0;
  }
  if (ASCII) { ch.feed(model.t1); ch.draw(model.t1); process.stdout.write(renderAscii(ch, cols, prow).concat(footer(ch, cols)).join('\n') + '\n'); return 0; }

  const w = process.stdout; let prev = null, lastPoll = Date.now(), last = Date.now();
  w.write('\x1b[?1049h\x1b[?25l\x1b[2J\x1b]0;VRG Dev Night kronika\x07');
  const quit = () => { clearInterval(timer); w.write('\x1b[0m\x1b[?25h\x1b[?1049l'); process.exit(0); };
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8');
    process.stdin.on('data', (k) => {
      if (k === 'q' || k === '\x03' || k === '\x1b') return quit();
      if (k === ' ' && replaySecs) paused = !paused;
      if (k === 'r' && replaySecs) { cursor = model.t0; ch.field.resize(ch.W, ch.H); ch.setModel(model); }
      const tg = TOGGLES.find((t) => t[0] === k); if (tg) { ch.setSwitch(tg[1], !ch.sw[tg[1]]); prev = null; }
    });
  }
  process.on('SIGINT', quit);
  const timer = setInterval(() => {
    const t = Date.now(), dt = t - last; last = t;
    if (!replaySecs && t - lastPoll > 5000) { lastPoll = t; try { model = load(); ch.setModel(model); } catch (e) { /* keep the last good model */ } cursor = model.now; }
    advance(dt);
    if (replaySecs && cursor >= model.t1 && LOOP && !paused) { cursor = model.t0; }
    ch.feed(cursor); ch.step(); ch.draw(cursor);
    const r = renderHalf(ch, cols, prow, prev); prev = r.cur;
    const state = replaySecs ? (paused ? 'sz\u00fcnet' : 'visszaj\u00e1tsz\u00e1s') + ' ' + new Date(cursor).toTimeString().slice(0, 5) : '\u00e9l\u0151';
    w.write(r.out + footer(ch, cols, state).map((s, k) => `\x1b[${prow + 1 + k};1H\x1b[2K` + s).join(''));
  }, 100);
  return null;
}

module.exports = { TOGGLES, LEGEND, KIND_HU, loadNight, stripText, stateRoot, readRegistry, parseLog, buildModel, layout, createChronicle, renderAscii, findNight, firstParent, gitRun };
if (require.main === module) { const code = main(process.argv.slice(2)); if (code != null) process.exitCode = code; }
