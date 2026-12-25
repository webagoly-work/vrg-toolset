// HEX foundation, layer 4: Meaning. The draft specification is docs/hex/foundation/L4.md (Part A).
// Uses only layer 1 (Matter). No storage here: callers hand in `lookup(idText)`, which gives the stored item or null (layer 2's job).
import { Typed, typed, value, text, fingerprint, id as ID, unit, number } from '../../matter/core/index.mjs';

export class MeaningError extends Error {
  constructor(code, message, at) { super(message ? `${code}: ${message}` : code); this.name = 'MeaningError'; this.code = code; this.at = at; }
}
const refuse = (code, message, at) => { throw new MeaningError(code, message, at); };

export const FORM = 'hex/item-1';
const isMap = value.isMap, isTyped = v => v instanceof Typed;
const keysOf = m => value.sortedKeys(m).map(p => (Array.isArray(p) ? p[1] : p));
export function kindOf(v) {
  if (v === null || v === undefined) return 'nothing';
  if (typeof v === 'boolean') return 'yes-no';
  if (typeof v === 'string') return 'text';
  if (typeof v === 'number' || typeof v === 'bigint') return 'number';
  if (isTyped(v)) return v.kind;
  if (Array.isArray(v)) return 'list';
  if (v instanceof Uint8Array) return 'bytes';
  if (isMap(v)) return 'map';
  return 'number';                                                    // layer 1's exact number object
}
const idText = v => (isTyped(v) ? v.text : v);
export const same = (a, b) => (typeof a === 'string' && typeof b === 'string' ? text.same(a, b) : value.equal(a, b));
export const tidyName = n => typeof n === 'string' && n !== '' && text.normalise(n) === n && !/[\u0000-\u001f\u007f-\u009f]/.test(n) && !/^ | $/.test(n);

// ---------- the item ----------
const KEYS = { form: 'text', id: 'id', type: 'id', tags: 'list', fields: 'map', legend: 'map', origin: 'map', now: 'id' };
const ORIGIN = { from: 'fingerprint', by: 'list', 'by-print': 'list', source: 'text', 'old-id': 'text' };
export function itemRead(v) {
  if (!isMap(v) || v.form !== FORM) refuse('item.form', 'not an item of form ' + FORM);
  for (const k of keysOf(v)) if (!(k in KEYS) || kindOf(v[k]) !== KEYS[k]) refuse('item.shape', `the key "${k}" is not allowed here or holds the wrong kind of value`, [k]);
  for (const k of ['id', 'fields']) if (!(k in v)) refuse('item.shape', `the key "${k}" is missing`, [k]);
  if ('tags' in v && v.tags.some(t => kindOf(t) !== 'id')) refuse('item.shape', 'a tag must be an ID', ['tags']);
  if ('origin' in v) for (const k of keysOf(v.origin)) if (!(k in ORIGIN) || kindOf(v.origin[k]) !== ORIGIN[k]) refuse('item.shape', `origin cannot hold "${k}" like this`, ['origin', k]);
  return v;
}
export function itemMake({ id, type, fields = {}, tags, legend, origin }) {
  const it = { form: FORM, id, fields };
  if (type) it.type = type;
  if (tags && tags.length) it.tags = [...new Map(tags.map(t => [t.text, t])).values()].sort((a, b) => (a.text < b.text ? -1 : a.text > b.text ? 1 : 0));
  if (legend && Object.keys(legend).length) it.legend = legend;
  if (origin && Object.keys(origin).length) it.origin = origin;
  return itemRead(it);
}

