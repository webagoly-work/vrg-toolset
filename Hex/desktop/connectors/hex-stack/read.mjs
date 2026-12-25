// read.mjs: the Hex Stack's graph (stack.json, written by Hex/stack/build.js, schema 2) cut down to what a view needs. Pure: text in, plain data out.
// Open work, decisions, signals and most of the outer layers have no dates in the source. Such an item borrows one from an item it is linked
// to; the borrowed date always travels with `via`, so a page can never take it for a real one. What finds none stays undated.
import { isPlain, jsonSize } from '../../core/check.mjs';

export const SCHEMA = 2;
const DAY = /^\d{4}-\d\d-\d\d$/, ID = /^[A-Z]:./;
// a day of the calendar: the engine would read 30 February as 2 March
const isDay = v => { if (typeof v !== 'string' || !DAY.test(v)) return false; const ms = Date.parse(v); return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === v; };
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
// words for a person to read: a cut is shown, and it never goes through the middle of a sign of two halves
const words = (v, max) => (typeof v !== 'string' || v.length <= max ? text(v, max) : v.slice(0, max - 1).replace(/[\ud800-\udbff]$/, '').trimEnd() + '…');

// Where a layer may borrow from, best source first. pick: 'first' = when it was first named, 'last' = the latest sign of it.
// deep: the linked item may itself have a borrowed date (a decision takes its file's; the file has it from a commit).
const BORROW = {
  T: [{ rels: ['looks-done'], pick: 'last' }, { rels: ['todo-of'], pick: 'last' }],
  Q: [{ rels: ['led-to', 'mentions', 'ref:q', 'ref:p'], from: 'SLR', pick: 'first' }, { rels: ['holds'], pick: 'first', deep: true }],
  J: [{ rels: ['warns'], pick: 'last', deep: true }],
  L: [{ rels: ['on-line'], pick: 'last' }],
};
const ANY = { rels: null, pick: 'first' };                          // the last resort: any dated item it is linked to
// The layers around the core. Where one of them has dates of its own they say when it last changed (Hex/stack/lib), so a borrowed one is the
// last trace too: of a commit, a run or a dev line, else of anything, else of its own layer (a part from the page that wears it). A guess, a
// warning and a pillar are no traces. People and pillars are of no day at all.
const NEAR = 'FNVDPCMAGKO', NO_TRACE = ['warns', 'pillar', 'alike', 'part'];
const TRACES = [{ rels: null, not: NO_TRACE, from: 'RUL', pick: 'last' }, { rels: null, not: NO_TRACE, pick: 'last' }, { rels: null, not: ['warns', 'pillar', 'alike'], own: true, pick: 'last', deep: true }];

// → { ok: true, graph } or { ok: false, why: 'broken' | 'schema' }
export function parseStack(source) {
  let j;
  try { j = JSON.parse(source.replace(/^\uFEFF/, '')); } catch { return { ok: false, why: 'broken' }; }
  if (!isPlain(j) || !Array.isArray(j.nodes) || !Array.isArray(j.edges)) return { ok: false, why: 'broken' };
  if (j.schema !== SCHEMA) return { ok: false, why: 'schema' };
  const nodes = new Map(), links = [], around = new Map();
  for (const n of j.nodes) {
    if (!n || typeof n.id !== 'string' || !ID.test(n.id) || n.id.length > 200 || nodes.has(n.id)) continue;
    nodes.set(n.id, {
      id: n.id, layer: n.id[0], kind: text(n.kind, 60), title: words(n.title, 200), brief: words(n.brief, 600), state: text(n.state, 120),
      day: typeof n.t === 'string' && isDay(n.t.slice(0, 10)) ? n.t.slice(0, 10) : '',
      pillars: Array.isArray(n.ent) ? n.ent.filter(p => typeof p === 'string').slice(0, 6) : [], via: null,
    });
    around.set(n.id, []);
  }
  for (const e of j.edges) {
    if (!e || !nodes.has(e.a) || !nodes.has(e.b) || typeof e.rel !== 'string' || e.a === e.b) continue;
    links.push({ a: e.a, b: e.b, rel: e.rel });
    around.get(e.a).push({ id: e.b, rel: e.rel }); around.get(e.b).push({ id: e.a, rel: e.rel });
  }
  const names = (list, key) => Object.fromEntries((Array.isArray(list) ? list : []).filter(x => x && typeof x[key] === 'string').map(x => [x[key], text(x.hu || x.name, 60) || x[key]]));
  // kept: layers written by hand, and the day their source last changed. A rebuild cannot make them newer.
  const kept = Object.fromEntries(Object.entries(isPlain(j.kept) ? j.kept : {}).filter(([k, v]) => /^[A-Z]$/.test(k) && isPlain(v) && isDay(v.changed)).map(([k, v]) => [k, { day: v.changed, file: text(v.file, 120) }]));
  const graph = { kept, builtAt: Date.parse(j.generated) || 0, nodes, links, around, layers: names(j.layers, 'code'), pillars: names(j.entities, 'id') };
  borrow(graph);
  return { ok: true, graph };
}

