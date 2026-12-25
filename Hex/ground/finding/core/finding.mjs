// The finder: the items, the index of words, the links and the changes, kept in step. Everything here is built from the items that were put
// in; none of it is the only copy of anything.
import { bytes, text } from '../../matter/core/index.mjs';
import { fail, has, show } from './error.mjs';
import { idOf, item, same, valuesOf } from './item.mjs';
import { Changes } from './changes.mjs';
import { Links } from './links.mjs';
import { TextIndex, wordsOf } from './text-index.mjs';
import { PLACES, bare, bareText, fit, placeWorth } from './words.mjs';
import { check, walk, whole } from './query.mjs';
import { above, below, compare, compareAny, read } from './values.mjs';

const TESTS = { from: (v, q) => !below(v, q), to: (v, q) => !above(v, q), above, below };
const KEEP = 200000;                                                                      // so many sort keys are remembered

export class Finder {
  // life: a text that no other life of an index has, such as a new ID of layer 1. titles: the fields whose words count as a title.
  constructor({ life, titles = ['title', 'name'] } = {}) {
    if (typeof life !== 'string' || !life) fail('argument', 'life: expected a text that is new each time, such as id.make(host)');
    this.items = []; this.free = []; this.slots = new Map(); this.keys = new Map();
    this.titles = [...titles]; this.text = new TextIndex(this.titles); this.links = new Links(id => this.get(id)); this.log = new Changes(life);
  }
  get size() { return this.slots.size; }
  get(id) { const s = this.slots.get(id); return s === undefined ? undefined : this.items[s]; }

  // ---- one item at a time. → { did: 'added', 'changed' or 'same', leftOut: [{ at, why }] }: what happened, and the values that cannot be searched.
  put(x) { const { item: it, leftOut } = item(x); return { did: this.keep(it), leftOut }; }
  keep(it) {
    const old = this.get(it.id);
    if (old && same(old, it)) return 'same';
    if (old) this.take(old);
    const slot = this.free.length ? this.free.pop() : this.items.length;
    this.items[slot] = it; this.slots.set(it.id, slot); this.text.add(slot, it); this.links.add(it); this.log.note(it.id, !old);
    return old ? 'changed' : 'added';
  }
  remove(id) {
    const it = this.get(idOf(id)); if (!it) return 'absent';
    this.take(it); this.log.note(it.id, true); return 'removed';
  }
  take(it) { const s = this.slots.get(it.id); this.text.remove(s, it); this.links.remove(it); this.items[s] = undefined; this.slots.delete(it.id); this.free.push(s); }
  // Brings everything in line with a full list: only what differs is touched. For reading the source again. One bad item, and nothing is done.
  sync(list) {
    const seen = new Set(), did = { added: 0, changed: 0, removed: 0, same: 0 }, good = [], leftOut = [];
    for (const x of list) { const { item: it, leftOut: out } = item(x); if (seen.has(it.id)) fail('item.shape', `the ID ${show(it.id)} is there twice`); seen.add(it.id); good.push(it); for (const o of out) leftOut.push({ id: it.id, ...o }); }
    for (const id of [...this.slots.keys()]) if (!seen.has(id)) did[this.remove(id)]++;
    for (const it of good) did[this.keep(it)]++;
    return { ...did, leftOut };
  }

  // ---- links
  neighbours(id, how = {}) { return this.links.at(this.links.need(idOf(id)), walk(how)); }
  way(a, b, how = {}) { return this.links.way(this.links.need(idOf(a)), this.links.need(idOf(b)), walk(how)); }
  within(starts, steps, how = {}) {
    const ids = [].concat(starts).map(s => this.links.need(idOf(s)));
    return [...this.links.spread(ids, whole(steps, 'steps'), walk(how))].map(([id, x]) => ({ id, steps: x.steps }));
  }
  // ---- changes
  since(position) { return this.log.since(position); }
  position() { return this.log.position(); }

  // ---- what there is to ask for: how many items of each type and tag, and for each field how many values of each sort
  overview() {
    const types = new Map(), tags = new Map(), fields = new Map(), more = (m, k) => m.set(k, (m.get(k) || 0) + 1);
    for (const it of this.items) if (it) {
      more(types, it.type); it.tags.forEach(t => more(tags, t));
      for (const f of Object.keys(it.fields)) { if (!fields.has(f)) fields.set(f, new Map()); for (const v of valuesOf(it, f)) more(fields.get(f), read(v).name); }
    }
    return { items: this.size, types, tags, fields };
  }

  // ---- asking. → { total, hits: [{ id, rank, why }], notes, position }. rank and why only when words were asked for.
  find(query) {
    const q = check(query), n = this.items.length, all = new Uint8Array(n), asked = [], notes = [];
    for (let s = 0; s < n; s++) if (this.items[s]) all[s] = 1;
    const on = q.where ? this.match(q.where, all, asked, notes, true) : all, found = [];
    for (let s = 0; s < n; s++) if (on[s]) found.push(s);
    const rank = s => asked.reduce((sum, a) => sum + (a.on[s] ? a.points.reduce((t, p) => t + p[s], 0) : 0), 0);
    const order = this.sort(found, q.order, rank).slice(q.skip, q.skip + q.limit);
    if (!found.length && q.where) this.explain(q.where, notes);
    const hits = order.map(s => (asked.length ? { id: this.items[s].id, rank: rank(s), why: this.why(this.items[s], asked.filter(a => a.on[s])) } : { id: this.items[s].id }));
    return { total: found.length, hits, notes, position: this.position() };
  }

