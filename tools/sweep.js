#!/usr/bin/env node
// sweep.js — the forgotten-machine sweep (VM-LESSONS-PLAN S1). REPORT ONLY: it never deletes, stops or prunes anything.
// It lists what is still around and may be forgotten, each line with how a person would remove it:
//   1. worktrees of THIS repo (Q6, 2026-12-19): merged into main, prunable, untouched for N days, or active
//   2. local servers of launcher/vrg-menu.json that are answering on their port
//   3. Containment: inbox copies of handed-over files, outbox files, machines still running (contain.ps1 -Mode footprint -Json)
//
//   node tools/sweep.js [--json <file>] [--older-than <days>] [--repo <dir>] [--registry <file>] [--kit <dir>]
//
// --json writes { "format": "vrg-sweep", "version": 1, ... }. Console output is ASCII. Exit 0 always (a report, not a gate).
// Dev Night lines (devnight.ps1 list) are not read: that script is not in this repository.
'use strict';
const fs = require('fs');
const path = require('path');
const net = require('net');
const { execFileSync } = require('child_process');
const W = require('../Vezerlomezo/lib/worklines.js');

const DAY = 86400000;

function ascii(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '-');
}

// git in a folder; { code, out }, never throws
function gitIn(args, cwd) {
  try { return { code: 0, out: execFileSync('git', args, { cwd, timeout: 15000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }) }; }
  catch (e) { return { code: typeof e.status === 'number' ? e.status : 1, out: String(e.stdout || '') }; }
}

// 1. worktrees. git(args, cwd) is injectable for tests.
function worktrees({ repo, git = gitIn, now = Date.now(), olderThanDays = 14, mainRef = 'main' }) {
  const list = W.parseWorktrees(git(['worktree', 'list', '--porcelain'], repo).out);
  const top = W.norm(list.length ? list[0].path : repo);
  const out = [];
  for (const w of list) {
    if (w.bare || W.norm(w.path) === top) continue;                 // the main checkout is not a leftover
    const exists = fs.existsSync(w.path);
    let date = '', dirty = 0, merged = false;
    if (exists) {
      const d = git(['log', '-1', '--format=%cI'], w.path).out.trim();
      date = d;
      dirty = git(['status', '--porcelain'], w.path).out.split(/\r?\n/).filter(Boolean).length;
    }
    if (w.head) merged = git(['merge-base', '--is-ancestor', w.head, mainRef], repo).code === 0;
    const ageDays = date ? Math.floor((now - Date.parse(date)) / DAY) : null;
    let state = 'active';
    if (w.prunable || !exists) state = 'prunable';
    else if (merged) state = 'merged';
    else if (ageDays !== null && ageDays >= olderThanDays) state = 'old';
    const how = state === 'prunable' ? 'git worktree prune  (its folder is gone)'
      : 'check, then: git worktree remove "' + w.path + '"' + (dirty ? '  (it has ' + dirty + ' uncommitted change(s): look first)' : '');
    out.push({ kind: 'worktree', name: W.base(w.path), path: w.path, branch: w.branch || (w.detached ? '(detached)' : ''), head: w.head || '',
      lastCommit: date, ageDays, dirty, merged, state, how });
  }
  return out;
}

// 2. servers: a TCP connect to 127.0.0.1:<port>. probe(port) → Promise<bool>, injectable.
function probePort(port, ms = 300) {
  return new Promise(res => {
    const s = net.connect({ host: '127.0.0.1', port });
    const done = v => { s.destroy(); res(v); };
    s.setTimeout(ms, () => done(false));
    s.once('connect', () => done(true));
    s.once('error', () => done(false));
  });
}

async function servers({ registry, probe = probePort }) {
  let R;
  try { R = JSON.parse(fs.readFileSync(registry, 'utf8')); } catch (e) { return { error: 'registry unreadable: ' + e.message, items: [] }; }
  const items = [];
  for (const s of R.servers || []) {
    if (!s.port) continue;
    const up = await probe(s.port);
    items.push({ kind: 'server', name: s.name, id: s.id || '', port: s.port, state: up ? 'running' : 'down',
      how: up ? 'leave it, or: powershell -File launcher\\vrg-servers.ps1 -Do stop  (stops every registry server)' : '' });
  }
  return { error: '', items };
}

// 3. Containment. footprint(kitDir) → the parsed vrg-containment-footprint v1, injectable.
function readFootprint(kitDir) {
  const ps1 = path.join(kitDir, 'core', 'contain.ps1');
  if (process.platform !== 'win32') return { error: 'Containment is checked on Windows only' };
  if (!fs.existsSync(ps1)) return { error: 'no kit at ' + kitDir };
  try {
    const out = execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1, '-Mode', 'footprint', '-Json'],
      { timeout: 60000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    return JSON.parse(out.slice(out.indexOf('{')));
  } catch (e) { return { error: 'contain.ps1 -Mode footprint failed: ' + String(e.message).split('\n')[0] }; }
}

