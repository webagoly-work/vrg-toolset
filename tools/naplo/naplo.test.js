'use strict';
/* node --test tools/naplo/naplo.test.js */
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const L = require('./lib'), R = require('./naplo');

const read = L.loadReader();
const line = (o) => JSON.stringify(o) + '\n';
const T = (s) => '2026-12-15T02:' + s + '.000Z';
const user = (t, text) => line({ type: 'user', timestamp: T(t), message: { content: text } });
const say = (t, id, text) => line({ type: 'assistant', timestamp: T(t), message: { id, content: [{ type: 'text', text }] } });

/* a throwaway night: a repo path, a projects dir with one fork transcript and a subagent, a night folder */
function night() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'naplo-'));
  const repo = path.join(tmp, 'repo'), projects = path.join(tmp, 'projects'), dir = path.join(tmp, '2026-12-14');
  const proj = path.join(projects, R.mangle(repo) + '--claude-worktrees-pike');
  fs.mkdirSync(path.join(proj, 's1', 'subagents'), { recursive: true });
  fs.mkdirSync(dir);
  const file = path.join(proj, 's1.jsonl');
  fs.writeFileSync(file, user('00:00', 'build it, key sk-abcdefghijklmnopqrstuv') + say('00:10', 'm1', '## reading') +
    line({ type: 'assistant', timestamp: T('00:20'), message: { id: 'm2', content: [{ type: 'tool_use', id: 'c1', name: 'Bash', input: { command: 'npm test', description: 'tests' } }] } }) +
    line({ type: 'user', timestamp: T('00:30'), message: { content: [{ type: 'tool_result', tool_use_id: 'c1', content: '1 failing', is_error: true }] } }));
  fs.writeFileSync(path.join(proj, 's1', 'subagents', 'agent-x.jsonl'), say('00:25', 's', 'subagent words'));
  const opt = { night: dir, codes: ['Pike', 'Sage'], repo, projects: [projects], day: '2026-12-15', since: 0, warn: (m) => assert.fail(m) };
  return { tmp, repo, projects, dir, file, opt };
}
const saved = (n, ...p) => fs.readFileSync(path.join(n.dir, ...p), 'utf8');

test('the Munkavaszon demo session becomes entries the reader accepts', () => {
  const m = L.loadModel().create();
  L.loadModel().demo(Date.parse('2026-11-20T12:00:00Z')).forEach((x) => m.add(x.line, x.agent));
  const e = L.entriesOf(m, 'demo');
  const got = read(L.toJsonl(e));
  assert.strictEqual(got.bad, 0);
  assert.strictEqual(got.entries.length, e.length);
  const n = (k) => e.filter((x) => x.kind === k).length;
  assert.strictEqual(n('prompt'), 3);
  assert.strictEqual(n('error'), 1);
  assert.ok(n('say') > 5 && n('think') > 5 && n('image') === 2 && n('cmd') === 2);
  assert.ok(e.every((x) => x.time && x.session === 'demo'));
});

test('a fork transcript is saved: header, entries, scrubbed secrets, errors, no subagent talk', () => {
  const n = night();
  fs.mkdirSync(path.join(n.dir, 'Pike'));
  R.createRecorder(n.opt).tick();
  const jsonl = saved(n, 'Pike', 'naplo', 'naplo.jsonl');
  assert.strictEqual(jsonl.split('\n')[0], '{"format":"vrg-naplo","version":1}');
  const e = read(jsonl).entries;
  assert.deepStrictEqual(Array.from(e, (x) => x.kind), ['prompt', 'say', 'error']);
  assert.ok(!jsonl.includes('sk-abcdefgh') && jsonl.includes('‹secret›'));
  assert.ok(!jsonl.includes('subagent words'));
  assert.ok(saved(n, 'naplo-all.md').includes('Pike · prompt'));
  assert.strictEqual(read(saved(n, 'naplo-all.jsonl')).entries[0].fork, 'Pike');
});

test('it never creates a fork state folder', () => {
  const n = night();
  R.createRecorder(n.opt).tick();
  assert.ok(!fs.existsSync(path.join(n.dir, 'Pike')) && !fs.existsSync(path.join(n.dir, 'Sage')));
  assert.ok(fs.existsSync(path.join(n.dir, 'naplo-all.md')));
});

