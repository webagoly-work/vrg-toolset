import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readJson, writeJson } from '../main/files.mjs';
import { createStorage, inside } from '../main/storage.mjs';
import { scanFeatures } from '../main/features.mjs';
import { createScheme, frameMayGo } from '../main/scheme.mjs';
import { createIpc } from '../main/ipc.mjs';
import { CONNECTORS } from '../connectors/index.mjs';
import { emptyLayout, split } from '../core/layout.mjs';
import { ROLES, tokensFor } from '../core/look.mjs';
import { START } from '../core/mix.mjs';

const ROOT = path.join(import.meta.dirname, '..');
const tmp = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-test-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const code = c => e => e.code === c;
const KIND = { format: 'hex-t', version: 2, check: d => typeof d.n === 'number' };
const doc = n => ({ format: 'hex-t', version: 2, n });

test('files: written, read back, and the one before is kept', t => {
  const f = path.join(tmp(t), 'deep', 'a.json');
  assert.equal(readJson(f, KIND).state, 'missing');
  writeJson(f, KIND, doc(1)); writeJson(f, KIND, doc(2));
  assert.deepEqual(readJson(f, KIND), { state: 'ok', doc: doc(2) });
  assert.equal(JSON.parse(fs.readFileSync(f + '.bak', 'utf8')).n, 1);
  assert.deepEqual(fs.readdirSync(path.dirname(f)).sort(), ['a.json', 'a.json.bak']);
  assert.throws(() => writeJson(f, KIND, { ...doc(3), n: 'x' }), code('bad-document'));
});
test('files: a cut-off or lost file comes back from .bak, and the broken one is kept', t => {
  const f = path.join(tmp(t), 'a.json');
  writeJson(f, KIND, doc(1)); writeJson(f, KIND, doc(2));
  fs.writeFileSync(f, '{"format":"hex-t","ver');
  assert.deepEqual(readJson(f, KIND), { state: 'ok', doc: doc(1), recovered: true });
  writeJson(f, KIND, doc(3));
  assert.equal(readJson(f, KIND).doc.n, 3);
  assert.equal(JSON.parse(fs.readFileSync(f + '.bak', 'utf8')).n, 1, 'the good .bak was not replaced by the broken file');
  assert.equal(fs.readdirSync(path.dirname(f)).filter(n => n.includes('.broken-')).length, 1);
  fs.rmSync(f); assert.equal(readJson(f, KIND).recovered, true);
});
test('files: another program\'s or a newer file is never overwritten', t => {
  const f = path.join(tmp(t), 'a.json');
  for (const [text, state] of [['{"format":"else","version":1}', 'foreign'], ['{"format":"hex-t","version":3,"n":1}', 'newer']]) {
    fs.writeFileSync(f, text);
    assert.equal(readJson(f, KIND).state, state);
    assert.throws(() => writeJson(f, KIND, doc(1)), code(state));
    assert.equal(fs.readFileSync(f, 'utf8'), text);
  }
});

