// indirect.js — Körülírás T1 (PromptBuilder Research 3): recognise a VRG thing from a DESCRIPTION of it, not its name.
//   const ind = require('<repo>/Prefilter/indirect/indirect.js');
//   const profiles = ind.buildProfiles({ repo, aka? })      // catalog items + Stack pillars, README paragraphs, inventory notes and
//                                                           // indirect/aka.json (hand-written descriptions); aka: 'none' leaves it out
//   const r = ind.resolve(text, { profiles, prior: ['stack'] })
//     → { anchor: { id, title, score, margin, evidence } | null, ranked: [...top 5], spans: [{ text, tokens, classes, kind }], ms }
//   node Prefilter/indirect/indirect.js "a réteges térkép keresője üres"     (prints the ranking)
// Pure JS, no dependencies, offline. Not wired into analyze() yet (BUILD-PLAN I3): it is a prototype measured on the Taboo set
// (node Prefilter/indirect/eval.js). Design: docs/promptbuilder/research-3/DESIGN.md §2.
// How it scores: the prompt's descriptive spans (around a head noun from heads.json, or a relative clause) are matched token by
// token against each entity's profile (qualifier, type, group, README paragraph, pillar area/words, hand-written and learned
// aliases); a token counts once per entity, by its best match (exact stem, shared start, inside a compound, trigram likeness, or
// a shared head-noun class), weighted by how rare it is across entities. An anchor needs ≥ 2 evidence tokens, a minimum score and
// a margin over the runner-up: a lone noun ("a kapu", "a doboz") never anchors.
'use strict';
const fs = require('fs'), path = require('path');
const pf = require('../prefilter.js');

const HERE = __dirname;
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const exists = f => { try { fs.accessSync(f); return true; } catch (e) { return false; } };

const DEFAULTS = {
  fieldWeight: { alias: 1.5, qual: 1.0, kind: 0.7, text: 0.5, name: 0.6 },
  classWeight: 0.8, priorBonus: 2.5, minEvidence: 2, minScore: 2.2, minMargin: 0.25, maxSpanBefore: 4, maxClauseAfter: 6,
  // a class word found inside a longer word (Hungarian compounds put the head last: parancsmenü, kódtérkép) counts from this many
  // letters. 4 was tried on 2026-12-21 (to catch 'menü' in parancsmenü): no top-1 gain, one more wrong anchor — kept at 5
  // (docs/promptbuilder/research-3/RESULTS.md)
  compoundHeadMin: 5,
};

let HEADS = null;
function heads() {
  if (HEADS) return HEADS;
  const h = readJson(path.join(HERE, 'heads.json'));
  if (h.format !== 'pb-heads') throw new Error('heads.json: unknown format ' + h.format);
  const classes = [];                                    // [{ cls, word (folded), multi }]
  for (const [cls, words] of Object.entries(h.classes)) for (const w of words) classes.push({ cls, word: pf.fold(w), multi: /[\s-]/.test(w) });
  HEADS = { classes, placeholders: new Set(h.placeholders.map(pf.fold)), relatives: new Set(h.relatives.map(pf.fold)),
            anaphors: new Set(h.anaphors.map(pf.fold)), stop: new Set(h.stop.map(pf.fold)) };
  return HEADS;
}

// a folded token → the head classes it belongs to (start match, so "terkepes" → map; ≥ 3 letters of the class word)
function tokenClasses(norm) {
  const out = new Set();
  for (const c of heads().classes) {
    if (c.multi) continue;
    if (c.word.length <= 3 ? norm === c.word : norm.startsWith(c.word) || (c.word.length >= DEFAULTS.compoundHeadMin && norm.includes(c.word))) out.add(c.cls);
  }
  return out;
}
function textClasses(text) {
  const f = pf.fold(text), out = new Set();
  for (const t of pf.tokenize(text)) for (const c of tokenClasses(t.norm)) out.add(c);
  for (const c of heads().classes) if (c.multi && f.includes(c.word)) out.add(c.cls);
  return out;
}

