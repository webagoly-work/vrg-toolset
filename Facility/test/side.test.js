// node --test Facility/test/side.test.js   the side view without a browser: the building, the ways, the service lines, who sits where, the demo, the page
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const F = require('../build.js'), side = f => require('../side/' + f + '.js');
const { createWays, lengthOf } = side('path'), { createServices, TYPES } = side('services'), { where, focusOf, createSeating } = side('assign'), demo = side('demo');
const L = F.readSideLayout(), W = createWays(L), room = id => L.rooms.find(r => r.id === id), mid = r => ({ x: r.x + r.w / 2, y: r.y });

test('the layout: known format only, one record per id, no two rooms over each other, every room on a level', () => {
  const tmp = path.join(os.tmpdir(), 'vrg-side-bad.json');
  fs.writeFileSync(tmp, JSON.stringify({ format: 'other', version: 1 })); assert.throws(() => F.readSideLayout(tmp), /unknown format/);
  fs.writeFileSync(tmp, JSON.stringify({ format: 'vrg-facility-side', version: 9 })); assert.throws(() => F.readSideLayout(tmp), /unknown version/); fs.rmSync(tmp);
  assert.equal(new Set(L.rooms.map(r => r.id)).size, L.rooms.length); assert.equal(new Set(L.rooms.map(r => r.seed)).size, L.rooms.length, 'every room its own seed');
  const deep = L.service.floor + L.service.slab + L.service.ceil;
  for (const r of L.rooms) {
    assert.ok(L.levels.includes(r.y), r.id);
    for (const o of L.rooms) if (o !== r && o.inside !== r.id && r.inside !== o.id) assert.ok(r.x + r.w <= o.x || o.x + o.w <= r.x || r.y <= o.y - o.h || o.y <= r.y - r.h, r.id + ' over ' + o.id);
    // a room keeps clear of the service space of the floor above it
    for (const o of L.rooms) if (!r.inside && !o.inside && o.y < r.y && o.x < r.x + r.w && r.x < o.x + o.w) assert.ok(r.y - r.h >= o.y + deep - 2, r.id + ' reaches into the lines under ' + o.id);
  }
  for (const d of L.divisions) assert.ok(L.rooms.some(r => r.div === d.id), d.id); for (const a of L.areas) assert.ok(L.rooms.some(r => r.area === a.id), a.id);
});

test('everybody can walk from the gate to every room, and between any two', () => {
  for (const r of L.rooms) { const legs = W.route(L.gate, mid(r)); assert.ok(legs, r.id); assert.ok(lengthOf(legs) < 5000, r.id); let x = L.gate.x, y = 0; for (const l of legs) { if (l.walk) { assert.equal(l.walk[0], x); x = l.walk[1]; assert.equal(l.y, y); } else { assert.equal(l.from, y); y = l.to; x = l.x; } } assert.deepEqual([x, y], [mid(r).x, r.y]); }
  assert.deepEqual(W.route(mid(room('o-draft')), mid(room('o-price'))).map(l => Object.keys(l)[0]), ['walk']);
});

test('every room has a tap of every line, every line has a way to its source, and lanes stay in the service space', () => {
  const V = createServices(L); assert.equal(V.cut.length, 0, 'a lane without a riser');
  for (const r of L.rooms) for (const t of TYPES) {
    const p = V.tapOf(t.id, r.id); assert.ok(p, r.id + ' ' + t.id); assert.ok(p.x > r.x && p.x < r.x + r.w);
    if (r.id !== t.hub) { const w = V.route(t.id, t.hub, r.id); assert.ok(w && w.length > 1, t.id + ' to ' + r.id); for (let i = 1; i < w.length; i++) assert.ok(w[i][0] === w[i - 1][0] || w[i][1] === w[i - 1][1], 'a slanted line'); }
  }
  // a lane never runs through a room it does not serve
  for (const l of V.lanes) for (const r of L.rooms) if (!r.inside && !L.rooms.some(q => q.inside === r.id && q.y === l.level)) assert.ok(!(l.y < r.y - .5 && l.y > r.y - r.h + .5 && l.x0 < r.x + r.w - 1 && l.x1 > r.x + 1), l.type + ' at ' + l.level + ' crosses ' + r.id);
  const near = V.near(L.risers[0].x + TYPES.find(t => t.id === 'power').dx, 300, 2); assert.equal(near.type, 'power');
});

test('a moved room takes its taps along', () => {
  const M = JSON.parse(JSON.stringify(L)), r = M.rooms.find(q => q.id === 'k-model'); r.x += 40; const a = createServices(L).tapOf('power', 'k-model').x, b = createServices(M).tapOf('power', 'k-model').x; assert.equal(Math.round(b - a), 40);
});

