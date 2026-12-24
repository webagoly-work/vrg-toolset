// records.mjs: one Claude Code session record (JSON lines) → the facts the session view shows. Pure: text in, plain data out.
// The format is Claude Code's own and may change with any version (code.claude.com/docs/en/sessions.md), so an unknown line is skipped,
// and a missing fact stays empty instead of being made up.
// Origin: the turn and pending rules of Dashboard/shell/lib/feeds/transcript.js, the title rule of lib/sessions.js, rewritten for Hex.
import { add, kept } from '../../features/sessions/heat.mjs';

const EDIT = /^(Edit|Write|MultiEdit|NotebookEdit)$/;
const SHELL = /^(Bash|PowerShell)$/;
const INTERRUPTED = /^\[Request interrupted by user/;
const EVENTS = 400;

export const clip = (s, n) => { const a = Array.from(String(s ?? '')); return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); };
const line1 = (s, n) => clip(String(s ?? '').replace(/\s+/g, ' ').trim(), n);
const base = p => String(p || '').split(/[\\/]/).filter(Boolean).pop() || '';
// what the program adds around a prompt (<system-reminder>…) is not the person's text
const own = s => String(s).replace(/<([a-z][\w-]*)[^>]*>[\s\S]*?<\/\1>/gi, '').trim();

function what(tool, i) {
  if (SHELL.test(tool)) return clip(String(i.command ?? ''), 2000);
  return clip(String(i.file_path ?? i.notebook_path ?? i.url ?? i.query ?? i.pattern ?? i.description ?? ''), 400);
}
const questions = i => (Array.isArray(i.questions) ? i.questions : []).filter(q => q && typeof q.question === 'string').slice(0, 4)
  .map(q => ({ text: clip(q.question, 600), options: (Array.isArray(q.options) ? q.options : []).slice(0, 8).map(o => line1(o && o.label, 120)).filter(Boolean) }));

// head: the first part of the file. tail: its last part when the file is longer than head, else ''.
export function readRecord(head, tail = '') {
  const f = { title: '', cwd: '', branch: '', mode: '', model: '', entry: '', startedAt: 0, lastAt: 0,
    turn: null, doneAt: 0, pending: [], ask: null, last: null, events: [], from: 0, heat: [], heatFrom: 0 };
  let named = '', auto = '', prompt = '';
  const open = new Map(), heat = new Map();
  const event = (at, kind, w = '') => { f.events.push({ at, kind, what: w }); if (f.events.length > EVENTS) { f.events.shift(); f.from = f.events[0].at; } };
  const close = at => { f.turn = 'closed'; open.clear(); if (at) f.doneAt = at; };

  function entry(e) {
    if (typeof e.customTitle === 'string') named = e.customTitle;
    else if (typeof e.aiTitle === 'string') auto = e.aiTitle;
    else if (e.type === 'summary' && typeof e.summary === 'string') auto = e.summary;
    const at = Date.parse(e.timestamp) || 0;
    if (at && !f.heatFrom) f.heatFrom = at;
    if (at && Array.isArray(e.message?.content)) for (const b of e.message.content) if (b && typeof b === 'object') add(heat, at, b);   // a helper's work is work too
    if (e.isSidechain) return;
    if (at) { if (!f.startedAt) f.startedAt = at; f.lastAt = Math.max(f.lastAt, at); }
    if (typeof e.cwd === 'string') f.cwd = e.cwd;
    if (typeof e.gitBranch === 'string') f.branch = e.gitBranch === 'HEAD' ? '' : e.gitBranch;
    if (typeof e.permissionMode === 'string') f.mode = e.permissionMode;
    if (typeof e.entrypoint === 'string') f.entry = e.entrypoint;
    const m = e.message, parts = m && Array.isArray(m.content) ? m.content.filter(b => b && typeof b === 'object') : [];
    if (e.type === 'user' && m && !e.isMeta) {
      const results = parts.filter(b => b.type === 'tool_result');
      const text = typeof m.content === 'string' ? m.content : parts.filter(b => b.type === 'text').map(b => b.text || '').join('\n');
      if (INTERRUPTED.test(text.trim())) { close(at); event(at, 'cut'); return; }
      for (const r of results) {
        const p = open.get(r.tool_use_id);
        open.delete(r.tool_use_id);
        f.turn = 'open';
        if (!p) continue;
        if (r.is_error) event(at, 'error', p.tool);
        else if (EDIT.test(p.tool)) event(at, 'edit', base(p.what));
        else if (SHELL.test(p.tool) && /\bgit\b[^|;&\n]*\scommit\b/.test(p.what)) event(at, 'commit');
      }
      const typed = own(text);
      if (!results.length && typed) { open.clear(); f.turn = 'open'; if (!prompt) prompt = typed; event(at, 'prompt'); }
    } else if (e.type === 'assistant' && m) {
      if (typeof m.model === 'string' && m.model !== '<synthetic>') f.model = m.model;
      for (const b of parts) {
        if (b.type === 'text' && b.text && b.text.trim()) f.last = { text: clip(b.text.trim(), 3000), at };
        if (b.type !== 'tool_use' || !b.id) continue;
        const i = b.input && typeof b.input === 'object' ? b.input : {};
        open.set(b.id, { tool: line1(b.name, 80), at, what: what(b.name, i), limit: SHELL.test(b.name) && i.timeout > 0 ? Number(i.timeout) : 0,
          questions: b.name === 'AskUserQuestion' ? questions(i) : null });
        f.turn = 'open';
      }
      if (m.stop_reason === 'end_turn') { close(at); event(at, 'done'); }
      else if (parts.some(b => b.type === 'text' || b.type === 'thinking')) f.turn = 'open';
    } else if (e.type === 'system' && e.subtype === 'turn_duration') close(f.doneAt && f.turn === 'closed' ? 0 : at);
  }
  function feed(text) {
    for (const l of text.split('\n')) {
      if (!l.trim()) continue;
      let e; try { e = JSON.parse(l); } catch { continue; }          // cut in half, or still being written
      if (e && typeof e === 'object') entry(e);
    }
  }
  feed(head);
  if (tail) {                                                       // what lies between the two parts is unknown: only the end counts
    const { startedAt } = f, first = tail.indexOf('\n') + 1;
    Object.assign(f, { turn: null, doneAt: 0, last: null, events: [], heatFrom: 0 }); open.clear();
    feed(tail.slice(first));
    f.startedAt = startedAt || f.startedAt;
    f.from = Math.max(f.from, f.events.length ? f.events[0].at : f.lastAt);
  }
  f.title = line1(named || auto || prompt, 120);
  f.named = !!named;
  f.heat = kept(heat);
  f.pending = [...open.values()];
  const q = f.pending.find(p => p.questions);
  if (q) f.ask = { at: q.at, questions: q.questions };
  return f;
}

// what happened after `since` (the person's last look at this session)
export function sinceThen(f, since) {
  const e = f.events.filter(x => x.at > since), n = k => e.filter(x => x.kind === k).length, files = [...new Set(e.filter(x => x.kind === 'edit').map(x => x.what))];
  return { done: n('done'), commits: n('commit'), errors: n('error'), files: files.length, names: files.slice(-6), partial: f.from > since };
}