const F = { id: 'notes', documents: { note: 2 } };
test('storage: settings, layout and documents survive a restart', t => {
  const home = tmp(t), open = () => createStorage({ home, repo: ROOT });
  const a = open(), l = split(emptyLayout(), 'p1', 'row');
  assert.equal(a.readDoc(F, 'note'), null);
  a.setSetting('dividers', false); a.setLayout(l); a.writeDoc(F, 'note', { text: 'őű' });
  const b = open();
  assert.equal(b.settings().dividers, false); assert.deepEqual(b.layout(), l); assert.deepEqual(b.problems, []);
  assert.deepEqual(b.readDoc(F, 'note'), { version: 2, data: { text: 'őű' } });
  assert.deepEqual(b.readDoc({ ...F, documents: { note: 3 } }, 'note').version, 2, 'an older version is handed over for the feature to convert');
  const older = { ...F, documents: { note: 1 } };
  assert.throws(() => b.readDoc(older, 'note'), code('newer')); assert.throws(() => b.writeDoc(older, 'note', 1), code('newer'));
});
test('storage: a broken settings file is reported, a key of a newer HEX is kept', t => {
  const home = tmp(t), f = path.join(home, 'data', 'shell', 'settings.json');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ format: 'hex-settings', version: 1, values: { dividers: false, future: 5 } }));
  createStorage({ home, repo: ROOT }).setSetting('dividers', true);
  assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).values.future, 5);
  fs.writeFileSync(f, 'x'); fs.rmSync(f + '.bak');
  const s = createStorage({ home, repo: ROOT });
  assert.deepEqual(s.problems, [{ file: 'settings', state: 'broken' }]); assert.equal(s.settings().dividers, true);
});
test('storage: a setting that fails its check stays in the file, and is reported, until that setting is changed', t => {
  const home = tmp(t), f = path.join(home, 'data', 'shell', 'settings.json'), saved = () => JSON.parse(fs.readFileSync(f, 'utf8')).values;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const v2 = { format: 'hex-mix', version: 2, weights: { hex: 1 }, parts: { icons: 'machine' } }, off = { format: 'hex-mix', version: 1, west: .1, hex: .2, tech: .3, machine: .3999 };
  for (const mix of [v2, off]) {
    fs.writeFileSync(f, JSON.stringify({ format: 'hex-settings', version: 1, values: { mix, phone: 5, dividers: false } }));
    const s = createStorage({ home, repo: ROOT });
    assert.deepEqual(s.problems, [{ file: 'settings', state: 'kept', key: 'mix' }, { file: 'settings', state: 'kept', key: 'phone' }]);
    assert.deepEqual(s.settings().mix, START); assert.equal(s.settings().dividers, false);
    s.setSetting('window', { bounds: { x: 0, y: 0, width: 900, height: 700 }, max: false });        // what closing the window does
    s.setSetting('dividers', true);
    assert.deepEqual(saved().mix, mix); assert.equal(saved().phone, 5); assert.equal(saved().window.bounds.width, 900);
    assert.deepEqual(createStorage({ home, repo: ROOT }).problems.length, 2, 'the next start says it again');
    s.setSetting('mix', START);
    assert.deepEqual(saved().mix, START); assert.equal(saved().phone, 5); assert.deepEqual(s.problems.map(p => p.key), ['phone']);
    fs.rmSync(f + '.bak');
  }
});
test('storage: never inside the program folder', () => {
  assert.throws(() => createStorage({ home: path.join(ROOT, 'data'), repo: ROOT }));
  assert.throws(() => createStorage({ home: 'data', repo: ROOT }));
  assert.ok(inside(ROOT, path.join(ROOT, '..x')) && !inside(ROOT, path.join(ROOT, '..')) && !inside(ROOT, ROOT + '-data'));
});

test('features: a folder adds one, a faulty one is reported and the rest still load', t => {
  const d = tmp(t), put = (n, m, page = true) => { fs.mkdirSync(path.join(d, n)); if (m) fs.writeFileSync(path.join(d, n, 'feature.json'), typeof m === 'string' ? m : JSON.stringify(m)); if (page) fs.writeFileSync(path.join(d, n, 'index.html'), ''); };
  const m = (id, more) => ({ format: 'hex-feature', version: 1, id, name: id, ...more });
  put('late', m('late', { order: 5 })); put('early', m('early', { order: 1 })); put('cut', '{'); put('none', null); put('wrong', m('else')); put('pageless', m('pageless'), false); put('_draft', null); put('phoneless', m('phoneless', { phone: { page: 'phone.html' } }));
  const r = scanFeatures(d);
  assert.deepEqual(r.features.map(f => f.id), ['early', 'late']);
  assert.deepEqual(r.problems.map(p => p.folder).sort(), ['cut', 'none', 'pageless', 'phoneless', 'wrong']);
});
test('features: the ones in the repo are all valid, and name only connectors that exist', () => {
  const r = scanFeatures(path.join(ROOT, 'features'));
  assert.deepEqual(r.problems, []); assert.ok(r.features.some(f => f.id === 'example'));
  assert.deepEqual(CONNECTORS.map(c => c.id), ['claude-code', 'hex-stack']);
  for (const f of r.features) for (const c of f.connectors) assert.ok(CONNECTORS.some(x => x.id === c), f.id + ' names ' + c);
});