const ses = o => ({ id: 'a', name: 'x', tags: '', state: 'work', station: 'desk', agents: [], ...o }), sig = o => ({ calls: 40, read: 0, desk: 0, run: 0, comm: 0, web: 0, art: 0, msg: 0, flow: 0, ...o }), run = n => Array.from({ length: n }, () => ({ state: 'work' }));
test('the area rule: which kind of work lights which special area, and a tag corrects it', () => {
  const at = o => where(ses(o)).area;
  assert.equal(at({ state: 'rest', orchestrator: true }), 'lounge'); assert.equal(at({ orchestrator: true }), 'tower'); assert.equal(at({ sig: sig({ art: 1 }), div: 'ops' }), 'dark');
  assert.equal(at({ agents: run(4), div: 'ops' }), 'hall'); assert.equal(at({ agents: run(3), div: 'ops' }), 'ops'); assert.equal(at({ sig: sig({ flow: 1 }) }), 'hall'); assert.equal(at({ agents: run(2), sig: sig({ msg: 2 }) }), 'debate');
  assert.equal(at({ sig: sig({ web: 20 }), div: 'cradle' }), 'research'); assert.equal(at({ sig: sig({ web: 3 }), div: 'cradle' }), 'cradle'); assert.equal(at({ headless: true, div: 'deep' }), 'cells'); assert.equal(at({ name: 'Kísérlet: új rajz' }), 'test'); assert.equal(at({ name: 'eval kör' }), 'sci'); assert.equal(at({ name: 'medieval map', div: 'apps' }), 'apps'); assert.equal(at({}), 'surface');
  assert.equal(at({ name: 'Rét #vita', div: 'ops' }), 'debate'); assert.equal(where(ses({ div: 'ops' }), { tag: 'clean' }).area, 'clean'); assert.equal(where(ses({ div: 'ops' }), { tag: 'nonsense' }).area, 'ops'); assert.match(where(ses({ div: 'ops', unit: 'Tervező' })).why, /Tervező/);
});

test('seating: the room made for the sub-task, no jumping about, home again after a rest', () => {
  const S = createSeating(L); const go = (o, now) => S.update([ses(o)], { now }).get('a').room;
  assert.equal(go({ div: 'ops', sig: sig({ read: 9 }) }, 0), 'o-price'); assert.equal(go({ div: 'ops', sig: sig({ run: 9 }) }, 60e3), 'o-price'); assert.equal(go({ div: 'ops', sig: sig({ run: 9 }) }, 200e3), 'o-store');
  assert.equal(go({ div: 'deep' }, 210e3), 'o-store'); assert.equal(go({ div: 'deep' }, 230e3), 'o-store'); assert.equal(go({ div: 'deep' }, 260e3), 'd-forge');
  assert.equal(go({ div: 'deep', state: 'rest' }, 300e3), 'h-lounge'); assert.equal(go({ div: 'deep' }, 310e3), 'd-forge'); assert.equal(focusOf(ses({ sig: sig({ comm: 3 }) })), 'comm');
});

test('twenty sessions of one division: all get a room, none is lost, worktrees sit alone', () => {
  const S = createSeating(L), list = Array.from({ length: 20 }, (_, i) => ses({ id: 's' + i, div: 'ops', worktree: i > 3 && i < 8 })), m = S.update(list, { now: 0 }); assert.equal(m.size, 20); assert.equal([...m.values()].filter(p => /^h-cell/.test(p.room)).length, 4); assert.equal(new Set([...m.values()].filter(p => /^o-/.test(p.room)).map(p => p.room)).size, 4);
});

test('the demo: the format of the live feed, the same picture for the same time, invented names only', () => {
  const g = demo.create(20, L), a = g.at(1e12), b = g.at(1e12); assert.deepEqual(a, b); assert.equal(a.format, 'vrg-facility-live'); assert.equal(a.sessions.length, 20); assert.equal(a.demo, true);
  const kinds = new Set(), states = new Set(); for (let t = 0; t < 300e3; t += 1000) { const s = g.at(1e12 + t); s.feed.forEach(e => { kinds.add(e.kind); assert.ok(e.t <= s.at); }); s.sessions.forEach(x => states.add(x.state)); }
  for (const k of ['test', 'commit', 'publish', 'msg']) assert.ok(kinds.has(k), k); for (const k of ['work', 'think', 'ask', 'done', 'rest']) assert.ok(states.has(k), k);
  const full = demo.create('all', L).at(1e12).sessions, m = createSeating(L).update(full, { now: 1e12 }); assert.equal(full.filter(s => s.state === 'work').length, L.rooms.filter(r => (r.div || r.area) && r.area !== 'lounge').length);
  assert.equal(new Set([...m.values()].map(p => p.room)).size, L.rooms.filter(r => r.div || r.area).length, 'somebody in every room, the lounge too');
});

test('the page: current, one file, nothing from the network, no absolute path', () => {
  const html = fs.readFileSync(F.SIDE_OUT, 'utf8'); assert.ok(html === F.buildSide(), 'run node Facility/build.js');
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href=|@import|url\(\s*['"]?https?:/i); assert.doesNotMatch(html, /[A-Za-z]:\\\\?(VRG|Users)|\/Users\/|webagoly/i);
  for (const m of html.matchAll(/https?:\/\/[^\s'"`)]+/g)) assert.match(m[0], /^http:\/\/localhost:8810\//);
});
