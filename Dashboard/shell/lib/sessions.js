// sessions.js — Munkamenetek (WP-50): the local Claude Code sessions of account A and B, and the ways to open one inside the VRG Asztal.
//   const s = createSessions({ roots: [{ account:'A', dir }, { account:'B', dir }] | () => [...], claudeterm, server, repo, fs?, now?, log? });
//   s.list()                                       → { ok, sessions: [{ account, session, title, project, branch, mtime, size, live }], cloud, roots }
//   s.resume({ account, session, fork?, remote?, stronger? })   stronger: + --model opus (the cascade step: a session that stalled on a cheaper model) → claudeterm's { term, … } | { ok:false, err, hu }
//   s.teleport({ account })                        → claudeterm's reply (a Claude terminal in the repo with --teleport: the cloud picker)
//   s.canvas({ account, session })                 → the server reply { do:'web', url } of the Munkavászon, opened on that session
// Where the data is: Claude Code writes every session to <config>/projects/<project folder>/<session id>.jsonl. A = ~/.claude (the
// profile drops CLAUDE_CONFIG_DIR), B = <full>/home/claude-account-b, exactly as lib/pty.js starts them. Read only, never written.
// rootsFrom(env, defaults): VRG_SESSIONS_ROOTS="A=<abs dir>;B=<abs dir>" replaces them (tests only, CONTRACT §4.9, like VRG_CLAUDE_BIN).
// The page names an account and a session id, never a path; main finds the file and reads the folder (`cwd`) from the transcript.
// Nothing in a reply is a path: the project is the folder's last name, the cloud link is a fixed https URL.
// "Live": a transcript written in the last LIVE_MS is taken to be open in another window (the Claude app, another CLI). Folytatás then
// refuses (two processes would append to one transcript) and offers Másolat (--fork-session: a new id, the old file untouched).
// Better than the file age: Claude Code keeps <config>/sessions/<pid>.json (sessionId, pid, status) while a session's process runs. A
// marker whose pid is still alive makes that session live however old its transcript is (an idle window, 2026-11-25: 18 minutes).
// Only `pid` and `sessionId` are read from a marker; the .key files beside them are never opened.
'use strict';
const nodeFs = require('fs'), path = require('path');

const ACCOUNTS = ['A', 'B'];
const SESSION_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;   // Claude Code's ids are lowercase UUIDs
const MAX_LIST = 120;
const HEAD_BYTES = 256 * 1024;                                   // the title, folder and branch are in the first lines
const LIVE_MS = 2 * 60 * 1000;
const CLOUD_URL = 'https://claude.ai/code';
const REMOTE_PROMPT = '/remote-control';
const STRONGER_MODEL = 'opus';

const NOT_FOUND = { ok: false, err: 'not-found', hu: 'Nincs ilyen munkamenet.' };
const BAD = { ok: false, err: 'bad-request', hu: 'Érvénytelen munkamenet.' };

// the first lines of a transcript → { title, cwd, branch } (the first real prompt; tool results and <command> lines are not titles)
function headInfo(text) {
  let title = '', cwd = '', branch = '', summary = '';
  for (const line of String(text || '').split('\n')) {
    if (!line.trim()) continue;
    let e; try { e = JSON.parse(line); } catch (x) { continue; }
    if (!e || typeof e !== 'object') continue;
    if (!cwd && typeof e.cwd === 'string') cwd = e.cwd;
    if (!branch && typeof e.gitBranch === 'string' && e.gitBranch !== 'HEAD') branch = e.gitBranch;
    if (!summary && e.type === 'summary' && typeof e.summary === 'string') summary = e.summary;
    if (!title && e.type === 'user' && !e.isMeta && !e.isSidechain) {
      const c = e.message && e.message.content;
      const t = typeof c === 'string' ? c : Array.isArray(c) ? ((c.find(b => b && b.type === 'text') || {}).text || '') : '';
      if (t && !/^\s*</.test(t)) title = t;
    }
    if (title && cwd && branch) break;
  }
  const clean = s => Array.from(String(s).replace(/\s+/g, ' ').trim()).slice(0, 90).join('');
  return { title: clean(title || summary), cwd, branch: clean(branch).slice(0, 60) };
}

