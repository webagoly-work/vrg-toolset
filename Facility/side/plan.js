// plan.js: changing the building's plan. Pure: the edit mode (builder.js) and the tests use it; nothing is drawn here.
//   createPlan(base, start?) → { layout, move, resize, add, remove, set, undo, redo, load, reset, text, … }   every change returns '' or why not
//   check(layout, base)      → [what is wrong, …]      an empty list means the building works: people can walk, every line has a way
// A floor has two wings, left of riser RA and right of riser RB. The rooms of a wing stand in a row from the shaft outwards, wall to wall,
// so a change can not leave a gap nobody can cross. What stands between the lifts, and the lobby, is structure and stays where it is.
(function (root, make) {
  const node = typeof module === 'object' && module.exports, m = make(node ? require('./path.js') : root.VF.path, node ? require('./services.js') : root.VF.services);
  if (node) module.exports = m; else (root.VF = root.VF || {}).plan = m;
})(typeof self !== 'undefined' ? self : this, function (path, services) {
  'use strict';
  const FORMAT = 'vrg-facility-side', VERSION = 1, WALL = 14, NARROW = .75, WIDE = 1.5, LOW = 84, SKY = 140, EDGE = { left: -200, right: 2500 };
  const HUBS = new Set(services.TYPES.map(t => t.hub).filter(h => h !== 'out').concat('s-lobby')), FOCUS = ['read', 'desk', 'run', 'comm'], TEXT = new Set(['id', 'div', 'area', 'kind', 'hu', 'focus', 'inside']), NUMBER = new Set(['seats', 'x', 'y', 'w', 'h', 'seed']);
  const copy = o => JSON.parse(JSON.stringify(o)), deepOf = l => l.service.floor + l.service.slab + l.service.ceil, num = v => typeof v === 'number' && Number.isFinite(v);
  const sideOf = (l, r) => (r.x + r.w <= l.risers[0].x + 1 ? 'left' : r.x >= l.risers[1].x + l.risers[1].w - 1 ? 'right' : '');
  const fixed = (l, r) => !sideOf(l, r) || r.id === 's-lobby' || !!r.inside;
  // the highest a room can be on a floor: up to the service space under the floor above
  const maxH = (l, y) => { const i = l.levels.indexOf(y); return i <= 0 ? SKY : l.levels[i] - l.levels[i - 1] - deepOf(l) + 2; };
  const gap = (a, b) => (a && b && a.kind === 'cell' && b.kind === 'cell' ? 10 : WALL);
  const wing = (l, y, side) => l.rooms.filter(r => r.y === y && !fixed(l, r) && sideOf(l, r) === side).sort((a, b) => (side === 'left' ? b.x + b.w - a.x - a.w : a.x - b.x));
  function pack(l, side, list) { let x = side === 'left' ? l.risers[0].x : l.risers[1].x + l.risers[1].w; list.forEach((r, i) => { const g = i ? gap(list[i - 1], r) : 0; if (side === 'left') { r.x = x - g - r.w; x = r.x; } else { r.x = x + g; x = r.x + r.w; } }); return side === 'left' ? x >= EDGE.left : x <= EDGE.right; }

  function check(l, base) {
    const bad = []; if (!l || l.format !== FORMAT) return ['ismeretlen fájlfajta']; if (l.version !== VERSION) return ['ismeretlen változat: ' + String(l.version).slice(0, 12)];
    for (const k of ['levels', 'rooms', 'divisions', 'areas', 'lifts', 'risers']) if (!Array.isArray(l[k])) return ['hiányzik belőle: ' + k];
    if (l.rooms.length > 120) return ['túl sok szoba (120 fölött)']; if (!l.service || !l.gate || !l.world) return ['hiányos fájl'];
    // the structure is this page's own: a file brings rooms, not other lifts or floors
    for (const k of ['levels', 'service', 'lifts', 'risers', 'gate', 'links', 'world']) if (JSON.stringify(l[k]) !== JSON.stringify(base[k])) return ['más szerkezetű épület (' + k + ')'];
    const ids = new Set(), kinds = new Set(base.rooms.map(r => r.kind)), places = new Set(base.divisions.concat(base.areas).map(d => d.id)), ways = path.createWays(l), deep = deepOf(l);
    for (const r of l.rooms) {
      const n = String(r.hu || r.id).slice(0, 40); if (typeof r.id !== 'string' || !/^[\w-]{1,40}$/.test(r.id) || typeof r.hu !== 'string' || !['x', 'y', 'w', 'h', 'seed'].every(k => num(r[k]))) return ['hibás szoba: ' + n];
      if (ids.has(r.id)) bad.push('kétszer szerepel: ' + n); ids.add(r.id); if (!kinds.has(r.kind)) bad.push('ismeretlen berendezés: ' + n); if ((r.div || r.area) && !places.has(r.div || r.area)) bad.push('ismeretlen hely: ' + n);
      if (!l.levels.includes(r.y)) { bad.push('nem szinten áll: ' + n); continue; } if (r.w < 40 || r.h < 40) bad.push('túl kicsi: ' + n); if (r.x < EDGE.left || r.x + r.w > EDGE.right) bad.push('kilóg a telekről: ' + n);
      const was = base.rooms.find(q => q.id === r.id); if (was && fixed(base, was) && ['x', 'y', 'w', 'h', 'kind', 'inside'].some(k => was[k] !== r[k])) bad.push('szerkezeti rész, nem változhat: ' + n); if (!was && r.inside) bad.push('nem lehet a csarnokban: ' + n);
      if (!(was && fixed(base, was)) && r.h > maxH(l, r.y)) bad.push('túl magas ezen a szinten: ' + n);
      for (const s of l.risers.concat(l.lifts)) if (!r.inside && r.x < s.x + s.w - 1 && r.x + r.w > s.x + 1 && r.y - r.h < l.levels[l.levels.length - 1]) bad.push('aknába ér: ' + n);
      for (const o of l.rooms) if (o !== r && !r.inside && !o.inside) { const over = o.x < r.x + r.w - .5 && r.x < o.x + o.w - .5; if (over && o.y === r.y && o.id < r.id) bad.push('egymásba ér: ' + n + ' és ' + o.hu); if (over && o.y < r.y && r.y - r.h < o.y + deep - 2) bad.push('belelóg a fölötte futó vezetékekbe: ' + n); }
      if (!ways.route(l.gate, { x: r.x + r.w / 2, y: r.y })) bad.push('nem lehet odamenni: ' + n);
    }
    for (const r of base.rooms) if (!ids.has(r.id) && (fixed(base, r) || HUBS.has(r.id))) bad.push('hiányzik: ' + r.hu); for (const d of base.divisions.concat(base.areas)) if (!l.rooms.some(r => (r.div || r.area) === d.id)) bad.push('egy szobája sem maradt: ' + d.hu);
    if (!bad.length) { const s = services.createServices(l); if (s.cut.length) bad.push('egy vezeték nem ér el az aknáig'); for (const r of l.rooms) for (const t of services.TYPES) if (r.id !== t.hub && !s.route(t.id, t.hub, r.id)) { bad.push('nincs vezeték: ' + r.hu); break; } }
    return [...new Set(bad)];
  }

  // a file brings rooms, and of a room only what a room has; everything else is the page's own
  const clean = (l, base) => ({ ...copy(base), rooms: l.rooms.map(r => { const o = {}; for (const k of Object.keys(r)) if (TEXT.has(k) ? typeof r[k] === 'string' : NUMBER.has(k) ? num(r[k]) : k === 'closed' && r[k] === true) o[k] = TEXT.has(k) ? r[k].slice(0, 40) : r[k]; if (!FOCUS.includes(o.focus)) delete o.focus; return o; }) });

  function createPlan(base, start) {
    const refused = start ? check(start, base)[0] || '' : ''; let now = start && !refused ? clean(start, base) : copy(base); const past = [], next = [], own = kind => base.rooms.find(r => r.kind === kind), find = (l, id) => l.rooms.find(r => r.id === id);
    const limits = r => { const o = own(r.kind) || r; return { w: [Math.round(o.w * NARROW), Math.round(o.w * WIDE)], h: [Math.min(LOW, o.h, maxH(now, r.y)), maxH(now, r.y)] }; };
    const clamp = (v, [a, b]) => Math.max(a, Math.min(b, Math.round(v)));
    // every change is tried on a copy; only a plan that works replaces the old one
    function change(f) { const l = copy(now), why = f(l); if (why) return why; const bad = check(l, base); if (bad.length) return bad[0]; if (JSON.stringify(l) === JSON.stringify(now)) return ''; past.push(now); if (past.length > 100) past.shift(); next.length = 0; now = l; return ''; }
    const FULL = 'nem fér el ezen a szárnyon';
    function move(id, y, side, index) {
      return change(l => { const r = find(l, id); if (!r) return 'nincs ilyen szoba'; if (fixed(l, r)) return 'szerkezeti rész, nem mozdítható'; if (!l.levels.includes(y) || !['left', 'right'].includes(side)) return 'ide nem tehető'; if (y === l.levels[0] && side === 'right') return 'itt az út megy, ide nem lehet építeni';
        const from = wing(l, r.y, sideOf(l, r)), s0 = sideOf(l, r), y0 = r.y, to = (y === y0 && side === s0 ? from : wing(l, y, side)).filter(q => q !== r); from.splice(from.indexOf(r), 1); to.splice(Math.max(0, Math.min(to.length, index)), 0, r); r.y = y; r.h = Math.min(r.h, maxH(l, y)); if (!(y === y0 && side === s0)) pack(l, s0, from); return pack(l, side, to) ? '' : FULL; });
    }
    function resize(id, w, h) { return change(l => { const r = find(l, id); if (!r) return 'nincs ilyen szoba'; if (fixed(l, r)) return 'szerkezeti rész, nem méretezhető'; const k = limits(r), side = sideOf(l, r), list = wing(l, r.y, side); r.w = clamp(w, k.w); r.h = clamp(h, k.h); return pack(l, side, list) ? '' : FULL; }); }
    // a new room gets the interior of an existing kind, a seed of its own, and the outer end of the first wing with space
    function add(kind, place) {
      let id = ''; const why = change(l => { const o = own(kind); if (!o || fixed(base, o)) return 'ilyen berendezésű szoba nem építhető'; const p = place || o.div || o.area; if (!base.divisions.concat(base.areas).some(d => d.id === p)) return 'ismeretlen hely'; let n = 1; while (find(l, 'x-' + n)) n++; id = 'x-' + n; const same = l.rooms.filter(r => r.kind === kind).length;
        const isArea = base.areas.some(a => a.id === p), r = { id, [isArea ? 'area' : 'div']: p, kind, hu: o.hu.replace(/ \d+$/, '') + ' ' + (same + 1), focus: o.focus || 'desk', x: 0, y: 0, w: o.w, h: o.h, seed: 200 + n * 7 }; if (o.closed) r.closed = true; if (isArea && o.seats) r.seats = o.seats;
        const home = l.rooms.filter(q => (q.div || q.area) === p).map(q => q.y), order = l.levels.filter(y => home.includes(y)).concat(l.levels.filter(y => !home.includes(y)));
        for (const y of order) for (const side of ['left', 'right']) { if (y === l.levels[0] && side === 'right') continue; const list = wing(l, y, side), t = { ...r, y, h: Math.min(r.h, maxH(l, y)) }, end = list.length ? (side === 'left' ? list[list.length - 1].x : list[list.length - 1].x + list[list.length - 1].w) : null, x = side === 'left' ? (end == null ? l.risers[0].x : end - gap(list[list.length - 1], t)) - t.w : end == null ? l.risers[1].x + l.risers[1].w : end + gap(list[list.length - 1], t);
          if (side === 'left' ? x < EDGE.left : x + t.w > EDGE.right) continue; t.x = x; l.rooms.push(t); if (!check(l, base).length) return ''; l.rooms.pop(); }
        return 'sehol sincs elég hely; előbb szűkíts vagy törölj egy szobát'; });
      return { id: why ? '' : id, why };
    }
    function remove(id) { return change(l => { const r = find(l, id); if (!r) return 'nincs ilyen szoba'; if (fixed(l, r)) return 'szerkezeti rész, nem törölhető'; if (HUBS.has(id)) return 'innen indul egy vezeték, nem törölhető'; const list = wing(l, r.y, sideOf(l, r)).filter(q => q !== r), side = sideOf(l, r); l.rooms.splice(l.rooms.indexOf(r), 1); pack(l, side, list); return ''; }); }
    function set(id, { hu, place, focus } = {}) { return change(l => { const r = find(l, id); if (!r) return 'nincs ilyen szoba'; if (hu != null) { const t = String(hu).trim().slice(0, 40); if (!t) return 'a szobának kell egy név'; r.hu = t; } if (focus && FOCUS.includes(focus)) r.focus = focus; if (place && place !== (r.div || r.area)) { if (fixed(l, r)) return 'szerkezeti rész, a helye nem változhat'; delete r.div; delete r.area; r[base.areas.some(a => a.id === place) ? 'area' : 'div'] = place; } return ''; }); }
    // where a dragged room would land: the floor nearest to its feet, the wing under the pointer, before or after whom
    function target(id, x, y) { const l = now, r = find(l, id), side = x < l.risers[0].x + l.risers[0].w ? 'left' : x > l.risers[1].x ? 'right' : '', lv = l.levels.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a)); if (!side || !r) return null; const list = wing(l, lv, side).filter(q => q !== r), index = list.filter(q => (side === 'left' ? q.x + q.w / 2 > x : q.x + q.w / 2 < x)).length, prev = list[index - 1]; return { side, y: lv, index, x: prev ? (side === 'left' ? prev.x - WALL / 2 : prev.x + prev.w + WALL / 2) : side === 'left' ? l.risers[0].x : l.risers[1].x + l.risers[1].w }; }
    function load(text) { let l; try { l = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { return 'ez nem JSON fájl'; } const bad = check(l, base); if (bad.length) return bad[0]; past.push(now); next.length = 0; now = clean(l, base); return ''; }
    return { move, resize, add, remove, set, target, limits, load, maxH: y => maxH(now, y), fixed: id => { const r = find(now, id); return !r || fixed(now, r); }, sideOf: id => sideOf(now, find(now, id)), room: id => find(now, id),
      kinds: () => base.rooms.filter((r, i, a) => !fixed(base, r) && a.findIndex(q => q.kind === r.kind) === i), undo() { if (!past.length) return false; next.push(now); now = past.pop(); return true; }, redo() { if (!next.length) return false; past.push(now); now = next.pop(); return true; }, reset() { past.push(now); next.length = 0; now = copy(base); },
      get layout() { return now; }, get canUndo() { return !!past.length; }, get canRedo() { return !!next.length; }, get own() { return JSON.stringify(now) !== JSON.stringify(base); }, get refused() { return refused; }, text: () => JSON.stringify(now, null, 1) };
  }
  return { createPlan, check, wing, sideOf, maxH, FORMAT, VERSION };
});
