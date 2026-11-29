// WP-66: two small fixes of the Asztal (2026-11-29).
//  - a window's × next to the two split buttons: closes the whole group, every tab in it (layout.js close-group);
//  - VRG Mobile's Megjelenés on the Asztal: the phone's palettes (page/palettes.js, generated from the phone's Kotlin by
//    tools/phone-palettes.js, in kit-core Look.PALETTES order) as ui.palette, and its UI size as ui.scale (main zooms the frame
//    and the in-shell views, layout.bounds scales the frame's CSS-pixel rects back to window pixels).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os');
const base = path.join(os.tmpdir(), 'VRG');
fs.mkdirSync(base, { recursive: true });
const HOME = fs.mkdtempSync(path.join(base, 'desk-test-'));
process.env.VRG_DESK_HOME = HOME;
test.after(() => fs.rmSync(HOME, { recursive: true, force: true }));

const DASH = path.resolve(__dirname, '..');
const REPO = path.resolve(DASH, '..');
const L = require('../shell/lib/layout.js');
const settings = require('../shell/lib/settings.js');
const { createViews } = require('../shell/lib/views.js');
const gen = require('../tools/phone-palettes.js');
const PALETTES = require('../page/palettes.js');
const src = f => fs.readFileSync(path.join(DASH, f), 'utf8');

// ---------------------------------------------------------------- the window's ×
test('close-group: the × sits after the two split buttons and closes every tab of its group', () => {
  const s = src('page/layout.js');
  const at = n => s.indexOf("'data-role': '" + n + "'");
  assert.ok(at('split-h') > 0 && at('split-v') > at('split-h') && at('close-group') > at('split-v'), 'order: | — ×');
  assert.match(s, /strip\.append\(sh, sv, sx\)/);
  assert.match(s, /for \(const p of node\.items\) t = lib\.close\(t, p\.id\)/);
  // what the handler does, on the real layout lib: a two-tab group beside the home closes as one, the split collapses
  const P = (id, kind) => ({ id, kind, state: {} });
  const tree = { v: 1, root: { dir: 'h', ratio: 0.5, a: { active: 0, items: [P('home', 'home')] }, b: { active: 1, items: [P('t1', 'term'), P('n1', 'note')] } } };
  let t = tree;
  for (const p of tree.root.b.items) t = L.close(t, p.id);
  assert.deepEqual(L.panes(t).map(p => p.id), ['home']);
  assert.equal(t.root.a, undefined, 'no split left');
  // the last window: closing it leaves one empty panel, as a tab's × does
  let u = t;
  for (const p of t.root.items) u = L.close(u, p.id);
  assert.deepEqual(L.panes(u).map(p => p.kind), ['empty']);
});

test('close-group: styled like the other close buttons (red on hover) in Mélyvíz and Fényjel', () => {
  assert.match(src('page/vrg-desktop.html'), /\[data-role="close-group"\]:hover \{ color: var\(--mv-crit\); \}/);
  assert.match(src('page/fenyjel-chrome.css'), /\[data-role="close-group"\]:hover \{[^}]*--fj-crit/);
});

// ---------------------------------------------------------------- the phone's palettes
test('palettes.js is what the phone sources give (tools/phone-palettes.js --check)', () => {
  assert.equal(fs.readFileSync(gen.OUT, 'utf8'), gen.generate());
});

