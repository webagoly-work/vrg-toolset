// node --test Facility/test/plan.test.js   the edit mode's rules: whatever is changed, the building still works
'use strict';
const test = require('node:test'), assert = require('node:assert');
const F = require('../build.js'), { createPlan, check, wing } = require('../side/plan.js'), L = F.readSideLayout();
const names = (p, y, side) => wing(p.layout, y, side).map(r => r.id), good = p => assert.deepEqual(check(p.layout, L), []);

test('the building as it comes is a plan that works, and packing its wings again moves nothing', () => {
  assert.deepEqual(check(L, L), []); const p = createPlan(L); for (const r of L.rooms) if (!p.fixed(r.id)) assert.equal(p.resize(r.id, r.w, r.h), '', r.id); assert.equal(p.canUndo, false); assert.equal(p.own, false);
});

test('move: within a wing, to another floor, to the other side; the rest closes up, undo and redo bring it back', () => {
  const p = createPlan(L); assert.equal(p.move('o-client', 180, 'left', 3), ''); assert.deepEqual(names(p, 180, 'left'), ['o-draft', 'o-price', 'o-store', 'o-client']); good(p);
  assert.equal(p.move('k-model', 354, 'left', 0), ''); assert.equal(names(p, 354, 'left')[0], 'k-model'); assert.equal(p.room('k-model').x + p.room('k-model').w, L.risers[0].x); good(p);
  assert.equal(p.undo(), true); assert.equal(p.room('k-model').y, 180); assert.equal(p.redo(), true); assert.equal(p.room('k-model').y, 354); p.undo(); p.undo(); assert.deepEqual(p.layout, L); assert.equal(p.undo(), false);
  assert.equal(p.move('c-library', 180, 'left', 0), 'nem fér el ezen a szárnyon'); assert.deepEqual(p.layout, L, 'a refused change leaves everything as it was');
});

test('a tall room moved to a lower floor is made to fit under the lines', () => { const p = createPlan(L); assert.equal(p.move('c-orb', 930, 'left', 4), ''); assert.ok(p.room('c-orb').h <= p.maxH(930)); assert.equal(p.move('c-orb', 354, 'left', 9), ''); assert.ok(p.room('c-orb').h <= p.maxH(354)); good(p); });

test('resize stays between the limits, and the neighbours give way', () => {
  const p = createPlan(L), d = L.rooms.find(r => r.id === 'o-draft'); assert.equal(p.resize('o-draft', 9999, 9999), ''); assert.deepEqual([p.room('o-draft').w, p.room('o-draft').h], [450, p.maxH(180)]); assert.equal(p.resize('d-servers', 9999, 90), ''); assert.equal(p.resize('d-vault', 9999, 90), ''); assert.equal(p.resize('d-forge', 9999, 90), 'nem fér el ezen a szárnyon'); p.undo(); p.undo(); p.undo(); assert.equal(p.resize('o-client', 10, 10), ''); const r = p.room('o-client'); assert.ok(r.w >= 100 && r.h >= 80); assert.ok(p.room('o-draft').x > d.x); good(p);
});

test('structure and hubs stay: what is between the lifts, the lobby, and rooms a line starts from', () => {
  const p = createPlan(L); for (const id of ['h-hall', 'h-tower', 'h-research', 'h-test', 'h-clean', 'v-plant', 's-lobby']) { assert.ok(p.fixed(id), id); assert.match(p.move(id, 354, 'left', 0), /szerkezeti/); assert.match(p.remove(id), /szerkezeti/); assert.match(p.resize(id, 200, 90), /szerkezeti/); }
  assert.match(p.remove('d-vault'), /vezeték/); assert.match(p.remove('d-exchange'), /vezeték/); assert.equal(p.move('d-vault', 930, 'left', 0), ''); assert.match(p.move('s-desk', 0, 'right', 0), /út/); good(p);
});