// ---------- links: every ID or fingerprint inside an item, except its own `id`. Kind = where it stands; direction = out ----------
export function itemLinks(item) {
  const out = [];
  const walk = (v, path) => {
    const k = kindOf(v);
    if (k === 'id' || k === 'fingerprint') out.push({ path, kind: path[0] === 'fields' ? String(path[1]) : path[0], by: k, to: v.text });
    else if (k === 'list') v.forEach((x, i) => walk(x, [...path, i]));
    else if (k === 'map') for (const key of keysOf(v)) walk(v[key], [...path, key]);
  };
  for (const k of ['type', 'tags', 'now', 'origin', 'fields']) if (k in item) walk(item[k], [k]);
  return out;
}
// Back-links are never stored: they are found by looking through the items handed in.
export function linksTo(target, items) {
  const t = idText(target), out = [];
  for (const it of items) for (const l of itemLinks(it)) if (l.to === t) out.push({ from: it.id.text, kind: l.kind, path: l.path });
  return out;
}
const readable = v => { try { return itemRead(v); } catch (e) { return null; } };
export function linkFollow(start, lookup) {
  const passed = []; let cur = idText(start);
  for (let steps = 0; ; steps++) {
    const stored = lookup(cur) || null, it = stored && readable(stored);
    if (!it || !('now' in it)) return { item: stored, end: cur, passed, ring: false };
    if (passed.includes(cur)) {
      const ring = passed.slice(passed.indexOf(cur)), end = [...ring].sort()[0];
      return { item: lookup(end) || null, end, passed: passed.filter(p => p !== end), ring: true };
    }
    if (steps === 64) refuse('link.long', 'more than 64 signposts in a row');
    passed.push(cur); cur = it.now.text;
  }
}
const target = (i, lookup) => { const f = linkFollow(i, lookup); return { end: f.end, here: !!f.item, item: f.item && readable(f.item) }; };

// ---------- types: a type is itself an item; its fields describe the fields of other items ----------
export const TYPE_OF_TYPES = ID.derive('hex/meaning', 'type-1');
export const TYPE_OF_TAGS = ID.derive('hex/meaning', 'tag-1');
export const TYPE_OF_CONVERSIONS = ID.derive('hex/meaning', 'conversion-1');
const KINDS = 'text number yes-no bytes date instant local zoned when quantity id fingerprint list map any'.split(' ');
export function typeRead(item) {
  const f = itemRead(item).fields;
  if (!item.type || item.type.text !== TYPE_OF_TYPES) refuse('type.shape', 'this item is not a type');
  if (!tidyName(f.name) || !/-[1-9][0-9]*$/.test(f.name)) refuse('type.shape', 'a type needs a name ending in a number, like person-1');
  if (!Array.isArray(f.fields)) refuse('type.shape', 'a type needs a list of field descriptions');
  const seen = new Set();
  const fields = f.fields.map(d => {
    if (!isMap(d) || typeof d.key !== 'string' || typeof d.kind !== 'string') refuse('type.shape', 'a field description needs key and kind');
    if (seen.has(d.key)) refuse('type.shape', `the field "${d.key}" is described twice`);
    seen.add(d.key); return KINDS.includes(d.kind) ? d : { ...d, kind: 'any' };
  });
  if ('title' in f && !seen.has(f.title)) refuse('type.shape', 'the title names a field that is not described');
  return { ...f, fields };
}
const typeOf = (item, lookup) => { if (!('type' in item)) return null; const t = target(item.type, lookup); if (!t.item) return null; try { return typeRead(t.item); } catch (e) { return null; } };
export function itemTitle(item, lookup) {
  const t = typeOf(item, lookup); if (!t || typeof t.title !== 'string') return null;
  const v = item.fields[t.title];
  return typeof v === 'string' ? v : Array.isArray(v) && typeof v[0] === 'string' ? v[0] : null;
}

// ---------- checking: findings with a code, a path and a sentence; never a refusal, never a change ----------
const pathOrder = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) { const x = a[i], y = b[i]; if (x === y) continue;
  if (typeof x !== typeof y) return typeof x === 'number' ? -1 : 1; return x < y ? -1 : 1; } return a.length - b.length; };
