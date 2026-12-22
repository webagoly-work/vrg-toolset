// The connector itself, on a throw-away home with the stand-in CLI, real pseudo-terminals and made-up records.
// The tests do not share anything, so they run side by side.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { createConnectors } from '../core/connectors.mjs';
import { createClaudeCode } from '../connectors/claude-code/index.mjs';

const FAKE = path.join(import.meta.dirname, 'fake-claude.mjs'), ME = { connectors: ['claude-code'] };
const code = c => e => e.code === c;
async function setUp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-sessions-')), config = path.join(dir, 'config'), work = path.join(dir, 'két szó & jel');
  fs.mkdirSync(path.join(config, 'projects', 'p'), { recursive: true }); fs.mkdirSync(work);
  const env = { ...process.env, CLAUDE_CONFIG_DIR: config, HEX_CLAUDE: FAKE, CLAUDECODE: '1' }, news = [];
  const make = () => { const c = createConnectors({ list: [createClaudeCode({ env, listPause: 200 })], isOn: () => true, setOn() {}, host: () => ({ home: path.join(dir, 'home'), emit: m => news.push(m) }) }); return { c, call: (a, v = null) => c.call(ME, 'claude-code', a, v) }; };
  const h = make(); await h.c.startAll(assert.fail);
  t.after(async () => { await h.c.stopAll(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });
  const one = async id => (await h.call('list')).sessions.find(s => s.id === id);
  const until = async (what, f) => { for (let i = 0; i < 150; i++) { const v = await f(); if (v) return v; await wait(60); } throw new Error('waited in vain for: ' + what); };
  return { ...h, make, dir, config, work, news, one, until };
}
const start = (h, o = {}) => h.call('start', { cwd: h.work, prompt: '-e "idézet" %PATH% & két\nsor', name: '-Próba', model: '', mode: 'manual', cols: 90, rows: 28, ...o });

describe('connector', { concurrency: true }, () => {
test('start, question, answer, stop, resume', async t => {
  const h = await setUp(t), { id } = await start(h);
  const s = await h.until('the question', async () => { const v = await h.one(id); return v?.prompt && v; });
  assert.deepEqual([s.state, s.why, s.sure, s.place, s.title, s.live], ['waiting', 'prompt', true, 'hex', '-Próba', true]);
  assert.match(s.prompt.text, /echo demo[\s\S]*proceed/); assert.equal(s.prompt.options.length, 3);
  const got = JSON.parse(fs.readFileSync(path.join(h.config, `args-${id}.json`), 'utf8'));
  assert.deepEqual(got.args, ['--session-id', id, '--permission-mode', 'manual', '--name=-Próba', '--', '-e "idézet" %PATH% & két\nsor'], 'every value arrives as it was typed');
  assert.equal(got.cwd, h.work); assert.equal(got.nested, ''); assert.equal(got.asNode, '');
  assert.match(h.c.holding()[0].text, /1 munkamenet még fut.*-Próba/);
  await assert.rejects(h.c.turn('claude-code', false), code('connector-busy'));

  await assert.rejects(h.call('answer', { id, mark: 'other', key: '1' }), code('stale'), 'an answer to another question is not sent');
  assert.equal((await h.one(id)).state, 'waiting');
  await h.call('answer', { id, mark: s.prompt.mark, key: '1' });
  const done = await h.until('the end of the turn', async () => { const v = await h.one(id); return v.state === 'idle' && v; });
  assert.equal(done.last.text, 'Kész: a parancs lefutott.'); assert.equal(done.prompt, null);
  await assert.rejects(h.call('answer', { id, mark: s.prompt.mark, key: '1' }), code('stale'));
  assert.equal((await h.call('detail', { id, since: 0 })).done, 1);

  await h.call('input', { id, data: 'szia' });
  const a = await h.until('the typed text', async () => { const v = await h.call('attach', { id }); return v.data.includes('szia') && v; });
  assert.deepEqual([a.cols, a.rows], [90, 28]);
  await h.call('resize', { id, cols: 70, rows: 20 }); await h.until('the new size', () => h.news.some(m => m.kind === 'size' && m.cols === 70));
  assert.ok(h.news.some(m => m.kind === 'data' && m.id === id && m.seq === 1));

  await assert.rejects(h.call('resume', { id, cols: 90, rows: 28 }), code('not-resumable'), 'not while it runs');
  await h.call('stop', { id });
  const over = await h.until('the end', async () => { const v = await h.one(id); return !v.live && v; });
  assert.deepEqual([over.state, over.why, over.canResume], ['ended', 'closed', true]); assert.deepEqual(h.c.holding(), []);
  await assert.rejects(h.call('attach', { id }), code('not-here'));
  await h.call('resume', { id, cols: 90, rows: 28 });
  await h.until('it to run again', () => fs.existsSync(path.join(h.config, `args-${id}-again.json`)));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(h.config, `args-${id}-again.json`), 'utf8')).args, ['--resume', id, '--permission-mode', 'manual']);
});