  // One byte for each slot: does the condition hold? Only slots that are on in `inside` are looked at. counts: do its words give points?
  match(c, inside, asked, notes, counts) {
    const n = inside.length, items = this.items, out = new Uint8Array(n);
    const each = test => { for (let s = 0; s < n; s++) if (inside[s] && test(items[s])) out[s] = 1; return out; };
    switch (c.kind) {
      case 'and': return c.of.reduce((on, x) => this.match(x, on, asked, notes, counts), inside);
      case 'or': for (const x of c.of) { const on = this.match(x, inside, asked, notes, counts); for (let s = 0; s < n; s++) out[s] |= on[s]; } return out;
      case 'not': { const on = this.match(c.of, inside, asked, notes, false); for (let s = 0; s < n; s++) out[s] = inside[s] && !on[s] ? 1 : 0; return out; }
      case 'words': {
        const points = c.words.map(w => this.text.points(w, c.whole, n));
        for (let s = 0; s < n; s++) out[s] = inside[s] && points.every(p => p[s]) ? 1 : 0;
        if (counts) asked.push({ words: c.words, whole: c.whole, points, on: out });
        return out;
      }
      case 'type': return each(it => c.any.includes(it.type));
      case 'tag': return each(it => it.tags.some(t => c.any.includes(t)));
      case 'id': for (const id of c.any) { const s = this.slots.get(id); if (s !== undefined && inside[s]) out[s] = 1; } return out;
      case 'near': {
        const starts = c.near.filter(id => this.get(id) || (notes.push(`near: no item ${show(id)}`), false));
        for (const id of this.links.spread(starts, c.steps, c).keys()) { const s = this.slots.get(id); if (inside[s]) out[s] = 1; }
        return out;
      }
      default: return each(it => this.fieldFits(it, c));
    }
  }
  fieldFits(it, c) {
    if (!has(it.fields, c.field)) return c.exists === false;
    const f = it.fields[c.field];
    if (c.exists !== null) return c.exists === (!Array.isArray(f) || f.length > 0);
    return Array.isArray(f) ? f.some(v => valueFits(v, c)) : valueFits(f, c);
  }

  // Which words were found where, for the points of one hit; the points add up to its rank.
  why(it, asked) {
    const there = wordsOf(it, this.titles), out = [];
    for (const a of asked) for (const word of a.words) {
      let best = { points: 0 };
      for (const [exact, places] of there) { const points = fit(word, { exact, bare: bare(exact) }, a.whole) * placeWorth(places); if (points > best.points) best = { word: word.exact, found: exact, place: PLACES.find(p => places & p[0])[1], points }; }
      out.push(best);
    }
    return out;
  }
  // Nothing found: is there a field condition that could never have held?
  explain(where, notes) {
    let fields; const look = c => {
      if (c.of) [].concat(c.of).forEach(look);
      if (c.kind !== 'field' || c.exists === false) return;
      if (!fields) fields = this.overview().fields;
      const have = fields.get(c.field), want = [...(c.is || []), ...c.ranges.map(r => r[1])].map(r => r.name).concat(c.begins || c.contains ? ['text'] : []);
      if (!have) notes.push(`no item has a field ${show(c.field)}`);
      else for (const w of new Set(want)) if (!have.has(w)) notes.push(`field ${show(c.field)} was asked for ${w}, but it holds ${[...have.keys()].join(', ')}`);
    };
    look(where);
  }

  // ---- sorting. An item without the field comes last, up or down. What is still equal is put in order by ID, so an answer never varies.
  sort(slots, order, rank) {
    const cols = order.map(o => slots.map(s => {
      if (o.by !== 'field') return o.by === 'rank' ? rank(s) : this.items[s][o.by];
      const v = valuesOf(this.items[s], o.field)[0]; if (v === undefined) return null;      // of a list, the first value counts
      const r = read(v); if (r.sort === 'text') r.key = this.sortKey(v, o.as); return r;
    }));
    const ids = slots.map(s => this.items[s].id), up = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    const compareRows = (i, j) => {
      for (let k = 0; k < order.length; k++) {
        const a = cols[k][i], b = cols[k][j];
        if (a === null || b === null) { if (a !== b) return a === null ? 1 : -1; continue; }
        const c = order[k].by === 'field' ? compareAny(a, b) : up(a, b);
        if (c) return order[k].down ? -c : c;
      }
      return up(ids[i], ids[j]);
    };
    return slots.map((_, i) => i).sort(compareRows).map(i => slots[i]);
  }
  sortKey(t, as) {                                                                         // layer 1's key, each byte as one character: smaller to keep, and < compares it
    const name = as + '\n' + t; let k = this.keys.get(name);
    if (k === undefined) { k = ''; for (const b of text.sortKey(t, as)) k += String.fromCharCode(b); if (this.keys.size >= KEEP) this.keys.clear(); this.keys.set(name, k); }
    return k;
  }
}

function valueFits(v, c) {
  if (typeof v === 'string') {                                                            // is: the same text; begins and contains: without regard to accents and capitals
    if (c.ranges.length || (c.is && !c.is.some(q => q.sort === 'text' && (q.key === v || text.same(q.key, v))))) return false;
    if (c.begins === null && c.contains === null) return true;
    const b = bareText(v); return (c.begins === null || b.startsWith(c.begins)) && (c.contains === null || b.includes(c.contains));
  }
  if (c.begins !== null || c.contains !== null || bytes.isBytes(v)) return false;
  const r = read(v);
  return (!c.is || c.is.some(q => q.name === r.name && compare(r, q) === 0)) && c.ranges.every(([k, q]) => q.name === r.name && TESTS[k](r, q));
}
