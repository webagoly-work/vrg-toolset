// live.js — the running Claude Code sessions as the Facility's people (reads transcripts, never writes them).
//   const L = createLive({ roots: [{ account, dir }], devNight?, activeMs?, now?, max? });
//   L.poll() → { format:'vrg-facility-live', version:1, at, sessions:[…], feed:[…] }
// A session: { id, name, tags, place, model, state, station, label, since, ctx, orchestrator, agents:[{ id, name, state, station, label }] }.
// state: work (a tool runs) · think · ask (waits for the user) · done (its turn is over) · rest (done a while ago) · unknown (the
// transcript does not tell). A turn goes on only while a tool runs or a request to the model is out, so with neither it is over, even if its last
// line does not say so. stalled: a request is out and not one line has come for 12 minutes. A tool may run for hours: that is work.
// station: where its figure stands: read · desk · run · comm. A label is a few words: a file's name, a call's own description,
// the start of what it said. Never a command, a prompt, a tool's result or an absolute path.
// For the side view (all optional, additive): div, unit = the division its files belong to (divisions.js); sig = what its last 40 calls were;
// flow = tokens a minute over the last two minutes by kind, running processes, web calls, tokens dropped by compaction; headless, worktree,
// failed, stalled. nameBy = where the name comes from: code (a Dev Night codename), title, auto (written by the model), place. Feed kinds test { ok }, commit, publish, msg { from } and compact say what happened, never with what words.
// The transcript is Claude Code's internal format: a line it does not know is skipped.
'use strict';
const fs = require('fs'), path = require('path');
const { place, SESSION_RE } = require('../SessionWatch/watch.js');
const { TEST_RE } = require('../Dashboard/shell/lib/feeds/activity.js');
const { createDivisions } = require('./divisions.js');

// one line can be over a megabyte (a picture read by the session), so the end of a big file is read back further until enough lines are in it
const HEAD = 256 * 1024, TAIL = 1024 * 1024, TAIL_MAX = 64 * 1024 * 1024, TAIL_LINES = 30, SCAN_MS = 5000, REST_MS = 10 * 60 * 1000, AGENT_KEEP_MS = 20 * 1000, FEED = 80;
const STATION = { Read: 'read', Grep: 'read', Glob: 'read', ToolSearch: 'read', Skill: 'read', Edit: 'desk', Write: 'desk', NotebookEdit: 'desk',
  TaskCreate: 'desk', TaskUpdate: 'desk', Bash: 'run', PowerShell: 'run', Monitor: 'run', TaskStop: 'run', Yield: 'run',
  WebSearch: 'comm', WebFetch: 'comm', SendMessage: 'comm', ListAgents: 'comm', Agent: 'comm', Task: 'comm', Workflow: 'comm' };
