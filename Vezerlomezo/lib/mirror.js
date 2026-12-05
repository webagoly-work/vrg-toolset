// mirror.js — Vezérlőmező P7 E10: the board's state for the phone (VRG Mobile, through the relay's --mezo switch).
//
//   const X = createMirror({ now })
//   X.build({ sessions, link, night, contain, triage }) → { format: 'vrg-mezo-mirror', version: 1, at, band, top, decisions, preflight, night, contain }
//   X.setPreflight(body) → { ok }           the page reports the pack it shows and its preflight (the board has no pack of its own)
//   X.answer(body, current, link) → { ok, hu, … }   an A/B/C answer to one decision card, bound to the sha the phone was shown
//
// What goes out: names, states and counts only. No folder paths, no prompt text, no transcript lines (a card's `last` lines and a
// linked session's cwd stay on the PC). The phone sees decisions, not commands: each decision's options are fixed here, and an
// answer is a decision id + a letter + the sha; the board re-derives the decision now and refuses when it has changed meanwhile.
//
// The decisions (A is the default, outlined on the phone):
//   link:<session>   a linked session that needs a look (blocked / burning / stalled):
//                    A Fusson tovább (hidden until its state changes) · B Állítsd le ezt a kört (andon) · C Állíts le mindent (andon *)
//   launch:<offer>   P9: a launch the Founder offered from the PC page (📱 Felajánlás; the preflight was GO with the acks given there):
//                    A Indítsd (the server runs the whole launch again, preflight included) · B Még ne (the default; hidden until offered
//                    again) · C Vond vissza (the offer is dropped). Only names and counts go out: the pack, the work line, the verdict, the
//                    number of words in the request; never the request itself. An offer lives 30 minutes.
// SessionWatch cards waiting on a permission prompt are listed in `top` (VÁR RÁD) but are not decisions: the board never answers
// Claude Code's own prompts; the Founder answers them on the PC or in the Claude app.
'use strict';
const crypto = require('crypto');
const M = require('../model.js');

const FORMAT = 'vrg-mezo-mirror', VERSION = 1;
const DECISION_ID = /^(?:link|launch):[A-Za-z0-9_-]{6,80}$/;
const OFFER_MS = 30 * 60 * 1000;
const SHA = /^[0-9a-f]{12}$/;
const PREFLIGHT_MS = 10 * 60 * 1000;
const NEEDS_LOOK = new Set(['blocked', 'burning', 'stalled']);
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const sha = o => crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 12);

const OPTIONS = [
  { key: 'A', hu: 'Fusson tovább', default: true },
  { key: 'B', hu: 'Állítsd le ezt a kört' },
  { key: 'C', hu: 'Állíts le mindent' },
];
const LAUNCH_OPTIONS = [
  { key: 'A', hu: 'Indítsd' },
  { key: 'B', hu: 'Még ne', default: true },
  { key: 'C', hu: 'Vond vissza' },
];