function containment({ kitDir, footprint = readFootprint, now = Date.now(), olderThanDays = 14 }) {
  const j = footprint(kitDir);
  if (!j || j.error) return { error: (j && j.error) || 'no answer', items: [] };
  if (j.format !== 'vrg-containment-footprint' || j.version !== 1) return { error: 'unknown footprint format: ' + j.format + ' ' + j.version, items: [] };
  const fp = j.footprint || {};
  const items = [];
  const arr = x => (Array.isArray(x) ? x : x ? [x] : []);              // PowerShell 5.1 writes a one-item array as an object
  for (const f of arr(fp.folders)) {
    if (f.name === 'sessions') continue;                             // the kit's own config, rewritten every run
    for (const e of arr(f.entries)) {
      if (f.name === 'outbox' && /^_vrg-self-report-/.test(e.name)) continue;
      const ageDays = e.modified ? Math.floor((now - Date.parse(e.modified)) / DAY) : null;
      items.push({ kind: 'containment-' + f.name, name: e.name, path: path.join(f.path, e.name), files: e.files, bytes: e.bytes, ageDays,
        state: ageDays !== null && ageDays >= olderThanDays ? 'old' : 'recent',
        how: f.name === 'inbox' ? 'a copy of a file you handed over: delete it yourself when done'
          : 'came from the untrusted machine: read as data, never run; delete it yourself when done' });
    }
  }
  const run = fp.running || {};
  if (run.sandbox) items.push({ kind: 'containment-running', name: 'Windows Sandbox', state: 'running', how: 'close its window' });
  for (const q of arr(run.qemu)) items.push({ kind: 'containment-running', name: q, state: 'running', how: 'power off the VM inside, or close its window' });
  return { error: '', items };
}

async function collect(o) {
  const olderThanDays = o.olderThanDays || 14;
  const wt = worktrees({ repo: o.repo, git: o.git, now: o.now, olderThanDays });
  const sv = await servers({ registry: o.registry, probe: o.probe });
  const ct = containment({ kitDir: o.kitDir, footprint: o.footprint, now: o.now, olderThanDays });
  return { format: 'vrg-sweep', version: 1, time: new Date(o.now || Date.now()).toISOString(), olderThanDays,
    worktrees: wt, servers: sv, containment: ct, note: 'report only: nothing was deleted, stopped or pruned' };
}

function render(r) {
  const L = [];
  const n = (x, w) => { const t = String(x); return t.length >= w ? t + ' ' : t.padEnd(w); };
  L.push('VRG SWEEP - what is still around (report only: nothing is deleted, stopped or pruned)');
  L.push('');
  const wt = r.worktrees;
  const flagged = wt.filter(w => w.state !== 'active');
  L.push('Worktrees of this repo: ' + wt.length + ' (' + flagged.length + ' to check)');
  for (const w of wt) {
    L.push('  ' + n(w.state, 9) + n(w.name, 34) + n(w.branch, 34) + (w.ageDays === null ? '?' : w.ageDays + 'd') + (w.dirty ? '  ' + w.dirty + ' uncommitted' : ''));
    if (w.state !== 'active') L.push('           ' + w.how);
  }
  L.push('');
  const up = r.servers.items.filter(s => s.state === 'running');
  L.push('Local servers answering: ' + up.length + ' of ' + r.servers.items.length + (r.servers.error ? '  (' + r.servers.error + ')' : ''));
  for (const s of up) L.push('  running  :' + n(s.port, 6) + s.name);
  if (up.length) L.push('           ' + up[0].how);
  L.push('');
  const c = r.containment;
  L.push('Containment: ' + (c.error ? c.error : c.items.length + ' item(s)'));
  for (const i of c.items) L.push('  ' + n(i.state, 9) + n(i.kind.replace('containment-', ''), 9) + i.name + (i.ageDays != null ? '  ' + i.ageDays + 'd' : '') + (i.bytes != null ? '  ' + Math.ceil(i.bytes / 1024) + ' KB' : ''));
  if (c.items.length) { const hows = [...new Set(c.items.map(i => i.how))]; for (const h of hows) L.push('           ' + h); }
  L.push('');
  L.push('Dev Night lines are not read here (devnight.ps1 is not in this repository).');
  return L.map(ascii).join('\n');
}

function args(argv) {
  const a = { olderThanDays: 14 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = () => argv[++i];
    if (k === '--json') a.json = v();
    else if (k === '--older-than') a.olderThanDays = Math.max(1, parseInt(v(), 10) || 14);
    else if (k === '--repo') a.repo = v();
    else if (k === '--registry') a.registry = v();
    else if (k === '--kit') a.kitDir = v();
    else if (k === '-h' || k === '--help') a.help = true;
    else throw new Error('unknown argument: ' + k);
  }
  return a;
}

async function main() {
  const a = args(process.argv.slice(2));
  if (a.help) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 11).join('\n')); return; }
  const repo = path.resolve(a.repo || path.join(__dirname, '..'));
  const r = await collect({ repo, registry: a.registry || path.join(repo, 'launcher', 'vrg-menu.json'),
    kitDir: a.kitDir || path.join(repo, 'Containment'), olderThanDays: a.olderThanDays, now: Date.now() });
  console.log(render(r));
  if (a.json) { fs.writeFileSync(a.json, JSON.stringify(r, null, 2) + '\n'); console.log('\nwritten: ' + ascii(a.json)); }
}

if (require.main === module) main().catch(e => { console.error('sweep: ' + ascii(e.message)); process.exit(1); });

module.exports = { worktrees, servers, containment, collect, render, probePort, ascii };
