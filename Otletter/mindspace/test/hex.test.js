// MindSpace · Öltöny Hex: the kit's geometry, the 32 Hex file bodies, the theme tokens against the board, the hook bus,
// and the page gizmo (off until a person switches it on; then it draws, hides the page's own threads and tints bodies).
// node --test "Otletter/mindspace/test/*.test.js"
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const HEX = path.join(ROOT, 'themes', 'oltony-hex');
const K = require(path.join(HEX, 'hexkit.js'));
const HB = require(path.join(HEX, 'bodies-hex.js'));
const F = require(path.join(ROOT, 'nodes', 'filetypes.js'));
const { css } = require(path.join(ROOT, 'tools', 'build-theme.js'));

// a 2D context that accepts every call, counts them, and records any non-finite number it is given
function ctx2d() {
  const st = { bad: [], calls: 0 };
  const fn = name => (...a) => { st.calls++; for (const v of a) if (typeof v === 'number' && !isFinite(v)) st.bad.push(name); return { width: 40, addColorStop() {} }; };
  const g = new Proxy(st, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 40 }) : fn(String(k))), set: (o, k, v) => { o[k] = v; return true; } });
  return g;
}

// the swatches of the Öltöny Hex foundations board (Main.dc.html, palette): name → value
const BOARD = { void: '#040405', deep: '#08080a', panel: '#0b0b0d', plate: '#121215', charcoal: '#33363a', hair: '#1f1f23', line: '#2c2c32',
  trace: '#5a5a60', sheen: '#8d9297', fg: '#e9e7e2', 'fg-2': '#9a9893', 'fg-3': '#7f7d78', ivory: '#d8d2c4', live: '#7ed3df', ask: '#f0c24b',
  stop: '#ff5a3c', pass: '#8fd49a' };

test('hexkit: flat-top hexes, routes on hex directions, every face complete', () => {
  const P = K.hexPts(10, 20, 30);
  assert.strictEqual(P.length, 6);
  for (const [x, y] of P) assert.ok(Math.abs(Math.hypot(x - 10, y - 20) - 30) < 1e-9);
  assert.ok(Math.abs(P[4][1] - P[5][1]) < 1e-9 && P[4][1] < 20, 'vertices 4 and 5 make the top edge');
  for (const [a, b] of [[[0, 0], [200, 60]], [[0, 0], [-150, -40]], [[10, 10], [30, 120]], [[0, 0], [5, -90]], [[0, 0], [90, 0]]]) {
    const R = K.route(a, b);
    assert.deepStrictEqual(R[0], a); assert.deepStrictEqual(R[R.length - 1], b);
    for (let i = 1; i < R.length; i++) {
      const ang = Math.atan2(R[i][1] - R[i - 1][1], R[i][0] - R[i - 1][0]) * 180 / Math.PI;
      const off = Math.abs(((ang % 60) + 60) % 60); assert.ok(off < 1e-6 || Math.abs(off - 60) < 1e-6, `segment at ${ang.toFixed(2)}° is not a hex direction`);
    }
    assert.ok(Math.abs(K.polyLen(R) - R.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - R[i][0], p[1] - R[i][1]), 0)) < 1e-9);
  }
  const keys = Object.keys(K.VARIANTS.suit);
  for (const v of Object.values(K.VARIANTS)) assert.deepStrictEqual(Object.keys(v).sort(), keys.slice().sort(), v.id);
  assert.strictEqual(K.twoWords('Kristályszerkezetű könyvespolc, ami moduláris'), 'KRISTÁLYSZERKEZETŰ KÖNYVESPOLC');
});

test('hexkit: every instrument draws finite on every face, at birth and settled', () => {
  for (const C of Object.values(K.VARIANTS)) {
    const g = ctx2d();
    for (const t of [0, .4, 7.9, 300.5]) {
      K.field(g, 800, 500, t, C, { cx: 300, cy: 200 });
      K.trace(g, [100, 100], [500, 380], t, C, { drawOn: t % 1, state: 'ask' });
      K.cell(g, 300, 200, 50, t, C, { live: true, hover: true, born: t % 1, lock: .5, fade: .7 });
      K.callout(g, 300, 200, 50, 'Közös kert a háztetőn', C, t % 1, { sub: 'fa · lebeg', side: -1 });
      K.reticle(g, 300, 200, 90, C);
      K.scanlines(g, 800, 500, C);
    }
    assert.deepStrictEqual(g.bad, [], C.id);
  }
});

