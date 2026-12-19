// WP-67: the 1×1 window face on the Lapok (Founder's answers 2026-11-29: C automatic at one cell + a per-window switch, B a dimmed
// still of the page, A an automatic sentence the window's own note overrides, A–D working pulse, counters, progress, graph, A click =
// full size and Esc back).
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
const FL = require('../shell/lib/face.js');
const settings = require('../shell/lib/settings.js');
const { createJobs } = require('../shell/lib/jobs.js');
const src = f => fs.readFileSync(path.join(DASH, f), 'utf8');
const W = (o = {}) => Object.assign({ id: 'w1', kind: 'note', c: 0, r: 0, w: 1, h: 1, max: false }, o);

// ---------------------------------------------------------------- when (C: automatic at 1×1 + a switch per window)
test('shows: automatic at one cell, never on a full window; the switch says always or never', () => {
  assert.equal(FL.shows(W(), {}), true);
  assert.equal(FL.shows(W({ w: 2 }), {}), false);
  assert.equal(FL.shows(W({ h: 2 }), {}), false);
  assert.equal(FL.shows(W({ max: true }), {}), false, 'a full window shows its page');
  assert.equal(FL.shows(W({ w: 2, h: 2 }), { w1: 'on' }), true);
  assert.equal(FL.shows(W(), { w1: 'off' }), false);
  assert.equal(FL.shows(W({ max: true }), { w1: 'on' }), false);
  assert.equal(FL.shows(W(), { other: 'off' }), true);
  assert.equal(FL.shows(null, {}), false);
});
test('switches: setMode adds, replaces and removes; validSwitches guards the setting', () => {
  let s = FL.setMode({}, 'w1', 'on');
  assert.deepEqual(s, { w1: 'on' });
  s = FL.setMode(s, 'w2', 'off');
  assert.deepEqual(s, { w1: 'on', w2: 'off' });
  s = FL.setMode(s, 'w1', 'auto');
  assert.deepEqual(s, { w2: 'off' });
  assert.deepEqual(FL.setMode(s, '../x', 'on'), { w2: 'off' }, 'a bad id is ignored');
  assert.equal(FL.mode(s, 'w2'), 'off'); assert.equal(FL.mode(s, 'w9'), 'auto');
  for (const ok of [{}, { a: 'on' }, { 'term-1': 'off' }]) assert.equal(FL.validSwitches(ok), true, JSON.stringify(ok));
  for (const bad of [null, [], { a: 'yes' }, { 'A B': 'on' }, 'on']) assert.equal(FL.validSwitches(bad), false, JSON.stringify(bad));
  const many = {}; for (let i = 0; i < 201; i++) many['w' + i] = 'on';
  assert.equal(FL.validSwitches(many), false);
});
test('settings: desk.face takes the switches, default {}', () => {
  assert.deepEqual(settings.get('desk.face'), {});
  settings.set('desk.face', { w1: 'on', w2: 'off' });
  assert.deepEqual(settings.get('desk.face'), { w1: 'on', w2: 'off' });
  assert.throws(() => settings.set('desk.face', { w1: 'maybe' }), /bad value/);
  settings.set('desk.face', {});
});

// ---------------------------------------------------------------- the sentence (A: automatic, the own note wins)
test('sentence: the note wins, then what the pane says, then the catalog line, then the kind', () => {
  assert.equal(FL.sentence({ note: 'Holnap: Kovács árajánlat', line: 'x', catalog: 'y', kind: 'note' }), 'Holnap: Kovács árajánlat');
  assert.equal(FL.sentence({ note: '  ', line: 'Az M16 tesztjei', catalog: 'y', kind: 'term' }), 'Az M16 tesztjei');
  assert.equal(FL.sentence({ catalog: 'munkaverzió', kind: 'app' }), 'munkaverzió');
  assert.equal(FL.sentence({ kind: 'mail' }), FL.KIND_LINE.mail);
  assert.equal(FL.sentence({ kind: 'nope' }), '');
  assert.ok(FL.sentence({ note: 'a'.repeat(300) }).length <= 140);
  for (const k of ['home', 'empty', 'files', 'term', 'web', 'mail', 'stack', 'chat', 'note', 'git', 'feed', 'app', 'sessions', 'controller']) assert.ok(FL.KIND_LINE[k], k);
});