function createMirror({ now = () => Date.now() } = {}) {
  let preflight = null;
  const acks = new Map();                                   // decision id → the sha answered with A
  let offer = null;                                         // P9: { id, pack, acks, rev, title, workline, words, verdict, checks, at }
  const liveOffer = () => (offer && now() - offer.at < OFFER_MS ? offer : null);

  function decisionsOf(link, triage) {
    const out = [];
    for (const s of link || []) {
      const t = M.triageLink(s, triage, now());
      if (!NEEDS_LOOK.has(t.state)) continue;
      const id = 'link:' + s.id;
      const h = sha({ id, state: t.state, turns: s.turns || 0, stops: s.stops || 0, refusals: s.turnRefusals || 0 });
      if (acks.get(id) === h) continue;
      out.push({ id, sha: h, title: str(s.pack, 60) || 'kapcsolt munkamenet', state: t.state, hu: t.hu, why: str(t.why, 120),
        question: 'Mi legyen ezzel a körrel?', options: OPTIONS });
    }
    const o = liveOffer();
    if (o) {
      const id = 'launch:' + o.id;
      const h = sha({ id, rev: o.rev, acks: o.acks, verdict: o.verdict });
      if (acks.get(id) !== h) out.push({ id, sha: h, title: o.title, state: 'offer', hu: 'INDÍTÁSRA VÁR', why: str(o.workline, 60) + ' · ' + o.words + ' szó' + (o.acks.length ? ' · nyugtázva: ' + o.acks.length : ''),
        question: 'Indítsam ezt a csomagot a PC-n?', options: LAUNCH_OPTIONS, checks: o.checks });
    }
    return out;
  }

  function build({ sessions, link, night, contain, triage } = {}) {
    const at = now();
    const cards = sessions && sessions.available && Array.isArray(sessions.cards) ? sessions.cards : [];
    const cardNow = sessions && sessions.at ? Date.parse(sessions.at) : at;
    const rows = cards.map(c => ({ c, t: M.triageCard(c, triage, cardNow) })).map(({ c, t }) => ({
      kind: 'session', id: str(c.id, 90), title: str(c.title, 80), account: str(c.account, 1), state: t.state, ink: t.ink, hu: t.hu, why: str(t.why, 120), rank: t.rank,
      ...(c.context && typeof c.context.pct === 'number' ? { contextPct: c.context.pct } : {}), ...(c.cost && typeof c.cost.huf === 'number' ? { huf: c.cost.huf } : {}),
    })).concat((link || []).map(s => ({ s, t: M.triageLink(s, triage, at) })).map(({ s, t }) => ({
      kind: 'link', id: str(s.id, 90), title: str(s.pack, 60) || 'kapcsolt munkamenet', state: t.state, ink: t.ink, hu: t.hu, why: str(t.why, 120), rank: t.rank,
      turns: s.turns || 0, working: !!s.working,
    })));
    const counts = {};
    for (const st of M.TRIAGE_ORDER) counts[st] = 0;
    for (const r of rows) counts[r.state]++;
    const top = rows.sort((a, b) => a.rank - b.rank).slice(0, 6).map(r => { const x = Object.assign({}, r); delete x.rank; return x; });
    const nt = night && night.available ? { total: night.total || 0, done: (night.roles || []).reduce((n, r) => n + (r.done || 0), 0), stop: !!night.stop, finished: !!night.finished } : null;
    const box = (contain || []).slice(0, 6).map(r => ({ id: str(r.id, 40), title: str(r.title, 80), state: r.state, files: r.files || 0, insertions: r.insertions || 0, deletions: r.deletions || 0 }));
    const pf = preflight && at - preflight.at < PREFLIGHT_MS ? preflight : null;
    return {
      format: FORMAT, version: VERSION, at: new Date(at).toISOString(),
      band: { counts, look: counts.blocked + counts.burning + counts.stalled },
      top, decisions: decisionsOf(link, triage),
      preflight: pf ? { pack: pf.pack, verdict: pf.verdict, checks: pf.checks, at: new Date(pf.at).toISOString() } : null,
      night: nt, contain: box,
    };
  }

  function setPreflight(body) {
    const b = body && typeof body === 'object' ? body : {};
    if (!['go', 'hold', 'nogo'].includes(b.verdict)) return { ok: false, hu: 'Rossz ítélet.' };
    const checks = (Array.isArray(b.checks) ? b.checks : []).slice(0, 30)
      .filter(c => c && ['go', 'warn', 'nogo', 'info'].includes(c.state))
      .map(c => ({ id: str(c.id, 40), state: c.state, hu: str(c.hu, 200) }));
    preflight = { pack: str(b.pack, 60), verdict: b.verdict, checks, at: now() };
    return { ok: true };
  }

  /** P9: the page offers a launch to the phone (the server checked it was GO), or withdraws it (null). */
  function setOffer(o) {
    if (!o) { offer = null; return { ok: true }; }
    offer = { id: crypto.randomBytes(6).toString('hex'), pack: o.pack, acks: (o.acks || []).slice(0, 30).map(a => str(a, 40)).sort(), rev: str(o.rev, 64),
      title: str(o.title, 60), workline: str(o.workline, 60), words: o.words | 0, verdict: 'go',
      checks: (o.checks || []).slice(0, 30).map(c => ({ id: str(c.id, 40), state: c.state, hu: str(c.hu, 200) })), at: now() };
    return { ok: true, id: offer.id, until: new Date(offer.at + OFFER_MS).toISOString() };
  }
  /** What the page shows: the live offer (without the pack body), or null. */
  function offerState() { const o = liveOffer(); return o ? { id: o.id, title: o.title, workline: o.workline, at: new Date(o.at).toISOString(), until: new Date(o.at + OFFER_MS).toISOString() } : null; }
  /** The offer to launch now, taken off the board (the server launches it; on a refusal it calls restoreOffer). */
  function takeOffer() { const o = liveOffer(); offer = null; return o; }
  function restoreOffer(o) { if (o && !offer) offer = o; }

  /** current = { link, triage }; link = the lib/link.js object (andon). A launch:<id> answer A returns { launch: offer }: the server launches. */
  function answer(body, current, linkApi) {
    const b = body && typeof body === 'object' ? body : {};
    if (!DECISION_ID.test(String(b.id || '')) || !SHA.test(String(b.sha || '')) || !['A', 'B', 'C'].includes(b.choice)) return { ok: false, err: 'bad-request', hu: 'Rossz válasz.' };
    const d = decisionsOf(current.link, current.triage).find(x => x.id === b.id);
    if (!d) return { ok: false, err: 'gone', hu: 'Ez a döntés már nem áll fenn.' };
    if (d.sha !== b.sha) return { ok: false, err: 'changed', hu: 'A helyzet közben változott: frissítsd a tükröt.', sha: d.sha };
    const note = str(b.note, 200).trim();
    if (b.id.startsWith('launch:')) {
      if (b.choice === 'B') { acks.set(b.id, d.sha); return { ok: true, id: b.id, choice: 'B', applied: true, hu: 'Rendben, a csomag a PC-n vár.' }; }
      if (b.choice === 'C') { offer = null; return { ok: true, id: b.id, choice: 'C', applied: true, hu: 'A felajánlás visszavonva.' }; }
      return { ok: true, id: b.id, choice: 'A', applied: false, launch: takeOffer(), note };
    }
    const sid = b.id.slice('link:'.length);
    if (b.choice === 'A') { acks.set(b.id, d.sha); return { ok: true, id: b.id, choice: 'A', applied: true, hu: 'Rendben, fut tovább.' }; }
    const r = linkApi.andon(b.choice === 'C' ? '*' : sid, note || 'A telefonról leállítva (Vezérlőmező tükör).');
    const hit = !!(r && r.ok && r.n > 0);
    return { ok: hit, id: b.id, choice: b.choice, applied: hit, n: r ? r.n || 0 : 0, ...(hit ? {} : { err: 'not-live' }),
      hu: hit ? (b.choice === 'C' ? 'Minden élő kör leáll: ' + r.n + '.' : 'A kör leáll a következő jelnél.') : 'Nincs élő munkamenet, amit le lehetne állítani.' };
  }

  return { build, setPreflight, answer, setOffer, offerState, takeOffer, restoreOffer };
}

module.exports = { createMirror, FORMAT, VERSION, OPTIONS, LAUNCH_OPTIONS, OFFER_MS };
