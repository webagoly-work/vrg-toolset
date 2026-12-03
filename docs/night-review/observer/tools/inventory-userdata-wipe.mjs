// Repro for OBS-inventory-01: a saved user document this build cannot migrate
// (for example one written by a NEWER build of the app, schema_version 1.5.0)
// is replaced by an empty document on the first autosave. No quarantine copy,
// no message in the UI. This mirrors the start-up sequence of
// Inventory/src/app.js:58-74 with an in-memory localStorage.
// Exit 1 = the saved lists were destroyed (bug), 0 = they survived (fixed).
// Usage (from the repo root): node docs/night-review/observer/tools/inventory-userdata-wipe.mjs
import path from 'node:path';
import url from 'node:url';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..', '..', '..');
const imp = p => import(url.pathToFileURL(path.join(repo, 'Inventory', 'src', 'core', p)).href);
const { createStorage, createAutosave } = await imp('persistence.js');
const { createUserData, emptyDoc } = await imp('userdata.js');

const mem = new Map();
const backend = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)),
  removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; }
};

// what a newer build (or a hand-edited backup) left behind
const future = emptyDoc();
future.schema_version = '1.5.0';
future.lists = { l1: { id: 'l1', nev: 'Kovács fürdő', sorok: { 'VRG-0001': { mennyiseg: 12 } } } };
backend.setItem('vrg.inventory.userdata', JSON.stringify(future));

// --- app.js start(), lines 58-74
const errors = [];
const storage = createStorage({ storage: backend, onError: e => errors.push(e) });
const saved = storage.read('userdata');
let userdata;
try { userdata = createUserData(saved || undefined); }
catch (e) { errors.push({ op: 'userdata', error: e }); userdata = createUserData(); }
const autosave = createAutosave(storage, 'userdata', () => userdata.serialize(), { delay: 0 });
userdata.onChange(() => autosave.schedule());

// --- the user does one harmless thing: stars an item
userdata.set('VRG-0002', 'kedvenc', true);
autosave.flush();

const after = JSON.parse(backend.getItem('vrg.inventory.userdata'));
const quarantined = [...mem.keys()].filter(k => k.includes('corrupt') || k.includes('unreadable'));
console.log('load error :', errors.map(e => e.error && e.error.message).join('; ') || '(none)');
console.log('lists after:', Object.keys(after.lists || {}).length, '(were 1)');
console.log('quarantine :', quarantined.length ? quarantined.join(', ') : '(none)');
process.exit(Object.keys(after.lists || {}).length === 1 || quarantined.length ? 0 : 1);