// a folder as the page may see it: its last name only
const folderName = p => String(p || '').split(/[\\/]/).filter(Boolean).slice(-1)[0] || '';

// the roots main uses: the test override when it is set and well-formed, else the defaults
function rootsFrom(env, defaults) {
  const v = env && env.VRG_SESSIONS_ROOTS;
  if (typeof v !== 'string' || !v) return defaults;
  const out = v.split(';').map(p => /^([AB])=(.+)$/.exec(p.trim())).filter(Boolean).map(m => ({ account: m[1], dir: m[2] }));
  return out.length && out.every(r => path.isAbsolute(r.dir)) ? out : defaults;
}

const pidAlive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e && e.code === 'EPERM'; } };

function createSessions({ roots = [], claudeterm, server, repo, fs = nodeFs, now = () => Date.now(), log = () => {}, alive = pidAlive } = {}) {
  const clean = list => (Array.isArray(list) ? list : []).filter(r => r && ACCOUNTS.includes(r.account) && typeof r.dir === 'string' && path.isAbsolute(r.dir));
  const rootsNow = () => clean(typeof roots === 'function' ? roots() : roots);
  const heads = new Map();                                       // file → { m, info }: the first lines are read once per change

  const rootOf = account => rootsNow().find(r => r.account === account);
  const projectsOf = r => path.join(r.dir, 'projects');

  function readHead(file, mtime) {
    const c = heads.get(file);
    if (c && c.m === mtime) return c.info;
    let info = { title: '', cwd: '', branch: '' };
    try {
      const fd = fs.openSync(file, 'r');
      try { const buf = Buffer.alloc(HEAD_BYTES); const n = fs.readSync(fd, buf, 0, buf.length, 0); info = headInfo(buf.toString('utf8', 0, n)); }
      finally { fs.closeSync(fd); }
    } catch (e) { /* unreadable: no title */ }
    heads.set(file, { m: mtime, info });
    if (heads.size > 400) heads.delete(heads.keys().next().value);
    return info;
  }

  // every <projects>/<folder>/<uuid>.jsonl of every root, newest first (empty files and other names left out)
  function scan() {
    const out = [];
    for (const r of rootsNow()) {
      let dirs = [];
      try { dirs = fs.readdirSync(projectsOf(r), { withFileTypes: true }).filter(d => d.isDirectory() && !d.name.startsWith('.')); } catch (e) { continue; }
      for (const d of dirs) {
        let files = [];
        try { files = fs.readdirSync(path.join(projectsOf(r), d.name)); } catch (e) { continue; }
        for (const f of files) {
          const id = f.replace(/\.jsonl$/, '');
          if (id === f || !SESSION_RE.test(id)) continue;
          const file = path.join(projectsOf(r), d.name, f);
          let st; try { st = fs.statSync(file); } catch (e) { continue; }
          if (!st.isFile() || !st.size) continue;
          out.push({ account: r.account, session: id, file, mtime: st.mtimeMs, size: st.size });
        }
      }
    }
    return out.sort((a, b) => b.mtime - a.mtime);
  }

  // account + session → the transcript and the folder it ran in, or a refusal
  function find(account, session) {
    if (!ACCOUNTS.includes(account) || typeof session !== 'string' || !SESSION_RE.test(session)) return BAD;
    const r = rootOf(account);
    if (!r) return NOT_FOUND;
    let dirs = [];
    try { dirs = fs.readdirSync(projectsOf(r), { withFileTypes: true }).filter(d => d.isDirectory() && !d.name.startsWith('.')); } catch (e) { return NOT_FOUND; }
    for (const d of dirs) {
      const file = path.join(projectsOf(r), d.name, session + '.jsonl');
      let st; try { st = fs.statSync(file); } catch (e) { continue; }
      if (!st.isFile()) continue;
      return { file, mtime: st.mtimeMs, info: readHead(file, st.mtimeMs) };
    }
    return NOT_FOUND;
  }

  // the ids of the sessions whose Claude Code process runs now (the markers of every account), cached for 2 s
  let markAt = 0, marked = new Set();
  function liveIds() {
    if (now() - markAt < 2000) return marked;
    markAt = now(); marked = new Set();
    for (const r of rootsNow()) {
      let files = [];
      try { files = fs.readdirSync(path.join(r.dir, 'sessions')).filter(f => /^[0-9]{1,8}\.json$/.test(f)).slice(0, 200); } catch (e) { continue; }
      for (const f of files) {
        let m = null; try { m = JSON.parse(fs.readFileSync(path.join(r.dir, 'sessions', f), 'utf8')); } catch (e) { continue; }
        if (m && Number.isInteger(m.pid) && typeof m.sessionId === 'string' && SESSION_RE.test(m.sessionId) && alive(m.pid)) marked.add(m.sessionId);
      }
    }
    return marked;
  }
  const isLive = (mtime, id) => (id && liveIds().has(id)) || now() - mtime < LIVE_MS;
  const isDir = p => { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } };

  function list() {
    const sessions = scan().slice(0, MAX_LIST).map(s => {
      const info = readHead(s.file, s.mtime);
      return { account: s.account, session: s.session, title: info.title, project: folderName(info.cwd), branch: info.branch,
        mtime: s.mtime, size: s.size, live: isLive(s.mtime, s.session) };
    });
    return { ok: true, sessions, cloud: CLOUD_URL, roots: rootsNow().map(r => r.account), liveMs: LIVE_MS };
  }

  function resume({ account, session, fork, remote, stronger } = {}) {
    const f = find(account, session);
    if (f.ok === false) return f;
    if (!fork && isLive(f.mtime, session)) return { ok: false, err: 'live', hu: 'Ez a munkamenet most is fut egy másik ablakban. Nyiss róla másolatot, vagy zárd be a másikat.' };
    const cwd = f.info.cwd;
    if (!cwd || !path.isAbsolute(cwd) || !isDir(cwd)) return { ok: false, err: 'not-found', hu: 'A munkamenet mappája már nincs meg' + (cwd ? ': ' + folderName(cwd) : '.') };
    if (!claudeterm || !claudeterm.open) return { ok: false, err: 'error', hu: 'A terminál nem indult el.' };
    const extraArgs = ['--resume', session, ...(fork === true ? ['--fork-session'] : []), ...(stronger === true ? ['--model', STRONGER_MODEL] : [])];
    log('sessions', 'resume', account, session, fork === true ? 'fork' : '', remote === true ? 'remote' : '', stronger === true ? 'stronger' : '');
    const deco = { origin: 'local', account, session: session.slice(0, 60), ...(f.info.title ? { title: f.info.title.slice(0, 80) } : {}) };   // WP-51 board labels
    return claudeterm.open({ account, cwd, extraArgs, deco, ...(fork === true ? {} : { session }), ...(remote === true ? { firstPrompt: REMOTE_PROMPT } : {}) });
  }

  function teleport({ account } = {}) {
    if (!ACCOUNTS.includes(account)) return BAD;
    if (typeof repo !== 'string' || !path.isAbsolute(repo)) return { ok: false, err: 'error', hu: 'A terminál nem indult el.' };
    if (!claudeterm || !claudeterm.open) return { ok: false, err: 'error', hu: 'A terminál nem indult el.' };
    log('sessions', 'teleport', account);
    return claudeterm.open({ account, cwd: repo, extraArgs: ['--teleport'], deco: { origin: 'local', account, title: 'Áthozva a felhőből' } });
  }

  async function canvas({ account, session } = {}) {
    const f = find(account, session);
    if (f.ok === false) return f;
    if (typeof server !== 'function') return { ok: false, err: 'error', hu: 'A Munkavászon nem érhető el.' };
    return server('munkavaszon', '/#s=' + session);
  }

  // A2-4: is this session's Claude Code process running now (its <config>/sessions/<pid>.json marker, pid alive)? The session model's
  // `alive` callback: true | false; a bad id is false.
  const running = id => typeof id === 'string' && SESSION_RE.test(id) && liveIds().has(id);

  return { list, resume, teleport, canvas, find, running };
}

