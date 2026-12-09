// node --test shared/test/mcp-stdio.test.js — the shared MCP core, in process and over a real pipe.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { spawn } = require('child_process');
const { createServer, validate } = require('../mcp-stdio');

const srv = createServer({
  name: 'fx', title: 'Fixture', version: '1.2.3', instructions: 'a fixture',
  tools: [
    { name: 'echo', description: 'echo', annotations: { readOnlyHint: true },
      inputSchema: { type: 'object', properties: { s: { type: 'string' }, n: { type: 'integer', minimum: 0 }, k: { enum: ['a', 'b'] }, ids: { type: 'array', items: { type: 'string' } }, z: { type: ['array', 'null'] } }, required: ['s'], additionalProperties: false },
      call: a => 'echo ' + a.s },
    { name: 'obj', description: 'object', inputSchema: { type: 'object', properties: {} }, call: async () => ({ a: 1 }) },
    { name: 'flag', description: 'tool error', inputSchema: { type: 'object' }, call: () => ({ text: 'no', isError: true }) },
    { name: 'boom', description: 'throws', inputSchema: { type: 'object' }, call: () => { throw new Error('kaboom'); } },
    { name: 'coded', description: 'throws coded', inputSchema: { type: 'object' }, call: () => { throw Object.assign(new Error('bad'), { code: -32602 }); } },
    { name: 'slow', description: 'slow', inputSchema: { type: 'object' }, call: () => new Promise(r => setTimeout(() => r('slow'), 60)) },
    { name: 'ctx', description: 'ctx', inputSchema: { type: 'object' }, call: (a, c) => 'ctx ' + c },
  ],
  resources: [{ uri: 'fx://r', name: 'r', mimeType: 'application/json', read: c => ({ c }) }],
});

test('initialize: the client revision when known, otherwise the newest; capabilities follow the tables', async () => {
  const r = await srv.handle({ id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } });
  assert.equal(r.protocolVersion, '2024-11-05');
  assert.deepEqual(r.capabilities, { tools: {}, resources: {} });
  assert.deepEqual(r.serverInfo, { name: 'fx', version: '1.2.3', title: 'Fixture' });
  assert.equal(r.instructions, 'a fixture');
  assert.equal((await srv.handle({ id: 2, method: 'initialize', params: { protocolVersion: '1999-01-01' } })).protocolVersion, '2025-06-18');
  const bare = createServer({ name: 'b', tools: [] });
  assert.deepEqual((await bare.handle({ id: 1, method: 'initialize', params: {} })).capabilities, { tools: {} });
  await assert.rejects(bare.handle({ id: 2, method: 'resources/list' }), e => e.code === -32601);
});

test('tools/list carries annotations; calls map to text, JSON, isError and JSON-RPC errors', async () => {
  const { tools } = await srv.handle({ id: 1, method: 'tools/list' });
  assert.deepEqual(tools.map(t => t.name), ['echo', 'obj', 'flag', 'boom', 'coded', 'slow', 'ctx']);
  assert.deepEqual(tools[0].annotations, { readOnlyHint: true });
  assert.ok(!('call' in tools[0]));
  const call = (name, args, ctx) => srv.handle({ id: 9, method: 'tools/call', params: { name, arguments: args } }, ctx);
  assert.deepEqual(await call('echo', { s: 'hi' }), { content: [{ type: 'text', text: 'echo hi' }] });
  assert.equal(JSON.parse((await call('obj', {})).content[0].text).a, 1);
  assert.deepEqual(await call('flag', {}), { content: [{ type: 'text', text: 'no' }], isError: true });
  const b = await call('boom', {});
  assert.equal(b.isError, true); assert.match(b.content[0].text, /kaboom/);
  await assert.rejects(call('coded', {}), e => e.code === -32602);
  await assert.rejects(call('nope', {}), e => e.code === -32602 && /unknown tool/.test(e.message));
  assert.equal((await call('ctx', {}, 'C')).content[0].text, 'ctx C');
});

