// A2-2 the tile catalogue file: config/tiles.json — the existing panes as tiles, the first Session view set (S7: Changes, Files,
// Environment around the terminal), and tools/check-catalog.js checking the tiles (exit 1 on a bad tile).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const T = require('../shell/lib/tiles.js');
const S = require('../shell/lib/sheets.js');
const { KINDS } = require('../shell/lib/layout.js');

const REPO = path.resolve(__dirname, '..', '..');
const FILE = path.join(__dirname, '..', 'config', 'tiles.json');
const cfg = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));
let catList = null;
const catalog = () => {
  if (catList) return catList;
  const { createCatalog } = require('../shell/lib/catalog.js');
  const C = createCatalog({ file: path.join(REPO, 'launcher', 'vrg-catalog.json'), collect: (snap => () => snap)(require('../build.js').collect()), kinds: KINDS });
  C.load();
  return (catList = new Map(C.listFor('all').map(i => [i.id, i])));
};

test('tiles.json opens with { format, version } and reads clean against the pane kinds and the catalogue', () => {
  const j = cfg();
  assert.deepEqual([Object.keys(j)[0], j.format, j.version], ['format', 'vrg-tile', 1]);
  const r = T.readTiles(j, { kinds: KINDS, catalog: catalog() });
  assert.equal(r.ok, true);
  assert.deepEqual(r.bad, []);
  assert.deepEqual(r.warn, [], 'every channel is one of the known ones');
  for (const t of r.tiles) assert.ok(t.en, t.id + ' has an English title');
});

test('the existing panes are tiles: every pane kind but app (an app is always a catalogue item) has at least one', () => {
  const opens = new Set(cfg().tiles.map(t => t.open));
  for (const k of KINDS) if (k !== 'app') assert.ok(opens.has('pane:' + k), 'pane:' + k + ' has a tile');
});

test('the first Session view set (S7): terminal, Changes, Files, Environment are session tiles; the shipped session-default is made of them', () => {
  const { tiles } = T.readTiles(cfg(), { kinds: KINDS });
  const ids = T.tilesFor(tiles, 'session', 'dev').map(t => t.id);
  for (const id of ['terminal', 'changes', 'files', 'env']) assert.ok(ids.includes(id), id);
  assert.equal(T.byId(tiles, 'terminal').own, 'run');
  assert.equal(T.byId(tiles, 'env').open, 'pane:empty');
  const pre = S.readShipped(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config', 'presets-2.json'), 'utf8'))).presets.find(p => p.id === 'session-default');
  assert.deepEqual(pre.wins.map(w => (T.tileOfWin(tiles, w) || {}).id), ['terminal', 'changes', 'files', 'env'], 'each window of the preset is a declared tile');
  for (const p of S.readShipped(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config', 'presets-2.json'), 'utf8'))).presets)
    for (const w of p.wins) {
      const t = T.tileOfWin(tiles, w, p.face);
      assert.ok(t, p.id + ': ' + w.open + ' is a tile');
      assert.ok(t.faces.includes(p.face), p.id + ': ' + t.id + ' is offered on the ' + p.face + ' face');
    }
});

test('scopes as ARCHITECTURE-2 §4 lists them: Browser, Notes and the Munkavaszon on both faces; members, controller, feeds on the overview', () => {
  const { tiles } = T.readTiles(cfg());
  const faces = id => T.byId(tiles, id).faces;
  for (const id of ['browser', 'notes', 'munkavaszon']) assert.deepEqual(faces(id), ['session', 'overview'], id);
  for (const id of ['members', 'control', 'feeds', 'repos', 'home']) assert.deepEqual(faces(id), ['overview'], id);
  for (const id of ['terminal', 'changes', 'files', 'env', 'side-chat']) assert.deepEqual(faces(id), ['session'], id);
  const git = { open: 'pane:git', state: {} };
  assert.equal(T.tileOfWin(tiles, git, 'session').id, 'changes');
  assert.equal(T.tileOfWin(tiles, git, 'overview').id, 'repos');
  assert.equal(T.tileOfWin(tiles, git, 'tablet').id, 'changes', 'no tile of that face: the first that fits');
});

test('check-catalog: green on the real tiles; exit 1 on a bad tile or another format', () => {
  const run = env => spawnSync(process.execPath, [path.join(REPO, 'tools', 'check-catalog.js')], { cwd: REPO, encoding: 'utf8', env: Object.assign({}, process.env, env), windowsHide: true, timeout: 120e3 });
  const ok = run({});
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /Csempek \(tiles\.json\): \d+ \(munkamenet \d+, attekintes \d+, tabla \d+\)/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-a2-2-'));
  try {
    const bad = cfg(); bad.tiles.push({ id: 'ghost', hu: 'Szellem', scope: 'session', group: 'munka', open: 'cat:nincs-ilyen', size: { w: 1, h: 1 }, level: 'user' });
    fs.writeFileSync(path.join(dir, 'bad.json'), JSON.stringify(bad));
    const r1 = run({ VRG_TILES_FILE: path.join(dir, 'bad.json') });
    assert.equal(r1.status, 1);
    assert.match(r1.stdout, /tiles\.json: tile ghost: cat-missing/);
    fs.writeFileSync(path.join(dir, 'fmt.json'), JSON.stringify({ format: 'vrg-tiles', version: 1, tiles: [] }));
    const r2 = run({ VRG_TILES_FILE: path.join(dir, 'fmt.json') });
    assert.equal(r2.status, 1);
    assert.match(r2.stdout, /tiles\.json: format/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