test('add: a room of any movable kind, with its own name and seed; a division never loses its last room', () => {
  const p = createPlan(L), a = p.add('cell'); assert.equal(a.why, ''); const r = p.room(a.id); assert.equal(r.area, 'cells'); assert.equal(r.closed, true); assert.equal(r.hu, 'Elkülönítő 7'); assert.ok(!L.rooms.some(q => q.seed === r.seed)); good(p);
  const b = p.add('library', 'look'); assert.equal(b.why, ''); assert.equal(p.room(b.id).div, 'look'); good(p); assert.match(p.add('hall').why, /nem építhető/); assert.match(p.add('nonsense').why, /nem építhető/);
  assert.equal(p.remove('k-atelier'), ''); assert.equal(p.remove('k-model'), ''); assert.match(p.remove(b.id), /egy szobája sem maradt/); let n = 0; while (!p.add('cell').why && n < 90) n++; assert.ok(n > 3 && n < 90, 'the plot is finite'); good(p);
});

test('rename and give to another division', () => { const p = createPlan(L); assert.equal(p.set('o-store', { hu: '  Kábeltár  ', place: 'apps', focus: 'read' }), ''); const r = p.room('o-store'); assert.deepEqual([r.hu, r.div, r.focus], ['Kábeltár', 'apps', 'read']); assert.equal(p.set('o-store', { hu: ' ' }), 'a szobának kell egy név'); assert.equal(p.set('o-price', { place: 'dark' }), ''); assert.deepEqual([p.room('o-price').area, p.room('o-price').div], ['dark', undefined]); good(p); });

test('a file: the plan comes back as it was written; a foreign, newer or broken one is refused with a reason', () => {
  const p = createPlan(L); p.move('a-post', 532, 'left', 1); const text = p.text(), q = createPlan(L); assert.equal(q.load(text), ''); assert.deepEqual(q.layout, p.layout); assert.equal(JSON.parse(text).format, 'vrg-facility-side'); const same = createPlan(L); assert.equal(same.load(createPlan(L).text()), ''); assert.equal(same.own, false, 'the built-in plan read from a file is still the built-in plan');
  const extra = JSON.parse(text); extra.rooms[3].html = '<img>'; extra.rooms[3].seats = 'many'; extra.divisions[0].hu = 'X'; const e = createPlan(L); assert.equal(e.load(JSON.stringify(extra)), ''); assert.equal(e.layout.rooms[3].html, undefined); assert.equal(e.layout.rooms[3].seats, undefined); assert.equal(e.layout.divisions[0].hu, L.divisions[0].hu, 'a file brings rooms, nothing else');
  const say = f => { const l = JSON.parse(text); f(l); return createPlan(L).load(JSON.stringify(l)); };
  assert.equal(createPlan(L).load('{'), 'ez nem JSON fájl'); assert.equal(createPlan(L).load('null'), 'ismeretlen fájlfajta'); assert.equal(say(l => { l.format = 'x'; }), 'ismeretlen fájlfajta'); assert.match(say(l => { l.version = 2; }), /változat/); assert.match(say(l => { delete l.rooms; }), /hiányzik/); assert.match(say(l => { l.lifts[0].x = 5; }), /szerkezetű/);
  assert.match(say(l => { l.rooms[3].x = 'a'; }), /hibás szoba/); assert.match(say(l => { l.rooms[3].id = '<b>'; }), /hibás szoba/); assert.match(say(l => { l.rooms[3].kind = 'pool'; }), /berendezés/); assert.match(say(l => { l.rooms[3].x -= 300; }), /telekről|odamenni/); assert.match(say(l => { l.rooms[4].x = l.rooms[5].x; }), /egymásba|odamenni/); assert.match(say(l => { l.rooms[4].h = 170; }), /magas/); assert.match(say(l => { l.rooms = l.rooms.filter(r => r.id !== 'd-vault'); }), /hiányzik|odamenni/);
  const broken = createPlan(L, { format: 'x' }); assert.deepEqual(broken.layout, L, 'a bad stored plan falls back to the built-in one');
});

test('a thousand random changes: never a building that does not work', () => {
  const p = createPlan(L); let s = 7; const R = n => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; }; let done = 0; for (let i = 0; i < 1000; i++) { const list = p.layout.rooms, r = list[R(list.length)], k = R(10), why = k < 5 ? p.move(r.id, p.layout.levels[R(6)], R(2) ? 'left' : 'right', R(6)) : k < 7 ? p.resize(r.id, 40 + R(420), 40 + R(140)) : k === 7 ? p.add(p.kinds()[R(p.kinds().length)].kind).why : k === 8 ? p.remove(r.id) : (R(2) ? p.undo() : p.redo(), ''); if (!why) done++; } assert.ok(done > 200, String(done)); good(p);
});
