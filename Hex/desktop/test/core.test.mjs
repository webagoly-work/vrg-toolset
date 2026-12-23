import test from 'node:test';
import assert from 'node:assert/strict';
import { is, jsonSize } from '../core/check.mjs';
import { makeMix, setAxis, validMix, EVEN, START, AXES } from '../core/mix.mjs';
import { tokensFor, validTokens, DEFAULT_MIX } from '../core/look.mjs';
import * as L from '../core/layout.mjs';
import { readManifest } from '../core/manifest.mjs';
import * as P from '../core/phone.mjs';
import { search } from '../core/palette.mjs';
import { pageMaySet, readSettings } from '../core/settings.mjs';
import { createConnectors } from '../core/connectors.mjs';

test('check: ids are safe as file and host names', () => {
  for (const good of ['a', 'example', 'my-notes-2']) assert.ok(is.id(good), good);
  for (const bad of ['', 'A', '1a', '-a', 'a-', 'a--b', 'a.b', '../a', 'a/b', 'con', 'lpt1', 'x'.repeat(41), 5, null]) assert.ok(!is.id(bad), String(bad));
});
test('check: only plain JSON counts as data', () => {
  assert.equal(jsonSize({ a: [1, 'é', null, true] }) > 0, true);
  const loop = {}; loop.a = loop;
  for (const bad of [undefined, NaN, new Date(), new Map(), () => 1, loop, { a: undefined }, JSON.parse('{"__proto__":{"x":1}}')]) assert.equal(jsonSize(bad), -1);
  assert.ok(is.json(10)('12345') && !is.json(10)('123456789'));
});
test('mix: always valid, adds up to 1, and moving one axis keeps the others\' proportion', () => {
  assert.ok(validMix(EVEN));
  assert.deepEqual(setAxis(makeMix({ west: 2, hex: 1, tech: 1, machine: 0 }), 'machine', 0.5), { format: 'hex-mix', version: 1, west: 0.25, hex: 0.125, tech: 0.125, machine: 0.5 });
  for (const w of [{}, { west: -1, hex: NaN }, { west: 1, hex: 1, tech: 1 }, { machine: 7 }]) assert.ok(validMix(makeMix(w)));
  let m = EVEN;
  for (let i = 0; i < 400; i++) { m = setAxis(m, AXES[i % 4], (i * 37 % 101) / 100); assert.ok(validMix(m), JSON.stringify(m)); }
  // the two scales: optional, kept through every change, never part of the sum
  assert.ok(!('detail' in EVEN) && 'detail' in START && 'motion' in START && validMix(START));
  m = setAxis(setAxis(setAxis(EVEN, 'detail', 0.8), 'motion', 0), 'tech', 0.7);
  assert.deepEqual([m.detail, m.motion, m.tech, m.west], [0.8, 0, 0.7, 0.1]); assert.ok(validMix(m));
  assert.deepEqual(readSettings({ mix: m }).mix, m); assert.ok(pageMaySet('mix', m)); assert.deepEqual(readSettings({ mix: EVEN }).mix, EVEN);
  assert.equal(tokensFor(m)['--hx-dur'], '0ms');
  for (const bad of ['1', NaN, null, -0.1, 1.1, undefined]) assert.ok(!validMix({ ...EVEN, detail: bad }) && !validMix({ ...EVEN, motion: bad }), String(bad));
  assert.ok(!validMix({ ...EVEN, hex: 0.3 }) && !validMix({ ...EVEN, version: 2 }) && !validMix({ ...EVEN, extra: 1 }));
});
test('mix: one gesture works from the mix it began with, so a slider taken to its end and back costs nothing', async () => {
  const { createHand } = await import('../core/mix.mjs');
  let hand = createHand(), m = START;
  for (const v of [.6, 1, .8, 0, 1, .25]) { m = hand(m, 'west', v); assert.ok(validMix(m)); assert.equal(m.west, v); }
  assert.deepEqual(m, START);
  m = hand(m, 'hex', 1); m = hand(m, 'hex', .4); assert.deepEqual(m, START);                       // another slider: a gesture of its own
  m = hand(m, 'tech', 1); m = hand(EVEN, 'tech', .4); assert.deepEqual(m, setAxis(EVEN, 'tech', .4));   // the mix was changed elsewhere: that one counts
  m = hand(START, 'motion', 1); m = hand(m, 'motion', .2); assert.deepEqual(m, { ...START, motion: .2 });
});
test('look: every mix gives a full valid set, a different mix a different one, and a bad record the default', () => {
  for (const m of [EVEN, START, ...AXES.map(a => setAxis(EVEN, a, 1))]) assert.ok(validTokens(tokensFor(m)), JSON.stringify(m));
  assert.notEqual(tokensFor(setAxis(EVEN, 'machine', 1))['--hx-live'], tokensFor(setAxis(EVEN, 'hex', 1))['--hx-live']);
  assert.deepEqual(tokensFor({ nonsense: 1 }), tokensFor(DEFAULT_MIX));
  assert.deepEqual(START, { ...DEFAULT_MIX });                      // the shell starts on HexSuit's default
  const agreed = ['bg', 'panel', 'line', 'ink', 'dim', 'live', 'ask', 'stop', 'pass', 'font-label', 'font-data', 'chamfer'];   // CHARTER §4
  assert.ok(agreed.every(r => '--hx-' + r in tokensFor(START)));
  const chosen = { format: 'hex-mix', version: 2, weights: { hex: 1 }, parts: { icons: 'machine' } };   // one part from one core: the shell can wear it already
  assert.ok(validTokens(tokensFor(chosen)));
  assert.equal(tokensFor(chosen)['--hx-icon-close'], tokensFor(setAxis(EVEN, 'machine', 1))['--hx-icon-close']);
  assert.ok(!validTokens({ ...tokensFor(EVEN), color: 'red' }));
  const { '--hx-bg': gone, ...rest } = tokensFor(EVEN); assert.ok(gone && !validTokens(rest));
});

