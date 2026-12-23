// The slow, plain way to answer the same questions: look at every item, one after another, with the simplest code there is. It shares nothing
// with core/ on purpose (it uses the engine's own normalize), so that a mistake there is not repeated here.
const words = t => t.toLowerCase().normalize('NFC').match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu) || [];
const strip = w => w.normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/ł/g, 'l');
const list = v => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function best(it, word, whole) {
  const places = [[2, it.tags], [1, [it.text || '']], ...Object.entries(it.fields).map(([k, v]) => [k === 'title' ? 3 : 1, list(v).filter(x => typeof x === 'string')])];
  let top = 0;
  for (const [worth, texts] of places) for (const t of texts) for (const w of words(t)) {
    const n = strip(w) === strip(word) ? (w === word ? 8 : 6) : whole || !strip(w).startsWith(strip(word)) ? 0 : w.startsWith(word) ? 4 : 3;
    top = Math.max(top, n * worth);
  }
  return top;
}
function near(items, c) {
  const kinds = c.kinds && [].concat(c.kinds), along = c.along || 'both', ids = new Set(items.map(i => i.id)), reached = new Set([].concat(c.near).filter(i => ids.has(i)));
  for (let n = 0; n < c.steps; n++) {
    const now = [...reached];
    for (const it of items) for (const l of it.links) if (ids.has(l.to) && (!kinds || kinds.includes(l.kind))) {
      if (along !== 'in' && now.includes(it.id)) reached.add(l.to);
      if (along !== 'out' && now.includes(l.to)) reached.add(it.id);
    }
  }
  return reached;
}
const span = v => (v && v.kind === 'date' ? v.text : v);
function holds(items, it, c, points) {
  if (c.and) return c.and.every(x => holds(items, it, x, points));
  if (c.or) return c.or.map(x => holds(items, it, x, points)).some(Boolean);
  if (c.not) return !holds(items, it, c.not, []);
  if (c.words) { const p = [...new Set(words(c.words))].map(w => best(it, w, c.whole)); if (p.includes(0)) return false; points.push(...p); return true; }
  if (c.type) return [].concat(c.type).includes(it.type);
  if (c.tag) return it.tags.some(t => [].concat(c.tag).includes(t));
  if (c.id) return [].concat(c.id).includes(it.id);
  if (c.near) return near(items, c).has(it.id);
  const have = list(it.fields[c.field]);
  if ('exists' in c) return have.length > 0 === c.exists;
  return have.some(v => {
    const sort = z => (typeof z === 'object' ? z.kind : typeof z), like = q => sort(q) === sort(v), x = span(v), test = (k, f) => !(k in c) || (like(c[k]) && f(x, span(c[k])));
    return test('is', (a, b) => a === b) && test('from', (a, b) => a >= b) && test('to', (a, b) => a <= b) && test('above', (a, b) => a > b) && test('below', (a, b) => a < b)
      && (!('oneOf' in c) || c.oneOf.some(q => like(q) && span(q) === x))
      && (!('begins' in c) || (typeof v === 'string' && strip(v.toLowerCase()).startsWith(strip(c.begins.toLowerCase()))))
      && (!('contains' in c) || (typeof v === 'string' && strip(v.toLowerCase()).includes(strip(c.contains.toLowerCase()))));
  });
}
// The rank is the sum of the points of every words condition that held and does not stand under a not. → [[id, rank], …], best first.
export function scan(items, where) {
  const out = [];
  for (const it of items) { const points = []; if (holds(items, it, where, points)) out.push([it.id, points.reduce((a, b) => a + b, 0)]); }
  return out.sort((a, b) => b[1] - a[1] || order(a[0], b[0]));
}
