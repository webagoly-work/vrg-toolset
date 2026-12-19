// node --test Otletter/app/test/
// The harness contracts (docs/otlettar/HARNESS.md): every feature stub exists with its owner, the registries keep their
// interfaces, the providers stay request-only, and nothing outside Otletter/ is loaded (the non-VRG rule).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { loadApp, OTL } = require('../tools/load-app.js');

const STUBS = [
  ['bodies', 'living-ferro', 'F2', 'app/bodies/living/index.js'],
  ['engines', 'generative', 'F1', 'app/engines/generative/index.js'],
  ['engines', 'words', 'F4', 'app/engines/words/index.js'],
  ['inputs', 'camera', 'F3', 'app/inputs/camera/index.js'],
  ['inputs', 'voice', 'F4', 'app/inputs/voice/index.js'],
  ['sync', 'room', 'F5', 'app/sync/index.js'],
  ['providers', 'data-vault', 'F5', 'app/providers/index.js'],
];

test('every feature has its own entry file, loaded by the shell (a stub until the feature replaces it)', () => {
  const { App, loaded } = loadApp();
  for (const [reg, id, owner, file] of STUBS) {
    assert.ok(loaded.includes(file), file + ' is loaded');
    const e = App[reg].get(id);
    assert.ok(e, `${reg}.${id} is registered`);
    if (e.planned) assert.equal(e.owner, owner, `${reg}.${id} names its owner`);
  }
});

test('the shell registers what the page needs: pointer + typed inputs, local + served sync, the offline engine', () => {
  const { App } = loadApp();
  assert.equal(App.inputs.active().map(x => x.id).sort().filter(x => ['pointer', 'typed'].includes(x)).join(','), 'pointer,typed');
  for (const id of ['local', 'served']) assert.ok(App.sync.get(id) && !App.sync.get(id).planned, id);
  const off = App.engines.get('offline');
  for (const m of ['embody', 'seeds', 'fuse']) assert.equal(typeof off[m], 'function', 'offline.' + m);
  assert.equal(off.offline, true); assert.equal(off.inferred, false);
  for (const e of App.engines.list()) assert.equal(typeof e.offline, 'boolean', e.id + ' says whether it is offline');
});

test('providers are request-only: the Data Vault stub refuses unknown kinds and has no build method', async () => {
  const { App } = loadApp();
  const dv = App.providers.get('data-vault');
  assert.deepEqual([...dv.kinds], ['cell', 'block', 'build']);
  assert.equal((await dv.request('build', {})).status, 'not-connected');
  await assert.rejects(dv.request('run', {}), /unknown request kind/);
  for (const p of App.providers.list()) for (const k of Object.keys(p)) assert.ok(!/^(build|compile|assemble|run|exec)/i.test(k), `${p.id}.${k}: no building on our side`);
});

test('shared rooms are a stub: they refuse until F5\'s design is built', () => {
  const { App } = loadApp();
  assert.throws(() => App.sync.get('room').save('{}'), /not built/);
});

// the non-VRG rule (HARNESS.md §6): no script, import, require or fetch of anything outside Otletter/
const NON_VRG = ['app', 'core', 'engine', 'bodies', 'face', 'words', 'forks'];
function walk(dir, out) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (/\.(m?js|html|css)$/.test(e.name)) out.push(p);
  }
  return out;
}
test('non-VRG rule: the app and its feature folders load nothing from outside Otletter/', () => {
  const files = NON_VRG.flatMap(d => walk(path.join(OTL, d), []));
  assert.ok(files.length > 10);
  const bad = [];
  const ref = /(?:require\(\s*|import\s*\(?\s*|from\s+|src\s*=\s*|href\s*=\s*|fetch\(\s*|url\(\s*)['"]([^'"]+)['"]/g;
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    for (const m of text.matchAll(ref)) {
      const target = m[1];
      if (/^(node:|https?:|data:|#|mailto:)/.test(target) || /^[a-z@][\w./-]*$/i.test(target) && !target.includes('/')) continue;   // node builtins, same-folder names
      if (!target.startsWith('.') && !target.startsWith('/')) continue;
      const resolved = path.resolve(path.dirname(f), target.startsWith('/') ? path.join(OTL, target) : target);
      if (!resolved.startsWith(OTL + path.sep)) bad.push(path.relative(OTL, f) + ' → ' + target);
    }
    if (/\b(shared|Mobile|MindMap|Stack|launcher)\/[\w-]+\.(js|css|html)/.test(text) && !/HARNESS|non-VRG|provenance/i.test(text.slice(0, 600))) bad.push(path.relative(OTL, f) + ' names a VRG path');
  }
  assert.deepEqual(bad, []);
});