// ===================================================================================================================================
// The session model (Asztal 2.0, A2-4; ARCHITECTURE-2 §5): ONE store in main, a record per session keyed by the Claude Code session id.
// The feeds (lib/feeds/*: vrg-link 8820, the SessionCanvas SSE 8810 as a client, the status line JSON) are the only writers, through
// ingest(); tiles read it through subscribe() / view() (main forwards over IPC, S's wiring). A tile never opens a feed itself (A2-D4).
//   const m = createSessionModel({ now?, machine?, alive?: id → true|false|null, waitMs?, endMs?, staleMs?, keep? })
//   m.ingest(id, facts, source)   source: 'link' | 'canvas' | 'statusline' | 'shell'; facts: see FACTS below. → true when it changed
//   m.get(id)  → the record (main only: holds the absolute cwd)          m.view(id) → the page-safe copy (no absolute path) | null
//   m.list({ state?, outside? }) → [view] newest first                   m.ids() → [id]
//   m.subscribe(channel, fn, { session? }) → unsubscribe                 fn(payload, { channel, session }); changes only: read view()
//                                                                        / list() first, then the pushes
//       channels: 'sessions' (the list of views) and per session 'session' (the view), 'session.state', 'session.activity',
//       'session.usage', 'session.files', 'session.lines', 'session.who'; { session } = one id, or '*' / left out = every session
//   m.claim(id, { term, account? }) / m.release(id)   the shell started it (a terminal tile owns it); others are outside (A2-Q6)
//   m.tick() recompute the time-based states (waiting / stale / ended); m.start(ms = 1000) / m.stop() run tick on an unref'd timer
// ===================================================================================================================================
const MODEL_KEEP = 60, WAIT_MS = 8000, END_MS = 30 * 60 * 1000, STALE_MS = 10 * 60 * 1000, RECENT_MS = 30 * 1000;
const FILES_KEEP = 40, LINES_KEEP = 3, SOURCE_STEP_MS = 5000, LINK_FRESH_MS = 30000, PCT_FRESH_MS = 60000;
const STATES = ['running', 'waiting', 'idle', 'ended'];
const SOURCES = ['link', 'canvas', 'statusline', 'shell'];
const CHANNELS = ['sessions', 'session', 'session.state', 'session.activity', 'session.usage', 'session.files', 'session.lines', 'session.who'];
// tools that may run long on their own: a pending call of these is work, not a permission ask
const LONG_TOOLS = /^(Bash|PowerShell|Agent|Task|WebFetch|WebSearch|Monitor|Workflow|Skill|mcp__.*)$/;
// tools whose pending call always waits for the person
const ASK_TOOLS = { AskUserQuestion: 'question', ExitPlanMode: 'plan' };

