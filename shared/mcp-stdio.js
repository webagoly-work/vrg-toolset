// shared/mcp-stdio.js — one Model Context Protocol server core for every VRG tool. Zero dependencies.
//
// Transport: JSON-RPC 2.0 over stdio, one message per line (the MCP stdio transport). stdout carries
// protocol lines only; anything human goes to stderr through `log`.
//
// A server is data plus one call per tool:
//
//   const { createServer } = require('<repo>/shared/mcp-stdio');
//   const srv = createServer({
//     name: 'vrg-x', title: 'VRG X', version: '1.0.0', instructions: '…',
//     tools: [{ name, title?, description, inputSchema, annotations?, call(args, ctx) }],
//     resources: [{ uri, name, description?, mimeType?, read(ctx) }],      // optional
//   });
//   srv.listen({ ctx });            // stdin/stdout; returns a promise that settles when stdin ends
//   srv.handle(msg, ctx)            // one message → result | undefined (notification); throws {code}
//
// What a tool's call may return (sync or async):
//   string                       → one text block
//   { text, isError? }           → one text block, flagged when isError
//   { content: [...], isError? } → passed through as is
//   anything else                → its JSON (pretty under 4 KB) as one text block
// A thrown error with a numeric `code` becomes a JSON-RPC error (-32602 for bad arguments …);
// any other thrown error becomes a tool result with isError:true, so the model can read it and retry.
//
// Arguments are checked against the tool's inputSchema before the call (a small validator, not a
// JSON-Schema engine: type, required, enum, additionalProperties:false, items.type, minimum/maximum).
// A mismatch is JSON-RPC -32602 and the tool never runs.
//
// Hand-rolled on purpose (Planner docs/mcp/DECISIONS.md Q-02 C). Switch to @modelcontextprotocol/sdk —
// exact version + integrity in a package-lock — when any of these becomes true: a client needs the
// Streamable HTTP transport (the phone or the CYD talking MCP directly); we want sampling, elicitation
// or progress notifications; a protocol revision after 2025-06-18 changes something we use; or this
// file passes ~300 lines. Until then servers hand this module plain tables, so the switch touches
// this file only.
'use strict';

const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];   // newest first; the first is our default

const rpcError = (code, message, data) => Object.assign(new Error(message), { code, data });

// ---- argument check --------------------------------------------------------------------------
const typeOf = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
function typeOk(v, t) {
  if (Array.isArray(t)) return t.some(x => typeOk(v, x));
  if (t === 'integer') return Number.isInteger(v);
  if (t === 'number') return typeof v === 'number' && Number.isFinite(v);
  return typeOf(v) === t;
}
function check(v, s, at, errs) {
  if (!s || typeof s !== 'object') return;
  if (s.type && !typeOk(v, s.type)) { errs.push(`${at}: expected ${[].concat(s.type).join(' or ')}, got ${typeOf(v)}`); return; }
  if (s.enum && !s.enum.some(e => e === v)) errs.push(`${at}: must be one of ${s.enum.map(e => JSON.stringify(e)).join(', ')}`);
  if (typeof v === 'number') {
    if (s.minimum !== undefined && v < s.minimum) errs.push(`${at}: below the minimum ${s.minimum}`);
    if (s.maximum !== undefined && v > s.maximum) errs.push(`${at}: above the maximum ${s.maximum}`);
  }
  if (typeOf(v) === 'array' && s.items) v.forEach((x, i) => check(x, s.items, `${at}[${i}]`, errs));
  if (typeOf(v) === 'object') {
    const props = s.properties || {};
    for (const k of s.required || []) if (!(k in v)) errs.push(`${at}.${k}: required`);
    for (const [k, x] of Object.entries(v)) {
      if (props[k]) check(x, props[k], `${at}.${k}`, errs);
      else if (s.additionalProperties === false) errs.push(`${at}.${k}: unknown argument (known: ${Object.keys(props).join(', ') || 'none'})`);
    }
  }
}
function validate(args, schema) { const errs = []; check(args, schema, 'arguments', errs); return errs; }

// ---- results ---------------------------------------------------------------------------------
function asResult(r) {
  if (typeof r === 'string') return { content: [{ type: 'text', text: r }] };
  if (r && Array.isArray(r.content)) return r.isError ? r : { content: r.content };
  if (r && typeof r.text === 'string' && Object.keys(r).every(k => k === 'text' || k === 'isError')) {
    return r.isError ? { content: [{ type: 'text', text: r.text }], isError: true } : { content: [{ type: 'text', text: r.text }] };
  }
  const compact = JSON.stringify(r === undefined ? null : r);
  return { content: [{ type: 'text', text: compact.length < 4096 ? JSON.stringify(r === undefined ? null : r, null, 2) : compact }] };
}

