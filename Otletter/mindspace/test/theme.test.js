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
