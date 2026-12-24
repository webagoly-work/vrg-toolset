// node --test Facility/test/live.test.js   the live view's feed, on invented transcripts in a temp folder
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { createLive, labelOf, hidePaths } = require('../live.js');
const { createServer } = require('../serve.js');
const { createDivisions } = require('../divisions.js');
const ID = n => `${String(n).repeat(8)}-1111-4111-8111-111111111111`;
const T0 = Date.now();

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-fac-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const proj = path.join(dir, 'projects', 'p'); fs.mkdirSync(proj, { recursive: true });
  let clock = T0;
  const file = id => path.join(proj, id + '.jsonl');
  const add = (f, ...es) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.appendFileSync(f, es.map(e => JSON.stringify({ timestamp: new Date(clock).toISOString(), cwd: 'C:\\x\\Repo', ...e }) + '\n').join('')); };
  return { dir, file, add, tick: ms => { clock += ms; }, live: o => createLive({ roots: [{ account: 'A', dir }], now: () => clock, ...o }) };
}
const user = text => ({ type: 'user', message: { role: 'user', content: text } });
const say = (text, stop = 'end_turn') => ({ type: 'assistant', message: { id: 'm' + Math.random(), model: 'claude-opus-5-6', stop_reason: stop, content: [{ type: 'text', text }], usage: { input_tokens: 1, cache_read_input_tokens: 99, output_tokens: 5 } } });
const call = (id, name, input) => ({ type: 'assistant', message: { id: 'm' + id, model: 'claude-opus-5-6', stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name, input }] } });
const result = (id, bad) => ({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'SECRET-RESULT', is_error: !!bad }] } });

test('a session walks through think, work, ask, done and rest', t => {
  const s = setup(t), f = s.file(ID(1)), L = s.live(), one = () => L.poll().sessions[0];
  s.add(f, user('do it')); assert.equal(one().state, 'think');
  s.add(f, call('a', 'Read', { file_path: 'C:\\x\\Repo\\terv.md' })); let v = one();
  assert.deepEqual([v.state, v.station, v.label, v.tool], ['work', 'read', 'terv.md', 'Read']);
  s.add(f, result('a')); assert.equal(one().state, 'think');
  s.add(f, call('b', 'AskUserQuestion', { questions: [] })); assert.equal(one().state, 'ask');
  s.add(f, result('b'), say('Kész.')); v = one(); assert.deepEqual([v.state, v.label, v.ctx], ['done', 'Kész.', 100]);
  s.tick(11 * 60000); assert.equal(one().state, 'rest');
  s.tick(40 * 60000); s.tick(10000); fs.utimesSync(f, T0 / 1000, T0 / 1000); assert.equal(L.poll().sessions.length, 0);
});

test('two parallel calls: still at work until both have answered', t => {
  const s = setup(t), f = s.file(ID(1)), L = s.live();
  s.add(f, user('x'), call('a', 'Bash', { command: 'x' }), call('b', 'Read', { file_path: 'b.md' }), result('b'));
  assert.deepEqual([L.poll().sessions[0].state, L.poll().sessions[0].station], ['work', 'run']);
});

test('commands, prompts, results and absolute paths never leave', t => {
  const s = setup(t), f = s.file(ID(1));
  s.add(f, user('SECRET-PROMPT'), call('a', 'Bash', { command: 'curl SECRET-COMMAND', description: 'Copy C:\\Users\\nev\\titok\\a.txt over' }), result('a', true), say('see /c/Users/nev/titok/b.txt'));
  const out = JSON.stringify(s.live().poll());
  assert.doesNotMatch(out, /SECRET|Users|titok|nev\b/); assert.match(out, /a\.txt/); assert.match(out, /"kind":"error"/);
  assert.equal(labelOf('Bash', { command: 'rm x' }), ''); assert.equal(hidePaths('16/24 done and/or'), '16/24 done and/or');
});

test('a line written in two halves, inside an accented letter, is read once and whole', t => {
  const s = setup(t), f = s.file(ID(1)), L = s.live(); s.add(f, user('x')); L.poll();
  const buf = Buffer.from(JSON.stringify({ timestamp: new Date(T0).toISOString(), ...say('Kész az őrszem') }) + '\n'), cut = buf.indexOf(Buffer.from('ő')) + 1;
  fs.appendFileSync(f, buf.subarray(0, cut)); assert.equal(L.poll().sessions[0].state, 'think');
  fs.appendFileSync(f, buf.subarray(cut)); const p = L.poll();
  assert.equal(p.sessions[0].label, 'Kész az őrszem'); assert.equal(p.feed.filter(e => e.kind === 'say').length, 1);
});

