// Who started whom: the two-id note, its writer, the sources and their switch, HEX's own file. Made-up ids on throw-away folders only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { createConnectors } from '../core/connectors.mjs';
import { createClaudeCode } from '../connectors/claude-code/index.mjs';
import { createLinks } from '../connectors/claude-code/links.mjs';
import { createStore } from '../connectors/claude-code/store.mjs';
import { readNote, writeNote, MAX_BYTES } from '../connectors/claude-code/note.mjs';

const id = n => String(n).repeat(8).slice(0, 8) + '-1111-4111-8111-111111111111', code = c => e => e.code === c;
const note = (child, parent, o = {}) => JSON.stringify({ format: 'hex-session-link', version: 1, child, parent, at: '2026-01-05T10:00:00Z', ...o });
function folder(t) { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-links-')); t.after(() => fs.rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })); return d; }

test('note: two ids and a time, anything else is not a note', () => {
  assert.deepEqual(readNote('\uFEFF' + note(id(1), id(2))), { child: id(1), parent: id(2) });
  for (const [what, text] of Object.entries({
    'another format': note(id(1), id(2), { format: 'hex-document' }), 'a newer version': note(id(1), id(2), { version: 2 }), 'a path for an id': note('..\\..\\x', id(2)), 'an upper-case id': note(id('A'), id(2)),
    'its own parent': note(id(1), id(1)), 'more than it may carry': note(id(1), id(2), { title: 'x' }), 'no time': note(id(1), id(2), { at: 'ma' }), 'an id that is no text': note(id(1), [id(2)]),
    'half a file': note(id(1), id(2)).slice(0, 60), 'nothing': '', 'a list': '[]', 'null': 'null', 'too long': note(id(1), id(2)) + ' '.repeat(MAX_BYTES),
  })) assert.equal(readNote(text), null, what);
});

test('writer: one file per sub-session, whole or not at all, and never a second parent', t => {
  const d = path.join(folder(t), 'links', 'sessions'), file = writeNote(d, { child: id(1), parent: id(2) }, new Date(0));
  assert.equal(path.basename(file), id(1) + '.json');
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { format: 'hex-session-link', version: 1, child: id(1), parent: id(2), at: '1970-01-01T00:00:00.000Z' });
  const before = fs.readFileSync(file, 'utf8');
  assert.equal(writeNote(d, { child: id(1), parent: id(2) }), file, 'the same again is no fault');
  assert.throws(() => writeNote(d, { child: id(1), parent: id(3) }), code('other-parent'));
  assert.throws(() => writeNote(d, { child: id(4), parent: id(4) }), code('same-id')); assert.throws(() => writeNote(d, { child: '../x', parent: id(4) }), code('bad-id'));
  fs.writeFileSync(path.join(d, id(5) + '.json'), 'más'); assert.throws(() => writeNote(d, { child: id(5), parent: id(2) }), code('other-file'));
  assert.equal(fs.readFileSync(file, 'utf8'), before); assert.deepEqual(fs.readdirSync(d).sort(), [id(1) + '.json', id(5) + '.json'], 'no temporary file stays behind');
});

test('writer: from the command line, into HEX_HOME or the folder it is told', t => {
  const home = folder(t), other = folder(t), run = (...a) => spawnSync(process.execPath, [path.join(import.meta.dirname, '../tools/link-note.mjs'), ...a], { env: { ...process.env, HEX_HOME: home }, encoding: 'utf8' });
  assert.equal(run('--child', id(1), '--parent', id(2)).status, 0);
  assert.deepEqual(readNote(fs.readFileSync(path.join(home, 'links', 'sessions', id(1) + '.json'), 'utf8')), { child: id(1), parent: id(2) });
  assert.equal(run('--home', other, '--parent', id(2), '--child', id(3)).status, 0); assert.ok(fs.existsSync(path.join(other, 'links', 'sessions', id(3) + '.json')));
  for (const a of [[], ['--child', id(1)], ['--child', id(1), '--parent', 'x'], ['--child', id(1), '--parent', id(9)], ['--child', id(1), '--parent', id(2), '--name', 'x']]) { const r = run(...a); assert.equal(r.status, 1, a.join(' ')); assert.ok(r.stderr); }
  assert.ok(!run('--child', 'titkos', '--parent', id(2)).stderr.includes('titkos'), 'a wrong value is not repeated');
});