test('closing HEX ends its sessions, and the next start knows them as cut off', async t => {
  const h = await setUp(t), { id } = await start(h);
  await h.until('the question', async () => (await h.one(id))?.prompt);
  await h.c.stopAll();
  const file = path.join(h.dir, 'home', 'sessions.json'), saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(saved.format, 'hex-claude-sessions'); assert.equal(saved.sessions[0].cut, true);
  assert.ok(!JSON.stringify(saved).includes('idézet'), 'the first message is not kept');
  saved.sessions[0].endedAt = 0; saved.sessions[0].cut = false; fs.writeFileSync(file, JSON.stringify(saved));   // as after a power cut
  const again = h.make(); await again.c.startAll(assert.fail); t.after(() => again.c.stopAll());
  const s = (await again.call('list')).sessions.find(x => x.id === id);
  assert.deepEqual([s.state, s.why, s.canResume, s.live], ['ended', 'cut', true, false]);
});

test('other sessions: read, never answered; the list tells who waits', async t => {
  const h = await setUp(t), id = '11111111-2222-4333-8444-555555555555', now = Date.now(), at = s => new Date(now - s * 1000).toISOString();
  const line = o => JSON.stringify({ cwd: 'C:\\demo\\repo\\.claude\\worktrees\\ag', entrypoint: 'cli', ...o }) + '\n', file = path.join(h.config, 'projects', 'p', id + '.jsonl');
  fs.writeFileSync(file, line({ type: 'user', timestamp: at(40), message: { role: 'user', content: 'Kitalált kérés' } }) + line({ type: 'assistant', timestamp: at(30), message: { model: 'claude-x', content: [{ type: 'tool_use', id: 'a', name: 'Bash', input: { command: 'npm test' } }], stop_reason: 'tool_use' } }));
  fs.writeFileSync(path.join(h.config, 'projects', 'p', 'notes.jsonl'), 'x'); fs.writeFileSync(path.join(h.config, 'projects', 'p', '99999999-2222-4333-8444-555555555555.jsonl'), 'nem json\n');
  const before = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(path.join(h.config, 'list.json'), JSON.stringify([{ sessionId: id, kind: 'interactive', cwd: 'C:\\demo', status: 'waiting', waitingFor: 'permission prompt', pid: 1 }, { sessionId: 'rossz' }, null]));
  const s = await h.until('the list', async () => { const v = await h.one(id); return v?.why === 'permission' && v; });
  assert.deepEqual([s.state, s.sure, s.place, s.folder, s.worktree, s.title, s.call.what, s.live, s.canResume], ['waiting', true, 'terminal', 'repo', 'ag', 'Kitalált kérés', 'npm test', false, false]);
  for (const [a, v] of [['answer', { id, mark: 'x', key: '1' }], ['input', { id, data: '1' }], ['stop', { id }], ['attach', { id }]]) await assert.rejects(h.call(a, v), code('not-here'), a);
  await assert.rejects(h.call('resume', { id, cols: 90, rows: 28 }), code('not-resumable'));
  assert.equal(fs.readFileSync(file, 'utf8'), before);
  fs.writeFileSync(path.join(h.config, 'list.json'), fs.readFileSync(path.join(h.config, 'list.json'), 'utf8').replace('waiting', 'busy'));
  h.news.length = 0; fs.appendFileSync(file, line({ type: 'user', timestamp: new Date().toISOString(), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'a', content: 'ok' }] } }));
  await h.until('the news by itself', () => h.news.some(m => m.kind === 'sessions' && m.changed.some(x => x.id === id && x.state === 'running')));
});

test('start: what is refused', async t => {
  const h = await setUp(t);
  for (const o of [{ mode: 'bypassPermissions' }, { mode: 'dontAsk' }, { model: '--x' }, { cwd: 'C:\\a\nb' }, { prompt: 'x'.repeat(8001) }, { extra: 1 }]) await assert.rejects(start(h, o), code('bad-request'), JSON.stringify(o).slice(0, 60));
  for (const cwd of ['relative', path.join(h.dir, 'nincs')]) await assert.rejects(start(h, { cwd }), code('no-folder'));
  assert.deepEqual((await h.call('list')).sessions, []);
});
});
