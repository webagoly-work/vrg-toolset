#!/usr/bin/env node
// strip.js - the living console squeezed into one line, for the status-line band (launcher/terminals/band.js).
// A fire strip in the manner of the DOOM fire: every column is a 20-second slice of this session's transcript, newest
// on the right. The bottom half-row is the fuel (how much the session did in that slice: edits and commits burn
// hottest), the top half-row is the flame: the fuel of a neighbour, a little cooler, picked at random, so the strip
// flickers on every refresh while there is fuel and goes dark when there is none. A cold right end = a stalled session.
// After the strip: how long ago the last event was, and how many other Claude sessions are alive (wrote in the last 90 s).
// While a living-console recording plays (living.js --play), every band follows the replay instead: the player keeps
// replay-now.json fresh (twice a second) with the replay's clock and its last 20 minutes of events; the strip then draws
// those, marked with a play sign, its speed and its clock. A file older than 5 s means the player has stopped.
//   node tools/living/strip.js <transcript.jsonl> [--ascii]     print one strip (test)
// Our own code; source is ASCII (block characters as \u escapes).
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');

const SLICE = 20000;           // ms per column
const HEAT_MAX = 36;
const WEIGHT = { edit: 3, commit: 6, cmd: 2, read: 1, tool: 1.5, spawn: 2, text: 1, think: 0.5, error: 1, fail: 1, pass: 5, git: 3, start: 2, wait: 0.5 };
// the replay going on now (written by living.js --play): { format: 'vrg-living-replay-now', version: 1, file, now, speed,
// paused, ended, pid, written, events: [[t, kind], ...] }; VRG_LIVE_REPLAY_FILE moves it (tests)
const REPLAY_NOW = () => process.env.VRG_LIVE_REPLAY_FILE || path.join(os.homedir(), '.vrg-living', 'replay-now.json');
function replayNow(file, nowReal) {
  let j; try { j = JSON.parse(fs.readFileSync(file || REPLAY_NOW(), 'utf8')); } catch (e) { return null; }
  if (!j || j.format !== 'vrg-living-replay-now' || j.version !== 1) return null;
  if (!((nowReal || Date.now()) - j.written < 5000)) return null;          // the player has stopped
  return j;
}

// palette: black -> deep red -> orange -> yellow -> white, HEAT_MAX + 1 steps
const STOPS = [[0, [8, 8, 8]], [8, [120, 24, 8]], [16, [215, 72, 8]], [24, [228, 128, 24]], [31, [240, 200, 60]], [36, [255, 255, 235]]];
function heatRgb(h) {
  h = Math.max(0, Math.min(HEAT_MAX, h));
  for (let k = 1; k < STOPS.length; k++) {
    const [h1, c1] = STOPS[k];
    if (h <= h1) { const [h0, c0] = STOPS[k - 1]; const f = (h - h0) / (h1 - h0 || 1); return c0.map((v, i) => Math.round(v + (c1[i] - v) * f)); }
  }
  return STOPS[STOPS.length - 1][1];
}

function kindOf(c) {
  if (c.type === 'tool_use') {
    const n = c.name || ''; const cmd = (c.input && c.input.command) || '';
    if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(n)) return 'edit';
    if (/^(Bash|PowerShell)$/.test(n)) return /git\s+commit/.test(cmd) ? 'commit' : 'cmd';
    if (/^(Read|Grep|Glob)$/.test(n)) return 'read';
    if (/^(Agent|Task)$/.test(n)) return 'spawn';
    return 'tool';
  }
  if (c.type === 'text') return 'text';
  if (c.type === 'thinking') return 'think';
  if (c.type === 'tool_result' && c.is_error) return 'error';
  return null;
}

// the events of one transcript since `since` (reads only its tail)
function events(file, since) {
  const out = [];
  let st; try { st = fs.statSync(file); } catch (e) { return out; }
  const len = Math.min(st.size, 1024 * 1024);
  const buf = Buffer.alloc(len);
  const fd = fs.openSync(file, 'r'); try { fs.readSync(fd, buf, 0, len, st.size - len); } finally { fs.closeSync(fd); }
  const lines = buf.toString('utf8').split('\n'); if (len < st.size) lines.shift();
  for (const ln of lines) {
    if (!ln || ln.length > 400000) continue;
    let j; try { j = JSON.parse(ln); } catch (e) { continue; }
    const t = Date.parse(j.timestamp || ''); if (!t || t < since) continue;
    const content = j.message && Array.isArray(j.message.content) ? j.message.content : [];
    for (const c of content) { const k = kindOf(c); if (k) out.push({ t, kind: k }); }
  }
  return out;
}

