// node --test "Hex/design/test/*.test.js"
'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const M = require('../hex-mix.js'), { ORDER, CORES, PARTS } = M;
const Build = require('../tools/build.js'), Bundle = require('../cores.js');
const DIR = path.join(__dirname, '..'), REPO = path.join(DIR, '..', '..');
const rec = (west, hex, tech, machine) => ({ format: 'hex-mix', version: 1, west, hex, tech, machine });
const two = (weights, parts = {}) => ({ format: 'hex-mix', version: 2, weights, parts });
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8');

// WCAG written again here, on purpose: the engine's own maths is what is being checked
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
// a value as it is seen on an opaque ground
const seen = (v, ground) => {
  if (v[0] === '#') return rgb(v);
  const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(v); assert.ok(m, 'not a colour: ' + v);
  return [1, 2, 3].map((i, k) => Math.round(+m[i] * +m[4] + ground[k] * (1 - m[4])));
};
function* sweep(n) { for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) for (let c = 0; c <= n - a - b; c++) yield rec(a / n, b / n, c / n, (n - a - b - c) / n); }

const ROLES = { bg: 'bg', sunk: 'sunk', panel: 'panel', raised: 'raised', hair: 'hair', line: 'line', frame: 'frame', edge: 'edge', button: 'button', buttonLine: 'button-line',
  ink: 'ink', dim: 'dim', faint: 'faint', live: 'live', onLive: 'on-live', run: 'run', ask: 'ask', stop: 'stop', pass: 'pass' };
const BASE = ['bg', 'panel', 'line', 'ink', 'dim', 'live', 'ask', 'stop', 'pass', 'font-label', 'font-data', 'chamfer'];

// ---------------------------------------------------------------- weights
test('weights: every result adds up to exactly 1 and stays in range', () => {
  for (const r of [...sweep(7), rec(1 / 3, 1 / 3, 1 / 3, 0), rec(.1, .1, .1, .1), rec(1, 1, 1, 1)]) {
    const w = M.normalize(r).record;
    assert.equal(Math.round(ORDER.reduce((n, a) => n + w[a] * 1e4, 0)), 10000);
    ORDER.forEach(a => assert.ok(w[a] >= 0 && w[a] <= 1));
    assert.equal(M.parse(M.serialize(w)).ok, true);
  }
});
test('weights: shift moves one axis and keeps the proportions of the others', () => {
  const r = M.shift(rec(.2, .4, .4, 0), 'west', .6);
  assert.deepEqual([r.west, r.hex, r.tech, r.machine], [.6, .2, .2, 0]);
  const away = M.shift(M.pure('hex'), 'hex', .4);
  assert.equal(away.hex, .4); assert.ok(Math.abs(away.west - .2) < 1e-3);
  assert.deepEqual(M.shift(M.DEFAULT, 'north', .5), { ...M.DEFAULT });
});
test('the default is a valid mix that hex leads and in which every axis shows', () => {
  const r = M.mix(M.DEFAULT);
  assert.deepEqual(r.problems, []); assert.equal(r.lead, 'hex');
  ORDER.forEach(a => assert.ok(r.layers[a] > 0, a));
});

// ---------------------------------------------------------------- the four corners
// The only corner values that differ from their source, all lifted by the contrast guard.
const LIFTED = { west: ['faint', 'stop'], hex: ['edge'], tech: ['faint'], machine: [] };
for (const a of ORDER) test(`corner ${a}: colours, faces, sizes and shape are the axis' own`, () => {
  const r = M.mix(M.pure(a)), v = r.vars, A = CORES[a];
  for (const [k, role] of Object.entries(ROLES)) {
    if (LIFTED[a].includes(k)) { assert.notEqual(v['--hx-' + role], A.color[k].v); assert.ok(lum(rgb(v['--hx-' + role])) > lum(rgb(A.color[k].v))); }
    else assert.equal(v['--hx-' + role], A.color[k].v, k);
  }
  assert.deepEqual([...r.adjusted].sort(), [...LIFTED[a]].sort());
  assert.equal(v['--hx-font-label'], A.type.label.v); assert.equal(v['--hx-font-text'], A.type.text.v); assert.equal(v['--hx-font-data'], A.type.data.v);
  assert.equal(parseFloat(v['--hx-label-size']), A.type.labelSize.v); assert.equal(parseFloat(v['--hx-title-size']), A.type.titleSize.v);
  assert.equal(parseFloat(v['--hx-label-track']), A.num.trackLabel.v); assert.equal(parseFloat(v['--hx-dur']), A.num.dur.v);
  assert.equal(parseFloat(v['--hx-chamfer']), A.num.cutAx.v); assert.equal(parseFloat(v['--hx-button-cut']), A.num.buttonCut.v);
  assert.equal(parseFloat(v['--hx-gap']), A.num.gap.v);
  assert.equal(v['--hx-ease'], `cubic-bezier(${[0, 1, 2, 3].map(i => A.num['ease' + i].v).join(', ')})`);
  assert.equal(r.lead, a);
});