export function itemCheck(item, lookup) {
  const out = [], add = (code, path, message) => out.push({ code, path, message });
  if ('tags' in item) { const t = item.tags.map(idText); if (!t.length || t.some((x, i) => i && t[i - 1] >= x)) add('fit.tags', ['tags'], 'the tags are not in order, or one is there twice'); }
  for (const [n, v] of Object.entries(item.fields)) {
    if (!tidyName(n)) add('fit.field-name', ['fields', n], `the field name "${n}" is not tidy`);
    if (v === null) add('fit.nothing', ['fields', n], `the field "${n}" holds nothing; leave it out instead`);
  }
  (item.tags || []).forEach((t, i) => { const g = target(t, lookup); if (g.here && !(g.item && g.item.type && target(g.item.type, lookup).end === TYPE_OF_TAGS)) add('fit.target', ['tags', i], 'this tag points at something that is not a tag'); });
  if (!('type' in item)) return out.sort((a, b) => pathOrder(a.path, b.path));
  const type = typeOf(item, lookup);
  if (!type) { add('fit.no-type', ['type'], 'the description of this item\'s type is not here, so its fields cannot be checked'); return out.sort((a, b) => pathOrder(a.path, b.path)); }
  const fits = (v, kind) => kind === 'any' || kindOf(v) === kind;
  const targetOk = (v, d) => { if (!d.to) return true; const t = target(v, lookup); if (!t.here) return true; return !!(t.item && t.item.type && d.to.some(x => target(x, lookup).end === target(t.item.type, lookup).end)); };
  const described = new Set();
  for (const d of type.fields) {
    described.add(d.key); const path = ['fields', d.key];
    if (!(d.key in item.fields)) { if (d.need === true) add('fit.missing', path, `"${d.key}" is needed by ${type.name} and is missing`); continue; }
    const v = item.fields[d.key]; if (v === null) continue;
    if (!fits(v, d.kind)) { add('fit.kind', path, `"${d.key}" should be a ${d.kind} and is a ${kindOf(v)}`); continue; }
    if (d.kind === 'list' && d.of) v.forEach((x, i) => { if (!fits(x, d.of)) add('fit.kind', [...path, i], `entry ${i + 1} of "${d.key}" should be a ${d.of} and is a ${kindOf(x)}`); else if (d.of === 'id' && !targetOk(x, d)) add('fit.target', [...path, i], `entry ${i + 1} of "${d.key}" points at a thing of another type`); });
    if (d.kind === 'quantity' && d['unit-kind']) { let k = null; try { k = unit.find(unit.of(v.text).unit).kind; } catch (e) { k = null; } if (k !== d['unit-kind']) add('fit.unit', path, `"${d.key}" should be a ${d['unit-kind']}`); }
    if (d.kind === 'text' && d.choices && !d.choices.some(c => same(c, v))) add('fit.choice', path, `"${d.key}" is "${v}", which is not one of: ${d.choices.join(', ')}`);
    if (d.kind === 'id' && !targetOk(v, d)) add('fit.target', path, `"${d.key}" points at a thing of another type`);
  }
  for (const k of Object.keys(item.fields)) if (!described.has(k)) add('fit.undescribed', ['fields', k], `${type.name} does not describe a field "${k}"; it is kept as it is`);
  return out.sort((a, b) => pathOrder(a.path, b.path) || (a.code < b.code ? -1 : 1));
}

// ---------- tags ----------
export const tagMatches = (tag, t) => [tag.fields.name, ...Object.values(tag.fields.label || {}), ...(tag.fields.also || [])].some(x => typeof x === 'string' && same(x, t));
export function itemsWithTag(tag, items, lookup) { const end = target(tag, lookup).end; return items.filter(it => (it.tags || []).some(t => target(t, lookup).end === end)); }

// ---------- conversions: declared steps, applied whole or not at all; fields no step names pass through untouched ----------
const STEPS = { rename: [['from', 'to'], []], add: [['key', 'value'], []], drop: [['key'], []], unit: [['key', 'to'], ['step', 'mode', 'each']], 'read-as': [['key', 'kind'], ['each']],
  wrap: [['key'], []], first: [['key'], ['rest']], swap: [['key', 'table'], ['else', 'each']], join: [['from', 'to', 'with'], []] };
