// Following links. A link belongs to the item it starts from; here it can be walked from both ends. Circles are safe: no item is visited twice.
import { fail, show } from './error.mjs';

export class Links {
  constructor(get) { this.get = get; this.into = new Map(); }                              // get(id) → the item or undefined; into: id → who points at it
  add(it) { for (const l of it.links) { let s = this.into.get(l.to); if (!s) this.into.set(l.to, s = new Set()); s.add(it.id); } }
  remove(it) { for (const l of it.links) { const s = this.into.get(l.to); if (s) { s.delete(it.id); if (!s.size) this.into.delete(l.to); } } }

  // Every link at an item: first its own in their order, then those that point at it, by ID. missing: the other end is not here.
  at(id, { along, kinds }) {
    const it = this.get(id), out = [], fits = l => !kinds || kinds.includes(l.kind);
    if (along !== 'in' && it) for (const l of it.links) if (fits(l)) out.push({ id: l.to, kind: l.kind, along: 'out', ...(this.get(l.to) ? {} : { missing: true }) });
    if (along !== 'out') for (const from of [...(this.into.get(id) || [])].sort()) for (const l of this.get(from).links) if (l.to === id && fits(l)) out.push({ id: from, kind: l.kind, along: 'in' });
    return out;
  }
  need(id) { return this.get(id) ? id : fail('item.unknown', `no item ${show(id)}`); }

  // Round by round outwards. seen: id → { steps, from, kind, along }. Stops early at `goal`. Goes no further where an item is missing.
  spread(starts, steps, how, goal) {
    const seen = new Map(); let edge = [];
    for (const s of starts) if (!seen.has(s)) { seen.set(s, { steps: 0 }); edge.push(s); }
    for (let n = 1; n <= steps && edge.length && !seen.has(goal); n++) {
      const next = [];
      for (const from of edge) for (const l of this.at(from, how)) if (!l.missing && !seen.has(l.id)) { seen.set(l.id, { steps: n, from, kind: l.kind, along: l.along }); next.push(l.id); }
      edge = next;
    }
    return seen;
  }
  // The shortest way: [{ id: a }, { id, kind, along }, …, { id: b, … }], or null when there is none.
  way(a, b, how) {
    const seen = this.spread([a], Infinity, how, b), out = [];
    if (!seen.has(b)) return null;
    for (let id = b; id !== undefined; id = seen.get(id).from) { const { kind, along } = seen.get(id); out.unshift(kind ? { id, kind, along } : { id }); }
    return out;
  }
}
