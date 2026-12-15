// WP-61b (Dev Night 2026-12-15, Iris): the Talca (dock) shows each program with its VRG Mobile icon and one word.
// page/talca-icons.data.js must be the generated copy of Mobile's FeatureIcons.kt; page/talca-icons.js maps the real catalog
// (launcher/vrg-catalog.json) onto it and onto the real glyph set (shared/fenyjel/icons.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const DASH = path.join(__dirname, '..');
const REPO = path.join(DASH, '..');
const gen = require(path.join(DASH, 'tools', 'talca-icons.js'));
const data = require(path.join(DASH, 'page', 'talca-icons.data.js'));
const T = require(path.join(DASH, 'page', 'talca-icons.js'));
const icons = require(path.join(REPO, 'shared', 'fenyjel', 'icons.js'));
const catalog = JSON.parse(fs.readFileSync(path.join(REPO, 'launcher', 'vrg-catalog.json'), 'utf8'));
const item = id => { const it = catalog.items.find(x => x.id === id); return it && { id: it.id, hu: it.title.hu, group: it.group }; };

test('the generated data is current with FeatureIcons.kt (one source, no hand copy)', () => {
  assert.equal(fs.readFileSync(gen.OUT, 'utf8'), gen.build(), 'run: node Dashboard/tools/talca-icons.js');
  assert.equal(data.format, 'vrg-talca-icons');
  assert.equal(data.version, 1);
  const kt = fs.readFileSync(gen.SRC, 'utf8');
  for (const [f, g] of Object.entries(data.byFeature)) assert.ok(kt.includes('"' + f + '" to "' + g + '"'), f);
  assert.ok(Object.keys(data.byFeature).length >= 40, 'BY_FEATURE parsed whole');
});

test('every Mobile glyph exists in the Fényjel set', () => {
  for (const [f, g] of Object.entries(data.byFeature)) assert.ok(icons.ICONS[g], f + ': glyph ' + g);
});

test('the aliases point from real catalog ids to real Mobile features', () => {
  for (const [id, f] of Object.entries(T.ALIAS)) {
    assert.ok(item(id), 'ALIAS names ' + id + ', which is not in the catalog');
    assert.ok(data.byFeature[f], id + ' → ' + f + ' is not a Mobile feature');
    assert.ok(!data.byFeature[id], id + ' is a Mobile id itself; the alias would hide it');
  }
});

test('a program takes the icon Mobile gives it, by catalogue id', () => {
  assert.deepEqual(T.iconOf(item('planner')), { glyph: 'planner', family: 'plan', feature: 'planner' });
  assert.deepEqual(T.iconOf(item('inventory')), { glyph: 'inventory', family: 'stock', feature: 'inventory' });
  assert.equal(T.iconOf(item('workflow-kit')).glyph, data.byFeature.workflow);
  assert.equal(T.iconOf(item('sketcher')).glyph, data.byFeature.sketch);
  assert.equal(T.iconOf(item('codecity')).glyph, data.byFeature.city);
  assert.ok(T.svgOf(item('planner')).startsWith('<svg class="fj-ic" data-icon="planner"'));
});

test('a program Mobile has no icon for gets none (it keeps its current glyph)', () => {
  assert.equal(T.iconOf(item('valena')), null);
  assert.equal(T.iconOf({ id: 'no-such-thing' }), null);
  assert.equal(T.svgOf({ id: 'no-such-thing' }), '');
  assert.equal(T.iconOf(null), null);
});

test('a window shows its app\'s icon, or its pane kind\'s', () => {
  assert.equal(T.iconOf({ kind: 'web' }).glyph, 'web');
  assert.equal(T.iconOf({ kind: 'term' }), null);
  assert.equal(T.iconOf({ kind: 'app', id: 'planner' }).glyph, 'planner');
  assert.equal(T.iconOf({ kind: 'app' }), null);
});

test('the title is one whole word, without the brand', () => {
  assert.equal(T.wordOf(item('planner')), 'Planner');
  assert.equal(T.wordOf(item('sketcher')), 'Sketcher');
  assert.equal(T.wordOf(item('inventory')), 'Készlet');
  assert.equal(T.wordOf(item('codecity')), 'Kódváros');
  assert.equal(T.wordOf(item('calc-panel')), 'Panel');
  assert.equal(T.wordOf(item('workflow-kit')), 'Workflow');
  assert.equal(T.wordOf({ id: 'x', hu: 'Egy két három' }), 'Egy');
  // never cut mid-word: the word is a whole word of the title, or the Asztal's curated word for that id
  const home = require(path.join(DASH, 'page', 'fenyjel-home.js'));
  for (const it of catalog.items) {
    const w = T.wordOf(item(it.id));
    const whole = it.title.hu.split(/\s+/).includes(w) || (home.GLYPHS[it.id] && home.GLYPHS[it.id][2] === w);
    assert.ok(whole, it.id + ': "' + w + '" is not a whole word of "' + it.title.hu + '"');
  }
});

test('the page loads the data before the mapper, and both after the Fényjel icons and before desk.js', () => {
  const html = fs.readFileSync(path.join(DASH, 'page', 'vrg-desktop.html'), 'utf8');
  const i = f => html.indexOf('<script src="' + f + '"></script>');
  assert.ok(i('talca-icons.data.js') > 0, 'talca-icons.data.js loaded');
  assert.ok(i('../../shared/fenyjel/icons.js') < i('talca-icons.data.js'));
  assert.ok(i('fenyjel-home.js') < i('talca-icons.js'));
  assert.ok(i('talca-icons.data.js') < i('talca-icons.js') && i('talca-icons.js') < i('desk.js'));
});
