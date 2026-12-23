// The index of words: for every word, in which items it stands. It can be thrown away and built again from the items at any time.
// An item is a slot here, a small whole number. One entry of a word's list is slot × 8 + the places it stands in.
import { valuesOf } from './item.mjs';
import { REST, TAG, TITLE, bare, exactWords, fit, placeWorth } from './words.mjs';

// All words of an item with their places: Map of exact word → places.
export function wordsOf(it, titles) {
  const out = new Map(), take = (text, place) => { for (const w of exactWords(text)) out.set(w, (out.get(w) || 0) | place); };
  for (const f of Object.keys(it.fields)) for (const v of valuesOf(it, f)) if (typeof v === 'string') take(v, titles.includes(f) ? TITLE : REST);
  for (const t of it.tags) take(t, TAG);
  if (it.text) take(it.text, REST);
  return out;
}

export class TextIndex {
  constructor(titles) { this.titles = titles; this.words = new Map(); this.row = []; this.settled = true; }

  add(slot, it) {
    for (const [exact, places] of wordsOf(it, this.titles)) {
      let w = this.words.get(exact);
      if (!w) { w = { exact, bare: bare(exact), list: [] }; this.words.set(exact, w); this.row.push(w); this.settled = false; }
      w.list.push(slot * 8 + places);
    }
  }
  remove(slot, it) {                                                                       // `it` is the item exactly as it was added
    for (const [exact, places] of wordsOf(it, this.titles)) {
      const w = this.words.get(exact), i = w.list.indexOf(slot * 8 + places), last = w.list.pop();
      if (i < w.list.length) w.list[i] = last;
      if (!w.list.length) { this.words.delete(exact); this.settled = false; }
    }
  }
  // The row holds all words in order of their bare form, so words with the same beginning stand together. Put in order when next asked.
  settle() {
    if (this.settled) return;
    this.row = this.row.filter(w => w.list.length).sort((a, b) => (a.bare < b.bare ? -1 : a.bare > b.bare ? 1 : 0));
    this.settled = true;
  }
  // The points of one asked word for every slot: 0 where it does not stand.
  points(asked, whole, size) {
    this.settle();
    const out = new Uint8Array(size), row = this.row;
    let lo = 0, hi = row.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (row[mid].bare < asked.bare) lo = mid + 1; else hi = mid; }
    for (; lo < row.length && row[lo].bare.startsWith(asked.bare); lo++) {
      const f = fit(asked, row[lo], whole); if (!f) continue;
      for (const e of row[lo].list) { const s = Math.floor(e / 8), p = f * placeWorth(e & 7); if (p > out[s]) out[s] = p; }
    }
    return out;
  }
}