// ---------------------------------------------------------------- the data against the sources themselves
// Skipped when a source cannot be read (Hex moved to another repo, or the branch is gone).
function source(file, branch) {
  try { return fs.readFileSync(path.join(REPO, file), 'utf8'); } catch (e) { /* not on this branch */ }
  try { return branch ? execFileSync('git', ['show', `${branch}:${file}`], { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }) : null; } catch (e) { return null; }
}
const hsl = (h, s, l) => { s /= 100; l /= 100; const f = n => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); };
const flat = (src, panel) => { const [r, g, b, al] = src.match(/[\d.]+/g).map(Number), P = rgb(panel); return '#' + [r, g, b].map((x, i) => Math.round(x * al + P[i] * (1 - al)).toString(16).padStart(2, '0')).join(''); };

test('west matches fekete.css, skin suit', t => {
  const css = source('shared/fekete/fekete.css'); if (!css) return t.skip('source not here');
  const suit = css.slice(css.indexOf('html[data-skin="suit"] {'), css.indexOf('html[data-skin="suit"][data-theme="light"]'));
  const get = n => (new RegExp(n + ':\\s*([^;]+);').exec(suit) || new RegExp(n + ':\\s*([^;]+);').exec(css))[1].trim();
  const S = +get('--fk-s').replace('%', ''), L = +get('--fk-l').replace('%', '');
  const hue = { '--fk-ok': '--fk-h-ok', '--fk-warn': '--fk-h-warn', '--fk-err': '--fk-h-err' };
  for (const [k, x] of Object.entries(CORES.west.color)) if (x.o === 's') assert.equal(x.v, hue[x.from] ? hsl(+get(hue[x.from]), S, L) : get(x.from), k);
  const n = CORES.west.num;
  assert.equal(parseFloat(get('--fk-track')), n.trackLabel.v); assert.equal(parseFloat(get('--fk-gap')), n.gap.v);
  assert.equal(parseFloat(get('--fk-radius')), n.radius.v); assert.equal(parseFloat(get('--fk-dur')), n.dur.v);
  assert.ok(get('--fk-font').startsWith('"Segoe UI"') && get('--fk-mono').startsWith('"Cascadia Mono"'));
});
test('hex matches the Öltöny Hex theme.json', t => {
  const text = source('Otletter/mindspace/themes/oltony-hex/theme.json'); if (!text) return t.skip('source not here');
  const T = JSON.parse(text).tokens, get = p => { const [g, k] = p.split('.'); return T[g][k].v; };
  for (const [k, x] of Object.entries(CORES.hex.color)) assert.equal(x.v, get(x.from), k);
  assert.match(get('type.label'), /^500 13px .*\.2em$/); assert.match(get('type.engraved'), /^300 34px .*\.26em$/); assert.match(get('type.panel-title'), /^500 17px/); assert.match(get('type.body'), /^400 15px\/22px/);
  assert.equal(get('geometry.cut'), '14px × 8px'); assert.equal(get('geometry.capsule'), '60° ends'); assert.equal(get('motion.settle'), '280ms'); assert.match(get('motion.flow'), /^1\.2s .*6 18$/);
});
for (const [a, file] of [['tech', 'theme-technician.css'], ['machine', 'theme-machine.css']]) test(`${a} matches ${file} and the kit's base`, t => {
  const K = 'shared/vrg-ui-kit/', B = 'claude/themes-machine-mesa';
  const css = source(K + 'tokens/' + file, B), base = source(K + 'tokens/base.css', B), dens = source(K + 'tokens/density.css', B); if (!css || !base || !dens) return t.skip('source not here');
  const get = (n, text) => { const m = new RegExp(n + ':\\s*([^;]+);').exec(text || css); return m && m[1].trim(); };
  for (const [k, x] of Object.entries(CORES[a].color)) {
    if (x.o === 's') assert.equal(x.v, get(x.from), k);
    if (x.o === 'f') { assert.equal(get(x.from).replace(/\s/g, ''), x.src.replace(/\s/g, ''), k); assert.equal(x.v, flat(x.src, CORES[a].color.panel.v), k); }
  }
  const compact = dens.slice(dens.indexOf('"compact"'), dens.indexOf('"touch"'));
  for (const group of ['type', 'num']) for (const [k, x] of Object.entries(CORES[a][group])) {
    const m = /^(kit )?(--vk-[\w-]+)$/.exec(x.from); if (x.o !== 's' || !m || typeof x.v !== 'number' || /^ease|^glow|^onTint/.test(k)) continue;
    const v = (!m[1] && get(m[2])) || get(m[2], base); assert.equal(parseFloat(v), x.v, k);
  }
  if (a === 'tech') { assert.equal(parseFloat(get('--vk-control-h', compact)), CORES.tech.num.control.v); assert.equal(parseFloat(get('--vk-gutter', compact)), CORES.tech.num.gap.v); assert.equal(parseFloat(get('--vk-pad-panel', compact)), CORES.tech.num.pad.v); }
});

