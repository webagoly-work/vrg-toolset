// sweep.test.js — tools/sweep.js against a throwaway git repo in the temp folder. Never touches the real repo.
//   node --test tools/test/sweep.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const S = require('../sweep.js');

const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

// Every file under dir (outside .git) and the worktree list: the sweep must change neither.
function snapshot(dir) {
  const h = crypto.createHash('sha256');
  const walk = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (e.name === '.git') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else { h.update(p); h.update(fs.readFileSync(p)); }
    }
  };
  walk(dir);
  h.update(git(['worktree', 'list', '--porcelain'], path.join(dir, 'repo')));
  return h.digest('hex');
}

function makeRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-sweep-'));
  const repo = path.join(root, 'repo');
  fs.mkdirSync(repo);
  git(['init', '-q', '-b', 'main'], repo);
  git(['config', 'user.email', 'test@example.invalid'], repo);
  git(['config', 'user.name', 'sweep test'], repo);
  fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n');
  git(['add', '.'], repo); git(['commit', '-q', '-m', 'one'], repo);
  // merged: a branch at main's commit
  git(['worktree', 'add', '-q', '-b', 'done', path.join(root, 'wt-done')], repo);
  // active: a branch with its own commit, plus an uncommitted file
  git(['worktree', 'add', '-q', '-b', 'busy', path.join(root, 'wt-busy')], repo);
  fs.writeFileSync(path.join(root, 'wt-busy', 'b.txt'), 'b\n');
  git(['add', '.'], path.join(root, 'wt-busy')); git(['commit', '-q', '-m', 'two'], path.join(root, 'wt-busy'));
  fs.writeFileSync(path.join(root, 'wt-busy', 'scratch.txt'), 'not committed\n');
  // prunable: a worktree whose folder was removed by hand
  git(['worktree', 'add', '-q', '-b', 'lost', path.join(root, 'wt-lost')], repo);
  fs.rmSync(path.join(root, 'wt-lost'), { recursive: true, force: true });
  return { root, repo };
}

test('worktrees: merged, active (with uncommitted work), prunable; the main checkout is not listed', () => {
  const { root, repo } = makeRepo();
  try {
    const items = S.worktrees({ repo, now: Date.now(), olderThanDays: 14 });
    const by = Object.fromEntries(items.map(i => [i.branch, i]));
    assert.strictEqual(items.length, 3);
    assert.strictEqual(by.done.state, 'merged');
    assert.strictEqual(by.busy.state, 'active');
    assert.strictEqual(by.busy.dirty, 1);
    assert.strictEqual(by.lost.state, 'prunable');
    assert.match(by.lost.how, /git worktree prune/);
    assert.match(by.done.how, /^check, then: git worktree remove/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('worktrees: untouched for longer than --older-than = old', () => {
  const { root, repo } = makeRepo();
  try {
    const items = S.worktrees({ repo, now: Date.now() + 30 * 86400000, olderThanDays: 14 });
    const busy = items.find(i => i.branch === 'busy');
    assert.strictEqual(busy.state, 'old');
    assert.ok(busy.ageDays >= 29);
    assert.match(busy.how, /1 uncommitted change\(s\): look first/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('servers: a listening port is "running", a closed one "down"', async () => {
  const srv = net.createServer(() => {}).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const open = srv.address().port;
  const closed = await new Promise(r => { const t = net.createServer().listen(0, '127.0.0.1', () => { const p = t.address().port; t.close(() => r(p)); }); });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-sweep-reg-'));
  const reg = path.join(dir, 'vrg-menu.json');
  fs.writeFileSync(reg, JSON.stringify({ servers: [{ key: '1', id: 'a', name: 'Áramkör szerver', port: open }, { key: '2', id: 'b', name: 'B', port: closed }] }));
  try {
    const r = await S.servers({ registry: reg });
    assert.strictEqual(r.items.find(i => i.id === 'a').state, 'running');
    assert.strictEqual(r.items.find(i => i.id === 'b').state, 'down');
    const bad = await S.servers({ registry: path.join(dir, 'missing.json') });
    assert.match(bad.error, /registry unreadable/);
  } finally { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('containment: inbox copies and outbox files listed, self-reports and sessions skipped, a stranger format refused', () => {
  const now = Date.parse('2026-12-19T12:00:00Z');
  const fp = {
    format: 'vrg-containment-footprint', version: 1, kit: 'K',
    footprint: {
      folders: [
        { name: 'inbox', path: 'K\\exchange\\inbox', entries: [{ name: '20261101-101010', files: 1, bytes: 2048, modified: '2026-11-01T10:10:10' }] },
        { name: 'outbox', path: 'K\\exchange\\outbox', entries: [{ name: '_vrg-self-report-20261219-000000.json', files: 1, bytes: 90, modified: '2026-12-19T00:00:00' },
          { name: 'notes.txt', files: 1, bytes: 10, modified: '2026-12-18T00:00:00' }] },
        { name: 'sessions', path: 'K\\runtime\\sessions', entries: { name: 'sandbox-quarantine.wsb', files: 1, bytes: 900, modified: '2026-12-19T00:00:00' } }
      ],
      running: { sandbox: true, qemu: 'VRG-Containment-browse (pid 7)' }
    }
  };
  const r = S.containment({ kitDir: 'K', footprint: () => fp, now, olderThanDays: 14 });
  assert.strictEqual(r.error, '');
  assert.deepStrictEqual(r.items.map(i => i.kind + ':' + i.name + ':' + i.state), [
    'containment-inbox:20261101-101010:old',
    'containment-outbox:notes.txt:recent',
    'containment-running:Windows Sandbox:running',
    'containment-running:VRG-Containment-browse (pid 7):running'
  ]);
  const odd = S.containment({ kitDir: 'K', footprint: () => ({ format: 'other', version: 1 }) });
  assert.match(odd.error, /unknown footprint format/);
  const none = S.containment({ kitDir: 'K', footprint: () => ({ error: 'no kit at K' }) });
  assert.strictEqual(none.error, 'no kit at K');
});

test('collect + render: vrg-sweep v1, ASCII only, and nothing in the repo changed', async () => {
  const { root, repo } = makeRepo();
  const reg = path.join(root, 'vrg-menu.json');
  fs.writeFileSync(reg, JSON.stringify({ servers: [] }));
  const before = snapshot(root);
  try {
    const r = await S.collect({ repo, registry: reg, kitDir: path.join(root, 'no-kit'), footprint: () => ({ error: 'no kit' }), now: Date.now(), olderThanDays: 14 });
    assert.strictEqual(r.format, 'vrg-sweep');
    assert.strictEqual(r.version, 1);
    assert.match(r.note, /report only/);
    const text = S.render(r);
    assert.ok(/^[\x20-\x7e\n]*$/.test(text), 'console text is ASCII');
    assert.match(text, /Worktrees of this repo: 3 \(2 to check\)/);
    assert.strictEqual(snapshot(root), before, 'the sweep changed nothing');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
