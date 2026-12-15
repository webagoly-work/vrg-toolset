// feeds/statusline.js — the session model's status line feed (A2-4): Claude Code runs its status line command with a JSON on stdin
// (session_id, model, cwd, cost.total_cost_usd, context_window.{used_percentage, context_window_size, current_usage, total_*_tokens},
// rate_limits.{five_hour, seven_day}.{used_percentage, resets_at}: the last only for subscribers, after the first reply, each window
// may be absent). Our status line script (statusline-post.js, beside this file) drops that JSON as `<dir>/<session id>.json`; this
// feed reads the drops. A file drop, not a POST: it needs no server in main and no port; nothing here changes any setting.
//   parseStatusLine(obj) → { id, facts } | null        pure: one status line JSON → store facts (no absolute path kept but cwd)
//   wrapDrop(status, at) / readDrop(text) → status | null    the drop file is { format: 'vrg-statusline', version: 1, at, status }
//   writeDrop(dir, status, { fs?, now? }) → file | null     atomic (tmp + rename); the session id must be a UUID
//   defaultDir(env?) → VRG_STATUSLINE_DIR (absolute) | <LOCALAPPDATA or tmp>\VRG\statusline
//   const f = createStatusLineFeed({ model, dir?, fs?, now?, pollMs?, maxAgeMs? });  f.start() / f.stop() / f.scan() → n / f.status()
'use strict';
const nodeFs = require('fs'), path = require('path'), os = require('os');
const { SESSION_RE } = require('../sessions.js');

const FORMAT = 'vrg-statusline', VERSION = 1;
const POLL_MS = 1000, MAX_AGE_MS = 6 * 3600 * 1000;

const num = v => (typeof v === 'number' && isFinite(v) ? v : null);
// resets_at as ms: an ISO string, epoch seconds or epoch ms
function whenMs(v) {
  if (typeof v === 'string') { const t = Date.parse(v); if (!isNaN(t)) return t; v = Number(v); }
  if (typeof v !== 'number' || !isFinite(v) || v <= 0) return null;
  return v < 1e12 ? Math.round(v * 1000) : Math.round(v);
}

function parseStatusLine(o) {
  if (!o || typeof o !== 'object' || !SESSION_RE.test(String(o.session_id || ''))) return null;
  const facts = {};
  const model = o.model && typeof o.model === 'object' ? (o.model.id || o.model.display_name) : o.model;
  if (typeof model === 'string' && model) facts.who = { model };
  const cwd = (o.workspace && o.workspace.current_dir) || o.cwd;
  if (typeof cwd === 'string' && path.isAbsolute(cwd)) facts.where = { cwd };
  const usage = {};
  const c = o.context_window;
  if (c && typeof c === 'object') {
    usage.context = {};
    if (num(c.used_percentage) != null) usage.context.pct = c.used_percentage;
    if (num(c.context_window_size) != null) usage.context.window = c.context_window_size;
    const cu = c.current_usage;
    if (cu && typeof cu === 'object') usage.context.used = (cu.input_tokens || 0) + (cu.cache_creation_input_tokens || 0) + (cu.cache_read_input_tokens || 0);
    if (num(c.total_input_tokens) != null || num(c.total_output_tokens) != null) usage.tokens = { input: num(c.total_input_tokens), output: num(c.total_output_tokens) };
  }
  if (o.cost && num(o.cost.total_cost_usd) != null) usage.cost = { usd: o.cost.total_cost_usd };
  const rl = o.rate_limits;
  if (rl && typeof rl === 'object') {
    usage.limits = {};
    for (const [k, to] of [['five_hour', 'fiveHour'], ['seven_day', 'sevenDay']]) {
      const w = rl[k];
      if (w && typeof w === 'object' && num(w.used_percentage) != null) usage.limits[to] = { pct: w.used_percentage, resetsAt: whenMs(w.resets_at) };
    }
    if (!Object.keys(usage.limits).length) delete usage.limits;
  }
  if (Object.keys(usage).length) facts.usage = usage;
  return { id: o.session_id, facts };
}

const wrapDrop = (status, at) => ({ format: FORMAT, version: VERSION, at: num(at) || Date.now(), status });
function readDrop(text) {
  let j; try { j = JSON.parse(String(text || '')); } catch (e) { return null; }
  if (!j || j.format !== FORMAT || j.version !== VERSION || !j.status || typeof j.status !== 'object') return null;   // an unknown format is refused
  return j;
}

function defaultDir(env = process.env) {
  const v = env && env.VRG_STATUSLINE_DIR;
  if (typeof v === 'string' && path.isAbsolute(v)) return v;
  return path.join((env && env.LOCALAPPDATA) || os.tmpdir(), 'VRG', 'statusline');
}

function writeDrop(dir, status, { fs = nodeFs, now = () => Date.now() } = {}) {
  const id = status && String(status.session_id || '');
  if (!SESSION_RE.test(id) || typeof dir !== 'string' || !path.isAbsolute(dir)) return null;
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, id + '.json'), tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(wrapDrop(status, now())));
  fs.renameSync(tmp, file);
  return file;
}

function createStatusLineFeed({ model, dir = defaultDir(), fs = nodeFs, now = () => Date.now(), pollMs = POLL_MS, maxAgeMs = MAX_AGE_MS } = {}) {
  if (!model || typeof model.ingest !== 'function') throw new Error('createStatusLineFeed: model required');
  const seen = new Map();                                          // file → mtime read
  const st = { up: false, err: '', n: 0, refused: 0 };
  let timer = null;

  function scan() {
    let names;
    try { names = fs.readdirSync(dir); st.up = true; st.err = ''; } catch (e) { st.up = false; st.err = e.code || 'error'; return 0; }
    let n = 0;
    for (const name of names) {
      const m = /^(.+)\.json$/.exec(name);
      if (!m || !SESSION_RE.test(m[1])) continue;
      const file = path.join(dir, name);
      let s; try { s = fs.statSync(file); } catch (e) { continue; }
      if (!s.isFile() || s.size > 256 * 1024 || now() - s.mtimeMs > maxAgeMs || seen.get(file) === s.mtimeMs) continue;
      seen.set(file, s.mtimeMs);
      let text; try { text = fs.readFileSync(file, 'utf8'); } catch (e) { continue; }
      const drop = readDrop(text);
      if (!drop) { st.refused++; continue; }
      const p = parseStatusLine(drop.status);
      if (!p || p.id !== m[1]) { st.refused++; continue; }      // the name must be the session the JSON says
      model.ingest(p.id, p.facts, 'statusline');
      n++;
    }
    if (seen.size > 500) seen.clear();
    st.n += n;
    return n;
  }

  return {
    start() { if (!timer) { scan(); timer = setInterval(scan, Math.max(200, pollMs)); if (timer.unref) timer.unref(); } },
    stop() { if (timer) { clearInterval(timer); timer = null; } },
    scan,
    status: () => Object.assign({ dir: path.basename(dir) }, st),
  };
}

module.exports = { parseStatusLine, wrapDrop, readDrop, writeDrop, defaultDir, createStatusLineFeed, FORMAT, VERSION, whenMs };
