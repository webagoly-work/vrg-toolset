// VRG Jegyzetek · Listák (WP M78): the list rules for the Desktop page. The same rules as the phone's
// kit-core NoteList.kt, tested against the same cases (Notes/test/list-cases.json). A list is a note whose body is
// task lines, one item each:
//
//   - [ ] Wago 221-413 · 20 db · 85 Ft · @doboz // a szürke
//
// Works in the browser (window.VrgNoteList) and in Node (module.exports).
(function (root) {
  'use strict';
  const TASK = /^(\s*[-*] )\[( |x|X)\] ?(.*)$/;
  const NUM = /^\d+(?:[.,]\d+)?$/;
  const NUM_UNIT = /^(\d+(?:[.,]\d+)?)(\D.*)$/;
  const PRICE = /^(\d+(?:[.,]\d+)?)\s*(?:ft|huf)\.?$/i;
  const TAIL_PRICE = /^(.*\S)\s+(\d+(?:[.,]\d+)?)\s*(?:ft|huf)\.?$/i;
  const CAT = /^@([a-z0-9-]+)$/;
  const SEP = ' · ';

  const fold = s => String(s).toLowerCase().normalize('NFD').replace(/\p{M}+/gu, '');
  const num = s => Number(String(s).replace(',', '.'));
  const round3 = d => Math.round(d * 1000) / 1000;
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  function fmt(d) {
    const r = round3(d);
    return Math.abs(r - Math.round(r)) < 1e-9 ? String(Math.round(r)) : String(r).replace('.', ',');
  }

  // ---- the kit -----------------------------------------------------------------------------------------------------
  function kitFrom(o) {
    if (!o || o.format !== 'vrg-listkit') throw new Error('not a vrg-listkit file');
    if (o.version !== 1) throw new Error('vrg-listkit version ' + o.version + ' is not known');
    const units = (o.units || []).map(u => ({ id: u.id, aliases: u.aliases || [], step: u.step || 1, dim: !!u.dim }));
    const categories = (o.categories || []).map(c => ({ id: c.id, label: c.label || '', sym: c.sym || '•', color: c.color || '#6b7a8c',
      domain: c.domain || 'mind', words: c.words || [], fallback: !!c.fallback }));
    const items = (o.items || []).map(i => ({ name: i.name, unit: i.unit || null, cat: i.cat || null }));
    const byAlias = new Map();
    units.forEach(u => u.aliases.concat([u.id]).forEach(a => byAlias.set(fold(a), u)));
    const kit = { units, categories, items };
    kit.unit = t => (t == null ? null : byAlias.get(fold(String(t).trim())) || null);
    kit.category = id => categories.find(c => c.id === id) || null;
    kit.fallback = categories.find(c => c.fallback) || { id: 'egyeb', label: 'Egyéb', sym: '•', color: '#6b7a8c', domain: 'mind', words: [], fallback: true };
    kit.categorize = (name, learned) => {
      const f = fold(String(name).trim());
      const l = learned && learned[f];
      if (l && kit.category(l)) return l;
      const it = items.find(i => fold(i.name) === f);
      if (it && it.cat && kit.category(it.cat)) return it.cat;
      let best = null, len = 0;
      for (const c of categories) for (const w of c.words) {
        const k = fold(w);
        if (k.length > len && wordAt(f, k)) { best = c.id; len = k.length; }
      }
      return best || kit.fallback.id;
    };
    return kit;
  }
  function wordAt(text, word) {
    let i = text.indexOf(word);
    while (i >= 0) {
      if (i === 0 || !/[\p{L}\p{N}]/u.test(text[i - 1])) return true;
      i = text.indexOf(word, i + 1);
    }
    return false;
  }

  // ---- one line ----------------------------------------------------------------------------------------------------
  function item(o) {
    return { line: -1, done: false, name: '', qty: null, unit: null, price: null, cat: null, note: '', ...o };
  }

  function quantity(s, kit) {
    const toks = s.trim().split(/\s+/);
    if (toks.length === 1) {
      if (NUM.test(toks[0])) return [num(toks[0]), null];
      const m = NUM_UNIT.exec(toks[0]);
      if (m) { const u = kit.unit(m[2]); if (u) return [num(m[1]), u.id]; }
      return null;
    }
    if (toks.length === 2 && NUM.test(toks[0])) { const u = kit.unit(toks[1]); if (u) return [num(toks[0]), u.id]; }
    return null;
  }

  function inline(name, kit) {
    const toks = name.trim().split(/\s+/).filter(Boolean);
    if (toks.length < 2) return null;
    const t0 = toks[0];
    if (NUM.test(t0)) {
      const u = kit.unit(toks[1]);
      return u && toks.length >= 3 ? [num(t0), u.id, toks.slice(2).join(' ')] : [num(t0), null, toks.slice(1).join(' ')];
    }
    let m = NUM_UNIT.exec(t0);
    if (m) { const u = kit.unit(m[2]); if (u) return [num(m[1]), u.id, toks.slice(1).join(' ')]; }
    const last = toks[toks.length - 1];
    m = NUM_UNIT.exec(last);
    if (m) { const u = kit.unit(m[2]); if (u && !u.dim) return [num(m[1]), u.id, toks.slice(0, -1).join(' ')]; }
    if (toks.length >= 3 && NUM.test(toks[toks.length - 2])) {
      const u = kit.unit(last);
      if (u && !u.dim) return [num(toks[toks.length - 2]), u.id, toks.slice(0, -2).join(' ')];
    }
    return null;
  }

  function parse(text, kit, line = -1, done = false) {
    let t = String(text).trim(), note = '';
    const ni = t.indexOf(' // ');
    if (ni >= 0) { note = t.slice(ni + 4).trim(); t = t.slice(0, ni).trim(); }
    if (t.endsWith(' //')) t = t.slice(0, -3).trim();
    let qty = null, unit = null, price = null, cat = null;
    const segs = t.split(SEP);
    let name = segs[0].trim();
    for (const raw of segs.slice(1)) {
      const s = raw.trim();
      const c = CAT.exec(s), pr = PRICE.exec(s), q = qty == null ? quantity(s, kit) : null;
      if (c) cat = c[1];
      else if (pr) price = num(pr[1]);
      else if (q) { qty = q[0]; unit = q[1]; }
      else name = name + SEP + s;
    }
    if (price == null) { const m = TAIL_PRICE.exec(name); if (m) { price = num(m[2]); name = m[1].trim(); } }
    if (qty == null) { const r = inline(name, kit); if (r) { [qty, unit, name] = r; } }
    return item({ line, done, name, qty, unit, price, cat, note });
  }

  function line(i) {
    let s = '- [' + (i.done ? 'x' : ' ') + '] ' + String(i.name).trim();
    if (i.qty != null || i.unit != null) s += SEP + fmt(i.qty == null ? 1 : i.qty) + (i.unit ? ' ' + i.unit : '');
    if (i.price != null) s += SEP + fmt(i.price) + ' Ft';
    if (i.cat) s += SEP + '@' + i.cat;
    if (i.note && i.note.trim()) s += ' // ' + i.note.trim();
    return s;
  }

  // ---- the body ----------------------------------------------------------------------------------------------------
  const lines = body => (body === '' ? [] : String(body).split('\n'));

  function items(body, kit) {
    const out = [];
    lines(body).forEach((l, i) => {
      const m = TASK.exec(l);
      if (m && m[3].trim()) out.push(parse(m[3], kit, i, m[2] !== ' '));
    });
    return out;
  }

  function isList(body) {
    let any = false;
    for (const l of String(body).split('\n')) {
      if (!l.trim() || l.trimStart().startsWith('#')) continue;
      const m = TASK.exec(l);
      if (!m) return false;
      if (m[3].trim()) any = true;
    }
    return any;
  }

  function set(body, ln, f, kit) {
    const ls = lines(body);
    if (ln < 0 || ln >= ls.length) return body;
    const m = TASK.exec(ls[ln]);
    if (!m) return body;
    const n = f(parse(m[3], kit, ln, m[2] !== ' '));
    if (n == null) ls.splice(ln, 1); else ls[ln] = line(n);
    return ls.join('\n');
  }

  const upFirst = s => (s ? s[0].toUpperCase() + s.slice(1) : s);

  function add(body, text, kit, learned) {
    let p = parse(text, kit);
    if (!p.name.trim()) return null;
    p.name = upFirst(p.name);
    if (p.cat == null && learned) { const c = learned[fold(p.name)]; if (c && kit.categorize(p.name) !== c) p.cat = c; }
    const key = fold(p.name);
    const same = items(body, kit).filter(i => fold(i.name) === key && (i.unit == null || p.unit == null || i.unit === p.unit))
      .sort((a, b) => a.done - b.done)[0];
    if (same) {
      const merged = same.done ? { ...same, done: false, qty: p.qty != null ? p.qty : same.qty }
        : { ...same, qty: (same.qty == null ? 1 : same.qty) + (p.qty == null ? 1 : p.qty) };
      const out = { ...merged, unit: same.unit || p.unit, price: p.price != null ? p.price : same.price,
        cat: p.cat || same.cat, note: p.note.trim() ? p.note : same.note };
      return { body: set(body, same.line, () => out, kit), line: same.line, merged: true, item: out };
    }
    const ls = lines(body);
    const empty = ls.findIndex(l => { const m = TASK.exec(l); return !!m && !m[3].trim(); });
    let at;
    if (empty >= 0) { ls[empty] = line(p); at = empty; }
    else {
      let lastItem = -1;
      ls.forEach((l, i) => { if (TASK.test(l)) lastItem = i; });
      if (lastItem >= 0) at = lastItem + 1;
      else { while (ls.length && !ls[ls.length - 1].trim()) ls.pop(); at = ls.length; }
      ls.splice(at, 0, line(p));
    }
    return { body: ls.join('\n'), line: at, merged: false, item: { ...p, line: at } };
  }

  const toggle = (body, ln, kit) => set(body, ln, i => ({ ...i, done: !i.done }), kit);
  const update = (body, it, kit) => set(body, it.line, () => it, kit);
  const remove = (body, ln, kit) => set(body, ln, () => null, kit);
  function step(body, ln, dir, kit) {
    return set(body, ln, i => {
      const u = kit.unit(i.unit), s = u ? u.step : 1;
      const q = round3((i.qty == null ? 1 : i.qty) + dir * s);
      return q < s ? i : { ...i, qty: q };
    }, kit);
  }
  function clearDone(body, kit) {
    const gone = new Set(items(body, kit).filter(i => i.done).map(i => i.line));
    return String(body).split('\n').filter((_, i) => !gone.has(i)).join('\n');
  }
  function setAll(body, done, kit) {
    let b = body;
    items(body, kit).filter(i => i.done !== done).forEach(i => { b = set(b, i.line, x => ({ ...x, done }), kit); });
    return b;
  }
  function move(body, from, to) {
    const ls = lines(body);
    if (from < 0 || to < 0 || from >= ls.length || to >= ls.length || from === to) return body;
    const [l] = ls.splice(from, 1);
    ls.splice(to, 0, l);
    return ls.join('\n');
  }
  function plain(title, body, kit) {
    let s = title && title.trim() ? title.trim() + '\n' : '';
    items(body, kit).filter(i => !i.done).forEach(i => {
      s += '☐ ' + i.name;
      if (i.qty != null || i.unit != null) s += ' – ' + fmt(i.qty == null ? 1 : i.qty) + (i.unit ? ' ' + i.unit : '');
      if (i.note && i.note.trim()) s += ' (' + i.note + ')';
      s += '\n';
    });
    return s.trimEnd();
  }

  // ---- the view ----------------------------------------------------------------------------------------------------
  const categoryOf = (i, kit, learned) => kit.category(i.cat) || kit.category(kit.categorize(i.name, learned)) || kit.fallback;

  function sections(list, kit, sort = 'category', order = [], learned = {}, hideDone = false) {
    const open = list.filter(i => !i.done), out = [];
    if (sort === 'category') {
      const ids = [...new Set(order.concat(kit.categories.map(c => c.id)))];
      const rank = new Map(ids.map((id, i) => [id, i]));
      const groups = new Map();
      open.forEach(i => { const c = categoryOf(i, kit, learned); if (!groups.has(c.id)) groups.set(c.id, { cat: c, items: [] }); groups.get(c.id).items.push(i); });
      [...groups.values()].sort((a, b) => (rank.has(a.cat.id) ? rank.get(a.cat.id) : Infinity) - (rank.has(b.cat.id) ? rank.get(b.cat.id) : Infinity) || cmp(a.cat.label, b.cat.label))
        .forEach(g => out.push({ cat: g.cat, items: g.items, done: false }));
    } else if (open.length) {
      out.push({ cat: null, items: sort === 'alpha' ? open.slice().sort((a, b) => cmp(fold(a.name), fold(b.name))) : open, done: false });
    }
    const done = list.filter(i => i.done);
    if (done.length && !hideDone) out.push({ cat: null, items: done, done: true });
    return out;
  }

  function totals(list) {
    const priced = list.filter(i => i.price != null);
    const cost = i => i.price * (i.qty == null ? 1 : i.qty);
    return { open: list.filter(i => !i.done).length, done: list.filter(i => i.done).length, total: list.length,
      sum: priced.reduce((s, i) => s + cost(i), 0), sumOpen: priced.filter(i => !i.done).length, priced: priced.length,
      openSum: priced.filter(i => !i.done).reduce((s, i) => s + cost(i), 0) };
  }

  function learned(bodies, kit) {
    const m = {};
    bodies.forEach(b => items(b, kit).forEach(i => { if (i.cat) m[fold(i.name)] = i.cat; }));
    return m;
  }

  function suggest(query, bodies, current, kit, limit = 8) {
    const hist = new Map();
    bodies.forEach(b => {
      if (!isList(b)) return;
      items(b, kit).forEach(i => {
        const k = fold(i.name);
        if (!hist.has(k)) hist.set(k, { name: i.name, unit: i.unit, cat: i.cat, uses: 0 });
        const h = hist.get(k);
        h.uses++; h.name = i.name; if (i.unit != null) h.unit = i.unit; if (i.cat != null) h.cat = i.cat;
      });
    });
    kit.items.forEach(x => { const k = fold(x.name); if (!hist.has(k)) hist.set(k, { name: x.name, unit: x.unit, cat: x.cat, uses: 0 }); });
    const open = new Map(current.filter(i => !i.done).map(i => [fold(i.name), i]));
    const q = fold(query.trim());
    const score = k => (!q ? 1 : k === q ? 4 : k.startsWith(q) ? 3 : k.split(/[^\p{L}\p{N}]+/u).some(w => w.startsWith(q)) ? 2 : q.length >= 3 && k.includes(q) ? 1 : 0);
    return [...hist.entries()]
      .filter(([k, h]) => (!q ? h.uses > 0 && !open.has(k) : score(k) > 0))
      .sort((a, b) => score(b[0]) - score(a[0]) || b[1].uses - a[1].uses || cmp(a[0], b[0]))
      .slice(0, limit)
      .map(([k, h]) => ({ name: h.name, unit: h.unit || null, cat: h.cat || null, uses: h.uses, onList: open.has(k), qty: open.has(k) ? open.get(k).qty : null }));
  }

  const api = { SEP, fold, fmt, kitFrom, parse, line, items, isList, add, toggle, update, remove, step, clearDone, setAll, move, plain,
    categoryOf, sections, totals, learned, suggest };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VrgNoteList = api;
})(typeof window !== 'undefined' ? window : globalThis);
