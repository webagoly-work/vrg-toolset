// powerwords-lib.js — the pure half of the Rövidkódok card (powerwords.html, Dev Night 2026-12-15, devline Willow).
// Reads a vrg-powerwords v1 document (powerwords.json) and answers the card's questions: which words a filter and a search
// show, in which order, with which Hungarian labels. No DOM, so node --test loads it (Dashboard/test/wp-69.test.js).
//   const L = VRGPowerwordsLib;  L.read(doc) → { ok, words } | { ok:false, err }
//   L.view(words, { filter, q }) → the words to show, in order · L.counts(words) → { all, keep, fix, proposed, web }
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VRGPowerwordsLib = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const FORMAT = 'vrg-powerwords', VERSION = 1;
  // the card's filter chips: Mind, our own words by status, and the web set (set A) as one chip
  const FILTERS = ['all', 'keep', 'fix', 'proposed', 'web'];
  const FILTER_HU = { all: 'Mind', keep: 'Működik', fix: 'Javítandó', proposed: 'Javasolt', web: 'Web' };
  const FILTER_EN = { all: 'All', keep: 'Works', fix: 'To fix', proposed: 'Proposed', web: 'Web' };
  const STATUS_HU = { keep: 'működik', fix: 'javítandó', proposed: 'javasolt', adopt: 'átvehető', useful: 'hasznos', know: 'jó tudni' };
  const GROUP_HU = { challenge: 'kihívás', build: 'építés', decide: 'döntés', diagnose: 'hibakeresés', report: 'jelentés', 'agent-control': 'ügynökvezérlés' };
  // our own words first (they are the ones typed every day), then the web set by how strongly it is recommended
  const RANK = { 'B:keep': 0, 'B:fix': 1, 'B:proposed': 2, 'A:adopt': 3, 'A:useful': 4, 'A:know': 5 };

  const str = v => (typeof v === 'string' ? v : '');
  function read(doc) {
    if (!doc || typeof doc !== 'object') return { ok: false, err: 'nem JSON objektum' };
    if (doc.format !== FORMAT) return { ok: false, err: 'ismeretlen formátum: ' + String(doc.format) };
    if (doc.version !== VERSION) return { ok: false, err: 'ismeretlen verzió: ' + String(doc.version) };
    if (!Array.isArray(doc.words)) return { ok: false, err: 'nincs words lista' };
    const words = doc.words.filter(w => w && typeof w.word === 'string' && w.word.trim() && (w.set === 'A' || w.set === 'B')).map((w, i) => ({
      word: w.word.trim(), set: w.set, group: str(w.group), status: str(w.status), callsIn: str(w.callsIn), source: str(w.source),
      count: Number.isFinite(w.count) ? w.count : null, steps: Array.isArray(w.steps) ? w.steps.filter(s => typeof s === 'string') : [], i,
    }));
    return { ok: true, words };
  }

  const filterOf = w => (w.set === 'A' ? 'web' : w.status);
  const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const hay = w => fold([w.word, w.callsIn, w.steps.join(' '), w.group, GROUP_HU[w.group] || '', STATUS_HU[w.status] || ''].join(' '));
  function order(a, b) {
    const ra = RANK[a.set + ':' + a.status], rb = RANK[b.set + ':' + b.status];
    const x = (ra === undefined ? 9 : ra) - (rb === undefined ? 9 : rb);
    if (x) return x;
    if (a.status === 'proposed' && b.status === 'proposed') { const c = (b.count || 0) - (a.count || 0); if (c) return c; }
    return a.i - b.i;
  }
  // every search word must be found (in the word, what it calls in, its steps, its group or status); a word that starts with the
  // query comes before one that only mentions it
  function view(words, o) {
    const f = FILTERS.includes(o && o.filter) ? o.filter : 'all';
    const terms = fold((o && o.q) || '').split(/\s+/).filter(Boolean);
    const list = (words || []).filter(w => (f === 'all' || filterOf(w) === f) && terms.every(t => hay(w).includes(t)));
    const lead = w => (terms.length && fold(w.word).startsWith(terms[0]) ? 0 : 1);
    return list.slice().sort((a, b) => lead(a) - lead(b) || order(a, b));
  }
  function counts(words) {
    const c = { all: 0, keep: 0, fix: 0, proposed: 0, web: 0 };
    for (const w of words || []) { c.all++; const k = filterOf(w); if (k in c) c[k]++; }
    return c;
  }
  // the one-line badge of a word: its status (and group for the web set, the request count for a proposed one)
  function badge(w) {
    const st = STATUS_HU[w.status] || w.status;
    if (w.set === 'A') return st + (w.group ? ' · ' + (GROUP_HU[w.group] || w.group) : '');
    return st + (w.count ? ' · ' + w.count + '×' : '');
  }
  return { FORMAT, VERSION, FILTERS, FILTER_HU, FILTER_EN, STATUS_HU, GROUP_HU, read, view, counts, badge, filterOf };
});