export function conversionRead(item) {
  const f = itemRead(item).fields;
  if (kindOf(f.from) !== 'id' || kindOf(f.to) !== 'id' || !Array.isArray(f.steps)) refuse('convert.shape', 'a conversion needs from, to and steps');
  f.steps.forEach((s, i) => {
    if (!isMap(s) || !(s.do in STEPS)) refuse('convert.unknown-step', `step ${i + 1} is of a sort this program does not know`, i);
    const [must, may] = STEPS[s.do];
    for (const k of Object.keys(s)) if (k !== 'do' && !must.includes(k) && !may.includes(k)) refuse('convert.unknown-step', `step ${i + 1} has a key "${k}" this program does not know`, i);
    if (('rest' in s && s.rest !== 'drop') || ('else' in s && s.else !== 'keep') || ('each' in s && s.each !== true)) refuse('convert.unknown-step', `step ${i + 1} has a setting this program does not know`, i);
    for (const k of must) if (!(k in s)) refuse('convert.shape', `step ${i + 1} lacks "${k}"`, i);
    if (s.do === 'add' && s.value === null) refuse('convert.shape', `step ${i + 1} would add nothing`, i);
  });
  return f;
}
function stepApply(s, F) {
  const fail = why => { throw new MeaningError('step', why); };
  const each = (v, fn) => (s.each ? (Array.isArray(v) ? v.map(fn) : fail('each on something that is not a list')) : fn(v));
  const set = (k, v) => { if (v === null || v === undefined) fail('the result would be nothing'); F[k] = v; };
  switch (s.do) {
    case 'rename': if (!(s.from in F) || s.from === s.to) return; if (s.to in F) fail(`"${s.to}" already exists`); F[s.to] = F[s.from]; delete F[s.from]; return;
    case 'add': if (!(s.key in F)) F[s.key] = s.value; return;
    case 'drop': delete F[s.key]; return;
    case 'wrap': if (s.key in F) F[s.key] = [F[s.key]]; return;
    case 'first': { if (!(s.key in F)) return; const v = F[s.key]; if (!Array.isArray(v)) fail('not a list');
      if (v.length === 0) { delete F[s.key]; return; } if (v.length > 1 && s.rest !== 'drop') fail('more than one entry'); set(s.key, v[0]); return; }
    case 'unit': if (s.key in F) F[s.key] = each(F[s.key], v => (kindOf(v) === 'quantity' ? typed('quantity', unit.write(unit.convert(v.text, s.to, s.step, s.mode))) : fail('not a quantity'))); return;
    case 'read-as': if (s.key in F) F[s.key] = each(F[s.key], v => {
      if (s.kind === 'text') return typeof v === 'string' ? v : isTyped(v) ? v.text : fail('cannot be written as text');
      if (typeof v !== 'string') fail('not a text');
      return s.kind === 'number' ? number.of(v) : typed(s.kind, v); }); return;
    case 'swap': if (s.key in F) set(s.key, each(F[s.key], v => { const p = s.table.find(q => same(q[0], v)); if (p) return p[1]; if (s.else === 'keep') return v; return fail('no pair in the table fits'); })); return;
    case 'join': { const have = s.from.filter(k => k in F); if (!have.length) return;
      if (s.to in F && !s.from.includes(s.to)) fail(`"${s.to}" already exists`); if (have.some(k => typeof F[k] !== 'string')) fail('a part is not text');
      const t = have.map(k => F[k]).join(s.with); for (const k of have) delete F[k]; F[s.to] = t; return; }
  }
}
export function convertApply(item, conversions) {
  itemRead(item);
  if (!Array.isArray(conversions) || !conversions.length) refuse('convert.shape', 'no conversion given');
  const cs = conversions.map(conversionRead);
  if ('now' in item) refuse('convert.signpost', 'this item was merged into another; convert that one');
  if (!('type' in item) || item.type.text !== cs[0].from.text || cs.some((c, i) => i && cs[i - 1].to.text !== c.from.text)) refuse('convert.type', 'the conversions do not lead on from this item\'s type');
  const F = { ...item.fields };
  cs.forEach((c, ci) => c.steps.forEach((s, si) => {
    try { stepApply(s, F); } catch (e) { refuse('convert.step', `conversion ${ci + 1}, step ${si + 1} (${s.do}): ${e.message.replace(/^step: /, '')}. Nothing was changed.`, { conversion: ci, step: si }); }
  }));
  const origin = { from: typed('fingerprint', fingerprint.ofValue(item)), by: conversions.map(c => c.id), 'by-print': conversions.map(c => typed('fingerprint', fingerprint.ofValue(c))) };
  for (const k of ['source', 'old-id']) if (item.origin && k in item.origin) origin[k] = item.origin[k];
  const out = { form: FORM, id: item.id, type: cs[cs.length - 1].to, fields: F, origin };
  if ('tags' in item) out.tags = item.tags;
  const used = new Set(itemLinks(out).filter(l => l.by === 'id').map(l => l.to)), legend = {};
  for (const [k, v] of Object.entries(item.legend || {})) if (used.has(k)) legend[k] = v;
  for (const c of conversions) if (typeof c.fields.name === 'string') legend[c.id.text] = c.fields.name;
  if (Object.keys(legend).length) out.legend = legend;
  return itemRead(out);
}
export function convertPath(from, to, conversions) {
  const a = idText(from), b = idText(to); if (a === b) return [];
  const ok = conversions.filter(c => { try { conversionRead(c); return true; } catch (e) { return false; } });
  let frontier = new Map([[a, []]]); const best = new Map(frontier);
  for (let len = 0; len < 16 && frontier.size; len++) {
    const next = new Map();
    for (const [at, chain] of frontier) for (const c of ok) if (c.fields.from.text === at) {
      const t = c.fields.to.text; if (best.has(t)) continue;
      const ch = [...chain, c], key = x => x.map(y => y.id.text).join(' '), prev = next.get(t);
      if (!prev || key(ch) < key(prev)) next.set(t, ch);
    }
    for (const [t, ch] of next) best.set(t, ch);
    if (best.has(b)) return best.get(b);
    frontier = next;
  }
  return null;
}

