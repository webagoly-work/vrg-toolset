import test from 'node:test';
import assert from 'node:assert/strict';
import { readRecord, sinceThen } from '../connectors/claude-code/records.mjs';
import { stateOf, placeOf } from '../connectors/claude-code/state.mjs';
import { readPrompt } from '../connectors/claude-code/prompt.mjs';
import { startArgs, resumeArgs, childEnv, findClaude, MODES } from '../connectors/claude-code/cli.mjs';
import * as L from '../features/sessions/logic.mjs';
import { T } from '../features/sessions/text.mjs';

// made-up records only
const T0 = Date.parse('2026-01-05T10:00:00Z'), S = 1000, MIN = 60 * S;
const row = (sec, o) => JSON.stringify({ timestamp: new Date(T0 + sec * S).toISOString(), cwd: 'C:\\demo\\alma', gitBranch: 'demo', entrypoint: 'cli', permissionMode: 'default', ...o }) + '\n';
const user = (sec, content, o) => row(sec, { type: 'user', message: { role: 'user', content }, ...o });
const says = (sec, content, stop = null, o) => row(sec, { type: 'assistant', message: { id: 'm' + sec, model: 'claude-x', role: 'assistant', content, stop_reason: stop }, ...o });
const use = (id, name, input = {}) => ({ type: 'tool_use', id, name, input }), result = (id, bad) => [{ type: 'tool_result', tool_use_id: id, content: 'x', is_error: !!bad }], said = text => ({ type: 'text', text });

test('record: title, place, last words, a finished turn', () => {
  const f = readRecord(user(0, '<system-reminder>zaj</system-reminder>Írj egy verset') + says(5, [said('Kész a vers.')], 'end_turn'));
  assert.deepEqual([f.title, f.cwd, f.branch, f.model, f.entry, f.turn, f.last.text, f.doneAt, f.named], ['Írj egy verset', 'C:\\demo\\alma', 'demo', 'claude-x', 'cli', 'closed', 'Kész a vers.', T0 + 5 * S, false]);
  const g = readRecord(user(0, 'a') + JSON.stringify({ type: 'ai-title', aiTitle: 'Gépi cím' }) + '\n' + JSON.stringify({ type: 'custom-title', customTitle: 'Saját cím' }) + '\n');
  assert.deepEqual([g.title, g.named], ['Saját cím', true]);
});
test('record: calls without a result, a question, an interruption, half and foreign lines', () => {
  const base = user(0, 'x') + says(1, [use('a', 'Bash', { command: 'npm test', timeout: 300000 })], 'tool_use');
  assert.deepEqual(readRecord(base).pending.map(p => [p.tool, p.what, p.limit]), [['Bash', 'npm test', 300000]]);
  assert.deepEqual(readRecord(base + user(3, result('a'))).pending, []);
  const q = readRecord(user(0, 'x') + says(1, [use('q', 'AskUserQuestion', { questions: [{ question: 'Melyik?', options: [{ label: 'Kék' }, { label: 'Zöld' }] }] })], 'tool_use'));
  assert.deepEqual(q.ask.questions, [{ text: 'Melyik?', options: ['Kék', 'Zöld'] }]);
  const cut = readRecord(base + user(4, [said('[Request interrupted by user]')]));
  assert.equal(cut.turn, 'closed'); assert.deepEqual(cut.pending, []);
  assert.equal(readRecord('{"type":"user","mess\nnull\n5\n[]\n{"type":"assistant","message":null}\n' + base + '{"half').turn, 'open');
  assert.equal(readRecord(base + says(9, [said('segéd')], 'end_turn', { isSidechain: true })).turn, 'open', 'a helper does not end the turn');
});
test('record: only the ends of a long one are read', () => {
  const f = readRecord(user(0, 'Az eleje') + says(1, [use('z', 'Bash', { command: 'x' })], 'tool_use'), 'fél sor"}\n' + says(900, [said('A vége')], 'end_turn'));
  assert.deepEqual([f.title, f.startedAt, f.turn, f.last.text, f.pending.length], ['Az eleje', T0, 'closed', 'A vége', 0]);
  assert.equal(sinceThen(f, T0 + 100 * S).partial, true, 'what lies between is unknown, and it says so');
});
test('record: what happened since the last look', () => {
  const f = readRecord(user(0, 'x') + says(1, [use('a', 'Edit', { file_path: 'C:\\demo\\alma\\egy.js' })]) + user(2, result('a')) + says(100, [use('b', 'Write', { file_path: '/d/ketto.js' }), use('c', 'Bash', { command: 'git -C x commit -m "y"' })])
    + user(101, result('b')) + user(102, result('c')) + says(103, [use('d', 'Bash', { command: 'false' })]) + user(104, result('d', true)) + says(105, [said('kész')], 'end_turn'));
  assert.deepEqual(sinceThen(f, T0 + 50 * S), { done: 1, commits: 1, errors: 1, files: 1, names: ['ketto.js'], partial: false });
  assert.equal(sinceThen(f, 0).files, 2);
});

