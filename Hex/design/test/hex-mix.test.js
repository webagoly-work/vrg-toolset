// node --test "Hex/design/test/*.test.js"
'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm'), { execFileSync } = require('child_process');
const M = require('../hex-mix.js'), { ORDER, CORES, PARTS } = M;
const Build = require('../tools/build.js'), Bundle = require('../cores.js');
const DIR = path.join(__dirname, '..'), REPO = path.join(DIR, '..', '..');
const rec = (west, hex, tech, machine) => ({ format: 'hex-mix', version: 1, west, hex, tech, machine, terminal: 0 });      // the fifth core weighs nothing in the four-core sweeps
const v1 = r => { const { terminal, ...four } = r; return four; };                       // a version 1 record names four cores
const START = { detail: M.DEFAULT.detail, motion: M.DEFAULT.motion };                       // what a record without the scales gets
const two = (weights, parts = {}) => ({ format: 'hex-mix', version: 2, weights, ...START, parts });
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
    const at = a => (w.weights ? w.weights[a] : w[a]) || 0;       // a version 1 record names four cores; the fifth is then 0
    assert.equal(Math.round(ORDER.reduce((n, a) => n + at(a) * 1e4, 0)), 10000);
    ORDER.forEach(a => assert.ok(at(a) >= 0 && at(a) <= 1));
    assert.equal(M.parse(M.serialize(w)).ok, true);
  }
});
test('weights: shift moves one axis and keeps the proportions of the others', () => {
  const r = M.shift(rec(.2, .4, .4, 0), 'west', .6);
  assert.deepEqual([r.west, r.hex, r.tech, r.machine], [.6, .2, .2, 0]);
  const away = M.shift(M.pure('hex'), 'hex', .4);
  assert.equal(away.weights.hex, .4); assert.ok(Math.abs(away.weights.west - .15) < 1e-3);      // from a pure core the rest is shared equally, the fifth core too
  assert.deepEqual(M.shift(M.DEFAULT, 'north', .5), { ...M.DEFAULT });
});
test('the default is a valid mix that hex leads and in which every axis shows', () => {
  const r = M.mix(M.DEFAULT);
  assert.deepEqual(r.problems, []); assert.equal(r.lead, 'hex');
  ORDER.forEach(a => assert.equal(r.layers[a] > 0, M.DEFAULT[a] > 0, a));      // terminal is in the list at weight 0: it shows when it is given weight
});

// ---------------------------------------------------------------- the four corners
// The only corner values that differ from their source, all lifted by the contrast guard.
const LIFTED = { west: ['faint', 'stop'], hex: ['edge'], tech: ['faint'], machine: [], terminal: ['faint', 'stop'] };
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