// ---------- the shape layer 8 (Finding) asks for: id, type, fields, text, links, tags ----------
export function itemOutline(item) {
  const texts = []; const walk = v => { if (typeof v === 'string') texts.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (isMap(v)) for (const k of keysOf(v)) walk(v[k]); };
  walk(item.fields);
  return { id: item.id.text, type: item.type ? item.type.text : null, fields: item.fields, text: texts.join('\n'),
    links: itemLinks(item).filter(l => l.path[0] === 'fields').map(l => ({ kind: l.kind, to: l.to, by: l.by })), tags: (item.tags || []).map(idText) };
}

// ---------- the legend: remembered titles of the things an item links to ----------
export function itemLegend(item, lookup) {
  const legend = {};
  for (const l of itemLinks(item)) {
    if (l.by !== 'id') continue;
    const t = target(l.to, lookup), fresh = t.item ? itemTitle(t.item, lookup) : null;
    const name = fresh !== null ? fresh : (item.legend || {})[l.to];              // an old entry stays whenever no fresh title can be worked out
    if (typeof name === 'string') legend[l.to] = name;
  }
  return legend;
}
export function itemNeeds(item) {                                                  // the IDs to send along with a lone item, the type first
  const type = item.type ? item.type.text : null;
  const rest = [...new Set(itemLinks(item).filter(l => l.by === 'id').map(l => l.to))].filter(x => x !== type).sort();
  return type ? [type, ...rest] : rest;
}
export function editFields(item, fields) {                                         // an ordinary edit: the content is no longer what a conversion gave
  const out = { ...item, fields };
  if (out.origin) { const o = { ...out.origin }; for (const k of ['from', 'by', 'by-print']) delete o[k]; if (Object.keys(o).length) out.origin = o; else delete out.origin; }
  return itemRead(out);
}