const bash = (o = {}) => readRecord(user(0, 'x') + says(1, [use('a', 'Bash', { command: 'npm test', ...o })], 'tool_use'));
const state = (f, sec, more = {}) => { const s = stateOf({ f, now: T0 + sec * S, ...more }); return [s.state, s.why, s.sure]; };
test('state: a waiting Bash call is not read as running (the fault reported in the harvest)', () => {
  const f = bash(), agent = status => ({ status, waitingFor: status === 'waiting' ? 'permission prompt' : undefined });
  // with Claude Code's own list it is known
  assert.deepEqual(state(f, 30, { agent: agent('waiting'), listAt: T0 + 20 * S }), ['waiting', 'permission', true]);
  assert.deepEqual(state(f, 3600, { agent: agent('busy'), listAt: T0 + 3590 * S }), ['running', 'tool', true]);
  // from the record alone it is a guess, and it says so
  assert.deepEqual(state(f, 10), ['running', 'tool', true]);
  assert.deepEqual(state(f, 90), ['waiting', 'maybe', false]);
  assert.deepEqual(state(f, 600), ['waiting', 'late', false]);
  assert.deepEqual(state(bash({ timeout: 600000 }), 400), ['waiting', 'maybe', false]);
  assert.deepEqual(state({ ...f, mode: 'bypassPermissions' }, 90), ['running', 'tool', false], 'this mode never asks');
});
test('state: news in the record beats an older list; an old list is not used', () => {
  const f = readRecord(user(0, 'x') + says(1, [use('a', 'Bash', { command: 'x' })]) + user(40, result('a')) + says(41, [said('kész')], 'end_turn'));
  assert.deepEqual(state(f, 45, { agent: { status: 'waiting' }, listAt: T0 + 30 * S }), ['idle', 'done', true]);
  assert.deepEqual(state(bash(), 300, { agent: { status: 'busy' }, listAt: T0 + 100 * S }), ['waiting', 'late', false]);
});
test('state: questions, plans, helpers, ended ones', () => {
  const q = readRecord(user(0, 'x') + says(1, [use('q', 'AskUserQuestion', { questions: [] })])), plan = readRecord(user(0, 'x') + says(1, [use('p', 'ExitPlanMode')])), help = readRecord(user(0, 'x') + says(1, [use('h', 'Agent')]));
  assert.deepEqual(state(q, 5), ['waiting', 'question', true]); assert.deepEqual(state(plan, 5), ['waiting', 'plan', true]);
  assert.deepEqual(state(help, 1800, { helperAt: T0 + 1790 * S }), ['running', 'helper', true]); assert.deepEqual(state(help, 1800), ['running', 'quiet', false]);
  assert.deepEqual(state(bash(), 300, { listAt: T0 + 290 * S }), ['ended', 'cut', true], 'a terminal session missing from the list is gone');
  assert.deepEqual(state({ ...bash(), entry: 'claude-desktop' }, 300, { listAt: T0 + 290 * S }), ['waiting', 'late', false], 'one in the app may be missing and alive');
  assert.deepEqual(state(bash(), 2 * 86400), ['ended', 'old', false]);
  assert.deepEqual(state(null, 5, { own: { alive: true, prompt: { text: 'x' } } }), ['waiting', 'prompt', true]);
  assert.deepEqual(state(bash(), 5, { own: { alive: false, cut: true } }), ['ended', 'cut', true]);
  assert.deepEqual(state(null, 5, { agent: { kind: 'background', state: 'blocked' }, listAt: T0 }), ['waiting', 'dialog', true]);
  assert.equal(placeOf({ f: { entry: 'claude-desktop' } }), 'desktop'); assert.equal(placeOf({ f: { entry: 'cli' }, own: { alive: true } }), 'hex'); assert.equal(placeOf({ f: null, agent: { kind: 'background' } }), 'background');
  assert.equal(placeOf({ f: { entry: 'cli' }, own: { alive: false } }), 'hex'); assert.equal(placeOf({ f: { entry: 'cli' }, own: { alive: false }, agent: { kind: 'interactive' } }), 'terminal');
  assert.equal(stateOf({ f: { turn: 'closed', lastAt: 1, pending: [] }, own: { alive: false, cut: true }, now: 2 }).why, 'closed', 'its turn was over: nothing was cut off');
});

