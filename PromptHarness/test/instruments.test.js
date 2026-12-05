// instruments.test.js — the Műszerfal (instruments.js): every section has an instrument, a family hue and a "how to use it" line, every
// glyph it names exists in the Fényjel set, the hosts load it before cockpit.js, and it keeps the frame page's rules.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const C = require('../catalog.js');
const FJ = require('../../shared/fenyjel/icons.js');
const I = require('../instruments.js').VRGKokpitInst;
const HERE = path.join(__dirname, '..'), REPO = path.join(HERE, '..');

test('every section and the attachments have an instrument, a Fényjel family hue and a how-to line', () => {
  for (const s of [...C.SECTIONS, { id: 'att' }]) {
    if (s.id !== 'att') assert.ok(I.INST[s.id], 'instrument for ' + s.id);
    assert.ok(FJ.FAMILIES[I.HUE[s.id]] && I.HUE[s.id] !== 'ui', 'family hue for ' + s.id);
    assert.ok(typeof I.HOW[s.id] === 'string' && I.HOW[s.id].length > 30, 'how-to for ' + s.id);
  }
});

test('neighbouring modules never share a hue, so the categories read apart', () => {
  const order = [...C.SECTIONS.filter(s => s.group === 'general').map(s => s.id), 'att', ...C.SECTIONS.filter(s => s.group === 'flow').map(s => s.id)];
  for (let i = 1; i < order.length; i++) assert.notEqual(I.HUE[order[i]], I.HUE[order[i - 1]], order[i - 1] + ' / ' + order[i]);
});

test('every glyph it names is a real Fényjel icon, and every glyph key is a real option', () => {
  const ids = new Set(C.SECTIONS.flatMap(s => s.options.map(o => o.id)));
  for (const [k, g] of Object.entries(I.GLYPH)) {
    assert.ok(FJ.ICONS[g], k + ' → ' + g);
    if (!k.startsWith('att.')) assert.ok(ids.has(k), 'option ' + k);
  }
  for (const s of C.SECTIONS.filter(s => ['task', 'role'].includes(s.id))) for (const o of s.options) assert.ok(I.GLYPH[o.id], 'a single pick shows a glyph: ' + o.id);
});

test('the hosts load instruments.js after the engine and before cockpit.js; both servers serve it', () => {
  const pages = { 'PromptHarness/index.html': 'instruments.js', 'Dashboard/page/vrg-desktop.html': 'PromptHarness/instruments.js', 'Vezerlomezo/index.html': '/instruments.js' };
  for (const [p, src] of Object.entries(pages)) {
    const html = fs.readFileSync(path.join(REPO, p), 'utf8'), i = html.indexOf('src="' + (p.startsWith('Dashboard') ? '../../' : '') + src + '"');
    assert.ok(i > 0, p);
    assert.ok(html.indexOf('engine.js') < i && i < html.indexOf('cockpit.js"'), p + ': order');
  }
  assert.match(fs.readFileSync(path.join(HERE, 'serve.js'), 'utf8'), /'\/instruments\.js': 'instruments\.js'/);
  assert.match(fs.readFileSync(path.join(REPO, 'Vezerlomezo', 'serve.js'), 'utf8'), /'\/instruments\.js': ph\('instruments\.js'\)/);
});

test('it keeps the frame page rules: no fetch, no HTML strings, no window.prompt; switches stay kp-opt with data-opt', () => {
  const src = fs.readFileSync(path.join(HERE, 'instruments.js'), 'utf8');
  assert.ok(!/\bfetch\(/.test(src));
  assert.ok(!/innerHTML\s*=/.test(src));
  assert.ok(!/window\.prompt\(/.test(src));
  assert.match(src, /class: 'kp-opt kp-ctl '/);
  assert.match(src, /'data-opt': o\.id/);
});

test('the cockpit wires the Műszerfal, the Súgó switch and falls back to the list without instruments.js', () => {
  const ck = fs.readFileSync(path.join(HERE, 'cockpit.js'), 'utf8');
  assert.match(ck, /const panel = \(\) => !!I && ws\.ui\.board !== 'list'/);
  assert.match(ck, /'data-role': 'help'/);
  assert.match(ck, /root\.dataset\.help = ws\.ui\.help \? '1' : ''/);
  const css = fs.readFileSync(path.join(HERE, 'cockpit.css'), 'utf8');
  assert.match(css, /\.kp-root\[data-help="1"\] \.kp-tip, \.kp-mod\.info-open > \.kp-tip \{ display: flex; \}/);
  assert.ok(css.indexOf('the Műszerfal') < css.indexOf('the Path view (WP-68)'), 'the instrument CSS sits before the Path view part (its hex rule)');
});
