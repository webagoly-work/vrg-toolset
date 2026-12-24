'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const L = require('..');
const K = require('../keystore');
const { defaultKeystorePath, checkKeystorePath } = require('../location');
const { T0, FAST, PASS, refuses } = require('./helpers');

const WIN = { platform: 'win32', env: { LOCALAPPDATA: 'C:\\Users\\x\\AppData\\Local' }, home: 'C:\\Users\\x' };
const asIs = f => f;
const win = (file, o = {}) => () => checkKeystorePath(file, { platform: 'win32', env: {}, realpath: asIs, ...o });

test('the default is local app data', () => {
  const want = 'C:\\Users\\x\\AppData\\Local\\VRG\\keys\\levelezo-keystore.json';
  assert.equal(defaultKeystorePath(WIN), want);
  assert.equal(defaultKeystorePath({ ...WIN, env: {} }), want);
  assert.equal(defaultKeystorePath({ ...WIN, env: { LOCALAPPDATA: 'relative' } }), want);
  assert.equal(defaultKeystorePath({ platform: 'linux', env: {}, home: '/home/x' }), '/home/x/.local/share/VRG/keys/levelezo-keystore.json');
  win(want)();
});

test('Windows paths inside OneDrive are refused: by name, by variable, through a junction', () => {
  for (const f of ['C:\\Users\\x\\OneDrive\\k.json', 'c:/users/x/onedrive/VRG/k.json', 'D:\\OneDrive - Cég Kft\\a\\k.json']) refuses(win(f), 'synced-folder');
  for (const v of ['OneDrive', 'OneDriveConsumer', 'OneDriveCommercial']) refuses(win('E:\\Felhő\\VRG\\k.json', { env: { [v]: 'e:\\felhő\\' } }), 'synced-folder');
  const junction = f => f.replace(/^H:\\VRG\\Shared/i, 'C:\\Users\\x\\OneDrive\\VRG-Megosztott');
  refuses(win('H:\\VRG\\Shared\\keys\\k.json', { realpath: junction }), 'synced-folder');
  // the variable itself names a junction
  refuses(win('F:\\sync\\k.json', { env: { OneDrive: 'C:\\od' }, realpath: f => f.replace(/^C:\\od/i, 'F:\\sync') }), 'synced-folder');
});

test('lookalikes outside OneDrive are allowed', () => {
  const env = { OneDrive: 'E:\\Felhő' };
  for (const f of ['E:\\Felhő2\\k.json', 'E:\\k.json', 'C:\\MyOneDrive\\k.json', 'C:\\keys\\OneDrive', 'E:\\..keys\\k.json']) win(f, { env })();
  win('C:\\k.json', { env: { OneDrive: '' } })();
});

test('a left-over OneDrive variable for a missing drive does not block saving', () => {
  const realpath = f => { if (/^z:/i.test(f)) throw Object.assign(new Error('x'), { code: 'ENOENT' }); return f; };
  win('C:\\keys\\k.json', { env: { OneDrive: 'Z:\\od' }, realpath })();
});

test('a path that cannot be resolved is refused, not trusted', () => {
  refuses(win('C:\\a\\k.json', { realpath: () => { throw Object.assign(new Error('x'), { code: 'EACCES' }); } }), 'bad-location');
  for (const f of ['', undefined, 5]) refuses(win(f), 'bad-argument');
});

test('on disk: saved and loaded in a new folder; OneDrive refused before anything is written, also through a link', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'levelezo-'));
  try {
    const id = L.createIdentity({ name: 'a', now: T0 }), file = path.join(dir, 'VRG', 'keys', 'k.json');
    assert.equal(K.saveFile(id, PASS, { file, ...FAST }), file);
    assert.equal(L.loadKeystoreFile(PASS, { file }).fingerprint, id.fingerprint);
    const cloud = path.join(dir, 'OneDrive'), link = path.join(dir, 'Shared');
    fs.mkdirSync(cloud);
    fs.symlinkSync(cloud, link, 'junction');
    for (const base of [cloud, link]) {
      const bad = path.join(base, 'keys', 'k.json');
      refuses(() => L.saveKeystoreFile(id, PASS, { file: bad }), 'synced-folder');
      refuses(() => L.writeJson(path.join(base, 'k.json'), K.save(id, PASS, FAST)), 'synced-folder');
      refuses(() => L.loadKeystoreFile(PASS, { file: bad }), 'synced-folder');
    }
    assert.deepEqual(fs.readdirSync(cloud), []);
    L.writeJson(path.join(cloud, 'other.json'), { format: 'x' });       // only the keystore is restricted
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('without an option the default path is used', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'levelezo-')), keep = { ...process.env };
  try {
    process.env.LOCALAPPDATA = process.env.XDG_DATA_HOME = dir;
    const id = L.createIdentity({ name: 'a', now: T0 });
    assert.equal(L.saveKeystoreFile(id, PASS), path.join(dir, 'VRG', 'keys', 'levelezo-keystore.json'));
    assert.equal(L.loadKeystoreFile(PASS).fingerprint, id.fingerprint);
  } finally {
    for (const k of ['LOCALAPPDATA', 'XDG_DATA_HOME']) if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k];
    fs.rmSync(dir, { recursive: true });
  }
});