// ---------- a type may only grow ----------
const opt = v => (v === undefined ? null : v);
export function typeGrows(o, n) {                                                  // two type descriptions: the `fields` maps of two versions of a type item
  const why = [];
  if (!same(o.name, n.name)) why.push('the name changed');
  if (!same(opt(o.after), opt(n.after))) why.push('"after" changed');
  if ('title' in o && !same(o.title, opt(n.title))) why.push('the title changed');
  const nd = new Map(n.fields.map(d => [d.key, d]));
  for (const d of o.fields) {
    const e = nd.get(d.key); if (!e) { why.push(`the field "${d.key}" was removed`); continue; }
    if (e.kind !== d.kind) why.push(`"${d.key}" changed its kind from ${d.kind} to ${e.kind}`);
    if (e.need === true && d.need !== true) why.push(`"${d.key}" became needed`);
    for (const c of ['of', 'unit-kind']) if (!same(opt(d[c]), opt(e[c]))) why.push(`"${c}" of "${d.key}" changed`);
    for (const c of ['choices', 'to']) {
      if ((c in d) !== (c in e)) why.push(`"${c}" of "${d.key}" was added or taken away`);
      else if (c in d && !d[c].every(x => e[c].some(y => same(x, y)))) why.push(`"${c}" of "${d.key}" lost entries`);
    }
  }
  const od = new Set(o.fields.map(d => d.key));
  for (const e of n.fields) if (!od.has(e.key) && e.need === true) why.push(`the new field "${e.key}" is needed`);
  return why.length ? { grows: false, why } : { grows: true, why: [] };
}

// ---------- tags: wider tags ----------
export function tagWider(tag, lookup) {
  const start = target(tag.id, lookup).end, seen = new Set(); let loop = false; const todo = [tag];
  while (todo.length) for (const w of todo.pop().fields.wider || []) {
    const t = target(w, lookup); if (t.end === start) loop = true;
    if (seen.has(t.end)) continue; seen.add(t.end); if (t.item) todo.push(t.item);
  }
  seen.delete(start);
  return { wider: [...seen].sort(), loop };
}

// ---------- two growths of one type made apart are joined field by field; what cannot be joined is a fork ----------
export function joinType(a, b) {
  const key = v => (typeof v === 'string' ? v : v && v.text !== undefined ? v.text : JSON.stringify(v));
  const first = (x, y) => (x === undefined ? y : y === undefined ? x : key(x) <= key(y) ? x : y);
  const texts = (x, y, out) => { for (const k of ['label', 'meaning']) { const m = { ...(y[k] || {}), ...(x[k] || {}) }; for (const l of Object.keys(m)) m[l] = first((x[k] || {})[l], (y[k] || {})[l]); if (Object.keys(m).length) out[k] = m; } };
  const union = (x, y) => [...x, ...y.filter(v => !x.some(w => same(v, w)))].sort((p, q) => (key(p) < key(q) ? -1 : key(p) > key(q) ? 1 : 0));
  const A = new Map(a.fields.map(d => [d.key, d])), Bm = new Map(b.fields.map(d => [d.key, d])), fields = [], forks = [];
  for (const k of [...new Set([...A.keys(), ...Bm.keys()])].sort()) {
    const x = A.get(k), y = Bm.get(k);
    if (!x || !y) { fields.push(x || y); continue; }
    const alike = ['kind', 'of', 'unit-kind'].every(c => same(opt(x[c]), opt(y[c]))) && ['choices', 'to'].every(c => (c in x) === (c in y));
    if (!alike) { forks.push(k); continue; }
    const d = { ...y, ...x }; delete d.need; delete d.label; delete d.meaning;
    if (x.need === true && y.need === true) d.need = true;
    for (const c of ['choices', 'to']) if (c in x) d[c] = union(x[c], y[c]);
    texts(x, y, d); fields.push(d);
  }
  const out = { ...b, ...a, fields }; delete out.label; delete out.meaning; delete out.title;
  const title = first(a.title, b.title); if (title !== undefined && !forks.includes(title)) out.title = title;
  texts(a, b, out);
  return { type: out, forks };
}
