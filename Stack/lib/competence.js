// VRG Stack — H · Hozzáértés (competence), S20 (STK-P215; TERMS.md §16, proposal 20): per pillar, who knows it, and how
// well. The Founder and the agent personas are the actors; the evidence is what they did, never what they are called.
//
//   work(sessions, readSteps) → { personas: { <type>: { steps: { <node id>: n }, calls, last } } }   (built-ins too; layer() sorts them)
//       from out/recordings: every step a subagent took carries its persona (`agent`, recorder VERSION 6, from the
//       agent-<id>.meta.json beside its transcript); an Agent call carries the persona it started. Plain data, so a full
//       build keeps it in out/layers/H-src.json and an incremental build reads that (the recordings change on a full build)
//   layer({ nodes, edges, work, opts }) → { nodes, edges }      pure
//     H:<actor>.<pillar>   kind 'competence'; actor = 'owner' (the Founder, by role) or a persona's name (only a persona
//                          with its own A:agent.<name> node; built-in agents like Explore are counted, not shown)
//                          state = the level: 'mester' (expert) · 'gyakorlott' (practised) · 'ismeri' (aware)
//                          t = the newest evidence; extra.ev = the evidence, extra.score
//     H → E:<pillar> 'of-pillar' · H → W:person.owner / A:agent.<name> 'held-by'
//   The evidence, per actor and pillar (a node counts for every pillar it belongs to, by its 'pillar' link):
//     persona   owns      its Council seat (W:seat.<head> played-by A:agent.<head>) owns the program (ROSTER.md)   × 3
//               declared  its agent definition (A:agent.<name>) is part of the pillar                          × 1
//               worked    steps its subagents took on the pillar's nodes                                       log2(1+n)
//     Founder   asked     asks (S) whose work led to, or that mention, the pillar's nodes                      1.5 · log2(1+n)
//               decided   answered decisions (Q) that are part of the pillar                                   1.5 · log2(1+n)
//   level: score ≥ opts.expert (6) mester, ≥ opts.practised (3) gyakorlott, > 0 ismeri
//   oneHead(graph) → pillars with code (a C node) that only one actor knows at least 'gyakorlott'   (DRIFT.md §21, J)
//
// Privacy: an actor is a role or a persona, never a name, an email or a login (the W layer's rule). Account B's sessions
// are not in the archive (config.js archive.take reads account A), so they do not count yet.
'use strict';

const LEVELS = [['mester', 'expert'], ['gyakorlott', 'practised'], ['ismeri', 'aware']];
const DEFAULTS = { expert: 6, practised: 3 };

function work(sessions, readSteps) {
  const personas = {};
  for (const s of Object.values(sessions || {})) {
    for (const st of readSteps(String(s.sid || '').slice(0, 8)) || []) {
      if (!st.agent) continue;
      const p = personas[st.agent] || (personas[st.agent] = { steps: {}, calls: 0, last: '' });
      if (st.span === 'invoke_agent') p.calls++;
      else for (const id of st.nodes || []) p.steps[id] = (p.steps[id] || 0) + 1;
      if (st.t && st.t > p.last) p.last = st.t;
    }
  }
  return { personas };
}

const lg = n => Math.log2(1 + (n || 0));
const day = t => String(t || '').slice(0, 10);

function levelOf(score, o) {
  if (score >= o.expert) return LEVELS[0];
  if (score >= o.practised) return LEVELS[1];
  return score > 0 ? LEVELS[2] : null;
}