test('helpers come in, and leave after they finish', t => {
  const s = setup(t), f = s.file(ID(1)), L = s.live(); s.add(f, user('x'));
  const a = path.join(f.slice(0, -6), 'subagents', 'agent-1.jsonl'); s.add(a, { ...user('y'), isSidechain: true }, { ...call('q', 'WebSearch', { query: 'q' }), isSidechain: true });
  fs.writeFileSync(a.replace('.jsonl', '.meta.json'), JSON.stringify({ description: 'Keres' }));
  let g = L.poll().sessions[0].agents; assert.deepEqual([g.length, g[0].name, g[0].station], [1, 'Keres', 'comm']);
  s.add(a, { ...result('q'), isSidechain: true }, { ...say('vége'), isSidechain: true }); assert.equal(L.poll().sessions[0].agents[0].state, 'done');
  s.tick(30000); assert.equal(L.poll().sessions[0].agents.length, 0);
  const b = a.replace('agent-1', 'agent-2'); s.add(b, user('y'), call('h', 'SubagentHandback', {}), result('h')); assert.equal(L.poll().sessions[0].agents[0].state, 'done');
});

test('the Dev Night registry gives the codename, and an open permission request shows as waiting', t => {
  const s = setup(t), f = s.file(ID(2)), dn = path.join(s.dir, 'dn'), st = path.join(dn, 'state', '2026-01-02'); s.add(f, user('x')); s.add(s.file(ID(1)), { type: 'custom-title', customTitle: 'Torony' }, user('x'));
  fs.mkdirSync(st, { recursive: true }); fs.writeFileSync(path.join(st, 'devlines.json'), '\uFEFF' + JSON.stringify([{ code: 'Owl', tags: 'a, b', session: ID(2) }]));
  const L = s.live({ devNight: dn }); let p = L.poll().sessions;
  assert.deepEqual(p.map(x => [x.name, x.orchestrator]), [['Torony', true], ['Owl', false]]); assert.equal(p[1].state, 'think');
  fs.mkdirSync(path.join(dn, 'perm', 'Owl'), { recursive: true }); fs.writeFileSync(path.join(dn, 'perm', 'Owl', '1.req.json'), '{}'); assert.equal(L.poll().sessions[1].state, 'ask');
  fs.writeFileSync(path.join(dn, 'perm', 'Owl', '1.dec.json'), '{}'); assert.equal(L.poll().sessions[1].state, 'think');
});

test('for the side view: division, tokens counted once, tests, commit, a message, compaction, and still no words', t => {
  const s = setup(t), f = s.file(ID(1)), g = s.file(ID(2)), L = s.live(); s.add(g, { type: 'custom-title', customTitle: 'Alfa' }, user('x'));
  const use = { input_tokens: 100, cache_creation_input_tokens: 1000, cache_read_input_tokens: 50000, output_tokens: 300 }, c = (id, name, input) => { const e = call(id, name, input); e.message.usage = use; return e; };
  const one = c('a', 'Edit', { file_path: 'C:\\x\\Planner_VRG_U100\\.claude\\worktrees\\w\\Stack\\stack.js' });
  s.add(f, user('x'), one, one, result('a'), c('b', 'Bash', { command: 'node --test Stack/test/SECRET.test.js' }), { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'b', content: 'SECRET\n# pass 3\n# fail 1' }] } });
  s.add(f, c('d', 'Bash', { command: 'git commit -F SECRET' }), result('d'), { type: 'attachment', attachment: { type: 'queued_command', prompt: 'SECRET', origin: { kind: 'peer', name: 'Alfa', body: 'SECRET' } } }, { type: 'system', subtype: 'compact_boundary', compactMetadata: { preTokens: 300000, postTokens: 50000 } });
  const p = L.poll(), v = p.sessions.find(x => x.id === ID(1)); assert.doesNotMatch(JSON.stringify(p), /SECRET|peer/);
  assert.deepEqual([v.div, v.unit], ['cradle', 'VRG Rétegverem']); assert.deepEqual([v.flow.input, v.flow.cacheWrite, v.flow.output, v.flow.cacheRead, v.flow.compact], [150, 1500, 450, 75000, 250000]);
  assert.deepEqual(p.feed.filter(e => ['test', 'commit', 'msg', 'compact'].includes(e.kind)).map(e => [e.kind, e.ok, e.from]), [['test', false, undefined], ['commit', undefined, undefined], ['msg', undefined, ID(2)], ['compact', undefined, undefined]]);
  assert.deepEqual([v.sig.desk, v.sig.run], [2, 2]); s.tick(3 * 60000); assert.equal(L.poll().sessions.find(x => x.id === ID(1)).flow.output, 0); 
  s.add(f, user('[Request interrupted by user]')); assert.deepEqual((({ state, stalled }) => [state, stalled])(L.poll().sessions.find(x => x.id === ID(1))), ['done', false]);
});

