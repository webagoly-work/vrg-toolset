// node --test Facility/test/phone.test.js   what the phone gets of the live view, and what it never gets; invented transcripts in a temp folder
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const F = require('../build.js'), { createLive } = require('../live.js'), { createServer } = require('../serve.js'), { createPhone } = require('../phone/feed.js'), demo = require('../side/demo.js');
const L = F.readSideLayout(), ID = n => `${String(n).repeat(8)}-1111-4111-8111-111111111111`, T0 = Date.now(), sleep = ms => new Promise(r => setTimeout(r, ms));

// one session with something private in every place a transcript has
function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-phone-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const proj = path.join(dir, 'projects', 'p'); fs.mkdirSync(proj, { recursive: true }); let clock = T0;
  const file = id => path.join(proj, id + '.jsonl'), add = (f, ...es) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.appendFileSync(f, es.map(e => JSON.stringify({ timestamp: new Date(clock).toISOString(), cwd: 'H:\\VRG\\Full\\jobs\\Titkos Ügyfél', ...e }) + '\n').join('')); };
  return { dir, file, add, tick: ms => { clock += ms; }, live: o => createLive({ roots: [{ account: 'A', dir }], now: () => clock, ...o }) };
}
const user = text => ({ type: 'user', message: { role: 'user', content: text } });
const say = text => ({ type: 'assistant', message: { id: 'm' + Math.random(), model: 'claude-opus-5-6', stop_reason: 'end_turn', content: [{ type: 'text', text }], usage: { input_tokens: 10, cache_creation_input_tokens: 1000, output_tokens: 500 } } });
const call = (id, name, input) => ({ type: 'assistant', message: { id: 'm' + id, model: 'claude-opus-5-6', stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name, input }] } });
const result = (id, bad) => ({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'TITOK-eredmény', is_error: !!bad }] } });
function private_(s) {
  const f = s.file(ID(1));
  s.add(f, { type: 'custom-title', customTitle: 'Titkos Ügyfél konyha' }, user('TITOK-kérés'), call('a', 'Bash', { command: 'curl TITOK-parancs', description: 'TITOK-leírás' }), result('a', true), call('b', 'Read', { file_path: 'H:\\VRG\\Full\\jobs\\Titkos Ügyfél\\TITOK-ajanlat.md' }), result('b'), say('TITOK-válasz: C:\\Users\\nev\\x.txt'), user('TITOK-második'), call('c', 'Edit', { file_path: 'H:\\VRG\\Full\\jobs\\Titkos Ügyfél\\TITOK-lista.md' }));
  s.add(s.file(ID(2)), { type: 'ai-title', aiTitle: 'TITOK-cím a kérésből' }, user('TITOK'), say('TITOK'));
  s.add(s.file(ID(3)), user('TITOK'), say('TITOK'));                    // no title at all: live.js names it after its folder
  const a = path.join(f.slice(0, -6), 'subagents', 'agent-1.jsonl'); s.add(a, { ...user('TITOK'), isSidechain: true }, { ...call('q', 'WebSearch', { query: 'TITOK-keresés' }), isSidechain: true }); fs.writeFileSync(a.replace('.jsonl', '.meta.json'), JSON.stringify({ description: 'TITOK-segéd' }));
}
const strings = v => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);

test('without the switch: no prompt, command, path, label, title, folder, client name or real id', t => {
  const s = setup(t); private_(s); const snap = s.live().poll(), P = createPhone({ layout: L }), p = P.reduce(snap), out = JSON.stringify(p);
  assert.match(JSON.stringify(snap), /Titkos Ügyfél/, 'the test has something to hide'); assert.match(JSON.stringify(snap), /TITOK/);
  assert.doesNotMatch(out, /titok|titkos|ügyfél|jobs|users|curl|\\\\|\.md|\.txt|1111/i);
  assert.deepEqual([p.format, p.version, p.words, p.sessions.length], ['vrg-facility-phone', 1, 'none', 3]); assert.ok(p.sessions.every(x => /^Menet \d$/.test(x.name)));
  // the other way round: every word in it is one of a known few
  const ok = new Set(['vrg-facility-phone', 'none', 'work', 'think', 'ask', 'done', 'rest', 'unknown', 'read', 'desk', 'run', 'comm', 'say', 'prompt', 'error', 'test', 'commit', 'publish', 'msg', 'compact', '', ...L.rooms.map(r => r.id), ...L.areas.map(a => a.id), ...L.divisions.map(d => d.id)]);
  for (const w of strings(p)) assert.ok(ok.has(w) || /^[0-9a-f]{10}$/.test(w) || /^Menet \d+$/.test(w), 'unexpected text: ' + w);
});