test('sources: HEX\'s own starts always, the notes until switched off; the choice is kept', async t => {
  const home = folder(t), dir = path.join(home, 'notes'), own = { [id(1)]: { parent: id(2) }, [id(7)]: { parent: '' } }, store = { get: k => own[k] };
  const make = () => createLinks({ home, folder: dir, store, pause: 0 }), l = make();
  await l.refresh([]); assert.deepEqual(l.list().map(s => [s.id, s.always, s.on]), [['hex', true, true], ['notes', false, true]]);
  assert.equal(l.list()[1].state, 'none', 'no folder is the normal beginning'); assert.ok(!fs.existsSync(dir), 'HEX does not make it either');
  writeNote(dir, { child: id(3), parent: id(2) }); writeNote(dir, { child: id(1), parent: id(4) }); writeNote(dir, { child: id(7), parent: id(4) }); await l.refresh([]);
  assert.deepEqual([1, 3, 7, 9].map(n => l.parentOf(id(n))), [id(2), id(2), id(4), ''], 'a note does not overrule a start from HEX');
  assert.equal(l.canTurn('hex'), false); assert.equal(l.canTurn('dev-night'), false); assert.equal(l.canTurn('notes'), true);
  l.turn('notes', false); await l.refresh([]);
  assert.deepEqual([1, 3].map(n => l.parentOf(id(n))), [id(2), '']); assert.equal(l.list()[1].read, 0, 'switched off, they are not read');
  const again = make(); await again.refresh([]); assert.equal(again.list()[1].on, false); assert.equal(again.parentOf(id(3)), '');
  again.turn('notes', true); await again.refresh([], true); assert.equal(again.parentOf(id(3)), id(2));
  assert.equal(JSON.parse(fs.readFileSync(path.join(home, 'links.json'), 'utf8')).format, 'hex-claude-links');
});

test('notes: a contradiction is no parent, bad ones are counted, a changed or lost one is noticed, and the number is limited', async t => {
  const home = folder(t), dir = path.join(home, 'notes'), store = { get: () => undefined }, l = createLinks({ home, folder: dir, store, pause: 0, max: 5 });
  fs.mkdirSync(dir); const put = (name, text) => fs.writeFileSync(path.join(dir, name), text);
  put('a.json', note(id(1), id(2))); put('b.json', note(id(1), id(3))); put('c.json', note(id(4), id(2))); put('d.json', 'rossz'); put('e.json.tmp', note(id(5), id(2))); fs.mkdirSync(path.join(dir, 'f.json'));
  await l.refresh([]); assert.deepEqual([1, 4, 5].map(n => l.parentOf(id(n))), ['', id(2), '']);
  assert.deepEqual(l.list()[1], { id: 'notes', always: false, on: true, state: 'ok', read: 3, bad: 2, skipped: 0 });
  fs.rmSync(path.join(dir, 'b.json')); put('d.json', note(id(6), id(2)));
  await l.refresh([]); assert.deepEqual([1, 6].map(n => l.parentOf(id(n))), [id(2), id(2)]);
  put('z' + '.json', note(id(8), id(2))); put(id(9) + '.json', note(id(9), id(2)));
  await l.refresh([id(9)]); assert.equal(l.parentOf(id(9)), id(2), 'the ones on the screen are read first'); assert.equal(l.list()[1].skipped, 1);
  fs.rmSync(dir, { recursive: true }); await l.refresh([]); assert.equal(l.parentOf(id(4)), '');
});

