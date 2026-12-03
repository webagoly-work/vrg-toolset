// link.js — Vezérlőmező P2 (VM-08): what the vrg-link mod reports, and the andon cord back to it. In memory: a board restart
// forgets the sessions, and the mods report again at their next ping (every 5 s).
//   const K = require('./link.js').createLink({ now, rules })   rules: () => [flight rule] (E6, lib/rules.js), evaluated at each report
//   K.event(body) → { ok, stop, note }     a mod's report; the answer carries a pending stop (once) and a board note (once)
//   K.andon(target, note?) → { ok, n }     target: a session id or '*' (every live session); the next ping aborts the turn
//   K.list() → [session]                   newest first; live = a report in the last 20 s
//   K.subscribe(fn) → unsubscribe          fn(list) after every change (the SSE stream)
'use strict';

const KINDS = ['start', 'prompt', 'turn-start', 'turn-end', 'tool', 'ping', 'end'];
const { fire } = require('./rules.js');
const LIVE_MS = 20000, KEEP = 40;
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const SID = /^[A-Za-z0-9_-]{6,80}$/;

function createLink({ now = () => Date.now(), rules = () => [] } = {}) {
  const sessions = new Map(), subs = new Set();
  let timer = null;
  const view = s => ({
    id: s.id, cwd: s.cwd, ticket: s.ticket, pack: s.pack, model: s.model, startedAt: s.startedAt, lastAt: s.lastAt,
    live: now() - s.lastAt < LIVE_MS && !s.ended, working: !!s.turn, turns: s.turns, tools: s.tools, refusals: s.refusals,
    lastTool: s.lastTool, lastPrompt: s.lastPrompt, lastEnd: s.lastEnd, stopPending: s.stop, stops: s.stops,
    turnAt: s.turn ? s.turnAt : null, actAt: s.actAt, turnTools: s.turnTools, turnRefusals: s.turnRefusals, fired: s.fired.slice(-6),
    refusalsByTool: Object.assign({}, s.refusalsByTool), firedCount: Object.assign({}, s.firedCount),
  });
  const list = () => [...sessions.values()].sort((a, b) => b.lastAt - a.lastAt).map(view);
  const changed = () => { const l = list(); for (const fn of subs) { try { fn(l); } catch (e) { /* a closed stream */ } } };

  function event(body) {
    const b = body && typeof body === 'object' ? body : {};
    if (!SID.test(String(b.session || '')) || !KINDS.includes(b.kind)) return { ok: false, hu: 'Rossz jelentés.' };
    let s = sessions.get(b.session);
    if (!s) {
      s = { id: b.session, cwd: '', ticket: '', pack: '', model: '', startedAt: now(), lastAt: now(), turn: null, turns: 0, tools: 0, refusals: 0,
        lastTool: '', lastPrompt: '', lastEnd: '', stop: false, stops: 0, note: '', ended: false,
        turnAt: 0, actAt: now(), turnTools: 0, turnRefusals: 0, firedTurn: [], fired: [], refusalsByTool: {}, firedCount: {} };
      sessions.set(b.session, s);
      if (sessions.size > KEEP) { const oldest = [...sessions.values()].sort((x, y) => x.lastAt - y.lastAt)[0]; sessions.delete(oldest.id); }
    }
    s.lastAt = now(); s.ended = false;
    if (b.kind !== 'ping') s.actAt = now();
    if (b.cwd) s.cwd = str(b.cwd, 300);
    if (b.model) s.model = str(b.model, 60);
    if (b.kind === 'start') { s.ticket = str(b.ticket, 40); s.pack = str(b.pack, 60); }
    else if (b.kind === 'prompt') s.lastPrompt = str(b.text, 160);
    else if (b.kind === 'turn-start') { s.turn = str(b.turn, 80) || 'turn'; s.turnAt = now(); s.turnTools = 0; s.turnRefusals = 0; s.firedTurn = []; }
    else if (b.kind === 'turn-end') { s.turn = null; s.turns++; s.lastEnd = str(b.reason, 20); s.stop = false; }   // a stop meant for this turn must not hit the next one
    else if (b.kind === 'tool') { s.tools++; s.turnTools++; s.lastTool = str(b.tool, 60); if (b.denied) { s.refusals++; s.turnRefusals++; s.refusalsByTool[s.lastTool || '?'] = (s.refusalsByTool[s.lastTool || '?'] || 0) + 1; } }
    else if (b.kind === 'end') { s.ended = true; s.turn = null; }
    // E6: a flight rule whose condition holds fires once per turn; stop = the andon, warn = a note
    let ruled = false;
    for (const r of fire(s, rules(), now())) {
      s.firedTurn.push(r.id); s.firedCount[r.id] = (s.firedCount[r.id] || 0) + 1; s.fired.push({ id: r.id, action: r.action, at: now() }); if (s.fired.length > 20) s.fired.shift(); ruled = true;
      if (r.action === 'stop') { s.stop = true; s.stops++; }
      s.note = r.note || ('Repülési szabály: ' + r.id);
    }
    const out = { ok: true, stop: false, note: null };
    if (s.stop && b.kind !== 'end') { out.stop = true; s.stop = false; }
    if (s.note) { out.note = s.note; s.note = ''; }
    if (b.kind !== 'ping' || out.stop || ruled) changed();
    return out;
  }

  function andon(target, note) {
    const live = list().filter(s => s.live);
    const hit = target === '*' ? live : live.filter(s => s.id === target);
    for (const v of hit) { const s = sessions.get(v.id); s.stop = true; s.stops++; s.note = str(note, 200) || 'A Vezérlőmező leállította ezt a kört.'; }
    changed();
    return { ok: true, n: hit.length };
  }

  function subscribe(fn) {
    subs.add(fn);
    if (!timer) timer = setInterval(changed, 10000);   // live → stale without a report still reaches the page
    if (timer.unref) timer.unref();
    return () => { subs.delete(fn); if (!subs.size && timer) { clearInterval(timer); timer = null; } };
  }

  return { event, andon, list, subscribe };
}

module.exports = { createLink, LIVE_MS };