// other Claude sessions that wrote in the last 90 s
function othersAlive(self, now) {
  const root = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
  let n = 0;
  const walk = (dir, depth) => {
    let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const e of ents) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (depth > 0) walk(p, depth - 1); continue; }
      if (!e.name.endsWith('.jsonl') || (self && path.resolve(p) === path.resolve(self))) continue;
      try { if (now - fs.statSync(p).mtimeMs < 90000) n++; } catch (e2) { /* gone */ }
    }
  };
  walk(root, 3);
  return n;
}

const ago = (ms) => ms < 60000 ? Math.round(ms / 1000) + 's' : ms < 3600000 ? Math.round(ms / 60000) + 'm' : Math.floor(ms / 3600000) + 'h';

// one strip. opts: { cols, ansi, now, rand, others, replay (a replayNow(): draw the replay instead of the transcript) }
function strip(file, opts) {
  const o = opts || {}, rp = o.replay;
  const cols = o.cols || 24, now = rp ? rp.now : (o.now || Date.now()), rand = o.rand || Math.random;
  const evs = rp ? (rp.events || []).filter((e) => e[0] >= now - cols * SLICE && e[0] <= now).map(([t, kind]) => ({ t, kind }))
    : file ? events(file, now - cols * SLICE) : [];
  const fuel = new Array(cols).fill(0);
  let last = 0, errs = new Array(cols).fill(false);
  for (const e of evs) {
    const c = cols - 1 - Math.floor((now - e.t) / SLICE); if (c < 0 || c >= cols) continue;
    fuel[c] += (WEIGHT[e.kind] || 1) * 3; if (e.kind === 'error' || e.kind === 'fail') errs[c] = true;
    last = Math.max(last, e.t);
  }
  for (let c = 0; c < cols; c++) fuel[c] = Math.min(HEAT_MAX, fuel[c]);
  // DOOM-fire step, one row up: take the heat of a neighbour (wind from the right) and cool it by a random 0..3
  const flame = fuel.map((_, c) => { const src = Math.min(cols - 1, c + ((rand() * 2) | 0)); return Math.max(0, fuel[src] - ((rand() * 4) | 0) * 2); });
  const others = rp ? 0 : o.others != null ? o.others : othersAlive(file, now);
  const age = last ? now - last : -1;
  const play = rp ? ' ' + (o.ansi ? '\u25b6' : '>') + ' ' + (rp.paused || rp.ended ? '||' : 'x' + rp.speed) + ' ' + new Date(now).toTimeString().slice(0, 5) : '';
  const tail = play + (age < 0 ? ' -' : ' ' + ago(age)) + (others ? ' +' + others : '');
  if (!o.ansi) {
    const RAMP = ' .:-=+*#%@';
    return fuel.map((f, c) => errs[c] && !f ? 'x' : RAMP[Math.min(RAMP.length - 1, Math.floor(Math.max(f, flame[c]) / HEAT_MAX * (RAMP.length - 1) + (f ? 1 : 0)))]).join('') + tail;
  }
  let s = '';
  for (let c = 0; c < cols; c++) {
    const top = heatRgb(flame[c]), bot = errs[c] ? [200, 40, 60] : heatRgb(fuel[c]);
    s += `\x1b[38;2;${top[0]};${top[1]};${top[2]}m\x1b[48;2;${bot[0]};${bot[1]};${bot[2]}m\u2580`;
  }
  const mood = rp ? '36' : age < 0 || age > 600000 ? '31' : age > 90000 ? '33' : '32';
  return s + `\x1b[0m\x1b[${mood}m${tail}\x1b[0m`;
}

if (require.main === module) {
  const a = process.argv.slice(2);
  process.stdout.write(strip(a.find((x) => !x.startsWith('--')), { ansi: !a.includes('--ascii') }) + '\n');
}
module.exports = { strip, heatRgb, events, replayNow, REPLAY_NOW, SLICE, HEAT_MAX };
