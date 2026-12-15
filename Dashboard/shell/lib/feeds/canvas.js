// feeds/canvas.js — the session model's SessionCanvas feed (A2-4): the Munkavászon's server (SessionCanvas/serve.js, 127.0.0.1:8810)
// already tails every session's transcript and its subagents, both accounts (S1: the ONE server). This feed is only its client: it
// never starts serve.js and never opens the page. It polls `GET /api/sessions`, follows the recently written sessions over
// `GET /api/stream?f=<id>` (data { agent, lines } batches; { reset } when a file shrank) and hands the lines to a transcript reader
// (feeds/transcript.js) per session; the merged facts go into the store.
//   const f = createCanvasFeed({ model, url?, http?, now?, pollMs?, followMs?, maxStreams?, log? })
//   f.start() / f.stop()          poll + streams; a server that is down is retried at every poll (nothing is started)
//   f.follow(id) / f.unfollow(id) keep one session streamed however old it is (a Session view that shows it)
//   f.ingestList(sessions) → [id]   one /api/sessions answer → the ids to follow (tests and hosts)
//   f.ingestLines(id, agent, lines) one stream batch (tests)
//   f.status() → { up, err, since, streams: [id] }
'use strict';
const { connect, getJson } = require('./sse.js');
const { createTranscriptReader } = require('./transcript.js');
const { SESSION_RE } = require('../sessions.js');

const DEFAULT_URL = 'http://127.0.0.1:8810';
const FOLLOW_MS = 15 * 60 * 1000, MAX_STREAMS = 8, POLL_MS = 5000;
const FILE_RE = /^\d+\/[^/\\]+\/[^/\\]+\.jsonl$/;                  // the server's id: <root index>/<project folder>/<file>

function createCanvasFeed({ model, url = DEFAULT_URL, http, now = () => Date.now(), pollMs = POLL_MS, followMs = FOLLOW_MS, maxStreams = MAX_STREAMS,
  log = () => {} } = {}) {
  if (!model || typeof model.ingest !== 'function') throw new Error('createCanvasFeed: model required');
  const base = String(url).replace(/\/+$/, '');
  const st = { up: false, err: '', since: 0 };
  const streams = new Map();                                      // id → { conn, file, reader }
  const readers = new Map();                                      // id → reader (kept for ingestLines without a stream)
  const pinned = new Set();
  const files = new Map();                                        // id → the server's file id, from the last list
  let running = false, timer = null;

  const readerOf = id => { let r = readers.get(id); if (!r) { r = createTranscriptReader(); readers.set(id, r); } return r; };

  function ingestLines(id, agent, lines) {
    if (!SESSION_RE.test(String(id || ''))) return false;
    const facts = readerOf(id).batch(lines, typeof agent === 'string' && agent ? agent : 'root');
    return facts ? model.ingest(id, facts, 'canvas') : false;
  }

  function ingestList(sessions) {
    const list = (Array.isArray(sessions) ? sessions : []).filter(s => s && SESSION_RE.test(String(s.id || '')) && FILE_RE.test(String(s.file || '')));
    for (const s of list) files.set(s.id, s.file);
    const t = now();
    const want = list.filter(s => pinned.has(s.id) || t - (Number(s.mtime) || 0) < followMs)
      .sort((a, b) => (pinned.has(b.id) - pinned.has(a.id)) || b.mtime - a.mtime).slice(0, maxStreams);
    for (const s of want) {
      const facts = {};
      if (s.account === 'A' || s.account === 'B') facts.who = { account: s.account };
      if (s.title) facts.prompt = s.title;
      if (Object.keys(facts).length) model.ingest(s.id, facts, 'canvas');
    }
    return want.map(s => s.id);
  }

  function openStream(id) {
    const file = files.get(id);
    if (!file || streams.has(id)) return;
    readers.set(id, createTranscriptReader());                    // the server replays the whole file: a fresh reader
    const s = { file, conn: null };
    streams.set(id, s);
    s.conn = connect({
      url: base + '/api/stream?f=' + encodeURIComponent(file), http,
      onEvent: ev => {
        if (ev.event !== 'message') return;                       // hello / ready carry nothing for the store
        let d; try { d = JSON.parse(ev.data); } catch (e) { return; }
        if (d && d.reset) { s.conn && s.conn.close(); streams.delete(id); return; }   // the file shrank: re-read at the next poll
        if (d && Array.isArray(d.lines)) ingestLines(id, d.agent, d.lines);
      },
      onClose: () => { if (streams.get(id) === s) streams.delete(id); },
    });
  }

  async function poll() {
    if (!running) return;
    const r = await getJson({ url: base + '/api/sessions', http });
    if (!running) return;
    if (r.ok && r.data && Array.isArray(r.data.sessions)) {
      if (!st.up) { st.up = true; st.since = now(); log('feeds', 'canvas', 'up'); }
      st.err = '';
      const want = new Set(ingestList(r.data.sessions));
      for (const [id, s] of streams) if (!want.has(id)) { s.conn && s.conn.close(); streams.delete(id); }
      for (const id of want) openStream(id);
    } else {
      st.up = false; st.err = r.err || 'error';
      for (const [, s] of streams) s.conn && s.conn.close();
      streams.clear();
    }
    timer = setTimeout(poll, pollMs); if (timer.unref) timer.unref();
  }

  return {
    start() { if (running) return; running = true; poll(); },
    stop() {
      running = false; if (timer) { clearTimeout(timer); timer = null; }
      for (const [, s] of streams) s.conn && s.conn.close();
      streams.clear(); st.up = false;
    },
    follow(id) { if (SESSION_RE.test(String(id || ''))) pinned.add(id); },
    unfollow(id) { pinned.delete(id); },
    ingestList, ingestLines,
    status: () => ({ up: st.up, err: st.err, since: st.since, streams: [...streams.keys()] }),
  };
}

module.exports = { createCanvasFeed, DEFAULT_URL, FOLLOW_MS, MAX_STREAMS };
