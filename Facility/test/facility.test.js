// node --test Facility/test/facility.test.js
// The Facility shows every catalog unit exactly once, every registry server and program, no absolute path, and its dist is current.
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const REPO = path.resolve(__dirname, '..', '..');
const F = require('../build.js');
const { collect } = require(path.join(REPO, 'Dashboard', 'build.js'));
const C = collect({ localOptional: true });
const D = F.model({ C, levels: F.readLevels() });
const cat = JSON.parse(fs.readFileSync(path.join(REPO, 'launcher', 'vrg-catalog.json'), 'utf8'));

const units = [];
for (const f of D.floors) for (const r of f.rooms) { units.push(r); for (const c of r.consoles) units.push(c); }

test('format header', () => { assert.strictEqual(D.format, 'vrg-facility'); assert.strictEqual(D.version, 1); });

test('every non-category catalog item is on exactly one floor', () => {
  const ids = units.map(u => u.id);
  for (const it of cat.items) {
    if (it.type === 'category') continue;
    assert.strictEqual(ids.filter(x => x === it.id).length, 1, it.id);
  }
});

test('every registry server and runnable program is a console', () => {
  for (const s of C.menu.servers) assert.ok(units.some(u => u.id === 'srv:' + s.id), s.id);
  for (const p of C.menu.programs) if (C.startActs['s:A/' + p.key]) assert.ok(units.some(u => u.id === 'act:s:A/' + p.key), p.name);
});

test('the floor plan follows the brief: surface has the Desktop, deep has the servers', () => {
  const where = id => D.floors.findIndex(f => f.rooms.some(r => r.id === id || r.consoles.some(c => c.id === id)));
  assert.strictEqual(D.floors[where('desktop')].id, 'surface');
  assert.strictEqual(D.floors[where('planner')].id, 'ops');
  assert.strictEqual(D.floors[where('board-console')].id, 'lab');
  assert.strictEqual(D.floors[where('stack')].id, 'cradle');
  assert.strictEqual(D.floors[where('servers')].id, 'deep');
});

test('fallback links are repo-relative or local http, never an absolute path', () => {
  for (const u of units) if (u.href) {
    assert.match(u.href, /^(\.\.\/|[\w.%-]+\.html?$|http:\/\/127\.0\.0\.1:\d+\/)/, u.id + ' ' + u.href);
    assert.doesNotMatch(decodeURIComponent(u.href), /^[A-Za-z]:|^\/|file:/, u.id);
  }
});

test('levels.json refuses an unknown format', () => {
  const tmp = path.join(require('os').tmpdir(), 'vrg-facility-levels-bad.json');
  fs.writeFileSync(tmp, JSON.stringify({ format: 'other', version: 1, floors: [] }));
  assert.throws(() => F.readLevels(tmp), /unknown format/);
});

test('dist is current with the catalog, registry and template', () => {
  assert.strictEqual(fs.readFileSync(F.OUT, 'utf8'), F.render(D), 'run node Facility/build.js');
});
