// feeds/transcript.js — the session model (A2-4): a Claude Code transcript's lines → store facts. Pure (no I/O); the canvas feed hands it
// the lines the SessionCanvas streams (root transcript + subagents), a test hands it a fixture.
//   const r = createTranscriptReader()
//   r.batch(lines, agent = 'root') → facts       one merged facts object for the store (null when the lines said nothing)
//   r.line(text, agent = 'root')   → facts | null  one line
// What the transcript tells (checked on real transcripts, 2026-12-15):
//   - a turn opens with the person's prompt (a `user` line whose text is not a tool result, not meta, not a <command…> echo) and
//     stays open through tool results; it closes on an assistant line with stop_reason `end_turn`, a `system` `turn_duration` line,
//     or "[Request interrupted by user…]";
//   - every assistant content block is its own line with the message's stop_reason (`tool_use` | `end_turn`) and usage;
//   - a tool_use waits for its tool_result (same id): the pending calls; Agent / Task calls pending = helpers running;
//   - subagent lines (agent ≠ 'root') move the activity (the helper's step) but never the main turn.
'use strict';
const { activityOf } = require('./activity.js');

const INTERRUPT = /^\[Request interrupted by user/;
const short = (s, n) => Array.from(String(s || '').replace(/\s+/g, ' ').trim()).slice(0, n).join('');
const ASK = new Set(['AskUserQuestion', 'ExitPlanMode']);
const LONG = /^(Bash|PowerShell|Agent|Task|WebFetch|WebSearch|Monitor|Workflow|Skill|mcp__.*)$/;

function createTranscriptReader() {
  const pending = new Map();                                       // tool_use id → { tool, at }  (root only)
  const seenMsg = new Set();                                       // message ids whose usage is counted
  let tokIn = 0, tokOut = 0;

  // the pending call the state should look at: an ask first, then a quick tool (a permission ask?), then a long one; oldest first
  function pendingFact() {
    if (!pending.size) return null;
    const all = [...pending.entries()].map(([id, p]) => ({ id, tool: p.tool, at: p.at })).sort((a, b) => a.at - b.at);
    return all.find(p => ASK.has(p.tool)) || all.find(p => !LONG.test(p.tool)) || all[0];
  }
  const helpers = () => [...pending.values()].filter(p => /^(Agent|Task)$/.test(p.tool)).length;

  function line(text, agent = 'root') {
    if (typeof text !== 'string' || !text.trim() || text.length > 2000000) return null;
    let e; try { e = JSON.parse(text); } catch (x) { return null; }
    if (!e || typeof e !== 'object') return null;
    const t = Date.parse(e.timestamp || '') || 0;
    const root = agent === 'root' && !e.isSidechain;
    const f = {};
    if (root && typeof e.cwd === 'string') f.where = { cwd: e.cwd, branch: typeof e.gitBranch === 'string' ? e.gitBranch : '' };
    if (e.type === 'custom-title' && typeof e.customTitle === 'string') f.title = e.customTitle;
    else if (e.type === 'ai-title' && typeof e.aiTitle === 'string') f.aiTitle = e.aiTitle;
    else if (e.type === 'summary' && typeof e.summary === 'string') f.aiTitle = e.summary;
    if (!t) return Object.keys(f).length ? f : null;

    const msg = e.message || {};
    const content = Array.isArray(msg.content) ? msg.content : [];
    if (e.type === 'user' && !e.isMeta) {
      const str = typeof msg.content === 'string' ? msg.content : '';
      const texts = str ? [str] : content.filter(b => b && b.type === 'text').map(b => b.text || '');
      const results = content.filter(b => b && b.type === 'tool_result');
      if (root && texts.some(s => INTERRUPT.test(s))) { f.turn = { open: false, at: t }; pending.clear(); f.pending = null; f.helpers = 0; }
      else if (root && !results.length && texts.some(s => s.trim() && !/^\s*</.test(s))) {
        f.turn = { open: true, at: t }; pending.clear(); f.pending = null; f.helpers = 0;
        f.prompt = short(texts.find(s => s.trim() && !/^\s*</.test(s)), 90);
      }
      for (const r of results) {
        const p = root ? pending.get(r.tool_use_id) : null;
        if (root) { pending.delete(r.tool_use_id); f.turn = { open: true, at: t }; f.pending = pendingFact(); f.helpers = helpers(); }
        if (r.is_error) f.activity = { type: 'error', step: p ? p.tool : 'hiba', agent: root ? '' : agent, at: t };
      }
    } else if (e.type === 'assistant') {
      if (root && msg.model && !/^<synthetic>$/.test(msg.model)) f.who = { model: msg.model };
      const u = msg.usage;
      if (root && u && msg.id && !seenMsg.has(msg.id)) {
        seenMsg.add(msg.id); if (seenMsg.size > 5000) seenMsg.clear();
        tokIn += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0); tokOut += u.output_tokens || 0;
        f.usage = { context: { used: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0) },
          tokens: { input: tokIn, output: tokOut } };
      }
      for (const b of content) {
        if (!b || typeof b !== 'object') continue;
        if (b.type === 'thinking' || b.type === 'redacted_thinking') f.activity = { type: 'think', step: '', agent: root ? '' : agent, at: t };
        else if (b.type === 'text' && b.text && b.text.trim()) {
          f.activity = { type: 'text', step: '', agent: root ? '' : agent, at: t };
          if (root) f.line = { text: short(b.text, 240), at: t };
        } else if (b.type === 'tool_use') {
          const a = activityOf(b.name, b.input);
          f.activity = { type: a.type, step: a.step, agent: root ? '' : agent, at: t };
          const fp = b.input && (b.input.file_path || b.input.notebook_path);
          if (fp) (f.files = f.files || []).push({ path: fp, op: a.type === 'edit' ? 'edit' : 'read', at: t });
          if (root) { pending.set(b.id, { tool: String(b.name || ''), at: t }); f.turn = { open: true, at: t }; f.pending = pendingFact(); f.helpers = helpers(); }
        }
      }
      if (root && msg.stop_reason === 'end_turn') { f.turn = { open: false, at: t }; pending.clear(); f.pending = null; f.helpers = 0; }
    } else if (e.type === 'system' && root && e.subtype === 'turn_duration') {
      f.turn = { open: false, at: t }; pending.clear(); f.pending = null; f.helpers = 0;
    }
    return Object.keys(f).length ? f : null;
  }

  // many lines → one facts object: the newest turn / activity / pending win, files and lines add up
  function batch(lines, agent = 'root') {
    let out = null;
    for (const l of Array.isArray(lines) ? lines : []) {
      const f = line(l, agent);
      if (!f) continue;
      out = out || {};
      for (const k of Object.keys(f)) {
        if (k === 'files') out.files = (out.files || []).concat(f.files);
        else if (k === 'line') (out.lines = out.lines || []).push(f.line);
        else if (k === 'where') { out.where = out.where || {}; for (const w of ['cwd', 'branch']) if (f.where[w]) out.where[w] = f.where[w]; }
        else if (k === 'usage') out.usage = Object.assign({}, out.usage, f.usage, { context: Object.assign({}, out.usage && out.usage.context, f.usage.context) });
        else out[k] = f[k];
      }
    }
    if (out && out.files && out.files.length > 60) out.files = out.files.slice(-60);
    if (out && out.lines && out.lines.length > 3) out.lines = out.lines.slice(-3);
    return out;
  }

  return { line, batch, pendingCount: () => pending.size };
}

module.exports = { createTranscriptReader, INTERRUPT };