function borrow({ nodes, around }) {
  const own = new Set([...nodes.values()].filter(n => n.day).map(n => n.id));
  const steps = n => (n.via ? n.via.steps : 0);
  const from = (n, rule) => {
    let best = null;
    for (const { id, rel } of around.get(n.id)) {
      const o = nodes.get(id);
      if (!o.day || (!rule.deep && !own.has(id)) || (rule.rels && !rule.rels.includes(rel)) || (rule.from && !rule.from.includes(o.layer)) || (rule.not && rule.not.includes(rel)) || (rule.own && o.layer !== n.layer)) continue;
      const better = !best || (rule.pick === 'first' ? o.day < best.day : o.day > best.day) || (o.day === best.day && o.id < best.id);
      if (better) best = { day: o.day, id, rel, steps: steps(o) + 1 };
    }
    return best;
  };
  const give = (n, b) => { n.day = b.day; n.via = { id: b.id, rel: b.rel, steps: b.steps }; };
  // plain rules first, then the ones that lean on a borrowed date (twice: a signal on a decision that has it from its file), then any link
  for (const pass of ['plain', 'deep', 'deep', 'any']) {
    const found = [];
    for (const n of nodes.values()) {
      if (n.day || !BORROW[n.layer]) continue;
      const rules = pass === 'any' ? [ANY] : BORROW[n.layer].filter(r => !!r.deep === (pass === 'deep'));
      for (const r of rules) { const b = from(n, r); if (b) { found.push([n, b]); break; } }
    }
    for (const [n, b] of found) give(n, b);                         // after the pass, so the order of the file does not matter
  }
  // the outer layers come last: none of the dates above leans on theirs
  for (const r of TRACES) {
    const found = [];
    for (const n of nodes.values()) if (!n.day && NEAR.includes(n.layer)) { const b = from(n, r); if (b) found.push([n, b]); }
    for (const [n, b] of found) give(n, b);
  }
}

// The items of the asked layers and the links among them. No body text goes along: that is asked for one item at a time.
export function batchOf(g, layers) {
  const want = new Set(layers), at = new Map(), items = [];
  for (const n of g.nodes.values()) if (want.has(n.layer)) {
    at.set(n.id, items.length);
    items.push({ id: n.id, kind: n.kind, title: n.title, state: n.state, day: n.day, via: n.via, pillars: n.pillars });
  }
  const links = g.links.filter(l => at.has(l.a) && at.has(l.b)).map(l => [at.get(l.a), at.get(l.b), l.rel]);
  const used = new Set(items.flatMap(n => n.pillars)), pick = (o, keep) => Object.fromEntries(Object.entries(o).filter(([k]) => keep.has(k)));
  return { builtAt: g.builtAt, items, links, layers: pick(g.layers, want), kept: pick(g.kept, want), pillars: pick(g.pillars, used) };
}

// A batch cut up so that no part is larger than `most` as JSON text. → { head: all but the items and links, parts: [{ items, links }] }
export function inParts({ items, links, ...head }, most) {
  const parts = []; let now, size;
  const open = () => { parts.push(now = { items: [], links: [] }); size = 0; };
  open();
  for (const [key, list] of [['items', items], ['links', links]]) for (const x of list) {
    const n = jsonSize(x) + 1;
    if (size && size + n > most) open();
    now[key].push(x); size += n;
  }
  return { head, parts };
}

// One item: its text, what its date comes from, and how many links lead to layers that were not asked for.
export function itemOf(g, id, layers) {
  const n = g.nodes.get(id);
  if (!n) return null;
  const outside = {}, v = n.via && g.nodes.get(n.via.id);
  for (const o of g.around.get(id)) if (!layers.includes(o.id[0])) outside[o.id[0]] = (outside[o.id[0]] || 0) + 1;
  return { id, brief: n.brief, via: v ? { ...n.via, layer: v.layer, title: v.title } : null, outside, names: Object.fromEntries(Object.keys(outside).map(l => [l, g.layers[l] || l])) };
}

const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// Ids of the items that hold every word in their title or text.
export function findIn(g, words, layers) {
  const w = fold(words).split(/\s+/).filter(Boolean);
  if (!w.length) return [];
  return [...g.nodes.values()].filter(n => layers.includes(n.layer)).filter(n => { const t = fold(n.title + ' ' + n.brief); return w.every(x => t.includes(x)); }).map(n => n.id);
}