// ---------------------------------------------------------------- contrast
test('contrast: AA text for every mix in a 5 % sweep, measured on the output', () => {
  let n = 0;
  for (const r of sweep(20)) {
    const v = M.mix(r).vars, c = k => rgb(v['--hx-' + k]), id = ORDER.map(a => r[a]).join('/'); n++;
    const grounds = { bg: c('bg'), sunk: c('sunk'), panel: c('panel'), raised: c('raised'), button: c('button') };
    const on = { ...grounds };
    for (const g of ['panel', 'raised']) for (const layer of ['hover', 'press', 'select']) on[layer + ' ' + g] = seen(v['--hx-' + layer], grounds[g]);
    const need = (what, fg, bg, min) => assert.ok(ratio(fg, bg) >= min, `${id}: ${what} ${ratio(fg, bg).toFixed(2)} < ${min}`);
    for (const [g, bg] of Object.entries(on)) { need('ink on ' + g, c('ink'), bg, 7); need('dim on ' + g, c('dim'), bg, 4.5); }
    for (const [g, bg] of Object.entries(grounds)) { need('faint on ' + g, c('faint'), bg, 4.5); need('edge on ' + g, c('edge'), bg, 3); }
    for (const s of ['live', 'run', 'ask', 'stop', 'pass']) {
      for (const [g, bg] of Object.entries(grounds)) need(s + ' on ' + g, c(s), bg, 4.5);
      for (const g of ['panel', 'raised']) need(s + ' on its tint, ' + g, c(s), seen(v[`--hx-${s}-soft`], grounds[g]), 4.5);
      need('on-live on ' + s, c('on-live'), c(s), 4.5);
    }
    need('on-live on ink (main button, hover)', c('on-live'), c('ink'), 4.5);
    need('a pressed-on button', c('on-ink'), seen(v['--hx-on-fill'], grounds.button), 4.5);
  }
  assert.equal(n, 1771);
});
test('meaning: live never reads as pass, ask or stop', () => {
  const R = Math.PI / 180, lab = h => { const p = M.color.oklch(h); return [p.L, p.C * Math.cos(p.h * R), p.C * Math.sin(p.h * R)]; };
  for (const r of sweep(20)) { const v = M.mix(r).vars, l = lab(v['--hx-live']);
    for (const s of ['ask', 'stop', 'pass']) { const q = lab(v['--hx-' + s]), d = Math.hypot(...l.map((x, i) => x - q[i])); assert.ok(d >= .07, `${JSON.stringify(r)} live / ${s}: ${d.toFixed(3)}`); } }
});

