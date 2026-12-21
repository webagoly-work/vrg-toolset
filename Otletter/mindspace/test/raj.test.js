// MindSpace · Raj (the swarm gizmo): runs gizmos/raj.js in a stub page and drives its frame hook.
// node --test "Otletter/mindspace/test/*.test.js"
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'gizmos', 'raj.js'), 'utf8');

// a 2D context that accepts everything and refuses non-finite numbers
function ctx2d() {
  const bad = [];
  const fn = name => (...a) => { for (const v of a) if (typeof v === 'number' && !isFinite(v)) bad.push(name); return { addColorStop() {} }; };
  const g = new Proxy({ bad }, { get: (o, k) => (k in o ? o[k] : fn(String(k))), set: (o, k, v) => { o[k] = v; return true; } });
  return g;
}
function page(opts = {}) {
  const listeners = {}, store = new Map(opts.stored || []);
  const el = () => ({ addEventListener() {}, getBoundingClientRect: () => ({ left: 100, right: 600, top: 700 }), textContent: '' });
  const els = { ter: el(), uj: el(), allapot: el() };
  const win = {
    document: { getElementById: id => els[id] || null, createElement: () => ({ getContext: () => ctx2d(), width: 0, height: 0 }) },
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    location: { search: opts.search || '', hash: '' },
    addEventListener: (n, f) => { (listeners[n] = listeners[n] || []).push(f); },
    setTimeout: () => 0, clearTimeout() {}, Math, Map, Set, Proxy, isFinite, parseInt, Object, Array, String,
  };
  win.window = win;
  vm.runInNewContext(SRC, win);
  return { win, store, els, key: (k, shift) => (listeners.keydown || []).forEach(f => f({ key: k, shiftKey: !!shift, target: { tagName: 'CANVAS' } })) };
}
// a little space: five ideas in a ring, threads between neighbours
function space(n = 5) {
  const nodes = [], links = [];
  for (let i = 0; i < n; i++) {
    const o = { id: 'id' + i, szoveg: 'x' };
    nodes.push({ o, p: { x: 400 + Math.cos(i) * 200, y: 300 + Math.sin(i) * 150, z: 1000, s: 1 }, r: 60, T: { szin: '#7cf5d4', szin2: '#5b3cff', energia: .6 } });
  }
  for (let i = 0; i < n; i++) links.push({ a: nodes[i].o, b: nodes[(i + 1) % n].o, n: 1, sz: 0, seed: i / n });
  return { nodes, links };
}
function run(P, frames, s = space(), from = 0) {
  const g = ctx2d();
  for (let k = 0; k < frames; k++) {
    const now = from + k * 16.7;
    P.win.MindSpaceHook.frame({ g, t: now / 1000, now, W: 1280, H: 800, DPR: 1, nodes: s.nodes, links: s.links, ideas: s.nodes.map(v => v.o), kijelolt: null, lassu: false });
  }
  return g;
}

test('off by default: nothing is built or drawn until switched on by hand', () => {
  const P = page();
  assert.strictEqual(P.win.MindSpaceRaj.stats().on, false);
  run(P, 30);
  assert.strictEqual(P.win.MindSpaceRaj.stats().flocks, 0);
});

test('R switches it on and off, and the choice is remembered', () => {
  const P = page();
  P.key('r'); assert.strictEqual(P.win.MindSpaceRaj.stats().on, true); assert.strictEqual(P.store.get('mindspace-raj'), '1');
  run(P, 5); assert.ok(P.win.MindSpaceRaj.stats().flocks > 0);
  P.key('R'); assert.strictEqual(P.win.MindSpaceRaj.stats().on, false); assert.strictEqual(P.win.MindSpaceRaj.stats().specks, 0);
  assert.strictEqual(page({ stored: [['mindspace-raj', '1']] }).win.MindSpaceRaj.stats().on, true);
  assert.strictEqual(page({ search: '?raj' }).win.MindSpaceRaj.stats().on, true);
});