const ASKS = new Set(['AskUserQuestion', 'ExitPlanMode']);
const RECENT = 40, WINDOW_MS = 120 * 1000, IDLE_MS = 60 * 1000, STALL_MS = 12 * 60 * 1000;   // a long answer is written for up to ten minutes before its line appears
const WEB = /^(WebSearch|WebFetch)$|^mcp__.*(search|fetch|browser|chrome)/i, ART = /^Artifact$|artifacts?__(publish|edit_version|create)/i, COMMIT = /(^|[\s;&|(])git\s(?:[^;&|]*\s)?commit\b/;
// a test run's own summary: node --test, jest, pytest. Read, never passed on.
const failedTests = text => { const m = /(?:^|\n)\s*(?:#|ℹ)\s*fail\s+(\d+)|(?:^|\s)(\d+)\s+failed\b/.exec(text); return m ? Number(m[1] || m[2]) > 0 : false; };
const textOf = c => (typeof c === 'string' ? c : Array.isArray(c) ? c.map(b => (b && typeof b.text === 'string' ? b.text : '')).join('\n') : '').slice(-20000);
const round2 = n => { if (n < 100) return Math.round(n); const k = Math.pow(10, Math.floor(Math.log10(n)) - 1); return Math.round(n / k) * k; };
const stationOf = tool => STATION[tool] || (/^mcp__/.test(tool) ? 'comm' : 'desk');

const cut = (s, n) => { const a = Array.from(String(s || '').replace(/\s+/g, ' ').trim()); return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); };
const hidePaths = s => String(s || '').replace(/(?:[A-Za-z]:|~|\/[a-z])?(?:[\\/][^\s\\/"'`)]+){2,}[\\/]?/g, m => '…/' + m.split(/[\\/]/).filter(Boolean).pop());
function labelOf(tool, input) {
  const i = input && typeof input === 'object' ? input : {};
  const file = i.file_path || i.notebook_path;
  if (typeof file === 'string') return cut(file.split(/[\\/]/).pop(), 60);
  if (typeof i.description === 'string') return cut(hidePaths(i.description), 80);
  if (/^mcp__/.test(tool)) return cut(tool.split('__').slice(1).join(' · '), 60);
  return '';
}

function createTracker(divs) {
  const s = { entry: '', name: '', auto: '', cwd: '', model: '', at: 0, since: 0, ctx: 0, phase: 'done', said: '', pending: new Map(), events: [], rest: '', calls: [], touched: [], tokens: new Map(), dropped: [], failed: false, seen: 0, lines: 0, asked: 0, heard: 0 };
  const go = (phase, t) => { if (s.phase !== phase) { s.phase = phase; s.since = t; } };
  function entry(e, side) {
    if (!e || typeof e !== 'object') return;
    if (e.type === 'custom-title' && typeof e.customTitle === 'string') s.name = cut(e.customTitle, 200);
    if (e.type === 'agent-name' && typeof e.agentName === 'string') s.name = cut(e.agentName, 200);
    if (e.type === 'ai-title' && typeof e.aiTitle === 'string') s.auto = cut(e.aiTitle, 60);
    if (!side && e.isSidechain === true) return;
    const t = Date.parse(e.timestamp) || 0, m = e.message;
    if (e.type === 'system' && e.subtype === 'compact_boundary' && t) { const c = e.compactMetadata || {}, n = Math.max(0, (c.preTokens || 0) - (c.postTokens || 0)); s.dropped.push({ t, n }); s.events.push({ t, kind: 'compact', text: '', n }); }
    if (e.type === 'system' && (e.subtype === 'turn_duration' || e.subtype === 'stop_hook_summary') && t && !side) { s.pending.clear(); go('done', t); }   // written when a turn is over
    const from = (e.attachment && e.attachment.type === 'queued_command' && e.attachment.origin) || (e.type === 'user' && e.origin);
    if (from && typeof from.name === 'string' && t) s.events.push({ t, kind: 'msg', text: '', peer: from.name });       // a message from another session, as it arrived
    if (typeof e.cwd === 'string') s.cwd = e.cwd;
    if (t > s.seen) s.seen = t;
    if (e.type === 'api-request' && (side || !e.querySource || /main_thread|sdk/.test(e.querySource))) s.asked = t;            // written when the request is sent
    if (typeof e.entrypoint === 'string') s.entry = e.entrypoint;
    if (!m || !t || e.isMeta) return;
    if (e.type === 'assistant') {
      s.at = t; s.heard = t; s.lines++;
      if (typeof m.model === 'string' && m.model[0] !== '<') s.model = m.model.replace(/^claude-/, '').replace(/-\d{8}$/, '');
      const u = m.usage;
      if (u) s.ctx = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
      // one answer is written as several lines with the same id and the same usage: counted once
      if (u && m.id) { s.tokens.set(m.id, { t, input: u.input_tokens || 0, cacheWrite: u.cache_creation_input_tokens || 0, cacheRead: u.cache_read_input_tokens || 0, output: Math.max(u.output_tokens || 0, (s.tokens.get(m.id) || {}).output || 0) }); if (s.tokens.size > 400) s.tokens.delete(s.tokens.keys().next().value); }
      s.failed = e.isApiErrorMessage === true;
      for (const b of Array.isArray(m.content) ? m.content : []) {
        if (!b) continue;
        if (b.type === 'text' && b.text) { s.said = cut(hidePaths(b.text), 110); s.events.push({ t, kind: 'say', text: s.said }); go(m.stop_reason === 'end_turn' ? 'done' : 'think', t); }
        else if (b.type === 'tool_use' && b.id) {
          const tool = String(b.name || '?'), label = labelOf(tool, b.input);
          const i = b.input && typeof b.input === 'object' ? b.input : {}, cmd = typeof i.command === 'string' ? i.command : '';
          s.pending.set(b.id, { tool, label, t, test: !!cmd && !i.run_in_background && TEST_RE.test(cmd), commit: !!cmd && COMMIT.test(cmd), art: ART.test(tool) });
          s.calls.push({ t, st: stationOf(tool), web: WEB.test(tool), art: ART.test(tool), msg: tool === 'SendMessage', flow: tool === 'Workflow' }); if (s.calls.length > RECENT) s.calls.shift();
          const at = divs && (divs.ofPath(i.file_path || i.notebook_path || i.path) || (cmd && divs.inText(cmd)));
          if (at) { s.touched.push({ ...at, w: stationOf(tool) === 'desk' ? 3 : 1 }); if (s.touched.length > RECENT) s.touched.shift(); }
          s.events.push({ t, kind: ASKS.has(tool) ? 'ask' : stationOf(tool), tool: cut(tool.replace(/^mcp__/, ''), 40), text: label });
          go('work', t);
          if (tool === 'SubagentHandback') { s.over = true; }     // a helper's last call: its report is handed over
        } else if (b.type === 'thinking' && !s.pending.size) go('think', t);
      }
      if (m.stop_reason === 'end_turn' || s.failed) { s.pending.clear(); go('done', t); }                           // an API error ends the turn too
    } else if (e.type === 'user') {
      s.at = t; s.lines++;
      const c = m.content, results = Array.isArray(c) ? c.filter(b => b && b.type === 'tool_result') : [];
      for (const r of results) {
        const p = s.pending.get(r.tool_use_id);
        if (p && p.test) { const bad = r.is_error || failedTests(textOf(r.content)); s.events.push({ t, kind: 'test', ok: !bad, text: p.label }); }
        if (p && !r.is_error && p.commit) s.events.push({ t, kind: 'commit', text: '' });
        if (p && !r.is_error && p.art) s.events.push({ t, kind: 'publish', text: '' });
        if (r.is_error) s.events.push({ t, kind: 'error', tool: p ? p.tool : '', text: p ? p.label : '' });
        s.pending.delete(r.tool_use_id);
      }
      if (!results.length) { s.pending.clear(); s.events.push({ t, kind: 'prompt', text: '' }); }
      go(s.pending.size ? 'work' : 'think', t);
      if (/^\[Request interrupted by user/.test(textOf(c).trimStart())) { s.pending.clear(); go('done', t); }     // stopped by hand: it waits for the next request
    }
    if (s.events.length > FEED) s.events.splice(0, s.events.length - FEED);
  }
  function feed(text, side) {
    const lines = (s.rest + text).split('\n'); s.rest = lines.pop();
    for (const l of lines) { if (!l.trim()) continue; let e; try { e = JSON.parse(l); } catch (x) { continue; } entry(e, side); }
  }
  function view(now) {
    const p = [...s.pending.values()].pop();
    let state = s.phase, station = 'desk', label = s.phase === 'think' ? 'gondolkodik' : s.phase === 'unknown' ? '' : s.said, tool = '';
    if (s.phase === 'work' && p) { state = ASKS.has(p.tool) ? 'ask' : 'work'; station = stationOf(p.tool); label = p.label; tool = cut(p.tool.replace(/^mcp__/, ''), 40); }
    if (state === 'think' && s.asked <= s.heard && now - s.seen > (s.asked ? IDLE_MS : STALL_MS)) { state = s.asked ? 'done' : 'unknown'; label = s.asked ? s.said : ''; }
    if (s.over) { state = 'done'; label = ''; tool = ''; station = 'desk'; }
    if (state === 'done' && now - s.at > REST_MS) state = 'rest';
    return { state, station, label, tool, since: s.since };
  }
  // the parts only the side view reads
  function more(now) {
    const c = s.calls, count = f => c.reduce((n, x) => n + (f(x) ? 1 : 0), 0), by = new Map(); for (const x of s.touched) { const k = by.get(x.div) || { w: 0, units: new Map() }; k.w += x.w; k.units.set(x.unit, (k.units.get(x.unit) || 0) + x.w); by.set(x.div, k); }
    const top = m => [...m].sort((a, b) => (b[1].w || b[1]) - (a[1].w || a[1]))[0], d = by.size ? top(by) : null, sum = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 }, since = now - WINDOW_MS;
    for (const [id, x] of s.tokens) { if (x.t < since) { s.tokens.delete(id); continue; } for (const k in sum) sum[k] += x[k]; }
    const flow = { compact: s.dropped.filter(x => x.t >= since).reduce((n, x) => n + x.n, 0), web: count(x => x.web && x.t >= since) * 60000 / WINDOW_MS, run: [...s.pending.values()].filter(p => stationOf(p.tool) === 'run').length }; for (const k in sum) flow[k] = round2(sum[k] * 60000 / WINDOW_MS);
    return { div: d ? d[0] : '', unit: d ? top(d[1].units)[0] : '', failed: s.failed, stalled: !s.over && s.phase === 'think' && s.asked > s.heard && now - s.seen > STALL_MS, flow,
      sig: { calls: c.length, read: count(x => x.st === 'read'), desk: count(x => x.st === 'desk'), run: count(x => x.st === 'run'), comm: count(x => x.st === 'comm'), web: count(x => x.web), art: count(x => x.art), msg: count(x => x.msg), flow: count(x => x.flow) } };
  }
  return { s, feed, view, more };
}

function createLive({ roots = [], devNight = '', activeMs = 45 * 60 * 1000, now = () => Date.now(), max = 20, repo = path.resolve(__dirname, '..'), divisions = createDivisions({ repo }) } = {}) {
  const tracked = new Map();        // file → { off, tr }
  let found = [], scanned = 0, registry = new Map();

  function read(file, size, side) {
    let t = tracked.get(file);
    if (!t || size < t.off) {
      t = { off: 0, tr: createTracker(divisions), sent: 0 }; tracked.set(file, t);
      if (size > HEAD + TAIL) {
        // the head gives the name and the folder only; what is going on comes from the end, or is unknown
        const head = createTracker(divisions); grab(file, 0, HEAD, x => head.feed(x.slice(0, x.lastIndexOf('\n') + 1), side));
        for (let n = TAIL; ; n *= 4) {
          const from = Math.max(0, size - n), tr = createTracker(divisions); Object.assign(tr.s, { entry: head.s.entry, name: head.s.name, auto: head.s.auto, cwd: head.s.cwd, model: head.s.model, phase: 'unknown', since: 0 });
          t = { off: from, tr, skip: from > 0 }; tracked.set(file, t); pull(file, size, side, t);
          if (tr.s.lines >= TAIL_LINES || !from || n >= TAIL_MAX) break;
        }
        return t.tr;
      }
    }
    pull(file, size, side, t); return t.tr;
  }
  function pull(file, size, side, t) {
    if (size > t.off) grab(file, t.off, size - t.off, (x, n) => { if (t.skip) { x = x.slice(x.indexOf('\n') + 1); t.skip = false; } t.off += n; t.tr.feed(x, side); }, t);
  }
  // bytes [from, from+len) as text; with `t` a character cut in half at the end waits for the next read
  function grab(file, from, len, use, t) {
    let fd; try { fd = fs.openSync(file, 'r'); } catch (e) { return; }
    try {
      const buf = Buffer.alloc(len); let n = fs.readSync(fd, buf, 0, len, from);
      if (t) { let k = n; while (k > 0 && n - k < 3 && (buf[k - 1] & 0xC0) === 0x80) k--; if (k > 0 && buf[k - 1] >= 0xC0) { const need = buf[k - 1] >= 0xF0 ? 4 : buf[k - 1] >= 0xE0 ? 3 : 2; if (n - k + 1 < need) n = k - 1; } }
      use(buf.toString('utf8', 0, n), n);
    } catch (e) { /* being written: next time */ } finally { fs.closeSync(fd); }
  }

  // the Dev Night registry (optional): session id → { code, tags }, and who has an unanswered permission request
  function readRegistry() {
    registry = new Map();
    if (!devNight) return;
    let nights = []; try { nights = fs.readdirSync(path.join(devNight, 'state')).filter(n => /^\d{4}-\d\d-\d\d$/.test(n)).sort().slice(-3); } catch (e) { return; }
    for (const n of nights) {
      let list; try { list = JSON.parse(fs.readFileSync(path.join(devNight, 'state', n, 'devlines.json'), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { continue; }
      for (const d of [].concat(list)) if (d && /^[A-Za-z]{1,30}$/.test(d.code || '') && SESSION_RE.test(d.session || '')) registry.set(d.session, { code: d.code, tags: cut(d.tags, 60) });
    }
  }
  function permWaits(code) {
    try { const dir = path.join(devNight, 'perm', code), f = fs.readdirSync(dir);
      return f.some(x => x.endsWith('.req.json') && !f.includes(x.replace('.req.', '.dec.')) && now() - fs.statSync(path.join(dir, x)).mtimeMs < 300000); } catch (e) { return false; }
  }

  function scan() {
    const out = [];
    for (const r of roots) {
      const proj = path.join(r.dir, 'projects');
      let dirs = []; try { dirs = fs.readdirSync(proj, { withFileTypes: true }).filter(d => d.isDirectory()); } catch (e) { continue; }
      for (const d of dirs) {
        let files = []; try { files = fs.readdirSync(path.join(proj, d.name)); } catch (e) { continue; }
        for (const f of files) {
          const id = f.slice(0, -6); if (!f.endsWith('.jsonl') || !SESSION_RE.test(id)) continue;
          const file = path.join(proj, d.name, f); let st; try { st = fs.statSync(file); } catch (e) { continue; }
          if (now() - st.mtimeMs <= activeMs && st.size) out.push({ id, file, mtime: st.mtimeMs });
        }
      }
    }
    found = out.sort((a, b) => b.mtime - a.mtime).slice(0, max);
    readRegistry(); scanned = now();
  }

  function agentsOf(file) {
    const dir = path.join(file.slice(0, -6), 'subagents'), out = [];
    let files = []; try { files = fs.readdirSync(dir).filter(f => f.endsWith('.jsonl')); } catch (e) { return out; }
    for (const f of files) {
      const full = path.join(dir, f); let st; try { st = fs.statSync(full); } catch (e) { continue; }
      if (now() - st.mtimeMs > 10 * 60 * 1000) continue;
      const tr = read(full, st.size, true), v = tr.view(now());
      if (v.state === 'done' && now() - tr.s.at > AGENT_KEEP_MS) continue;
      let meta = {}; try { meta = JSON.parse(fs.readFileSync(full.replace(/\.jsonl$/, '.meta.json'), 'utf8')); } catch (e) { /* older versions have none */ }
      out.push({ id: f.slice(0, -6), name: cut(meta.description || meta.agentType || 'ügynök', 40), ...v, flow: tr.more(now()).flow, tr });
    }
    return out;
  }

  function poll() {
    if (now() - scanned > SCAN_MS) scan();
    const feed = [], sessions = [], seen = new Set(), names = new Map();
    for (const f of found) {
      let st; try { st = fs.statSync(f.file); } catch (e) { continue; }
      seen.add(f.file);
      const tr = read(f.file, st.size, false), v = tr.view(now()), reg = registry.get(f.id), w = place(tr.s.cwd);
      const full = tr.s.name || tr.s.auto || w.worktree || w.project || f.id.slice(0, 8);
      const fork = full.indexOf(' ⑂ '), name = reg ? reg.code : cut(fork > 0 ? full.slice(fork + 1) : full, 70);   // a fork is named by what it was forked for
      if (tr.s.entry === 'sdk-cli' && (v.state === 'done' || v.state === 'rest')) continue;                        // a one-shot `claude -p` that has answered
      if (reg && v.state !== 'ask' && permWaits(reg.code)) { v.state = 'ask'; v.label = 'engedélyre vár'; }
      const agents = agentsOf(f.file).map(a => { seen.add(path.join(f.file.slice(0, -6), 'subagents', a.id + '.jsonl')); const { tr: at, ...rest } = a;
        for (const e of at.s.events.slice(-12)) feed.push({ ...e, sid: f.id, who: name + ' › ' + a.name }); return rest; });
      const x = tr.more(now()); names.set(full, f.id); if (reg) names.set(reg.code, f.id);
      for (const a of agents) for (const k in x.flow) if (k !== 'run') x.flow[k] += a.flow[k]; else x.flow.run += a.flow.run;     // a session's flow includes its helpers'
      for (const e of tr.s.events) feed.push({ ...e, sid: f.id, who: name });
      sessions.push({ id: f.id, name, nameBy: reg ? 'code' : tr.s.name ? 'title' : tr.s.auto ? 'auto' : 'place', tags: reg ? reg.tags : '', place: w.worktree || w.project, model: tr.s.model, ctx: tr.s.ctx,
        orchestrator: !reg && fork < 0 && /torony|tower|orchestrat/i.test(full), at: tr.s.at, ...v, ...x,
        headless: tr.s.entry === 'sdk-cli', worktree: !!w.worktree, agents });
    }
    for (const k of [...tracked.keys()]) if (!seen.has(k)) tracked.delete(k);
    sessions.sort((a, b) => (b.orchestrator - a.orchestrator) || a.name.localeCompare(b.name, 'hu') || (a.id < b.id ? -1 : 1));   // a room keeps its place
    for (const e of feed) if ('peer' in e) { const id = names.get(e.peer); if (id) e.from = id; delete e.peer; }               // who sent it: a session's id, or nobody we know
    feed.sort((a, b) => a.t - b.t);
    return { format: 'vrg-facility-live', version: 1, at: now(), sessions, feed: feed.slice(-FEED) };
  }
  return { poll };
}

module.exports = { createLive, createTracker, labelOf, stationOf, hidePaths };