const screen = ['● Megnézem.', '─────────', ' Bash command', '', '   npm test', '', ' Do you want to proceed?', ' ❯ 1. Yes', '   2. Yes, and don\'t ask again', '      egy leírás', '   3. No (esc)', '', ' Esc to cancel'];
test('prompt: the question and its choices, read from the screen', () => {
  const p = readPrompt(screen);
  assert.equal(p.text, 'Bash command\n\n  npm test\n\nDo you want to proceed?'.replace('  npm', 'npm')); assert.deepEqual(p.options.map(o => o.key + o.text), ['1Yes', '2Yes, and don\'t ask again\negy leírás', '3No (esc)']); assert.equal(p.many, false);
  assert.equal(readPrompt(['Mit kérsz?', '❯ 1. [ ] Alma', '  2. [x] Körte']).many, true);
});
// the layout of a real permission question of Claude Code 2.1.353, with made-up contents
test('prompt: a command between dashed lines and a wrapped choice are read in full; a missing beginning is said', () => {
  const line = '─'.repeat(40), dash = '╌'.repeat(40);
  const real = [line, ' Bash command', '', ' Mappát készít', dash, ' mkdir "a & b"', ' ──────────', ' del x', dash, ' Do you want to proceed?', ' ❯ 1. Yes', '   2. Yes, and always allow access to', '      C:\\demo\\alma from', '      this project', '   3. Yes, and switch to auto mode', '   4. No', '', ' tab to amend · esc to cancel'];
  const p = readPrompt(real);
  assert.match(p.text, /^Bash command\n\nMappát készít\n\nmkdir "a & b"\n─+\ndel x\n\nDo you want to proceed\?$/); assert.equal(p.whole, true);
  assert.deepEqual(p.options.map(o => o.text), ['Yes', 'Yes, and always allow access to\nC:\\demo\\alma from\nthis project', 'Yes, and switch to auto mode', 'No']);
  assert.equal(readPrompt(real.slice(1)).whole, false);
});
test('prompt: a list in the conversation is not a question', () => {
  assert.equal(readPrompt(['❯ 1. első', '  2. második', '', '● Rendben.', '────', '❯ ', '────']), null, 'the person\'s own message above the input line');
  assert.equal(readPrompt(['1. első', '2. második']), null); assert.equal(readPrompt(['❯ 1. egy']), null); assert.equal(readPrompt(['', '']), null);
});

test('cli: values are items of a list, the normal mode is said out loud, skipping permissions cannot be chosen', () => {
  assert.deepEqual(startArgs({ id: 'I', name: '-x "y"', prompt: '--dangerously & "z"' }), ['--session-id', 'I', '--permission-mode', 'manual', '--name=-x "y"', '--', '--dangerously & "z"']);
  assert.deepEqual(startArgs({ id: 'I', model: 'opus', mode: 'plan' }), ['--session-id', 'I', '--permission-mode', 'plan', '--model', 'opus']);
  assert.deepEqual(resumeArgs({ id: 'I' }), ['--resume', 'I', '--permission-mode', 'manual']);
  assert.ok(!MODES.some(m => /bypass|dont/i.test(m)));
  assert.deepEqual(childEnv({ A: '1', ELECTRON_X: '1', HEX_HOME: 'x', NODE_OPTIONS: 'x', CLAUDE_CONFIG_DIR: 'c', CLAUDE_CODE_X: 'keep' }), { A: '1', CLAUDE_CONFIG_DIR: 'c', CLAUDE_CODE_X: 'keep', TERM: 'xterm-256color', COLORTERM: 'truecolor' });
  assert.ok(!('CLAUDE_CODE_SESSION_ID' in childEnv({ CLAUDECODE: '1', CLAUDE_CODE_SESSION_ID: 'x' })));
  assert.equal(findClaude({ PATH: 'C:\\nincs-ilyen' }), null);
});

test('view: waiting ones first, the longest wait on top, guesses below them', () => {
  const s = (id, state, sure, o = {}) => ({ id, state, sure, lastAt: 0, askedAt: 0, doneAt: 0, startedAt: 0, ...o });
  const l = [s('i', 'idle', true, { lastAt: 9, doneAt: 9 }), s('r', 'running', true, { lastAt: 99 }), s('g', 'waiting', false), s('w2', 'waiting', true, { askedAt: 5 }), s('w1', 'waiting', true, { askedAt: 2 }), s('e', 'ended', true, { startedAt: 8 })];
  assert.deepEqual(L.order(l).map(x => x.id), ['w1', 'w2', 'g', 'r', 'i', 'e']);
  assert.deepEqual(L.counts(l), { waiting: 2, running: 1 }); assert.deepEqual(L.summary(l, 7), { waiting: 2, finished: 1, started: 1 }); assert.deepEqual(L.summary(l, 0), { waiting: 2, finished: 0, started: 0 });
  assert.equal(L.nextWaiting(l, 'w1'), 'w2'); assert.equal(L.nextWaiting(l, 'g'), 'w1'); assert.equal(L.nextWaiting([], null), null);
  assert.equal(L.isNews(l[0], {}, 7), true); assert.equal(L.isNews(l[0], { i: 9 }, 7), false); assert.equal(L.isNews(l[0], {}, 0), false, 'the first time nothing is new');
  assert.deepEqual(L.ago(0, 90 * MIN), ['hour', 1]);
  assert.deepEqual(L.mergeSeen({ look: 1, at: { a: 5, b: 1 } }, { look: 3, at: { b: 2 } }), { look: 3, at: { a: 5, b: 2 } });
});
test('text: every state, reason, place and mode has its words', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../connectors/claude-code/state.mjs', import.meta.url), 'utf8');
  for (const [, why] of src.matchAll(/is\((?:'\w+'|[^']*'\w+' : '\w+'), '(\w+)'/g)) assert.ok(T.why[why], why);
  for (const p of ['desktop', 'editor', 'terminal', 'program', 'other']) assert.ok(T.where[p] && T.answerAt[p], p);
  for (const m of MODES) assert.ok(T.modes[m] && T.modeHelp[m], m);
});
