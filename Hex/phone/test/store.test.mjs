// The phone's storage against the desktop's own: the same files in, the same answers and the same files out.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from '../tools/build.mjs';
import { createStorage } from '../../desktop/main/storage.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-phone-store-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
build({ out: path.join(tmp, 'www') });
// In a page a path cannot climb above the root, so '../../design/' is /design/. On disk it can, so for Node the built files stand two folders down.
const lab = path.join(tmp, 'lab', 'x', 'shell'), built = path.join(tmp, 'www', 'shell');
fs.cpSync(built, lab, { recursive: true });
for (const d of ['design', 'ground']) for (const up of ['..', '../..']) fs.cpSync(path.join(built, d), path.join(lab, up, d), { recursive: true });
const load = f => import(pathToFileURL(path.join(lab, f)).href);
const { createStore } = await load('store.mjs');
const { memoryHost, androidHost, findHost } = await load('hosts.mjs');

const notes = { id: 'notes', name: 'N', documents: { note: 3 } };
const NOTE = 'data/features/notes/note.json', SET = 'data/shell/settings.json';
const doc = (o = {}) => JSON.stringify({ format: 'hex-document', version: 1, feature: 'notes', name: 'note', dataVersion: 3, savedAt: '2026-12-23T00:00:00.000Z', data: { text: 'árvíz' }, ...o }, null, 1) + '\n';
let n = 0;
function desktop(files) {
  const home = path.join(tmp, 'home' + ++n);
  for (const [p, text] of files) { fs.mkdirSync(path.dirname(path.join(home, p)), { recursive: true }); fs.writeFileSync(path.join(home, p), text); }
  const s = createStorage({ home, repo: path.join(tmp, 'www') });
  const run = f => { try { return { ok: true, value: f() ?? null }; } catch (e) { return { ok: false, code: e.code }; } };
  const all = () => new Map(fs.existsSync(home) ? fs.readdirSync(home, { recursive: true }).map(p => p.split(path.sep).join('/')).filter(p => fs.statSync(path.join(home, p)).isFile()).map(p => [p, fs.readFileSync(path.join(home, p), 'utf8')]) : []);
  return { s, read: () => run(() => s.readDoc(notes, 'note')), write: data => run(() => s.writeDoc(notes, 'note', data)), all };
}
const phone = async files => { const host = memoryHost(new Map(files)); return { host, store: await createStore({ host, features: [notes] }) }; };
// the time in a name or in a file differs from one run to the next
const still = files => [...files].map(([p, t]) => [p.replace(/broken-.*/, 'broken-*'), t.replace(/"savedAt": "[^"]*"/, '"savedAt": "*"')]).sort((a, b) => (a[0] < b[0] ? -1 : 1));

const CASES = {
  'nothing yet': [],
  'a good file': [[NOTE, doc()]],
  'older data': [[NOTE, doc({ dataVersion: 1 })]],
  'newer data': [[NOTE, doc({ dataVersion: 4 })]],
  'a newer HEX': [[NOTE, doc({ version: 2 })]],
  'another program': [[NOTE, '{"format":"other","version":1}']],
  'broken, with a good copy': [[NOTE, '{"form'], [NOTE + '.bak', doc()]],
  'broken, no copy': [[NOTE, '{"form']],
  'missing, with a good copy': [[NOTE + '.bak', doc()]],
  'broken, and the copy is newer': [[NOTE, '{"form'], [NOTE + '.bak', doc({ version: 2 })]],
  'broken, and the copy has newer data': [[NOTE, '{"form'], [NOTE + '.bak', doc({ dataVersion: 9 })]],
  'a byte order mark': [[NOTE, '\uFEFF' + doc()]],
};
for (const [name, files] of Object.entries(CASES)) {
  test('as on the desktop: ' + name, async () => {
    const d = desktop(files), { host, store } = await phone(files), at = { feature: 'notes', name: 'note' };
    assert.deepEqual(await store.call('doc.read', at), d.read());
    assert.deepEqual(await store.call('doc.write', { ...at, data: { text: 'új' } }), d.write({ text: 'új' }));
    assert.deepEqual(still(host.files), still(d.all()));
    assert.deepEqual(await store.call('doc.read', at), d.read());
  });
}

test('settings: the same file, and what this version cannot use stays in it', async () => {
  const files = [[SET, JSON.stringify({ format: 'hex-settings', version: 1, values: { mix: 'later', dividers: false, future: { a: 1 } } })]];
  const d = desktop(files), { host, store } = await phone(files);
  assert.deepEqual(store.settings(), d.s.settings());
  assert.deepEqual(store.problems, d.s.problems);
  const phoneNow = { ...store.settings().phone, feature: 'notes' };
  assert.equal((await store.call('settings.set', { key: 'phone', value: phoneNow })).ok, true);
  d.s.setSetting('phone', phoneNow);
  assert.deepEqual(still(host.files), still(d.all()));
  assert.equal(JSON.parse(host.files.get(SET)).values.mix, 'later');
  assert.equal((await store.call('settings.set', { key: 'connectors', value: {} })).code, 'bad-request');
  assert.equal((await store.call('settings.set', { key: 'mix', value: { west: 2 } })).code, 'bad-request');
});

test('a feature reaches only the documents its manifest names', async () => {
  const { host, store } = await phone([]);
  for (const [f, name] of [['notes', 'other'], ['nobody', 'note'], ['notes', '../../shell/settings'], ['notes', '__proto__']]) {
    assert.equal((await store.call('doc.write', { feature: f, name, data: 1 })).code, 'bad-request');
    assert.equal((await store.call('doc.read', { feature: f, name })).code, 'bad-request');
  }
  assert.equal((await store.call('doc.write', { feature: 'notes', name: 'note', data: { f() {} } })).code, 'bad-request');
  assert.equal((await store.call('connector.call', { feature: 'notes' })).code, 'connector-off');
  assert.equal((await store.call('toString')).code, 'bad-request');
  assert.equal(host.files.size, 0);
});

test('a disk that fails: the save says so, the old text stays, and the next save works', async () => {
  const { host, store } = await phone([[NOTE, doc()]]), write = host.write, at = { feature: 'notes', name: 'note' };
  host.write = async (p, t) => { if (p === NOTE) throw Object.assign(new Error('full'), { code: 'disk' }); return write(p, t); };
  assert.deepEqual(await store.call('doc.write', { ...at, data: 1 }), { ok: false, code: 'disk' });
  assert.equal(host.files.get(NOTE), doc());
  host.write = write;
  await Promise.all([1, 2, 3].map(i => store.call('doc.write', { ...at, data: i })));
  assert.equal((await store.call('doc.read', at)).value.data, 3);
  assert.equal(JSON.parse(host.files.get(NOTE + '.bak')).data, 2);
});

test('the Android line: every answer finds its question, whatever the order', async () => {
  const asked = [], port = { postMessage: t => asked.push(JSON.parse(t)) }, host = findHost({ hexHost: port });
  assert.equal(host.kind, 'android');
  assert.equal(findHost({}).kind, 'memory');
  const a = host.read('a'), b = host.write('b', 'szöveg'), c = host.read('c');
  assert.deepEqual(asked, [{ id: 1, do: 'read', path: 'a' }, { id: 2, do: 'write', path: 'b', text: 'szöveg' }, { id: 3, do: 'read', path: 'c' }]);
  const say = m => port.onmessage({ data: JSON.stringify(m) });
  say({ id: 3, ok: true, value: null }); say({ id: 2, ok: false, code: 'disk' }); say({ id: 1, ok: true, value: 'x' }); say({ id: 1, ok: true, value: 'y' });
  assert.equal(await a, 'x'); assert.equal(await c, null);
  await assert.rejects(b, { code: 'disk' });
  assert.equal(typeof androidHost(port).read, 'function');
});
