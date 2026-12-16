// Asztal 2.0, A2-3 spike: the session-default preset on today's 4 × 4 Lapok, and the Environment tile (shell/lib/envtile.js).
// The window behaviour and the look are checked in real Electron by shell/selftest/a2-3-spike.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const L = require('../shell/lib/sheets.js');
const E = require('../shell/lib/envtile.js');

const DASH = path.join(__dirname, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(DASH, 'config', 'sheets.json'), 'utf8'));
const preset = cfg.presets.find(p => p.id === 'session-default');

test('session-default: a valid preset, the terminal on the middle 2 × 2 with the keyboard, Changes, Files and Environment around it', () => {
  assert.ok(preset);
  assert.equal(preset.level, 'dev');
  assert.equal(L.validPreset({ id: preset.id, name: preset.hu, wins: preset.wins, focus: preset.focus }), '');
  const at = w => w.open + '@' + w.c + ',' + w.r + ' ' + w.w + 'x' + w.h;
  assert.deepEqual(preset.wins.map(at), ['pane:term@1,1 2x2', 'pane:git@0,0 1x4', 'pane:files@3,0 1x4', 'pane:empty@1,3 2x1']);
  assert.equal(preset.wins[preset.focus].open, 'pane:term');
  assert.ok(E.isEnv(preset.wins[3].state));
});

test('the preset becomes a sheet whose windows keep their states, Environment included', () => {
  const wins = L.fromPreset(L.empty(), { id: preset.id, name: preset.hu, wins: preset.wins, focus: preset.focus }, null, []);
  const doc = L.addSheet(L.empty(), preset.hu, wins);
  assert.ok(L.validate(doc).ok);
  assert.deepEqual(doc.sheets[0].wins.map(w => w.kind), ['term', 'git', 'files', 'empty']);
  assert.deepEqual(doc.sheets[0].wins[3].state, { tile: 'env' });
  assert.equal(L.presetFocus(preset, doc.sheets[0].wins), doc.sheets[0].wins[0].id);
});

test('the page loads the tile after the empty pane it wraps, and its style sheet', () => {
  const html = fs.readFileSync(path.join(DASH, 'page', 'vrg-desktop.html'), 'utf8');
  assert.ok(html.indexOf('panes/empty.js') < html.indexOf('../shell/lib/envtile.js'));
  assert.ok(html.includes('href="a2-session.css"'));
});

test('install: only state { tile: "env" } draws the tile; any other empty pane behaves as before', () => {
  const calls = [];
  const win = { VRGPanes: { empty: { mount(el, state) { calls.push(['mount', state]); }, unmount() { calls.push(['unmount']); }, state() { return {}; } } } };
  assert.equal(E.install(win), true);
  assert.equal(E.install(win), false, 'never wrapped twice');
  const pane = Object.create(win.VRGPanes.empty);
  pane.mount({}, {}, {});
  pane.unmount();
  assert.deepEqual(pane.state(), {});
  assert.deepEqual(calls.map(c => c[0]), ['mount', 'unmount']);
});

test('outputs: the newest first, and a file that is not the Archive index gives none', () => {
  const text = '\uFEFF' + JSON.stringify({ items: [{ title: 'old', created: '2026-01-01' }, { title: 'new', created: '2026-01-02', updated: '2026-02-01' }, { nope: 1 }] });
  assert.deepEqual(E.outputs(text, 5), [{ title: 'new', date: '2026-02-01' }, { title: 'old', date: '2026-01-01' }]);
  assert.deepEqual(E.outputs('not json'), []);
  assert.deepEqual(E.outputs('{}'), []);
});

test('short: a list is cut with a count, an empty one says so', () => {
  assert.equal(E.short([]), 'nincs');
  assert.equal(E.short(['a', 'b', 'c'], 2), 'a, b +1');
});

// a fake of the page's two read channels over a small tree
function fakeVrg(tree, files = {}) {
  let n = 0;
  const handles = new Map();
  const handle = (name, node) => { const h = 'h' + (++n); handles.set(h, { name, node }); return h; };
  const rootHandle = handle('', tree);
  const writes = [];
  return {
    writes,
    fs: {
      roots: async () => ({ ok: true, roots: [{ root: 'root:repo', handle: rootHandle }] }),
      list: async h => ({ ok: true, items: Object.entries(handles.get(h).node).map(([name, v]) => ({ name, kind: typeof v === 'string' ? 'file' : 'dir', handle: handle(name, v) })) }),
      read: async h => ({ ok: true, kind: 'text', truncated: false, text: handles.get(h).node }),
    },
    git: {
      repos: async () => ({ ok: true, repos: [{ id: 'other' }, { id: 'planner' }] }),
      status: async id => ({ ok: true, branch: 'dn/x', upstream: 'origin/dn/x', ahead: 2, behind: 0, checkout: 'C:\\w\\' + id }),
      worktrees: async () => ({ ok: true, worktrees: [{ branch: 'main' }, { branch: 'dn/x' }] }),
    },
  };
}

test('collect: worktree, instructions, agents and skills, mods, tools, outputs and memory, read only', async () => {
  const vrg = fakeVrg({
    'CLAUDE.md': 'x', 'GO-MAIN.md': 'x',
    '.claude': { 'settings.json': '{}', agents: { 'teddy.md': 'x' }, skills: { s1: {} } },
    ModKit: { 'vrg-link': {}, profiles: {} },
    tools: { 'a.js': 'x', prompts: { 'p.txt': 'x' } },
    Archive: { 'index.json': JSON.stringify({ items: [{ title: 'T', created: '2026-12-01' }] }) },
  });
  const parts = await E.collect(vrg);
  const by = Object.fromEntries(parts.map(p => [p.id, p.lines.join('\n')]));
  assert.deepEqual(parts.map(p => p.id), ['worktree', 'instructions', 'agents', 'mods', 'tools', 'outputs', 'memory']);
  assert.match(by.worktree, /Ág: dn\/x \(\+2 \/ −0\)\nMappa: w\\planner\nMunkafák: main, dn\/x/);
  assert.match(by.instructions, /CLAUDE\.md\nKódszavak \(GO\): 1\n\.claude: settings\.json/);
  assert.match(by.agents, /Ügynökök: teddy\nSkillek: s1/);
  assert.equal(by.mods, 'vrg-link');
  assert.match(by.tools, /1 szkript\nPromptok: p/);
  assert.equal(by.outputs, '2026-12-01  T');
});

test('collect: with no channels every part that needs one says so, nothing throws', async () => {
  const parts = await E.collect({});
  assert.deepEqual(parts.map(p => p.id), ['worktree', 'instructions', 'outputs', 'memory']);
  assert.deepEqual(parts[0].lines, ['nem olvasható']);
});