// ---- the server ------------------------------------------------------------------------------
function createServer(def) {
  const tools = def.tools || [], resources = def.resources || [];
  const names = new Set();
  for (const t of tools) {
    if (!t.name || typeof t.call !== 'function') throw new Error('mcp-stdio: every tool needs a name and a call');
    if (names.has(t.name)) throw new Error('mcp-stdio: duplicate tool ' + t.name);
    names.add(t.name);
  }
  const listed = tools.map(t => {
    const o = { name: t.name };
    if (t.title) o.title = t.title;
    o.description = t.description || '';
    o.inputSchema = t.inputSchema || { type: 'object', properties: {} };
    if (t.annotations) o.annotations = t.annotations;
    return o;
  });
  const caps = { tools: {} };
  if (resources.length) caps.resources = {};

  async function handle(msg, ctx) {
    const { id, method, params = {} } = msg || {};
    const isRequest = id !== undefined && id !== null;
    switch (method) {
      case 'initialize': {
        const v = PROTOCOLS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOLS[0];
        const info = { name: def.name, version: def.version || '0.0.0' };
        if (def.title) info.title = def.title;
        const out = { protocolVersion: v, capabilities: caps, serverInfo: info };
        if (def.instructions) out.instructions = def.instructions;
        return out;
      }
      case 'ping': return {};
      case 'tools/list': return { tools: listed };
      case 'tools/call': {
        const t = tools.find(x => x.name === params.name);
        if (!t) throw rpcError(-32602, `unknown tool ${params.name}`);
        const args = params.arguments == null ? {} : params.arguments;
        const errs = validate(args, t.inputSchema || { type: 'object' });
        if (errs.length) throw rpcError(-32602, `invalid arguments for ${t.name}: ${errs.join('; ')}`);
        try { return asResult(await t.call(args, ctx)); }
        catch (e) {
          if (typeof e.code === 'number') throw e;
          return { content: [{ type: 'text', text: 'Error: ' + (e && e.message || String(e)) }], isError: true };
        }
      }
      case 'resources/list':
        if (!resources.length) break;
        return { resources: resources.map(r => ({ uri: r.uri, name: r.name, ...(r.description ? { description: r.description } : {}), mimeType: r.mimeType || 'text/plain' })) };
      case 'resources/read': {
        if (!resources.length) break;
        const r = resources.find(x => x.uri === params.uri);
        if (!r) throw rpcError(-32602, `unknown resource ${params.uri}`);
        const text = await r.read(ctx);
        return { contents: [{ uri: r.uri, mimeType: r.mimeType || 'text/plain', text: typeof text === 'string' ? text : JSON.stringify(text) }] };
      }
    }
    if (!isRequest) return undefined;   // notifications (initialized, cancelled …) get no answer
    throw rpcError(-32601, `method not found: ${method}`);
  }

  function listen({ input = process.stdin, output = process.stdout, ctx, log = s => process.stderr.write(s + '\n') } = {}) {
    const send = m => output.write(JSON.stringify(m) + '\n');
    let buf = '', chain = Promise.resolve();
    const one = async line => {
      let msg;
      try { msg = JSON.parse(line); } catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } }); return; }
      if (Array.isArray(msg)) { send({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'batch arrays are not part of MCP' } }); return; }
      const isRequest = msg && msg.id !== undefined && msg.id !== null;
      try {
        const result = await handle(msg, ctx);
        if (isRequest) send({ jsonrpc: '2.0', id: msg.id, result: result === undefined ? {} : result });
      } catch (e) {
        if (typeof e.code !== 'number') log(String(e && e.stack || e));
        if (isRequest) send({ jsonrpc: '2.0', id: msg.id, error: { code: typeof e.code === 'number' ? e.code : -32603, message: e.message, ...(e.data !== undefined ? { data: e.data } : {}) } });
      }
    };
    input.setEncoding && input.setEncoding('utf8');
    // Answers go out in the order the requests came in: each line waits for the one before it.
    input.on('data', chunk => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (line) chain = chain.then(() => one(line));
      }
    });
    // No process.exit on end: on Windows a pipe write is asynchronous, and exiting early would cut the
    // last answers off. The process ends by itself once nothing is pending.
    return new Promise(res => input.on('end', () => { const tail = buf.trim(); buf = ''; if (tail) chain = chain.then(() => one(tail)); chain.then(res); }));
  }

  return { handle, listen, tools: listed, PROTOCOLS };
}

module.exports = { createServer, validate, PROTOCOLS };
