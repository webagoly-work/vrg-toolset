// MindSpace · the Original theme: its observed tokens really are in the source page, and theme.css is current.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const HERE = path.join(__dirname, '..');
const SOURCE = fs.readFileSync(path.join(HERE, '..', 'legacy', 'otletter.html'), 'utf8');
const OURS = fs.readFileSync(path.join(HERE, 'mindspace.html'), 'utf8');
const theme = JSON.parse(fs.readFileSync(path.join(HERE, 'themes', 'original', 'theme.json'), 'utf8'));
const { css } = require('../tools/build-theme.js');

const norm = s => String(s).toLowerCase().replace(/\s+/g, '');

test('theme.json is a mindspace-theme v1 named Original and is the default', () => {
  assert.strictEqual(theme.format, 'mindspace-theme');
  assert.strictEqual(theme.version, 1);
  assert.strictEqual(theme.id, 'original');
  assert.strictEqual(theme.default, true);
  for (const [g, items] of Object.entries(theme.tokens)) for (const [k, t] of Object.entries(items)) assert.ok(t.o === 'o' || t.o === 'd', `${g}.${k} says where it comes from`);
});

test('every observed colour, gradient and palette value is written in the source page', () => {
  const src = norm(SOURCE);
  for (const group of ['color', 'gradient']) for (const [k, t] of Object.entries(theme.tokens[group])) {
    if (t.o !== 'o' || k === 'disabled-alpha') continue;
    assert.ok(src.includes(norm(t.v)), `${group}.${k} ${t.v} is not in the source`);
  }
  for (const [k, t] of Object.entries(theme.tokens.palette)) {
    if (t.o !== 'o') continue;
    for (const v of t.v.flat()) assert.ok(src.includes(norm(v)), `palette.${k} ${v} is not in the source`);
  }
});

test('the source :root variables and the theme agree', () => {
  const root = SOURCE.match(/:root\{([^}]*)\}/)[1];
  for (const [, name, value] of root.matchAll(/--([a-z]+):([^;]+)/g)) {
    assert.ok(theme.tokens.color[name], `--${name} has a token`);
    assert.strictEqual(norm(theme.tokens.color[name].v), norm(value), `--${name}`);
  }
});

test('the MindSpace page still carries the source look (same CSS as the original, only the name differs)', () => {
  const styles = s => [...s.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
  assert.strictEqual(styles(OURS), styles(SOURCE));
});

test('theme.css is generated from theme.json and current (run tools/build-theme.js)', () => {
  const file = fs.readFileSync(path.join(HERE, 'themes', 'original', 'theme.css'), 'utf8');
  assert.strictEqual(file, css(theme));
  for (const k of ['bg', 'ink', 'dim', 'acc', 'glass', 'line']) assert.match(file, new RegExp(`--${k}: var\\(--ms-color-${k}\\)`));
});

// ---- every other theme: a person's choice, built on the Original, scoped so it changes nothing until chosen
const { resolve, read, canvasFilter } = require('../tools/build-theme.js');
const SW = require('../features/switches.js');
const others = fs.readdirSync(path.join(HERE, 'themes')).filter(d => d !== 'original' && fs.existsSync(path.join(HERE, 'themes', d, 'theme.json')));
// the themes built on the Original (extends); one with its own add-on and its own tests (Öltöny Hex: hex.test.js) is only
// held to being a choice
const derived = others.filter(id => read(id).extends);

test('the theme choice lists exactly the theme folders, the Original first', () => {
  const sw = SW.createSwitches(null), f = sw.list().find(x => x.id === 'theme');
  assert.deepStrictEqual(f.choices, ['original', ...others.sort()]);
  for (const id of f.choices) assert.ok(f.names && f.names[id], id + ' has a name on the switchboard');
  assert.ok(others.length >= 1, 'a second theme exists');
});

for (const id of derived) test(`theme ${id}: derived from the Original, scoped, and its theme.css is current`, () => {
  const t = read(id), full = resolve(t);
  assert.strictEqual(t.format, 'mindspace-theme'); assert.strictEqual(t.version, 1); assert.strictEqual(t.id, id);
  assert.strictEqual(t.default, false, 'only the Original is the default');
  assert.strictEqual(t.extends, 'original');
  for (const [g, items] of Object.entries(t.tokens)) for (const [k, tok] of Object.entries(items)) {
    assert.strictEqual(tok.o, 'd', `${id} ${g}.${k} is derived, never claimed as observed`);
    assert.ok(theme.tokens[g] && theme.tokens[g][k], `${id} ${g}.${k} overrides a token the Original has`);
  }
  for (const g of Object.keys(theme.tokens)) assert.deepStrictEqual(Object.keys(full.tokens[g]).sort(), Object.keys(theme.tokens[g]).sort(), `${id} ${g}: the full token set`);
  const file = fs.readFileSync(path.join(HERE, 'themes', id, 'theme.css'), 'utf8');
  assert.strictEqual(file, css(t), 'run tools/build-theme.js');
  const scope = `html[data-ms-theme="${id}"]`;
  for (const rule of file.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(s => s.trim()).filter(Boolean)) {
    const sel = rule.slice(0, rule.indexOf('{')).trim();
    for (const s of sel.split(',').map(x => x.trim())) assert.ok(s.startsWith(scope) || s === `:root[data-ms-theme="${id}"]`, `${id}: unscoped selector "${s}"`);
  }
  if (t.canvas) assert.match(file, new RegExp(`--ms-canvas-filter: ${canvasFilter(t.canvas).replace(/[()]/g, '\\$&')};`));
  for (const r of t.rules || []) assert.doesNotMatch(r.css, /#[0-9a-f]{3,6}\b/i, `${id} ${r.sel}: rules use tokens, not literal hex colours`);
});

test('a theme cannot be chosen by code, and a reset goes back to the Original', () => {
  const sw = SW.createSwitches(null);
  assert.strictEqual(sw.set('theme', derived[0]).ok, false);
  assert.strictEqual(sw.set('theme', derived[0], { by: 'person' }).ok, true);
  assert.strictEqual(sw.value('theme'), derived[0]);
  sw.reset(); assert.strictEqual(sw.value('theme'), 'original');
});
