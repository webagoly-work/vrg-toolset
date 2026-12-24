// node --test Facility/test/rooms.test.js   the interiors, drawn on a canvas that only takes notes: every room has its own drawing, and it runs
'use strict';
const test = require('node:test'), assert = require('node:assert'), vm = require('vm'), fs = require('fs'), path = require('path');
const F = require('../build.js'), L = F.readSideLayout(), DIR = path.join(__dirname, '..', 'side');

// a 2D context that counts: calls by name, the colours used, and whether every number was a number
function paper() {
  const log = { calls: 0, colors: new Set(), bad: [], save: 0 }, grad = { addColorStop(k, c) { if (!(k >= 0 && k <= 1)) log.bad.push('stop ' + k); log.colors.add(c); } };
  const g = new Proxy({}, { get(t, k) { if (k in t) return t[k]; if (/^create.*Gradient$/.test(k)) return () => grad; if (k === 'measureText') return s => ({ width: String(s).length * 3 }); return (...a) => { log.calls++; if (k === 'save') log.save++; if (k === 'restore') log.save--; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) log.bad.push(k + ' ' + a.join()); }; }, set(t, k, v) { t[k] = v; if (/Style$/.test(k) && typeof v === 'string') { log.colors.add(v); if (/undefined|NaN/.test(v)) log.bad.push(k + ' ' + v); } if (/Style$/.test(k) && v === undefined) log.bad.push(k + ' undefined'); return true; } });
  return { g, log };
}
const box = { console, Math, Date }; box.self = box; vm.createContext(box);
for (const f of ['kit.js', 'people.js', 'rooms.js', ...fs.readdirSync(DIR).filter(x => /^rooms-[a-z]+\.js$/.test(x)).sort()]) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), box, { filename: f });
const { kit, rooms } = box.VF, draw = (r, part, lit, night = true, ...rest) => { const { g, log } = paper(), A = kit.artist(g, night ? kit.NIGHT : kit.DAY, { w: r.w, h: r.h, seed: r.seed, lit }); A.room = r; rooms[r.kind][part](A, ...rest, r); return log; };

test('every room of the layout has a drawing of its own', () => {
  for (const r of L.rooms) assert.ok(rooms[r.kind] && rooms[r.kind] !== rooms.plain, r.id + ' has no kind ' + r.kind);
  const kinds = L.rooms.map(r => r.kind).filter(k => k !== 'cell'); assert.equal(new Set(kinds).size, kinds.length, 'only the cells share a plan');
});

test('every interior draws, lit and dark, by night and by day, with real numbers and every save given back', () => {
  for (const r of L.rooms) for (const lit of [true, false]) for (const night of [true, false]) { const n = draw(r, 'art', lit, night); assert.deepEqual(n.bad, [], r.id); assert.equal(n.save, 0, r.id); assert.ok(n.calls > 180, r.id + ' is nearly empty: ' + n.calls); }
});

test('what moves in a room draws at any time, in use and not', () => {
  const busy = { read: 1, desk: 1, run: 1, comm: 1, n: 4, any: 4, light: 1, sessions: [] }, idle = { read: 0, desk: 0, run: 0, comm: 0, n: 0, any: 0, light: 0, sessions: [] };
  for (const r of L.rooms) for (const t of [0, 7.3, 900.1]) for (const u of [busy, idle]) for (const part of ['live', 'parts']) if (rooms[r.kind][part]) { const n = draw(r, part, true, true, t, u); assert.deepEqual(n.bad, [], r.id + ' ' + part); assert.equal(n.save, 0, r.id); }
  // a working room shows it: something is drawn only while somebody works there
  for (const r of L.rooms) if (r.div || (r.area && r.area !== 'lounge' && r.area !== 'dark')) { const f = (u, t) => ['live', 'parts'].reduce((a, p) => a + (rooms[r.kind][p] ? draw(r, p, true, true, t, u).calls : 0), 0); assert.ok(f(busy, 40) > 0, r.id + ' stands still'); }
});

test('the cells share a plan and nothing else: no two draw the same', () => {
  const seen = new Set(); for (const r of L.rooms.filter(q => q.kind === 'cell')) { const n = draw(r, 'art', true), key = [...n.colors].sort().join() + n.calls; assert.ok(!seen.has(key), r.id); seen.add(key); }
});

test('standing places are inside the room, and the lounge has one for each of its seats', () => {
  for (const r of L.rooms) { const s = rooms[r.kind].spots(r.w, r.h, r); for (const k of ['read', 'desk', 'run', 'comm']) assert.ok(s[k], r.id + ' ' + k); for (const p of [s.read, s.desk, s.run, s.comm, ...(s.seats || []), ...(s.posts || [])]) { assert.ok(p[0] >= 8 && p[0] <= r.w - 8, r.id + ' ' + p); assert.ok(p[2] === 1 || p[2] === -1); assert.match(p[1], /^(stand|type|write|read|sitread|operate|talk|think|sit|hail|proud|slump)$/); } }
  assert.equal(rooms.lounge.spots(310, 112).seats.length, L.rooms.find(r => r.area === 'lounge').seats);
});