test('Hex file bodies: one for every category, all finite, quick, registered as their own family', () => {
  const cats = F.CATEGORIES.map(c => c.id);
  assert.deepStrictEqual(cats.filter(c => !HB.BODIES[c]), [], 'a category without a Hex body');
  assert.deepStrictEqual(Object.keys(HB.BODIES).filter(c => !cats.includes(c)), [], 'a Hex body without a category');
  for (const c of cats) assert.ok(HB.NAMES[c], c + ' has no name');
  const g = ctx2d(), t0 = process.hrtime.bigint();
  let n = 0;
  for (const c of cats) for (const C of Object.values(K.VARIANTS)) for (const t of [0, 1.3, 59.9, 1234.5]) { HB.draw(c, g, 64, t, C, { tint: '#ff9a8a', e: .4 }); n++; }
  assert.deepStrictEqual([...new Set(g.bad)], []);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / n;
  assert.ok(ms < 1, `a Hex body takes ${ms.toFixed(3)} ms on the mock`);
  const reg = new Map(), App = { bodies: { has: id => reg.has(id), register: (id, b) => reg.set(id, b) } };
  assert.strictEqual(HB.install(App), cats.length);
  for (const [id, b] of reg) { assert.match(id, /^hx-[a-z0-9]+$/); assert.strictEqual(b.family, 'filetype-hex'); }
  const g2 = ctx2d(); reg.get('hx-code').draw({ g: g2 }, 50, '#7cf5d4', '#11b08a', 2, .5, {}); assert.ok(g2.calls > 5); assert.deepStrictEqual(g2.bad, []);
});