// ---------------------------------------------------------------- the rules
test('fonts are voted by weight, axes that agree add up, and a tie goes to hex', () => {
  const label = r => M.mix(r).vars['--hx-font-label'];
  assert.match(label(rec(0, .3, .3, .4)), /Barlow Condensed/);
  assert.match(label(rec(0, .2, .2, .6)), /JetBrains/);
  assert.match(label(rec(.5, .5, 0, 0)), /Barlow Condensed/);
  assert.equal(M.mix(rec(.3, .3, 0, .4)).vars['--hx-label-size'], '11px');     // the size belongs to the face that won
});
test('details appear at 15 %, already visible, and are complete at 50 %', () => {
  assert.equal(M.mix(rec(.86, 0, 0, .14)).vars['--hx-lock'], 'transparent');
  assert.equal(M.mix(rec(.85, 0, 0, .15)).layers.machine, .4);
  assert.equal(M.mix(rec(.5, 0, 0, .5)).layers.machine, 1);
  assert.equal(M.mix(rec(.4, .3, 0, .3)).vars['--hx-bracket'], 'transparent');  // idle brackets only when machine leads
  assert.notEqual(M.mix(rec(.2, .3, 0, .5)).vars['--hx-bracket'], 'transparent');
});
test('tech opens two corners of a hex chamfer', () => {
  const corners = r => M.mix(r).vars['--hx-clip'].match(/[\d.]+px/g).map(parseFloat);
  const [ax, bx] = corners(rec(0, .5, .5, 0)); assert.equal(ax, 14); assert.equal(bx, 7);
});
test('wording: tech adds the reason, machine the time', () => {
  const msg = { what: 'Mentve', reason: '42 ms', time: '06:42:17' }, say = r => M.say(msg, M.mix(r).voice);
  assert.equal(say(M.pure('west')), 'Mentve'); assert.equal(say(M.pure('hex')), 'Mentve');
  assert.equal(say(M.pure('tech')), 'Mentve · 42 ms'); assert.equal(say(M.DEFAULT), '06:42:17 · Mentve · 42 ms');
});