test('a field nobody has thought of does not go to the phone', () => {
  const snap = demo.create(20, L).at(1e12), dirt = o => { o.extra = 'TITOK'; o.text = o.label = o.tool = o.place = o.unit = o.model = o.tags = 'TITOK'; }; snap.extra = 'TITOK'; snap.sessions.forEach(s => { dirt(s); s.name = 'TITOK'; s.flow.extra = 'TITOK'; s.flow.input = 'TITOK'; s.agents.forEach(a => { dirt(a); a.name = 'TITOK'; }); }); snap.feed.forEach(e => { dirt(e); e.who = 'TITOK'; }); snap.feed.push({ t: 1, kind: 'TITOK', sid: snap.sessions[0].id });
  snap.sessions[1].state = snap.sessions[1].station = 'TITOK'; assert.doesNotMatch(JSON.stringify(createPhone({ layout: L }).reduce(snap)), /TITOK/);
  assert.doesNotMatch(JSON.stringify(createPhone({ layout: L, words: 'bármi' }).reduce(snap)), /TITOK/, 'an unknown switch is no switch'); assert.throws(() => createPhone({ layout: L }).reduce({ format: 'other', version: 1 }), /unknown format/);
});

test('the switch: names gives titles only, all gives labels and helpers too, and still no prompt, command, path or folder', t => {
  const s = setup(t); private_(s); const snap = s.live().poll(), names = createPhone({ layout: L, words: 'names' }).reduce(snap), all = createPhone({ layout: L, words: 'all' }).reduce(snap);
  assert.deepEqual(names.sessions.map(x => x.name).sort(), ['Menet 1', 'TITOK-cím a kérésből', 'Titkos Ügyfél konyha'].sort()); assert.doesNotMatch(JSON.stringify(names), /leírás|lista|segéd|válasz/);
  assert.match(JSON.stringify(all), /TITOK-segéd/); assert.match(JSON.stringify(all), /TITOK-lista\.md/); for (const p of [names, all]) assert.doesNotMatch(JSON.stringify(p), /TITOK-(kérés"|parancs|eredmény|második|keresés)|jobs|Users|[A-Za-z]:\\/);
});

test('a codename goes through, the state and the numbers are the real ones, the room is one of the building', t => {
  const s = setup(t), dn = path.join(s.dir, 'dn'), st = path.join(dn, 'state', '2026-01-02'); private_(s); fs.mkdirSync(st, { recursive: true }); fs.writeFileSync(path.join(st, 'devlines.json'), JSON.stringify([{ code: 'Owl', tags: 'x', session: ID(1) }]));
  const L1 = s.live({ devNight: dn }), P = createPhone({ layout: L }), snap = L1.poll(), v = snap.sessions.find(x => x.id === ID(1)), o = P.reduce(snap).sessions.find(x => x.name === 'Owl');
  assert.deepEqual([o.state, o.station, o.since, o.ctx, o.failed, o.agents.length], [v.state, v.station, v.since, v.ctx, false, 1]); assert.ok(L.rooms.some(r => r.id === o.room)); assert.equal(o.flow.output, v.flow.output);
  fs.mkdirSync(path.join(dn, 'perm', 'Owl'), { recursive: true }); fs.writeFileSync(path.join(dn, 'perm', 'Owl', '1.req.json'), '{}'); assert.equal(P.reduce(L1.poll()).sessions.find(x => x.name === 'Owl').state, 'ask', 'an open permission request shows as waiting');
});

test('a session keeps its number, and only a state, a room or a prompt is urgent', () => {
  const g = demo.create(9, L), P = createPhone({ layout: L }), a = P.reduce(g.at(1e12)), s2 = g.at(1e12); s2.sessions.splice(2, 1); const b = P.reduce(s2); for (const x of b.sessions) assert.equal(x.name, a.sessions.find(y => y.id === x.id).name);
  const base = g.at(1e12), more = JSON.parse(JSON.stringify(base)); more.sessions[0].flow.output += 500; more.sessions[0].station = 'read'; assert.equal(P.urgent(P.reduce(base)), P.urgent(P.reduce(more)));
  more.feed.push({ t: 1e12, kind: 'prompt', sid: more.sessions[0].id }); assert.notEqual(P.urgent(P.reduce(base)), P.urgent(P.reduce(more))); const asks = JSON.parse(JSON.stringify(base)); asks.sessions[1].state = 'ask'; assert.notEqual(P.urgent(P.reduce(base)), P.urgent(P.reduce(asks)));
});

// ---------------------------------------------------------------- the server
async function serve(t, live, opts) {
  const probe = http.createServer(); await new Promise(r => probe.listen(0, '127.0.0.1', r)); const port = probe.address().port; await new Promise(r => probe.close(r));
  const srv = createServer({ live, port, every: 40, ...opts }); await new Promise(r => srv.listen(port, '127.0.0.1', r)); t.after(() => { srv.closeAllConnections(); srv.close(); });
  const get = (p, headers = {}, method = 'GET') => new Promise((ok, no) => { const q = http.request({ port, host: '127.0.0.1', path: p, headers, method }, r => { let b = ''; r.on('data', d => { b += d; }); r.on('end', () => ok({ code: r.statusCode, body: b, head: r.headers })); }); q.on('error', no); q.end(); });
  const stream = (p, headers = {}) => new Promise((ok, no) => { const q = http.request({ port, host: '127.0.0.1', path: p, headers }, r => { const o = { code: r.statusCode, text: '', close: () => q.destroy() }; r.on('data', d => { o.text += d; }); r.on('error', () => {}); ok(o); }); q.on('error', no); q.end(); t.after(() => q.destroy()); });
  return { get, stream, port };
}
const VIA = { 'x-vrg-via': 'relay' };

test('through the relay a phone reaches its own page and stream, and nothing else of the PC', async t => {
  const s = setup(t); private_(s); const { get, stream } = await serve(t, s.live());
  for (const p of ['/api/live', '/CLAUDE.md', '/launcher/vrg-menu.json', '/Facility/live.js', '/Facility/dist/vrg-facility-phone.html']) assert.equal((await get(p, VIA)).code, 403, p);
  assert.equal((await get('/phone/other', VIA)).code, 404); assert.equal((await get('/phone/..%2f..%2fCLAUDE.md', VIA)).code, 404);
  for (const p of ['/', '/side', '/Facility/dist/vrg-facility-side.html']) { const r = await get(p, VIA); assert.deepEqual([r.code, r.head.location], [302, '/phone'], p); }
  assert.equal((await get('/phone/state', VIA, 'POST')).code, 405); assert.equal((await get('/phone/state', { ...VIA, 'cf-ray': 'x' })).code, 403); assert.equal((await get('/phone', { host: 'evil.test' })).code, 403);
  const page = await get('/phone', VIA); assert.equal(page.code, 200); assert.match(page.head['content-security-policy'], /default-src 'none'/);
  const one = JSON.parse((await get('/phone/state', VIA)).body); assert.equal(one.format, 'vrg-facility-phone');
  const e = await stream('/phone/live', VIA); await sleep(150); assert.match(e.text, /^retry: 3000\n\ndata: \{"format":"vrg-facility-phone"/); assert.match(e.text, /event: page/); assert.doesNotMatch(e.text, /titok|titkos/i);
});

test('the stream: a prompt arrives at once, tokens wait, a beat tells that the PC is alive', async t => {
  const s = setup(t), f = s.file(ID(1)); s.add(f, user('x'), say('y')); const { stream } = await serve(t, s.live(), { phoneEvery: 600, beatEvery: 120 }), e = await stream('/phone/live'); await sleep(300);
  assert.match(e.text, /event: beat\ndata: \{"at":\d+\}/); let n = e.text.length; s.add(f, user('új kérés')); await sleep(140); const got = e.text.slice(n); assert.match(got, /"kind":"prompt"/); assert.match(got, /"state":"think"/);
});

test('no beat when the transcripts cannot be read, so an old picture is not kept young', async t => {
  const g = demo.create(3, L); let broken = false; const { get, stream } = await serve(t, { poll() { if (broken) throw new Error('x'); return g.at(1e12); } }, { beatEvery: 60 }), e = await stream('/phone/live'); await sleep(250); assert.match(e.text, /event: beat/); broken = true; await sleep(60); const n = e.text.length; await sleep(300); assert.equal(e.text.length, n); assert.equal((await get('/phone/state')).code, 503);
});

test('nobody watches: the transcripts are not read', async t => {
  const g = demo.create(3, L); let polls = 0; const { stream } = await serve(t, { poll() { polls++; return g.at(1e12); } }), e = await stream('/phone/live'); await sleep(200); assert.ok(polls > 2); e.close(); await sleep(100); const n = polls; await sleep(200); assert.equal(polls, n);
});
