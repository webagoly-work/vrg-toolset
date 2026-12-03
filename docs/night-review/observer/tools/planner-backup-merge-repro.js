// Observer repro (read-only on the repo): does the backup bundle's merge keep the Planner's project library usable?
// Loads the REAL src/11b-backup.js in a vm with a fake localStorage, seeds the library in the shape 12-boot.js writes
// ({ id: {name, ts, data} }), merges a bundle, then does what 12-boot.js saveProject() does.
// Usage: node docs/night-review/observer/tools/planner-backup-merge-repro.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = path.join(__dirname, '..', '..', '..', '..', 'Planner', 'projects', 'varler-planner', 'src', '11b-backup.js');
function makeStore() {
  const m = new Map();
  return { get length() { return m.size; }, key: i => [...m.keys()][i] ?? null,
    getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
}
const ls = makeStore();
const ctx = { localStorage: ls, document: { readyState: 'complete', getElementById: () => null },
  setTimeout: () => 0, location: { href: 'file:///x' }, navigator: { userAgent: 'repro' }, console };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(SRC, 'utf8') + '\n;this.__VB = VBACKUP;', ctx);
const VB = ctx.__VB;
const KEY = 'villanyterv_projects_v1';
// 12-boot.js loadProjIndex / saveProjIndex / saveProject, verbatim semantics
const loadIx = () => { try { return JSON.parse(ls.getItem(KEY)) || {}; } catch (_) { return {}; } };
const saveIx = ix => ls.setItem(KEY, JSON.stringify(ix));
function saveProject(name) { const ix = loadIx(); const id = 'p' + 'new1'; ix[id] = { name, ts: 3, data: { x: 1 } }; saveIx(ix); return id; }

// the other PC's library, exported to a bundle
ls.setItem(KEY, JSON.stringify({ pOther: { name: 'Másik gép terve', ts: 2, data: { d: 2 } } }));
const bundle = VB.parse(JSON.stringify(VB.build()));
// this PC's library
ls.removeItem(KEY);
ls.setItem(KEY, JSON.stringify({ pMine: { name: 'Saját terv', ts: 1, data: { d: 1 } } }));
ls.setItem('villanyterv_current_v1', 'pMine');

const r = VB.apply(bundle, 'merge', null);
const after = JSON.parse(ls.getItem(KEY));
console.log('merge report      :', JSON.stringify(r));
console.log('library is array  :', Array.isArray(after), '| keys:', JSON.stringify(Object.keys(after)));
console.log('current id resolves:', !!loadIx()[ls.getItem('villanyterv_current_v1')]);
const id = saveProject('Új terv a merge után');
const kept = JSON.parse(ls.getItem(KEY));
console.log('new project "' + id + '" persisted:', Object.prototype.hasOwnProperty.call(kept, id), '| stored:', ls.getItem(KEY).slice(0, 160));
const bad = Array.isArray(after) || !Object.prototype.hasOwnProperty.call(kept, id);
console.log(bad ? 'BUG REPRODUCED' : 'ok');
process.exit(bad ? 1 : 0);
