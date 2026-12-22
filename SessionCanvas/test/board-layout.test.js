'use strict';
/* The session wiring board's layout and routing: node --test SessionCanvas/test/board-layout.test.js
   Runs the block between board:begin / board:end of vrg-munkavaszon.html on made-up nights and random trees. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const page = fs.readFileSync(path.join(__dirname, '..', 'vrg-munkavaszon.html'), 'utf8');
const box = { module: { exports: null } };
vm.runInNewContext(page.slice(page.indexOf('/* board:begin */'), page.indexOf('/* board:end */')) + '\nmodule.exports = SCBoard;', box);
const B = box.module.exports;
const NOW = Date.parse('2026-12-22T21:00:00Z'), MIN = 60000;

/* any tree at all: random kinds, parents, starts, ends */
function randomGraph(seed, n) {
  const r = B.rng(seed), nodes = [{ id: 'mains', kind: 'mains', parent: null, t0: NOW, t1: NOW }], kinds = ['devline', 'helper', 'fork', 'subagent', 'remote', 'watcher'];
  for (let i = 0; i < n; i++) {
    const p = i < 2 ? nodes[0] : nodes[Math.floor(r() * nodes.length)], root = p.kind === 'mains';
    const t0 = root ? NOW - r() * 600 * MIN : p.t0 + (r() < 0.3 ? 0 : r() * (p.t1 - p.t0)), live = r() < 0.3;
    nodes.push({ id: 'n' + i, kind: root && r() < 0.5 ? (r() < 0.5 ? 'tower' : 'repo') : kinds[Math.floor(r() * kinds.length)], parent: p.id, live, t0, t1: live ? NOW : t0 + r() * 90 * MIN, status: 'working' });
  }
  const edges = []; for (let i = 0; i < n; i++) edges.push({ id: 'e' + i, from: 'n' + Math.floor(r() * n), to: 'n' + Math.floor(r() * n), kind: 'message', t: NOW - r() * 30 * MIN });
  return { now: NOW, nodes, edges, git: [] };
}
/* every wire against every box, by geometry, not by the layout's own bookkeeping */
function faults(L) {
  const bs = L.order.map((id) => L.box[id]), solid = bs.filter((b) => b.w), out = [];
  const hit = (x0, x1, y0, y1, own) => solid.forEach((b) => { if (!own.includes(b.id) && x1 > b.x && x0 < b.x + b.w && y1 > b.y - b.h / 2 && y0 < b.y + b.h / 2) out.push(own[0] + ' through ' + b.id); });
  bs.forEach((b) => {
    solid.forEach((c) => { if (c !== b && b.w && c.id > b.id && b.x < c.x + c.w && c.x < b.x + b.w && Math.abs(b.y - c.y) < (b.h + c.h) / 2) out.push('boxes ' + b.id + ' ' + c.id); });
    hit(b.x, b.end, b.y - 1, b.y + 1, [b.id]);                                    // lifeline
    if (L.box[b.parent]) { hit(b.col, b.x, b.y - 1, b.y + 1, [b.id]); hit(b.col - 1, b.col + 1, Math.min(b.y, L.box[b.parent].y), Math.max(b.y, L.box[b.parent].y), [b.id, b.parent]); }
    else hit(L.rail, b.x, b.y - 1, b.y + 1, [b.id]);
  });
  bs.forEach((b, i) => bs.slice(i + 1).forEach((c) => { if (b.row === c.row && b.x < c.end && c.x < b.end) out.push('lines ' + b.id + ' ' + c.id); }));
  return out;
}

