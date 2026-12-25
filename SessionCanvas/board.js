/* VRG Munkavászon - the session wiring board's data (docs/living/SESSION-BOARD.md §6). serve.js mounts it:
     GET /api/board[?hours=48]          the graph once
     GET /api/board/stream[?hours=48]   SSE: `board` with the whole graph, again whenever it changed
   Reads, never writes: the transcripts of the given config dirs, <config>/sessions/<pid>.json (pid and session id only), the Dev
   Night registries, Torony's watch.js (its states) and `git log --merges` in the registry's repos.
   PRIVACY: nodes and edges are built from scratch out of an allow-list of fields; no source record is ever copied into them.
   Prompts, answers, tool inputs / outputs, descriptions, titles, paths and log texts never leave this file; every string that
   does leave went through safe(). test/board-data.test.js plants secrets in every source and looks for them in the output. */
'use strict';
const nodeFs = require('fs'), path = require('path'), os = require('os'), vm = require('vm'), crypto = require('crypto');
const { execFile } = require('child_process');

const MIN = 60000, HOUR = 60 * MIN;
const MAX_SESSIONS = 160, MAX_SUBS = 60, MAX_EDGES = 200, MAX_NIGHTS = 3;
const LIVE_MS = 2 * MIN, STALL_MS = 10 * MIN, PAIR_MS = 2 * MIN;
const POLL_MS = 1500, SCAN_MS = 5000, WATCH_MS = 5000, GIT_MS = 60000;
const CHUNK = 4 * 1024 * 1024, TAIL = 256 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/* ---------------- privacy ---------------- */
const SECRET = [
  /[\w.+-]+@[\w-]+\.[\w.-]+/, /\b(sk-[\w-]{12,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|xox[abp]-[\w-]{10,}|AKIA[0-9A-Z]{16})/,
  /\b[0-9a-f]{32,}\b/i, /\+?\d[\d ()/-]{8,}\d/, /[\\/]/, /[A-Za-z]:\\/,
];
/* a short label that may leave the server, or '' */
function safe(s, max) {
  s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s || SECRET.some((r) => r.test(s))) return '';
  const a = Array.from(s); max = max || 40;
  return a.length > max ? a.slice(0, max - 1).join('') + '…' : s;
}
const codeOf = (s) => (/^[A-Za-z][\w-]{0,23}$/.test(String(s || '')) ? String(s) : '');
const typeOf = (s) => (/^[A-Za-z][\w:.-]{0,39}$/.test(String(s || '')) ? String(s) : '');
const PRIVATE_DIR = /[\\/](jobs|Planner_projektek[^\\/]*|temp_batch|inbox|OneDrive[^\\/]*|VRG-Megosztott|Shared)([\\/]|$)/i;
const hash = (s) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 10);

/* ---------------- the page's own session model ---------------- */
function loadModel(page) {
  const html = nodeFs.readFileSync(page, 'utf8');
  const src = html.slice(html.indexOf('/* model:begin */'), html.indexOf('/* model:end */'));
  const box = { module: { exports: null } };
  vm.runInNewContext(src + '\nmodule.exports = SCModel;', box);
  return box.module.exports;
}

/* ---------------- one transcript, read forward once: only the facts the board needs are kept ---------------- */
function newAcc(file, id) {
  return { file, id, off: 0, rest: [], size: 0, mtime: 0, t0: null, t1: null, cwd: '', name: '', forkFrom: '', firstUuid: '',
    open: new Map(), bg: new Map(), agents: new Map(), watch: new Map(), out: [], inn: [], state: null };
}
const WANT = ['"SendMessage"', '"name":"Agent"', '"name":"Task"', '"name":"Monitor"', '"name":"TaskStop"', '"name":"KillShell"',
  '"run_in_background":true', '"backgroundTaskId"', '<task-notification>', '-message ', '"forkedFrom"', '"customTitle"', '"agentName"', '"origin"'];
const ENDED = /fail|error|kill/i;
function stampOf(line) {
  const i = line.lastIndexOf('"timestamp":"'); if (i < 0) return null;
  const t = Date.parse(line.slice(i + 13, line.indexOf('"', i + 13)));
  return t > 1.5e12 && t < 5e12 ? t : null;
}
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((b) => (b && b.type === 'text' ? b.text : '')).join('\n') : '');
const tagOf = (s, k) => { const m = new RegExp('<' + k + '>([\\s\\S]*?)</' + k + '>').exec(s); return m ? m[1].trim() : ''; };
const INCOMING = /^\s*(?:[^<\n]{0,120}\n?\s*)?<(cross-session-message|agent-message|teammate-message)\b([^>]*)>/;

