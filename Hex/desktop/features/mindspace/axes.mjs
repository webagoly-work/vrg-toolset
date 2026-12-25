// axes.mjs: what an axis can mean. An axis turns an item into a slot and a slot into a stretch between 0 and 1. Pure.
//   time    the date; a slot is four weeks, a week or a day, whichever still has room on the screen
//   path    the way of the work: ask → idea → decision → open work → dev line → commit; a signal sits with what it warns about
//   state   trouble, open, moving, parked, done, not known        pillar  the VRG pillar it belongs to
//   step    how many links away from the focus, and in which direction
//   ring    the layers from the middle outwards: the core in the middle, what is further from it on both sides (tags.mjs, `outward`)
import { STATES } from './model.mjs';

export const AXES = ['time', 'path', 'ring', 'state', 'pillar', 'step'];
export const layered = kind => kind === 'path' || kind === 'ring';  // one band for each layer
export const APART = -1;                                            // the slot of what has no place on this axis; it gets a strip of its own
const PILLARS = 12;
const FEW = .03, LEAD = .14;                                        // at most this share of the dated items may go to the slot before the axis; the width of that slot and of the one after it
const SLIVER = 26;                                                  // px
const MONDAY = 4;                                                   // day 4 after 1970-01-01 was a Monday
const ROOM = { week: 42, day: 30 };                                 // px a slot must have before a coarser one is split

// items: the ones on screen; ctx: { model, layers (of the tag, in stage order), on (Set of codes shown), focus, rings (outward(…), for 'ring') }
export function createAxis(kind, items, ctx) {
  return kind === 'time' ? timeAxis(items, ctx) : bandAxis(kind, items, ctx);
}

function bandAxis(kind, items, { model, layers, on, focus, rings }) {
  const order = kind === 'ring' && rings ? rings : layers.map(l => ({ code: l.code, ring: 0, middle: true })), ringAt = new Map(order.map(r => [r.code, { ring: r.ring, middle: r.middle }]));
  let ids, idOf;
  if (layered(kind)) {
    // a signal rides on its target when that layer is on; a target may be a decision that itself has no date, that changes nothing here
    idOf = n => (n.on >= 0 && on.has(model.items[n.on].layer) ? model.items[n.on].layer : n.layer);
    ids = order.map(r => r.code).filter(c => on.has(c));
  } else if (kind === 'state') { idOf = n => n.is; ids = STATES; }
  else if (kind === 'step') {
    idOf = n => { const s = focus && focus.step.get(n.i); return s === undefined || s === null ? 'far' : String(s); };
    ids = ['-3', '-2', '-1', '0', '1', '2', '3', 'far'];
  } else {
    const count = new Map(), first = n => { const p = n.pillars.length ? n.pillars : n.on >= 0 ? model.items[n.on].pillars : []; return p[0]; };
    for (const n of items) { const p = first(n); if (p) count.set(p, (count.get(p) || 0) + 1); }
    const top = [...count].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, PILLARS).map(([p]) => p), kept = new Set(top);
    idOf = n => { const p = first(n); return !p ? '' : kept.has(p) ? p : '+'; };
    ids = [...top, ...(count.size > PILLARS ? ['+'] : []), ''];
  }
  const n = new Map(ids.map(i => [i, 0])), elsewhere = new Set();   // elsewhere: layers of which a part sits in other bands
  for (const x of items) { const i = idOf(x); if (layered(kind) && i !== x.layer) elsewhere.add(x.layer); if (n.has(i) && (!layered(kind) || i === x.layer)) n.set(i, n.get(i) + 1); }   // a signal is not one of the asks it sits on
  if (!layered(kind)) ids = ids.filter(i => n.get(i) > 0);         // an empty stage of the path says something, an empty state does not
  const weight = ids.map(i => 1 + Math.min(2, Math.sqrt(n.get(i)) / 25)), sum = weight.reduce((a, b) => a + b, 0);
  let at = 0;
  const bands = ids.map((id, k) => { const lo = at / sum; at += weight[k]; return { id, lo, hi: at / sum, n: n.get(id), part: elsewhere.has(id), ...(kind === 'ring' ? ringAt.get(id) : {}) }; });
  // zooming never moves an item to another band, so each is looked up once
  const index = new Map(ids.map((i, k) => [i, k])), known = new Int16Array(model.items.length).fill(-2);
  return { kind, apart: 0, slots: () => bands, slotOf: x => (known[x.i] !== -2 ? known[x.i] : (known[x.i] = index.get(idOf(x)) ?? APART)) };
}

