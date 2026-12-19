// scene.js — the room as data for generated sheets (rajzmotor sketch, Dev Night Ochre 2026-12-17).
//
// Why: on 2026-12-17 a room's walls, openings and height were dug out of a .vplan with six one-off probes and typed
// into a generator as constants (turned 180°), and every sheet then drew the same objects in its own code, so the
// sheets contradicted each other. Here the room comes from the plan once, and the objects are described once.
//
//   roomFromProject(doc, { level, room, rotate })  -> a room in room-local mm (u right, v away from the "front" wall)
//   validateScene(scene)                           -> [] or a list of problems ({ format: 'vrg-scene', version: 1 })
//   crossCheck(placements, { tol })                -> where sheets disagree about one object (place or scene-mode state)
//
// The plan is read through tools/baseline/geom.js (load), so this file adds no second .vplan reader. Pure functions,
// no DOM, no network. Plan units: mm, y grows downward (as in the Planner).
'use strict';
const geom = require('../baseline/geom.js');

const FORMAT = 'vrg-scene', VERSION = 1;
const KINDS = ['furniture', 'device', 'light', 'speaker', 'screen', 'decor', 'opening'];

// rotation of the plan into room-local axes: rotate = how far the plan turns clockwise so the "front" wall is on top.
// u runs left → right along the front wall, v away from it.
function localiser(bb, rotate) {
  const { x0, y0, x1, y1 } = bb;
  switch (((rotate % 360) + 360) % 360) {
    case 0: return (x, y) => [x - x0, y - y0];
    case 90: return (x, y) => [y1 - y, x - x0];
    case 180: return (x, y) => [x1 - x, y1 - y];
    case 270: return (x, y) => [y - y0, x1 - x];
    default: throw new Error('rotate must be 0, 90, 180 or 270');
  }
}
const r1 = n => Math.round(n * 10) / 10;

function roomFromProject(doc, opt = {}) {
  const level = opt.level || 'ground', rotate = opt.rotate || 0;
  if (!doc || !doc.project) throw new Error('not a .vplan document (no project)');
  const G = geom.load(doc, level);
  const want = String(opt.room || '');
  const room = G.rooms.find(r => r.name === want || String(r.id) === want || r.fid === want);
  if (!room) throw new Error(`room "${want}" not on level ${level}; rooms: ${G.rooms.map(r => r.name).join(', ')}`);
  const xs = room.poly.map(p => p[0]), ys = room.poly.map(p => p[1]);
  const bb = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  const L = localiser(bb, rotate);
  const quarter = rotate === 90 || rotate === 270;
  const W = quarter ? bb.y1 - bb.y0 : bb.x1 - bb.x0, D = quarter ? bb.x1 - bb.x0 : bb.y1 - bb.y0;
  const P = doc.project, LH = (P.LH && P.LH[level]) || null, drop = (P.DROPC && P.DROPC[level]) || 0;
  // openings on the room's outline: within the thickest wall's reach of the bounding box
  const reach = Math.max(150, ...G.walls.map(w => w.thk || 0));
  const ops = ((P.data && P.data.openings) || []).filter(o => o.level === level &&
    o.x >= bb.x0 - reach && o.x <= bb.x1 + reach && o.y >= bb.y0 - reach && o.y <= bb.y1 + reach);
  const openings = ops.map(o => {
    const [u, v] = L(o.x, o.y);
    // which side of the local room the opening sits on, and its offset along that side
    const d = { front: Math.abs(v), back: Math.abs(v - D), left: Math.abs(u), right: Math.abs(u - W) };
    const side = Object.keys(d).reduce((a, b) => d[a] <= d[b] ? a : b);
    const along = side === 'front' || side === 'back' ? u : v;
    return { id: o.id, type: o.type || 'opening', side, at: r1(along), w: o.w || null, h: o.h || null, kind: o.dtype || null };
  }).sort((a, b) => a.side.localeCompare(b.side) || a.at - b.at);
  return {
    format: FORMAT, version: VERSION,
    room: { name: room.name, level, rotate, w: W, d: D, h: LH != null ? LH - drop : null, poly: room.poly.map(p => L(p[0], p[1]).map(r1)) },
    openings, objects: [], modes: [],
    source: { from: 'vplan', level, room: room.name, plan: { x0: bb.x0, y0: bb.y0, x1: bb.x1, y1: bb.y1 } }
  };
}