test('scheme: serves the shell and the features, nothing beside them', () => {
  const s = createScheme({ root: ROOT, isFeature: id => id === 'example' }), file = u => { const r = s.resolve(u); return r.file ? path.relative(ROOT, r.file).split(path.sep).join('/') : r.status; };
  assert.equal(file('hex-app://shell/index.html'), 'ui/index.html');
  assert.equal(file('hex-app://shell/core/mix.mjs'), 'core/mix.mjs');
  assert.equal(file('hex-app://example/index.html'), 'features/example/index.html');
  assert.equal(file('hex-app://example/_hex/client.mjs'), 'ui/client/client.mjs');
  assert.equal(file('hex-app://shell/design/hex-mix.js'), '../design/hex-mix.js');
  assert.equal(file('hex-app://example/ground/matter/core/text.mjs'), '../ground/matter/core/text.mjs');
  for (const u of ['hex-app://example/ground/matter/SPEC.md', 'hex-app://example/ground/matter/core/..%2fcli.mjs', 'hex-app://shell/ground/matter/cli.mjs']) assert.ok(!s.resolve(u).file, u);
  assert.equal(file('hex-app://example/_hex/design/fonts/fonts.css'), '../design/fonts/fonts.css');
  for (const u of ['hex-app://shell/design/..%2fdesktop/package.json', 'hex-app://shell/design', 'hex-app://example/design/hex-mix.js', 'hex-app://example/%2e%2e/%2e%2e/package.json', 'hex-app://example/..%5c..%5cpackage.json', 'hex-app://shell/C:%5cWindows%5cwin.ini', 'hex-app://shell/index.html.', 'hex-app://shell/index.html::$DATA', 'hex-app://shell/',
    'hex-app://other/index.html', 'hex-app://shell/main/main.mjs', 'hex-app://shell/core', 'hex-app://example:8/index.html', 'https://shell/index.html', 'x']) assert.equal(typeof file(u), 'number', u);
  assert.match(s.resolve('hex-app://example/index.html').csp, /default-src 'none'/);
});
test('scheme: where a frame may go', () => {
  const go = (from, to, isMain = false) => frameMayGo({ isMain, from, to, isFeature: id => id === 'a' || id === 'b' });
  assert.ok(go('', 'hex-app://a/index.html') && go('about:blank', 'hex-app://a/x.html') && go('hex-app://a/index.html', 'hex-app://a/two.html'));
  for (const [f, u, m] of [['hex-app://a/', 'hex-app://b/'], ['hex-app://a/', 'https://a/'], ['', 'hex-app://shell/index.html'], ['', 'hex-app://c/'], ['', 'file:///c:/x'], ['', 'javascript:1'], ['hex-app://shell/index.html', 'hex-app://a/', true]]) assert.ok(!go(f, u, m), u);
});