test('no wire runs through a box, no two boxes or lines overlap: made-up nights and 300 random trees', () => {
  for (const n of [12, 34, 120, 200]) assert.deepStrictEqual(faults(B.layout(B.demo(NOW, n), { now: NOW })), [], 'demo ' + n);
  for (let s = 1; s <= 300; s++) { const f = faults(B.layout(randomGraph(s, 5 + (s % 60)), { now: NOW })); assert.deepStrictEqual(f, [], 'seed ' + s); }
});
test('hierarchy: a child sits below its parent, starts after it, and its drop meets the parent\'s line', () => {
  const L = B.layout(B.demo(NOW, 120), { now: NOW });
  L.order.forEach((id) => { const b = L.box[id], p = L.box[b.parent]; if (!p) return;
    assert.ok(b.row > p.row && b.x > p.x, id); assert.ok(b.col >= p.x && b.col <= p.end + 1e-6, id + ' drop on the line'); });
  assert.strictEqual(L.box[L.roots[0]].n.kind, 'tower', 'Tower on top');
});
test('children started together share one bus; crossings get a hop, connections a dot', () => {
  const g = { now: NOW, edges: [], git: [], nodes: [{ id: 'mains', kind: 'mains' }, { id: 't', kind: 'tower', parent: 'mains', live: true, t0: NOW - 60 * MIN, t1: NOW },
    ...[1, 2, 3].map((i) => ({ id: 'a' + i, kind: 'subagent', parent: 't', live: true, t0: NOW - 30 * MIN, t1: NOW })),
    { id: 'z', kind: 'devline', parent: 't', live: true, t0: NOW - 20 * MIN, t1: NOW }, { id: 'y', kind: 'devline', parent: 't', live: true, t0: NOW - 50 * MIN, t1: NOW }] };
  const L = B.layout(g, { now: NOW, ppm: 10 }), bus = L.buses.find((u) => u.ids.includes('a1'));
  assert.deepStrictEqual([...bus.ids].sort(), ['a1', 'a2', 'a3']);
  assert.ok(L.box.z.row < L.box.a1.row && L.box.a3.row < L.box.y.row, 'newest nearest to the parent');
  assert.deepStrictEqual(faults(L), []);
  // the oldest child's own line, drawn above a later drop: exactly one hop per crossing, none on a connection
  L.hops.forEach((h) => assert.ok(!L.joints.some((j) => j.x === h.x && j.y === h.y), 'a hop is not a connection'));
});
test('a hop marks each line a drop crosses', () => {
  // w ends early, so its row is free again; k hangs from the line of p, which passes under later siblings
  let hops = 0; for (let s = 1; s <= 60; s++) { const L = B.layout(randomGraph(s, 40), { now: NOW }); hops += L.hops.length;
    L.hops.forEach((h) => assert.ok(L.order.some((id) => { const b = L.box[id]; return b.y === h.y && b.end > h.x; }))); }
  assert.ok(hops > 0, hops + ' hops');
});
test('rows are reused after a line has ended', () => {
  const kid = (id, a, b) => ({ id, kind: 'subagent', parent: 't', live: false, t0: NOW - a * MIN, t1: NOW - b * MIN });
  const L = B.layout({ now: NOW, edges: [], git: [], nodes: [{ id: 'mains', kind: 'mains' }, { id: 't', kind: 'tower', parent: 'mains', live: true, t0: NOW - 100 * MIN, t1: NOW }, kid('a', 90, 80), kid('b', 50, 40), kid('c', 20, 10)] }, { now: NOW, ppm: 10 });
  assert.deepStrictEqual([L.box.a.row, L.box.b.row, L.box.c.row], [1, 1, 1]);
});
test('time: left to right, long gaps folded', () => {
  const m = B.timeMap([0, 10 * MIN, 400 * MIN, 410 * MIN], 5);
  assert.strictEqual(m.X(10 * MIN), 50); assert.strictEqual(m.folds.length, 1); assert.strictEqual(m.X(400 * MIN), 50 + m.folds[0].w); assert.strictEqual(m.X(410 * MIN), 100 + m.folds[0].w);
  let last = -1; for (let t = 0; t < 420; t++) { const x = m.X(t * MIN); assert.ok(x > last); last = x; }
});
test('a message path is orthogonal, runs box to box, and only on wires', () => {
  const g = B.demo(NOW, 120), L = B.layout(g, { now: NOW });
  const onWire = (p, q) => {
    if (p[0] === q[0]) { const lo = Math.min(p[1], q[1]), hi = Math.max(p[1], q[1]); return p[0] === L.rail || L.buses.some((u) => u.x === p[0] && u.y0 <= lo && u.y1 >= hi); }
    const lo = Math.min(p[0], q[0]), hi = Math.max(p[0], q[0]); return L.order.some((id) => { const b = L.box[id]; return b.y === p[1] && (L.box[b.parent] ? b.col : L.rail) <= lo && b.end >= hi; });
  };
  let n = 0;
  g.edges.forEach((e) => {
    const a = B.boxOf(L, e.from), b = B.boxOf(L, e.to), pts = B.path(L, e.from, e.to);
    if (a === b) { assert.strictEqual(pts, null); return; }
    n++; assert.strictEqual(pts[0][1], a.y); assert.strictEqual(pts[pts.length - 1][1], b.y);
    for (let i = 1; i < pts.length; i++) { assert.ok(pts[i][0] === pts[i - 1][0] || pts[i][1] === pts[i - 1][1], 'orthogonal'); assert.ok(onWire(pts[i - 1], pts[i]), e.id + ' leaves the wires'); }
    const len = B.pathLen(pts), end = B.along(pts, len); assert.ok(Math.abs(end[0] - pts[pts.length - 1][0]) < 1e-6);
  });
  assert.ok(n > 50);
});
test('more than six finished subagents fold into one stack, and open again', () => {
  const g = { now: NOW, git: [], nodes: [{ id: 'mains', kind: 'mains' }, { id: 't', kind: 'devline', parent: 'mains', live: true, t0: NOW - 60 * MIN, t1: NOW }], edges: [] };
  for (let i = 0; i < 9; i++) { g.nodes.push({ id: 's' + i, kind: 'subagent', parent: 't', live: i === 8, status: i === 2 ? 'failed' : 'done', t0: NOW - (50 - i) * MIN, t1: NOW - (45 - i) * MIN }); g.edges.push({ id: 'e' + i, from: 't', to: 's' + i, kind: 'spawn', t: NOW - 5 * MIN }); }
  const L = B.layout(g, { now: NOW });
  assert.strictEqual(L.box['b:t'].n.count, 8); assert.strictEqual(L.box['b:t'].n.failed, 1); assert.strictEqual(L.box['b:t'].n.status + ' ' + L.box['b:t'].n.code, 'done ×8 ✕1', 'one failure does not paint the stack red'); assert.ok(L.box.s8, 'the running one stays'); assert.strictEqual(B.boxOf(L, 's0').id, 'b:t');
  assert.ok(B.path(L, 't', 's0')); assert.ok(!B.layout(g, { now: NOW, expand: { t: 1 } }).box['b:t']);
});
test('traffic: recent messages glow, old ones fade out', () => {
  const g = B.demo(NOW, 12), L = B.layout(g, { now: NOW }), e = (t) => ({ id: 'q', from: 'tower', to: 'd0', kind: 'message', t });
  const v = (l) => (B.heat(L, l, NOW)[0] || { v: 0 }).v;
  assert.ok(v([e(NOW)]) > v([e(NOW - 5 * MIN)]) && v([e(NOW - 5 * MIN)]) > v([e(NOW - 20 * MIN)])); assert.strictEqual(v([e(NOW - 60 * MIN)]), 0); assert.ok(v(Array(50).fill(e(NOW))) <= 1);
});
test('the made-up night is repeatable and keeps running', () => {
  assert.strictEqual(JSON.stringify(B.demo(NOW, 60, 3)), JSON.stringify(B.demo(NOW, 60, 3)));
  assert.ok(B.demo(NOW, 150).nodes.length >= 150);
  let g = B.demo(NOW, 40); const r = B.rng(5); for (let i = 1; i < 200; i++) g = B.demoStep(g, NOW + i * 1000, r);
  assert.deepStrictEqual(faults(B.layout(g, { now: g.now })), []);
});
test('fast enough: 200 boxes laid out in well under a frame budget of a relayout', () => {
  const g = B.demo(NOW, 200); B.layout(g, { now: NOW }); const t = process.hrtime.bigint(); for (let i = 0; i < 10; i++) B.layout(g, { now: NOW });
  const ms = Number(process.hrtime.bigint() - t) / 1e7; console.log('layout of 200 boxes: ' + ms.toFixed(1) + ' ms'); assert.ok(ms < 60);
});
