// A whole build on a made-up work folder: paths, independence, and what happens when sources are missing.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync, execFileSync } = require('child_process');

const BUILD = path.join(__dirname, '..', 'build.js'), CONFIG = path.join(__dirname, '..', 'config.js');
const put = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };

test('the home may not lie inside the repo', () => {
  const r = spawnSync(process.execPath, ['-e', `require(${JSON.stringify(CONFIG)})`], { encoding: 'utf8', env: { ...process.env, HEX_STACK_HOME: path.join(__dirname, 'home') } });
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /outside the repo/);
});

test('no file names a drive or the VRG Stack folder as a place to read or write', () => {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  for (const f of walk(path.join(__dirname, '..')).filter(f => f.endsWith('.js') && f !== __filename)) {
    const code = fs.readFileSync(f, 'utf8').split('\n').filter(l => !/^\s*(\/\/|\*)/.test(l) && !/\bpage: \{/.test(l)).join('\n');
    assert.doesNotMatch(code, /= 'H:\/|C:\/Users|\.\.\/Stack\/|REPO \+ '\/Stack\/(out|data)/, f);
  }
});

test('a build on made-up sources', t => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-stack-'));
  t.after(() => fs.rmSync(T, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const repo = path.join(T, 'work', 'garden'), claude = path.join(T, 'claude'), home = path.join(T, 'home');
  put(path.join(repo, 'README.md'), '# Garden\n\nA made-up project.\n');
  put(path.join(repo, 'docs', 'öntözés.md'), '# Watering\n\nWhen to water.\n');
  put(path.join(repo, 'src', 'timer.js'), "'use strict';\n");
  put(path.join(repo, 'Solomon', 'data', 'signals.json'), JSON.stringify({ generated: '2026-01-02', sections: [], docs: [], signals: [] }));
  const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8' });
  git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'first');
  const sid = '11111111-2222-4333-8444-555555555555', at = '2026-01-03T10:00:00.000Z';
  const timer = path.join(repo, '.claude', 'worktrees', 'a1', 'src', 'timer.js');   // a worktree's file is the repo's file
  put(path.join(claude, 'projects', 'garden', sid + '.jsonl'), [
    { type: 'user', timestamp: at, cwd: repo, message: { role: 'user', content: 'make the watering timer beep' } },
    { type: 'assistant', timestamp: at, message: { role: 'assistant', content: [{ type: 'tool_use', id: 'x', name: 'Read', input: { file_path: timer } }] } },
  ].map(o => JSON.stringify(o)).join('\n') + '\n');
  const env = { ...process.env, HEX_STACK_REPO: repo, HEX_STACK_FULL: path.join(T, 'work'), HEX_STACK_HOME: home, CLAUDE_CONFIG_DIR: claude };
  const run = () => spawnSync(process.execPath, [BUILD, '--quiet'], { encoding: 'utf8', env });

  const r = run();
  assert.strictEqual(r.status, 0, r.stderr);
  const g = JSON.parse(fs.readFileSync(path.join(home, 'out', 'stack.json'), 'utf8')), ids = new Set(g.nodes.map(n => n.id));
  assert.ok(ids.has('G:docs/öntözés.md'), 'an unlisted document with an accent');
  assert.ok(g.nodes.some(n => n.layer === 'S' && /beep/.test(n.title)), 'the ask');
  assert.ok(g.edges.some(e => e.a.startsWith('U:') && e.b === 'C:src' && e.rel === 'touched'), 'the run touched src/timer.js through a worktree path (small files count for their folder)');
  assert.strictEqual(g.kept.G.changed, '2026-01-02');
  assert.strictEqual(git('status', '--short').trim(), '', 'the repo is untouched');
  const lock = path.join(home, 'out', '.lock');
  fs.writeFileSync(lock, String(process.pid));
  assert.match(run().stderr, /another build is running/);
  fs.writeFileSync(lock, String(r.pid));                            // that build has ended: its lock counts for nothing
  assert.strictEqual(run().status, 0, 'a second build, over a dead lock');
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(home, 'out', 'stack.json'), 'utf8')).build.no, 2);
});