test('HEX\'s own file: a version 1 file stays readable, is not touched by reading, and nothing in it is lost', t => {
  const home = folder(t), file = path.join(home, 'sessions.json'), old = n => ({ id: id(n), name: 'Próba ' + n, cwd: 'C:\\demo', model: '', mode: 'manual', startedAt: 5, endedAt: 9, cut: false });
  const v1 = JSON.stringify({ format: 'hex-claude-sessions', version: 1, sessions: [old(1), old(2)] }); fs.writeFileSync(file, v1);
  const s = createStore(home, () => 20); assert.deepEqual(s.list(), [{ ...old(1), parent: '' }, { ...old(2), parent: '' }]); assert.equal(fs.readFileSync(file, 'utf8'), v1);
  s.put({ ...old(3), endedAt: 0, parent: id(1) });
  const now = JSON.parse(fs.readFileSync(file, 'utf8')); assert.equal(now.version, 2); assert.deepEqual(now.sessions.map(x => [x.id, x.parent]), [[id(3), id(1)], [id(1), ''], [id(2), '']]);
  assert.equal(fs.readFileSync(file + '.bak', 'utf8'), v1, 'the old file is the backup copy'); assert.deepEqual(fs.readdirSync(home).sort(), ['sessions.json', 'sessions.json.bak']);
  fs.writeFileSync(file, '{"half'); assert.equal(createStore(home).list().length, 2, 'and an old backup copy still helps');
  assert.equal(createStore(folder(t)).list().length, 0);
});

test('connector: the parent reaches the page, from a note and from a start in HEX; the switch works at once', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-links-')), config = path.join(dir, 'config'), home = path.join(dir, 'home'), links = path.join(dir, 'links'), news = [];
  fs.mkdirSync(path.join(config, 'projects', 'p'), { recursive: true });
  for (const n of [1, 2]) fs.writeFileSync(path.join(config, 'projects', 'p', id(n) + '.jsonl'), JSON.stringify({ type: 'user', timestamp: new Date().toISOString(), cwd: 'C:\\demo', entrypoint: 'cli', message: { role: 'user', content: 'Kitalált ' + n } }) + '\n');
  const env = { ...process.env, CLAUDE_CONFIG_DIR: config, HEX_CLAUDE: path.join(import.meta.dirname, 'fake-claude.mjs'), CLAUDECODE: '1' };
  const c = createConnectors({ list: [createClaudeCode({ env, listPause: 200, linkPause: 0 })], isOn: () => true, setOn() {}, host: () => ({ home, links, emit: m => news.push(m) }) });
  await c.startAll(assert.fail); t.after(async () => { await c.stopAll(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });   // the terminal first: its program stands in the folder
  const call = (a, v = null) => c.call({ connectors: ['claude-code'] }, 'claude-code', a, v), parents = async () => Object.fromEntries((await call('list')).sessions.map(s => [s.id, s.parent]));
  assert.deepEqual(await parents(), { [id(1)]: '', [id(2)]: '' });
  writeNote(path.join(links, 'sessions'), { child: id(2), parent: id(1) });
  for (let i = 0; i < 100 && !news.some(m => m.kind === 'sessions' && m.changed.some(s => s.id === id(2) && s.parent === id(1))); i++) await wait(60);
  assert.equal((await parents())[id(2)], id(1)); assert.ok(news.some(m => m.changed?.some(s => s.parent === id(1))), 'and it comes as news by itself');

  await assert.rejects(call('link-source', { id: 'hex', on: false }), code('bad-request')); await assert.rejects(call('link-source', { id: 'notes' }), code('bad-request'));
  const off = await call('link-source', { id: 'notes', on: false }); assert.equal(off.find(s => s.id === 'notes').on, false);
  assert.equal((await parents())[id(2)], ''); assert.equal((await call('list')).status.sources.find(s => s.id === 'notes').on, false);

  const one = { cwd: dir, prompt: '', name: '', model: '', mode: 'manual', cols: 90, rows: 28 };
  await assert.rejects(call('start', { ...one, parent: 'x' }), code('bad-request'));
  const { id: mine } = await call('start', { ...one, parent: id(1) }); assert.equal((await parents())[mine], id(1), 'HEX\'s own start is known with the notes off too');
  assert.equal(JSON.parse(fs.readFileSync(path.join(home, 'sessions.json'), 'utf8')).sessions[0].parent, id(1));
  assert.deepEqual(fs.readdirSync(path.join(links, 'sessions')), [id(2) + '.json'], 'HEX writes nothing among the notes');
});