// ---------------------------------------------------------------- bad input
const VALID = { color: /^(#[0-9a-f]{6}|rgba\(\d+, \d+, \d+, [\d.]+\)|transparent)$/, px: /^-?[\d.]+px$/ };
function check(r) {
  const keys = Object.keys(M.mix(M.DEFAULT).vars);
  assert.deepEqual(Object.keys(r.vars), keys);
  BASE.forEach(k => assert.ok(r.vars['--hx-' + k], k));
  for (const [k, v] of Object.entries(r.vars)) { assert.equal(typeof v, 'string', k); assert.ok(v && !/NaN|undefined|null|Infinity/.test(v), `${k}: ${v}`); }
  Object.values(ROLES).forEach(k => assert.match(r.vars['--hx-' + k], VALID.color, k));
  ['chamfer', 'gap', 'pad', 'control', 'row', 'label-size', 'text-size'].forEach(k => assert.match(r.vars['--hx-' + k], VALID.px, k));
}
test('bad input gives a full, valid set and says what was wrong', () => {
  const bad = [undefined, null, 5, 'hex', '', [], {}, () => 1, { west: 1 }, { ...rec(1, 0, 0, 0), format: 'hex' }, { ...rec(1, 0, 0, 0), version: 2 }, { ...rec(1, 0, 0, 0), version: 3 }, two({}), two({ west: 'x' }), rec(0, 0, 0, 0), rec(NaN, NaN, NaN, NaN),
    rec(-1, -2, -3, -4), rec('1', '0', '0', '0'), rec(Infinity, 0, 0, 0), rec(1e9, 1, 0, 0), rec(.5, null, undefined, {}), rec(.9, .9, .9, .9), rec(1e-9, 0, 0, 0)];
  for (const b of bad) { const r = M.mix(b); check(r); assert.ok(r.problems.length, String(JSON.stringify(b))); assert.equal(M.parse(b).ok, false); }
  // a part or a core this HEX does not know is named and left out; the rest of the record still counts
  for (const b of [two({ hex: 1 }, { hat: 'west' }), two({ hex: 1 }, { icons: 'north' }), two({ hex: 1, north: 0 }), two({ hex: 1 }, [])]) { const r = M.mix(b); check(r); assert.ok(r.problems.length); assert.equal(r.record.hex, 1); assert.equal(M.parse(b).ok, false); }
  assert.deepEqual(M.mix({ west: 1 }).record, { ...M.DEFAULT });
  assert.equal(M.mix(rec(.9, .9, .9, .9)).record.west, .25);
  for (const t of ['', '{', '[]', '{"format":"hex-mix","version":2}', '{"format":"other","version":1}']) assert.equal(M.parse(t).ok, false, t);
  for (const r of sweep(6)) { const x = M.mix(r); check(x); assert.deepEqual(x.problems, []); }
});

// ---------------------------------------------------------------- the record, version 2
test('record: version 1 is read as before and written whenever it says it all', () => {
  assert.deepEqual(M.mix(rec(.25, .4, .2, .15)).record, rec(.25, .4, .2, .15));
  assert.deepEqual(M.normalize(two({ west: .25, hex: .4, tech: .2, machine: .15 })).record, rec(.25, .4, .2, .15));
  assert.deepEqual(M.normalize(two({ hex: 1 })).record, M.pure('hex'));                 // a core that is not named weighs nothing
  const r = M.take(M.DEFAULT, 'icons', 'machine');
  assert.deepEqual(r, two({ west: .25, hex: .4, tech: .2, machine: .15 }, { icons: 'machine' }));
  assert.deepEqual(M.parse(M.serialize(r)), { ok: true, record: r });
  assert.deepEqual(M.take(r, 'icons', null), { ...M.DEFAULT });                         // given back: version 1 again
  assert.deepEqual(M.shift(r, 'tech', .5).parts, { icons: 'machine' });                 // moving a weight keeps the choice
  assert.deepEqual(M.take(r, 'hat', 'west'), r); assert.deepEqual(M.take(r, 'icons', 'north'), r);
});

// ---------------------------------------------------------------- the cores
const dressKeys = a => Object.fromEntries(Object.entries(CORES[a].dress).map(([p, o]) => [p, Object.keys(o).sort()]));
const flatDress = a => Object.assign({}, ...Object.values(CORES[a].dress));
test('every core is complete: the same parts, the same keys, the same drawings', () => {
  const first = ORDER[0];
  for (const a of ORDER) {
    for (const g of ['color', 'type', 'num', 'icons', 'marks', 'empty']) assert.deepEqual(Object.keys(CORES[a][g]).sort(), Object.keys(CORES[first][g]).sort(), a + ' ' + g);
    assert.deepEqual(dressKeys(a), dressKeys(first), a);
    assert.equal(typeof CORES[a].ground, 'function'); assert.ok(CORES[a].name && CORES[a].rank);
    for (const f of ['core.js', 'dress.js', 'motion.css', 'icons.svg', 'marks.svg', 'empty.svg']) assert.ok(fs.existsSync(path.join(DIR, 'cores', a, f)), a + '/' + f);
    for (const v of Object.values(flatDress(a))) assert.doesNotMatch(v, /#(?!000\b)[0-9a-f]{3,8}\b|rgba?\(/i, a + ' names a colour in dress.js: ' + v);   // #000 is what a mask is cut from
  }
  for (const list of Object.values(CORES).map(c => Object.keys(c.claims))) list.forEach(p => assert.equal(typeof PARTS[p], 'string', p));
});
test('no two cores share a drawing, a ground or a dressing of a whole part', () => {
  for (const [i, a] of ORDER.entries()) for (const b of ORDER.slice(i + 1)) {
    for (const g of ['icons', 'marks', 'empty']) for (const k of Object.keys(CORES[a][g])) assert.notEqual(CORES[a][g][k], CORES[b][g][k], `${a} and ${b}: ${k}`);
    for (const p of Object.keys(CORES[a].dress)) assert.notDeepEqual(CORES[a].dress[p], CORES[b].dress[p], `${a} and ${b}: ${p}`);
    assert.notEqual(M.mix(M.pure(a)).vars['--hx-ground'], M.mix(M.pure(b)).vars['--hx-ground']);
  }
});
test('status: six marks of six shapes in every core, so colour is never alone', () => {
  for (const a of ORDER) { const m = CORES[a].marks, all = ['idle', 'live', 'run', 'ask', 'stop', 'pass'].map(k => m[k]); assert.ok(all.every(Boolean)); assert.equal(new Set(all).size, 6, a); }
});
test('meaning: ask stays amber, stop red, pass green, and no two of them come close', () => {
  const R = Math.PI / 180, lch = h => M.color.oklch(h), gap = (a, b) => { const l = p => [p.L, p.C * Math.cos(p.h * R), p.C * Math.sin(p.h * R)], x = l(lch(a)), y = l(lch(b)); return Math.hypot(...x.map((v, i) => v - y[i])); };
  const at = { ask: [55, 95], stop: [18, 40], pass: [140, 165] };
  for (const r of sweep(20)) {
    const v = M.mix(r).vars, id = JSON.stringify(r);
    for (const [s, [lo, hi]] of Object.entries(at)) { const c = lch(v['--hx-' + s]); assert.ok(c.h >= lo && c.h <= hi && c.C > .06, `${id} ${s}: ${c.h.toFixed(0)}° ${c.C.toFixed(3)}`); }
    for (const [a, b] of [['ask', 'stop'], ['ask', 'pass'], ['stop', 'pass'], ['run', 'stop'], ['run', 'ask'], ['run', 'pass']]) assert.ok(gap(v['--hx-' + a], v['--hx-' + b]) >= .09, `${id} ${a} / ${b}`);
  }
});

// ---------------------------------------------------------------- casting and choosing
test('a part that cannot be averaged comes whole from one core', () => {
  for (const r of [...sweep(6), M.DEFAULT]) {
    const x = M.mix(r);
    for (const [p, kind] of Object.entries(PARTS)) {
      if (kind === 'blend') continue;
      const a = x.cast[p];
      assert.ok(x.weights[a] >= .15 - 1e-9 || a === x.lead, `${p} from ${a}, which weighs ${x.weights[a]}`);
      for (const [k, v] of Object.entries(CORES[a].dress[p] || {})) assert.equal(x.vars['--hx-' + k], v, k);
    }
    for (const [k, v] of Object.entries(CORES[x.cast.icons].icons)) assert.equal(x.vars['--hx-icon-' + k], v);
    assert.equal(x.vars['--hx-mark-ask'], CORES[x.cast.status].marks.ask);
  }
});
test('in the default mix all four cores give something', () => {
  assert.deepEqual([...new Set(Object.values(M.mix(M.DEFAULT).cast))].sort(), [...ORDER].sort());
});
test('one part from a chosen core looks as it does in that core alone; the other parts do not change', () => {
  const base = M.mix(M.DEFAULT).vars, all = Object.keys(base);
  const OWN = { icons: /^--hx-(icon|glyph)-/, button: /^--hx-(btn-|on-(fill|ink|line)$)/, field: /^--hx-(field|thumb|track|check)-/, list: /^--hx-row-/, tabs: /^--hx-(tab-|live-bar$)/, status: /^--hx-(chip|note|mark)-/, dialog: /^--hx-(dialog-|scrim-image$)/, empty: /^--hx-empty$/ };
  for (const [p, own] of Object.entries(OWN)) for (const a of ORDER) {
    const v = M.mix(M.take(M.DEFAULT, p, a)).vars, alone = M.mix(M.pure(a)).vars;
    for (const k of all) {
      if (!own.test(k)) assert.equal(v[k], base[k], `${p} from ${a} changed ${k}`);
      else if (!/^--hx-on-/.test(k)) assert.equal(v[k], alone[k], `${p} from ${a}: ${k}`);
    }
  }
  // the parts that average: the chosen core's own numbers, whatever the weights say
  for (const [p, keys] of Object.entries({ color: ['bg', 'panel', 'live', 'ask'], type: ['font-label', 'label-size', 'title-track'], shape: ['corners', 'clip'], space: ['pad', 'row', 'control'], motion: ['dur', 'ease', 'enter'], ground: ['ground-size'] }))
    for (const a of ORDER) { const v = M.mix(M.take(M.DEFAULT, p, a)).vars, alone = M.mix(M.pure(a)).vars; keys.forEach(k => assert.equal(v['--hx-' + k], alone['--hx-' + k], `${p} from ${a}: ${k}`)); }
});
test('contrast holds when parts are chosen too', () => {
  for (const r of sweep(4)) for (const p of ['color', 'button']) for (const a of ORDER) {
    const x = M.mix(M.take(r, p, a)), v = x.vars, bg = rgb(v['--hx-button']);
    x.contrast.forEach(c => assert.ok(c.ratio >= c.min, JSON.stringify([r, p, a, c])));
    assert.ok(ratio(rgb(v['--hx-on-ink']), seen(v['--hx-on-fill'], bg)) >= 4.5, `a pressed-on button, ${p} from ${a}`);
  }
});
test('a fifth core needs no change in the engine', () => {
  const north = { ...CORES.tech, name: 'North', rank: 5, claims: { empty: 9 }, details: { 'north-star': { part: 'panel', off: 'none', on: () => 'block' } } };
  const N = M.build({ ORDER: [...ORDER, 'north'], CORES: { ...CORES, north }, START: Bundle.START });
  assert.deepEqual({ ...N.DEFAULT }, { ...M.DEFAULT });                                   // the old record still says it all
  const mixed = N.shift(N.DEFAULT, 'north', .3), x = N.mix(mixed);
  assert.equal(mixed.version, 2); assert.deepEqual(x.problems, []); assert.equal(x.cast.empty, 'north'); assert.equal(x.vars['--hx-north-star'], 'block');
  assert.deepEqual(N.parse(N.serialize(mixed)), { ok: true, record: mixed });
  assert.equal(N.mix(N.pure('north')).vars['--hx-live'], M.mix(M.pure('tech')).vars['--hx-live']);
  const old = N.mix(M.DEFAULT).vars; for (const [k, v] of Object.entries(M.mix(M.DEFAULT).vars)) assert.equal(old[k], v, k);
  assert.ok(M.mix(mixed).problems.length);                                                // a HEX without that core says so and goes on
});

// ---------------------------------------------------------------- the files
test('the generated files are current: cores.js, motion.css, tokens.css', () => assert.deepEqual(Build.stale(), []));
test('motion: no movement stands in the way of a click or stays behind, and none is left with reduced motion', () => {
  const css = read('motion.css'), rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(rules, /clip-path|visibility|pointer-events/);
  for (const a of ORDER) for (const k of ['enter', 'lock-in', 'moving']) {
    const v = CORES[a].dress.motion[k], name = /^(hx-[\w-]+)/.exec(v)[1];
    assert.ok(css.includes('@keyframes ' + name + ' '), name); assert.doesNotMatch(v, /\b(both|forwards)\b/, 'a finished movement must let go');
    assert.match(css.slice(css.indexOf('prefers-reduced-motion')), new RegExp(`--hx-${k}: none !important`));
  }
});
test('hex.css names no colour of its own and reads only values the engine writes', () => {
  const css = read('hex.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\("data:[^"]*"\)/g, '');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|oklch|color-mix/i);
  const known = new Set(Object.keys(M.mix(M.DEFAULT).vars));
  for (const m of css.matchAll(/var\((--hx-[\w-]+)/g)) assert.ok(known.has(m[1]), m[1]);
  for (const k of Object.keys(CORES.hex.icons)) assert.ok(css.includes(`[data-icon="${k}"]`), 'no class for the icon ' + k);
});
test('nothing is loaded from the network or from outside this folder', () => {
  const art = ORDER.flatMap(a => ['core.js', 'dress.js', 'motion.css', 'icons.svg', 'marks.svg', 'empty.svg'].map(f => `cores/${a}/${f}`));
  for (const f of ['specimen.html', 'specimen.js', 'hex.css', 'tokens.css', 'motion.css', 'fonts/fonts.css', 'hex-mix.js', 'cores.js', ...art]) {
    const text = read(f).replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
    assert.doesNotMatch(text, /https?:\/\/|\/\/fonts\.|@import|(src|href)="\.\.\//, f);
  }
  for (const m of read('fonts/fonts.css').matchAll(/url\("([^"]+)"\)/g)) assert.ok(fs.existsSync(path.join(DIR, 'fonts', m[1])), m[1]);
});