// ---------------------------------------------------------------- the two scales (HexSuit's tests, on the cores' own steps)
const scaled = (r, detail, motion) => ({ ...r, detail, motion }), STEPS = [0, .05, .15, .25, .35, .45, .5, .55, .65, .75, .85, .95, 1];
const MOTION_VARS = ['dur', 'enter', 'lock-in', 'moving', 'pulse', 'sweep'].map(k => '--hx-' + k), KINDS = ['work', 'lock', 'burst', 'swarm'];
const differs = (a, b) => Object.keys(a).filter(k => a[k] !== b[k]);
test('scales: optional in both versions of the record, the start value without them, refused when they are not numbers in range', () => {
  const old = '{"format":"hex-mix","version":1,"west":0.25,"hex":0.4,"tech":0.2,"machine":0.15}';
  assert.deepEqual(M.parse(old), { ok: true, record: { ...M.DEFAULT } });
  assert.deepEqual(M.parse({ format: 'hex-mix', version: 2, weights: { hex: 1 }, parts: { icons: 'tech' } }).record, { ...two({ west: 0, hex: 1, tech: 0, machine: 0, terminal: 0 }, { icons: 'tech' }) });
  for (const r of [scaled(M.DEFAULT, .8, .1), scaled(M.take(M.DEFAULT, 'icons', 'machine'), 0, 1)]) assert.deepEqual(M.parse(M.serialize(r)), { ok: true, record: r });
  for (const bad of ['1', NaN, null, -1, 2, {}]) for (const k of M.SCALES) { const x = { ...M.DEFAULT, [k]: bad }; assert.equal(M.parse(x).ok, false); check(M.mix(x)); }
});
test('scales: the start value stands in one place, cores.json', () => {
  assert.deepEqual(START, JSON.parse(read('cores/cores.json')).scales);
  const calm = M.build({ ...Bundle, SCALES: { detail: .5, motion: .2 } });
  assert.equal(calm.DEFAULT.motion, .2); assert.equal(calm.mix(rec(0, 1, 0, 0)).record.motion, .2); assert.equal(calm.mix(scaled(rec(0, 1, 0, 0), .5, .9)).record.motion, .9);
});
test('scales: they are not part of the 100 %, and moving a weight or choosing a part leaves them alone', () => {
  const a = M.shift(M.DEFAULT, 'detail', .9); ORDER.forEach(k => assert.equal(a[k], M.DEFAULT[k])); assert.equal(a.detail, .9); assert.equal(a.motion, START.motion);
  const b = M.shift(M.shift(a, 'motion', 7), 'tech', .7); assert.equal(b.detail, .9); assert.equal(b.motion, 1); assert.ok(Math.abs(b.tech - .7) < 1e-3);
  const c = M.take(b, 'icons', 'west'); assert.equal(c.detail, .9); assert.equal(c.motion, 1); assert.deepEqual(M.take(c, 'icons', null), b);
});
test('scales: each one moves only its own things, and neither touches a text colour, a control edge or what marks the selected', () => {
  const FIXED = ['bg', 'sunk', 'panel', 'raised', 'button', 'ink', 'dim', 'faint', 'edge', 'live', 'run', 'ask', 'stop', 'pass', 'on-live', 'live-soft', 'stop-soft', 'focus-w', 'lock', 'lock-mark', 'live-bar', 'clip', 'corners', 'font-label', 'label-size', 'text-size', 'control', 'row', 'row-mark', 'mark-ask'].map(k => '--hx-' + k);
  for (const r of sweep(4)) { const base = M.mix(scaled(r, .5, .5));
    for (const s of STEPS) {
      const d = M.mix(scaled(r, s, .5)), m = M.mix(scaled(r, .5, s)); check(d); check(m);
      assert.deepEqual(differs(base.vars, m.vars).filter(k => !MOTION_VARS.includes(k)), []);
      assert.deepEqual(differs(base.vars, d.vars).filter(k => MOTION_VARS.includes(k) || FIXED.includes(k)), []);
      assert.deepEqual(d.specks, base.specks); assert.deepEqual(m.voice, base.voice); assert.deepEqual(d.contrast, base.contrast);
    } }
});
test('motion 0 stops everything and more motion never means fewer specks', () => {
  for (const r of sweep(4)) {
    const z = M.mix(scaled(r, .5, 0)); assert.equal(z.vars['--hx-dur'], '0ms');
    MOTION_VARS.slice(1).forEach(k => assert.equal(z.vars[k], 'none', k)); KINDS.forEach(k => assert.equal(z.specks[k], 0));
    const all = M.mix(scaled(r, .5, 1)); MOTION_VARS.slice(1).forEach(k => assert.notEqual(all.vars[k], 'none', k));
  }
  let last = null; for (const s of STEPS) { const x = M.mix(scaled(M.DEFAULT, .5, s)).specks; if (last) KINDS.forEach(k => assert.ok(x[k] >= last[k])); last = x; }
  KINDS.forEach(k => assert.ok(last[k] > 0, k));
});
test('detail: low keeps the reason of what needs the person, high gives it to every mix', () => {
  const v = (r, d) => M.mix(scaled(r, d, .5)).voice, msg = { what: 'Nincs kapcsolat', reason: 'a szerver nem válaszol', time: '06:42:17' };
  assert.equal(M.say({ ...msg, state: 'pass' }, v(M.DEFAULT, 0)), 'Nincs kapcsolat');
  for (const state of ['ask', 'stop']) assert.equal(M.say({ ...msg, state }, v(M.DEFAULT, 0)), 'Nincs kapcsolat · a szerver nem válaszol');
  assert.equal(M.say(msg, v(M.pure('west'), 1)), '06:42:17 · Nincs kapcsolat · a szerver nem válaszol');
  const at = d => M.mix(scaled(M.DEFAULT, d, .5)).vars;
  assert.equal(at(0)['--hx-more'], 'none'); assert.equal(at(0)['--hx-ground'], 'none'); assert.equal(at(.5)['--hx-extra'], 'none'); assert.equal(at(1)['--hx-extra'], 'inline');
  const frame = [0, .25, .5, .75, 1].map(d => lum(rgb(at(d)['--hx-frame']))); frame.reduce((a, b) => { assert.ok(b > a); return b; });
});
test('scales: every core has its own part of both, and an absent core adds nothing however high detail is', () => {
  const own = k => new Set(ORDER.map(a => M.mix(scaled(M.pure(a), 1, 1)).vars['--hx-' + k]));
  for (const k of ['panel-ticks', 'pulse', 'sweep', 'sweep-fill']) assert.equal(own(k).size, ORDER.length, k);
  assert.equal(new Set(ORDER.map(a => CORES[a].speck.way)).size, Math.min(ORDER.length, 4));      // hex-specks.js knows four ways; a fifth core shares one (terminal and tech: step)
  for (const a of ORDER) { const v = M.mix(scaled(M.pure(a), 1, 1)).vars;
    for (const b of ORDER) if (b !== a) for (const [k, one] of Object.entries(CORES[b].details)) assert.equal(v['--hx-' + k], one.off, `${k} of ${b} in pure ${a}`); }
});

