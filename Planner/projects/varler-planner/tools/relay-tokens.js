// ==========================================================================
// relay-tokens.js — Tokenek (VRG Mobile, WP M76): Claude Code's token use on this PC, for the phone.
//
// What phone-relay-server.js needs to answer `tokens.list`. Two parts, both read-only on the transcripts
// (<config>/projects/<project>/<session>.jsonl of account A and B, the same roots as SessionWatch/serve.js):
//
//   * the running sessions: SessionWatch's own watcher (SessionWatch/watch.js), so the phone shows the same numbers as
//     the Munkamenet-figyelő and the VRG Asztal's Vezérlő;
//   * today: every API message written today (local time) in any transcript, subagent transcripts included
//     (<session>/subagents/*.jsonl), counted once by its message id, summed per model and priced by
//     SessionWatch/prices.json; plus 24 hourly buckets for the phone's bar strip.
//
//   tokens.list -> {type:'tokens', payload:{ok, on:true, at, day, rate,
//                    today:{tokens:{input,output,cacheWrite,cacheRead,total}, usd, huf, sessions, hours:[24]},
//                    sessions:[{id, account, model, project, worktree, branch, title, live, turns,
//                               tokens:{total,output}, cost:{usd,huf}, context:{used,window,pct}, pending, updated}]}}
//
// No absolute path, no prompt text and no tool input leaves the PC: a session is its account, the first 8 characters
// of its id, its folder's last name and its title (the first prompt line or the summary, at most 90 characters).
// The cost is an estimate at API list prices: a subscription is not billed per token (the phone says so).
// Trusted phones only, like every other relay question; off with --no-tokens (RELAY_TOKENS=0).
// ==========================================================================
'use strict';

const nodeFs = require('fs');
const os = require('os');
const path = require('path');

const REPO = path.resolve(__dirname, '..', '..', '..', '..');
const FULL = path.dirname(REPO);
const { createWatch, loadPrices, SESSION_RE } = require(path.join(REPO, 'SessionWatch', 'watch.js'));
const { priceOf, costOf, shortModel } = require(path.join(REPO, 'SessionWatch', 'stats.js'));

const PRICES = path.join(REPO, 'SessionWatch', 'prices.json');
const FIRST_READ = 64 * 1024 * 1024;     // a transcript bigger than this is read from its last 64 MB on the first ask
const SEEN_MAX = 200000;                 // message ids remembered per day (a long day is a few thousand)
const MAX_SESSIONS = 8;