test('layout: split, open, close and back', () => {
  let l = L.emptyLayout();
  assert.ok(L.validLayout(l));
  l = L.open(l, 'a'); l = L.split(l, 'p1', 'row');
  assert.equal(l.active, 'p2');
  l = L.open(l, 'b'); l = L.split(l, 'p2', 'col'); l = L.open(l, 'c');
  assert.deepEqual(L.panes(l).map(p => p.feature), ['a', 'b', 'c']);
  assert.ok(L.validLayout(l));
  l = L.open(l, 'a');                                              // already open: goes there, no second copy
  assert.equal(l.active, 'p1'); assert.equal(L.panes(l).length, 3);
  l = L.close(l, 'p1');
  assert.deepEqual(L.panes(l).map(p => p.feature), ['b', 'c']); assert.ok(L.validLayout(l));
  l = L.close(L.close(l, 'p2'), 'p3');
  assert.deepEqual(L.panes(l), [{ type: 'pane', id: 'p3', feature: null }]); assert.ok(L.validLayout(l));
});
test('layout: a feature opens in an empty pane before it takes over a full one', () => {
  let l = L.split(L.open(L.emptyLayout(), 'a'), 'p1', 'row');
  l = L.setActive(l, 'p1');
  assert.equal(L.openTarget(l, 'b'), 'p2');
  assert.equal(L.openTarget(L.setActive(L.open(l, 'b'), 'p1'), 'c'), 'p1');
});
test('layout: limits and bad input', () => {
  let l = L.emptyLayout();
  for (let i = 0; i < 30; i++) l = L.split(l, l.active, i % 2 ? 'row' : 'col');
  assert.equal(L.panes(l).length, L.MAX_PANES); assert.ok(L.validLayout(l));
  assert.equal(L.setRatio(L.split(L.emptyLayout(), 'p1', 'row'), 's1', 7).root.ratio, L.RATIO.max);
  assert.equal(L.setNav(L.emptyLayout(), 5).nav, L.NAV.min);
  const two = L.split(L.emptyLayout(), 'p1', 'row');
  for (const bad of [null, {}, { ...two, active: 'p9' }, { ...two, root: { ...two.root, a: two.root.b } }, { ...two, root: { ...two.root, ratio: 0 } }, { ...two, more: 1 },
    { ...two, root: { ...two.root, a: { type: 'pane', id: 'p1', feature: 'x' }, b: { type: 'pane', id: 'p2', feature: 'x' } } }]) assert.ok(!L.validLayout(bad));
});
test('layout: the rectangles fill the area exactly', () => {
  let l = L.split(L.emptyLayout(), 'p1', 'row'); l = L.setRatio(l, 's1', 0.3); l = L.split(l, 'p2', 'col');
  const { panes, dividers } = L.place(l, 1007, 507, 7);
  assert.deepEqual(panes, [{ id: 'p1', x: 0, y: 0, w: 300, h: 507 }, { id: 'p2', x: 307, y: 0, w: 700, h: 250 }, { id: 'p3', x: 307, y: 257, w: 700, h: 250 }]);
  assert.equal([...panes, ...dividers].reduce((n, r) => n + r.w * r.h, 0), 1007 * 507);
});
test('layout: no pane is smaller than the smallest size while there is room for all, however the ratios stand', () => {
  const min = L.MIN_PANE; assert.ok(min.w >= 106 && min.h >= 40);                                  // three buttons and their margins; a head
  const split = (l, id, dir, r) => { const n = L.split(l, id, dir), s = 's' + (L.panes(n).length - 1); return L.setRatio(n, s, r); };
  let l = split(L.emptyLayout(), 'p1', 'row', .1); l = split(l, 'p1', 'row', .9); l = split(l, 'p2', 'col', .9);
  const { panes, dividers } = L.place(l, 3 * min.w + 40, 400, 7, min);
  for (const p of panes) assert.ok(p.w >= min.w && p.h >= min.h, JSON.stringify(p));
  assert.equal([...panes, ...dividers].reduce((n, r) => n + r.w * r.h, 0), (3 * min.w + 40) * 400);
  for (const d of dividers) { assert.ok(d.min <= d.at && d.at <= d.max, JSON.stringify(d)); assert.equal(d.at, (d.dir === 'row' ? d.x : d.y) - d.from); }
  // too small for all: they share what there is, and nothing falls out of the area
  const tight = L.place(l, 200, 60, 7, min); for (const p of tight.panes) assert.ok(p.w > 0 && p.h > 0 && p.x + p.w <= 200 && p.y + p.h <= 60, JSON.stringify(p));
});
test('layout: a pane is split only when both halves have the smallest size', () => {
  const min = L.MIN_PANE, one = L.emptyLayout(), can = (w, h, dir, l = one, id = 'p1') => L.canSplit(l, id, dir, w, h, 7, min);
  assert.ok(can(2 * min.w + 7, 50, 'row') && !can(2 * min.w + 6, 5000, 'row')); assert.ok(can(50, 2 * min.h + 7, 'col') && !can(5000, 2 * min.h + 6, 'col'));
  const two = L.split(one, 'p1', 'row'); assert.ok(!can(3 * min.w + 14, 800, 'row', two) && can(4 * min.w + 21, 800, 'row', two, 'p2')); assert.ok(!can(5000, 5000, 'row', one, 'p9'));
});

