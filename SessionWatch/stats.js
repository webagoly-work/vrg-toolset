// stats.js — Munkamenet-figyelő core (no I/O): one Claude Code transcript → the facts a session card shows.
//   const t = createTracker();  t.feed(text)            text = whole lines of <session>.jsonl (feed the appended part again and again)
//   t.snapshot(prices, { effort?, account? })           → { model, models, version, entrypoint, cwd, branch, permissionMode, effort,
//        turns, tokens:{ input, output, cacheWrite, cacheRead, total }, context:{ used, window, pct }, composition:[{ id, hu, tokens }],
//        cost:{ usd, huf, perMTokHuf, rate }, last:[text…], pending:{ tool, what } | null, started, updated, title }
// Usage is counted once per API message: Claude Code writes one line per content block and repeats the message's usage on each.
// The context fill is the last main-thread message's input + cache read + cache write (what the model saw on that call).
// The composition is an estimate: characters / 4 per kind since the last compaction, the rest of the fill is "rendszer + eszközök".
// The cost is an estimate at API list prices (prices.json); a subscription is not billed per token.
'use strict';

const LAST_TEXTS = 3, LAST_CHARS = 400, SEEN_MAX = 4000;
const KINDS = [['system', 'Rendszer + eszközök'], ['user', 'Kéréseid'], ['assistant', 'Válaszok'], ['toolUse', 'Eszközhívások'],
  ['toolResult', 'Eszközeredmények'], ['attachment', 'Csatolmányok, emlékeztetők']];

const textOf = c => (typeof c === 'string' ? c : Array.isArray(c) ? c.map(b => (b && typeof b.text === 'string' ? b.text : b && typeof b.content === 'string' ? b.content : '')).join('\n') : '');
const lenOf = v => { try { return typeof v === 'string' ? v.length : JSON.stringify(v || '').length; } catch (e) { return 0; } };
const oneLine = s => Array.from(String(s || '').replace(/\s+/g, ' ').trim()).slice(0, LAST_CHARS).join('');
const shortModel = m => String(m || '').replace(/^claude-/, '').replace(/-\d{8}$/, '');

// a tool call → a few words for the "waiting for" line (never a whole command or file)
function toolWhat(name, input) {
  const i = input && typeof input === 'object' ? input : {};
  const v = i.command || i.file_path || i.path || i.pattern || i.url || i.description || i.prompt || '';
  return oneLine(String(v)).slice(0, 120);
}

// the price row of a model id (prices.json `match` is a | list, first match wins; the fallback id otherwise)
function priceOf(prices, model) {
  const rows = (prices && Array.isArray(prices.models)) ? prices.models : [];
  const m = String(model || '').toLowerCase();
  const hit = rows.find(r => String(r.match || r.id).split('|').some(k => k && m.includes(k)));
  return hit || rows.find(r => r.id === (prices && prices.fallback)) || null;
}
function costOf(row, t) {
  if (!row) return 0;
  return (t.input * row.input + t.output * row.output + t.cacheWrite * row.cacheWrite + t.cacheRead * row.cacheRead) / 1e6;
}

