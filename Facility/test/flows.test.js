// node --test Facility/test/flows.test.js   what sets something in motion, and what runs in the service lines: only what is in the data
'use strict';
const test = require('node:test'), assert = require('node:assert'), vm = require('vm'), fs = require('fs'), path = require('path');
const F = require('../build.js'), L = F.readSideLayout(), DIR = path.join(__dirname, '..', 'side');
const NOTE = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'facility', 'SIDE-VIEW.md'), 'utf8');

// the page's own files, without a page: a canvas that only checks its numbers, and nothing to write words into
function open({ calm = false } = {}) {
  const box = { console, Math, Date, bad: [] }; box.self = box; box.document = { querySelectorAll: () => [] };
  box.Path2D = class { moveTo(...a) { if (!a.every(Number.isFinite)) box.bad.push(a.join()); } lineTo(...a) { this.moveTo(...a); } }; vm.createContext(box);
  for (const f of ['path', 'services', 'assign', 'kit', 'people', 'rooms', ...fs.readdirSync(DIR).filter(x => /^rooms-[a-z]+\.js$/.test(x)).map(x => x.slice(0, -3)).sort(), 'scene', 'triggers', 'flows', 'view', 'demo']) vm.runInContext(fs.readFileSync(path.join(DIR, f + '.js'), 'utf8'), box, { filename: f });
  const { VF } = box; let ms = 1e12; const S = VF.scene.create(L, { rooms: VF.rooms, calm: () => calm, now: () => ms }), hooks = { step: [], back: [], under: [], over: [], wait: [] }, seen = [];
  const V = { hooks, cam: { z: 1 }, inService: false, svc: VF.services.createServices(L, r => VF.rooms[r.kind].spots(r.w, r.h, r)) }, app = { S, V, calm: () => calm, now: () => ms, parts: [], snap: { sessions: [], feed: [] }, demo: true };
  S.on((k, d) => seen.push([k === 'event' ? d.kind : k, d])); for (const f of VF.late) f(app);
  const X = VF.flows, take = d => { app.snap = { format: 'vrg-facility-live', version: 1, at: ms, feed: [], ...d }; S.take(app.snap); }, step = (s, dt = .05) => { for (let t = 0; t < s; t += dt) { ms += dt * 1000; S.step(dt); for (const h of hooks.step) h(dt); } };
  const wait = () => hooks.wait.map(h => h()).filter(w => w != null), paint = (night = true) => { const g = new Proxy({}, { get: (t, k) => (k in t ? t[k] : /Gradient$/.test(k) ? () => ({ addColorStop() { } }) : (...a) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) box.bad.push(k + ' ' + a.join()); }), set(t, k, v) { t[k] = v; if (v === undefined || (typeof v === 'number' && !Number.isFinite(v))) box.bad.push(k + ' ' + v); return true; } }); const P = night ? VF.kit.NIGHT : VF.kit.DAY; for (const h of [...hooks.back, ...hooks.under, ...hooks.over]) h(g, P, 1); };
  return { VF, S, V, X, app, seen, take, step, wait, paint, bad: box.bad, get now() { return ms; }, set now(v) { ms = v; } };
}
const ses = o => ({ id: 'a', name: 'Rét', tags: '', state: 'work', station: 'desk', label: '', div: 'ops', at: 1e12, since: 1e12, agents: [], ...o }), flow = o => ({ input: 0, cacheWrite: 0, cacheRead: 0, output: 0, run: 0, web: 0, compact: 0, ...o });

test('no data, no movement: an empty building and a silent session leave every line dry and the generator standing', () => {
  for (const sessions of [[], [ses({ flow: flow() })], [ses({ state: 'done' })]]) {
    const p = open(); p.take({ sessions }); p.step(3); const a = p.X.angle; p.step(5); assert.equal(p.X.active.length, 0); assert.equal(p.X.parcels.length, 0); assert.equal(p.X.angle, a); assert.deepEqual(p.wait(), []);
    for (const t of p.VF.services.TYPES) assert.equal(p.X.amount(t.id), 0, t.id);
  }
});

test('each measured stream runs in its own line, the right way round, with its own amount', () => {
  const p = open(); p.take({ sessions: [ses({ flow: flow({ input: 1000, cacheWrite: 5000, cacheRead: 9e5, output: 700, run: 2, web: 3 }) })] }); const at = t => p.X.active.filter(f => f.type === t), room = p.S.sessions[0].room;
  const [pw] = at('power'), [su] = at('supply'), [re] = at('return'), [ai] = at('air'); assert.deepEqual([pw.from, pw.to, pw.amount, pw.run], ['v-plant', room, 6700, 2]); assert.deepEqual([su.from, su.to, su.amount], ['v-plant', room, 6000]); assert.deepEqual([re.from, re.to, re.amount], [room, 'v-plant', 700]); assert.deepEqual([ai.from, ai.to, ai.amount], [room, 'out', 3]);
  assert.equal(at('fire').length, 0); p.take({ sessions: [ses({ failed: true, flow: flow() })] }); assert.equal(at('fire').length, 1); assert.equal(at('power').length, 0);
});

test('the generator follows fresh tokens; what is read again from the cache only turns its own loop', () => {
  const { X } = open(); assert.equal(X.speedOf(0), 0); let v = 0; for (const n of [500, 5000, 50000, 5e5, 5e7]) { assert.ok(X.speedOf(n) > v); v = X.speedOf(n); } assert.ok(v < 6, 'never a blur');
  const p = open(); p.take({ sessions: [ses({ flow: flow({ cacheRead: 2e6 }) })] }); p.step(2); const a = p.X.angle, l = p.X.loop; p.step(2); assert.equal(p.X.angle, a); assert.ok(p.X.loop > l);
  const q = open(); q.take({ sessions: [ses({ flow: flow({ output: 4000 }) })] }); q.step(1); const s1 = q.X.shown.fresh; assert.ok(s1 > 0 && s1 < 4000, 'smoothed'); q.step(30); assert.equal(q.X.shown.fresh, 4000);
});