// the first day that is somebody's own (or the focus, if that is earlier)
function own(items, mid) { let d = mid === null ? Infinity : Math.floor(mid); for (const n of items) if (n.day !== null && !n.via && !n.far && n.day < d) d = n.day; return d; }

function timeAxis(items, { model, on, focus }) {
  // a signal's date is what it warns about; it already has it as a borrowed one
  // What lies far off (n.far, model.mjs) gets a slot of its own at that end: "early" or "late".
  let min = Infinity, max = -Infinity, apart = 0, oldest = Infinity, newest = -Infinity;
  for (const n of items) {
    if (n.day === null) { apart++; continue; }
    oldest = Math.min(oldest, n.day); newest = Math.max(newest, n.day);
    if (!n.far) { min = Math.min(min, n.day); max = Math.max(max, n.day); }
  }
  const mid = focus && focus.day !== null && !focus.far ? focus.day + .5 : null;
  // A few borrowed dates far before everything else would leave the axis nearly empty: they share one slot at its start.
  const first = own(items, mid);
  if (first - min > 28 && items.reduce((n, x) => n + (x.day !== null && !x.far && x.day < first), 0) <= (items.length - apart) * FEW) min = first;
  if (min > max) min = max = mid !== null ? Math.floor(mid) : model.range ? model.range.to : 0;
  const end = max + 1, lead = oldest < min ? LEAD : 0, tail = newest > max ? LEAD : 0;
  // Without a focus every day is equally wide. With one, its day is in the middle, and days get narrower the further they are from it.
  // Each half reaches to its own end, so a recent focus does not leave half of the picture empty; the ticks show the difference.
  const left = mid === null ? 0 : Math.max(7, mid - min), right = mid === null ? 0 : Math.max(7, end - mid), bend = .6;
  const from = mid === null ? min : Math.min(min, Math.floor(mid - left)), to = mid === null ? end : Math.max(end, Math.ceil(mid + right));
  const u = d => (d < from ? lead / 2 : d > to ? 1 - tail / 2 : mid === null ? lead + (1 - lead - tail) * (d - min) / (end - min)
    : d < mid ? .5 - (.5 - lead) * Math.min(1, (mid - d) / left) ** bend : .5 + (.5 - tail) * Math.min(1, (d - mid) / right) ** bend);
  const early = items.reduce((n, x) => n + (x.day !== null && x.day < from), 0), late = items.reduce((n, x) => n + (x.day !== null && x.day >= to), 0);
  let slots = [], start = [];
  return {
    kind: 'time', apart, min: from, max: to, lead, tail, early, late, u,
    // px: how long the whole axis is on the screen at this zoom
    slots(px) {
      slots = lead ? [{ id: 'early', unit: 'early', day: oldest, days: from - oldest, lo: 0, hi: lead }] : [];
      const put = (a, b, unit) => { a = Math.max(a, from); b = Math.min(b, to); if (b > a) slots.push({ id: unit + a, unit, day: a, days: b - a, lo: u(a), hi: u(b) }); };
      const wide = (a, b) => (u(Math.min(b, to)) - u(Math.max(a, from))) * px * (b - a) / (Math.min(b, to) - Math.max(a, from));   // as if not cut off
      for (let m = from - ((from - MONDAY) % 28 + 28) % 28; m < to; m += 28) {
        if (m + 28 <= from) continue;
        if (wide(m, m + 28) < 4 * ROOM.week) { put(m, m + 28, 'm'); continue; }
        for (let w = m; w < Math.min(m + 28, to); w += 7) {
          if (w + 7 <= from) continue;
          if (wide(w, w + 7) < 7 * ROOM.day) put(w, w + 7, 'w');
          else for (let d = w; d < w + 7; d++) if (d >= from && d < to) put(d, d + 1, 'd');
        }
      }
      // a last slot that is only a sliver (the build came two days into it) joins the one before
      const z = slots.at(-1), y = slots.at(-2);
      if (y && y.unit !== 'early' && (z.hi - z.lo) * px < SLIVER) { slots.pop(); y.days += z.days; y.hi = z.hi; }
      if (tail) slots.push({ id: 'late', unit: 'late', day: to, days: newest + 1 - to, lo: 1 - tail, hi: 1 });
      start = slots.map(s => s.day);
      return slots;
    },
    slotOf(n) {
      if (n.day === null) return APART;
      let a = 0, b = start.length - 1;
      while (a < b) { const c = (a + b + 1) >> 1; if (start[c] <= n.day) a = c; else b = c - 1; }
      return a;
    },
  };
}
