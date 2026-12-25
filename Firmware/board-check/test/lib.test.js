'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const F = require('../lib/format'), { solve } = require('../lib/solve'), R = require('../lib/rules'), D = require('../lib/draw'), M = require('../lib/meter'), C = require('../lib/circuit'), T = require('../lib/text');
const { server } = require('../mcp');
const board = () => F.build(F.readBoard('sand-pet'));
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('every part file is valid and says where its numbers come from', () => {
  for (const id of F.listParts()) { const p = F.loadPart(id); const limits = p.loadA != null || (p.model || {}).maxA != null || Object.values(p.pins).some(d => ['minV', 'maxV', 'absMaxV', 'overVdd', 'maxA'].some(k => d[k] != null)); if (limits) assert.ok(Object.keys(p.sources || {}).length, id); assert.equal(p.status, 'draft', `${id}: only a person approves part data`); }
});
test('values', () => { near(F.parseValue('4.7k'), 4700, 1e-6); near(F.parseValue('10u'), 1e-5, 1e-12); near(F.parseValue('100'), 100, 0); });
test('bad netlists are refused with a reason', () => {
  const g = () => JSON.parse(JSON.stringify(F.readBoard('sand-pet')));
  const bad = f => { const r = g(); f(r); return () => F.build(r); };
  assert.throws(bad(r => { r.format = 'other'; }));
  assert.throws(bad(r => { r.version = 99; }));
  assert.throws(bad(r => r.nets[0].pins.push('U1.NOPE')));
  assert.throws(bad(r => r.nets[0].pins.push('USB1.VBUS')));
  assert.throws(() => F.boardFile('../../secret'));
  assert.throws(() => F.loadPart('../boards/sand-pet.netlist'));
});
test('solver: the divider and the backlight by hand', () => {
  const b = board(), s = solve(b, { sources: new Set(['BAT1']), closed: new Set(['SW1']), corner: 'max' });
  const vsw = s.v('SW1.2'); near(s.v('U1.IO1'), vsw * 100 / 320, 0.02);
  assert.ok(s.v('U1.3V3') > 3.2 && s.v('U1.3V3') < 3.4);
  const off = solve(b, { sources: new Set(['BAT1']), closed: new Set(), corner: 'max' }); assert.ok((off.v('U1.3V3') || 0) < 0.05);
});
test('trace goes back to the battery', () => {
  const b = board(), s = R.states(b).list.find(x => x.sources.join() === 'BAT1' && x.closed.join() === 'SW1');
  const t = R.trace(b, '3V3', s); assert.match(t, /BAT1/); assert.match(t, /return: ground/);
});
test('drawing and table hold every wired chip pin', () => {
  const b = board(), svg = D.block(b), md = D.pinTable(b);
  for (const k of ['IO0', 'IO8', 'IO12', 'IO47']) { assert.ok(svg.includes(`>${k}<`)); assert.ok(md.includes(`| ${k} |`)); }
  for (const p of b.pinNet.keys()) assert.ok(md.includes(p), `${p} is missing from the pin table`);
  const raw = F.readBoard('sand-pet'); raw.parts[0].label = '<script>x</script>'; assert.ok(!D.block(F.build(raw)).includes('<script'));
});
test('meter sheet covers each supply and each wire', () => {
  const m = M.sheet(board()); for (const n of ['VBUS', 'VBAT', 'VSYS', 'VSW', '3V3']) assert.ok(m.includes(`| ${n} |`)); assert.match(m, /neighbour/);
});
test('ngspice agrees with the formula', async t => {
  if (!await C.load()) return t.skip('eecircuit-engine is not installed');
  const r = await C.run(C.i2cRise(board(), 'SDA')), want = 0.8473 * r.given.pullUpOhm * r.given.capacitancePF * 1e-3;
  near(r.result.riseNs, want, want * 0.03); assert.equal(r.result.ok, true);
  const weak = await C.run(C.i2cRise(board(), 'SDA', 400)); assert.equal(weak.result.ok, false);
  const d = { railV: 3.3, sourceOhm: 0.5, capF: 10e-6, loadA: 0.4, minV: 3.0 }, dip = await C.run(C.supplyDip(d));
  near(dip.result.lowestV, 3.1, 0.01); assert.equal(dip.result.ok, true);
  assert.equal((await C.run(C.supplyDip({ ...d, loadA: 1 }))).result.ok, false);
});
test('circuit_run refuses nonsense', () => { assert.throws(() => C.supplyDip({ railV: 3.3 })); assert.throws(() => C.i2cRise(board(), 'LCD_CS')); });

// ---- the MCP server as a client sees it, in a throwaway boards folder
const { spawn } = require('child_process');
function client(dir) {
  const p = spawn(process.execPath, ['-e', `require(${JSON.stringify(path.join(__dirname, '../mcp.js'))}).server({boardsDir:${JSON.stringify(dir)}}).listen()`], { stdio: ['pipe', 'pipe', 'inherit'] });
  let buf = '', id = 0; const wait = new Map();
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) { const m = JSON.parse(l); if (wait.has(m.id)) wait.get(m.id)(m); } } });
  const ask = (method, params) => new Promise(ok => { wait.set(++id, ok); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  return { ask, tool: async (name, args) => { const m = await ask('tools/call', { name, arguments: args }); return { bad: !!(m.error || m.result.isError), text: m.error ? m.error.message : m.result.content[0].text }; }, end: () => p.stdin.end() };
}
test('MCP: tools answer, edits only write when told to', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'board-')), file = path.join(dir, 'sand-pet.netlist.json');
  fs.copyFileSync(F.boardFile('sand-pet'), file); const before = fs.readFileSync(file, 'utf8'), c = client(dir);
  try {
    await c.ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
    const names = (await c.ask('tools/list', {})).result.tools.map(t => t.name);
    assert.deepEqual(names.sort(), ['board_list', 'board_load', 'circuit_run', 'diagram_render', 'meter_sheet', 'net_check', 'net_edit', 'part_get', 'path_trace', 'state_matrix']);
    const b = { board: 'sand-pet' };
    for (const [n, a] of [['board_list', {}], ['board_load', b], ['part_get', { part: 'qmi8658a' }], ['net_check', b], ['state_matrix', b], ['path_trace', { ...b, net: '3V3' }], ['meter_sheet', b], ['diagram_render', b], ['diagram_render', { ...b, kind: 'pins' }]]) { const r = await c.tool(n, a); assert.ok(!r.bad && r.text.length > 20, `${n}: ${r.text}`); }
    const ops = [{ op: 'connect', net: 'VSW', pin: 'LCD1.VDD' }], dry = await c.tool('net_edit', { ...b, ops });
    assert.match(dry.text, /Not written/); assert.match(dry.text, /LCD1\.VDD/); assert.equal(fs.readFileSync(file, 'utf8'), before);
    assert.ok((await c.tool('net_edit', { ...b, write: true, ops: [{ op: 'connect', net: 'VSW', pin: 'U1.NOPE' }] })).bad); assert.equal(fs.readFileSync(file, 'utf8'), before);
    assert.ok(!(await c.tool('net_edit', { ...b, ops, write: true })).bad); assert.notEqual(fs.readFileSync(file, 'utf8'), before);
    assert.ok((await c.tool('board_load', { board: '../sand-pet' })).bad); assert.deepEqual(fs.readdirSync(dir), ['sand-pet.netlist.json']);
  } finally { c.end(); fs.rmSync(dir, { recursive: true, force: true }); }
});