// "…\<repo>\.claude\worktrees\<name>" → { project: <repo>, worktree: <name> } (as SessionWatch's place())
function placeOf(cwd) {
  const parts = String(cwd || '').split(/[\\/]/).filter(Boolean);
  const i = parts.lastIndexOf('worktrees');
  if (i >= 2 && parts[i - 1] === '.claude' && parts[i + 1]) return { project: parts[i - 2], worktree: parts[i + 1] };
  return { project: parts.slice(-1)[0] || '', worktree: '' };
}

// a file as the page may see it: relative to the session's folder when inside it, else its last name (never absolute)
function fileFor(file, cwd) {
  const f = String(file || '').replace(/\//g, '\\');
  if (!f) return '';
  const c = String(cwd || '').replace(/\//g, '\\').replace(/\\+$/, '');
  if (c && f.toLowerCase().startsWith(c.toLowerCase() + '\\')) return f.slice(c.length + 1).replace(/\\/g, '/').slice(0, 200);
  if (!/^([A-Za-z]:)?\\/.test(f) && !f.startsWith('\\\\') && !f.includes('..')) return f.replace(/\\/g, '/').slice(0, 200);
  return folderName(f).slice(0, 120);
}

const num = v => (typeof v === 'number' && isFinite(v) ? v : null);
const txt = (v, n) => (typeof v === 'string' ? Array.from(v.replace(/\s+/g, ' ').trim()).slice(0, n).join('') : '');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// FACTS (every key optional; `at` = ms of the fact, default now):
//   who: { account, devline, pack, ticket, model }       where: { cwd, branch }
//   turn: { open: bool, at }        the newest turn fact wins (a late replay never reopens a closed turn)
//   pending: { tool, id, at } | null   a tool call without its result yet (the waiting heuristic); null clears it
//   ask: { kind: 'question'|'plan'|'permission', text?, at } | null   an explicit wait for the person (a hook, a pty prompt)
//   activity: { type, step, agent?, at }                  helpers: n (subagents running)
//   usage: { context: { used, window, pct }, cost: { usd }, tokens: { input, output }, limits: { fiveHour, sevenDay } }
//          (limits' windows: { pct, resetsAt } | null; a missing key keeps the old value; the view's context.src says where the %
//          came from: 'statusline' (Claude Code's own) | 'derived' (used / window) | another source that gave a pct)
//   file: { path, op: 'edit'|'read'|'write', at } (or files: [..])   line: { text, at } (or lines: [..])   counts: { turns?, tools?, refusals? }
//   title (the person's /rename) > aiTitle (Claude Code's) > prompt (the first prompt, only while there is no title)
//   ended: at (an explicit end: vrg-link 'end')           live: bool (a feed's own liveness: vrg-link's 20 s)
function createSessionModel({ now = () => Date.now(), machine = '', alive = () => null, waitMs = WAIT_MS, endMs = END_MS, staleMs = STALE_MS,
  keep = MODEL_KEEP } = {}) {
  const recs = new Map();
  const subs = new Map(CHANNELS.map(c => [c, new Set()]));
  const lastSent = new Map();                                    // channel|session → JSON of the last payload sent
  let timer = null;

  function blank(id) {
    const t = now();
    return {
      id, title: '', titleRank: 0, who: { account: '', machine: txt(machine, 60), devline: '', pack: '', ticket: '', model: '' },
      where: { cwd: '', project: '', worktree: '', branch: '' },
      state: 'idle', why: 'new', turn: { open: false, at: 0, since: null }, pending: null, ask: null,
      activity: { type: '', step: '', agent: '', at: 0 }, helpers: 0,
      pctAt: 0, usage: { context: { used: null, window: null, pct: null, src: '' }, cost: { usd: null }, tokens: { input: null, output: null },
        limits: { fiveHour: null, sevenDay: null }, at: 0 },
      files: [], lines: [], counts: { turns: 0, tools: 0, refusals: 0 },
      startedAt: t, lastAt: 0, endedAt: 0, live: null,
      sources: { link: 0, canvas: 0, statusline: 0, shell: 0 }, outside: true, term: null,
    };
  }

  function rec(id, create) {
    let r = recs.get(id);
    if (!r && create) {
      r = blank(id); recs.set(id, r);
      if (recs.size > keep) {                                    // drop the oldest, ended ones first
        const order = [...recs.values()].filter(x => x.id !== id).sort((a, b) => (a.state === 'ended') - (b.state === 'ended') || b.lastAt - a.lastAt);
        recs.delete(order[order.length - 1].id);
      }
    }
    return r;
  }

  // the state of a record now (pure but for now()): running / waiting / idle / ended, and a short reason code
  function derive(r) {
    const t = now();
    const a = alive(r.id);
    const live = r.live === true && t - r.sources.link < LINK_FRESH_MS;   // a feed's liveness counts only while that feed still talks
    if (r.endedAt && r.endedAt >= r.lastAt) return ['ended', 'end'];
    if (a === false && r.lastAt && t - r.lastAt > LIVE_MS && !live) return ['ended', 'gone'];
    if (a !== true && !live && r.lastAt && t - r.lastAt > endMs) return ['ended', 'old'];
    if (r.ask) return ['waiting', r.ask.kind];
    if (r.turn.open) {
      if (r.pending) {
        const ask = ASK_TOOLS[r.pending.tool];
        if (ask) return ['waiting', ask];
        if (!LONG_TOOLS.test(r.pending.tool) && t - r.pending.at > waitMs) return ['waiting', 'permission?'];
        return ['running', 'tool'];
      }
      if (r.lastAt && t - r.lastAt > staleMs && !live) return ['idle', 'stale'];
      return ['running', 'turn'];
    }
    if (!r.turn.at && r.lastAt && t - r.lastAt < RECENT_MS && r.activity.at) return ['running', 'recent'];
    return ['idle', r.turn.at ? 'turn-end' : 'quiet'];
  }

  function viewOf(r) {
    if (!r) return null;
    return {
      id: r.id, title: r.title, who: Object.assign({}, r.who), where: { project: r.where.project, worktree: r.where.worktree, branch: r.where.branch },
      state: r.state, why: r.why, turn: { open: r.turn.open, since: r.turn.since },
      ask: r.ask ? Object.assign({}, r.ask) : null, pending: r.pending ? { tool: r.pending.tool, at: r.pending.at } : null,
      activity: Object.assign({}, r.activity), helpers: r.helpers,
      usage: JSON.parse(JSON.stringify(r.usage)), files: r.files.map(f => Object.assign({}, f)), lines: r.lines.map(l => Object.assign({}, l)),
      counts: Object.assign({}, r.counts), startedAt: r.startedAt, lastAt: r.lastAt, endedAt: r.endedAt,
      sources: Object.assign({}, r.sources), outside: r.outside, term: r.term,
    };
  }

  // the slices each channel carries
  const SLICE = {
    session: v => v,
    'session.state': v => ({ state: v.state, why: v.why, turn: v.turn, ask: v.ask, pending: v.pending, endedAt: v.endedAt }),
    'session.activity': v => ({ activity: v.activity, helpers: v.helpers, counts: v.counts }),
    'session.usage': v => v.usage,
    'session.files': v => ({ files: v.files }),
    'session.lines': v => ({ lines: v.lines }),
    'session.who': v => ({ title: v.title, who: v.who, where: v.where, outside: v.outside, term: v.term, sources: v.sources }),
  };

  function emitFor(id) {
    const v = viewOf(recs.get(id));
    for (const ch of CHANNELS) {
      if (ch === 'sessions') continue;
      const set = subs.get(ch);
      if (!set.size) continue;
      const payload = v ? SLICE[ch](v) : null;
      const key = ch + '|' + id, j = JSON.stringify(payload);
      if (lastSent.get(key) === j) continue;
      lastSent.set(key, j);
      for (const s of set) if (s.session === '*' || s.session === id) { try { s.fn(payload, { channel: ch, session: id }); } catch (e) { /* a closed window */ } }
    }
    const set = subs.get('sessions');
    if (set.size) {
      const l = list(), j = JSON.stringify(l);
      if (lastSent.get('sessions') !== j) {
        lastSent.set('sessions', j);
        for (const s of set) { try { s.fn(l, { channel: 'sessions', session: '*' }); } catch (e) { /* closed */ } }
      }
    }
  }

  function settle(r) {
    const [state, why] = derive(r);
    r.state = state; r.why = why;
  }

  function ingest(id, facts, source) {
    if (typeof id !== 'string' || !SESSION_RE.test(id) || !facts || typeof facts !== 'object') return false;
    if (!SOURCES.includes(source)) return false;
    const r = rec(id, true);
    const before = JSON.stringify(viewOf(r));
    const t = now();
    const at = v => (num(v) != null && v > 0 ? v : t);
    if (t - r.sources[source] >= SOURCE_STEP_MS) r.sources[source] = t;   // stepped: a feed's pings must not push a change each time
    let act = 0;                                                 // the newest moment a fact of real activity names

    if (facts.who && typeof facts.who === 'object') {
      for (const k of ['account', 'devline', 'pack', 'ticket', 'model']) {
        const v = k === 'account' ? (['A', 'B'].includes(facts.who.account) ? facts.who.account : '') : txt(facts.who[k], 60);
        if (v) r.who[k] = v;
      }
    }
    if (facts.where && typeof facts.where === 'object') {
      if (typeof facts.where.cwd === 'string' && path.isAbsolute(facts.where.cwd)) {
        r.where.cwd = facts.where.cwd.slice(0, 400);
        const p = placeOf(r.where.cwd); r.where.project = txt(p.project, 80); r.where.worktree = txt(p.worktree, 80);
        if (p.worktree && !r.who.devline) r.who.devline = r.where.worktree;
      }
      const b = txt(facts.where.branch, 80); if (b && b !== 'HEAD') r.where.branch = b;
    }
    if (facts.turn && typeof facts.turn === 'object') {
      const ta = at(facts.turn.at);
      if (ta >= r.turn.at) {
        const open = facts.turn.open === true;
        if (open && !r.turn.open) r.turn.since = ta;
        if (!open) { r.turn.since = null; r.pending = null; r.ask = null; }
        r.turn.open = open; r.turn.at = ta; act = Math.max(act, ta);
      }
    }
    if ('pending' in facts) {
      const p = facts.pending;
      if (p && typeof p === 'object' && txt(p.tool, 80)) {
        const pa = at(p.at);
        if (!r.pending || pa >= r.pending.at) r.pending = { tool: txt(p.tool, 80), id: txt(p.id, 80), at: pa };
        act = Math.max(act, pa);
      } else if (p === null || (p && p.clear)) {
        if (!p || !p.id || (r.pending && r.pending.id === p.id)) r.pending = null;
      }
    }
    if ('ask' in facts) {
      const k = facts.ask;
      if (k && typeof k === 'object' && ['question', 'plan', 'permission'].includes(k.kind)) r.ask = { kind: k.kind, text: txt(k.text, 200), at: at(k.at) };
      else if (k === null) r.ask = null;
    }
    if (facts.activity && typeof facts.activity === 'object') {
      const aa = at(facts.activity.at);
      if (aa >= r.activity.at) r.activity = { type: txt(facts.activity.type, 20), step: txt(facts.activity.step, 120), agent: txt(facts.activity.agent, 60), at: aa };
      act = Math.max(act, aa);
    }
    if (num(facts.helpers) != null) r.helpers = Math.max(0, Math.min(99, Math.round(facts.helpers)));
    if (facts.usage && typeof facts.usage === 'object') {
      const u = facts.usage, ru = r.usage;
      const usageBefore = JSON.stringify((({ at, ...rest }) => rest)(ru));
      if (u.context) for (const k of ['used', 'window']) if (num(u.context[k]) != null) ru.context[k] = u.context[k];
      // the context %: Claude Code's own figure (the status line) wins; used / window only while no own figure came in the last minute
      if (u.context && num(u.context.pct) != null) { ru.context.pct = u.context.pct; ru.context.src = source; r.pctAt = t; }
      else if (ru.context.used != null && ru.context.window && t - (r.pctAt || 0) > PCT_FRESH_MS) {
        ru.context.pct = Math.round(1000 * ru.context.used / ru.context.window) / 10; ru.context.src = 'derived';
      }
      if (u.cost && num(u.cost.usd) != null) ru.cost.usd = u.cost.usd;
      if (u.tokens) for (const k of ['input', 'output']) if (num(u.tokens[k]) != null) ru.tokens[k] = u.tokens[k];
      if (u.limits) for (const k of ['fiveHour', 'sevenDay']) {
        if (!(k in u.limits)) continue;
        const w = u.limits[k];
        ru.limits[k] = w && num(w.pct) != null ? { pct: w.pct, resetsAt: num(w.resetsAt) } : null;
      }
      const { at: _old, ...rest } = ru;
      if (JSON.stringify(rest) !== usageBefore) ru.at = t;
    }
    const fileList = (Array.isArray(facts.files) ? facts.files : []).concat(facts.file ? [facts.file] : []);
    for (const ff of fileList) {
      if (!ff || typeof ff !== 'object') continue;
      const p = fileFor(ff.path, r.where.cwd);
      if (!p) continue;
      const op = ['edit', 'read', 'write'].includes(ff.op) ? ff.op : 'read';
      const fa = at(ff.at);
      const old = r.files.find(f => f.path === p);
      if (old) { if (fa >= old.at) old.at = fa; if (op !== 'read') old.op = op; }
      else r.files.push({ path: p, op, at: fa });
    }
    if (fileList.length) { r.files.sort((a, b) => b.at - a.at); if (r.files.length > FILES_KEEP) r.files.length = FILES_KEEP; }
    const lineList = (Array.isArray(facts.lines) ? facts.lines : []).concat(facts.line ? [facts.line] : []);
    for (const ll of lineList) {
      const text = ll && typeof ll === 'object' ? txt(ll.text, 240) : '';
      if (!text) continue;
      const la = at(ll.at);
      if (!r.lines.some(l => l.at === la && l.text === text)) r.lines.push({ text, at: la });
      act = Math.max(act, la);
    }
    if (lineList.length) { r.lines.sort((a, b) => a.at - b.at); if (r.lines.length > LINES_KEEP) r.lines.splice(0, r.lines.length - LINES_KEEP); }
    // the title: the person's own (/rename) over Claude Code's ai-title over the first prompt
    for (const [k, rank] of [['title', 3], ['aiTitle', 2], ['prompt', 1]]) {
      const v = txt(facts[k], 90);
      if (v && rank >= r.titleRank && !(rank === 1 && r.title)) { r.title = v; r.titleRank = rank; }
    }
    if (facts.counts && typeof facts.counts === 'object') for (const k of ['turns', 'tools', 'refusals']) if (num(facts.counts[k]) != null) r.counts[k] = Math.max(0, facts.counts[k]);
    if (typeof facts.live === 'boolean') r.live = facts.live;
    if (num(facts.ended) != null) { r.endedAt = at(facts.ended); r.turn.open = false; r.turn.since = null; r.pending = null; r.ask = null; }
    if (act) { r.lastAt = Math.max(r.lastAt, act); if (r.endedAt && act > r.endedAt) r.endedAt = 0; }
    else if (!r.lastAt) r.lastAt = t;

    settle(r);
    const changed = JSON.stringify(viewOf(r)) !== before;
    if (changed) emitFor(id);
    return changed;
  }

  function claim(id, { term, account } = {}) {
    if (typeof id !== 'string' || !SESSION_RE.test(id)) return false;
    const r = rec(id, true);
    r.outside = false; r.term = typeof term === 'string' || typeof term === 'number' ? String(term).slice(0, 60) : null; r.sources.shell = now();
    if (['A', 'B'].includes(account)) r.who.account = account;
    if (!r.lastAt) r.lastAt = now();
    settle(r); emitFor(id);
    return true;
  }
  function release(id) {
    const r = recs.get(id);
    if (!r) return false;
    r.outside = true; r.term = null; emitFor(id);
    return true;
  }

  function list({ state, outside } = {}) {
    return [...recs.values()].filter(r => (!state || r.state === state) && (outside === undefined || r.outside === outside))
      .sort((a, b) => b.lastAt - a.lastAt).map(viewOf);
  }

  function subscribe(channel, fn, { session } = {}) {
    if (!subs.has(channel) || typeof fn !== 'function') return () => {};
    const s = { fn, session: session && session !== '*' ? String(session) : '*' };
    subs.get(channel).add(s);
    return () => subs.get(channel).delete(s);
  }

  function tick() {
    for (const r of recs.values()) {
      const old = r.state + '|' + r.why;
      settle(r);
      if (r.state + '|' + r.why !== old) emitFor(r.id);
    }
  }
  function start(ms = 1000) { if (!timer) { timer = setInterval(tick, Math.max(200, ms)); if (timer.unref) timer.unref(); } }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }

  return { ingest, get: id => recs.get(id) || null, view: id => viewOf(recs.get(id)), list, ids: () => [...recs.keys()], subscribe, claim, release,
    tick, start, stop };
}

module.exports = { STRONGER_MODEL, createSessions, rootsFrom, headInfo, folderName, SESSION_RE, LIVE_MS, CLOUD_URL, REMOTE_PROMPT, ACCOUNTS,
  createSessionModel, placeOf, fileFor, STATES, SOURCES, CHANNELS, LONG_TOOLS, ASK_TOOLS, WAIT_MS, END_MS, STALE_MS };
