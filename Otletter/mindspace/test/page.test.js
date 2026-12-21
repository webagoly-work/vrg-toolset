// MindSpace · the page and its add-ons keep the Original rule: with every switch off, nothing visible changes.
// node --test "Otletter/mindspace/test/*.test.js"
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(DIR, 'mindspace.html'), 'utf8');
const LEGACY = fs.readFileSync(path.join(DIR, '..', 'legacy', 'otletter.html'), 'utf8');
const read = p => fs.readFileSync(path.join(DIR, p), 'utf8');

test('every script the page loads stays inside Otletter/ and the layers load in order', () => {
  const src = [...HTML.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  for (const s of src) {
    const abs = path.resolve(DIR, s);
    assert.ok(abs.startsWith(path.resolve(DIR, '..')), s + ' leaves Otletter/');
    assert.ok(fs.existsSync(abs), s + ' is missing');
  }
  const at = s => src.indexOf(s);
  assert.ok(at('features/switches.js') < at('gizmos/hooks.js'), 'the switches before the hook bus');
  assert.ok(at('gizmos/app-shim.js') < at('../app/js/draw-kit.js') && at('../app/js/draw-kit.js') < at('nodes/bodies-filetype.js'));
  assert.ok(at('gizmos/hooks.js') < at('gizmos/raj.js') && at('gizmos/hooks.js') < at('gizmos/fajlok.js'));
});

test('the page differs from the source only by name, storage keys and invisible hooks', () => {
  const strip = s => s
    .replace(/<script src="[^"]+"><\/script>\n?/g, '').replace(/<!-- MindSpace[^>]*-->\n?/g, '')
    .replace(/\/\* MindSpace: a read-only bridge[^\n]*\n[^\n]*\n/, '')
    .replace(/MindSpace|Ötlettér/g, 'X').replace(/mindspace-hang|otletter-hang/g, 'K-hang').replace(/'mindspace'|'otletter'/g, "'K'");
  const page = strip(HTML), src = strip(LEGACY);
  // what is left: lines that carry the name (X), the hook calls (each guarded, so a missing add-on changes nothing)
  // and the file field kept on save; the bus's back / hides / tint / place calls (HK, HP) and the tinted colours (c1, c2)
  const added = page.split('\n').filter(l => !src.includes(l));
  assert.ok(added.length < 32, added.length + ' changed lines');
  for (const l of added) assert.match(l, /XHook|hookEv|fajl|\bX\b|X-|Xbe|<!--|^\s*$|let kesz|if\(!kesz\)|\bH[KP]&&H[KP]\.(back|hides|tint|place)|HK&&HK\.hides|TC\?TC\[|,c2,kiem/, 'unexpected change: ' + l.slice(0, 120));
});

// a little browser: enough DOM for fajlok.js to run
function browser() {
  const store = new Map(), listeners = {}, els = {};
  const el = (tag = 'div') => ({ tagName: tag.toUpperCase(), style: {}, dataset: {}, children: [], classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, appendChild(c) { this.children.push(c); return c; }, insertBefore(c) { this.children.push(c); return c; },
    remove() {}, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, focus() {}, replaceChildren() {} });
  const header = el('div'), dock = el('form');
  els.dob = Object.assign(el('button'), { parentNode: dock });
  const win = {
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    document: { createElement: el, head: el(), body: el(), getElementById: id => els[id] || null, querySelector: q => (q === 'header .hg' ? header : null) },
    addEventListener: (n, f) => (listeners[n] = listeners[n] || []).push(f), setTimeout: f => f(), Map, Set, Math, Array, Object, JSON, Promise, String, Error, isFinite,
  };
  win.window = win; win.globalThis = win;
  const ctx = vm.createContext(win);
  for (const f of ['features/switches.js', 'gizmos/hooks.js', 'nodes/filetypes.js', 'features/files-core.js', 'gizmos/app-shim.js']) vm.runInContext(read(f), ctx, { filename: f });
  // the draw kit stands in as a recorder; the bodies register into the shim
  const drawn = [];
  win.OtletterApp.draw = { rnd: () => Math.random, g: null, A: 1 };
  for (const id of win.MindSpaceFiletypes.bodies()) win.OtletterApp.bodies.register(id, { draw: () => drawn.push(id) });
  vm.runInContext(read('gizmos/fajlok.js'), ctx, { filename: 'fajlok.js' });
  return { win, store, drawn, header, dock, key: e => (listeners.keydown || []).forEach(f => f(Object.assign({ preventDefault() {} }, e))), listeners };
}

test('with every switch off, a file idea is drawn by the source; a person turns its body on', () => {
  const B = browser(), S = B.win.MindSpace.switches, H = B.win.MindSpaceHook;
  const o = { id: 'f1', fajl: { nev: 'terv.pdf', ext: 'pdf', kat: 'document' } };
  assert.strictEqual(H.body(o, {}, 50, 0, {}, 1), false, 'off: the source draws');
  assert.strictEqual(S.set('files.nodes', true).ok, false, 'code cannot turn the frontend on');
  assert.strictEqual(H.body(o, {}, 50, 0, {}, 1), false);
  assert.strictEqual(S.set('files.nodes', true, { by: 'person' }).ok, true);
  assert.strictEqual(H.body(o, {}, 50, 0, {}, 1), true);
  assert.deepStrictEqual(B.drawn, ['ft-kodex']);
  assert.strictEqual(H.body({ id: 'x' }, {}, 50, 0, {}, 1), false, 'an idea without a file keeps its own body');
  S.set('files.classify', false, { by: 'person' });
  assert.strictEqual(H.body(o, {}, 50, 0, {}, 1), false, 'the expression shows only while its backend runs');
});

test('the export button exists only while a person keeps it on; a drop is the source\'s while the dropzone is off', () => {
  const B = browser(), S = B.win.MindSpace.switches;
  assert.strictEqual(B.header.children.length, 0);
  S.set('files.exportMenu', true, { by: 'person' });
  assert.strictEqual(B.header.children.length, 1);
  let prevented = false;
  const ev = { dataTransfer: { types: ['Files'], files: [] }, preventDefault: () => (prevented = true) };
  B.listeners.drop.forEach(f => f(ev));
  assert.strictEqual(prevented, false, 'off: the browser does what the source page does');
  S.set('files.dropzone', true, { by: 'person' });
  B.listeners.drop.forEach(f => f(ev));
  assert.strictEqual(prevented, true);
});

test('the rule holds over the whole switch list', () => {
  const SW = require('../features/switches.js');
  assert.deepStrictEqual(SW.audit(), []);
  for (const f of SW.FEATURES) {
    assert.ok(f.leiras, f.id + ' has a Hungarian description');
    if (f.layer === 'frontend' && f.kind !== 'choice') assert.notStrictEqual(f.default, true, f.id);
  }
});

test('the pick-files button sits in the dock only while a person keeps it on, and only with the import backend', () => {
  const B = browser(), S = B.win.MindSpace.switches;
  assert.strictEqual(B.dock.children.length, 0, 'off: the dock is the source one');
  assert.strictEqual(S.set('files.picker', true).ok, false, 'code cannot add it');
  S.set('files.picker', true, { by: 'person' });
  assert.deepStrictEqual(B.dock.children.map(c => c.id), ['msValaszt']);
  assert.strictEqual(B.dock.children[0].textContent, 'Fájlok…');
  S.set('files.import', false, { by: 'person' });
  assert.strictEqual(S.isOn('files.picker'), false, 'without its backend the button does not show');
});