function layer({ nodes, edges, work: W = { personas: {} }, opts = {} } = {}) {
  const o = { ...DEFAULTS, ...opts };
  const N = nodes instanceof Map ? nodes : new Map((nodes || []).map(n => [n.id, n]));
  const pillarsOf = new Map();   // node id → Set(pillar ids)
  for (const e of edges || []) if (e.rel === 'pillar' && String(e.b).startsWith('E:')) (pillarsOf.get(e.a) || pillarsOf.set(e.a, new Set()).get(e.a)).add(e.b);
  const P = id => pillarsOf.get(id) || [];

  // actor → pillar → evidence
  const ev = new Map();
  const at = (actor, pillar) => {
    if (!ev.has(actor)) ev.set(actor, new Map());
    const m = ev.get(actor);
    return m.get(pillar) || m.set(pillar, { owns: 0, declared: 0, worked: 0, asked: 0, decided: 0, last: '' }).get(pillar);
  };
  const seen = (x, t) => { if (t && day(t) > x.last) x.last = day(t); };

  // personas: only the ones that are our own (an A:agent.<name> node); the rest are built-in agents, counted
  const persona = name => N.has('A:agent.' + name) ? name : null;
  const builtin = {};
  for (const [type, p] of Object.entries(W.personas || {})) {
    const name = persona(type);
    if (!name) { builtin[type] = (builtin[type] || 0) + Object.values(p.steps).reduce((a, b) => a + b, 0); continue; }
    for (const [id, n] of Object.entries(p.steps)) for (const pl of P(id)) { const x = at(name, pl); x.worked += n; seen(x, p.last); }
  }
  // ownership: a seat played by a persona owns a program; the ownership node belongs to that program's pillar
  const playedBy = new Map(), owns = new Map();
  for (const e of edges || []) {
    if (e.rel === 'played-by' && String(e.a).startsWith('W:seat.') && String(e.b).startsWith('A:agent.')) playedBy.set(e.a, e.b.slice(8));
    if (e.rel === 'owns' && String(e.a).startsWith('W:seat.')) (owns.get(e.a) || owns.set(e.a, []).get(e.a)).push(e.b);
  }
  for (const [seat, name] of playedBy) for (const o2 of owns.get(seat) || []) for (const pl of P(o2)) if (persona(name)) at(name, pl).owns = 1;
  // declared: the agent definition itself is part of the pillar
  for (const n of N.values()) if (n.layer === 'A' && n.kind === 'agent') for (const pl of P(n.id)) at(n.id.slice(8), pl).declared = 1;

  // the Founder: what their asks led to or named, and the decisions they answered
  const founder = N.has('W:person.owner') ? 'owner' : null;
  if (founder) {
    const askPillars = new Map();   // ask id → Set(pillars)
    for (const e of edges || []) {
      if (!String(e.a).startsWith('S:ask.') || (e.rel !== 'led-to' && e.rel !== 'mentions')) continue;
      for (const pl of P(e.b)) (askPillars.get(e.a) || askPillars.set(e.a, new Set()).get(e.a)).add(pl);
    }
    for (const [ask, pls] of askPillars) for (const pl of pls) { const x = at(founder, pl); x.asked++; seen(x, (N.get(ask) || {}).t); }
    for (const n of N.values()) if (n.layer === 'Q' && n.kind === 'decision' && n.state === 'answered') for (const pl of P(n.id)) { const x = at(founder, pl); x.decided++; seen(x, n.t); }
  }

  const out = { nodes: [], edges: [] };
  for (const [actor, m] of [...ev].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const holder = actor === 'owner' ? 'W:person.owner' : 'A:agent.' + actor;
    const who = actor === 'owner' ? ((N.get(holder) || {}).title || 'Founder (owner)') : (N.get(holder) || {}).title || actor;
    for (const [pl, x] of [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const score = 3 * x.owns + x.declared + lg(x.worked) + 1.5 * lg(x.asked) + 1.5 * lg(x.decided);
      const lv = levelOf(score, o); if (!lv) continue;
      const p = N.get(pl) || {}, id = `H:${actor}.${pl.slice(2)}`;
      const why = [x.owns && 'owns it (ROSTER)', x.declared && 'its agent definition names it', x.worked && `${x.worked} steps on it`,
        x.asked && `${x.asked} asks led to it`, x.decided && `${x.decided} decisions answered`].filter(Boolean).join(' · ');
      out.nodes.push({ id, layer: 'H', kind: 'competence', title: `${who} · ${p.title || pl.slice(2)}`, brief: `${lv[1]}: ${why}`,
        t: x.last, state: lv[0], lane: p.title || pl.slice(2), tier: '', own: [], text: `${who} knows ${p.title || pl.slice(2)} (${lv[1]}): ${why}`,
        extra: { actor, pillar: pl.slice(2), level: lv[0], score: Math.round(score * 10) / 10, ev: { owns: x.owns, declared: x.declared, worked: x.worked, asked: x.asked, decided: x.decided } } });
      out.edges.push({ a: id, b: pl, rel: 'of-pillar' }, { a: id, b: holder, rel: 'held-by' });
    }
  }
  out.builtin = builtin;
  return out;
}

// pillars with code that only one actor knows at least 'gyakorlott' (knowledge in one head, TERMS.md §16)
function oneHead({ nodes, edges }) {
  const list = nodes instanceof Map ? [...nodes.values()] : nodes || [];
  const byId = new Map(list.map(n => [n.id, n]));
  const code = new Set();
  for (const e of edges || []) if (e.rel === 'pillar' && String(e.a).startsWith('C:') && String(e.b).startsWith('E:')) code.add(e.b);
  const holders = new Map();
  for (const n of list) {
    if (n.layer !== 'H' || (n.state !== 'mester' && n.state !== 'gyakorlott')) continue;
    const pl = 'E:' + ((n.extra || {}).pillar || '');
    (holders.get(pl) || holders.set(pl, []).get(pl)).push(n);
  }
  const out = [];
  for (const pl of [...code].sort()) {
    const h = holders.get(pl) || [];
    if (h.length === 1) out.push({ pillar: pl, name: (byId.get(pl) || {}).title || pl.slice(2), holder: h[0] });
  }
  return out;
}

module.exports = { work, layer, oneHead, levelOf, LEVELS, DEFAULTS };
