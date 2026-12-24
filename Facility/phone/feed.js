// feed.js: what the phone gets of the live view. Runs on the PC, in Facility/serve.js.
//   const P = createPhone({ layout, words })     P.reduce(snapshot) → a `vrg-facility-phone` v1 record
//   words  'none'   Dev Night codenames; every other session is "Menet 1", "Menet 2", … (the default)
//          'names'  the sessions' own titles too. A title may hold a client's name or the start of a request.
//          'all'    titles, what each session is doing in a few words, and the helpers' names
// Every record is built field by field from a list of what may go: a field that live.js gets tomorrow does not reach the phone by itself.
// Never here, at any level: a prompt, a command, a tool's result, a path, a folder's name, a session's real id.
'use strict';
const crypto = require('crypto');
const { createSeating } = require('../side/assign.js');
const { hidePaths } = require('../live.js');

const LEVELS = ['none', 'names', 'all'];
const STATES = new Set(['work', 'think', 'ask', 'done', 'rest', 'unknown']), STATIONS = new Set(['read', 'desk', 'run', 'comm']);
const KINDS = new Set(['say', 'prompt', 'ask', 'error', 'read', 'desk', 'run', 'comm', 'test', 'commit', 'publish', 'msg', 'compact']);
const FLOW = ['input', 'cacheWrite', 'cacheRead', 'output', 'run', 'web', 'compact'], FEED = 24, HELPERS = 8;
const num = v => (Number.isFinite(v) && v > 0 ? Math.round(v * 10) / 10 : 0);
const cut = (s, n) => { const a = Array.from(hidePaths(s).replace(/\s+/g, ' ').trim()); return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); };
const short = id => crypto.createHash('sha256').update(String(id)).digest('hex').slice(0, 10);

function createPhone({ layout, words = 'none', seating = createSeating(layout) }) {
  const level = LEVELS.includes(words) ? words : 'none', numbers = new Map(), rooms = new Set(layout.rooms.map(r => r.id));
  // the same session keeps its number for as long as the server runs
  const menet = id => { if (!numbers.has(id)) numbers.set(id, numbers.size + 1); return 'Menet ' + numbers.get(id); };
  function nameOf(s) {
    if (s.nameBy === 'code' && /^[A-Za-z]{1,30}$/.test(s.name)) return s.name;
    if (level !== 'none' && s.name && (s.nameBy === 'title' || s.nameBy === 'auto')) return cut(s.name, 48);
    return s.orchestrator ? 'Torony' : menet(s.id);
  }
  const flowOf = f => { const o = {}; for (const k of FLOW) o[k] = num(f && f[k]); return o; };
  const base = s => ({ state: STATES.has(s.state) ? s.state : 'unknown', station: STATIONS.has(s.station) ? s.station : 'desk', since: num(s.since) });

  function reduce(snap) {
    if (!snap || snap.format !== 'vrg-facility-live' || snap.version !== 1) throw new Error('phone feed: unknown format');
    const seats = seating.update(snap.sessions, { now: snap.at });         // the rooms are worked out here: the rules read names, and those stay on the PC
    const sessions = snap.sessions.map(s => {
      const seat = seats.get(s.id), out = { id: short(s.id), name: nameOf(s), ...base(s), at: num(s.at), room: seat && rooms.has(seat.room) ? seat.room : '', area: seat && rooms.has(seat.room) ? seat.area : '',
        failed: s.failed === true, stalled: s.stalled === true, orchestrator: s.orchestrator === true, ctx: num(s.ctx), flow: flowOf(s.flow),
        agents: (s.agents || []).slice(0, HELPERS).map(a => ({ id: short(a.id), ...base(a), ...(level === 'all' ? { name: cut(a.name, 40) } : {}) })) };
      if (level === 'all' && s.label) out.label = cut(s.label, 80);
      return out;
    });
    const known = new Set(snap.sessions.map(s => s.id));
    const feed = snap.feed.filter(e => KINDS.has(e.kind) && known.has(e.sid)).slice(-FEED).map(e => {
      const out = { t: num(e.t), kind: e.kind, sid: short(e.sid) };
      if (e.kind === 'test') out.ok = e.ok === true; if (e.kind === 'compact') out.n = num(e.n); if (e.from && known.has(e.from)) out.from = short(e.from);
      return out;
    });
    return { format: 'vrg-facility-phone', version: 1, at: num(snap.at), words: level, sessions, feed };
  }
  // what must reach the phone at once: who is there, in what state, where, and every new prompt. The rest (tokens, stations) may wait a little.
  const urgent = p => JSON.stringify([p.sessions.map(s => [s.id, s.name, s.state, s.room, s.failed, s.stalled, s.agents.length]), p.feed.filter(e => e.kind === 'prompt' || e.kind === 'error').map(e => [e.t, e.sid])]);
  return { reduce, urgent, words: level };
}
module.exports = { createPhone, LEVELS };
