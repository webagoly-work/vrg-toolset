// Ötlettár — the idea store of the Ötlettér (format vrg-otlettar, version 1).
// Pure JS, no DOM: runs in a page (globalThis.Otlettar) and in Node (require). Plan: docs/otlettar/PLAN.md (P1, OT-1…OT-5).
//
//   readStore(obj)            the vrg-otlettar reader; refuses any other format or version
//   readAny(obj)              store, prototype capsule, prototype localStorage array or MindMap map → store
//   newStore / addIdea / updateIdea / link / setStage   editing, with the lifecycle rules
//   removeIdea / mergeInto    delete one idea; merge another store (capsule, room, inlet) in, private ideas skipped
//   setBody(store, id, {family, form, params, locked})   a body family for the page's bodies registry
//   bodyOf(text, seed)        the prototype's offline body (helyiTest), the same for the same text and seed
//   importTimeline / importMindMap / importPrototype / importCapsule
//   toMindMap(store)          the idea-timeline layout (ported from Otletter/timeline/build.js)
//   toCapsule / packCapsule / unpackCapsule      the prototype's Időkapszula ({ tipus: 'otletter', v: 1 })
//   sealIdea / openIdea / unsealIdea / verifyPin   private ideas: AES-GCM, key from a 4- or 6-digit PIN (PBKDF2)
//   serialize / exportStore / publicFeed           save (sealed kept) vs share (private ideas left out)
'use strict';
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Otlettar = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  const FORMAT = 'vrg-otlettar', VERSION = 1;

  // ------------------------------------------------------------------ vocabulary
  const STAGES = ['seed', 'idea', 'anchored', 'built', 'dormant', 'question'];
  // allowed moves; anchored and built need at least one piece of evidence
  const NEXT = {
    seed: ['idea', 'dormant'],
    idea: ['anchored', 'built', 'dormant', 'question'],
    question: ['idea', 'anchored', 'dormant'],
    anchored: ['built', 'dormant'],
    built: ['dormant'],
    dormant: ['idea', 'anchored'],
  };
  const NEEDS_EVIDENCE = new Set(['anchored', 'built']);
  const LINK_KINDS = ['dev', 'fork', 'merge', 'trig', 'feed', 'meth', 'look', 'rel', 'fuse'];
  const EVIDENCE_KINDS = ['commit', 'doc', 'mem', 'artifact', 'devline', 'note'];
  // timeline row type ↔ stage
  const TYPE_TO_STAGE = { B: 'built', D: 'anchored', I: 'idea', X: 'dormant', Q: 'question' };
  const STAGE_TO_TYPE = { built: 'B', anchored: 'D', idea: 'I', seed: 'I', dormant: 'X', question: 'Q' };

  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const fail = msg => { throw new Error('otlettar: ' + msg); };
  const clone = v => JSON.parse(JSON.stringify(v));

  // ------------------------------------------------------------------ bodies (the prototype's offline helyiTest, verbatim)
  const FORMAK = { lang: 'láng', hullam: 'hullám', tuske: 'tüskés ferrofolyadék', fa: 'növekvő fa', kristaly: 'kristály', spiral: 'spirálgalaxis', atom: 'atom', pulzus: 'dobogó mag', felho: 'álomfelhő', gyuru: 'gyűrűs bolygó', fogaskerek: 'fogaskerekek', csillag: 'csillag' };
  const MOZG = ['kering', 'lebeg', 'forog', 'pulzal'];
  const KULCS = [[/tűz|láng|energ|erő|lelkes|szenved|nap\b/i, 'lang'], [/víz|hullám|hang|zen|rezg|tenger|frekv/i, 'hullam'], [/mágne|ferro|fluid|folyad|tüsk/i, 'tuske'], [/fa\b|növ|kert|élet|gyök|termész|nő/i, 'fa'], [/krist|kő|szerkez|rács|geometr|szimmetr/i, 'kristaly'], [/univerz|galax|csillag|tér\b|kozm|dimenz|végtelen/i, 'spiral'], [/atom|részecs|kvant|fizik|elektr/i, 'atom'], [/szív|érzel|szeret|barát|család|közös/i, 'pulzus'], [/álom|gondol|emlék|felhő|képzel|lélek/i, 'felho'], [/bolyg|világ|föld|ország|utaz/i, 'gyuru'], [/gép|automat|robot|app|program|kód|eszköz|szerkent|motor|játék/i, 'fogaskerek']];
  const PAL = [['#7cf5d4', '#3b8cff'], ['#ffb86b', '#ff4f7b'], ['#b9a8ff', '#5b3cff'], ['#ff7ae0', '#7b2cff'], ['#9dff7a', '#11b08a'], ['#ffe36b', '#ff7a2c'], ['#6be4ff', '#a46bff']];
  function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; }
  function rnd(seed) { let s = seed || 1; return () => (s = Math.imul(s ^ s >>> 15, 2246822507) ^ Math.imul(s ^ s >>> 13, 3266489909), ((s ^= s >>> 16) >>> 0) / 4294967296); }
  function helyiTest(szoveg) {
    const h = hash(szoveg), r = rnd(h); let forma = null;
    for (const [re, f] of KULCS) if (re.test(szoveg)) { forma = f; break; }
    if (!forma) { const k = Object.keys(FORMAK); forma = k[h % k.length]; }
    const p = PAL[h % PAL.length];
    const nev = szoveg.split(/\s+/).slice(0, 4).join(' ').replace(/[.,!?;:]+$/, '');
    return { forma, szin: p[0], szin2: p[1], mozgas: MOZG[(h >>> 5) % 4], energia: .4 + r() * .5, nev: nev.length > 40 ? nev.slice(0, 38) + '…' : nev, megtestesules: 'Ez a test a szöveg ritmusából és kulcsszavaiból született, helyben.' };
  }
  function hely(seed) { const r = rnd(seed ^ 0x9e37), u = r() * 2 - 1, a = r() * Math.PI * 2, d = 260 + r() * 420, q = Math.sqrt(1 - u * u); return { x: Math.cos(a) * q * d, y: u * d * .55, z: Math.sin(a) * q * d }; }
  // seed null = the body the prototype gives a freshly dropped text; a seed = its "Új test" re-roll (text + '·' + seed)
  function bodyOf(text, seed) {
    if (typeof text !== 'string') fail('bodyOf needs text');
    return helyiTest(seed == null ? text : text + '·' + seed);
  }
  // the prototype's cleaners for imported bodies and seeds
  function tisztTest(T) { if (!T || typeof T !== 'object' || !FORMAK[T.forma]) return null; const hex = /^#[0-9a-f]{6}$/i; return { forma: T.forma, mozgas: MOZG.includes(T.mozgas) ? T.mozgas : 'lebeg', szin: hex.test(T.szin) ? T.szin : '#7cf5d4', szin2: hex.test(T.szin2) ? T.szin2 : '#5b3cff', energia: Math.max(0, Math.min(1, +T.energia || .6)), nev: String(T.nev || '').slice(0, 60), megtestesules: String(T.megtestesules || '').slice(0, 400) }; }
  function tisztMagok(M) { return Array.isArray(M) ? M.filter(m => m && typeof m.szoveg === 'string').slice(0, 5).map((m, i) => ({ id: String(m.id || ('mag' + i)).slice(0, 20), cim: String(m.cim || 'Ötletmag').slice(0, 60), szoveg: m.szoveg.slice(0, 600) })) : []; }

  // ------------------------------------------------------------------ store + reader
  function newStore(opts) {
    opts = opts || {};
    return { format: FORMAT, version: VERSION, lanes: clone(opts.lanes || []), ideas: [], links: [], privacy: null };
  }
  function blankIdea(id) {
    return { id, text: '', title: '', created: null, date: null, dateInferred: false, stage: 'seed', lane: null, tags: [],
      body: { form: null, seed: null, locked: false, legacy: null }, parents: [], seedsOf: null, seeds: [],
      evidence: [], fate: null, pos: { space: null, canvas: null }, private: false, sealed: null };
  }

  // The reader. Throws on anything it does not understand; returns a clean deep copy.
  function readStore(input) {
    const obj = typeof input === 'string' ? JSON.parse(input) : input;
    if (!isObj(obj)) fail('not an object');
    if (obj.format !== FORMAT) fail(`unknown format ${JSON.stringify(obj.format)} (expected ${FORMAT})`);
    if (obj.version !== VERSION) fail(`unknown ${FORMAT} version ${JSON.stringify(obj.version)} (this reader knows ${VERSION})`);
    if (!Array.isArray(obj.ideas) || !Array.isArray(obj.links)) fail('ideas and links must be arrays');
    const s = newStore({ lanes: Array.isArray(obj.lanes) ? obj.lanes : [] });
    for (const l of s.lanes) if (!Array.isArray(l) || typeof l[0] !== 'string') fail('a lane is [key, name, about]');
    if (obj.privacy != null) {
      const p = obj.privacy;
      if (!isObj(p) || p.kdf !== 'PBKDF2-SHA256' || !(p.iterations >= 1) || typeof p.salt !== 'string' || !isObj(p.check)) fail('bad privacy block');
      s.privacy = clone(p);
    }
    const ids = new Set();
    for (const raw of obj.ideas) {
      if (!isObj(raw) || typeof raw.id !== 'string' || !raw.id) fail('an idea needs an id');
      if (ids.has(raw.id)) fail('duplicate idea id ' + raw.id);
      if (!STAGES.includes(raw.stage)) fail(`idea ${raw.id}: unknown stage ${raw.stage}`);
      ids.add(raw.id);
      const i = Object.assign(blankIdea(raw.id), clone(raw));
      i.body = Object.assign(blankIdea('').body, i.body || {});
      i.pos = Object.assign({ space: null, canvas: null }, i.pos || {});
      for (const e of i.evidence) if (!EVIDENCE_KINDS.includes(e.kind)) fail(`idea ${i.id}: unknown evidence kind ${e.kind}`);
      if (i.private && !isObj(i.sealed)) fail(`idea ${i.id}: private without its sealed part`);
      s.ideas.push(i);
    }
    for (const raw of obj.links) {
      if (!isObj(raw) || !ids.has(raw.from) || !ids.has(raw.to)) fail(`link ${raw && raw.from} → ${raw && raw.to}: unknown id`);
      if (!LINK_KINDS.includes(raw.kind)) fail(`link ${raw.from} → ${raw.to}: unknown kind ${raw.kind}`);
      s.links.push({ from: raw.from, to: raw.to, kind: raw.kind, inferred: !!raw.inferred });
    }
    return s;
  }

  // Any input the Ötlettér knows → a store. Anything else is refused.
  function readAny(input) {
    const obj = typeof input === 'string' ? JSON.parse(input) : input;
    if (Array.isArray(obj)) return importPrototype(obj);
    if (isObj(obj) && 'format' in obj) return readStore(obj);
    if (isObj(obj) && 'tipus' in obj) return importCapsule(obj);
    if (isObj(obj) && Array.isArray(obj.nodes) && Array.isArray(obj.edges)) return importMindMap(obj);
    if (isObj(obj) && Array.isArray(obj.NODES) && Array.isArray(obj.LINKS)) return importTimeline(obj);
    fail('unknown input: not a vrg-otlettar store, an Ötlettér capsule or list, a MindMap map or a timeline dataset');
  }

  // ------------------------------------------------------------------ editing
  const byId = (s, id) => s.ideas.find(i => i.id === id);
  function need(s, id) { const i = byId(s, id); if (!i) fail('no idea ' + id); return i; }
  let counter = 0;
  function makeId(now) { counter = (counter + 1) % 1296; return 'o-' + Math.floor(now).toString(36) + counter.toString(36).padStart(2, '0'); }

  function addIdea(s, text, opts) {
    opts = opts || {};
    if (typeof text !== 'string' || !text.trim()) fail('an idea needs text');
    const now = opts.now != null ? opts.now : Date.now();
    const id = opts.id || makeId(now);
    if (byId(s, id)) fail('duplicate idea id ' + id);
    const i = blankIdea(id);
    i.text = text; i.title = opts.title != null ? opts.title : bodyOf(text, null).nev;
    i.created = new Date(now).toISOString(); i.date = opts.date || i.created.slice(0, 10);
    i.stage = opts.stage || 'seed';
    if (!STAGES.includes(i.stage)) fail('unknown stage ' + i.stage);
    i.lane = opts.lane || null;
    i.body.form = bodyOf(text, null).forma;
    s.ideas.push(i);
    return i;
  }
  // Fields an update may touch. stage goes through setStage, privacy through seal/unseal.
  const EDITABLE = ['text', 'title', 'date', 'dateInferred', 'lane', 'tags', 'parents', 'seedsOf', 'seeds', 'evidence', 'fate', 'pos'];
  function updateIdea(s, id, patch) {
    const i = need(s, id);
    if (i.private) fail(`idea ${id} is private: open it with the PIN first`);
    for (const k of Object.keys(patch)) {
      if (!EDITABLE.includes(k)) fail('cannot update ' + k);
      i[k] = clone(patch[k]);
    }
    if ('text' in patch && !i.body.locked) i.body.form = bodyOf(i.text, i.body.seed).forma;
    return i;
  }
  // "Új test": a new seed gives a new body; locked keeps it.
  function rerollBody(s, id, seed) {
    const i = need(s, id);
    if (i.body.locked) fail(`idea ${id}: the body is locked`);
    i.body.seed = seed; i.body.legacy = null; i.body.form = bodyOf(i.text, seed).forma;
    return i;
  }
  // A body family (HARNESS §2.2): family, form, params (small JSON, ≤ 1 KB) and locked. The text still decides the
  // prototype body; a family body is chosen by the page's bodies registry.
  const BODY_KEYS = ['family', 'form', 'params', 'locked'];
  function setBody(s, id, patch) {
    const i = need(s, id);
    if (i.private) fail(`idea ${id} is private`);
    for (const k of Object.keys(patch || {})) {
      if (!BODY_KEYS.includes(k)) fail('cannot set body.' + k);
      if (k === 'family' && patch.family != null && !/^[a-z][a-z0-9-]{0,40}$/.test(patch.family)) fail('bad body family ' + patch.family);
      if (k === 'form' && (typeof patch.form !== 'string' || !/^[a-z][a-z0-9-]{0,40}$/.test(patch.form))) fail('bad body form ' + patch.form);
      if (k === 'params' && patch.params != null && (!isObj(patch.params) || JSON.stringify(patch.params).length > 1024)) fail('body params: an object of at most 1 KB');
    }
    for (const k of Object.keys(patch || {})) i.body[k] = k === 'locked' ? !!patch[k] : clone(patch[k]);
    return i;
  }
  function addEvidence(s, id, kind, ref) {
    if (!EVIDENCE_KINDS.includes(kind)) fail('unknown evidence kind ' + kind);
    const i = need(s, id); if (i.private) fail(`idea ${id} is private`);
    i.evidence.push({ kind, ref: String(ref) });
    return i;
  }
  function canMove(i, to) { return (NEXT[i.stage] || []).includes(to); }
  function setStage(s, id, to, opts) {
    const i = need(s, id);
    if (!STAGES.includes(to)) fail('unknown stage ' + to);
    if (i.stage === to) return i;
    if (!canMove(i, to)) fail(`idea ${id}: ${i.stage} → ${to} is not a lifecycle step`);
    if (NEEDS_EVIDENCE.has(to) && !i.evidence.length && !i.private) fail(`idea ${id}: ${to} needs evidence first`);
    i.stage = to;
    if (opts && opts.fate !== undefined) i.fate = opts.fate;
    return i;
  }
  function link(s, from, to, kind, inferred) {
    need(s, from); need(s, to);
    if (from === to) fail('a link needs two ideas');
    if (!LINK_KINDS.includes(kind)) fail('unknown link kind ' + kind);
    if (kind === 'rel') inferred = true;   // threads are suggestions, never trusted
    if (s.links.some(l => l.from === from && l.to === to && l.kind === kind)) return null;
    const l = { from, to, kind, inferred: !!inferred };
    s.links.push(l);
    return l;
  }
  // Összeolvasztás: two parents → one child with fuse links (the offline rule: the two texts joined)
  function fuse(s, a, b, opts) {
    opts = opts || {};
    const A = need(s, a), B = need(s, b);
    if (A.private || B.private) fail('a private idea cannot be fused');
    const c = addIdea(s, opts.text || (A.text + ' + ' + B.text), { now: opts.now, id: opts.id, stage: 'idea' });
    c.parents = [a, b];
    link(s, a, c.id, 'fuse'); link(s, b, c.id, 'fuse');
    return c;
  }
  // Törlés: the idea and every link touching it go; children keep its id in parents (the page says "no longer here").
  function removeIdea(s, id) {
    const i = need(s, id);
    s.ideas = s.ideas.filter(x => x !== i);
    s.links = s.links.filter(l => l.from !== id && l.to !== id);
    return i;
  }
  // Merge another store (a capsule, a room, an inlet) into s: ideas s lacks, and links whose two ends s then knows.
  // Private ideas of the other store are skipped (they are sealed with someone else's key). Returns the added ids.
  function mergeInto(s, other) {
    const o = readStore(other);
    const have = new Set(s.ideas.map(i => i.id)), added = [];
    for (const i of o.ideas) {
      if (i.private || have.has(i.id)) continue;
      s.ideas.push(i); have.add(i.id); added.push(i.id);
    }
    for (const l of o.links) {
      if (!have.has(l.from) || !have.has(l.to)) continue;
      if (isPrivate(o, l.from) || isPrivate(o, l.to)) continue;
      if (s.links.some(x => x.from === l.from && x.to === l.to && x.kind === l.kind)) continue;
      s.links.push(l);
    }
    for (const L of o.lanes) if (!s.lanes.some(x => x[0] === L[0])) s.lanes.push(L);
    return added;
  }

  // ------------------------------------------------------------------ importers
  const REPOS = ['data-vault-lf', 'living-space3d', 'torony', 'vrg-share'];
  function evidenceKind(part) {
    if (/^https?:\/\//.test(part)) return 'artifact';
    if (/^mem:/.test(part)) return 'mem';
    if (/^(inferred|ask)\b/.test(part)) return 'note';
    if (/^(state\/|devline )/.test(part)) return 'devline';
    if (REPOS.some(r => part.startsWith(r + ' '))) return 'commit';
    if (/^[0-9a-f]{7,8}( … [0-9a-f]{7,8})?$/.test(part)) return 'commit';
    if (/\/|\.\w{2,4}$/.test(part)) return 'doc';
    return 'note';
  }
  // An evidence string → parts kept verbatim, so evidenceText() gives the same string back.
  function parseEvidence(ev) {
    if (!ev) return [];
    return String(ev).split(', ').map(ref => ({ kind: evidenceKind(ref), ref }));
  }
  const evidenceText = list => list.map(e => e.ref).join(', ');

  // Otletter/timeline/data.js ({ LANES, NODES, LINKS }) → store. Nothing is dropped: type → stage, evidence, fate, ~date.
  function importTimeline(data) {
    if (!data || !Array.isArray(data.NODES) || !Array.isArray(data.LINKS)) fail('not a timeline dataset');
    const s = newStore({ lanes: data.LANES || [] });
    for (const [id, lane, date, type, title, brief, ev, fate] of data.NODES) {
      if (!TYPE_TO_STAGE[type]) fail(`timeline row ${id}: unknown type ${type}`);
      if (byId(s, id)) fail('duplicate idea id ' + id);
      const i = blankIdea(id);
      i.text = brief; i.title = title; i.lane = lane;
      i.date = date.replace('~', ''); i.dateInferred = date.startsWith('~');
      i.stage = TYPE_TO_STAGE[type]; i.evidence = parseEvidence(ev); i.fate = fate === undefined ? null : fate;
      i.body.form = bodyOf(brief, null).forma;
      s.ideas.push(i);
    }
    for (const [a, b, kind, inf] of data.LINKS) {
      if (!byId(s, a) || !byId(s, b)) fail(`timeline link ${a} → ${b}: unknown id`);
      if (!LINK_KINDS.includes(kind)) fail(`timeline link ${a} → ${b}: unknown kind ${kind}`);
      s.links.push({ from: a, to: b, kind, inferred: !!inf });
    }
    return s;
  }
  // The text of a data.js file (as a page would read it) → the same object require() gives.
  function timelineFromSource(src) {
    const module = { exports: {} };
    new Function('module', 'exports', 'require', src)(module, module.exports, () => { fail('data.js may not require'); });
    return module.exports;
  }

  // The prototype's localStorage 'otletter' array → store.
  function importPrototype(list) {
    if (!Array.isArray(list)) fail('the prototype list is an array');
    const s = newStore();
    for (const o of list) {
      if (!o || typeof o.id !== 'string' || typeof o.szoveg !== 'string' || !o.szoveg.trim()) continue;
      if (byId(s, o.id)) continue;
      const i = blankIdea(o.id);
      const ms = +o.ido || 0;
      i.text = o.szoveg; i.created = new Date(ms).toISOString(); i.date = i.created.slice(0, 10);
      i.stage = 'idea';
      const legacy = tisztTest(o.test);
      i.title = legacy && legacy.nev ? legacy.nev : bodyOf(o.szoveg, null).nev;
      i.body = { form: legacy ? legacy.forma : bodyOf(o.szoveg, null).forma, seed: null, locked: !!legacy, legacy };
      const h = o.hely;
      i.pos.space = h && isFinite(h.x) && isFinite(h.y) && isFinite(h.z) ? { x: +h.x, y: +h.y, z: +h.z } : null;
      i.parents = Array.isArray(o.szulok) ? o.szulok.filter(x => typeof x === 'string').slice(0, 2) : [];
      i.seeds = tisztMagok(o.magok).map(m => ({ id: m.id, title: m.cim, text: m.szoveg }));
      s.ideas.push(i);
    }
    for (const i of s.ideas) for (const p of i.parents) if (byId(s, p)) link(s, p, i.id, 'fuse');
    return s;
  }
  // The prototype's capsule object (after unpacking) → store. Refuses any other tipus or version.
  function importCapsule(obj) {
    if (!isObj(obj) || obj.tipus !== 'otletter') fail(`unknown capsule tipus ${JSON.stringify(obj && obj.tipus)}`);
    if (obj.v !== 1) fail(`unknown capsule version ${JSON.stringify(obj.v)}`);
    if (!Array.isArray(obj.otletek)) fail('the capsule has no otletek');
    return importPrototype(obj.otletek);
  }

  // A MindMap map → store. A map built from the timeline gives back date, stage, evidence, fate and lanes;
  // any other map gives its bubbles as ideas and its edges as links.
  const TAG_TO_STAGE = { built: 'built', doc: 'anchored', inferred: 'idea', dormant: 'dormant', question: 'question' };
  function importMindMap(map) {
    if (!isObj(map) || !Array.isArray(map.nodes) || !Array.isArray(map.edges)) fail('not a MindMap map');
    const frameIds = new Set(map.nodes.map(n => n.in).filter(Boolean));
    const timeline = /idea timeline/i.test((map.meta && map.meta.projekt) || map.title || '');
    const s = newStore();
    const layerKind = {};
    for (const L of map.layers || []) layerKind[L.id] = String(L.id).replace(/^L_/, '');
    for (const f of map.nodes.filter(n => frameIds.has(n.id))) {
      const key = String(f.id).replace(/^F_/, '');
      const head = map.nodes.find(n => n.id === 'H_' + key);
      const about = head ? String(head.body || '').split('\n\n')[0] : '';
      s.lanes.push([key, f.title, about]);
    }
    const skip = n => frameIds.has(n.id) || (timeline && (/^(H_|LEG$|T[az])/.test(n.id)));
    const heights = {};
    for (const n of map.nodes) {
      if (skip(n)) continue;
      const i = blankIdea(n.id);
      let title = String(n.title || '');
      const paras = String(n.body || '').split('\n\n');
      const m = /^`(\d{4}-\d{2}-\d{2})`( ≈)? · /.exec(paras[0] || '');
      if (m) {
        i.date = m[1]; i.dateInferred = !!m[2];
        let rest = paras.slice(1);
        const fateP = rest.find(p => p.startsWith('**Fate:** '));
        if (fateP) i.fate = fateP.slice(10);
        const evP = rest.length > 1 && /^\*[^*].*\*$/.test(rest[rest.length - 1]) ? rest[rest.length - 1] : null;
        if (evP) i.evidence = parseEvidence(evP.slice(1, -1));
        rest = rest.filter(p => p !== fateP && p !== evP);
        i.text = rest.join('\n\n');
      } else i.text = String(n.body || '');
      const tag = (n.tags || []).find(t => TAG_TO_STAGE[t]);
      i.stage = tag ? TAG_TO_STAGE[tag] : 'idea';
      if (tag === 'inferred') title = title.replace(/^≈ /, '');
      if (tag === 'dormant') title = title.replace(/^◌ /, '');
      i.title = title;
      i.lane = n.in ? String(n.in).replace(/^F_/, '') : null;
      i.body.form = bodyOf(i.text || title, null).forma;
      i.pos.canvas = { x: n.x, y: n.y, w: n.w, h: n.h };
      heights[n.id] = n.h;
      s.ideas.push(i);
    }
    for (const e of map.edges) {
      if (!byId(s, e.a) || !byId(s, e.b)) continue;
      const st = e.style || {};
      const kind = e.layer ? layerKind[e.layer] || 'rel' : (st.stroke ? 'dev' : 'rel');
      s.links.push({ from: e.a, to: e.b, kind: LINK_KINDS.includes(kind) ? kind : 'rel', inferred: !!st.dash || kind === 'rel' });
    }
    return s;
  }

  // ------------------------------------------------------------------ exporter: the idea-timeline layout (from build.js)
  const TL = {
    TYPE: {
      B: { kind: 'done', tag: 'built', word: 'anchor · built' },
      D: { kind: 'info', tag: 'doc', word: 'anchor · document' },
      I: { kind: 'dim', tag: 'inferred', word: 'inferred step', pre: '≈ ' },
      X: { kind: 'todo', tag: 'dormant', word: 'idea · not built', pre: '◌ ' },
      Q: { kind: 'warn', tag: 'question', word: 'open question' },
    },
    KIND: {
      fork: { name: 'Fork — branches off', color: '#b4a7e6' },
      merge: { name: 'Merge / absorbed into', color: '#e4877d' },
      trig: { name: 'Triggered — need surfaced', color: '#e3be7b' },
      feed: { name: 'Feeds — data or tech reused', color: '#6fa8dc' },
      meth: { name: 'Method carried over', color: '#8bcca1' },
      look: { name: 'Look carried over', color: '#d79ad0' },
    },
    DEV_STROKE: '#dfe9ee',
  };
  const LEGEND = [
    'Time runs **left → right**. One framed lane per line of work; inside a lane, ideas that would collide drop to the next track.',
    '| bubble | meaning |\n|---|---|\n| green | anchor: built tool / feature |\n| blue | anchor: document, plan, pack |\n| grey ≈ | inferred step (motivation, need) |\n| ◌ | idea written down, not built |\n| amber ? | question: motivation unknown |',
    'White wires = develops into. Coloured wires are layers (toggle them in the layer panel): fork, merge / absorbed, triggered, feeds, method, look. **Dashed = inferred link.**',
    'Before 09-10 the scale is compressed (50 px/day, then 180). A bubble may sit up to half a day right of its date to avoid a collision; the exact date is its first line.',
  ].join('\n\n');

  // store → MindMap map. Private ideas, ideas without a date and links touching them are left out.
  // opts: measured {id: px}, today 'YYYY-MM-DD' (default: the latest date), title.
  function toMindMap(store, opts) {
    opts = opts || {};
    const MEASURED = opts.measured || {};
    const BOX_PAD = 26, BOX_HEAD = 34, COLLAPSED_H = 28;
    const DAY = 864e5, D0 = Date.UTC(2026, 7, 14), KNEE = Date.UTC(2026, 8, 10);
    const PX_SLOW = 50, PX_FAST = 180, X0 = 560, NUDGE = 90, W = 252, HEAD_W = 400;
    const ms = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
    const X = d => { const t = ms(d); const slow = Math.min(t, KNEE) - D0, fast = Math.max(0, t - KNEE); return Math.round(X0 + slow / DAY * PX_SLOW + fast / DAY * PX_FAST); };
    function estH(body, w, tags) {
      const cpl = Math.floor((w - 26) / 6.7);
      const paras = body.split(/\n\n+/);
      const lines = paras.reduce((a, p) => a + Math.max(1, Math.ceil(p.replace(/[*`]/g, '').length / cpl)), 0);
      return 38 + lines * 17 + paras.length * 9 + (tags ? 26 : 0);
    }
    const ideas = store.ideas.filter(i => !i.private && i.date);
    const skipped = store.ideas.filter(i => !ideas.includes(i)).map(i => i.id);
    const lanes = store.lanes.slice();
    if (ideas.some(i => !lanes.some(l => l[0] === i.lane))) lanes.push(['_', 'Unsorted', 'Ideas not yet placed in a line of work.']);
    const laneOf = i => lanes.some(l => l[0] === i.lane) ? i.lane : '_';
    const TODAY = opts.today || ideas.reduce((m, i) => i.date > m ? i.date : m, '0000');

    const nodes = [], edges = [], byIdM = new Map();
    for (const i of ideas) {
      const T = TL.TYPE[STAGE_TO_TYPE[i.stage]];
      const ev = evidenceText(i.evidence);
      const parts = [`\`${i.date}\`${i.dateInferred ? ' ≈' : ''} · ${T.word}`, i.text];
      if (i.fate) parts.push(`**Fate:** ${i.fate}`);
      if (ev && ev !== 'ask' && !/^inferred/.test(ev)) parts.push(`*${ev}*`);
      const body = parts.join('\n\n');
      const tags = [T.tag].concat(i.fate ? ['fate'] : []);
      const n = { id: i.id, x: X(i.date), y: 0, w: W, h: MEASURED[i.id] || estH(body, W, true), kind: T.kind,
        title: (T.pre || '') + i.title, tags, body, _lane: laneOf(i), _date: i.date };
      nodes.push(n); byIdM.set(i.id, n);
    }
    const legend = { id: 'LEG', x: 40, y: 40, w: 470, h: MEASURED.LEG || 470, kind: 'info',
      title: (opts.title || 'VRG idea timeline') + ' — how to read', tags: [], body: LEGEND };
    nodes.push(legend); byIdM.set('LEG', legend);

    const ticks = [];
    function tickRow(y, tag) {
      for (let t = Date.UTC(2026, 7, 17); t <= ms(TODAY); t += 7 * DAY) {
        const d = new Date(t).toISOString().slice(0, 10);
        ticks.push({ id: `T${tag}${d.slice(5)}`, x: X(d) - 4, y, w: 92, h: 60, collapsed: true, kind: 'dim',
          title: '▏' + d.slice(5), tags: [], body: 'Monday ' + d });
      }
      ticks.push({ id: `T${tag}today`, x: X(TODAY) + 96, y, w: 112, h: 60, collapsed: true, kind: 'warn',
        title: '▏today ' + TODAY.slice(5), tags: [], body: 'Map built ' + TODAY });
    }
    let cursor = legend.y + legend.h + 70;
    tickRow(cursor, 'a'); cursor += COLLAPSED_H + 46;
    const frames = [];
    for (const [key, name, about] of lanes) {
      const members = nodes.filter(n => n._lane === key).sort((a, b) => a.x - b.x || a.id.localeCompare(b.id));
      if (!members.length) continue;
      const head = { id: 'H_' + key, x: 40 + BOX_PAD, y: 0, w: HEAD_W, h: 0, kind: 'info', title: name, tags: [],
        body: about + '\n\n' + `${members.length} points · ${members[0]._date} → ${members[members.length - 1]._date}` };
      head.h = MEASURED[head.id] || estH(head.body, HEAD_W, false);
      const tracks = [];
      for (const n of members) {
        let t = tracks.findIndex(r => r + 26 <= n.x + NUDGE);
        if (t < 0) { t = tracks.length; tracks.push(-1e9); }
        n.x = Math.max(n.x, tracks[t] + 26);
        tracks[t] = n.x + n.w; n._track = t;
      }
      const trackH = Math.max(...members.map(n => n.h)) + 24;
      const top = cursor + BOX_PAD + BOX_HEAD;
      members.forEach(n => { n.y = top + n._track * trackH; });
      head.y = top;
      const all = members.concat(head);
      const x0 = Math.min(...all.map(n => n.x)), x1 = Math.max(...all.map(n => n.x + n.w));
      const y1 = Math.max(...all.map(n => n.y + n.h));
      const F = { id: 'F_' + key, x: x0 - BOX_PAD, y: top - BOX_PAD - BOX_HEAD, w: x1 - x0 + BOX_PAD * 2,
        h: y1 - top + BOX_PAD * 2 + BOX_HEAD, kind: 'dim', title: name, tags: [], body: '' };
      all.forEach(n => { n.in = F.id; });
      nodes.push(head); byIdM.set(head.id, head);
      frames.push(F);
      cursor = F.y + F.h + 44;
    }
    tickRow(cursor, 'z');
    nodes.unshift(...frames);
    nodes.push(...ticks);

    const layers = Object.entries(TL.KIND).map(([k, v]) => ({ id: 'L_' + k, name: v.name, color: v.color, on: true }));
    const shown = store.links.filter(l => byIdM.has(l.from) && byIdM.has(l.to));
    shown.forEach((l, k) => {
      const e = { id: 'e' + (k + 1), a: l.from, b: l.to, label: '' };
      const st = {};
      if (l.kind === 'dev') { st.stroke = TL.DEV_STROKE; st.width = 2; } else if (TL.KIND[l.kind]) e.layer = 'L_' + l.kind;
      if (l.inferred) { st.dash = '6 5'; st.opacity = '.85'; }
      if (Object.keys(st).length) e.style = st;
      edges.push(e);
    });
    const clean = nodes.map(n => { const o = Object.assign({}, n); delete o._lane; delete o._date; delete o._track; return o; });
    const doc = { v: 1, seq: 5000, title: opts.title || 'VRG idea timeline', nodes: clean, edges, layers,
      theme: { name: 'melyviz', L: 7.5 }, wire: 'curve', showWiki: false,
      meta: { projekt: opts.title || 'VRG idea timeline', datum: TODAY, verzio: opts.verzio || 'v2' },
      view: { x: 0, y: 0, k: 0.3 } };
    return { doc, skipped };
  }
  // store → timeline rows (the data.js shape), for checking that nothing was lost
  function toTimeline(store) {
    return {
      LANES: clone(store.lanes),
      NODES: store.ideas.filter(i => !i.private).map(i => {
        const row = [i.id, i.lane, (i.dateInferred ? '~' : '') + i.date, STAGE_TO_TYPE[i.stage], i.title, i.text, evidenceText(i.evidence)];
        if (i.fate != null) row.push(i.fate);
        return row;
      }),
      LINKS: store.links.filter(l => !isPrivate(store, l.from) && !isPrivate(store, l.to))
        .map(l => l.inferred ? [l.from, l.to, l.kind, 1] : [l.from, l.to, l.kind]),
    };
  }

  // ------------------------------------------------------------------ exporter: the prototype's capsule
  const capsuleId = id => /^[a-z0-9]{4,24}$/i.test(id) ? id : ('vrg' + id.replace(/[^a-z0-9]/gi, '')).slice(0, 24);
  // store → { tipus: 'otletter', v: 1, ido, otletek }. Private ideas never go in.
  function toCapsule(store, opts) {
    opts = opts || {};
    const pub = store.ideas.filter(i => !i.private);
    const idMap = new Map(pub.map(i => [i.id, capsuleId(i.id)]));
    return {
      tipus: 'otletter', v: 1, ido: opts.now != null ? opts.now : Date.now(),
      otletek: pub.map(i => {
        const cid = idMap.get(i.id);
        const ms = Date.parse(i.created || (i.date + 'T12:00:00Z'));
        return {
          id: cid, szoveg: i.text,
          test: i.body.legacy ? clone(i.body.legacy) : bodyOf(i.text, i.body.seed),
          hely: i.pos.space ? clone(i.pos.space) : hely(hash(cid)),
          ido: ms, szulok: i.parents.filter(p => idMap.has(p)).map(p => idMap.get(p)),
          magok: i.seeds.map(m => ({ id: m.id, cim: m.title, szoveg: m.text })),
        };
      }),
    };
  }
  // capsule object ⇄ the base64url + zlib (deflate) text the prototype pastes. Uses the platform's CompressionStream.
  async function packCapsule(obj) {
    const cs = new Blob([new TextEncoder().encode(JSON.stringify(obj))]).stream().pipeThrough(new CompressionStream('deflate'));
    const buf = new Uint8Array(await new Response(cs).arrayBuffer());
    let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function unpackCapsule(str) {
    const b = str.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/'), bin = atob(b + '='.repeat((4 - b.length % 4) % 4));
    const u = Uint8Array.from(bin, c => c.charCodeAt(0));
    const ds = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'));
    return JSON.parse(await new Response(ds).text());
  }

  // ------------------------------------------------------------------ private ideas (OT-5)
  // A 4- or 6-digit PIN → PBKDF2-SHA256 (random salt per store, ITERATIONS) → AES-GCM-256.
  // Sealed: text, title, seeds, evidence, fate, tags, the body seed and the claude-made body. Clear: id, date, created,
  // stage, lane, body form, links. The PIN and the key are never stored; the page keeps the key for its session.
  const ITERATIONS = 310000;
  const SEALED_FIELDS = ['text', 'title', 'seeds', 'evidence', 'fate', 'tags'];
  const CHECK = 'vrg-otlettar pin check';
  const subtle = () => { const c = globalThis.crypto; if (!c || !c.subtle) fail('WebCrypto is not available'); return c.subtle; };
  const b64 = u8 => { let s = ''; for (const x of u8) s += String.fromCharCode(x); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  function checkPin(pin) { if (typeof pin !== 'string' || !/^(\d{4}|\d{6})$/.test(pin)) fail('the PIN is 4 or 6 digits'); }
  async function deriveKey(store, pin) {
    checkPin(pin);
    if (!store.privacy) fail('this store has no PIN yet');
    const base = await subtle().importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(store.privacy.salt), iterations: store.privacy.iterations },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function encryptJSON(key, value) {
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(value))));
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function decryptJSON(key, box) {
    let pt;
    try { pt = await subtle().decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct)); }
    catch (e) { fail('wrong PIN (or the sealed data was changed)'); }
    return JSON.parse(new TextDecoder().decode(pt));
  }
  // Set the store's PIN once: a random salt and a check value. A key or PIN may be passed to the calls below.
  async function setPin(store, pin, opts) {
    checkPin(pin);
    if (store.privacy) fail('this store already has a PIN');
    const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
    store.privacy = { kdf: 'PBKDF2-SHA256', iterations: (opts && opts.iterations) || ITERATIONS, salt: b64(salt), check: null };
    const key = await deriveKey(store, pin);
    store.privacy.check = await encryptJSON(key, CHECK);
    return key;
  }
  async function keyFor(store, pinOrKey) {
    const key = typeof pinOrKey === 'string' ? await deriveKey(store, pinOrKey) : pinOrKey;
    if ((await decryptJSON(key, store.privacy.check)) !== CHECK) fail('wrong PIN');
    return key;
  }
  async function verifyPin(store, pin) { try { await keyFor(store, pin); return true; } catch (e) { return false; } }
  async function sealIdea(store, id, pinOrKey) {
    const i = need(store, id);
    if (i.private) return i;
    if (!store.privacy) fail('set a PIN first (setPin)');
    const key = await keyFor(store, pinOrKey);
    const secret = {};
    for (const f of SEALED_FIELDS) secret[f] = i[f];
    secret.bodySeed = i.body.seed; secret.bodyLegacy = i.body.legacy; secret.posSpace = i.pos.space;
    i.sealed = await encryptJSON(key, secret);
    i.private = true;
    i.text = ''; i.title = ''; i.seeds = []; i.evidence = []; i.fate = null; i.tags = [];
    i.body = { form: i.body.form, seed: null, locked: true, legacy: null };
    i.pos.space = null;
    return i;
  }
  // The open text of a private idea, for this session's view; the store is not changed.
  async function openIdea(store, id, pinOrKey) {
    const i = need(store, id);
    if (!i.private) return clone(i);
    const key = await keyFor(store, pinOrKey);
    const secret = await decryptJSON(key, i.sealed);
    const o = clone(i);
    for (const f of SEALED_FIELDS) o[f] = secret[f];
    o.body.seed = secret.bodySeed; o.body.legacy = secret.bodyLegacy; o.pos.space = secret.posSpace;
    return o;
  }
  // Make a private idea public again (needs the PIN).
  async function unsealIdea(store, id, pinOrKey) {
    const o = await openIdea(store, id, pinOrKey);
    o.private = false; o.sealed = null;
    o.body.locked = !!o.body.legacy;
    const k = store.ideas.findIndex(x => x.id === id);
    store.ideas[k] = o;
    return o;
  }
  function isPrivate(store, id) { const i = byId(store, id); return !!(i && i.private); }

  // ------------------------------------------------------------------ save vs share
  // serialize: the whole store for saving on this machine (private ideas stay sealed, the PIN is not in it).
  function serialize(store) { return JSON.stringify(readStore(store), null, 1); }
  // exportStore: a store to hand to someone else. Private ideas and their links are left out, and the privacy block too.
  function exportStore(store) {
    const s = readStore(store);
    const priv = new Set(s.ideas.filter(i => i.private).map(i => i.id));
    s.ideas = s.ideas.filter(i => !priv.has(i.id));
    for (const i of s.ideas) i.parents = i.parents.filter(p => !priv.has(p));
    s.links = s.links.filter(l => !priv.has(l.from) && !priv.has(l.to));
    s.privacy = null;
    return s;
  }
  // publicFeed: the rows the Stack, a shared room or an artifact may read. Never a private idea.
  function publicFeed(store) {
    return store.ideas.filter(i => !i.private).map(i => ({ id: i.id, title: i.title, text: i.text, date: i.date, stage: i.stage,
      lane: i.lane, evidence: clone(i.evidence), fate: i.fate, form: i.body.form }));
  }

  return {
    FORMAT, VERSION, STAGES, NEXT, LINK_KINDS, EVIDENCE_KINDS, TYPE_TO_STAGE, STAGE_TO_TYPE, FORMAK, ITERATIONS,
    hash, bodyOf, hely, tisztTest,
    newStore, readStore, readAny, addIdea, updateIdea, rerollBody, addEvidence, setStage, canMove, link, fuse,
    removeIdea, mergeInto, setBody,
    parseEvidence, evidenceText, importTimeline, timelineFromSource, importPrototype, importCapsule, importMindMap,
    toMindMap, toTimeline, toCapsule, packCapsule, unpackCapsule,
    setPin, verifyPin, deriveKey, encryptJSON, decryptJSON, sealIdea, openIdea, unsealIdea, isPrivate,
    serialize, exportStore, publicFeed,
  };
});
