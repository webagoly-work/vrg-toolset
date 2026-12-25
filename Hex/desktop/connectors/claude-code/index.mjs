// The connector to Claude Code on this PC. It reads the session records and Claude Code's own list, both read-only, and runs the sessions
// HEX starts, each in a terminal of its own. It never answers by itself: `answer` and `input` only carry what the person pressed.
// Errors for the page are codes; no path, message or answer is written to a log.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { is } from '../../core/check.mjs';
import { ConnectorError } from '../../core/connectors.mjs';
import { T } from '../../features/sessions/text.mjs';
import { findClaude, commandOf, startArgs, resumeArgs, childEnv, configDir, MODES, MODELS } from './cli.mjs';
import { createScan, ID } from './scan.mjs';
import { createStore } from './store.mjs';
import { createLinks } from './links.mjs';
import { sinceThen, clip } from './records.mjs';
import { stateOf, placeOf } from './state.mjs';

const HERE = import.meta.dirname;
const WATCHED = 90_000, BEAT = 2000, LIST_PAUSE = 12_000, MAX_LIVE = 12;
const id = v => typeof v === 'string' && ID.test(v);
const cols = is.int(20, 500), rows = is.int(5, 200), none = v => v === null;
const oneLine = max => v => typeof v === 'string' && v.length <= max && !/[\u0000-\u001f]/.test(v);
const text = max => v => typeof v === 'string' && v.length <= max && !v.includes('\0');
const fail = code => { throw new ConnectorError(code); };
const folderOf = cwd => {                                            // "…\<project>\.claude\worktrees\<name>" is that project's worktree
  const p = String(cwd || '').split(/[\\/]/).filter(Boolean), i = p.lastIndexOf('worktrees');
  return i > 1 && p[i - 1] === '.claude' && p[i + 1] ? { folder: p[i - 2], worktree: p[i + 1] } : { folder: p.at(-1) || '', worktree: '' };
};
// a helper process of our own code, in this program's own Node
const helper = (env, file, args = []) => {
  const c = spawn(process.execPath, [path.join(HERE, file), ...args], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true, env: childEnv(env, true) });
  c.stdin.on('error', () => {});
  return c;
};