test('Öltöny Hex theme: tokens taken from the board match it and the kit; theme.css is current', () => {
  const th = JSON.parse(fs.readFileSync(path.join(HEX, 'theme.json'), 'utf8'));
  assert.strictEqual(th.format, 'mindspace-theme'); assert.strictEqual(th.version, 1); assert.strictEqual(th.default, false);
  const map = { bg: 'void', deep: 'deep', panel: 'panel', plate: 'plate', charcoal: 'charcoal', hair: 'hair', line: 'line', trace: 'trace', sheen: 'sheen',
    ink: 'fg', dim: 'fg-2', faint: 'fg-3', ivory: 'ivory', acc: 'live', ask: 'ask', stop: 'stop', pass: 'pass' };
  for (const [tok, board] of Object.entries(map)) {
    const t = th.tokens.color[tok]; assert.ok(t, tok); assert.strictEqual(t.o, 's', tok + ' is from the board');
    assert.strictEqual(t.v.toLowerCase(), BOARD[board], `${tok} differs from the board's ${board}`);
  }
  const S = K.VARIANTS.suit;
  for (const [tok, k] of Object.entries({ bg: 'bg', panel: 'panel', hair: 'hair', line: 'line', trace: 'trace', sheen: 'sheen', ink: 'fg', ivory: 'ivory', acc: 'live', ask: 'ask', stop: 'stop' }))
    assert.strictEqual(th.tokens.color[tok].v, S[k], `kit suit.${k} differs from theme ${tok}`);
  for (const [g, items] of Object.entries(th.tokens)) for (const [k, t] of Object.entries(items)) assert.ok(['s', 'd'].includes(t.o) && t.use, `${g}.${k}`);
  assert.strictEqual(fs.readFileSync(path.join(HEX, 'theme.css'), 'utf8'), css(th), 'run node Otletter/mindspace/tools/build-theme.js');
  const chrome = fs.readFileSync(path.join(HEX, 'chrome.css'), 'utf8');
  for (const rule of chrome.split('}').map(s => s.trim()).filter(s => s && !s.startsWith('/*') && !s.startsWith('@media')))
    assert.match(rule.replace(/\/\*[\s\S]*?\*\//g, '').trim(), /^html\[data-ms-theme="oltony-hex"\]|^}|^$/, 'every chrome rule is scoped to the theme: ' + rule.slice(0, 60));
});

// ---- the page gizmos in a stub page
function page(opts = {}) {
  const store = new Map(opts.stored || []), listeners = {}, links = [];
  const el = () => ({ addEventListener() {}, getBoundingClientRect: () => ({ left: 0, right: 600, top: 700 }), textContent: '' });
  const els = { ter: el(), uj: el(), allapot: el() };
  const de = { dataset: {} };
  const win = {
    document: { getElementById: id => els[id] || null, currentScript: null, documentElement: de,
      head: { appendChild: l => links.push(l) }, createElement: () => ({ dataset: {}, getContext: () => ctx2d(), width: 0, height: 0 }) },
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    location: { search: opts.search || '', hash: '' }, performance: { now: () => 1000 },
    addEventListener: (n, f) => { (listeners[n] = listeners[n] || []).push(f); },
    setTimeout: () => 0, clearTimeout() {}, console, Math, Map, Set, Proxy, isFinite, parseInt, Object, Array, String, Number, URL,
  };
  win.window = win; win.globalThis = win;
  const ctx = vm.createContext(win);
  for (const f of ['gizmos/hooks.js', 'gizmos/raj.js', 'themes/oltony-hex/hexkit.js', 'gizmos/hexfx.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  return { win, store, de, links, key: (k, shift) => (listeners.keydown || []).forEach(f => f({ key: k, shiftKey: !!shift, target: { tagName: 'CANVAS' } })) };
}
function space(g, now = 1000) {
  const nodes = [], ids = [];
  for (let i = 0; i < 5; i++) { const o = { id: 'id' + i, szoveg: 'egy ötlet ' + i }; ids.push(o); nodes.push({ o, p: { x: 300 + 150 * Math.cos(i), y: 250 + 120 * Math.sin(i), z: 1000, s: 1 }, r: 60, T: { szin: '#7cf5d4', szin2: '#5b3cff', energia: .6, nev: 'Ötlet ' + i, forma: 'fa', mozgas: 'lebeg' }, sz: i === 4 ? .5 : 1 }); }
  const links = [{ a: ids[0], b: ids[1], seed: .2 }, { a: ids[1], b: ids[2], seed: .7, sz: true }, { a: ids[3], b: ids[0], seed: .4 }];
  return { g, t: now / 1000, now, W: 900, H: 600, DPR: 1, nodes, links, ideas: ids, kijelolt: ids[1], hover: ids[2], lassu: false };
}

test('hook bus: both gizmos listen; Öltöny Hex is off until a person switches it on', () => {
  const p = page(), H = p.win.MindSpaceHook;
  assert.deepStrictEqual([...p.win.MindSpaceHooks.names()], ['hex', 'raj']);
  const g = ctx2d(); H.back(space(g)); H.frame(space(g));
  assert.strictEqual(g.calls, 0, 'nothing drawn while both are off');
  assert.strictEqual(H.hides('fonal'), false); assert.strictEqual(H.tint({ szin: '#ff0000', szin2: '#00ff00' }), null);
  assert.strictEqual(p.de.dataset.msTheme, undefined); assert.strictEqual(p.links.length, 0, 'no stylesheet loaded while off');

  p.key('h');
  assert.strictEqual(p.store.get('mindspace-hex'), '1'); assert.strictEqual(p.de.dataset.msTheme, 'oltony-hex');
  assert.strictEqual(p.links.length, 3, 'fonts, theme.css, chrome.css');
  assert.strictEqual(H.hides('fonal'), true); assert.strictEqual(H.hides('kijeloles'), true); assert.strictEqual(H.hides('valami'), false);
  const c = H.tint({ szin: '#ff0000', szin2: '#00ff00' }); assert.ok(Array.isArray(c) && c.length === 2 && /^#[0-9a-f]{6}$/.test(c[0]));
  for (let k = 0; k < 4; k++) { const g2 = ctx2d(); H.back(space(g2, 1000 + k * 450)); H.frame(space(g2, 1000 + k * 450)); assert.ok(g2.calls > 50); assert.deepStrictEqual([...new Set(g2.bad)], []); }
  H.event('fuzio', { a: { id: 'id0' }, b: { id: 'id1' }, o: { id: 'id4' } }); H.event('torol', { o: { id: 'id3' } });
  const g3 = ctx2d(); H.back(space(g3, 1200)); assert.deepStrictEqual(g3.bad, []);

  p.key('H', true); assert.strictEqual(p.store.get('mindspace-hex-face'), 'graphite'); assert.strictEqual(p.de.dataset.msFace, 'graphite');
  p.key('H', true); p.key('H', true); assert.strictEqual(p.store.get('mindspace-hex-face'), 'suit');
  p.key('h'); assert.strictEqual(p.de.dataset.msTheme, undefined); assert.strictEqual(H.hides('fonal'), false);
});

test('Raj wears the suit while Öltöny Hex is on, silver again when it is off', () => {
  const p = page({ stored: [['mindspace-raj', '1']] }), R = p.win.MindSpaceRaj, H = p.win.MindSpaceHook;
  p.key('h');
  const g = ctx2d(); let strokes = 0; const g2 = new Proxy(g, { get: (o, k) => (k === 'stroke' ? () => { strokes++; } : o[k]), set: (o, k, v) => { o[k] = v; return true; } });
  for (let k = 0; k < 6; k++) H.frame(space(g2, 1000 + k * 16));
  assert.ok(R.stats().specks > 0); assert.ok(strokes > 50, 'specks are drawn as data dashes'); assert.deepStrictEqual(g.bad, []);
  assert.strictEqual(R.skin(null), null); p.key('h');
  assert.strictEqual(p.win.MindSpaceHex.isOn(), false);
});

test('?hex in the address switches it on; it is remembered per face', () => {
  const p = page({ search: '?hex', stored: [['mindspace-hex-face', 'crt']] });
  assert.strictEqual(p.win.MindSpaceHex.isOn(), true); assert.strictEqual(p.win.MindSpaceHex.face(), 'crt');
  assert.strictEqual(p.de.dataset.msFace, 'crt');
});
