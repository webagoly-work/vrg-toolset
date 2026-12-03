// worklines.js — Vezérlőmező: where a session can run. The main checkout, its worktrees, the free folder (for independent
// requests), and the newest cloud branches (shown, not runnable here). Git is called through `run`, so tests feed it text.
//   const W = require('./worklines.js')
//   W.collect({ workRoot, backupRoot, full, run, exists }) → [workline]
//   workline = { id, kind:'local'|'free'|'cloud', name, path, branch, isMain, alarm:''|'backup'|'copy', dirty, ahead, behind,
//                upstream, date?, subject?, exists, vsMain: { ahead, behind } | null (worktrees: against main) }
//   W.parseWorktrees(text) / W.parseStatus(text) / W.alarmOf({ path, workRoot, backupRoot, isBare, isVrg, isWorktreeOfWorkRoot })
'use strict';
const path = require('path');
const { execFileSync } = require('child_process');
const nodeFs = require('fs');

const norm = p => String(p || '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
const isUnder = (p, root) => { const a = norm(p), b = norm(root); return !!b && (a === b || a.startsWith(b + '/')); };
const base = p => String(p || '').replace(/[\\/]+$/, '').split(/[\\/]/).pop() || String(p || '');

// `git` with a timeout; { code, out }. Never throws.
function gitRunner({ timeout = 8000 } = {}) {
  return (args, cwd) => {
    try {
      return { code: 0, out: execFileSync('git', args, { cwd, timeout, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }) };
    } catch (e) {
      return { code: typeof e.status === 'number' ? e.status : 1, out: String(e.stdout || '') };
    }
  };
}

// `git worktree list --porcelain`: blocks separated by a blank line
function parseWorktrees(text) {
  const out = [];
  for (const block of String(text || '').split(/\r?\n\r?\n/)) {
    const w = {};
    for (const line of block.split(/\r?\n/)) {
      const m = /^(\S+)(?: (.*))?$/.exec(line.trim());
      if (!m) continue;
      if (m[1] === 'worktree') w.path = m[2];
      else if (m[1] === 'HEAD') w.head = m[2];
      else if (m[1] === 'branch') w.branch = String(m[2] || '').replace(/^refs\/heads\//, '');
      else if (m[1] === 'bare') w.bare = true;
      else if (m[1] === 'detached') w.detached = true;
      else if (m[1] === 'prunable') w.prunable = true;
    }
    if (w.path) out.push(w);
  }
  return out;
}

// `git status --porcelain=v1 -b`: "## main...origin/main [ahead 2, behind 1]" then one line per change
function parseStatus(text) {
  const lines = String(text || '').split(/\r?\n/).filter(Boolean);
  const head = lines[0] && lines[0].startsWith('## ') ? lines[0].slice(3) : '';
  const m = /^(?:No commits yet on )?([^.\s]+(?:\.(?!\.)[^.\s]*)*)(?:\.\.\.(\S+))?(?: \[(.*)\])?/.exec(head) || [];
  const tag = m[3] || '';
  const num = k => { const x = new RegExp(k + ' (\\d+)').exec(tag); return x ? Number(x[1]) : 0; };
  return {
    branch: m[1] === 'HEAD' ? 'HEAD' : m[1] || '',
    upstream: m[2] || '',
    ahead: num('ahead'),
    behind: num('behind'),
    gone: /gone/.test(tag),
    dirty: lines.filter(l => !l.startsWith('## ')).length,
  };
}

function alarmOf({ path: p, backupRoot, isBare }) {
  if (isBare || (backupRoot && isUnder(p, backupRoot))) return 'backup';
  return '';
}

// `git rev-list --left-right --count main...<branch>` → { ahead, behind } of the branch against main, or null
function vsMain(run, workRoot, branch) {
  if (!branch || !/^[\w./-]{1,120}$/.test(branch)) return null;
  const r = run(['rev-list', '--left-right', '--count', 'main...' + branch], workRoot);
  const m = r.code === 0 ? /^(\d+)\s+(\d+)/.exec(String(r.out).trim()) : null;
  return m ? { behind: Number(m[1]), ahead: Number(m[2]) } : null;
}

function collect({ workRoot, backupRoot, full, run = gitRunner(), exists = p => nodeFs.existsSync(p), cloud = 12 } = {}) {
  const out = [];
  const wt = run(['worktree', 'list', '--porcelain'], workRoot);
  const trees = wt.code === 0 ? parseWorktrees(wt.out) : [];
  if (!trees.length && exists(workRoot)) trees.push({ path: workRoot });
  trees.forEach((t, i) => {
    if (t.bare) return;
    const isMain = i === 0;
    const st = parseStatus(run(['status', '--porcelain=v1', '-b', '-uall'], t.path).out);
    const name = base(t.path);
    out.push({
      id: isMain ? 'main' : 'wt:' + name, kind: 'local', name, path: t.path.replace(/\//g, path.sep === '\\' ? '\\' : '/'),
      branch: t.branch || st.branch || (t.detached ? 'HEAD' : ''), isMain,
      alarm: alarmOf({ path: t.path, backupRoot }), dirty: st.dirty, ahead: st.ahead, behind: st.behind, upstream: st.upstream,
      prunable: !!t.prunable, exists: !t.prunable && exists(t.path),
      vsMain: isMain ? null : vsMain(run, workRoot, t.branch),     // P3 E2: what a merge back would carry
    });
  });
  if (full) {
    const free = path.join(full, 'home', 'claude-free');
    out.push({ id: 'free', kind: 'free', name: 'claude-free', path: free, branch: '', isMain: false, alarm: '', dirty: 0, ahead: 0, behind: 0, upstream: '', exists: exists(free) });
  }
  if (cloud > 0) {
    const local = new Set(out.map(w => w.branch).filter(Boolean));
    const r = run(['for-each-ref', '--sort=-committerdate', '--count=' + (cloud + 4), '--format=%(refname:short)|%(committerdate:short)|%(subject)', 'refs/remotes/origin'], workRoot);
    for (const line of (r.code === 0 ? r.out : '').split(/\r?\n/).filter(Boolean)) {
      const [ref, date, ...subj] = line.split('|');
      const branch = ref.replace(/^origin\//, '');
      if (!branch || branch === 'HEAD' || branch === 'origin' || local.has(branch)) continue;
      if (out.filter(w => w.kind === 'cloud').length >= cloud) break;
      out.push({ id: 'cloud:' + branch, kind: 'cloud', name: branch, path: '', branch, isMain: false, alarm: '', dirty: 0, ahead: 0, behind: 0, upstream: ref, date, subject: subj.join('|').slice(0, 120), exists: false });
    }
  }
  return out;
}

module.exports = { collect, vsMain, parseWorktrees, parseStatus, alarmOf, gitRunner, norm, isUnder, base };