function finish(acc, callId, bgId, t, err) {
  for (const a of acc.agents.values()) if (a.end == null && ((callId && a.call === callId) || (bgId && a.id === bgId))) { a.end = t; a.err = err; }
  for (const [k, w] of acc.watch) if ((callId && k === callId) || (bgId && w.bgId === bgId)) acc.watch.delete(k);
}
function takeLine(acc, line) {
  const t = stampOf(line);
  if (t != null) { if (acc.t0 == null || t < acc.t0) acc.t0 = t; if (acc.t1 == null || t > acc.t1) acc.t1 = t; }
  let want = !acc.cwd || !acc.firstUuid || WANT.some((w) => line.includes(w));
  if (!want && acc.open.size && line.includes('"tool_result"')) for (const id of acc.open.keys()) if (line.includes(id)) { want = true; break; }
  if (!want) return;
  let e; try { e = JSON.parse(line); } catch { return; }
  if (!e || typeof e !== 'object') return;
  if (!acc.cwd && typeof e.cwd === 'string') acc.cwd = e.cwd;
  if (!acc.firstUuid && typeof e.uuid === 'string') acc.firstUuid = e.uuid;
  if (!acc.forkFrom && e.forkedFrom) { const f = e.forkedFrom.sessionId || e.forkedFrom; if (UUID.test(f) && f !== acc.id) acc.forkFrom = f; }
  if (typeof e.customTitle === 'string') acc.name = e.customTitle; else if (typeof e.agentName === 'string' && e.type === 'agent-name') acc.name = e.agentName;
  if (t == null) return;
  const content = e.message && e.message.content;
  if (e.type === 'assistant' && Array.isArray(content)) {
    for (const b of content) {
      if (!b || b.type !== 'tool_use') continue;
      const inp = b.input || {};
      if (b.name === 'SendMessage') { acc.open.set(b.id, 'msg'); if (inp.to != null) acc.out.push({ id: b.id, to: String(inp.to), t }); }
      else if (b.name === 'Agent' || b.name === 'Task') {
        acc.open.set(b.id, 'agent');
        acc.agents.set(b.id, { call: b.id, id: '', type: typeOf(inp.subagent_type), name: String(inp.name || ''), t, end: null, err: false });
      } else if (b.name === 'Monitor' || inp.run_in_background === true) {
        acc.open.set(b.id, 'watch'); acc.watch.set(b.id, { t, bgId: '', type: b.name === 'Monitor' ? 'monitor' : 'shell' });
      } else if (b.name === 'TaskStop' || b.name === 'KillShell') finish(acc, '', String(inp.task_id || inp.shell_id || ''), t, false);
    }
    return;
  }
  if (e.type === 'queue-operation') { if (e.operation === 'enqueue') notification(acc, String(e.content || ''), t); return; }
  if (e.type !== 'user') return;
  if (Array.isArray(content) && content.some((b) => b && b.type === 'tool_result')) {
    for (const b of content) {
      if (!b || b.type !== 'tool_result' || !acc.open.has(b.tool_use_id)) continue;
      const kind = acc.open.get(b.tool_use_id), r = e.toolUseResult && typeof e.toolUseResult === 'object' ? e.toolUseResult : {};
      acc.open.delete(b.tool_use_id);
      if (kind === 'msg' && b.is_error) acc.out = acc.out.filter((m) => m.id !== b.tool_use_id);
      if (kind === 'agent') {
        const a = acc.agents.get(b.tool_use_id); if (!a) continue;
        if (r.agentId) a.id = String(r.agentId);
        const bg = /async|launch|background|running/i.test(String(r.status || '')) || /^\s*(Async agent launched|Running in the background)/i.test(textOf(b.content));
        if (!bg) { a.end = t; a.err = !!b.is_error; }
      }
      if (kind === 'watch') {
        const w = acc.watch.get(b.tool_use_id); if (!w) continue;
        w.bgId = String(r.backgroundTaskId || r.taskId || (/ID:\s*([\w-]+)/.exec(textOf(b.content)) || [])[1] || '');
        if (b.is_error) acc.watch.delete(b.tool_use_id);
      }
    }
    return;
  }
  const text = textOf(content);
  if (notification(acc, text, t)) return;
  const m = INCOMING.exec(text), o = e.origin && typeof e.origin === 'object' ? e.origin : null;
  const peer = o && /peer|session|agent|teammate/i.test(String(o.kind || ''));
  if (m || peer) {
    const attr = {}; if (m) m[2].replace(/([\w-]+)\s*=\s*"([^"]*)"/g, (_, k, v) => { attr[k] = v; });
    acc.inn.push({ id: String(e.uuid || acc.inn.length), from: [attr.name, attr.from, attr.teammate_id, o && o.name, o && o.from].filter((x) => typeof x === 'string' && x), t });
  }
}
function notification(acc, text, t) {
  if (!/^\s*<task-notification>/.test(text)) return false;
  finish(acc, tagOf(text, 'tool-use-id'), tagOf(text, 'task-id'), t, ENDED.test(tagOf(text, 'status')));
  return true;
}
/* everything appended since the last call; big files in chunks, so the server stays responsive */
async function readMore(acc, fs) {
  const fh = await fs.promises.open(acc.file, 'r');
  try {
    const st = await fh.stat();
    if (st.size < acc.off) Object.assign(acc, newAcc(acc.file, acc.id));
    acc.size = st.size; acc.mtime = st.mtimeMs;
    while (acc.off < st.size) {
      const buf = Buffer.alloc(Math.min(CHUNK, st.size - acc.off));
      const { bytesRead } = await fh.read(buf, 0, buf.length, acc.off);
      if (!bytesRead) break;
      acc.off += bytesRead;
      const part = buf.subarray(0, bytesRead), cut = part.lastIndexOf(10);
      if (cut < 0) { acc.rest.push(part); continue; }
      const text = Buffer.concat(acc.rest.concat(part.subarray(0, cut))).toString('utf8');
      acc.rest = cut + 1 < bytesRead ? [Buffer.from(part.subarray(cut + 1))] : [];
      for (const l of text.split('\n')) if (l) takeLine(acc, l);
      if (acc.out.length > MAX_EDGES) acc.out = acc.out.slice(-MAX_EDGES);
      if (acc.inn.length > MAX_EDGES) acc.inn = acc.inn.slice(-MAX_EDGES);
    }
  } finally { await fh.close(); }
}