/** The transcript roots, as SessionWatch/serve.js finds them. VRG_SESSIONS_ROOTS="A=<abs>;B=<abs>" replaces them (tests). */
function roots(env = process.env) {
  const v = env.VRG_SESSIONS_ROOTS;
  if (v) {
    const r = v.split(';').map(p => /^([AB])=(.+)$/.exec(p.trim())).filter(Boolean).map(m => ({ account: m[1], dir: m[2] }));
    if (r.length) return r;
  }
  return [{ account: 'A', dir: env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude') },
          { account: 'B', dir: path.join(FULL, 'home', 'claude-account-b') }];
}

/** "2026-12-09" in local time, and the local midnight that starts it. */
function dayOf(ms) {
  const d = new Date(ms);
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function dayStart(ms) { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); }

const zero = () => ({ input: 0, output: 0, cacheWrite: 0, cacheRead: 0 });
const sum = t => t.input + t.output + t.cacheWrite + t.cacheRead;

/**
 * Today's counter. feed(text, fileKey) takes appended transcript text; an assistant entry with usage, a message id
 * not seen today and a timestamp inside today counts. The day rolls over by itself at local midnight.
 */
function createDay({ now = () => Date.now() } = {}) {
  let day = '', start = 0, end = 0;
  let byModel = {}, hours = new Array(24).fill(0), seen = new Set(), sessions = new Set();

  function roll() {
    const t = now();
    const d = dayOf(t);
    if (d === day) return false;
    day = d; start = dayStart(t); end = start + 86400000 + 3600000;   // a DST day can be 25 hours long
    byModel = {}; hours = new Array(24).fill(0); seen = new Set(); sessions = new Set();
    return true;
  }

  function entry(e, sessionKey) {
    if (!e || e.type !== 'assistant' || !e.message || typeof e.message !== 'object') return;
    const u = e.message.usage;
    if (!u || typeof u !== 'object') return;
    const at = Date.parse(e.timestamp);
    if (!Number.isFinite(at) || at < start || at >= end) return;
    const id = e.message.id || e.uuid;
    if (!id || seen.has(id)) return;
    seen.add(id);
    if (seen.size > SEEN_MAX) seen.delete(seen.values().next().value);
    const model = typeof e.message.model === 'string' && e.message.model !== '<synthetic>' ? e.message.model : '?';
    const t = byModel[model] || (byModel[model] = zero());
    const add = { input: u.input_tokens || 0, output: u.output_tokens || 0,
      cacheWrite: u.cache_creation_input_tokens || 0, cacheRead: u.cache_read_input_tokens || 0 };
    for (const k in add) t[k] += add[k];
    const h = new Date(at).getHours();
    hours[h] += sum(add);
    if (sessionKey) sessions.add(sessionKey);
  }

  /** Whole lines of transcript text; the caller keeps the half-written last line. */
  function feedLines(lines, sessionKey) {
    roll();
    for (const line of lines) {
      if (!line || line.indexOf('"usage"') < 0) continue;        // cheap skip: only assistant messages carry usage
      let e; try { e = JSON.parse(line); } catch (x) { continue; }
      entry(e, sessionKey);
    }
  }

  function snapshot(prices) {
    roll();
    const tokens = zero();
    let usd = 0;
    for (const [m, t] of Object.entries(byModel)) {
      for (const k in tokens) tokens[k] += t[k];
      usd += costOf(priceOf(prices, m === '?' ? '' : m), t);
    }
    tokens.total = sum(tokens);
    const rate = Number(prices && prices.usdHuf) || 0;
    return { day, tokens, usd: Math.round(usd * 10000) / 10000, huf: Math.round(usd * rate), sessions: sessions.size,
      hours: hours.slice(), models: Object.keys(byModel).filter(m => m !== '?').map(shortModel) };
  }

  roll();
  return { feedLines, snapshot, roll, get day() { return day; }, get start() { return start; } };
}

/**
 * The tokens answer. createTokens({ roots?, fs?, now?, prices?, watch? }).list() → the payload above.
 * Every transcript changed today is followed by its byte offset, so a later ask reads only what was appended.
 */
function createTokens({ roots: rootsOpt = roots, fs = nodeFs, now = () => Date.now(), prices = null, watch = null } = {}) {
  const rootsNow = () => (typeof rootsOpt === 'function' ? rootsOpt() : rootsOpt)
    .filter(r => r && /^[AB]$/.test(r.account) && typeof r.dir === 'string' && path.isAbsolute(r.dir));
  const priceTable = () => prices || loadPrices(fs, PRICES);
  const w = watch || createWatch({ roots: rootsOpt, fs, now, prices: prices || undefined, max: MAX_SESSIONS });
  const day = createDay({ now });
  let followed = new Map();       // file → { offset, rest }
  let followedDay = day.day;

  /** Every transcript (and subagent transcript) of the roots changed since today's midnight. */
  function todaysFiles() {
    const out = [];
    const since = day.start;
    const consider = (file, key) => {
      let st; try { st = fs.statSync(file); } catch (e) { return; }
      if (st.isFile() && st.size && st.mtimeMs >= since) out.push({ file, key, size: st.size });
    };
    for (const r of rootsNow()) {
      const proj = path.join(r.dir, 'projects');
      let dirs = [];
      try { dirs = fs.readdirSync(proj, { withFileTypes: true }).filter(d => d.isDirectory() && !d.name.startsWith('.')); } catch (e) { continue; }
      for (const d of dirs) {
        const pdir = path.join(proj, d.name);
        let names = [];
        try { names = fs.readdirSync(pdir); } catch (e) { continue; }
        for (const f of names) {
          const id = f.replace(/\.jsonl$/, '');
          if (!SESSION_RE.test(id)) continue;
          const key = r.account + ':' + id;
          if (id !== f) { consider(path.join(pdir, f), key); continue; }
          // a session folder: its subagents' transcripts count as the session's tokens
          const sub = path.join(pdir, f, 'subagents');
          let subs = [];
          try { subs = fs.readdirSync(sub); } catch (e) { continue; }
          for (const s of subs) if (s.endsWith('.jsonl')) consider(path.join(sub, s), key);
        }
      }
    }
    return out;
  }

  function follow(item) {
    let f = followed.get(item.file);
    if (!f || item.size < f.offset) {
      f = { offset: Math.max(0, item.size - FIRST_READ), rest: '', cut: item.size > FIRST_READ };
      followed.set(item.file, f);
    }
    if (item.size <= f.offset) return;
    try {
      const fd = fs.openSync(item.file, 'r');
      try {
        const len = item.size - f.offset, buf = Buffer.alloc(len);
        const n = fs.readSync(fd, buf, 0, len, f.offset);
        f.offset += n;
        let text = f.rest + buf.toString('utf8', 0, n);
        if (f.cut) { text = text.slice(text.indexOf('\n') + 1); f.cut = false; }   // the first line was cut in half
        const lines = text.split('\n');
        f.rest = lines.pop();
        if (f.rest.length > 4e6) f.rest = '';
        day.feedLines(lines, item.key);
      } finally { fs.closeSync(fd); }
    } catch (e) {}
  }

  function session(c) {
    const s = String(c.session || '');
    return {
      id: `${c.account}:${s.slice(0, 8)}`, account: c.account, model: c.model || '', project: c.project || '',
      worktree: c.worktree || '', branch: c.branch || '', title: String(c.title || '').slice(0, 90),
      live: !!c.live, turns: c.turns || 0,
      tokens: { total: (c.tokens && c.tokens.total) || 0, output: (c.tokens && c.tokens.output) || 0 },
      cost: { usd: (c.cost && c.cost.usd) || 0, huf: (c.cost && c.cost.huf) || 0 },
      context: { used: (c.context && c.context.used) || 0, window: (c.context && c.context.window) || 0, pct: (c.context && c.context.pct) || 0 },
      pending: c.pending && c.pending.tool ? String(c.pending.tool).slice(0, 40) : null,
      updated: c.updated || '',
    };
  }

  function list() {
    if (day.roll() || followedDay !== day.day) { followed = new Map(); followedDay = day.day; }
    for (const item of todaysFiles()) follow(item);
    const p = priceTable();
    const today = day.snapshot(p);
    let cards = [];
    try { const r = w.cards(); if (r && r.ok) cards = r.cards || []; } catch (e) {}
    const rate = Number(p.usdHuf) || 0;
    return { ok: true, on: true, at: now(), day: today.day, rate,
      today: { tokens: today.tokens, usd: today.usd, huf: today.huf, sessions: today.sessions, hours: today.hours, models: today.models },
      sessions: cards.map(session) };
  }

  return { list };
}

module.exports = { createTokens, createDay, roots, dayOf, dayStart };
