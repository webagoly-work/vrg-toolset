// node --test Vezerlomezo/test — worklines (git output parsing, collect with a fake git), situation, packs on disk.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const W = require('../lib/worklines.js');
const { situation } = require('../lib/situation.js');
const packs = require('../lib/packs.js');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-'));

test('parseWorktrees: main, a worktree, a prunable one, a bare entry', () => {
  const t = 'worktree /w/repo\nHEAD abc\nbranch refs/heads/main\n\nworktree /w/repo/.claude/worktrees/a\nHEAD def\nbranch refs/heads/wt/a\n\n' +
    'worktree /w/repo/.claude/worktrees/gone\nHEAD 123\ndetached\nprunable gitdir file points to non-existent location\n\nworktree /b/x.git\nbare\n';
  const r = W.parseWorktrees(t);
  assert.equal(r.length, 4);
  assert.equal(r[0].branch, 'main');
  assert.equal(r[1].branch, 'wt/a');
  assert.ok(r[2].prunable && r[2].detached);
  assert.ok(r[3].bare);
});

test('parseStatus: branch, upstream, ahead/behind, dirty count, dotted branch names', () => {
  const s = W.parseStatus('## main...origin/main [ahead 2, behind 1]\n M a.js\n?? b.js\n');
  assert.deepEqual([s.branch, s.upstream, s.ahead, s.behind, s.dirty], ['main', 'origin/main', 2, 1, 2]);
  assert.equal(W.parseStatus('## release.2026.12...origin/release.2026.12\n').branch, 'release.2026.12');
  assert.equal(W.parseStatus('## No commits yet on main\n').branch, 'main');
  assert.equal(W.parseStatus('## feat\n').upstream, '');
});

test('collect: local lines with status, the free folder, cloud branches without the local ones', () => {
  const run = (args, cwd) => {
    if (args[0] === 'worktree') return { code: 0, out: 'worktree /w/repo\nbranch refs/heads/main\n\nworktree /w/repo/.claude/worktrees/a\nbranch refs/heads/wt/a\n' };
    if (args[0] === 'status') return { code: 0, out: cwd.endsWith('/a') ? '## wt/a\n M x\n' : '## main...origin/main [ahead 3]\n' };
    if (args[0] === 'for-each-ref') return { code: 0, out: 'origin/main|2026-12-03|x\norigin/HEAD|2026-12-03|x\norigin/claude/z|2026-12-02|Fix: y|z\norigin/wt/a|2026-12-01|w\n' };
    return { code: 1, out: '' };
  };
  const out = W.collect({ workRoot: '/w/repo', backupRoot: '/b', full: '/w', run, exists: () => true });
  assert.deepEqual(out.map(w => w.id), ['main', 'wt:a', 'free', 'cloud:claude/z']);
  assert.equal(out[0].ahead, 3);
  assert.equal(out[1].dirty, 1);
  assert.equal(out[3].subject, 'Fix: y|z');
});

test('collect: a backup path is flagged, a failing git still yields the work root', () => {
  const out = W.collect({ workRoot: '/b/code/x', backupRoot: '/b/code', full: null, run: () => ({ code: 1, out: '' }), exists: () => true, cloud: 0 });
  assert.equal(out.length, 1);
  assert.equal(out[0].alarm, 'backup');
});

test('situation: alarms for a backup board, a missing work root, a prunable worktree, account A', () => {
  const fakeFs = { statSync: () => { throw new Error('no'); }, existsSync: () => false, readFileSync: () => { throw new Error('no'); } };
  const os1 = { hostname: () => 'H' };
  const wl = [{ id: 'main', kind: 'local', isMain: true, name: 'r', path: '/w/r', branch: 'main', ahead: 0, dirty: 0 }, { id: 'wt:g', kind: 'local', name: 'g', prunable: true }];
  const a = situation({ repo: '/b/code/r', workRoot: '/w/r', full: '/w', backupRoot: '/b/code', worklines: wl, accountsDir: { A: '/nope' }, fs: fakeFs, os: os1 });
  const ids = a.alarms.map(x => x.id);
  assert.ok(ids.includes('board-backup'));
  assert.ok(ids.includes('wl-prunable:wt:g'));
  assert.ok(ids.includes('account-A'));
  assert.equal(a.work.name, 'r');
  const b = situation({ repo: '/w/r', workRoot: '/w/r', full: '/w', backupRoot: '/b/code', worklines: [], accountsDir: {}, fs: fakeFs, os: os1 });
  assert.ok(b.alarms.some(x => x.id === 'no-work-root' && x.level === 'alert'));
  assert.equal(b.board.isWorkRoot, true);
});

test('packs: list refuses strangers, save keeps the previous copy', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'idegen.json'), JSON.stringify({ format: 'mas', version: 1 }));
  fs.writeFileSync(path.join(dir, 'tort.json'), '{ nem json');
  assert.deepEqual(packs.list(dir), { packs: [], refused: ['idegen.json', 'tort.json'] });
  assert.equal(packs.save(dir, { format: 'mas' }).ok, false);
  const r1 = packs.save(dir, { format: 'vrg-launch', version: 1, id: 'a', title: 'Első' });
  assert.ok(r1.ok);
  const r2 = packs.save(dir, { format: 'vrg-launch', version: 1, id: 'a', title: 'Második' }, { now: () => new Date('2026-12-03T10:00:00Z') });
  assert.ok(r2.ok);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'a.json'), 'utf8')).title, 'Második');
  const prev = fs.readdirSync(path.join(dir, '_previous'));
  assert.deepEqual(prev, ['a-2026-12-03T10-00-00-000Z.json']);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, '_previous', prev[0]), 'utf8')).title, 'Első');
  assert.equal(packs.list(dir).packs.length, 1);
  assert.equal(packs.list(path.join(dir, 'nincs')).packs.length, 0);
});
