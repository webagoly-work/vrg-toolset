// feeds/link.js — the session model's vrg-link feed (A2-4): the Vezérlőmező board (Vezerlomezo/serve.js, 127.0.0.1:8820) holds what
// the vrg-link mod reports (start, prompts, turns, tool calls, pings); this feed is a client of its SSE stream (`GET /api/stream`,
// event `link`, data { sessions: [board view] }) and turns each board view into facts for the store. Read only: it never posts to
// /api/link or /api/andon, and it never starts the board.
//   const f = createLinkFeed({ model, url?, http?, now?, retryMs?, maxRetryMs?, log? })
//   f.start() / f.stop()                  connect, and reconnect with backoff (2 s → 30 s) while the board is down
//   f.ingest(sessions) → n                one board list (tests, or a host that already holds it); returns how many were taken
//   f.status() → { up, since, err, n }
// The board's session id is the mod's $.session.id(): the Claude Code session id, the store's key. Ids that are not one are skipped.
'use strict';
const { connect } = require('./sse.js');
const { activityOf } = require('./activity.js');
const { SESSION_RE } = require('../sessions.js');

const DEFAULT_URL = 'http://127.0.0.1:8820';
const BOARD_LIVE_MS = 20000;                                       // Vezerlomezo/lib/link.js LIVE_MS

// one board view → facts (pure; `now` for the ended guess)
function factsOf(s, now) {
  const f = {};
  f.who = { model: s.model || '', pack: s.pack || '', ticket: s.ticket || '' };
  if (s.cwd) f.where = { cwd: s.cwd };
  const actAt = Number(s.actAt) || Number(s.lastAt) || 0;
  if (s.working) f.turn = { open: true, at: Number(s.turnAt) || actAt };
  else if (s.turns > 0 || s.lastEnd || s.lastPrompt) f.turn = { open: false, at: actAt };
  if (s.lastTool) { const a = activityOf(s.lastTool); f.activity = { type: a.type, step: a.step, at: actAt }; }
  f.counts = { turns: Number(s.turns) || 0, tools: Number(s.tools) || 0, refusals: Number(s.refusals) || 0 };
  f.live = !!s.live;
  // the board hides `ended` behind live: a session reported in the last 20 s that is not live has ended (the mod's 'end')
  if (!s.live && s.lastAt && now - s.lastAt < BOARD_LIVE_MS) f.ended = Number(s.lastAt);
  return f;
}

function createLinkFeed({ model, url = DEFAULT_URL, http, now = () => Date.now(), retryMs = 2000, maxRetryMs = 30000, log = () => {} } = {}) {
  if (!model || typeof model.ingest !== 'function') throw new Error('createLinkFeed: model required');
  const st = { up: false, since: 0, err: '', n: 0 };
  let conn = null, timer = null, wait = retryMs, running = false;

  function ingest(sessions) {
    let n = 0;
    for (const s of Array.isArray(sessions) ? sessions : []) {
      if (!s || typeof s !== 'object' || !SESSION_RE.test(String(s.id || ''))) continue;
      model.ingest(s.id, factsOf(s, now()), 'link');
      n++;
    }
    st.n = n;
    return n;
  }

  function open() {
    if (!running) return;
    conn = connect({
      url: url.replace(/\/+$/, '') + '/api/stream', http,
      onOpen: () => { st.up = true; st.since = now(); st.err = ''; wait = retryMs; log('feeds', 'link', 'up'); },
      onEvent: ev => {
        if (ev.event !== 'link') return;                           // the board's stream also carries `voice`
        let d; try { d = JSON.parse(ev.data); } catch (e) { return; }
        if (d && Array.isArray(d.sessions)) ingest(d.sessions);
      },
      onClose: err => {
        conn = null; st.up = false; st.err = err ? String(err.code || err.message || err) : 'closed';
        if (!running) return;
        timer = setTimeout(open, wait); if (timer.unref) timer.unref();
        wait = Math.min(maxRetryMs, wait * 2);
      },
    });
  }

  return {
    start() { if (running) return; running = true; open(); },
    stop() { running = false; if (timer) { clearTimeout(timer); timer = null; } if (conn) { conn.close(); conn = null; } st.up = false; },
    ingest,
    status: () => Object.assign({}, st),
  };
}

module.exports = { createLinkFeed, factsOf, DEFAULT_URL };