test('Shift+R steps through every behaviour, then back to free', () => {
  const P = page(); const seen = [];
  for (let i = 0; i < 9; i++) { P.key('R', true); seen.push(P.win.MindSpaceRaj.stats().lock); }
  assert.deepStrictEqual(seen, [...P.win.MindSpaceRaj.modes, null]);
});

test('one flock per idea and per thread; every behaviour stays finite and near its body', () => {
  const P = page(); P.win.MindSpaceRaj.on(); const R = P.win.MindSpaceRaj;
  let t0 = 0;
  for (const m of R.modes) {
    R.lock(m); const g = run(P, 240, space(), t0); t0 += 240 * 16.7;
    assert.deepStrictEqual(g.bad, [], m + ': a non-finite number reached the canvas');
    assert.strictEqual(R.stats().flocks, 10, m);
    for (const k of R.keys()) {
      const F = R.peek(k);
      assert.strictEqual(F.mode, m);
      for (const p of F.P) assert.ok(isFinite(p.x) && Math.hypot(p.x, p.y) < 12, `${m} ${k}: a speck flew off`);
    }
  }
});

test('each behaviour has its own shape: ducklings in a line, fish aligned, orbits round', () => {
  const P = page(); P.win.MindSpaceRaj.on(); const R = P.win.MindSpaceRaj;
  // the median over every idea's flock: the swarm is random by design, and a school mid-turn round its body is fine
  const med = a => a.sort((x, y) => x - y)[a.length >> 1];
  const measure = m => {
    R.lock(m); run(P, 420); const all = R.keys().filter(k => k.startsWith('n:')).map(k => R.peek(k).P);
    const one = P => { const n = P.length;
      const chain = P.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - P[i].x, p.y - P[i].y), 0) / (n - 1);
      const vx = P.reduce((s, p) => s + p.vx, 0) / n, vy = P.reduce((s, p) => s + p.vy, 0) / n, sp = P.reduce((s, p) => s + Math.hypot(p.vx, p.vy), 0) / n;
      const orbit = P.reduce((s, p) => s + Math.abs(Math.hypot(p.x, p.y) - p.R), 0) / n;
      return { chain, align: Math.hypot(vx, vy) / (sp || 1), orbit }; };
    const r = all.map(one);
    return { chain: med(r.map(x => x.chain)), align: med(r.map(x => x.align)), orbit: med(r.map(x => x.orbit)) };
  };
  assert.ok(measure('kacsa').chain < .4, 'ducklings walk in a line');
  assert.ok(measure('hal').align > .8, 'a school swims one way');
  const ko = measure('kering'); assert.ok(ko.orbit < .5, 'orbits keep their radius: ' + ko.orbit.toFixed(2));
});

test('without a lock the flocks change behaviour by the rules', () => {
  const P = page(); P.win.MindSpaceRaj.on(); const R = P.win.MindSpaceRaj;
  R.rules.kacsa.dur = R.rules.hal.dur = [.2, .3];
  for (const m of R.modes) R.rules[m].dur = [.2, .4];
  run(P, 5); const before = R.keys().map(k => R.peek(k).mode).join();
  run(P, 120, space(), 1000); const after = R.keys().map(k => R.peek(k).mode).join();
  assert.notStrictEqual(before, after);
});

test('page events: a birth forms a cloud, a deletion throws specks off, nothing happens while off', () => {
  const P = page(); const H = P.win.MindSpaceHook, R = P.win.MindSpaceRaj; const s = space(4);
  H.event('torol', { o: s.nodes[0].o }); assert.strictEqual(R.stats().strays, 0, 'off: events are ignored');
  R.on(); run(P, 3, s);
  const baby = { o: { id: 'baby' }, p: { x: 640, y: 400, z: 1000 }, r: 60, T: { szin: '#ffb86b', energia: .5 } };
  H.event('csendul', { o: baby.o, mod: 'szul' }); s.nodes.push(baby); run(P, 2, s, 100);
  assert.strictEqual(R.peek('n:baby').mode, 'kod', 'a new idea is born as a forming mist');
  const n0 = R.stats().flocks; H.event('torol', { o: s.nodes[1].o });
  assert.ok(R.stats().strays > 0 && R.stats().flocks === n0 - 1);
});