test('manifest: a small one is enough, a wrong one says why', () => {
  const small = { format: 'hex-feature', version: 1, id: 'notes', name: 'Jegyzet' };
  const m = readManifest(small, 'notes');
  assert.ok(m.ok); assert.equal(m.feature.mark, 'J'); assert.equal(m.feature.page, 'index.html'); assert.deepEqual(m.feature.connectors, []);
  for (const [change, why] of [[{ id: 'other' }, /differs/], [{ id: 'shell' }, /"id"/], [{ page: '../x.html' }, /"page"/], [{ page: 'https://x.html' }, /"page"/], [{ version: 2 }, /"version"/], [{ colour: 1 }, /unknown field/],
    [{ commands: [{ id: 'a', title: 'A' }, { id: 'a', title: 'B' }] }, /"commands"/], [{ documents: { note: 0 } }, /"documents"/], [{ connectors: ['x', 'x'] }, /"connectors"/], [{ name: '  ' }, /"name"/]]) {
    const r = readManifest({ ...small, ...change }, 'notes'); assert.ok(!r.ok, JSON.stringify(change)); assert.match(r.why, why);
  }
  assert.ok(!readManifest(null, 'x').ok);
});
test('palette: accents, case, word order and gaps', () => {
  const list = [{ title: 'Új panel jobbra', group: 'HEX' }, { title: 'Elválasztók ki / be', group: 'HEX' }, { title: 'Példa', group: 'Megnyitás' }, { title: 'Mai dátum beszúrása', group: 'Példa' }];
  const titles = q => search(list, q).map(c => c.title);
  assert.equal(titles('').length, 4);
  assert.deepEqual(titles('PELDA'), ['Példa', 'Mai dátum beszúrása']);
  assert.deepEqual(titles('jobbra uj'), ['Új panel jobbra']);
  assert.deepEqual(titles('dtm'), ['Mai dátum beszúrása']);
  assert.deepEqual(titles('zzz'), []);
});
test('settings: bad values fall back one by one; the page may not switch connectors on', () => {
  const s = readSettings({ dividers: false, mix: { west: 9 }, connectors: { mail: true }, junk: 1 });
  assert.equal(s.dividers, false); assert.deepEqual(s.mix, START); assert.deepEqual(s.connectors, { mail: true }); assert.ok(!('junk' in s));
  assert.deepEqual(readSettings('x'), readSettings({}));
  assert.ok(pageMaySet('dividers', true) && pageMaySet('mix', START));
  for (const [k, v] of [['connectors', {}], ['window', null], ['dividers', 1], ['toString', 1], ['__proto__', {}]]) assert.ok(!pageMaySet(k, v));
});