test('arguments are checked before the call', async () => {
  const s = { type: 'object', properties: { s: { type: 'string' }, n: { type: 'integer', minimum: 0 }, k: { enum: ['a', 'b'] }, ids: { type: 'array', items: { type: 'string' } }, z: { type: ['array', 'null'] } }, required: ['s'], additionalProperties: false };
  assert.deepEqual(validate({ s: 'x', n: 2, k: 'a', ids: ['1'], z: null }, s), []);
  assert.match(validate({}, s)[0], /arguments\.s: required/);
  assert.match(validate({ s: 1 }, s)[0], /expected string, got number/);
  assert.match(validate({ s: 'x', n: 1.5 }, s)[0], /expected integer/);
  assert.match(validate({ s: 'x', n: -1 }, s)[0], /below the minimum/);
  assert.match(validate({ s: 'x', k: 'c' }, s)[0], /one of "a", "b"/);
  assert.match(validate({ s: 'x', ids: ['1', 2] }, s)[0], /ids\[1\]/);
  assert.match(validate({ s: 'x', q: 1 }, s)[0], /unknown argument \(known: s, n, k, ids, z\)/);
  assert.match(validate('x', s)[0], /expected object/);
  await assert.rejects(srv.handle({ id: 1, method: 'tools/call', params: { name: 'echo', arguments: { s: 5 } } }), e => e.code === -32602);
});

test('resources, ping, notifications and unknown methods', async () => {
  assert.deepEqual((await srv.handle({ id: 1, method: 'resources/list' })).resources, [{ uri: 'fx://r', name: 'r', mimeType: 'application/json' }]);
  assert.deepEqual(await srv.handle({ id: 2, method: 'resources/read', params: { uri: 'fx://r' } }, 7),
    { contents: [{ uri: 'fx://r', mimeType: 'application/json', text: '{"c":7}' }] });
  await assert.rejects(srv.handle({ id: 3, method: 'resources/read', params: { uri: 'fx://x' } }), e => e.code === -32602);
  assert.deepEqual(await srv.handle({ id: 4, method: 'ping' }), {});
  assert.equal(await srv.handle({ method: 'notifications/initialized' }), undefined);
  assert.equal(await srv.handle({ method: 'notifications/cancelled', params: { requestId: 3 } }), undefined);
  await assert.rejects(srv.handle({ id: 5, method: 'nope' }), e => e.code === -32601 && /method not found/.test(e.message));
});

test('over a real pipe: answers in request order, stdout is protocol only, a batch and a bad line are refused, exit 0 on end', async () => {
  const code = `require(${JSON.stringify(path.join(__dirname, '..', 'mcp-stdio.js'))}).createServer({ name: 'p', tools: [
    { name: 'slow', inputSchema: { type: 'object' }, call: () => new Promise(r => setTimeout(() => r('slow'), 80)) },
    { name: 'fast', inputSchema: { type: 'object' }, call: () => { console.error('to stderr'); return 'fast'; } } ] }).listen();`;
  const child = spawn(process.execPath, ['-e', code], { stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '', err = '';
  child.stdout.on('data', d => out += d); child.stderr.on('data', d => err += d);
  const rq = (id, method, params) => JSON.stringify({ jsonrpc: '2.0', id, method, params });
  child.stdin.write([rq(1, 'initialize', { protocolVersion: '2025-06-18' }), JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    rq(2, 'tools/call', { name: 'slow' }), rq(3, 'tools/call', { name: 'fast' }), 'not json', '[1,2]'].join('\n') + '\n');
  child.stdin.end(rq(4, 'ping'));   // the last line without a newline is still answered
  const exit = await new Promise(r => child.on('close', r));
  assert.equal(exit, 0);
  const lines = out.trim().split('\n').map(l => JSON.parse(l));   // every stdout line parses
  assert.deepEqual(lines.map(l => l.id), [1, 2, 3, null, null, 4]);
  assert.equal(lines[1].result.content[0].text, 'slow');
  assert.equal(lines[3].error.code, -32700);
  assert.equal(lines[4].error.code, -32600);
  assert.match(err, /to stderr/);
});