function validateScene(s) {
  const e = [];
  if (!s || typeof s !== 'object') return ['not an object'];
  if (s.format !== FORMAT) return [`unknown format "${s.format}" (want ${FORMAT})`];
  if (s.version !== VERSION) return [`unknown version ${s.version} of ${FORMAT}`];
  const R = s.room || {};
  ['w', 'd'].forEach(k => { if (!(R[k] > 0)) e.push(`room.${k} must be > 0 mm`); });
  if (R.h != null && !(R.h > 0)) e.push('room.h must be > 0 mm or null');
  const modes = new Set(s.modes || []), ids = new Set();
  (s.objects || []).forEach((o, i) => {
    const at = `objects[${i}]${o && o.id ? ' ' + o.id : ''}`;
    if (!o.id) e.push(`${at}: no id`); else if (ids.has(o.id)) e.push(`${at}: duplicate id`); else ids.add(o.id);
    if (!KINDS.includes(o.kind)) e.push(`${at}: kind "${o.kind}" not one of ${KINDS.join(', ')}`);
    if (!Array.isArray(o.at) || o.at.length < 2 || o.at.some(n => typeof n !== 'number')) e.push(`${at}: at must be [u, v] or [u, v, h] in mm`);
    else if (R.w > 0 && R.d > 0 && (o.at[0] < 0 || o.at[0] > R.w || o.at[1] < 0 || o.at[1] > R.d)) e.push(`${at}: outside the room`);
    if (o.size && (!Array.isArray(o.size) || o.size.some(n => !(n > 0)))) e.push(`${at}: size must be positive mm`);
    if (o.assumed != null && typeof o.assumed !== 'boolean') e.push(`${at}: assumed must be true or false`);
    if (o.modes) for (const m of Object.keys(o.modes)) if (!modes.has(m)) e.push(`${at}: mode "${m}" not in scene.modes`);
    if (o.modes && o.kind !== 'light' && o.kind !== 'screen' && o.kind !== 'device') e.push(`${at}: only lights, screens and devices have mode states`);
  });
  return e;
}

// placements: [{ sheet, id, u, v, h?, mode?, on? }] as each sheet generator drew them.
function crossCheck(placements, opt = {}) {
  const tol = opt.tol == null ? 50 : opt.tol, out = [], byId = new Map();
  for (const p of placements) { if (!byId.has(p.id)) byId.set(p.id, []); byId.get(p.id).push(p); }
  for (const [id, ps] of byId) {
    const ref = ps[0];
    for (const p of ps.slice(1)) {
      for (const k of ['u', 'v', 'h']) if (ref[k] != null && p[k] != null && Math.abs(ref[k] - p[k]) > tol)
        out.push({ id, rule: 'place', msg: `${id}: ${k} ${ref[k]} on ${ref.sheet} but ${p[k]} on ${p.sheet}` });
    }
    const states = new Map();
    for (const p of ps) if (p.mode && p.on != null) {
      const prev = states.get(p.mode);
      if (prev && prev.on !== p.on) out.push({ id, rule: 'mode', msg: `${id}: ${p.on ? 'on' : 'off'} in "${p.mode}" on ${p.sheet} but ${prev.on ? 'on' : 'off'} on ${prev.sheet}` });
      else if (!prev) states.set(p.mode, p);
    }
  }
  return out;
}

module.exports = { FORMAT, VERSION, KINDS, roomFromProject, validateScene, crossCheck, localiser };