// ------------------------------------------------------------ profiles
function readmeParagraph(file, max = 700) {
  let t = ''; try { t = fs.readFileSync(file, 'utf8'); } catch (e) { return ''; }
  t = t.replace(/```[\s\S]*?```/g, ' ');
  const paras = t.split(/\r?\n\s*\r?\n/).map(p => p.trim()).filter(p => p && !/^#/.test(p) && !/^[|>*-]/.test(p) && !/^<!--/.test(p));
  return paras.slice(0, 2).join(' ').replace(/[`*_\[\]()]/g, ' ').slice(0, max);
}
function contentTokens(text) {
  const H = heads();
  return pf.tokenize(text).filter(t => t.norm.length >= 2 && !H.stop.has(t.norm)).map(t => t.stem);
}

function buildProfiles({ repo, aka } = {}) {
  repo = path.resolve(repo || path.join(HERE, '..', '..'));
  const ents = new Map();                                // id → { id, title, fields: { name, qual, kind, text, alias }, classes }
  const ensure = (id, title) => {
    if (!ents.has(id)) ents.set(id, { id, title, dirs: [], fields: { name: [], qual: [], kind: [], text: [], alias: [] }, classes: new Set() });
    return ents.get(id);
  };
  const add = (e, field, text) => {
    if (!text) return;
    e.fields[field].push(...contentTokens(text));
    for (const c of textClasses(text)) e.classes.add(c);
  };
  const readDir = (e, d) => {
    if (/^[A-Z]:/.test(d)) return;                       // H:/… paths: not in the repo
    const p = path.join(repo, d);
    const f = exists(path.join(p, 'README.md')) ? path.join(p, 'README.md') : (/\.md$/.test(d) && exists(p) ? p : null);
    if (f) add(e, 'text', readmeParagraph(f));
  };

  const catFile = path.join(repo, 'launcher', 'vrg-catalog.json');
  const cat = exists(catFile) ? readJson(catFile) : { items: [] };
  const dirOwner = new Map();
  // the desktop inventory (node Dashboard/tools/inventory.js): one row per START item, server, feature …, with a short note
  // („helyszíni felmérés: vázlat, jegyzet, kérdések, fotók”): the best one-line description the repo has. Rows are joined by the
  // catalog item's `from` refs.
  const invFile = path.join(repo, 'docs', 'desktop', 'inventory.json');
  const inv = new Map(exists(invFile) ? (readJson(invFile).rows || []).map(r => [r.id, r]) : []);
  for (const it of cat.items || []) {
    const hu = it.title && it.title.hu || it.id, en = it.title && it.title.en || '';
    const e = ensure(it.id, hu);
    add(e, 'name', [hu, en, it.id.replace(/[.:-]/g, ' ')].join(' '));
    add(e, 'qual', it.qualifier || '');
    const ty = cat.types && cat.types[it.type];
    const gr = cat.groups && cat.groups[it.group];
    add(e, 'kind', [it.type, ty && ty.hu, gr && gr.hu, gr && gr.en, gr && gr.subs && it.sub && gr.subs[it.sub]].filter(Boolean).join(' '));
    for (const f of it.from || []) {
      if (f.startsWith('dir:')) { const d = f.slice(4); e.dirs.push(d); dirOwner.set(d, it.id); readDir(e, d); }
      const r = inv.get(f);
      if (r) { add(e, 'qual', r.note || ''); add(e, 'name', String(r.name || '').split(' · ').pop()); }
    }
  }
  const pilFile = path.join(repo, 'Stack', 'entities.json');
  const pillars = exists(pilFile) ? readJson(pilFile).pillars || [] : [];
  for (const p of pillars) {
    const owner = ents.has(p.id) ? p.id : (p.paths || []).map(d => dirOwner.get(d)).find(Boolean);
    const e = owner ? ents.get(owner) : ensure('pillar:' + p.id, p.name);
    add(e, 'name', [p.name, ...(p.words || [])].join(' '));
    add(e, 'kind', p.area || '');
    if (!owner) for (const d of p.paths || []) readDir(e, d);
  }
  const akaFile = aka || path.join(HERE, 'aka.json');
  if (exists(akaFile)) {
    const a = readJson(akaFile);
    if (a.format !== 'pb-aka') throw new Error(akaFile + ': unknown format ' + a.format);
    for (const x of a.aliases || []) if (ents.has(x.entity)) add(ents.get(x.entity), 'alias', x.text);
  }
  return finish([...ents.values()]);
}

// inverted index + idf; separate so tests can add aliases (learning) and re-finish
function finish(list) {
  const vocab = new Map();                               // token → Map(entityIdx → best field weight)
  const W = DEFAULTS.fieldWeight;
  list.forEach((e, i) => {
    for (const [field, toks] of Object.entries(e.fields)) for (const t of toks) {
      if (!vocab.has(t)) vocab.set(t, new Map());
      const m = vocab.get(t); m.set(i, Math.max(m.get(i) || 0, W[field]));
    }
  });
  const N = list.length, idf = new Map(), clsDf = new Map();
  for (const [t, m] of vocab) idf.set(t, Math.log(1 + N / m.size));
  for (const e of list) for (const c of e.classes) clsDf.set(c, (clsDf.get(c) || 0) + 1);
  const clsIdf = new Map([...clsDf].map(([c, d]) => [c, Math.log(1 + N / d)]));
  return { list, vocab, idf, clsIdf, N, byId: new Map(list.map((e, i) => [e.id, i])) };
}
function addAlias(profiles, entity, text) {               // the learning hook: a confirmed description becomes an alias
  const i = profiles.byId.get(entity);
  if (i == null) throw new Error('unknown entity ' + entity);
  const e = profiles.list[i];
  e.fields.alias.push(...contentTokens(text));
  for (const c of textClasses(text)) e.classes.add(c);
  return finish(profiles.list);
}

// ------------------------------------------------------------ spans
// the descriptive parts of a prompt: around each head noun (up to maxSpanBefore tokens before it, back to a punctuation mark),
// plus relative clauses ("amivel …", "that …") up to maxClauseAfter tokens; anaphor markers flag K4.
function findSpans(text, opts = {}) {
  const o = { ...DEFAULTS, ...opts }, H = heads();
  const toks = pf.tokenize(text);
  const orig = String(text);
  const boundary = i => i > 0 && /[,.;:!?(]/.test(orig.slice(toks[i - 1].at + toks[i - 1].norm.length, toks[i].at));
  const take = new Set(); const marks = { anaphor: false, relative: false, placeholder: false };
  toks.forEach((t, i) => {
    const isHead = tokenClasses(t.norm).size > 0, isPh = H.placeholders.has(t.norm), isRel = H.relatives.has(t.norm);
    if (H.anaphors.has(t.norm)) marks.anaphor = true;
    if (isHead || isPh) {
      if (isPh) marks.placeholder = true;
      take.add(i);
      for (let j = i - 1; j >= Math.max(0, i - o.maxSpanBefore); j--) { if (boundary(j + 1)) break; take.add(j); }
    }
    if (isRel) {
      marks.relative = true;
      for (let j = i + 1; j < Math.min(toks.length, i + 1 + o.maxClauseAfter); j++) { if (boundary(j)) break; take.add(j); }
    }
  });
  const idx = [...take].sort((a, b) => a - b).filter(i => !H.stop.has(toks[i].norm) && !H.relatives.has(toks[i].norm)
    && !H.anaphors.has(toks[i].norm) && toks[i].norm.length >= 2);
  const spans = []; let cur = null;
  for (const i of idx) {
    if (cur && i - cur.last <= 2) { cur.toks.push(toks[i]); cur.last = i; }
    else { cur = { toks: [toks[i]], last: i }; spans.push(cur); }
  }
  return { marks, spans: spans.map(s => ({ text: s.toks.map(t => t.raw).join(' '), tokens: s.toks.map(t => ({ stem: t.stem, norm: t.norm })) })) };
}

// ------------------------------------------------------------ matching
function trigrams(w) { const s = new Set(); const x = '#' + w + '#'; for (let i = 0; i < x.length - 2; i++) s.add(x.slice(i, i + 3)); return s; }
function likeness(a, b) {                                // 1 exact · 0.8 shared start · 0.6 inside a compound · 0.5 trigram look-alike
  if (a === b) return 1;
  const short = a.length <= b.length ? a : b, long = a.length <= b.length ? b : a;
  if (short.length < 4) return 0;
  let k = 0; while (k < short.length && short[k] === long[k]) k++;
  if (k >= 4 && k / long.length >= 0.6) return 0.8;
  if (short.length >= 5 && long.includes(short)) return 0.6;
  if (short.length >= 6) {
    const A = trigrams(a), B = trigrams(b); let c = 0; for (const g of A) if (B.has(g)) c++;
    if (2 * c / (A.size + B.size) >= 0.55) return 0.5;
  }
  return 0;
}

function resolve(text, { profiles, prior = [], rules = {} } = {}) {
  const t0 = process.hrtime.bigint();
  const o = { ...DEFAULTS, ...rules };
  const { marks, spans } = findSpans(text, o);
  const P = profiles, score = new Float64Array(P.N), evid = new Array(P.N).fill(0), why = new Map();
  const seen = new Set();
  for (const sp of spans) for (const tk of sp.tokens) {
    if (seen.has(tk.stem)) continue; seen.add(tk.stem);
    const best = new Map();                              // entityIdx → [value, reason]
    for (const [pt, m] of P.vocab) {
      const l = likeness(tk.stem, pt); if (!l) continue;
      const v = l * P.idf.get(pt);
      for (const [ei, fw] of m) { const s = v * fw; if (!best.has(ei) || best.get(ei)[0] < s) best.set(ei, [s, pt]); }
    }
    for (const c of tokenClasses(tk.norm)) {
      const v = o.classWeight * (P.clsIdf.get(c) || 0);
      P.list.forEach((e, ei) => { if (e.classes.has(c) && (!best.has(ei) || best.get(ei)[0] < v)) best.set(ei, [v, 'class:' + c]); });
    }
    for (const [ei, [v, r]] of best) {
      score[ei] += v; evid[ei]++;
      if (!why.has(ei)) why.set(ei, []); why.get(ei).push(tk.norm + '→' + r);
    }
  }
  if (marks.anaphor) for (const id of prior) { const ei = P.byId.get(id); if (ei != null) { score[ei] += o.priorBonus; evid[ei] += 1; (why.get(ei) || why.set(ei, []).get(ei)).push('prior'); } }
  const ranked = [...score.keys()].filter(i => score[i] > 0).sort((a, b) => score[b] - score[a]).slice(0, 5)
    .map(i => ({ id: P.list[i].id, title: P.list[i].title, score: +score[i].toFixed(3), evidence: evid[i], why: why.get(i) || [] }));
  let anchor = null;
  if (ranked.length) {
    const [a, b] = ranked, margin = b ? (a.score - b.score) / a.score : 1;
    if (a.evidence >= o.minEvidence && a.score >= o.minScore && margin >= o.minMargin) anchor = { ...a, margin: +margin.toFixed(3) };
  }
  return { anchor, ranked, spans, marks, ms: Number(process.hrtime.bigint() - t0) / 1e6 };
}

module.exports = { buildProfiles, addAlias, findSpans, resolve, likeness, tokenClasses, DEFAULTS };

if (require.main === module) {
  const text = process.argv.slice(2).filter(a => !a.startsWith('--')).join(' ');
  if (!text) { console.log('usage: node Prefilter/indirect/indirect.js "<prompt>" [--json]'); process.exit(1); }
  const P = buildProfiles({});
  const r = resolve(text, { profiles: P });
  if (process.argv.includes('--json')) { console.log(JSON.stringify(r, null, 1)); process.exit(0); }
  console.log('spans: ' + (r.spans.map(s => '[' + s.text + ']').join(' ') || '-'));
  for (const x of r.ranked) console.log(x.score.toFixed(2).padStart(6) + '  ' + x.id.padEnd(22) + ' ev ' + x.evidence + '  ' + x.why.slice(0, 5).join(', '));
  console.log('anchor: ' + (r.anchor ? r.anchor.id + ' (margin ' + r.anchor.margin + ')' : 'none') + '   ' + r.ms.toFixed(1) + ' ms');
}
