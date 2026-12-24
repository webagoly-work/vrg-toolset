// assign.js: which session goes to which room. Pure: the page, the demo and the tests use this one file.
//   where(session, { tag? })        → { area, why, rule }          area = a division's or a special area's id
//   createSeating(layout, opts?)    → { update(sessions, { tags?, now }) → Map(sessionId → { room, area, why, rule }), free() }
// A session is a `vrg-facility-live` record (Facility/live.js). What the rules read, all of it optional:
//   name, tags, state, orchestrator, headless, div, agents[], sig { calls, read, desk, run, comm, web, art, msg, flow }
// `sig` counts the last 40 tool calls. A wrong guess is corrected by a tag: #kutatás in the session's name or Dev Night tags, or the
// tag set in the page's room panel. A tag always wins.
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else (root.VF = root.VF || {}).assign = m; })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // tag word → area. The first word of a line is the one the page writes.
  const TAGS = {
    tower: ['torony', 'tower'], hall: ['nagyprojekt', 'csarnok', 'grand'], research: ['kutatas', 'melykutatas', 'research'], test: ['kiserlet', 'proba', 'spike'],
    sci: ['labor', 'laboratorium', 'meres', 'eval'], clean: ['kulonleges', 'tiszta', 'special'], dark: ['elohivo', 'artifact'], debate: ['vita', 'tanacs', 'debate'],
    cells: ['cella', 'elkulonitett', 'izolalt'], lounge: ['piheno'], surface: ['felszin', 'rendszer'], ops: ['tervezes', 'munka'], apps: ['alkalmazas', 'terep', 'iroda'],
    lab: ['viselkedes', 'ugynok', 'hardver'], cradle: ['bolcso', 'tudas'], deep: ['melyszint', 'infra', 'repo'], look: ['latvany', 'megjelenes', 'design'],
  };
  const AREA_OF_TAG = new Map(Object.entries(TAGS).flatMap(([a, l]) => l.map(t => [t, a])));
  function tagIn(text) { for (const m of plain(text).matchAll(/#([a-z][a-z-]*)/g)) if (AREA_OF_TAG.has(m[1])) return AREA_OF_TAG.get(m[1]); return ''; }

  const sig = s => Object.assign({ calls: 0, read: 0, desk: 0, run: 0, comm: 0, web: 0, art: 0, msg: 0, flow: 0 }, s.sig);
  const words = s => plain((s.name || '') + ' ' + (s.tags || ''));
  const helpers = s => (s.agents || []).filter(a => a.state !== 'done').length;
  // The table. The first rule that says yes wins; `why` is shown in the room panel, so it is written for the reader.
  const RULES = [
    { id: 'rest', area: 'lounge', when: s => s.state === 'rest', why: () => 'több mint tíz perce végzett' },
    { id: 'orchestrator', area: 'tower', when: s => !!s.orchestrator, why: () => 'ő irányítja a többi munkamenetet' },
    { id: 'artifact', area: 'dark', when: (s, g) => g.art >= 1, why: (s, g) => 'artifactot készít (' + g.art + ' hívás a legutóbbiakból)' },
    { id: 'debate', area: 'debate', when: (s, g, w) => (g.msg >= 2 && helpers(s) >= 2) || /\b(tanacs|council|debate|vita)\b/.test(w), why: (s, g) => (g.msg >= 2 ? 'az ügynökei egymással beszélnek' : 'a neve vitát, tanácsot mond') },
    { id: 'grand', area: 'hall', when: (s, g, w) => helpers(s) >= 4 || g.flow >= 1 || /\bnagyprojekt\b/.test(w), why: (s, g) => (helpers(s) >= 4 ? helpers(s) + ' segéd dolgozik egyszerre' : g.flow ? 'munkafolyamatot futtat' : 'a neve nagyprojektet mond') },
    { id: 'research', area: 'research', when: (s, g, w) => (g.web >= 4 && g.web >= g.calls * .4) || /\b(kutatas|melykutatas|deep research|research)\b/.test(w), why: (s, g) => (g.web >= 4 ? 'a legutóbbi ' + g.calls + ' hívásból ' + g.web + ' webes' : 'a neve kutatást mond') },
    { id: 'special', area: 'clean', when: (s, g, w) => /\b(kulonleges|specialis|special)\b/.test(w), why: () => 'különleges kérésként van megjelölve' },
    { id: 'measure', area: 'sci', when: (s, g, w) => /\b(eval|evals|kiertekeles|meres|osszehasonlitas|benchmark)\b/.test(w), why: () => 'a neve mérést, kiértékelést mond' },
    { id: 'experiment', area: 'test', when: (s, g, w) => /\b(kiserlet|spike|prototipus|prototype|proba|sandbox)\b/.test(w), why: () => 'a neve kísérletet mond' },
    { id: 'headless', area: 'cells', when: s => !!s.headless, why: () => 'felügyelet nélkül, egyedül fut' },
    { id: 'division', area: s => s.div, when: s => !!s.div, why: s => (s.unit ? 'ehhez nyúl: ' + s.unit : 'a divízió fájljain dolgozik') },
    { id: 'unknown', area: 'surface', when: () => true, why: () => 'még nem derült ki, min dolgozik' },
  ];
  function where(s, { tag = '' } = {}) {
    if (s.state !== 'rest') {
      if (tag && TAGS[tag]) return { area: tag, rule: 'tag', why: 'te tetted ide' };
      const t = tagIn((s.name || '') + ' ' + (s.tags || ''));
      if (t) return { area: t, rule: 'tag', why: 'a címkéje mondja' };
    }
    const g = sig(s), w = words(s), r = RULES.find(x => x.when(s, g, w));
    return { area: typeof r.area === 'function' ? r.area(s) : r.area, rule: r.id, why: r.why(s, g) };
  }
  function focusOf(s) { const g = sig(s), k = ['desk', 'read', 'run', 'comm']; const best = k.reduce((a, b) => (g[b] > g[a] ? b : a)); return g[best] ? best : (s.station || 'desk'); }

  const SETTLE = 45e3, STAY = 150e3;        // a new area must hold this long before anyone moves; nobody changes rooms within a division sooner than STAY
  const NOW = new Set(['tag', 'rest', 'orchestrator']);   // these move at once
  function createSeating(layout, { settle = SETTLE, stay = STAY } = {}) {
    let rooms = layout.rooms.filter(r => r.div || r.area);
    const seats = new Map();                // session → { room, area, why, rule, at, next?, nextAt?, home? }
    const load = id => { let n = 0; for (const p of seats.values()) if (p.room === id) n++; return n; };
    const cap = r => r.seats || 1;
    function roomFor(s, area) {
      const list = rooms.filter(r => (r.area || r.div) === area), want = focusOf(s), open = list.filter(r => load(r.id) < cap(r));
      const hit = open.find(r => r.focus === want) || open[0];
      if (hit) return { room: hit.id };
      // full: a session of its own worktree can sit alone in a cell; anyone else shares the emptiest room of the division
      if (area !== 'cells' && s.worktree) { const c = rooms.find(r => r.area === 'cells' && !load(r.id)); if (c) return { room: c.id, over: true }; }
      const any = (list.length ? list : rooms.filter(r => r.div === 'surface')).slice().sort((a, b) => load(a.id) / cap(a) - load(b.id) / cap(b))[0];
      return any ? { room: any.id, shared: true } : null;
    }
    function put(s, w, now, old) {
      const f = roomFor(s, w.area); if (!f) return;
      seats.set(s.id, { room: f.room, area: w.area, rule: w.rule, why: w.why + (f.over ? '; a divízió tele van, ezért külön cellában' : ''), at: now, home: old && old.area !== 'lounge' ? old.room : old && old.home });
    }
    function update(list, { tags = {}, now = Date.now() } = {}) {
      const ids = new Set(list.map(s => s.id));
      for (const id of [...seats.keys()]) if (!ids.has(id)) seats.delete(id);
      for (const s of list) {
        const w = where(s, { tag: tags[s.id] }), p = seats.get(s.id);
        if (!p) { put(s, w, now); continue; }
        if (w.area !== p.area) {
          if (p.next !== w.area) { p.next = w.area; p.nextAt = now; }
          if (NOW.has(w.rule) || p.area === 'lounge' || p.rule === 'unknown' || p.rule === 'tag' || now - p.nextAt >= settle) {
            seats.delete(s.id);
            const back = p.area === 'lounge' && p.home && rooms.find(r => r.id === p.home && (r.area || r.div) === w.area && load(r.id) < cap(r));
            if (back) seats.set(s.id, { room: back.id, area: w.area, rule: w.rule, why: w.why, at: now }); else put(s, w, now, p);
          }
          continue;
        }
        p.next = ''; if (!/cellában$/.test(p.why)) { p.why = w.why; p.rule = w.rule; }
        // the same division, but other work for a while: walk over to the room made for it, if it is free
        const here = rooms.find(r => r.id === p.room), want = focusOf(s);
        if (here && here.div && here.focus !== want && now - p.at >= stay) {
          const better = rooms.find(r => r.div === here.div && r.focus === want && load(r.id) < cap(r));
          if (better) { p.room = better.id; p.at = now; }
        }
      }
      return seats;
    }
    return { update, setLayout(l) { rooms = l.rooms.filter(r => r.div || r.area); for (const [id, p] of seats) if (!rooms.some(r => r.id === p.room)) seats.delete(id); }, seats };
  }
  return { where, focusOf, tagIn, createSeating, RULES, TAGS, SETTLE, STAY };
});