test('a room is as bright as its own session is busy, readable at the least, and the machine hall follows them all', () => {
  const p = open(), light = f => { p.take({ sessions: [ses({ flow: flow(f) })] }); return p.S.rooms.get(p.S.sessions[0].room).target; }, plant = () => p.S.rooms.get('v-plant').target;
  const a = light({}), pa = plant(), b = light({ output: 1500 }), pb = plant(), c = light({ output: 9000 }), pc = plant(); assert.ok(a >= .4 && a < b && b < c && c <= 1); assert.ok(pa < pb && pb < pc && pc <= 1);
});

test('every row of the trigger table is in the design note, and every event of the table does something', () => {
  const p = open(), T = p.VF.triggers.TABLE; assert.equal(new Set(T.map(r => r.on)).size, T.length); for (const r of T) assert.ok(NOTE.includes('| ' + r.hu + ' | ' + r.see + ' | ' + r.lasts + ' |'), 'the note lacks: | ' + r.hu + ' | ' + r.see + ' | ' + r.lasts + ' |');
  for (const k of Object.keys(p.app.triggers.DO)) assert.ok(T.some(r => r.on === k), k + ' is not in the table'); for (const t of p.VF.services.TYPES) assert.ok(NOTE.includes(t.hu), t.hu);
  for (const r of T) if (!p.app.triggers.DO[r.on]) assert.ok(['ask', 'done', 'rest', 'fail', 'stall'].includes(r.on), r.on);
});

test('one event, one parcel, from the right room to the right one, and it arrives', () => {
  const p = open(), two = [ses({}), ses({ id: 'b', name: 'Moha', div: 'cradle' })]; p.take({ sessions: two }); const A = p.S.sessions[0].room, B = p.S.sessions[1].room, ev = o => { p.now += 1000; p.take({ sessions: two, feed: [{ t: p.now, sid: 'a', who: 'Rét', ...o }] }); return p.X.parcels.map(q => [q.type, q.from, q.to].join(' ')); };
  assert.deepEqual(ev({ kind: 'msg', from: 'b' }), ['comm ' + B + ' ' + A]); p.step(12); assert.equal(p.X.parcels.length, 0); assert.equal(p.app.triggers.bubbles.length, 0);
  assert.deepEqual(ev({ kind: 'msg' }), ['comm d-exchange ' + A]); p.step(12); assert.deepEqual(ev({ kind: 'prompt' }), ['comm s-lobby ' + A]); p.step(12); assert.deepEqual(ev({ kind: 'commit' }), ['tube ' + A + ' d-vault']); assert.equal(p.app.triggers.plates.length, 1); p.step(12); assert.equal(p.app.triggers.plates.length, 0);
  assert.deepEqual(ev({ kind: 'compact', n: 90000 }), ['drain ' + A + ' v-plant']); p.step(14); const n = p.VF.rooms.darkroom.prints; assert.deepEqual(ev({ kind: 'publish' }), ['tube ' + A + ' d-vault']); assert.equal(p.VF.rooms.darkroom.prints, n + 1); p.step(12);
  assert.deepEqual(ev({ kind: 'read' }), []); const again = p.app.snap; p.take(again); assert.equal(p.X.parcels.length, 0, 'the same event twice');
});

test('ten minutes of the demo: everything of the table happens, every parcel arrives, every picture has real numbers', () => {
  const p = open(), g = p.VF.demo.create(20, L); let most = 0; for (let s = 0; s < 600; s++) { p.take(g.at(p.now)); p.step(1, .1); most = Math.max(most, p.X.parcels.length); if (s % 20 === 0) { p.V.inService = s % 40 === 0; p.paint(s % 60 !== 0); } }
  const kinds = new Set(p.seen.map(e => e[0])); for (const r of p.VF.triggers.TABLE) if (p.app.triggers.DO[r.on]) assert.ok(kinds.has(r.on), r.on + ' never happens in the demo'); assert.deepEqual([...new Set(p.bad)], []); assert.ok(most > 1 && most <= 41, String(most));
  p.now += 1e6; p.take({ sessions: [] }); p.step(60); assert.equal(p.X.parcels.length, 0); assert.equal(p.S.actors.size, 0, 'everybody went home');
});

test('reduced motion: nothing travels or turns, the figures and the arrows stay', () => {
  const p = open({ calm: true }), g = p.VF.demo.create(9, L); p.take(g.at(p.now)); p.step(1); const a = p.X.angle; for (let s = 0; s < 60; s++) { p.take(g.at(p.now)); p.step(1); assert.equal(p.X.parcels.length, 0); } assert.equal(p.X.angle, a); assert.ok(p.X.shown.fresh > 0); assert.equal(p.X.shown.fresh, p.X.sum.fresh); assert.deepEqual(p.wait(), []); p.paint(); assert.deepEqual(p.bad, []);
});

test('the words for amounts are short and never carry a text from a session', () => {
  const { X } = open(); assert.deepEqual([0, 940, 1500, 12400, 1234567].map(X.compact), ['0', '940', '1,5 e', '12 e', '1,2 M']); const src = fs.readFileSync(path.join(DIR, 'flows.js'), 'utf8'); assert.doesNotMatch(src, /\be\.text\b|\.prompt\b|\bcwd\b/);
});