// Red must be true: each way a session can fall silent, and what the page may say about it.
const last = (L, id = ID(1)) => { const v = L.poll().sessions.find(x => x.id === id); return [v.state, v.stalled, v.failed]; };
test('silent: a finished turn is done and then rests, however long it stays idle', t => {
  const s = setup(t), f = s.file(ID(1)), g = s.file(ID(2)), L = s.live(); s.add(f, user('x'), call('a', 'Read', { file_path: 'a.md' }), result('a'), say('Kész.')); s.add(g, user('x'), say('félbe', 'max_tokens'), { type: 'system', subtype: 'turn_duration', durationMs: 5 });
  assert.deepEqual(last(L), ['done', false, false]); assert.deepEqual(last(L, ID(2)), ['done', false, false]); s.tick(40 * 60000); assert.deepEqual(last(L), ['rest', false, false]); assert.deepEqual(last(L, ID(2)), ['rest', false, false]);
});
test('silent: a long tool call is work, not a stall', t => {
  const s = setup(t), f = s.file(ID(1)), L = s.live(); s.add(f, user('x'), call('a', 'Bash', { command: 'x', description: 'Hosszú futás' })); s.tick(40 * 60000); assert.deepEqual(last(L), ['work', false, false]);
});
const ask = source => ({ type: 'api-request', querySource: source || 'repl_main_thread' });
test('silent: a request is out and no line of any kind comes for twelve minutes: stalled; one new line clears it', t => {
  const s = setup(t), f = s.file(ID(1)), L = s.live(); s.add(f, user('x')); s.tick(1000); s.add(f, ask()); s.tick(11 * 60000); assert.deepEqual(last(L), ['think', false, false]);
  s.add(f, { type: 'call-started' }); s.tick(5 * 60000); assert.deepEqual(last(L), ['think', false, false], 'another kind of line is a sign of life'); s.tick(8 * 60000); assert.deepEqual(last(L), ['think', true, false]); s.add(f, say('megvan', 'tool_use')); assert.deepEqual(last(L), ['think', false, false]);
});
test('silent: no tool runs and no request is out: the turn is over, whatever its last line was', t => {
  const s = setup(t), f = s.file(ID(1)), L = s.live(); s.add(f, user('x'), ask()); s.tick(1000); s.add(f, call('a', 'Yield', {}), result('a'), ask('title')); assert.deepEqual(last(L), ['think', false, false]); s.tick(2 * 60000); assert.deepEqual(last(L), ['done', false, false]); s.tick(15 * 60000); assert.deepEqual(last(L), ['rest', false, false]);
});
test('silent: a transcript that does not write its requests down: unknown, never red', t => {
  const s = setup(t), f = s.file(ID(1)), L = s.live(); s.add(f, user('x'), call('a', 'Read', { file_path: 'a.md' }), result('a')); s.tick(5 * 60000); assert.deepEqual(last(L), ['think', false, false]); s.tick(8 * 60000); assert.deepEqual(last(L), ['unknown', false, false]);
});
test('silent: an API error ends the turn and is a failure until the next answer', t => {
  const s = setup(t), f = s.file(ID(1)), L = s.live(); s.add(f, user('x'), { ...say('API Error', 'stop_sequence'), isApiErrorMessage: true }); assert.deepEqual(last(L), ['done', false, true]); s.add(f, user('újra'), say('Jó.')); assert.deepEqual(last(L), ['done', false, false]);
});
test('a line of several megabytes at the end (a picture) does not hide what came before it, and an unreadable end is unknown, not red', t => {
  const s = setup(t), f = s.file(ID(1)), g = s.file(ID(2)), pic = n => ({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'p', content: 'x'.repeat(n) }] } });
  for (const x of [f, g]) { s.add(x, { type: 'custom-title', customTitle: 'Nagy' }, user('x'), { type: 'attachment', attachment: 'x'.repeat(300000) }); } s.tick(40 * 60000); s.add(f, call('p', 'Read', { file_path: 'kép.png' }), pic(3e6), say('Megnéztem.')); s.add(f, { type: 'api-request-blob', blob: 'x'.repeat(2e6) });
  assert.deepEqual(last(s.live()), ['done', false, false]); assert.equal(s.live().poll().sessions[0].name, 'Nagy');
  fs.appendFileSync(g, 'x'.repeat(80e6) + '\n'); assert.deepEqual(last(s.live(), ID(2)), ['unknown', false, false]);
});