test('palettes: the ids and order of kit-core Look.PALETTES, the phone names, a look and a swatch each', () => {
  const prefs = fs.readFileSync(path.join(REPO, 'Mobile', 'android', 'kit-core', 'src', 'main', 'kotlin', 'hu', 'vrg', 'mobile', 'core', 'ShellPrefs.kt'), 'utf8');
  const own = [.../val PALETTES\s*=\s*listOf\(([^)]*)\)/.exec(prefs)[1].matchAll(/"([^"]+)"/g)].map(m => m[1]);
  const kit = fs.readFileSync(path.join(REPO, 'Mobile', 'android', 'kit-core', 'src', 'main', 'kotlin', 'hu', 'vrg', 'mobile', 'core', 'KitTokens.kt'), 'utf8');
  const kitIds = [...kit.matchAll(/Triple\("theme-[\w-]+\.css", "([\w-]+)"/g)].map(m => m[1]);
  assert.deepEqual(PALETTES.map(p => p.id), own.concat(kitIds));
  assert.equal(PALETTES.length, 13);
  const by = Object.fromEntries(PALETTES.map(p => [p.id, p]));
  assert.equal(by.arok.name, 'Mélytengeri árok (OLED)');
  assert.equal(by['kit-papir'].name, 'Papír');
  // two phone palettes are whole Asztal looks; the Asztal's own Mélyvíz keeps its colours
  assert.equal(by.fenyjel.look, 'fenyjel'); assert.equal(by.fenyjel.tokens, null);
  assert.equal(by['kit-grafit'].look, 'grafit'); assert.equal(by['kit-grafit'].tokens, null);
  assert.equal(by.melyviz.look, 'melyviz'); assert.equal(by.melyviz.tokens, null);
  for (const p of PALETTES) {
    assert.ok(['melyviz', 'grafit', 'fenyjel'].includes(p.look), p.id);
    assert.equal(p.swatch.length, 3);
    for (const c of p.swatch) assert.match(c, /^#[0-9a-f]{6}$/, p.id);
  }
  assert.equal(by.sekely.light, true); assert.equal(by['kit-papir'].light, true); assert.equal(by.korall.light, false);
});

test('palettes: the recolouring ones set every --mv-* colour token the frame reads, from the phone colours', () => {
  const css = fs.readFileSync(path.join(REPO, 'shared', 'melyviz.css'), 'utf8');
  const root = /--mv-bg:[\s\S]*?--mv-crit:[^;]+;/.exec(css)[0];
  const colourTokens = [...root.matchAll(/(--mv-[\w-]+):/g)].map(m => m[1]);
  for (const p of PALETTES.filter(x => x.tokens)) {
    assert.deepEqual(Object.keys(p.tokens).sort(), colourTokens.slice().sort(), p.id);
    for (const v of Object.values(p.tokens)) assert.match(v, /^(#[0-9a-f]{6}|rgba\(\d+, \d+, \d+, [\d.]+\))$/, p.id);
  }
  const korall = PALETTES.find(p => p.id === 'korall');
  assert.equal(korall.tokens['--mv-bg'], '#140a0d');                     // abyss = Color(0xFF140A0D) in Melyviz.kt
  assert.equal(korall.tokens['--mv-accent'], '#ff8a6b');                 // glow
  assert.equal(korall.tokens['--mv-accent-soft'], 'rgba(255, 138, 107, 0.14)');
  assert.equal(PALETTES.find(p => p.id === 'sui').tokens['--mv-warm'], '#e8a04a');   // SUI's own activity colour, not sand
});

test('desk.js: the Beállítások sheet lists the palettes and the size; the ◐ keeps the palette in step with the look', () => {
  const s = src('page/desk.js');
  assert.match(s, /sheet\('Beállítások', 'Settings', \[lookSection\(\),/);
  assert.match(s, /'Megjelenés — paletta'/);
  assert.match(s, /'Kezelőfelület mérete'/);
  assert.match(s, /type: 'range', min: '0\.8', max: '1\.3'/);
  assert.match(s, /applyLook\(v === 'toggle' \? nextLook\(S\.look\) : v\); applyPalette\(OWN_PALETTE\[S\.look\]\)/);
  assert.match(s, /const pr = await setting\('ui\.palette'\); applyPalette\(pr && pr\.v\)/);
  const html = src('page/vrg-desktop.html');
  assert.ok(html.indexOf('src="palettes.js"') > 0 && html.indexOf('src="palettes.js"') < html.indexOf('src="desk.js"'), 'palettes.js loads before desk.js');
});

// ---------------------------------------------------------------- settings
test('settings: ui.palette takes a phone id or null, ui.scale 0.8 … 1.3 (default 1)', () => {
  assert.equal(settings.get('ui.palette'), null);
  assert.equal(settings.get('ui.scale'), 1);
  for (const id of ['korall', 'kit-papir', 'fenyjel', null]) { settings.set('ui.palette', id); assert.equal(settings.get('ui.palette'), id); }
  for (const bad of ['nope', 'Korall', 3, '']) assert.throws(() => settings.set('ui.palette', bad), /bad value/);
  for (const v of [0.8, 1.15, 1.3]) { settings.set('ui.scale', v); assert.equal(settings.get('ui.scale'), v); }
  for (const bad of [0.79, 1.31, '1', NaN, null]) assert.throws(() => settings.set('ui.scale', bad), /bad value/);
  settings.set('ui.scale', 1);
});

// ---------------------------------------------------------------- the size: views and main
function fakes() {
  class View {
    constructor(o) { this.o = o; this.zoom = 1; this.loads = []; const self = this;
      this.webContents = { setWindowOpenHandler() {}, on: (ev, cb) => { if (ev === 'did-finish-load') self.loads.push(cb); }, loadFile() {}, loadURL: () => Promise.resolve(),
        session: { setPermissionRequestHandler() {} }, isDestroyed: () => false, close() {}, setZoomFactor: f => { self.zoom = f; } }; }
    setBounds() {} setVisible() {}
  }
  const win = { isDestroyed: () => false, contentView: { addChildView() {}, removeChildView() {} } };
  return { View, win };
}
test('views: the home view and the in-shell apps take ui.scale at creation, on every load and on rescale(); web tabs keep theirs', () => {
  const f = fakes();
  let scale = 1.2;
  const v = createViews({ WebContentsView: f.View, win: f.win, preload: 'P.js', homePage: 'H.html', scale: () => scale });
  const home = v.createLocal('home'), app = v.createApp('app:kisokos', 'vrg-app://kisokos/').view, web = v.createWeb({}).view;
  assert.equal(home.zoom, 1.2); assert.equal(app.zoom, 1.2); assert.equal(web.zoom, 1);
  scale = 0.9; v.rescale();
  assert.equal(home.zoom, 0.9); assert.equal(app.zoom, 0.9); assert.equal(web.zoom, 1);
  home.zoom = 1; scale = 1.1; home.loads.forEach(cb => cb());          // a reload: Chromium may hand back its per-origin zoom
  assert.equal(home.zoom, 1.1);
  // no scale given (the older callers): 1
  const g = fakes(), w = createViews({ WebContentsView: g.View, win: g.win, preload: 'P.js', homePage: 'H.html' });
  assert.equal(w.createLocal('home').zoom, 1);
});

test('main: ui.scale zooms the frame and the views; layout.bounds multiplies the rect by the frame zoom before placing a view', () => {
  const s = src('shell/main.js');
  assert.match(s, /createViews\(\{[^}]*scale: uiScale \}\)/);
  assert.match(s, /win\.webContents\.on\('did-finish-load', \(\) => applyScale\(\)\)/);
  assert.match(s, /if \(k === 'ui\.scale'\) applyScale\(\);/);
  assert.match(s, /async \(\{ viewId, rect: css \}\) => \{\n  const rect = zoomed\(css, frameZoom\(\)\);/);
  // the same arithmetic as main's zoomed()
  const zoomed = eval('(' + /const zoomed = (\(r, z\) => [^\n]+);/.exec(s)[1] + ')');
  assert.deepEqual(zoomed({ x: 10, y: 20, w: 300, h: 200 }, 1.25), { x: 13, y: 25, w: 375, h: 250 });
  const r = { x: 1, y: 2, w: 3, h: 4 };
  assert.equal(zoomed(r, 1), r);
});