/* ---------------- the graph, from facts already read (pure: tests call it directly) ----------------
   sessions: [{ acc, subs: [{ acc, agentId, type }], account, live, state, dirLabel, repoKey, worktree }]
   devlines: [{ night, code, tags, repo, repoKey, branch, base, status, machine, created, session, worktree, watch, batch, flags, archivedAt, mergedAt, local }] */
function buildGraph({ sessions, devlines, now, since }) {
  const nodes = new Map(), edges = [], git = [], byName = new Map(), agentIds = new Map();
  const add = (n) => { nodes.set(n.id, n); return n; };
  const nameKey = (s) => String(s || '').replace(/\s*\[[^\]]*\]\s*$/, '').trim().toLowerCase();
  const node = (id, kind, o) => add(Object.assign({ id, kind, code: '', tags: '', parent: 'mains', status: 'unknown', live: false, t0: now, t1: now }, o));
  add({ id: 'mains', kind: 'mains', parent: null });

  const bySession = new Map(sessions.map((s) => [s.acc.id, s]));
  const repoNode = (key, label) => {
    if (!key) return 'mains';
    const id = 'repo:' + hash(key.toLowerCase()), l = safe(label, 28);
    if (!nodes.has(id)) node(id, 'repo', { code: l || 'repo', status: 'none', t0: Infinity, t1: 0 });
    return id;
  };

  // Towers: the real sessions named so, else one stand-in per night
  const towers = sessions.filter((s) => /^tower\b/i.test(s.acc.name)).map((s) => ({ id: 's:' + s.acc.id, t0: s.acc.t0, t1: s.live ? now : s.acc.t1 }));
  const towerOf = (d) => {
    const hit = towers.filter((t) => t.t0 <= d.created && t.t1 >= d.created - 5 * MIN).sort((a, b) => b.t0 - a.t0)[0];
    if (hit) return hit.id;
    const id = 'tower:' + d.night;
    const n = nodes.get(id) || node(id, 'tower', { code: 'Tower', tags: d.night, status: 'unknown', t0: d.created, t1: d.created });
    n.t0 = Math.min(n.t0, d.created - 1000);
    return id;
  };

  const dlBySession = new Map(), dlByTree = new Map();
  devlines.forEach((d) => {
    d.id = d.session && UUID.test(d.session) ? 's:' + d.session : 'd:' + d.night + ':' + String(d.code).toLowerCase();
    if (d.session) dlBySession.set(d.session, d);
    if (d.worktree) dlByTree.set(d.worktree.toLowerCase(), d);
  });

  devlines.forEach((d) => {
    const s = bySession.get(d.session), code = codeOf(d.code) || 'devline', parent = towerOf(d);
    const merged = d.mergedAt != null || d.status === 'merged';
    let status = d.watch || (s && s.live ? s.state : 'unknown');
    if (d.status === 'closed') status = 'archived';
    if (merged && (status === 'archived' || status === 'unknown' || d.status === 'merged')) status = 'merged';
    const live = !!(s && s.live) && d.status === 'active';
    if (!live && d.local && /^(working|background|dialog|awaiting|stalled)$/.test(status)) status = 'offline';
    const n = node(d.id, d.local ? 'devline' : 'remote', { code, tags: safe(d.tags, 40), parent, status, live,
      t0: d.created, t1: Math.max(d.created, (s && s.acc.t1) || 0, d.archivedAt || 0), session: s ? s.acc.id : '',
      repo: safe(d.repo, 28), branch: /^dn\/[\w-]{1,24}$/i.test(d.branch || '') ? d.branch : '', batch: d.batch, flags: d.flags });
    const p = nodes.get(parent); if (p && !p.session) p.t1 = Math.max(p.t1, n.t1);
    byName.set(nameKey(d.code), n.id); if (d.tags) byName.set(nameKey(d.code + ' (' + d.tags + ')'), n.id);
    edges.push({ id: 'sp:' + n.id, from: parent, to: n.id, kind: 'spawn', t: d.created });
    if (d.archivedAt) edges.push({ id: 'rt:' + n.id, from: n.id, to: parent, kind: 'return', t: d.archivedAt });
    const rn = repoNode(d.repoKey, d.repo);
    if (rn !== 'mains') {
      git.push({ repo: rn, node: n.id, code, kind: 'branch', t: d.created });
      if (d.mergedAt != null) git.push({ repo: rn, node: n.id, code, kind: 'merge', t: d.mergedAt });
    }
  });

  sessions.forEach((s) => {
    const a = s.acc, id = 's:' + a.id;
    let n = nodes.get(id);
    if (!n) {
      const isTower = /^tower\b/i.test(a.name), src = a.forkFrom && bySession.has(a.forkFrom) ? 's:' + a.forkFrom : '';
      const home = s.worktree ? dlByTree.get(s.worktree.toLowerCase()) : null;
      const parent = isTower ? 'mains' : src || (home ? home.id : repoNode(s.repoKey, s.dirLabel));
      n = node(id, isTower ? 'tower' : a.forkFrom ? 'fork' : 'helper', { code: isTower ? 'Tower' : '#' + a.id.slice(0, 4), tags: isTower ? '' : safe(s.dirLabel, 28),
        parent, status: s.live ? s.state : 'offline', live: s.live, t0: s.forkT || a.t0 || a.mtime, t1: a.t1 || a.mtime, session: a.id, repo: safe(s.dirLabel, 28) });
      if (src) edges.push({ id: 'sp:' + id, from: src, to: id, kind: 'spawn', t: n.t0 });
    }
    if (a.name) byName.set(nameKey(a.name), id);
    if (/^tower\b/i.test(a.name)) { const o = byName.get('tower'), b = o && nodes.get(o); if (!b || (n.t1 >= b.t1)) byName.set('tower', id); }
    // subagents: who called which, over the session's own file and every subagent file (they nest)
    const calls = new Map(), subKeys = new Map(s.subs.map((x) => [x.agentId, 'a:' + a.id.slice(0, 8) + ':' + hash(x.agentId)]));
    const callers = [[id, a]].concat(s.subs.map((x) => [subKeys.get(x.agentId), x.acc]));
    callers.forEach(([owner, acc]) => acc.agents.forEach((c) => { if (c.id) calls.set(c.id, { owner, c }); }));
    const names = new Map(); agentIds.set(id, names);
    s.subs.forEach((x) => {
      const k = calls.get(x.agentId), key = subKeys.get(x.agentId), c = k && k.c;
      const end = c && c.end != null ? c.end : null, quiet = now - x.acc.mtime;
      const running = end == null && s.live && quiet < STALL_MS;
      const sn = node(key, 'subagent', { code: (c && c.type) || typeOf(x.type) || 'subagent', parent: k ? k.owner : id, live: running,
        status: c && c.err ? 'failed' : end != null || (!c && !running) ? 'done' : running ? 'working' : 'offline',
        t0: (c && c.t) || x.acc.t0 || x.acc.mtime, t1: Math.max(end || 0, x.acc.t1 || 0) || x.acc.mtime });
      names.set(x.agentId.toLowerCase(), key); if (c && c.name) names.set(c.name.toLowerCase(), key);
      edges.push({ id: 'sp:' + key, from: sn.parent, to: key, kind: 'spawn', t: sn.t0 });
      if (end != null) edges.push({ id: 'rt:' + key, from: key, to: sn.parent, kind: 'return', t: end });
    });
    if (s.live) a.watch.forEach((w, call) => {
      const key = 'w:' + a.id.slice(0, 8) + ':' + hash(call);
      node(key, 'watcher', { code: w.type, parent: id, live: true, status: 'background', t0: w.t, t1: now });
    });
  });

  // messages: resolve the partner; a send and its arrival are one edge; an unknown partner is a remote box without a name
  const remotes = new Map();
  const remote = (key, t) => {
    const k = nameKey(key), id = 'remote:' + hash(k);
    let n = nodes.get(id);
    if (!n) { remotes.set(id, 1); n = node(id, 'remote', { code: 'remote ' + remotes.size, status: 'unknown', t0: t, t1: t }); }
    n.t0 = Math.min(n.t0, t); n.t1 = Math.max(n.t1, t);
    return id;
  };
  const resolve = (key, sessId, selfId) => {
    const k = nameKey(key), names = agentIds.get(sessId);
    if (!k) return null;
    if (names && names.has(k)) return names.get(k);
    if (k === 'main' && selfId !== sessId) return sessId;
    if (byName.has(k)) return byName.get(k);
    const m = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/.exec(k); if (m && nodes.has('s:' + m[0])) return 's:' + m[0];
    if (/^[0-9a-f]{6,}$/.test(k)) { const hit = sessions.filter((s) => s.acc.id.startsWith(k)); if (hit.length === 1) return 's:' + hit[0].acc.id; }
    return null;
  };
  const sent = [];
  const each = (fn) => sessions.forEach((s) => { const sid = 's:' + s.acc.id; fn(sid, sid, s.acc); s.subs.forEach((x) => fn(agentIds.get(sid).get(x.agentId.toLowerCase()), sid, x.acc)); });
  each((self, sid, acc) => acc.out.forEach((m) => {
    if (m.t < since) return;
    const to = resolve(m.to, sid, self);
    if (to !== self) sent.push({ id: 'm:' + hash(self + m.id), from: self, to, key: m.to, kind: 'message', t: m.t, used: false });
  }));
  each((self, sid, acc) => acc.inn.forEach((m) => {
    if (m.t < since) return;
    let from = null; for (const k of m.from) { from = resolve(k, sid, self); if (from) break; }
    if (from === self) from = null;
    const pair = sent.filter((x) => !x.used && x.kind === 'message' && (x.to === self || x.to == null) && x.from !== self && (!from || x.from === from) && Math.abs(x.t - m.t) < PAIR_MS)
      .sort((x, y) => (x.to === self ? 0 : 1) - (y.to === self ? 0 : 1) || Math.abs(x.t - m.t) - Math.abs(y.t - m.t))[0];
    // an unnamed send is only taken as this one's other half when its arrival names the sender
    if (pair && (pair.to === self || from)) { pair.used = true; pair.to = self; return; }
    sent.push({ id: 'm:' + hash(self + 'in' + m.id), from: from || remote(m.from[0] || 'unknown', m.t), to: self, kind: 'message', t: m.t, used: true });
  }));
  sent.forEach((x) => edges.push({ id: x.id, from: x.from, to: x.to || remote(x.key, x.t), kind: 'message', t: x.t }));

  // no orphans, no loops: anything whose parent is gone or leads back to itself hangs on the mains
  nodes.forEach((n) => {
    if (n.id === 'mains') return;
    const seen = new Set([n.id]); let p = n.parent;
    while (p && p !== 'mains') { if (!nodes.has(p) || seen.has(p)) { n.parent = 'mains'; break; } seen.add(p); p = nodes.get(p).parent; }
  });
  // a line lasts at least as long as what hangs on it
  const depth = (n) => { let d = 0; for (let p = n; p && p.parent; p = nodes.get(p.parent)) d++; return d; };
  [...nodes.values()].filter((n) => n.id !== 'mains').sort((a, b) => depth(b) - depth(a)).forEach((n) => {
    if (n.t0 === Infinity) n.t0 = n.t1 || now;
    n.t1 = Math.max(n.t1, n.t0);
    const p = nodes.get(n.parent);
    if (p && p.id !== 'mains') { p.t0 = Math.min(p.t0, n.t0); p.t1 = Math.max(p.t1, n.t0); }
  });
  git.forEach((x) => { const r = nodes.get(x.repo); if (r) { r.t0 = Math.min(r.t0, x.t); r.t1 = Math.max(r.t1, x.t); } });
  edges.sort((a, b) => a.t - b.t);
  return { format: 'vrg-session-board', version: 1, now, since, nodes: [...nodes.values()], edges, git };
}