test('one heading per batch from log.md, and transcript text adds none', () => {
  const n = night();
  fs.mkdirSync(path.join(n.dir, 'Pike'));
  const at = new Date(T('00:10'));
  const hm = String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0');
  fs.writeFileSync(path.join(n.dir, 'Pike', 'log.md'), '﻿# Pike log\n\n## ' + hm + ' - P0 read\n- note 09:00\n');
  R.createRecorder(n.opt).tick();
  const heads = saved(n, 'Pike', 'naplo', 'naplo.md').split('\n').filter((l) => l.startsWith('#'));
  assert.deepStrictEqual(heads, ['# Napló · Pike', '## ' + hm + ' - P0 read']);
  const b = L.batchesOf('2026-12-15 03:23 opening\n## 2026-12-15 batch without time\n', '2026-12-15');
  assert.strictEqual(b.length, 1);
});

test('only new whole lines are read; a half line waits', () => {
  const n = night();
  const rec = R.createRecorder(n.opt);
  assert.strictEqual(rec.tick(), 3);
  const more = say('01:00', 'm3', 'later');
  fs.appendFileSync(n.file, more.slice(0, 20));
  assert.strictEqual(rec.tick(), 3);
  fs.appendFileSync(n.file, more.slice(20));
  assert.strictEqual(rec.tick(), 4);
});

test('other worktrees, other repos and old transcripts are left out', () => {
  const n = night();
  const other = path.join(n.projects, 'C--elsewhere--claude-worktrees-pike');
  fs.mkdirSync(other);
  fs.writeFileSync(path.join(other, 'o.jsonl'), user('00:00', 'not ours'));
  assert.strictEqual(R.createRecorder(n.opt).tick(), 3);
  assert.strictEqual(R.createRecorder(Object.assign({}, n.opt, { since: Date.now() + 60000 })).tick(), 0);
});

test('the reader refuses an unknown format and version', () => {
  assert.throws(() => read('{"format":"other","version":1}\n'), /not a vrg-naplo/);
  assert.throws(() => read('{"format":"vrg-naplo","version":2}\n'), /version 2/);
  assert.throws(() => read('garbage'), /not a vrg-naplo/);
  assert.strictEqual(read('{"format":"vrg-naplo","version":1}\n{broken').bad, 1);
});

test('--until means the next such time', () => {
  const now = new Date(2026, 11, 15, 3, 30).getTime();
  assert.strictEqual(R.nextClock('08:00', now), new Date(2026, 11, 15, 8, 0).getTime());
  assert.strictEqual(R.nextClock('03:00', now), new Date(2026, 11, 16, 3, 0).getTime());
});

const cli = (n, extra) => [path.join(__dirname, 'naplo.js'), '--night', n.dir, '--codes', 'Pike', '--repo', n.repo,
  '--projects', n.projects, '--interval', '0.2', ...extra];
const until = async (f) => { for (let i = 0; i < 100; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail('timeout'); };

test('a killed recorder leaves what it had flushed', async () => {
  const n = night();
  fs.mkdirSync(path.join(n.dir, 'Pike'));
  const child = cp.spawn(process.execPath, cli(n, []), { stdio: 'ignore' });
  const out = path.join(n.dir, 'Pike', 'naplo', 'naplo.jsonl');
  try { await until(() => fs.existsSync(out)); } finally { child.kill('SIGKILL'); }
  assert.strictEqual(read(fs.readFileSync(out, 'utf8')).entries.length, 3);
});

test('it flushes and exits when the stop-when file appears', async () => {
  const n = night();
  fs.mkdirSync(path.join(n.dir, 'Pike'));
  const stop = path.join(n.tmp, 'archive.json');
  const child = cp.spawn(process.execPath, cli(n, ['--stop-when', stop]), { stdio: 'ignore' });
  const gone = new Promise((r) => child.on('exit', r));
  try {
    await until(() => fs.existsSync(path.join(n.dir, 'naplo-all.md')));
    fs.appendFileSync(n.file, say('02:00', 'm9', 'last words'));
    fs.writeFileSync(stop, '{}');
    assert.strictEqual(await gone, 0);
  } finally { child.kill(); }
  assert.ok(saved(n, 'Pike', 'naplo', 'naplo.jsonl').includes('last words'));
});