test('phone: settings, sizes and the page it shows', () => {
  assert.ok(P.validPhone(P.START) && pageMaySet('phone', { ...P.START, open: true, feature: 'notes' }));
  for (const bad of [{ width: 10 }, { device: 'toString' }, { device: 'none' }, { feature: '../x' }, { grew: -1 }, { more: 1 }]) assert.ok(!P.validPhone({ ...P.START, ...bad }), JSON.stringify(bad));
  for (const device of Object.keys(P.DEVICES)) for (const turned of [false, true]) {
    const d = P.screenOf({ device, turned }), k = P.fit(d, 300, 500);
    assert.equal(d.w > d.h, turned); assert.ok(k <= 1 && d.w * k <= 300.001 && d.h * k <= 500.001);
  }
  assert.equal(P.fit({ w: 360, h: 800 }, 2000, 2000), 1);
  assert.equal(P.clampWidth(5), P.WIDTH.min); assert.equal(P.clampWidth(600, 400), 400); assert.equal(P.clampWidth(600, 10), P.WIDTH.min);
  const small = { format: 'hex-feature', version: 1, id: 'notes', name: 'Jegyzet' }, page = phone => P.phonePage(readManifest({ ...small, ...phone }, 'notes').feature);
  assert.equal(page({}), 'index.html'); assert.equal(page({ phone: { page: 'phone.html' } }), 'phone.html'); assert.equal(page({ phone: false }), null);
  for (const phone of [{ page: '../x.html' }, {}, 'phone.html', null]) assert.ok(!readManifest({ ...small, phone }, 'notes').ok);
});
test('phone: the window grows to the right, moves only at the edge of the screen, and shrinks back', () => {
  const area = { x: 0, y: 0, width: 1920, height: 1040 }, b = { x: 100, y: 50, width: 1280, height: 800 };
  assert.deepEqual(P.grown(b, area, 387), { ...b, width: 1667 });
  assert.deepEqual(P.grown({ ...b, x: 600 }, area, 387), { ...b, x: 253, width: 1667 });
  assert.deepEqual(P.grown({ ...b, width: 1800 }, area, 387), { ...b, x: 0, width: 1920 });
  assert.deepEqual(P.grown({ ...b, width: 2500 }, area, 387), { ...b, width: 2500 });
  assert.deepEqual(P.grown(P.grown(b, area, 387), area, -387), b);
  assert.equal(P.grown({ ...b, width: 800 }, area, -387).width, 720);
});

