// Nooro, the creation engine stage 1: words as input, with no network and no model.
//
// A word becomes a small meaning vector over the tags of nooro/creation/lexicon.json (a hand-made table: each word
// has a few tags such as flow, water, deep). Words that mean alike share tags, so their vectors point the same way
// and the seeded generator lands them close in result space. The Founder's note on Infinite Craft (MEDIA-SOURCES.md,
// 9/10): words should become as much part of the engine as gestures; a hand-made semantic tag set is the first form.
//
// Lookup: the word itself, then a few plain English endings taken off (rivers -> river, drifting -> drift,
// glowed -> glow, softly -> soft). A word not in the table still counts, faintly: two tags picked by a hash of its
// letters at a third of a known word's weight, so the sand answers it with something and always the same something.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NooroWords = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FAINT = 1 / 3;

  function load(data) {
    if (!data || data.format !== 'nooro-lexicon') throw new Error('not a nooro-lexicon file: ' + (data && data.format));
    if (data.version !== 1) throw new Error('nooro-lexicon version ' + data.version + ' is not known');
    const tags = Object.keys(data.tags), index = new Map(tags.map((t, i) => [t, i]));
    const weights = tags.map(t => (data.weights && data.weights[t]) || 1);
    const words = new Map();
    for (const [w, s] of Object.entries(data.words)) {
      const list = s.split(/\s+/).filter(Boolean);
      for (const t of list) if (!index.has(t)) throw new Error('word "' + w + '" has an unknown tag: ' + t);
      words.set(w, list);
    }
    return { tags, index, weights, words, stop: new Set(data.stop || []) };
  }

  // FNV-1a over the UTF-16 code units: a small, stable string hash (Fowler, Noll, Vo).
  function fnv(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }

  function stems(w) {
    const out = [];
    const add = s => { if (s.length >= 2 && !out.includes(s)) out.push(s); };
    if (w.endsWith('ies')) add(w.slice(0, -3) + 'y');
    if (w.endsWith('es')) add(w.slice(0, -2));
    if (w.endsWith('s') && !w.endsWith('ss')) add(w.slice(0, -1));
    for (const end of ['ing', 'ed', 'er', 'est']) {
      if (!w.endsWith(end)) continue;
      const b = w.slice(0, -end.length);
      add(b); add(b + 'e');
      if (b.length > 2 && b[b.length - 1] === b[b.length - 2]) add(b.slice(0, -1));   // spinning -> spin
      if (b.endsWith('i')) add(b.slice(0, -1) + 'y');                                    // cried -> cry
    }
    if (w.endsWith('ly')) { add(w.slice(0, -2)); if (w.endsWith('ily')) add(w.slice(0, -3) + 'y'); }
    return out;
  }

  const unit = v => { let s = 0; for (const x of v) s += x * x; s = Math.sqrt(s); return s > 0 ? v.map(x => x / s) : v; };

  // one word -> { word, lemma, known, tags, vec } (vec: unit length for a known word, FAINT for an unknown one)
  function lookup(lex, raw) {
    const word = String(raw).toLowerCase().normalize('NFC').trim();
    let lemma = lex.words.has(word) ? word : stems(word).find(s => lex.words.has(s)) || null;
    const vec = new Array(lex.tags.length).fill(0);
    let tags;
    if (lemma) {
      tags = lex.words.get(lemma);
      for (const t of tags) vec[lex.index.get(t)] = lex.weights[lex.index.get(t)];
      return { word, lemma, known: true, tags, vec: unit(vec) };
    }
    const h = fnv(word), a = h % lex.tags.length, b = (a + 1 + ((h >>> 8) % (lex.tags.length - 1))) % lex.tags.length;
    tags = [lex.tags[a], lex.tags[b]];
    vec[a] = vec[b] = 1;
    return { word, lemma: word, known: false, tags, vec: unit(vec).map(x => x * FAINT) };
  }

  // text -> the words that carry meaning (stop words dropped), each looked up
  function phrase(lex, text) {
    const tokens = String(text).toLowerCase().normalize('NFC').match(/[\p{L}][\p{L}'-]*/gu) || [];
    return tokens.filter(t => !lex.stop.has(t)).map(t => lookup(lex, t));
  }

  // a bag of looked-up words -> one meaning vector (the sum; order does not matter)
  function meaning(lex, looked) {
    const v = new Array(lex.tags.length).fill(0);
    for (const w of looked) for (let i = 0; i < v.length; i++) v[i] += w.vec[i];
    return v;
  }

  function cosine(a, b) {
    let d = 0, x = 0, y = 0;
    for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; }
    return x > 0 && y > 0 ? d / Math.sqrt(x * y) : 0;
  }
  const similarity = (lex, a, b) => cosine(lookup(lex, a).vec, lookup(lex, b).vec);

  return { load, lookup, phrase, meaning, cosine, similarity, stems, fnv, FAINT };
});