// ---------------------------------------------------------------- the specks
const { core: P } = require('../hex-specks.js'), WAYS = ['mist', 'orbit', 'step', 'dart'];
test('specks: the shares of the mix are met, and an absent core flies none', () => {
  for (const r of sweep(5)) for (const n of [1, 7, 60, 220]) { const { share } = M.mix(r).specks, got = P.deal(n, share); assert.equal(got.length, n); ORDER.forEach(a => { const k = got.filter(x => x === a).length; assert.ok(Math.abs(k - r[a] * n) <= 1.5, `${a} ${k} of ${n}`); if (!r[a]) assert.equal(k, 0); }); }
  assert.deepEqual(M.mix(M.take(M.DEFAULT, 'motion', 'tech')).specks.share, { west: 0, hex: 0, tech: 1, machine: 0, terminal: 0 });      // movement from one core: its specks too
});
test('specks: every core names a way the file knows, and the file names no core', () => {
  for (const a of ORDER) { assert.ok(WAYS.includes(CORES[a].speck.way), a); assert.match(M.mix(M.pure(a)).specks.fly[a].color, /^#[0-9a-f]{6}$/); }
  assert.doesNotMatch(read('hex-specks.js').replace(/\/\/.*/g, ''), new RegExp(`\\b(${ORDER.join('|')})\\b`));
});
test('specks: they stay in their band outside the outline, at any step, so they never cross a text', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const [x, y, w, h, band] = [100, 50, 300, 80, 20], line = P.outline(x, y, w, h, [14, 8, 14, 8]), plain = P.outline(x, y, w, h);
  assert.ok(Math.abs(plain.len - 760) < 1e-6);
  for (const a of WAYS) for (let i = 0; i < 12; i++) { const p = P.make(a, rnd); let moved = 0;
    for (let k = 0; k < 1500; k++) { const u = p.u; P.step(p, k % 90 ? .016 : .05, k * .016, line, band, 1.3, rnd); moved += u !== p.u;
      const m = P.at(line, p.u, p.o); assert.ok(Number.isFinite(m.x + m.y)); assert.ok(p.o >= 0 && p.o <= band, a); assert.ok(p.a >= 0 && p.a <= 1);
      assert.ok(!(m.x > x + 14 && m.x < x + w - 14 && m.y > y + 8 && m.y < y + h - 8), a + ' is inside the box'); }
    assert.ok(moved > 20, a + ' stands still'); }
});
// the file itself on a made-up page with one selected box; every frame costs `page.cost` ms by the page's own clock
function madeUpPage() {
  const page = { cost: .2, t: 0 }, on = {}; let next = null, clock = 0;
  const box = { matches: () => false, parentElement: null, getBoundingClientRect: () => ({ left: 0, top: 0, right: 300, bottom: 100, width: 300, height: 100 }) };
  const pen = new Proxy({}, { get: () => () => {}, set: () => true });
  const root = vm.createContext({ innerHeight: 600, addEventListener() {}, setTimeout: f => f(), performance: { now: () => (clock += page.cost) }, MutationObserver: class { observe() {} },
    requestAnimationFrame: f => { next = f; return 1; }, cancelAnimationFrame: () => { next = null; },
    document: { body: { append() {} }, addEventListener: (n, f) => { on[n] = f; }, querySelectorAll: s => (s.includes('.is-locked') ? [box] : []),
      createElement: () => ({ setAttribute() {}, style: {}, clientWidth: 800, clientHeight: 600, getContext: () => pen }) } });
  vm.runInContext(read('hex-specks.js'), root);
  on['hx:mix']({ detail: { specks: M.mix({ ...M.DEFAULT, motion: 1 }).specks } });
  page.run = seconds => { for (let i = 0; i < seconds * 60; i++) { const f = next; assert.ok(f, 'the loop stopped'); next = null; f(page.t += 1000 / 60); } return root.HexSpecks.stats(); };
  return page;
}
test('specks: a slow spell thins them, and when it is over they come back, slowly', () => {
  const page = madeUpPage(), full = page.run(2); assert.equal(full.quality, 1); assert.ok(full.specks > 20);
  page.cost = 8; const slow = page.run(10); assert.ok(slow.quality < .3 && slow.specks < full.specks / 2, JSON.stringify(slow));
  page.cost = 3; assert.equal(page.run(10).quality, slow.quality, 'between the two marks it stays, or it would swing to and fro');
  page.cost = .2; const soon = page.run(2); assert.ok(soon.quality <= slow.quality + .11, JSON.stringify(soon));
  const later = page.run(20); assert.equal(later.quality, 1); assert.equal(later.specks, full.specks);
});
test('specks: when their number changes, the ones that stay are the same ones', () => {
  const s = M.mix({ ...M.DEFAULT, motion: 1 }).specks, ten = P.fill([], 10, s, Math.random), more = P.fill(ten, 14, s, Math.random), less = P.fill(more, 6, s, Math.random);
  assert.equal(more.length, 14); ten.forEach((p, i) => assert.equal(more[i], p)); assert.equal(less.length, 6); less.forEach((p, i) => assert.equal(ten[i], p));
  assert.deepEqual(more.map(p => p.way), P.deal(14, s.share).map(a => s.fly[a].way));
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
  assert.deepEqual(M.mix(rec(.25, .4, .2, .15)).record, { ...v1(rec(.25, .4, .2, .15)), ...START });
  assert.deepEqual(M.normalize(two({ west: .25, hex: .4, tech: .2, machine: .15, terminal: 0 })).record, { ...v1(rec(.25, .4, .2, .15)), ...START });
  assert.deepEqual(M.normalize(two({ hex: 1 })).record, M.pure('hex'));                 // a core that is not named weighs nothing
  const r = M.take(M.DEFAULT, 'icons', 'machine');
  assert.deepEqual(r, two({ west: .25, hex: .4, tech: .2, machine: .15, terminal: 0 }, { icons: 'machine' }));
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
      for (const [k, v] of Object.entries(CORES[a].dress[p] || {})) if (k !== 'sweep') assert.equal(x.vars['--hx-' + k], v, k);     // the scan starts above the middle of motion
    }
    for (const [k, v] of Object.entries(CORES[x.cast.icons].icons)) assert.equal(x.vars['--hx-icon-' + k], v);
    assert.equal(x.vars['--hx-mark-ask'], CORES[x.cast.status].marks.ask);
  }
});
test('in the default mix the four cores that weigh something give something', () => {
  assert.deepEqual([...new Set(Object.values(M.mix(M.DEFAULT).cast))].sort(), ORDER.filter(a => M.DEFAULT[a] > 0).sort());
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
  const north = { ...CORES.tech, name: 'North', rank: 5, claims: { empty: 9 }, speck: { way: 'mist', color: 'pass' }, details: { 'north-star': { part: 'panel', from: .6, off: 'none', on: () => 'block' } } };
  const N = M.build({ ORDER: [...ORDER, 'north'], CORES: { ...CORES, north }, START: Bundle.START, SCALES: Bundle.SCALES });
  assert.deepEqual({ ...N.DEFAULT }, { ...M.DEFAULT });                                   // the old record still says it all
  const mixed = N.shift(N.DEFAULT, 'north', .3), x = N.mix(mixed);
  assert.equal(mixed.version, 2); assert.deepEqual(x.problems, []); assert.equal(x.cast.empty, 'north'); assert.equal(x.vars['--hx-north-star'], 'none');
  const more = N.mix(N.shift(N.shift(mixed, 'detail', .6), 'motion', 1)); assert.equal(more.vars['--hx-north-star'], 'block');           // its own step on the scale, its own particles
  assert.ok(P.deal(100, more.specks.share).includes('north')); assert.equal(more.specks.fly.north.way, 'mist');
  assert.deepEqual(N.parse(N.serialize(mixed)), { ok: true, record: mixed });
  assert.equal(N.mix(N.pure('north')).vars['--hx-live'], M.mix(M.pure('tech')).vars['--hx-live']);
  const old = N.mix(M.DEFAULT).vars; for (const [k, v] of Object.entries(M.mix(M.DEFAULT).vars)) assert.equal(old[k], v, k);
  assert.ok(M.mix(mixed).problems.length);                                                // a HEX without that core says so and goes on
});