/* ---------------- reading the sources ---------------- */
const pidAlive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return !!e && e.code === 'EPERM'; } };
const WATCH_STATE = { working: 'working', 'permission (relay)': 'permission', 'dialog or long tool': 'dialog', 'awaiting a prompt': 'awaiting',
  'done, awaiting exit': 'done', archived: 'archived', closed: 'archived', stalled: 'stalled' };
const strip = (t) => String(t || '').replace(/^\uFEFF/, '');
const mainOf = (dir) => String(dir || '').replace(/[\\/]+$/, '').replace(/[\\/]\.claude[\\/]worktrees[\\/][^\\/]+.*$/i, '');
const norm = (p) => (p ? path.resolve(p) : '');

function createBoard(opt) {
  const o = Object.assign({ roots: [], dn: path.join(os.homedir(), '.claude', 'skills', 'dev-night'), watchJs: path.join(os.homedir(), '.claude', 'skills', 'torony', 'scripts', 'watch.js'),
    page: path.join(__dirname, 'vrg-munkavaszon.html'), git: true, machine: os.hostname(), now: () => Date.now(), alive: pidAlive, fs: nodeFs }, opt);
  const fs = o.fs, SC = loadModel(o.page);
  const readText = (f) => { try { return strip(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const readJson = (f) => { try { return JSON.parse(readText(f)); } catch { return null; } };
  const mtime = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return null; } };
  const accs = new Map(), merges = new Map(), labels = new Map();
  let watch = { at: 0, rows: new Map(), mod: undefined };

  function alive() {
    const ids = new Set(); let any = false;
    o.roots.forEach((r) => {
      let files = []; try { files = fs.readdirSync(path.join(r.dir, 'sessions')).filter((f) => /^\d{1,8}\.json$/.test(f)).slice(0, 200); } catch { return; }
      files.forEach((f) => { const m = readJson(path.join(r.dir, 'sessions', f)); if (m && Number.isInteger(m.pid) && UUID.test(m.sessionId)) { any = true; if (o.alive(m.pid)) ids.add(m.sessionId); } });
    });
    return { ids, any };
  }
  function listFiles(since, must) {
    const out = [];
    o.roots.forEach((r) => {
      const projects = path.join(r.dir, 'projects');
      let dirs = []; try { dirs = fs.readdirSync(projects, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.')); } catch { return; }
      dirs.forEach((d) => {
        let files = []; try { files = fs.readdirSync(path.join(projects, d.name)); } catch { return; }
        files.forEach((f) => {
          const id = f.slice(0, -6); if (!f.endsWith('.jsonl') || !UUID.test(id)) return;
          const full = path.join(projects, d.name, f);
          let st; try { st = fs.statSync(full); } catch { return; }
          if (st.size && (st.mtimeMs >= since || must.has(id))) out.push({ full, id, mtime: st.mtimeMs, size: st.size, account: r.account || '' });
        });
      });
    });
    out.sort((a, b) => (must.has(b.id) ? 1 : 0) - (must.has(a.id) ? 1 : 0) || b.mtime - a.mtime);
    return out.slice(0, MAX_SESSIONS);
  }
  async function accOf(full, id, st) {
    let a = accs.get(full); if (!a) { a = newAcc(full, id); accs.set(full, a); }
    if (a.size !== st.size || a.off < st.size) { try { await readMore(a, fs); } catch { /* gone or locked: what was read stays */ } }
    if (!a.mtime) a.mtime = st.mtime;
    return a;
  }
  /* the state of a running session: the page's own model over the tail of the transcript */
  function stateOf(a, now) {
    if (!a.state || a.state.size !== a.size) {
      const m = SC.create();
      try {
        const fd = fs.openSync(a.file, 'r');
        try {
          const from = Math.max(0, a.size - TAIL), buf = Buffer.alloc(a.size - from); fs.readSync(fd, buf, 0, buf.length, from);
          const lines = buf.toString('utf8').split('\n'); if (from) lines.shift();
          lines.forEach((l) => m.add(l, 'root'));
        } finally { fs.closeSync(fd); }
      } catch { /* unreadable */ }
      const st = m.stateAt(now);
      a.state = { size: a.size, state: st.state, since: st.fg.length ? Math.min(...st.fg.map((c) => c.t)) : m.S.tEnd };
    }
    const quiet = now - (a.state.since || now), s = a.state.state;
    if (s === 'ask') return 'dialog';
    if (s === 'tool') return quiet > STALL_MS && now - a.mtime > STALL_MS ? 'dialog' : 'working';
    if (s === 'model') return now - a.mtime > STALL_MS ? 'stalled' : 'working';
    return s === 'bg' || a.watch.size ? 'background' : 'awaiting';
  }
  /* the folder a session ran in: named only when it is a git checkout outside the private folders */
  function place(cwd) {
    if (!cwd) return { label: '', key: '', worktree: '' };
    if (labels.has(cwd)) return labels.get(cwd);
    const main = mainOf(norm(cwd)), wt = main !== norm(cwd) ? norm(/^(.*[\\/]\.claude[\\/]worktrees[\\/][^\\/]+)/i.exec(norm(cwd))[1]) : '';
    let v = { label: '', key: '', worktree: wt };
    if (!PRIVATE_DIR.test(main) && main.toLowerCase() !== os.homedir().toLowerCase()) {
      let d = main;
      for (let i = 0; i < 6 && d && d !== path.dirname(d); i++, d = path.dirname(d)) if (fs.existsSync(path.join(d, '.git'))) { v = { label: path.basename(d), key: d, worktree: wt }; break; }
    }
    labels.set(cwd, v); return v;
  }
  function registry() {
    const dir = path.join(o.dn, 'state'), out = [];
    let nights = []; try { nights = fs.readdirSync(dir).filter((n) => /^\d{4}-\d\d-\d\d$/.test(n) && fs.existsSync(path.join(dir, n, 'devlines.json'))).sort().slice(-MAX_NIGHTS); } catch { return out; }
    nights.forEach((night) => {
      const reg = readJson(path.join(dir, night, 'devlines.json'));
      (Array.isArray(reg) ? reg : reg && typeof reg === 'object' ? [reg] : []).forEach((d) => {
        if (!d || !codeOf(d.code)) return;
        const st = path.join(dir, night, d.code), log = readText(path.join(st, 'log.md')) || '';
        const created = Date.parse(d.created) || Date.parse(night + 'T20:00:00');
        const batches = (log.match(/^[\s>#*_-]*(?:\d{1,2}[:.]\d\d\s*[-·|]?\s*)?B(\d{1,2})\b/gm) || []).map((x) => +/B(\d{1,2})$/.exec(x)[1]);
        const count = (w) => (log.match(new RegExp('^[\\s>*_-]*' + w + ':', 'gm')) || []).length;
        const wt = norm(d.worktree), key = mainOf(wt);
        out.push({ night, code: d.code, tags: d.tags || '', repo: d.repo || '', repoKey: key, branch: d.branch || '', base: d.base || 'main', status: d.status || '', created,
          session: UUID.test(d.session) ? d.session : '', worktree: wt, local: !d.machine || String(d.machine).toLowerCase() === 'pc' || String(d.machine).toLowerCase() === o.machine.toLowerCase(),
          batch: batches.length ? Math.max(...batches) : null, flags: { decided: count('DECIDED'), blocked: count('BLOCKED'), failed: count('FAILED') },
          archivedAt: mtime(path.join(st, 'archive.json')), mergedAt: null, watch: '' });
      });
    });
    return out;
  }
  function watcher(now) {
    if (watch.mod === undefined) { try { watch.mod = require(o.watchJs); } catch { watch.mod = null; } }
    if (watch.mod && now - watch.at > WATCH_MS) {
      watch.at = now; watch.rows = new Map();
      o.roots.slice().reverse().forEach((r) => {
        try {
          const w = watch.mod.watch({ dn: o.dn, projects: path.join(r.dir, 'projects'), now: new Date(now), git: false, stallMin: 10, wip: 4 });
          w.rows.forEach((x) => { const k = x.night + '/' + x.code, st = WATCH_STATE[x.state]; if (st) watch.rows.set(k, st); });
        } catch { /* another version of watch.js: the model's own state is used */ }
      });
    }
    return watch.rows;
  }
  function mergesOf(repo, base, now) {
    if (!o.git || !repo || !/^[A-Za-z0-9][\w./-]*$/.test(base)) return { list: [] };
    const k = repo.toLowerCase() + '|' + base, c = merges.get(k) || { at: 0, list: [] };
    if (now - c.at > GIT_MS) {
      c.at = now; merges.set(k, c);
      c.wait = new Promise((done) => execFile('git', ['-C', repo, 'log', base, '--merges', '--since=21 days ago', '--format=%ct%x09%s', '--'],
        { windowsHide: true, timeout: 15000, maxBuffer: 4 * 1024 * 1024, env: Object.assign({}, process.env, { GIT_OPTIONAL_LOCKS: '0' }) }, (err, out) => {
          if (!err) c.list = String(out).split('\n').map((l) => { const m = /^(\d+)\t.*\bdn\/([\w-]+)/i.exec(l); return m ? { t: m[1] * 1000, code: m[2].toLowerCase() } : null; }).filter(Boolean);
          done();
        }));
    }
    return c;
  }

  let cache = { at: 0, hours: 0, files: [], devlines: [] };
  async function build(hours) {
    const now = o.now(), since = now - hours * HOUR;
    if (now - cache.at > SCAN_MS || cache.hours !== hours) {
      const devlines = registry();
      cache = { at: now, hours, devlines, files: listFiles(since, new Set(devlines.map((d) => d.session).filter(Boolean))) };
      const keep = new Set(cache.files.map((f) => f.full));
      for (const k of accs.keys()) if (!keep.has(k) && !keep.has(path.dirname(path.dirname(k)) + '.jsonl')) accs.delete(k);
    }
    const live = alive(), sessions = [];
    for (const f of cache.files) {
      try { const st = fs.statSync(f.full); f.size = st.size; f.mtime = st.mtimeMs; } catch { continue; }
      const a = await accOf(f.full, f.id, f), subs = [];
      const dir = path.join(f.full.slice(0, -6), 'subagents');
      let names = []; try { names = fs.readdirSync(dir).filter((x) => x.endsWith('.jsonl')); } catch { /* none */ }
      const list = []; names.forEach((x) => { try { const st = fs.statSync(path.join(dir, x)); if (st.size) list.push({ x, size: st.size, mtime: st.mtimeMs }); } catch { /* gone */ } });
      list.sort((p, q) => q.mtime - p.mtime);
      for (const s of list.slice(0, MAX_SUBS)) {
        const full = path.join(dir, s.x), acc = await accOf(full, a.id, s);
        if (acc.meta === undefined) { const m = readJson(full.replace(/\.jsonl$/, '.meta.json')); acc.meta = m ? typeOf(m.agentType) : ''; }
        subs.push({ acc, agentId: s.x.replace(/\.jsonl$/, '').replace(/^agent-/, ''), type: acc.meta });
      }
      const isLive = live.ids.has(a.id) || now - f.mtime < LIVE_MS, pl = place(a.cwd);
      sessions.push({ acc: a, subs, account: f.account, live: isLive, state: isLive ? stateOf(a, now) : 'offline', dirLabel: pl.label, repoKey: pl.key, worktree: pl.worktree });
    }
    // a fork without an origin field starts with a copy of the other session's first message
    const first = new Map();
    sessions.slice().sort((x, y) => x.acc.file < y.acc.file ? -1 : 1).forEach((s) => { const u = s.acc.firstUuid; if (u) { if (!first.has(u)) first.set(u, []); first.get(u).push(s); } });
    first.forEach((l) => {
      if (l.length < 2) return;
      const birth = (s) => { try { return fs.statSync(s.acc.file).birthtimeMs; } catch { return 0; } };
      l.sort((x, y) => birth(x) - birth(y)).slice(1).forEach((s) => { if (!s.acc.forkFrom) s.acc.forkFrom = l[0].acc.id; });
    });
    sessions.forEach((s) => { if (s.acc.forkFrom) { try { s.forkT = Math.max(s.acc.t0 || 0, Math.min(fs.statSync(s.acc.file).birthtimeMs, s.acc.t1 || now)); } catch { /* keep t0 */ } } });
    const rows = watcher(now), names = new Map();
    cache.devlines.forEach((d) => { d.watch = rows.get(d.night + '/' + d.code) || ''; if (d.repoKey && d.repo) names.set(d.repoKey.toLowerCase(), d.repo); });
    sessions.forEach((s) => { const n = names.get(s.repoKey.toLowerCase()); if (n) s.dirLabel = n; });
    const waits = [];
    cache.devlines.forEach((d) => { const c = mergesOf(d.repoKey, d.base, now); if (c.wait) waits.push(c.wait); });
    await Promise.all(waits);
    cache.devlines.forEach((d) => {
      const c = mergesOf(d.repoKey, d.base, now), next = Math.min(...cache.devlines.filter((x) => x !== d && x.code.toLowerCase() === d.code.toLowerCase() && x.created > d.created).map((x) => x.created));
      const hit = (c.list || []).filter((m) => m.code === d.code.toLowerCase() && m.t >= d.created && m.t < next).map((m) => m.t);
      d.mergedAt = hit.length ? Math.max(...hit) : null;
    });
    return buildGraph({ sessions, devlines: cache.devlines, now, since });
  }

  // one build at a time, shared by every reader of the same window
  let chain = Promise.resolve(); const running = new Map();
  function snapshot(hours) {
    hours = Math.min(336, Math.max(1, Number(hours) || 48));
    if (!running.has(hours)) {
      const p = chain.then(() => build(hours)).finally(() => { running.delete(hours); }); running.set(hours, p);
      chain = p.catch(() => {});
    }
    return running.get(hours);
  }
  function stream(req, res, hours) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(': board\n\n');
    let closed = false, last = '', timer = null;
    const pump = async () => {
      try {
        const g = await snapshot(hours); if (closed) return;
        const now = g.now, key = JSON.stringify([g.nodes.map((n) => (n.kind === 'watcher' ? Object.assign({}, n, { t1: 0 }) : n)), g.edges, g.git]);
        if (key !== last) { last = key; res.write('event: board\ndata: ' + JSON.stringify(g) + '\n\n'); } else res.write('event: tick\ndata: ' + now + '\n\n');
      } catch (e) { if (!closed) res.write(': error\n\n'); }
      if (!closed) timer = setTimeout(pump, POLL_MS);
    };
    req.on('close', () => { closed = true; clearTimeout(timer); });
    pump();
  }
  return { snapshot, stream };
}

module.exports = { createBoard, buildGraph, safe, newAcc, takeLine, loadModel };