test('ipc: only the shell page in the top frame, only checked arguments, no inner detail in an error', async () => {
  const h = {}, ipc = createIpc({ ipcMain: { handle: (n, f) => { h[n] = f; } }, shellPage: 'hex-app://shell/index.html', log() {} });
  ipc.on('a', v => v === 1, () => 'yes'); ipc.on('boom', () => true, () => { throw new Error('C:\\secret'); }); ipc.on('known', () => true, () => { throw Object.assign(new Error(), { code: 'newer' }); });
  assert.throws(() => ipc.on('a', () => true, () => 1));
  const from = (url, parent = null) => ({ senderFrame: { url, parent } }), shell = from('hex-app://shell/index.html'), no = { ok: false, code: 'bad-request' };
  assert.deepEqual(await h['hex:a'](shell, 1), { ok: true, value: 'yes' });
  assert.deepEqual(await h['hex:a'](shell, 2), no);
  for (const e of [from('hex-app://example/index.html', {}), from('hex-app://shell/index.html', {}), from('https://x/'), {}]) assert.deepEqual(await h['hex:a'](e, 1), no);
  assert.deepEqual(await h['hex:boom'](shell), { ok: false, code: 'error' });
  assert.deepEqual(await h['hex:known'](shell), { ok: false, code: 'newer' });
});
test('ipc: the preload\'s list and the main process agree', () => {
  const main = [...fs.readFileSync(path.join(ROOT, 'main/main.mjs'), 'utf8').matchAll(/ipc\.on\('([^']+)'/g)].map(m => m[1]).sort();
  const pre = eval(/CALLS = (\[[^\]]+\])/.exec(fs.readFileSync(path.join(ROOT, 'main/preload.cjs'), 'utf8'))[1]).sort();
  assert.deepEqual(pre, main);
});
test('look: no colour or font is written into the shell\'s or the client\'s styles', () => {
  const files = ['ui/shell.css', 'ui/client/base.css', ...fs.globSync('features/*/*.css', { cwd: ROOT })];
  for (const f of files) {
    const css = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(css, /#[0-9a-f]{3,8}\s*[;,)}]|\b(rgb|hsl|oklch|lab)a?\(|:\s*(white|black|red|gr[ae]y)\b/i, f);
    for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(ROLES.includes(name), f + ' uses ' + name);
    for (const [, v] of css.matchAll(/font-family:\s*([^;]+)/g)) assert.match(v, /^var\(--hx-font-/, f);
  }
});
test('look: a value that can be "none" never stands in a list of shadows or transitions, where it would undo the whole line', () => {
  const none = new Set(), of = Math.round;
  for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4 - a; b++) for (let c = 0; c <= 4 - a - b; c++) for (const detail of [0, .2, .5, 1])
    for (const [k, v] of Object.entries(tokensFor({ format: 'hex-mix', version: 1, west: a / 4, hex: b / 4, tech: c / 4, machine: of(4 - a - b - c) / 4, detail, motion: detail }))) if (v === 'none') none.add(k);
  assert.ok(none.size > 5);
  for (const f of ['../design/hex.css', 'ui/shell.css', 'ui/client/base.css', ...fs.globSync('features/*/*.css', { cwd: ROOT })]) {
    const css = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [line, , v] of css.matchAll(/\b(box-shadow|text-shadow|transition|filter)\s*:\s*([^;}]+)/g)) if (v.replace(/\([^()]*\)/g, '').includes(',')) for (const [, name] of v.matchAll(/var\((--[\w-]+)/g)) assert.ok(!none.has(name), `${f}: ${name} can be none in "${line}"`);
  }
});
test('look: every focus ring is at least 2 px wide', () => {
  for (const f of ['../design/hex.css', 'ui/shell.css', 'ui/client/base.css']) {
    const css = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), rings = [...css.matchAll(/outline:\s*([^;}]*--hx-focus-w[^;}]*)/g)].map(m => m[1]);
    assert.ok(rings.length, f); for (const r of rings) assert.match(r, /^max\(var\(--hx-focus-w\), 2px\) /, f);
  }
});
test('look: the shell and the client wear the cores\' own parts, not only their colours', () => {
  const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), uses = (css, names) => names.filter(n => !css.includes('var(--hx-' + n + ')'));
  const shell = ['bracket-mark', 'lock-mark', 'lock-in', 'panel-head', 'panel-mark', 'panel-lit', 'corners', 'corner', 'trace', 'row-on', 'row-over', 'row-mark', 'row-rule', 'tab-on', 'tab-over', 'btn-fill', 'btn-over', 'btn-corners',
    'field-fill', 'field-corners', 'track-fill', 'thumb-fill', 'check-on', 'glyph-fill', 'glyph-corners', 'dialog-mark', 'dialog-head', 'dialog-corners', 'scrim-image', 'enter', 'note-mark', 'empty', 'ground',
    ...['close', 'min', 'max', 'split-right', 'split-down', 'search', 'settings', 'phone', 'dividers', 'turn'].map(i => 'icon-' + i)];
  assert.deepEqual(uses(read('ui/shell.css'), shell), []);
  assert.deepEqual(uses(read('ui/client/base.css'), ['btn-fill', 'btn-over', 'btn-on', 'btn-corners', 'field-fill', 'field-corners', 'check-on', 'track-fill', 'row-mark']), []);
  for (const f of ['ui/shell.css', 'ui/client/base.css']) assert.match(read(f), /@import "design\/motion\.css"[\s\S]*prefers-reduced-motion: reduce/, f);
});