// ---------------------------------------------------------------- what moves
test('termTitle: a spinning glyph is work, ✳ waits, the rest is the line', () => {
  assert.deepEqual(FL.termTitle('⠂ Futtatom a teszteket'), { busy: true, line: 'Futtatom a teszteket' });
  assert.deepEqual(FL.termTitle('✶ Gondolkodik'), { busy: true, line: 'Gondolkodik' });
  assert.deepEqual(FL.termTitle('✳ M16 hibajavítás'), { busy: false, line: 'M16 hibajavítás' });
  assert.deepEqual(FL.termTitle('C:\\Windows\\system32\\cmd.exe'), { busy: false, line: 'C:\\Windows\\system32\\cmd.exe' });
  assert.deepEqual(FL.termTitle(''), { busy: false, line: '' });
});
test('percentIn: the last real percentage, colour codes ignored; rising: only a climbing, recent reading is progress', () => {
  assert.equal(FL.percentIn('Receiving objects:  45% (450/1000)'), 45);
  assert.equal(FL.percentIn('\x1b[32m12%\x1b[0m … \x1b[32m37.5%\x1b[0m'), 37.5);
  assert.equal(FL.percentIn('no number'), null);
  assert.equal(FL.percentIn('250%'), null);
  assert.equal(FL.percentIn('1.2.5%'), null, 'a dotted version is not a percentage');
  assert.equal(FL.rising(null, 0, 10, 1000, 6000), false, 'a lone reading');
  assert.equal(FL.rising(10, 1000, 20, 2000, 6000), true);
  assert.equal(FL.rising(20, 1000, 20, 2000, 6000), false, 'standing still');
  assert.equal(FL.rising(10, 1000, 20, 9000, 6000), false, 'too old');
});
test('graph: a ring of SAMPLES; spark() draws nothing until something moved, then one path inside the box', () => {
  let s = [];
  for (let i = 0; i < 60; i++) s = FL.push(s, 0);
  assert.equal(s.length, FL.SAMPLES);
  assert.equal(FL.spark(s, 120, 24), '');
  s = FL.push(FL.push(s, 300), NaN);
  assert.equal(s[s.length - 1], 0);
  const d = FL.spark(s, 120, 24);
  assert.match(d, /^M0 23 (L[\d.]+ [\d.]+ ?)+$/);
  const ys = [...d.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map(m => +m[2]);
  assert.ok(Math.min(...ys) >= 1 && Math.max(...ys) <= 23);
});
test('counters: positive integers with a label, three at most', () => {
  assert.deepEqual(FL.counters([{ n: 3, hu: 'olvasatlan' }, { n: 0, hu: 'élő' }, { n: 1.5, hu: 'x' }, { n: 2 }, null]), [{ n: 3, hu: 'olvasatlan' }]);
  assert.equal(FL.counters([1, 2, 3, 4].map(n => ({ n, hu: 'a' }))).length, 3);
});

// ---------------------------------------------------------------- the progress of a download belongs to its web tab
test('jobs: a job may name its view; the update carries it, a bad one is dropped', async () => {
  const seen = [];
  const J = createJobs({ emit: (t, d) => seen.push([t, d]) });
  J.create({ kind: 'download', hu: 'Letöltés: a.zip', view: 'w3', run: async ctx => { ctx.progress(5, 10); } });
  J.create({ kind: 'download', hu: 'x', view: '../x y', run: async () => {} });
  await new Promise(r => setTimeout(r, 30));
  const ups = seen.filter(([t]) => t === 'update').map(([, d]) => d);
  assert.ok(ups.some(d => d.view === 'w3' && d.done === 5 && d.total === 10));
  assert.ok(ups.filter(d => d.hu === 'x').every(d => d.view === undefined));
  assert.match(src('shell/lib/web.js'), /jobs\.create\(\{ kind: 'download', hu: 'Letöltés: ' \+ name, run, view: a\.view \}\)/);
});

// ---------------------------------------------------------------- the catalog hands the Hungarian START hint to the face
test('catalog: listFor carries the START hint of an act item', () => {
  const build = require('../build.js');
  const { KINDS } = require('../shell/lib/layout.js');
  const { createCatalog } = require('../shell/lib/catalog.js');
  const C = build.collect();
  const cat = createCatalog({ file: path.join(DASH, '..', 'launcher', 'vrg-catalog.json'), collect: () => C, kinds: KINDS });
  cat.load();
  const L = cat.listFor('all');
  const planner = L.find(i => i.id === 'planner');
  assert.equal(planner.hint, C.startActs['s:1'].hint);
  assert.ok(L.every(i => typeof i.hint === 'string'));
});

// ---------------------------------------------------------------- the wiring in the page and in main
test('page: the Lapok paint the face per window, the menu has the switch, Esc goes back except in a terminal', () => {
  const s = src('page/sheets.js');
  assert.match(s, /if \(face\) face\.paint\(rec, w, FL\.shows\(w, S\.face, catalogOf\(w\)\) && !v\.covered\);/);   // WP-69: the catalog item (a widget shows its page)
  assert.match(s, /\{ hu: 'Összefoglaló lap', en: [^}]+sub: faceModes\(id\) \}/);
  assert.match(s, /\['auto', 'Automatikus \(1×1-ben\)'\], \['on', 'Mindig'\], \['off', 'Soha'\]/);
  assert.match(s, /e\.target\.closest\('\.xterm, \[data-role="sheet"\], \[data-role="sh-pick"\]'\)\) return;/);
  assert.match(s, /vrg\.on\('desktop', 'faceEsc', \(\) => faceBack\(\)\)/);
  assert.match(s, /await vrg\.call\('app', 'setting', \{ k: 'desk\.face' \}\)/);
  assert.match(src('page/frame.js'), /!el\.closest\('\[data-face="1"\]'\)/);
  const html = src('page/vrg-desktop.html');
  const at = f => html.indexOf('src="' + f + '"');
  assert.ok(at('../shell/lib/face.js') > 0 && at('face.js') > at('../shell/lib/face.js') && at('sheets.js') > at('face.js'));
  const f = src('page/face.js');
  assert.match(f, /vrg\.call\('layout', 'snapshot', \{ viewId: s\.views\[0\] \}\)/);
  assert.match(f, /SNAP_MS = 30000/);
});
test('main: snapshot of a view (hidden too, a small JPEG), the face-opened views hand their Esc back', () => {
  const m = src('shell/main.js');
  assert.match(m, /ipc\.register\('layout', 'snapshot', \{ viewId: types\.id \}/);
  assert.match(m, /capturePage\(undefined, \{ stayHidden: true, stayAwake: false \}\)/);
  assert.match(m, /img\.resize\(\{ width: 480, quality: 'good' \}\)/);
  assert.match(m, /ipc\.register\('layout', 'faceEsc', \{ viewIds: types\.arr\(types\.id, 40\) \}/);
  assert.match(m, /input\.key === 'Escape' && !input\.control && !input\.alt && !input\.shift && !input\.meta && faceEscWcs\.has\(wc\.id\)/);
});
