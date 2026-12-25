// helper.js — the Segéd (VRG Helper) engine: one short question or command → one reply, offline, no model.
// UMD: a classic script in a page (window.VRGHelper, after Voice/command/parse.js) and require()-able in Node (tests, the
// server, the relay, the Desktop's main process). No I/O: the knowledge base (Helper/kb/build.js) and the registries are
// passed in.
//
//   const H = VRGHelper.create({ kb, voice: VRGVoiceCommands, helper: VRGHelperCommands, parse: VRGVoiceParse })
//   H.ask(text, { now, lang, ctx }) → reply
//
// reply = { kind: 'answer' | 'command' | 'unknown', lang: 'hu' | 'en', intent, text, subject?, facts[], items[], follow[],
//           also[], note? }                                      kind 'answer': read text + facts + items aloud or show them
//       | { kind: 'command', act, slots, confirm, command, text, confidence }   the host runs act (its own action table)
//
// Words are compared exactly as the voice commands compare them (VRGVoiceParse: accent-folded, lightly stemmed, phonetic,
// an edit distance that grows with the word), so "Plannerén", "kodvarosban", "mobilon" land on their subject.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../Voice/command/parse.js'));
  else root.VRGHelper = factory(root.VRGVoiceParse);
})(typeof self !== 'undefined' ? self : this, function (P0) {
  'use strict';

  /* ------------------------------------------------------------------ the words of a question */
  // Each intent is recognised by cue phrases; a phrase counts when all its words are in the question, in order.
  // weight: the score of a whole phrase (longer and more specific phrases outrank "mi az" / "what is").
  const INTENTS = [
    { id: 'help', w: 3, cues: ['mit tudsz', 'mire vagy kepes', 'segitseg', 'sugo', 'mit kerdezhetek', 'hogyan hasznaljalak', 'help', 'what can you do', 'what can i ask'] },
    { id: 'lastWork', w: 2.2, cues: ['mikor utoljara', 'mikor legutobb', 'mikor dolgoztunk', 'mikor fejlesztettuk', 'mikor nyultunk', 'mikor volt utoljara', 'mikor volt legutobb',
      'utoljara mikor', 'when last', 'when did we last', 'when did we work', 'last time we', 'last worked', 'when was last'] },
    { id: 'lastDev', w: 2, cues: ['utolso fejlesztes', 'legutobbi fejlesztes', 'utolso munka', 'legutobbi munka', 'utolso commit', 'legutobbi commit', 'utolso valtozas',
      'legutobbi valtozas', 'mit csinaltunk utoljara', 'mit csinaltunk legutobb', 'mi tortent utoljara', 'mi volt utolso', 'mi volt legutobbi',
      'last development', 'latest development', 'last change', 'latest change', 'last commit', 'latest commit', 'recent work', 'last work', 'latest work',
      'what did we do last', 'what was our last', 'recent changes', 'legutobbi', 'legutobb', 'utolso', 'latest', 'recent'] },
    { id: 'state', w: 2, cues: ['mi helyzet', 'milyen allapot', 'allapota', 'allapot', 'hol tart', 'hogy all', 'hogy halad', 'halad', 'helyzet',
      'state', 'status', 'progress', 'how is', 'how far', 'where are we with', 'how are we doing'] },
    { id: 'open', w: 2.1, cues: ['nyitott kerdes', 'nyitott dontes', 'mi van nyitva', 'nyitva', 'nyitott', 'fuggoben', 'eldontendo', 'dontesre var', 'dontes', 'kerdesek',
      'open question', 'open decision', 'what is open', 'pending', 'undecided', 'decisions', 'decision', 'open'] },
    { id: 'period', w: 1.6, cues: ['tegnap', 'ma', 'mai', 'heten', 'het', 'mult het', 'multheten', 'honap', 'honapban', 'napja', 'napban',
      'yesterday', 'today', 'this week', 'last week', 'week', 'month', 'days'] },
    { id: 'active', w: 2, cues: ['min dolgozunk', 'mivel foglalkozunk', 'mostanaban', 'mi aktiv', 'legaktivabb', 'mi porog', 'what are we working on', 'working on', 'lately', 'most active', 'busiest'] },
    { id: 'where', w: 2, cues: ['hol van', 'hol talalom', 'hol talalhato', 'melyik mappa', 'melyik mappaban', 'eleresi ut', 'where is', 'where can i find', 'which folder', 'path of'] },
    { id: 'what', w: 1, cues: ['mi az', 'mi ez', 'mire jo', 'mit csinal', 'mi a', 'what is', 'what does', 'whats', 'tell me about', 'meselj'] },
  ];
  // question words: a sentence with one of these is a question, not a command, even if a command pattern also fits
  const QWORDS = ['mi', 'mit', 'mikor', 'hol', 'hogy', 'hogyan', 'melyik', 'milyen', 'mennyi', 'hany', 'van', 'volt', 'what', 'when', 'where', 'which', 'how', 'did', 'was', 'is', 'are', 'whats'];
  // words that never name a subject
  const STOP = ['mi', 'mit', 'mikor', 'hol', 'hogy', 'hogyan', 'melyik', 'milyen', 'van', 'volt', 'vagy', 'es', 'meg', 'mar', 'is', 'az', 'a', 'egy', 'rol', 'vel', 'ben',
    'mi', 'mink', 'nalunk', 'what', 'when', 'where', 'which', 'how', 'did', 'was', 'is', 'are', 'the', 'a', 'an', 'we', 'our', 'on', 'of', 'with', 'in', 'about', 'for', 'to', 'do', 'does', 'it',
    'vrg', 'segéd', 'kerlek', 'please', 'nekem', 'me', 'tell', 'show', 'mutasd', 'mondd', 'el', 'meg'];
  const EN_HINT = ['when', 'what', 'where', 'which', 'how', 'did', 'we', 'our', 'the', 'last', 'latest', 'state', 'status', 'open', 'today', 'yesterday', 'week', 'is', 'was',
    'are', 'working', 'work', 'on', 'of', 'show', 'find', 'search', 'help', 'questions', 'decisions', 'recent', 'changes', 'development', 'can', 'you', 'do'];
  const HU_HINT = ['mi', 'mit', 'mikor', 'hol', 'hogy', 'volt', 'van', 'utoljara', 'legutobb', 'legutobbi', 'utolso', 'helyzet', 'tegnap', 'ma', 'heten', 'het', 'nyitott', 'nyitva',
    'dolgoztunk', 'fejlesztes', 'munka', 'az', 'a', 'kerdes', 'dontes', 'allapot', 'tart', 'keresd', 'mentsd', 'nyisd'];
  const KIND_RANK = { line: 4, devlog: 3, mobile: 2, unit: 1.5, unitOnly: 1 };

  const T = {
    hu: {
      status: { live: 'kész', beta: 'teszt', dev: 'fejlesztés alatt', planned: 'terv', retire: 'kivezetve' },
      today: 'ma', yesterday: 'tegnap', daysAgo: n => `${n} napja`, never: 'ebben a történetben nincs rá commit',
      lastWork: (n, when, title, date) => `${n}: utoljára ${when} (${date}) — „${title}”.`,
      lastWorkNone: (n, from) => `${n}: ${from ? `${from} óta` : 'a tudástárban'} nincs rá commit.`,
      activity: (a, b) => `Az elmúlt 7 napban ${a}, 30 napban ${b} commit.`,
      lastDev: (when, date, title, subj) => `A legutóbbi fejlesztés ${when} (${date}): „${title}”${subj ? ` — ${subj}` : ''}.`,
      lastDevOf: (n, k) => `${n} legutóbbi ${k} commitja:`,
      state: (n, st) => `${n}${st ? ` — ${st}` : ''}.`,
      stateLast: (w, d, t) => `Utolsó munka: ${w} (${d}), „${t}”.`,
      onBranch: b => `, a ${b} ágon`,
      devlog: (name, hu, next) => `A DevLog szerint a „${name}” vonal ${hu}${next ? `; következő lépés: ${next}` : ''}.`,
      mobileStages: (l, b, p) => `A telefonon: ${l} kész, ${b} teszt, ${p} terv funkció.`,
      openN: n => n ? `${n} nyitott döntés vár rá.` : 'Nincs nyitott döntése.',
      goPhrase: (g, p) => `Kódszó: ${g}${p ? ` (${p})` : ''}.`,
      open: (n, k) => k ? `${n}: ${k} nyitott döntés.` : `${n}: nincs nyitott döntés.`,
      openAll: (k, f) => `${k} nyitott döntés van, ${f} fájlban. A legtöbb:`,
      openNone: 'Nincs nyitott döntés.',
      dflt: n => `${n} kérdés válaszra vár; amíg nincs válasz, az ajánlott A érvényes.`,
      period: (label, k, s) => k ? `${label}: ${k} commit${s ? `; érintett: ${s}` : ''}.` : `${label}: nincs commit.`,
      periodLabel: { today: 'Ma', yesterday: 'Tegnap', week: 'Az elmúlt 7 napban', lastWeek: 'Múlt héten', month: 'Az elmúlt 30 napban', days: n => `Az elmúlt ${n} napban` },
      active: s => `Az elmúlt 7 nap legaktívabb területei: ${s}.`,
      activeNone: 'Az elmúlt 7 napban nem volt commit.',
      where: (n, p) => `${n}: ${p}.`, whereNone: n => `${n}: nincs hozzá mappa a tudástárban.`,
      lives: b => `A ${b} ágon épül.`,
      what: (n, q, st) => `${n}: ${q}${st ? ` (${st})` : ''}.`,
      whatMobile: (n, b, st) => `${n} (telefon): ${b} (${st}).`,
      search: (q, k) => k ? `„${q}”: ${k} találat.` : `„${q}”: nincs találat.`,
      noSubject: 'Melyik programról vagy funkcióról kérdezel?',
      unknown: 'Ezt nem értettem. Kérdezhetsz például így:',
      help: 'Rövid kérdésekre válaszolok a VRG munkáról, gépi kapcsolat nélkül, és parancsokat adok tovább.',
      also: 'Lehet, hogy erre gondoltál:',
      stale: d => `A tudástár ${d} napos; frissítsd (node Helper/kb/build.js).`,
      cmd: { 'helper.search': 'Keresés', 'helper.save': 'Mentés', 'helper.copy': 'Másolat', 'helper.shot': 'Képernyőkép', 'helper.circle': 'Bekarikázás', open: 'Megnyitás' },
      cmdText: (what, target) => `${what}${target ? `: ${target}` : ''}.`,
      noCommands: 'Parancsot itt nem tudok végrehajtani.',
      examples: ['Mi a helyzet a Plannerrel?', 'Mikor dolgoztunk utoljára a Kódvároson?', 'Mi volt az utolsó fejlesztés?', 'Mi van nyitva a Mobile-on?', 'Mit csináltunk tegnap?', 'Hol van a Technician Pack?'],
      fact: { status: 'Állapot', last: 'Utolsó munka', n7: '7 nap', n30: '30 nap', open: 'Nyitott döntés', go: 'Kódszó', paths: 'Mappa', stage: 'Telefon', wp: 'Utolsó WP', devlog: 'DevLog' },
      commits: 'commit',
    },
    en: {
      status: { live: 'live', beta: 'beta', dev: 'in development', planned: 'planned', retire: 'retiring' },
      today: 'today', yesterday: 'yesterday', daysAgo: n => `${n} days ago`, never: 'no commit in this history',
      lastWork: (n, when, title, date) => `${n}: last work ${when} (${date}) — "${title}".`,
      lastWorkNone: (n, from) => `${n}: no commit ${from ? `since ${from}` : 'in the knowledge base'}.`,
      activity: (a, b) => `${a} commits in the last 7 days, ${b} in 30.`,
      lastDev: (when, date, title, subj) => `The latest development was ${when} (${date}): "${title}"${subj ? ` — ${subj}` : ''}.`,
      lastDevOf: (n, k) => `The latest ${k} commits on ${n}:`,
      state: (n, st) => `${n}${st ? ` — ${st}` : ''}.`,
      stateLast: (w, d, t) => `Last work: ${w} (${d}), "${t}".`,
      onBranch: b => `, on branch ${b}`,
      devlog: (name, hu, next) => `The DevLog has the "${name}" line as ${hu}${next ? `; next step: ${next}` : ''}.`,
      mobileStages: (l, b, p) => `On the phone: ${l} live, ${b} beta, ${p} planned features.`,
      openN: n => n ? `${n} open decision${n > 1 ? 's' : ''} wait${n > 1 ? '' : 's'} on it.` : 'No open decisions.',
      goPhrase: (g, p) => `Codephrase: ${g}${p ? ` (${p})` : ''}.`,
      open: (n, k) => k ? `${n}: ${k} open decision${k > 1 ? 's' : ''}.` : `${n}: no open decisions.`,
      openAll: (k, f) => `${k} open decisions in ${f} files. The most:`,
      openNone: 'No open decisions.',
      dflt: n => `${n} question${n > 1 ? 's' : ''} await${n > 1 ? '' : 's'} an answer; until then the recommended A stands.`,
      period: (label, k, s) => k ? `${label}: ${k} commits${s ? `, on ${s}` : ''}.` : `${label}: no commits.`,
      periodLabel: { today: 'Today', yesterday: 'Yesterday', week: 'In the last 7 days', lastWeek: 'Last week', month: 'In the last 30 days', days: n => `In the last ${n} days` },
      active: s => `The busiest areas of the last 7 days: ${s}.`,
      activeNone: 'No commits in the last 7 days.',
      where: (n, p) => `${n}: ${p}.`, whereNone: n => `${n}: no folder in the knowledge base.`,
      lives: b => `It is built on the ${b} branch.`,
      what: (n, q, st) => `${n}: ${q}${st ? ` (${st})` : ''}.`,
      whatMobile: (n, b, st) => `${n} (phone): ${b} (${st}).`,
      search: (q, k) => k ? `"${q}": ${k} hits.` : `"${q}": nothing found.`,
      noSubject: 'Which program or feature do you mean?',
      unknown: 'I did not get that. You can ask, for example:',
      help: 'I answer short questions about the VRG work, offline, and pass commands on.',
      also: 'Did you mean:',
      stale: d => `The knowledge base is ${d} days old; rebuild it (node Helper/kb/build.js).`,
      cmd: { 'helper.search': 'Search', 'helper.save': 'Save', 'helper.copy': 'Copy', 'helper.shot': 'Screenshot', 'helper.circle': 'Circle', open: 'Open' },
      cmdText: (what, target) => `${what}${target ? `: ${target}` : ''}.`,
      noCommands: 'I cannot run commands here.',
      examples: ['What is the state of the Planner?', 'When did we last work on Code City?', 'What was our last development?', 'What is open on Mobile?', 'What did we do yesterday?', 'Where is the Technician Pack?'],
      fact: { status: 'Status', last: 'Last work', n7: '7 days', n30: '30 days', open: 'Open decisions', go: 'Codephrase', paths: 'Folder', stage: 'Phone', wp: 'Latest WP', devlog: 'DevLog' },
      commits: '',
    },
  };

  /* ------------------------------------------------------------------ dates */
  const DAY = 864e5;
  const localDay = (d) => { const x = new Date(d); return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
  const ymd = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  function when(iso, now, L) {
    const n = Math.round((localDay(now) - localDay(Date.parse(iso))) / DAY);
    return n <= 0 ? L.today : n === 1 ? L.yesterday : L.daysAgo(n);
  }

  function create({ kb, voice, helper, parse } = {}) {
    const P = parse || P0;
    if (!P || !P.tokenize) throw new Error('VRGHelper needs VRGVoiceParse (Voice/command/parse.js)');
    if (!kb || kb.format !== 'vrg-helper-kb') throw new Error('VRGHelper needs a vrg-helper-kb knowledge base');
    if (kb.version > 1) throw new Error('VRGHelper: knowledge base version ' + kb.version + ' is newer than this engine (1)');
    const tok = s => P.tokenize(s);
    const prep = phrase => tok(phrase);
    const intents = INTENTS.map(i => ({ id: i.id, w: i.w, cues: i.cues.map(prep) }));
    const qset = new Set(QWORDS), stop = new Set(STOP), enHint = new Set(EN_HINT), huHint = new Set(HU_HINT);
    const fillers = new Set((voice && voice.fillers) || []);

    /* candidates a question can be about: subjects, DevLog lines, catalog units no subject holds */
    const cands = [];
    // DevLog lines and catalog units carry no kind of their own: marked once here, so an answer knows what it holds
    for (const l of kb.lines || []) if (!l.kind) l.kind = 'devlog';
    for (const u of kb.units || []) if (!u.subject && !u.kind) u.kind = 'unitOnly';
    for (const s of kb.subjects) for (const a of s.aliases || []) cands.push({ kind: s.kind, ref: s, alias: a, t: tok(a) });
    for (const l of kb.lines || []) for (const a of [l.name, l.id]) if (a) cands.push({ kind: 'devlog', ref: l, alias: a, t: tok(a) });
    for (const u of kb.units || []) if (!u.subject) for (const a of [u.hu, u.en]) if (a) cands.push({ kind: 'unitOnly', ref: u, alias: a, t: tok(a) });
    const subjById = new Map(kb.subjects.map(s => [s.id, s]));

    /* the command registry: the voice commands + the Segéd's own, one parser */
    const registry = voice ? Object.assign({}, voice, { commands: (voice.commands || []).concat((helper && helper.commands) || []) })
      : helper ? { commands: helper.commands, fillers: [], wake: [], yes: [], no: [] } : null;
    // what "nyisd meg …" may open: a line's own unit under each of the line's names first ("kódváros" → codecity, not the
    // Stack's "C · Kódváros" view, which the parser would otherwise rank level), then every unit by its title
    const catalogCtx = [];
    const titled = new Set((kb.units || []).flatMap(u => [u.hu, u.en]).filter(Boolean).map(t => P.fold(t)));
    for (const s of kb.subjects) if (s.kind === 'line' && s.unit) for (const a of s.aliases) if (!titled.has(P.fold(a)) || s.aliases[0] === a) catalogCtx.push({ id: s.unit, hu: a, en: '' });
    const unitById = new Map((kb.units || []).map(u => [u.id, u]));
    for (const u of kb.units || []) catalogCtx.push({ id: u.id, hu: u.hu, en: u.en });

    /* -------------------------------------------------- matching */
    // a phrase's tokens in order inside the question; returns the matched indexes or null
    function seq(phrase, Q, used) {
      let at = 0; const idx = [];
      for (const p of phrase) {
        let hit = -1;
        for (let i = at; i < Q.length; i++) {
          if (used && used.has(i)) continue;
          const short = p.norm.length <= 3 || Q[i].norm.length <= 3;
          if (short ? Q[i].norm === p.norm : P.wordSim(Q[i], p) >= 0.85) { hit = i; break; }
        }
        if (hit < 0) return null;
        idx.push(hit); at = hit + 1;
      }
      return idx;
    }
    function intentOf(Q) {
      const scored = [];
      for (const it of intents) {
        let best = null;
        for (const c of it.cues) {
          const idx = seq(c, Q);
          if (idx && (!best || c.length > best.idx.length)) best = { idx };
        }
        if (best) scored.push({ id: it.id, score: it.w * (1 + 0.6 * (best.idx.length - 1)), idx: best.idx });
      }
      scored.sort((a, b) => b.score - a.score);
      return scored;
    }
    function subjectOf(Q, skip) {
      const free = Q.map((q, i) => ({ q, i })).filter(({ q, i }) => !skip.has(i) && !stop.has(q.norm) && !fillers.has(q.norm));
      if (!free.length) return [];
      const res = [];
      for (const c of cands) {
        const at = c.t.filter(x => !stop.has(x.norm));
        if (!at.length) continue;
        let sum = 0, ok = true; const usedI = new Set();
        for (const a of at) {
          let best = 0, bi = -1;
          for (const { q, i } of free) {
            if (usedI.has(i)) continue;
            const short = a.norm.length <= 3 || q.norm.length <= 3;
            const s = short ? (q.norm === a.norm ? 1 : 0) : P.wordSim(q, a);
            if (s > best) { best = s; bi = i; }
          }
          if (best < 0.75) { ok = false; break; }
          usedI.add(bi); sum += best;
        }
        if (!ok) continue;
        const score = (sum / at.length) * (1 + 0.15 * Math.min(at.length - 1, 3)) + 0.01 * (KIND_RANK[c.kind] || 0);
        res.push({ kind: c.kind, ref: c.ref, alias: c.alias, score, used: [...usedI] });
      }
      res.sort((a, b) => b.score - a.score);
      // one row per thing
      const seen = new Set(), out = [];
      for (const r of res) { const k = r.kind + ':' + (r.ref.id || r.alias); if (seen.has(k)) continue; seen.add(k); out.push(r); }
      return out;
    }
    function langOf(Q, text) {
      if (/[áéíóöőúüű]/i.test(text)) return 'hu';
      let en = 0, hu = 0;
      for (const q of Q) { if (enHint.has(q.norm)) en++; if (huHint.has(q.norm)) hu++; }
      return en > hu ? 'en' : 'hu';
    }

    /* -------------------------------------------------- answers */
    const nameOf = (s, lang) => (s.kind === 'devlog' ? s.name : lang === 'en' ? (s.en || s.hu) : (s.hu || s.en)) || s.id;
    const statusOf = (s, L) => s.status ? (L.status[s.status] || s.status) : '';
    const dateB = (x, L) => x.date.slice(0, 10) + (x.branch ? L.onBranch(x.branch) : '');
    const commitItem = (c, now, L, lang) => ({ title: c.title, date: c.date.slice(0, 10), when: when(c.date, now, L), ref: c.sha, branch: c.branch || '',
      sub: (c.subjects || []).filter(id => subjById.get(id) && subjById.get(id).kind === 'line').map(id => nameOf(subjById.get(id), lang)).join(', ') });
    const subjCommits = (s) => kb.commits.filter(c => (c.subjects || []).includes(s.id));
    const lineFor = s => {
      if (!kb.lines || !kb.lines.length) return null;
      const r = subjectOf(tok(s.hu + ' ' + (s.en || '')), new Set()).find(x => x.kind === 'devlog');
      return r && r.score >= 1 ? r.ref : null;
    };
    const stageCount = s => {
      const ms = s.id === 'mobile' ? kb.subjects.flatMap(x => x.mobile || []) : (s.mobile || []);
      return { live: ms.filter(m => m.stage === 'live').length, beta: ms.filter(m => m.stage === 'beta').length, planned: ms.filter(m => m.stage === 'planned').length, all: ms };
    };

    function aLastWork(s, now, L, lang) {
      const n = nameOf(s, lang);
      if (s.kind === 'devlog') {
        if (!s.last) return { text: L.lastWorkNone(n, kb.historyFrom), facts: [] };
        return { text: `${n}: ${when(s.last, now, L)} (${s.last.slice(0, 10)}).`, facts: [{ k: L.fact.devlog, v: s.hu }] };
      }
      if (!s.last) return { text: L.lastWorkNone(n, kb.historyFrom), facts: [] };
      const items = subjCommits(s).slice(0, 5).map(c => commitItem(c, now, L, lang));
      return { text: L.lastWork(n, when(s.last.date, now, L), s.last.title, dateB(s.last, L)) + ' ' + L.activity(s.n7, s.n30),
        facts: [{ k: L.fact.n7, v: String(s.n7) }, { k: L.fact.n30, v: String(s.n30) }], items };
    }
    function aLastDev(now, L, lang) {
      const c = kb.commits[0];
      if (!c) return { text: L.lastWorkNone(lang === 'en' ? 'VRG' : 'A VRG', kb.historyFrom), facts: [] };
      const it = commitItem(c, now, L, lang);
      return { text: L.lastDev(it.when, dateB(c, L), c.title, it.sub), facts: [], items: kb.commits.slice(0, 8).map(x => commitItem(x, now, L, lang)) };
    }
    function aState(s, now, L, lang) {
      const n = nameOf(s, lang), parts = [], facts = [];
      if (s.kind === 'devlog') {
        parts.push(L.devlog(s.name, s.hu, s.next));
        if (s.last) parts.push(`${L.fact.last}: ${when(s.last, now, L)}.`);
        return { text: parts.join(' '), facts: [{ k: L.fact.devlog, v: s.hu }], items: (s.remaining || []).map(r => ({ title: r })) };
      }
      if (s.kind === 'unitOnly') return aWhat(s, now, L, lang);
      const st = statusOf(s, L);
      parts.push(L.state(n, st));
      if (st) facts.push({ k: L.fact.status, v: st });
      const line = lineFor(s);
      if (line) { parts.push(L.devlog(line.name, line.hu, line.next)); facts.push({ k: L.fact.devlog, v: line.hu }); }
      const sc = stageCount(s);
      if (sc.all.length > 1) { parts.push(L.mobileStages(sc.live, sc.beta, sc.planned)); facts.push({ k: L.fact.stage, v: `${sc.live} / ${sc.beta} / ${sc.planned}` }); }
      else if (sc.all.length === 1) { const m = sc.all[0]; facts.push({ k: L.fact.stage, v: `${m.title}: ${L.status[m.stage] || m.stage} (${m.wp})` }); }
      if (s.last) { parts.push(L.stateLast(when(s.last.date, now, L), dateB(s.last, L), s.last.title)); facts.push({ k: L.fact.last, v: s.last.date.slice(0, 10) }); }
      else parts.push(L.lastWorkNone(n, kb.historyFrom));
      facts.push({ k: L.fact.n30, v: String(s.n30 || 0) });
      const open = (s.open || []).filter(d => d.state === 'open'), dflt = (s.open || []).filter(d => d.state === 'default').length;
      parts.push(L.openN(open.length) + (dflt ? ' ' + L.dflt(dflt) : '')); facts.push({ k: L.fact.open, v: String(open.length) + (dflt ? ` + ${dflt} A` : '') });
      if (s.go) { const g = s.go.replace(/\.md$/, '').replace(/-/g, ' '); parts.push(L.goPhrase(g, s.goPurpose)); facts.push({ k: L.fact.go, v: g }); }
      if (s.wps && s.wps[0]) facts.push({ k: L.fact.wp, v: `${s.wps[0].id} ${s.wps[0].title} (${s.wps[0].date})` });
      return { text: parts.join(' '), facts, items: subjCommits(s).slice(0, 3).map(c => commitItem(c, now, L, lang)) };
    }
    function aOpen(s, now, L, lang) {
      if (s) {
        if (s.kind === 'devlog') return { text: L.devlog(s.name, s.hu, s.next), facts: [], items: (s.remaining || []).map(r => ({ title: r })) };
        const open = (s.open || []).filter(d => d.state === 'open'), dflt = (s.open || []).filter(d => d.state === 'default');
        return { text: L.open(nameOf(s, lang), open.length) + (dflt.length ? ' ' + L.dflt(dflt.length) : ''), facts: [],
          items: open.concat(dflt).slice(0, 10).map(d => ({ title: `${d.id} — ${d.title}`, ref: `${d.file}:${d.line}`, sub: d.state === 'default' ? 'A' : '' })) };
      }
      const open = (kb.decisions || []).filter(d => d.state === 'open');
      if (!open.length) return { text: L.openNone, facts: [] };
      const byFile = new Map(); for (const d of open) byFile.set(d.file, (byFile.get(d.file) || 0) + 1);
      const rows = [...byFile.entries()].sort((a, b) => b[1] - a[1]);
      return { text: L.openAll(open.length, rows.length), facts: rows.slice(0, 6).map(([f, k]) => ({ k: f, v: String(k) })),
        items: open.slice(0, 8).map(d => ({ title: `${d.id} — ${d.title}`, ref: `${d.file}:${d.line}` })) };
    }
    function range(Q, text, now) {
      const t0 = localDay(now), f = s => Q.some(q => q.norm === s);
      const nd = /(\d{1,3})\s*(nap|day)/i.exec(P.fold(text));
      if (nd) { const n = Math.max(1, Math.min(365, +nd[1])); return { key: 'days', n, from: t0 - (n - 1) * DAY, to: t0 + DAY }; }
      if (f('tegnap') || f('yesterday')) return { key: 'yesterday', from: t0 - DAY, to: t0 };
      if (f('ma') || f('mai') || f('today')) return { key: 'today', from: t0, to: t0 + DAY };
      if ((f('mult') && Q.some(q => /^het/.test(q.norm))) || f('multheten') || (f('last') && f('week'))) return { key: 'lastWeek', from: t0 - 13 * DAY, to: t0 - 6 * DAY };
      if (Q.some(q => /^het/.test(q.norm)) || f('week')) return { key: 'week', from: t0 - 6 * DAY, to: t0 + DAY };
      if (Q.some(q => /^honap/.test(q.norm)) || f('month')) return { key: 'month', from: t0 - 29 * DAY, to: t0 + DAY };
      return null;
    }
    function groupLine(list, lang, top = 5) {
      const by = new Map();
      for (const c of list) for (const id of c.subjects || []) { const s = subjById.get(id); if (s && s.kind === 'line') by.set(id, (by.get(id) || 0) + 1); }
      return [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, top).map(([id, k]) => `${nameOf(subjById.get(id), lang)} (${k})`).join(', ');
    }
    function aPeriod(r, s, now, L, lang) {
      const list = kb.commits.filter(c => { const t = Date.parse(c.date); return t >= r.from && t < r.to && (!s || (c.subjects || []).includes(s.id)); });
      const label = r.key === 'days' ? L.periodLabel.days(r.n) : L.periodLabel[r.key];
      const head = s ? `${label} (${nameOf(s, lang)})` : label;
      return { text: L.period(head, list.length, s ? '' : groupLine(list, lang)), facts: [], items: list.slice(0, 10).map(c => commitItem(c, now, L, lang)) };
    }
    function aActive(now, L, lang) {
      const from = localDay(now) - 6 * DAY;
      const list = kb.commits.filter(c => Date.parse(c.date) >= from);
      if (!list.length) return { text: L.activeNone, facts: [] };
      return { text: L.active(groupLine(list, lang, 6)), facts: [], items: list.slice(0, 6).map(c => commitItem(c, now, L, lang)) };
    }
    function aWhere(s, now, L, lang) {
      const n = nameOf(s, lang);
      const paths = s.kind === 'unitOnly' ? (s.dir ? [s.dir + '/'] : []) : (s.paths || []);
      if (!paths.length) return { text: L.whereNone(n), facts: [] };
      return { text: L.where(n, paths.slice(0, 4).join(', ')) + (s.branch ? ' ' + L.lives(s.branch) : ''), facts: s.go ? [{ k: L.fact.go, v: s.go }] : [], items: paths.map(p => ({ title: p })) };
    }
    function aWhat(s, now, L, lang) {
      const n = nameOf(s, lang);
      if (s.kind === 'devlog') return { text: `${s.name}: ${s.brief || s.hu}.`, facts: [{ k: L.fact.devlog, v: s.hu }] };
      if (s.kind === 'mobile' && s.mobile && s.mobile[0]) { const m = s.mobile[0]; return { text: L.whatMobile(n, m.blurb, L.status[m.stage] || m.stage), facts: [{ k: 'WP', v: m.wp }] }; }
      const q = s.qualifier || s.type || s.goPurpose || '';
      const st = statusOf(s, L);
      if (!q && s.kind === 'line') return aState(s, now, L, lang);
      return { text: L.what(n, q || '—', st), facts: st ? [{ k: L.fact.status, v: st }] : [] };
    }
    function aSearch(q, now, L, lang) {
      const W = tok(q).filter(w => !stop.has(w.norm) && w.norm.length > 1);
      if (!W.length) return { text: L.search(q, 0), facts: [], items: [] };
      const hit = text => { const T2 = tok(text); return W.filter(w => T2.some(t => P.wordSim(t, w) >= 0.85)).length / W.length; };
      const rows = [];
      for (const s of kb.subjects) { const h = Math.max(...(s.aliases || [s.hu]).map(hit)); if (h >= 1) rows.push({ score: 3 + h, title: nameOf(s, lang), sub: statusOf(s, L), ref: s.id }); }
      for (const d of kb.decisions || []) { const h = hit(d.id + ' ' + d.title); if (h >= 1) rows.push({ score: 2 + h, title: `${d.id} — ${d.title}`, ref: `${d.file}:${d.line}` }); }
      for (const c of kb.commits) { const h = hit(c.title); if (h >= 1) rows.push({ score: 1 + h, title: c.title, date: c.date.slice(0, 10), when: when(c.date, now, L), ref: c.sha }); }
      for (const l of kb.lines || []) { const h = hit(l.name + ' ' + l.brief); if (h >= 1) rows.push({ score: 2.5 + h, title: l.name, sub: l.hu, ref: 'L:' + l.id }); }
      rows.sort((a, b) => b.score - a.score);
      return { text: L.search(q, rows.length), facts: [], items: rows.slice(0, 10).map(r => { delete r.score; return r; }) };
    }

    /* -------------------------------------------------- one turn */
    function ask(text, { now = Date.now(), lang: want, ctx = {} } = {}) {
      const raw = String(text == null ? '' : text).trim();
      const Q = tok(raw);
      const lang = want === 'en' || want === 'hu' ? want : langOf(Q, raw);
      const L = T[lang];
      const base = { lang, facts: [], items: [], follow: [], also: [] };
      const staleDays = kb.built ? Math.floor((now - Date.parse(kb.built)) / DAY) : 0;
      const note = staleDays >= 2 ? L.stale(staleDays) : undefined;
      if (!Q.length) return Object.assign(base, { kind: 'unknown', intent: null, text: L.unknown, follow: L.examples.slice(0, 4) });

      const ints = intentOf(Q);
      // a question: a question mark or a question word up front; otherwise a command wins over a single weak cue word
      // ("open the stack" opens it; "what is open" asks), while a phrase cue ("utolsó fejlesztés") still makes it a question
      const qMark = /\?\s*$/.test(raw) || Q.some((q, i) => i < 2 && qset.has(q.norm));
      const strongCue = ints.length && ints[0].score >= 2.5;

      /* commands first when the sentence is not a question */
      if (registry && !qMark) {
        const r = P.parse(raw, { registry, ctx: Object.assign({ catalog: catalogCtx }, ctx) });
        if (r && r.act && r.confidence >= (strongCue ? 0.9 : 0.6)) {
          const target = Object.entries(r.slots || {}).map(([k, v]) => !v ? '' : (k === 'target' && unitById.has(v.value)) ? unitById.get(v.value).hu : (v.label || v.text || v.value)).filter(x => x && typeof x === 'string').join(', ');
          const reply = Object.assign(base, { kind: 'command', intent: 'command', act: r.act, command: r.command, slots: r.slots, confirm: !!r.confirm,
            confidence: r.confidence, text: L.cmdText(L.cmd[r.act] || r.command, target) });
          if (r.act === 'helper.search') { const q = (r.slots.text && (r.slots.text.text || r.slots.text.value)) || ''; Object.assign(reply, aSearch(String(q), now, L, lang)); reply.kind = 'answer'; reply.intent = 'search'; }
          return reply;
        }
      }

      /* a question: the intent, then what it is about (cue words are not names) */
      const skip = new Set(ints.length ? ints[0].idx : []);
      const subs = subjectOf(Q, skip);
      const top = subs[0] && subs[0].score >= 0.75 ? subs[0] : null;
      const s = top ? top.ref : null;
      const also = subs.slice(1).filter(x => top && x.score >= top.score - 0.06 && x.ref !== s).slice(0, 3).map(x => nameOf(x.ref, lang));
      let intent = ints.length ? ints[0].id : (s ? 'state' : null);
      // a time word wins over "latest" when both are there ("mi volt a legutóbbi fejlesztés tegnap")
      const r = range(Q, raw, now);
      if (r && ints.some(i => i.id === 'period') && ['lastDev', 'period', 'active', 'what'].includes(intent)) intent = 'period';
      if (intent === 'lastDev' && s) intent = 'lastWork';
      if (intent === 'lastWork' && !s) intent = 'lastDev';
      if (intent === 'what' && !s) intent = null;

      let a;
      switch (intent) {
        case 'help': a = { text: L.help, facts: [], follow: L.examples }; break;
        case 'lastWork': a = aLastWork(s, now, L, lang); break;
        case 'lastDev': a = aLastDev(now, L, lang); break;
        case 'state': a = s ? aState(s, now, L, lang) : { text: L.noSubject, facts: [], follow: L.examples.slice(0, 3) }; break;
        case 'open': a = aOpen(s, now, L, lang); break;
        case 'period': a = r ? aPeriod(r, s, now, L, lang) : aLastDev(now, L, lang); break;
        case 'active': a = aActive(now, L, lang); break;
        case 'where': a = s ? aWhere(s, now, L, lang) : { text: L.noSubject, facts: [] }; break;
        case 'what': a = aWhat(s, now, L, lang); break;
        default: {
          // nothing recognised: a command after all (a question word fooled us), else the examples
          if (registry) {
            const c = P.parse(raw, { registry, ctx: Object.assign({ catalog: catalogCtx }, ctx) });
            if (c && c.act && c.confidence >= 0.6) return Object.assign(base, { kind: 'command', intent: 'command', act: c.act, command: c.command, slots: c.slots, confirm: !!c.confirm, confidence: c.confidence, text: L.cmdText(L.cmd[c.act] || c.command, '') });
          }
          return Object.assign(base, { kind: 'unknown', intent: null, text: L.unknown, follow: L.examples.slice(0, 4), note });
        }
      }
      const subject = s ? { id: s.id, name: nameOf(s, lang), kind: s.kind } : undefined;
      return Object.assign(base, { kind: 'answer', intent, subject, also, note }, a, { facts: a.facts || [], items: a.items || [], follow: a.follow || [] });
    }

    return { ask, kb, registry, _intentOf: Q => intentOf(Q), _subjectOf: (text) => subjectOf(tok(text), new Set()) };
  }

  return { create, INTENTS, T };
});