test('a folder that may carry a client’s name gives its division only', () => {
  const D = createDivisions({ repo: path.resolve(__dirname, '..', '..') });
  assert.deepEqual(D.ofPath('H:\\VRG\\Full\\jobs\\Kovács Anna\\ajanlat.md'), { div: 'ops', unit: 'Munkák' }); assert.equal(D.ofPath('H:\\VRG\\Full\\Planner_VRG_U100\\Ismeretlen\\x.md'), null); assert.equal(D.ofPath('C:\\elsewhere\\x'), null);
  assert.equal(D.ofPath('H:\\VRG\\Full\\Planner_VRG_U100\\shared\\fui\\a.css').div, 'look'); assert.equal(D.ofPath('H:/VRG/Full/Planner_VRG_U100/Hub/a.js').div, 'surface'); assert.equal(D.inText('cat Inventory/src/a.js').div, 'ops'); assert.equal(D.inText('echo hello'), null);
});

test('a fork is named by its own request; an answered one-shot run is left out', t => {
  const s = setup(t); s.add(s.file(ID(1)), { type: 'custom-title', customTitle: 'Torony ⑂ új nézet' }, user('x')); s.add(s.file(ID(2)), { ...user('x'), entrypoint: 'sdk-cli' }, say('OK'));
  assert.deepEqual(s.live().poll().sessions.map(x => [x.name, x.orchestrator]), [['⑂ új nézet', false]]);
});

test('a big transcript: name from its head, state from its tail', t => {
  const s = setup(t), f = s.file(ID(1)); s.add(f, { type: 'custom-title', customTitle: 'Régi név' }, call('old', 'Read', { file_path: 'old.md' }));
  const pad = { type: 'attachment', attachment: 'x'.repeat(100000) }; for (let i = 0; i < 20; i++) s.add(f, pad); s.add(f, user('x'), call('n', 'Write', { file_path: 'uj.md' }));
  const v = s.live().poll().sessions[0]; assert.deepEqual([v.name, v.state, v.label], ['Régi név', 'work', 'uj.md']);
});

test('the server: streams to its own host, refuses another host, dot folders and writes', async t => {
  const s = setup(t); s.add(s.file(ID(1)), user('x'));
  const probe = http.createServer(); await new Promise(r => probe.listen(0, '127.0.0.1', r)); const port = probe.address().port; await new Promise(r => probe.close(r));
  const srv = createServer({ live: s.live(), port, every: 50 }); await new Promise(r => srv.listen(port, '127.0.0.1', r)); t.after(() => { srv.closeAllConnections(); srv.close(); });
  const get = (p, headers = {}, method = 'GET') => new Promise((ok, no) => { const q = http.request({ port, host: '127.0.0.1', path: p, headers, method }, r => { if (p === '/api/live' && r.statusCode === 200) { r.once('data', d => { ok({ code: 200, body: String(d) }); q.destroy(); }); return; } r.resume(); ok({ code: r.statusCode }); }); q.on('error', no); q.end(); });
  assert.equal(JSON.parse((await get('/api/live')).body.slice(6)).format, 'vrg-facility-live');
  assert.equal((await get('/api/live', { host: 'evil.test' })).code, 403);
  assert.equal((await get('/.claude/settings.json')).code, 403); assert.equal((await get('/.git/config')).code, 403); assert.equal((await get('/', {}, 'POST')).code, 405);
});