const code = c => e => e.code === c;
test('connectors: off at first, only for a feature that names it, only while on', async () => {
  const seen = [], on = {};
  const mail = { id: 'mail', name: 'Mail', about: 'A made-up one.', start: () => { seen.push('start'); }, stop: () => { seen.push('stop'); },
    actions: { echo: { check: v => typeof v === 'string', run: async v => ({ v }) }, odd: { check: () => true, run: async () => new Date() } } };
  const c = createConnectors({ list: [mail], isOn: id => on[id], setOn: (id, v) => { on[id] = v; } });
  const may = { connectors: ['mail'] }, mayNot = { connectors: [] };
  await c.startAll(assert.fail);
  assert.deepEqual(c.list(), [{ id: 'mail', name: 'Mail', about: 'A made-up one.', on: false }]); assert.deepEqual(seen, []);
  await assert.rejects(c.call(may, 'mail', 'echo', 'x'), code('connector-off'));
  await c.turn('mail', true);
  assert.deepEqual(await c.call(may, 'mail', 'echo', 'x'), { v: 'x' });
  await assert.rejects(c.call(mayNot, 'mail', 'echo', 'x'), code('not-in-manifest'));
  await assert.rejects(c.call(may, 'mail', 'echo', 5), code('bad-request'));
  await assert.rejects(c.call(may, 'mail', 'toString', 5), code('bad-request'));
  await assert.rejects(c.call(may, 'mail', 'odd', null), code('bad-answer'));
  await assert.rejects(c.call(may, 'none', 'echo', 'x'), code('no-connector'));
  await c.turn('mail', false);
  assert.deepEqual(seen, ['start', 'stop']); assert.equal(on.mail, false);
});
test('connectors: one that cannot start, or cannot be saved, stays off', async () => {
  const base = { name: 'X', about: 'Made up.', actions: {} };
  let saved = false, stopped = 0;
  const bad = createConnectors({ list: [{ ...base, id: 'x', start: () => { throw new Error('no'); } }], isOn: () => true, setOn: () => { saved = true; } });
  const failed = []; await bad.startAll(id => failed.push(id));
  assert.deepEqual(failed, ['x']); await assert.rejects(bad.turn('x', true)); assert.equal(bad.list()[0].on, false); assert.equal(saved, false);
  const full = createConnectors({ list: [{ ...base, id: 'y', stop: () => { stopped++; } }], isOn: () => false, setOn: () => { throw new Error('disk full'); } });
  await assert.rejects(full.turn('y', true)); assert.equal(full.list()[0].on, false); assert.equal(stopped, 1);
  assert.throws(() => createConnectors({ list: [{ id: 'z' }], isOn: () => false, setOn() {} }));
});
test('connectors: one with work running gets the host, says what it holds, and cannot be switched off until it is free', async () => {
  let work = '', got = null; const on = {}, news = [];
  const mail = { id: 'mail', name: 'Mail', about: 'A made-up one.', actions: {}, start: h => { got = h; h.emit({ n: 1 }); }, holds: () => work };
  const c = createConnectors({ list: [mail], isOn: id => on[id], setOn: (id, v) => { on[id] = v; }, host: id => ({ home: 'x/' + id, emit: d => news.push([id, d]) }) });
  work = 'One letter is being sent.';
  assert.deepEqual(c.holding(), [], 'one that is off holds nothing');
  await c.turn('mail', true);
  assert.equal(got.home, 'x/mail'); assert.deepEqual(news, [['mail', { n: 1 }]]);
  assert.deepEqual(c.holding(), [{ id: 'mail', text: work }]);
  await assert.rejects(c.turn('mail', false), code('connector-busy')); assert.equal(on.mail, true); assert.equal(c.list()[0].on, true);
  work = '';
  await c.turn('mail', false); assert.equal(on.mail, false); assert.deepEqual(c.holding(), []);
});

test('look: the scales say what appears where, and the particles follow the motion scale', async () => {
  const { STEPS, specksFor } = await import('../core/look.mjs'), { T } = await import('../ui/text.mjs'), { START, setAxis } = await import('../core/mix.mjs');
  for (const k of ['detail', 'motion']) for (const s of Object.keys(T.scales.steps[k])) assert.equal(typeof STEPS[k][s], 'number', k + ': ' + s);
  const at = v => { const s = specksFor(setAxis(START, 'motion', v)); return [s.work, s.lock, s.burst, s.swarm].map(n => n > 0); };
  assert.deepEqual([0, .5, .6, .7, .8].map(at), [[false, false, false, false], [true, false, false, false], [true, true, false, false], [true, true, true, false], [true, true, true, true]]);
  assert.equal(START.motion, .5);                                   // the Founder's start value, 2026-12-22
  assert.deepEqual(structuredClone(specksFor(START)), specksFor(START));   // it travels to the feature pages as a message
});

test('names: lists a person reads are in the order of Windows Explorer', async () => {
  const { byName } = await import('../ui/client/names.mjs'), fs = await import('node:fs'), path = await import('node:path');
  const ROOT = path.join(import.meta.dirname, '..');
  assert.deepEqual(byName(['file10', 'file-2', 'file2', 'file1']), ['file1', 'file2', 'file-2', 'file10']);
  assert.deepEqual(byName([{ t: 'zebra' }, { t: 'Ágak' }, { t: 'cs\ud83d' }], x => x.t).map(x => x.t[0]), ['Á', 'c', 'z']);
  const files = ['core', 'features', 'ui', 'main'].flatMap(d => fs.globSync(d + '/**/*.mjs', { cwd: ROOT })).filter(f => !/third-party/.test(f));
  for (const f of files) assert.doesNotMatch(fs.readFileSync(path.join(ROOT, f), 'utf8'), /localeCompare|Intl\.Collator/, f + ' sorts names in its own way: use byName');
});
