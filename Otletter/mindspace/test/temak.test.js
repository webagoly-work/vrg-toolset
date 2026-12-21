// MindSpace · gizmos/temak.js in a stand-in page: Shift+T cycles the themes as a person's act, H's switch follows
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const SW = require('../features/switches.js');

function page() {
  const keys = [], status = { textContent: '' }, html = { dataset: {} };
  const el = () => ({ style: {}, dataset: {}, children: [], appendChild() {}, setAttribute() {}, remove() {}, after() {}, append() {} });
  const document = { documentElement: html, currentScript: null, head: { appendChild(l) { if (l.onload) setTimeout(l.onload); } },
    getElementById: id => (id === 'allapot' ? status : null), createElement: el };
  const switches = SW.createSwitches(null);
  const ctx = { console, setTimeout, clearTimeout, URL, document, Promise,
    fetch: () => Promise.reject(new Error('no themes in the test')),          // Aurora fails to load: the choice still moves
    addEventListener: (type, fn) => { if (type === 'keydown') keys.push(fn); } };
  ctx.window = ctx; ctx.MindSpace = { switches };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'gizmos', 'temak.js'), 'utf8'), ctx, { filename: 'temak.js' });
  const press = (code, mods = {}, target = { tagName: 'CANVAS' }) => {
    let prevented = false;
    for (const fn of keys) fn(Object.assign({ code, key: code.slice(3), target, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, repeat: false, preventDefault() { prevented = true; } }, mods));
    return prevented;
  };
  return { switches, press, status, console: ctx.console };
}

test('Shift+T walks Original → Aurora → Öltöny Hex → Original, and H\'s switch follows', () => {
  const { switches: S, press, status } = page(), warn = console.warn; console.warn = () => {};
  try {
    assert.strictEqual(S.value('theme'), 'original');
    assert.strictEqual(press('KeyT', { shiftKey: true }), true);
    assert.strictEqual(S.value('theme'), 'aurora'); assert.strictEqual(S.isOn('gizmo.hex'), false);
    assert.match(status.textContent, /Téma: Aurora/);
    press('KeyT', { shiftKey: true });
    assert.strictEqual(S.value('theme'), 'oltony-hex'); assert.strictEqual(S.isOn('gizmo.hex'), true, 'the Hex add-on is the same choice');
    press('KeyT', { shiftKey: true });
    assert.strictEqual(S.value('theme'), 'original'); assert.strictEqual(S.isOn('gizmo.hex'), false);
  } finally { console.warn = warn; }
});

test('only a deliberate Shift+T counts: not t, not with Ctrl/Alt/Meta, not held down, not while typing', () => {
  const { switches: S, press } = page();
  press('KeyT');
  press('KeyT', { shiftKey: true, ctrlKey: true });
  press('KeyT', { shiftKey: true, altKey: true });
  press('KeyT', { shiftKey: true, metaKey: true });
  press('KeyT', { shiftKey: true, repeat: true });
  press('KeyT', { shiftKey: true }, { tagName: 'INPUT' });
  press('KeyT', { shiftKey: true }, { tagName: 'TEXTAREA' });
  press('KeyT', { shiftKey: true }, { tagName: 'DIV', isContentEditable: true });
  press('KeyH', { shiftKey: true });
  assert.strictEqual(S.value('theme'), 'original');
});
