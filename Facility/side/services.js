// services.js: the building's service lines, routed from the layout. Pure: no drawing here.
//   createServices(layout, spots?) → { lanes, risers, taps, route(type, a, b) → [[x, y], …] | null, near(x, y, reach) → { type, room? } | null }
//   spots(room) → { read, desk, run, comm } in the room's own x: a line comes up where the equipment that uses it stands.
//   a and b: a room's id, or 'out' (the stack on the surface).
// Every type has its own lane, so lines run in ordered layers and cross without tangling:
//   under the raised floor   comm · power · supply · return          (void `service.floor`)
//   under the slab           drain · air · tube · fire               (void `service.ceil`, over the ceilings of the level below)
//   in a riser               one place for each, the same order on every level
(function (root, make) {
  const path = typeof module === 'object' && module.exports ? require('./path.js') : root.VF.path;
  const m = make(path); if (typeof module === 'object' && module.exports) module.exports = m; else (root.VF = root.VF || {}).services = m;
})(typeof self !== 'undefined' ? self : this, function (path) {
  'use strict';
  // lane: 'floor' = in the void under the room's own floor · 'under' = under that floor's slab · 'ceil' = in the void over the room's ceiling
  // dy = from the level's floor line down to the lane, dx = from the riser's left side, r = half thickness, at = the spot it serves
  const TYPES = [
    { id: 'comm', hu: 'Hírközlés', en: 'Communication', lane: 'floor', dy: 8, dx: 24.6, r: 1.5, at: 'comm', up: 20, hub: 'd-exchange', unit: 'üzenet',
      carries: 'megbízás a segédeknek, jelentés vissza, üzenet munkamenetek között, kérés a felhasználótól', source: 'segédek naplói, beérkezett üzenetek és kérések a naplóban' },
    { id: 'power', hu: 'Áram', en: 'Electrical', lane: 'floor', dy: 14.5, dx: 21.2, r: 2.2, at: 'run', up: 15, hub: 'v-plant', unit: 'token/perc',
      carries: 'a frissen elhasznált tokenek energiája a generátortól a szobák fényéig; ahol parancs fut, vastagabb', source: 'usage: input, új gyorsítótár és output, utolsó két perc; Bash, PowerShell, Monitor hívások, amelyekre még nincs válasz' },
    { id: 'supply', hu: 'Előremenő víz', en: 'Water supply', lane: 'floor', dy: 21, dx: 10.6, r: 1.8, at: 'read', up: 11, hub: 'v-plant', unit: 'token/perc',
      carries: 'beolvasott kontextus', source: 'usage: input + új gyorsítótár, utolsó két perc' },
    { id: 'return', hu: 'Visszatérő víz', en: 'Water return', lane: 'floor', dy: 26, dx: 14.4, r: 1.8, at: 'desk', up: 11, hub: 'v-plant', unit: 'token/perc',
      carries: 'megírt kimenet', source: 'usage: output, utolsó két perc' },
    { id: 'drain', hu: 'Csatorna', en: 'Drainage', lane: 'under', dy: 41, dx: 18, r: 2.4, at: 'desk', shift: 9, up: 0, hub: 'v-plant', unit: 'eldobott token',
      carries: 'összetömörített, eldobott kontextus', source: 'tömörítés bejegyzés a naplóban' },
    { id: 'air', hu: 'Szellőzés', en: 'Ventilation', lane: 'ceil', dy: 48.5, dx: 5.4, r: 3.8, at: 'comm', up: 0, hub: 'out', unit: 'hívás/perc',
      carries: 'webes és MCP-forgalom a házon kívülre és vissza', source: 'WebSearch, WebFetch és mcp__ hívások, utolsó két perc' },
    { id: 'tube', hu: 'Csőposta', en: 'Pneumatic tube', lane: 'ceil', dy: 56, dx: 27.8, r: 2, at: 'desk', up: 0, hub: 'd-vault', unit: 'csomag',
      carries: 'megírt fájlok, commitok, artifactok az irattárba', source: 'Edit, Write, git commit, artifact hívások' },
    { id: 'fire', hu: 'Tűzivíz', en: 'Fire line', lane: 'ceil', dy: 60.4, dx: 1.2, r: .8, at: 'run', up: 0, hub: 'v-plant', unit: 'riasztás',
      carries: 'hiba és elakadás', source: 'API-hiba, és munkamenet, amely 12 perce hiába vár a modell válaszára' },
  ];
  const TYPE = Object.fromEntries(TYPES.map(t => [t.id, t]));
  const HALF = { read: .18, desk: .42, run: .66, comm: .88 };

  function createServices(layout, spots) {
    const levels = layout.levels, sv = layout.service, deep = sv.floor + sv.slab + sv.ceil, rooms = new Map(layout.rooms.map(r => [r.id, r]));
    const spot = (r, k) => { const s = spots && spots(r); const v = s && s[k]; const x = Array.isArray(v) ? v[0] : v; return r.x + Math.max(8, Math.min(r.w - 8, x == null ? r.w * HALF[k] : x)); };
    // over whose slab does the room's ceiling void hang? rooms on the surface and rooms inside the hall are fed from below
    const ceilOf = r => { if (r.inside || r.y <= levels[0]) return r.y; let hit = null; for (const y of levels) if (y + deep <= r.y - r.h + 2) hit = y; return hit == null ? r.y : hit; };
    const levelOf = (t, r) => (t.lane === 'ceil' ? ceilOf(r) : r.y);

    const rows = { low: new Map(), ceil: new Map() };                 // level → merged spans
    for (const y of levels) {
      const shafts = [...(layout.risers || []), ...(layout.lifts || [])].map(s => [s.x, s.x + s.w]);
      const low = layout.rooms.filter(r => r.y === y), high = layout.rooms.filter(r => ceilOf(r) === y);
      rows.low.set(y, path.merge(low.map(r => [r.x, r.x + r.w]).concat(shafts)));
      rows.ceil.set(y, path.merge(high.map(r => [r.x, r.x + r.w]).concat(shafts)));
    }
    const rowsOf = t => (t.lane === 'ceil' ? rows.ceil : rows.low);
    const spanAt = (t, y, x) => (rowsOf(t).get(y) || []).find(s => x >= s.x0 - 1 && x <= s.x1 + 1) || null;
    const riserX = (t, s) => s.x + t.dx * (s.w / 30);

    const taps = [];
    for (const r of layout.rooms) for (const t of TYPES) {
      const x = Math.max(r.x + 5, Math.min(r.x + r.w - 5, spot(r, t.at) + (t.shift || 0))), y = levelOf(t, r), below = t.lane !== 'ceil' || y === r.y;
      taps.push({ type: t.id, room: r.id, x, level: y, y0: y + t.dy, y1: t.lane === 'under' ? r.y : below ? r.y - (t.up || 14) : r.y - r.h });
    }
    const tapOf = (type, id) => taps.find(p => p.type === type && p.room === id) || null;

    // what has to be built: for each type and span, one lane from its first tap to its last riser or tap
    const lanes = [], risers = [];
    for (const t of TYPES) {
      const used = new Map();
      for (const y of levels) for (const s of rowsOf(t).get(y)) {
        const xs = taps.filter(p => p.type === t.id && p.level === y && p.x >= s.x0 - 1 && p.x <= s.x1 + 1).map(p => p.x);
        if (!xs.length) continue;
        const rs = (layout.risers || []).filter(k => k.x >= s.x0 - 1 && k.x + k.w <= s.x1 + 1);
        for (const k of rs) { const u = used.get(k.id) || [y, y]; used.set(k.id, [Math.min(u[0], y), Math.max(u[1], y)]); }
        const all = xs.concat(rs.map(k => riserX(t, k)));
        lanes.push({ type: t.id, level: y, y: y + t.dy, x0: Math.min(...all), x1: Math.max(...all), fed: rs.length > 0 });
      }
      for (const k of layout.risers || []) { const u = used.get(k.id); if (u) risers.push({ type: t.id, riser: k.id, x: riserX(t, k), y0: t.hub === 'out' ? k.top : u[0] + t.dy, y1: u[1] + t.dy }); }
    }

    // where a line goes: down the tap, along the lane, through risers, along the other lane, up the other tap
    const cache = new Map();
    function route(type, a, b) {
      const key = type + '|' + a + '|' + b;
      if (!cache.has(key)) cache.set(key, find(TYPE[type], a, b));
      return cache.get(key);
    }
    function find(t, a, b) {
      if (!t || a === b) return null;
      if (a === 'out') { const p = find(t, b, a); return p && p.slice().reverse(); }
      const p = tapOf(t.id, a), q = b === 'out' ? null : tapOf(t.id, b);
      if (!p || (b !== 'out' && !q)) return null;
      const start = [[p.x, p.y1], [p.x, p.y0]], sa = spanAt(t, p.level, p.x);
      if (q && q.level === p.level && spanAt(t, q.level, q.x) === sa) return start.concat([[q.x, q.y0], [q.x, q.y1]]);
      const shafts = layout.risers || [], open = [], best = new Map();
      const push = (k, y, cost, pts) => { const id = k.id + '@' + y; if (cost < (best.has(id) ? best.get(id) : Infinity)) { best.set(id, cost); open.push({ k, y, cost, pts }); } };
      for (const k of shafts) if (spanAt(t, p.level, riserX(t, k)) === sa) push(k, p.level, Math.abs(riserX(t, k) - p.x), start.concat([[riserX(t, k), p.y0]]));
      let win = null;
      while (open.length) {
        open.sort((m, n) => m.cost - n.cost); const n = open.shift(), x = riserX(t, n.k);
        if (win && n.cost >= win.cost) break;
        if (b === 'out') { const c = n.cost + Math.abs(n.y - n.k.top); if (!win || c < win.cost) win = { cost: c, pts: n.pts.concat([[x, n.k.top]]) }; continue; }
        const s = spanAt(t, n.y, x);
        if (n.y === q.level && s && s === spanAt(t, q.level, q.x)) { const c = n.cost + Math.abs(q.x - x); if (!win || c < win.cost) win = { cost: c, pts: n.pts.concat([[q.x, q.y0], [q.x, q.y1]]) }; }
        for (const y of levels) if (y !== n.y) push(n.k, y, n.cost + Math.abs(y - n.y), n.pts.concat([[x, y + t.dy]]));
        for (const k of shafts) if (k !== n.k && s && spanAt(t, n.y, riserX(t, k)) === s) push(k, n.y, n.cost + Math.abs(riserX(t, k) - x), n.pts.concat([[riserX(t, k), n.y + t.dy]]));
      }
      return win && tidy(win.pts);
    }
    // drop points that lie on a straight run
    const tidy = pts => pts.filter((p, i) => { const a = pts[i - 1], c = pts[i + 1]; if (a && a[0] === p[0] && a[1] === p[1]) return false; return !(a && c && ((a[0] === p[0] && p[0] === c[0] && (p[1] - a[1]) * (c[1] - p[1]) >= 0) || (a[1] === p[1] && p[1] === c[1] && (p[0] - a[0]) * (c[0] - p[0]) >= 0))); });

    // which line is under the pointer? the nearest one wins
    function near(x, y, reach = 3) {
      let hit = null, low = reach;
      const test = (d, h) => { if (d < low) { low = d; hit = h; } };
      const gap = (v, a, b) => (v < Math.min(a, b) ? Math.min(a, b) - v : v > Math.max(a, b) ? v - Math.max(a, b) : 0);
      for (const l of lanes) test(Math.max(0, Math.hypot(gap(x, l.x0, l.x1), y - l.y) - TYPE[l.type].r), { type: l.type, level: l.level });
      for (const l of risers) test(Math.max(0, Math.hypot(x - l.x, gap(y, l.y0, l.y1)) - TYPE[l.type].r), { type: l.type, riser: l.riser });
      for (const p of taps) test(Math.max(0, Math.hypot(x - p.x, gap(y, p.y0, p.y1)) - 1), { type: p.type, room: p.room });
      return hit;
    }
    const cut = lanes.filter(l => !l.fed);          // lanes no riser reaches: the builder warns about these
    return { types: TYPES, lanes, risers, taps, tapOf, route, near, cut, rooms };
  }
  const lengthOf = pts => { let n = 0; for (let i = 1; pts && i < pts.length; i++) n += Math.abs(pts[i][0] - pts[i - 1][0]) + Math.abs(pts[i][1] - pts[i - 1][1]); return n; };
  // the point at distance d along a route
  function along(pts, d) { for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.abs(bx - ax) + Math.abs(by - ay); if (d <= n) { const k = n ? d / n : 0; return [ax + (bx - ax) * k, ay + (by - ay) * k, bx === ax]; } d -= n; } const p = pts[pts.length - 1]; return [p[0], p[1], false]; }
  return { TYPES, TYPE, createServices, lengthOf, along };
});