export function createClaudeCode({ env = process.env, now = Date.now, listPause = LIST_PAUSE, linkPause } = {}) {
  let host = null, store = null, scan = null, links = null, beat = 0, busy = null, watchedAt = 0, stopped = true;
  let poll = null, list = { at: 0, by: new Map(), error: '' };
  let term = null, no = 0;                                          // the terminals' process
  const live = new Map(), waiting = new Map(), sent = new Map();    // live: id → { prompt }; waiting: replies; sent: id → JSON of the last view
  let shown = [];

  // ---- the terminals
  function terminals() {
    if (term) return term;
    const c = term = helper(env, 'host.mjs');
    readline.createInterface({ input: c.stdout }).on('line', l => { let m; try { m = JSON.parse(l); } catch { return; } if (term === c) hear(m); });
    const gone = () => {
      if (term !== c) return;
      term = null;
      for (const w of waiting.values()) w(null);
      waiting.clear();
      for (const k of [...live.keys()]) ended(k, true);
    };
    c.on('error', gone).on('exit', gone);
    return c;
  }
  const tell = m => { terminals().stdin.write(JSON.stringify(m) + '\n'); };
  const ask = (key, m) => new Promise(done => {
    const t = setTimeout(() => { waiting.delete(key); done(null); }, 20_000);
    waiting.set(key, v => { clearTimeout(t); waiting.delete(key); done(v); });
    tell(m);
  });
  const reply = (key, v) => { const w = waiting.get(key); if (w) w(v); };
  function ended(k, cut) { if (!live.delete(k)) return; try { store.end(k, cut); } catch { /* the disk; the next start marks it */ } host.emit({ kind: 'exit', id: k }); push(); }
  function hear(m) {
    if (m.ev === 'reply') reply(m.no, m.value);
    else if (m.ev === 'opened') reply('open:' + m.id, true);
    else if (m.ev === 'failed') reply('open:' + m.id, false);
    else if (m.ev === 'exit') ended(m.id, false);
    else if (m.ev === 'prompt') { const o = live.get(m.id); if (o) { o.prompt = m.prompt; o.promptAt = now(); push(); } }
    else if (m.ev === 'data') host.emit({ kind: 'data', id: m.id, seq: m.seq, data: m.data });
    else if (m.ev === 'size') host.emit({ kind: 'size', id: m.id, cols: m.cols, rows: m.rows });
  }
  async function run(s, args, size) {
    const exe = findClaude(env);
    if (!exe) fail('no-claude');
    if (live.size >= MAX_LIVE) fail('too-many');
    let dir = false;
    try { dir = path.isAbsolute(s.cwd) && fs.statSync(s.cwd).isDirectory(); } catch { /* no such folder */ }
    if (!dir) fail('no-folder');
    const before = store.get(s.id), c = commandOf(exe, args, env);
    live.set(s.id, { prompt: null, promptAt: 0 });
    try {
      store.put(s);                                                 // written first: a session is never started without a note of it
      if (!await ask('open:' + s.id, { op: 'open', id: s.id, exe: c.exe, args: c.args, cwd: s.cwd, env: childEnv(env, c.node), ...size })) fail('not-started');
    } catch (e) {
      live.delete(s.id);
      if (before) store.put(before); else store.drop(s.id);
      throw e;
    }
    watch(); push();
    return { id: s.id };
  }

  // ---- the list
  function viewOf(k, rec) {
    const f = rec ? rec.facts : null, s = store.get(k), o = live.get(k), agent = list.by.get(k) || null;
    const own = s ? { alive: !!o, prompt: o ? o.prompt : null, cut: s.cut } : null;
    const st = stateOf({ f, own, agent, listAt: list.at, helperAt: rec ? rec.helperAt : 0, now: now() });
    const cwd = (f && f.cwd) || (s && s.cwd) || (agent && agent.cwd) || '', p = f ? f.pending.at(-1) : null, waits = st.state === 'waiting';
    const title = f && f.named ? f.title : (s && s.name) || (agent && agent.name) || (f && f.title) || '';
    return {
      id: k, title, cwd, ...folderOf(cwd), branch: f ? f.branch : '', model: (f && f.model) || (s && s.model) || '', mode: (f && f.mode) || (s && s.mode) || '',
      ...st, place: placeOf({ f, own, agent }), job: agent && agent.kind === 'background' && typeof agent.id === 'string' ? agent.id : '',
      own: !!s, live: !!o, canResume: !!s && !o && !agent && st.state === 'ended',
      startedAt: (f && f.startedAt) || (s && s.startedAt) || 0, lastAt: Math.max(f ? f.lastAt : 0, s && !f ? s.startedAt : 0), doneAt: f ? f.doneAt : 0,
      askedAt: st.why === 'prompt' ? o.promptAt : waits && p ? p.at : 0,
      heat: f ? f.heat : [],                                        // its last 8 minutes (features/sessions/heat.mjs)
      last: f && f.last ? f.last : null, prompt: o ? o.prompt : null,
      asks: waits && st.why === 'question' && f && f.ask ? f.ask.questions : [],
      call: p && (waits || st.state === 'running') ? { tool: p.tool, what: p.what, at: p.at } : null,
      parent: links.parentOf(k),                                    // the session that started it, or ''
    };
  }
  function views() {
    const by = new Map(shown.map(r => [r.id, r]));
    for (const s of store.list().slice(0, 40)) if (!by.has(s.id) && (live.has(s.id) || now() - s.startedAt < 7 * 86_400_000)) by.set(s.id, null);
    for (const k of live.keys()) if (!by.has(k)) by.set(k, null);
    for (const k of list.by.keys()) if (!by.has(k)) by.set(k, null);
    return [...by].map(([k, r]) => viewOf(k, r));
  }
  const status = () => ({ records: scan ? scan.state : 'new', older: scan ? scan.older : 0, list: list.error || (list.at ? 'ok' : 'new'), sources: links ? links.list() : [] });
  function push() {                                    // only what changed goes out
    if (stopped) return;
    const v = views(), here = new Set(v.map(x => x.id)), changed = [];
    for (const x of v) { const j = JSON.stringify(x); if (sent.get(x.id) !== j) { sent.set(x.id, j); changed.push(x); } }
    const gone = [...sent.keys()].filter(k => !here.has(k));
    for (const k of gone) sent.delete(k);
    if (changed.length || gone.length) host.emit({ kind: 'sessions', changed, gone, status: status() });
  }
  function refresh() {
    if (!busy) busy = (async () => { shown = await scan.refresh(store.list().map(s => s.id), [...live.keys()]); await links.refresh(shown.map(r => r.id)); push(); })().catch(() => {}).finally(() => { busy = null; });
    return busy;
  }

  // ---- reading goes on only while somebody is looking
  function watch() {
    watchedAt = now();
    if (stopped) return;
    if (!beat) beat = setInterval(() => { if (now() - watchedAt > WATCHED) rest(); else refresh(); }, BEAT);
    if (poll) return;
    const exe = findClaude(env);
    if (!exe) { list = { ...list, error: 'no-claude' }; return; }
    const c = commandOf(exe, ['agents', '--json'], env), p = poll = helper(env, 'poll.mjs', [String(listPause), c.exe, ...c.args]);
    readline.createInterface({ input: p.stdout }).on('line', l => {
      let a; try { a = JSON.parse(l); } catch { return; }
      if (poll !== p) return;
      if (a.list) list = { at: a.at, error: '', by: new Map(a.list.filter(x => x && id(x.sessionId)).map(x => [x.sessionId, x])) }; else list = { ...list, error: 'failed' };
      push();
    });
    p.on('error', () => { if (poll === p) poll = null; }).on('exit', () => { if (poll === p) poll = null; });
  }
  function rest() { clearInterval(beat); beat = 0; if (poll) { const p = poll; poll = null; p.stdin.end(); } }

  const mine = k => { if (!live.has(k)) fail('not-here'); };
  const actions = {
    // the whole list; asking for it again within 90 seconds keeps the reading (and the news) going
    list: { check: none, async run() { watch(); await refresh(); return { sessions: views(), status: status(), claude: !!findClaude(env) }; } },
    detail: {
      check: is.shape({ id, since: is.int(0, 1e14) }),
      async run(a) { const r = shown.find(x => x.id === a.id); return r ? sinceThen(r.facts, a.since) : null; },
    },
    // switches one source of "who started whom" on or off; → all of them, as in status.sources
    'link-source': {
      check: is.shape({ id: is.id, on: is.bool }),
      async run(a) {
        if (!links.canTurn(a.id)) fail('bad-request');
        links.turn(a.id, a.on);
        await links.refresh(shown.map(r => r.id), true); push();
        return links.list();
      },
    },
    'pick-folder': { check: none, run: async () => (host.pickFolder ? host.pickFolder() : null) },
    start: {
      check: is.shape({ cwd: oneLine(1000), prompt: text(8000), name: oneLine(120), model: is.oneOf(...MODELS), mode: is.oneOf(...MODES), cols, rows, parent: v => v === '' || id(v) }, ['parent']),
      run(a) {
        const s = { id: randomUUID(), name: a.name.trim(), cwd: a.cwd.trim(), model: a.model, mode: a.mode, startedAt: now(), endedAt: 0, cut: false, parent: a.parent || '' };
        return run(s, startArgs({ ...s, prompt: a.prompt.trim() }), { cols: a.cols, rows: a.rows });
      },
    },
    // only a session HEX itself started and whose program is gone: two programs must not write one record
    resume: {
      check: is.shape({ id, cols, rows }),
      async run(a) {
        const s = store.get(a.id), v = s && viewOf(a.id, shown.find(x => x.id === a.id));
        if (!v || !v.canResume) fail('not-resumable');
        const mode = MODES.includes(s.mode) ? s.mode : 'manual';
        return run({ ...s, mode, endedAt: 0, cut: false }, resumeArgs({ id: s.id, model: s.model, mode }), { cols: a.cols, rows: a.rows });
      },
    },
    attach: { check: is.shape({ id }), async run(a) { mine(a.id); return await ask(++no, { op: 'attach', id: a.id, no }) || fail('not-here'); } },
    input: { check: is.shape({ id, data: text(200_000) }), async run(a) { mine(a.id); tell({ op: 'write', id: a.id, data: a.data }); } },
    resize: { check: is.shape({ id, cols, rows }), async run(a) { mine(a.id); tell({ op: 'resize', ...a }); } },
    answer: {
      check: is.shape({ id, mark: is.text(40), key: v => typeof v === 'string' && /^([1-9]|esc)$/.test(v) }),
      async run(a) { mine(a.id); const r = await ask(++no, { op: 'answer', id: a.id, no, mark: a.mark, key: a.key }); if (!r || !r.ok) fail('stale'); },
    },
    stop: { check: is.shape({ id }), async run(a) { mine(a.id); tell({ op: 'kill', id: a.id }); } },
  };

  return {
    id: 'claude-code', name: T.connector.name, about: T.connector.about, actions,
    start(h) {
      host = h; stopped = false; shown = []; sent.clear(); list = { at: 0, by: new Map(), error: '' };
      store = createStore(h.home, now); scan = createScan({ dir: configDir(env), now });
      links = createLinks({ home: h.home, folder: h.links ? path.join(h.links, 'sessions') : '', store, now, pause: linkPause });
    },
    async stop() {
      stopped = true; rest();
      const c = term; term = null;
      for (const k of [...live.keys()]) { live.delete(k); try { store.end(k, true); } catch { /* marked at the next start */ } }
      if (c) { c.stdin.end(); await Promise.race([new Promise(r => c.once('exit', r)), new Promise(r => setTimeout(r, 4000).unref())]); }
    },
    holds() {
      const names = [...live.keys()].map(k => { const v = viewOf(k, shown.find(x => x.id === k)); return clip(v.title || v.folder, 40); });
      return names.length ? T.connector.holds(names) : '';
    },
  };
}
