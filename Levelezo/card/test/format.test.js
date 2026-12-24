'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const F = require('../format.js');

const dir = path.join(__dirname, '..', 'examples');
const good = () => JSON.parse(fs.readFileSync(path.join(dir, 'holiday.card.json'), 'utf8'));
const errs = mutate => { const c = good(); mutate(c); return F.validate(c).errors.join('\n'); };

test('every example card is valid', () => {
  for (const f of fs.readdirSync(dir)) assert.deepStrictEqual(F.parse(fs.readFileSync(path.join(dir, f), 'utf8')).errors, [], f);
});
test('a foreign format or version is refused', () => {
  assert.match(errs(c => { c.format = 'vplan'; }), /format/);
  assert.match(errs(c => { c.version = 2; }), /version/);
});
test('unknown keys, bad date, accent, style and id are refused', () => {
  assert.match(errs(c => { c.extra = 1; }), /extra: unknown/);
  assert.match(errs(c => { c.date = '2026-02-30'; }), /date/);
  assert.match(errs(c => { c.accent = 'red'; }), /accent/);
  assert.match(errs(c => { c.style = 'neon'; }), /style/);
  assert.match(errs(c => { c.id = '../x'; }), /id/);
});
test('terminal escapes and bidi overrides never pass', () => {
  assert.match(errs(c => { c.front.lines[0] = 'a\u001b[2Jb'; }), /control/);
  assert.match(errs(c => { c.from = 'x\u202ey'; }), /control/);
  assert.match(errs(c => { c.front.links[0].url = 'https://a.example/\u0007'; }), /control/);
});
test('only web and mail links', () => {
  for (const url of ['javascript:alert(1)', 'file:///etc/passwd', 'https://user:pw@example.com', 'data:text/html,x'])
    assert.match(errs(c => { c.front.links[0].url = url; }), /url/, url);
  assert.strictEqual(errs(c => { c.front.links[0].url = 'mailto:a@example.com'; }), '');
});
test('limits, empty front, optional back', () => {
  assert.match(errs(c => { c.front.lines = []; }), /front\.lines/);
  assert.match(errs(c => { c.front.lines = Array(41).fill('x'); }), /more than/);
  assert.strictEqual(errs(c => { delete c.back; delete c.front.links; }), '');
  assert.match(F.parse('{').errors[0], /not JSON/);
  assert.match(F.parse(' '.repeat(40000)).errors[0], /larger/);
});