// ---------------------------------------------------------------- the files
test('the generated files are current: cores.js, motion.css, tokens.css', () => assert.deepEqual(Build.stale(), []));
test('motion: no movement stands in the way of a click or stays behind, and none is left with reduced motion', () => {
  const css = read('motion.css'), rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
  // a movement (a @keyframes body) must not clip, hide or block; the opt-in CRT overlay of terminal is a still box that has to let the pointer through
  assert.doesNotMatch([...rules.matchAll(/@keyframes[^{]+\{(?:[^{}]|\{[^{}]*\})*\}/g)].map(m => m[0]).join('\n'), /clip-path|visibility|pointer-events/);
  assert.doesNotMatch(rules.replace(/\.hx-crt::after \{[^}]*\}/, ''), /clip-path|visibility|pointer-events/);
  for (const a of ORDER) for (const k of ['enter', 'lock-in', 'moving', 'pulse', 'sweep']) {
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
  for (const f of ['specimen.html', 'specimen.js', 'hex.css', 'tokens.css', 'motion.css', 'fonts/fonts.css', 'hex-mix.js', 'hex-specks.js', 'cores.js', ...art]) {
    const text = read(f).replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
    assert.doesNotMatch(text, /https?:\/\/|\/\/fonts\.|@import|(src|href)="\.\.\//, f);
  }
  for (const m of read('fonts/fonts.css').matchAll(/url\("([^"]+)"\)/g)) assert.ok(fs.existsSync(path.join(DIR, 'fonts', m[1])), m[1]);
});
