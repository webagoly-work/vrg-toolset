// path.js: how a figure gets from one place to another: along a floor, and up or down in a lift. Pure.
//   createWays(layout) → { route({ x, y }, { x, y }) → [{ walk: [x0, x1], y } | { lift: id, x, from, to }], row(y, x), rows }
// A floor's walkable row is made of the rooms, risers and lift stops that touch each other at the same y, and the layout's `links`.
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else (root.VF = root.VF || {}).path = m; })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const JOIN = 16;                                   // the cavity between two rooms is thinner than this
  // intervals at one height, merged where they touch
  function merge(list) {
    const out = []; let cur = null;
    for (const [x0, x1] of list.slice().sort((a, b) => a[0] - b[0])) { if (cur && x0 <= cur.x1 + JOIN) cur.x1 = Math.max(cur.x1, x1); else { cur = { x0, x1 }; out.push(cur); } }
    return out;
  }
  function createWays(layout) {
    const lifts = layout.lifts || [], byY = new Map();
    const add = (y, x0, x1) => { if (!byY.has(y)) byY.set(y, []); byY.get(y).push([x0, x1]); };
    for (const r of layout.rooms) add(r.y, r.x, r.x + r.w);
    for (const l of lifts) for (const y of l.stops) add(y, l.x, l.x + l.w);
    for (const s of layout.risers || []) for (const y of layout.levels || []) add(y, s.x, s.x + s.w);
    for (const k of layout.links || []) add(k.y, k.x0, k.x1);
    const rows = [...byY].flatMap(([y, list]) => merge(list).map(r => ({ y, ...r })));
    const row = (y, x) => rows.find(r => r.y === y && x >= r.x0 - 2 && x <= r.x1 + 2) || null;
    const mid = l => l.x + l.w / 2;
    const stops = lifts.flatMap(l => l.stops.map(y => ({ l, y, row: row(y, mid(l)) })));

    // Dijkstra over the lift stops; a ride costs a little extra, so nobody changes lifts for nothing
    function route(a, b) {
      const ra = row(a.y, a.x), rb = row(b.y, b.x);
      if (!ra || !rb) return null;
      if (ra === rb) return a.x === b.x ? [] : [{ walk: [a.x, b.x], y: a.y }];
      const best = new Map(), from = new Map(), open = new Set(), done = new Set();
      stops.forEach((s, i) => { if (s.row === ra) { best.set(i, Math.abs(mid(s.l) - a.x)); open.add(i); } });
      while (open.size) {
        let i = -1; for (const k of open) if (i < 0 || best.get(k) < best.get(i)) i = k;
        open.delete(i); done.add(i); const s = stops[i];
        stops.forEach((t, k) => {
          if (done.has(k)) return;
          const cost = t.l === s.l ? 60 + Math.abs(t.y - s.y) * .6 : t.row === s.row ? Math.abs(mid(t.l) - mid(s.l)) : Infinity;
          const c = best.get(i) + cost;
          if (c < (best.has(k) ? best.get(k) : Infinity)) { best.set(k, c); from.set(k, i); open.add(k); }
        });
      }
      let end = -1, low = Infinity;
      stops.forEach((s, i) => { if (s.row === rb && best.has(i)) { const c = best.get(i) + Math.abs(mid(s.l) - b.x); if (c < low) { low = c; end = i; } } });
      if (end < 0) return null;
      const chain = []; for (let i = end; i !== undefined; i = from.get(i)) chain.unshift(stops[i]);
      const out = []; let x = a.x, y = a.y;
      for (const s of chain) {
        if (s.y === y) { if (mid(s.l) !== x) out.push({ walk: [x, mid(s.l)], y }); }
        else { const last = out[out.length - 1]; if (last && last.lift === s.l.id) last.to = s.y; else out.push({ lift: s.l.id, x: mid(s.l), from: y, to: s.y }); }
        x = mid(s.l); y = s.y;
      }
      if (x !== b.x) out.push({ walk: [x, b.x], y });
      return out;
    }
    return { route, row, rows };
  }
  const lengthOf = legs => (legs || []).reduce((n, l) => n + (l.walk ? Math.abs(l.walk[1] - l.walk[0]) : Math.abs(l.to - l.from)), 0);
  return { createWays, lengthOf, merge, JOIN };
});