function createTracker() {
  const s = {
    model: '', models: {}, version: '', entrypoint: '', cwd: '', branch: '', permissionMode: '', title: '',
    turns: 0, started: '', updated: '', last: [], pending: new Map(), seen: new Set(), lastUsage: null, lastModel: '',
    byModel: {}, comp: { user: 0, assistant: 0, toolUse: 0, toolResult: 0, attachment: 0 }, rest: '',
  };
  const zero = () => ({ input: 0, output: 0, cacheWrite: 0, cacheRead: 0 });

  function onEntry(e) {
    if (!e || typeof e !== 'object') return;
    if (typeof e.timestamp === 'string') { if (!s.started) s.started = e.timestamp; s.updated = e.timestamp; }
    if (typeof e.version === 'string') s.version = e.version;
    if (typeof e.entrypoint === 'string') s.entrypoint = e.entrypoint;
    if (typeof e.cwd === 'string') s.cwd = e.cwd;
    if (typeof e.gitBranch === 'string' && e.gitBranch && e.gitBranch !== 'HEAD') s.branch = e.gitBranch;
    if (typeof e.permissionMode === 'string') s.permissionMode = e.permissionMode;
    if (e.type === 'system' && e.subtype === 'compact_boundary') { for (const k in s.comp) s.comp[k] = 0; return; }
    if (e.type === 'summary' && typeof e.summary === 'string' && !s.title) s.title = oneLine(e.summary).slice(0, 90);
    if (e.type === 'attachment') { s.comp.attachment += lenOf(e.attachment); return; }
    const side = e.isSidechain === true;
    const msg = e.message;
    if (!msg || typeof msg !== 'object') return;
    if (e.type === 'assistant') {
      const id = msg.id || e.uuid;
      const model = typeof msg.model === 'string' && msg.model !== '<synthetic>' ? msg.model : '';
      if (msg.usage && id && !s.seen.has(id)) {
        s.seen.add(id); if (s.seen.size > SEEN_MAX) s.seen.delete(s.seen.values().next().value);
        const u = msg.usage, key = model || s.model || '?';
        const t = s.byModel[key] || (s.byModel[key] = zero());
        t.input += u.input_tokens || 0; t.output += u.output_tokens || 0;
        t.cacheWrite += u.cache_creation_input_tokens || 0; t.cacheRead += u.cache_read_input_tokens || 0;
        if (!side) { s.lastUsage = u; s.lastModel = key; }
      }
      if (model && !side) { s.model = model; s.models[model] = (s.models[model] || 0) + 1; }
      if (side) return;
      for (const b of Array.isArray(msg.content) ? msg.content : []) {
        if (!b) continue;
        if (b.type === 'text' && b.text) { s.comp.assistant += b.text.length; const l = oneLine(b.text); if (l) { s.last.push(l); if (s.last.length > LAST_TEXTS) s.last.shift(); } }
        else if (b.type === 'tool_use') { s.comp.toolUse += lenOf(b.input); if (b.id) s.pending.set(b.id, { tool: String(b.name || '?').slice(0, 60), what: toolWhat(b.name, b.input) }); }
        else if (b.type === 'thinking') s.comp.assistant += (b.thinking || '').length;
      }
    } else if (e.type === 'user') {
      if (side) return;
      const c = msg.content;
      if (Array.isArray(c)) {
        for (const b of c) {
          if (b && b.type === 'tool_result') { s.comp.toolResult += lenOf(b.content); if (b.tool_use_id) s.pending.delete(b.tool_use_id); }
          else if (b && b.type === 'text') s.comp.user += (b.text || '').length;
          else if (b && b.type === 'image') s.comp.attachment += 6000;      // ~1.5K tokens a picture
        }
      } else if (typeof c === 'string') s.comp.user += c.length;
      const t = textOf(c).replace(/<([a-z][a-z0-9_-]*)[^>]*>[\s\S]*?<\/\1>/gi, '').trim();   // harness blocks (<system-reminder>…) are not the prompt
      const isResult = Array.isArray(c) && c.some(b => b && b.type === 'tool_result');
      if (!e.isMeta && !isResult && t && !/^\s*</.test(t)) {            // a prompt the user typed (not a tool result, a reminder or a <command>)
        s.turns++;
        if (!s.title) s.title = oneLine(t).slice(0, 90);
        s.pending.clear();                                           // a new prompt: whatever was open was interrupted
      }
    }
    if (s.pending.size > 50) s.pending.delete(s.pending.keys().next().value);
  }

  function feed(text) {
    const all = s.rest + String(text || '');
    const lines = all.split('\n');
    s.rest = lines.pop();                                            // a half-written last line waits for the next feed
    if (s.rest.length > 4e6) s.rest = '';
    for (const line of lines) {
      if (!line.trim()) continue;
      let e; try { e = JSON.parse(line); } catch (x) { continue; }
      onEntry(e);
    }
  }

  function snapshot(prices, o = {}) {
    const tokens = zero();
    let usd = 0;
    for (const [m, t] of Object.entries(s.byModel)) {
      for (const k in tokens) tokens[k] += t[k];
      usd += costOf(priceOf(prices, m === '?' ? s.model : m), t);
    }
    tokens.total = tokens.input + tokens.output + tokens.cacheWrite + tokens.cacheRead;
    const u = s.lastUsage;
    const used = u ? (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.output_tokens || 0) : 0;
    const row = priceOf(prices, s.lastModel || s.model);
    const window = /\[1m\]/i.test(s.model) ? 1000000 : (row && row.window) || 200000;
    // composition: chars / 4 per kind, scaled to fit the real fill; what is left is the system prompt + tool definitions
    const est = {}; let sum = 0;
    for (const k in s.comp) { est[k] = Math.round(s.comp[k] / 4); sum += est[k]; }
    const scale = used && sum > used ? used / sum : 1;
    const composition = KINDS.map(([id, hu]) => ({ id, hu, tokens: id === 'system' ? Math.max(0, used - Math.round(sum * scale)) : Math.round((est[id] || 0) * scale) }))
      .filter(c => used ? true : c.id !== 'system');
    const rate = Number(prices && prices.usdHuf) || 0;
    const perMTok = row ? { input: row.input * rate, output: row.output * rate, cacheRead: row.cacheRead * rate, cacheWrite: row.cacheWrite * rate } : null;
    const pend = [...s.pending.values()].slice(-1)[0] || null;
    return {
      model: shortModel(s.model), models: Object.keys(s.models).map(shortModel), version: s.version, entrypoint: s.entrypoint,
      cwd: s.cwd, branch: s.branch, permissionMode: s.permissionMode, effort: o.effort || '', title: s.title,
      turns: s.turns, tokens, context: { used, window, pct: window ? Math.round((used / window) * 1000) / 10 : 0 }, composition,
      cost: { usd: Math.round(usd * 10000) / 10000, huf: Math.round(usd * rate), rate, perMTokHuf: perMTok },
      last: s.last.slice(), pending: pend, started: s.started, updated: s.updated,
    };
  }

  return { feed, snapshot };
}

module.exports = { createTracker, priceOf, costOf, toolWhat, shortModel, KINDS };
