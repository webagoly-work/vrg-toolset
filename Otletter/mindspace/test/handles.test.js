// MindSpace · the file-handle store and re-read (features/handles.js), with a memory kv and fake handles
'use strict';
const test = require('node:test'), assert = require('node:assert');
const HL = require('../features/handles.js');

const memKV = () => { const m = new Map(); return { get: async k => m.get(k), set: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); }, keys: async () => [...m.keys()], m }; };
const fakeHandle = (name, text, perm = 'granted', grant = 'granted') => ({ kind: 'file', name, text, asked: 0,
  queryPermission: async () => perm,
  async requestPermission() { this.asked++; perm = grant; return perm; },
  async getFile() { if (this.gone) throw new Error('NotFoundError'); return { name, size: this.text.length, text: async () => this.text }; } });

test('the store keeps a handle under its idea, and only a file handle', async () => {
  const kv = memKV(), S = HL.createHandleStore(kv), h = fakeHandle('jegyzet.md', 'egy');
  assert.strictEqual(await S.put('o1', h, 'jegyzet.md'), true);
  assert.strictEqual(await S.put('o2', { kind: 'directory', name: 'mappa' }), false);
  assert.strictEqual(await S.put('', h), false);
  const r = await S.get('o1');
  assert.strictEqual(r.handle, h); assert.strictEqual(r.v, HL.V); assert.strictEqual(r.nev, 'jegyzet.md');
  assert.strictEqual(await S.has('o2'), false);
  kv.m.set('o3', { v: 99, handle: h });
  assert.strictEqual(await S.get('o3'), null, 'a record of an unknown version is refused');
  await S.del('o1'); assert.strictEqual(await S.has('o1'), false);
});

test('re-read asks for permission only when a person asked', async () => {
  const h = fakeHandle('a.txt', 'friss', 'prompt');
  await assert.rejects(HL.reread(h), /nem engedte/);
  assert.strictEqual(h.asked, 0, 'no prompt without a gesture');
  const f = await HL.reread(h, { ask: true });
  assert.strictEqual(h.asked, 1); assert.strictEqual(await f.text(), 'friss');
  const no = fakeHandle('b.txt', 'x', 'prompt', 'denied');
  await assert.rejects(HL.reread(no, { ask: true }), /nem engedte/);
  const gone = fakeHandle('c.txt', 'x'); gone.gone = true;
  await assert.rejects(HL.reread(gone), /nem érhető el/);
  await assert.rejects(HL.reread(null), /nincs fájlkapcsolat/);
});

test('support is read from the browser, never assumed', () => {
  assert.deepStrictEqual(HL.supported({}), { pick: false, drop: false, store: false });
  function DTI() {} DTI.prototype.getAsFileSystemHandle = () => null;
  assert.deepStrictEqual(HL.supported({ showOpenFilePicker() {}, DataTransferItem: DTI, indexedDB: {} }), { pick: true, drop: true, store: true });
});
