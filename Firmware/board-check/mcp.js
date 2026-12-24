#!/usr/bin/env node
// mcp.js — the board checker as an MCP server (vrg-board) on shared/mcp-stdio.js.
// Reads parts/ and boards/; only net_edit with write:true writes, and only boards/<name>.netlist.json.
'use strict';
const fs = require('fs'), path = require('path');
const { createServer } = require('../../shared/mcp-stdio');
const F = require('./lib/format'), R = require('./lib/rules'), T = require('./lib/text'), C = require('./lib/circuit'), D = require('./lib/draw'), E = require('./lib/edit'), M = require('./lib/meter');

function server({ boardsDir = F.BOARDS_DIR } = {}) {
  const load = name => F.build(F.readBoard(name, boardsDir));
  const S = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
  const board = { type: 'string', description: 'Board name, from board_list' }, ro = { readOnlyHint: true };
  const pickState = (b, n) => { const l = R.states(b).list; if (n == null) return l.filter(s => !s.button).pop(); if (!l[n - 1]) throw new Error(`state must be 1 to ${l.length}`); return l[n - 1]; };
  const stateArg = { type: 'integer', minimum: 1, description: 'Number of the state in state_matrix; left out = everything on' };
  return createServer({
    name: 'vrg-board', title: 'VRG board checker', version: '0.1.0',
    instructions: 'Checks a small low-voltage ESP board from its wiring, before power. A pass means the drawing passes these rules, not that the built board is safe: always pass on "Could not check", the assumptions and the draft part data.',
    tools: [
      { name: 'board_list', description: 'The boards and the part files there are.', annotations: ro, inputSchema: S({}), call: () => ({ boards: F.listBoards(boardsDir), parts: F.listParts() }) },
      { name: 'board_load', description: 'One board: its netlist, validated.', annotations: ro, inputSchema: S({ board }, ['board']), call: a => load(a.board).raw },
      { name: 'part_get', description: 'A part file: pins, limits and where each number comes from.', annotations: ro, inputSchema: S({ part: { type: 'string' } }, ['part']), call: a => F.loadPart(a.part) },
      { name: 'net_check', description: 'Run every rule in every switch and supply state. Findings, what could not be checked, assumptions.', annotations: ro, inputSchema: S({ board, format: { type: 'string', enum: ['text', 'json'] } }, ['board']), call: a => { const r = R.checkAll(load(a.board)); return a.format === 'json' ? r : T.report(r); } },
      { name: 'state_matrix', description: 'One line per switch, supply and button state: ok, WARN or STOP. The line number is the state number.', annotations: ro, inputSchema: S({ board }, ['board']), call: a => T.stateTable(R.checkAll(load(a.board))).split('\n').map((l, i) => `${String(i + 1).padStart(3)}  ${l}`).join('\n') },
      { name: 'path_trace', description: 'Where a net gets its voltage, back to the source.', annotations: ro, inputSchema: S({ board, net: { type: 'string' }, state: stateArg }, ['board', 'net']), call: a => { const b = load(a.board), s = pickState(b, a.state); return `State: ${s.id}\n${R.trace(b, a.net, s)}`; } },
      { name: 'meter_sheet', description: 'What to measure before and after power, as Markdown.', annotations: ro, inputSchema: S({ board }, ['board']), call: a => M.sheet(load(a.board)) },
      { name: 'diagram_render', description: 'The block diagram (SVG) or the pin table (Markdown).', annotations: ro, inputSchema: S({ board, kind: { type: 'string', enum: ['block', 'pins'] } }, ['board']), call: a => a.kind === 'pins' ? D.pinTable(load(a.board)) : D.block(load(a.board)) },
      { name: 'circuit_run', description: 'ngspice on one sub-circuit. i2c_rise: board and net (pF optional). supply_dip: railV, sourceOhm, capF, loadA, minV (esrOhm optional).', annotations: ro,
        inputSchema: S({ kind: { type: 'string', enum: ['i2c_rise', 'supply_dip'] }, board, net: { type: 'string' }, pF: { type: 'number', minimum: 1, maximum: 10000 }, railV: { type: 'number' }, sourceOhm: { type: 'number' }, capF: { type: 'number' }, esrOhm: { type: 'number' }, loadA: { type: 'number' }, minV: { type: 'number' } }, ['kind']),
        call: a => { if (a.kind === 'supply_dip') return C.run(C.supplyDip(a)); if (!a.board || !a.net) throw new Error('i2c_rise needs board and net'); return C.run(C.i2cRise(load(a.board), a.net, a.pF)); } },
      { name: 'net_edit', description: 'Change a board: a list of ops (add_part, remove_part, connect, disconnect, set_pin). Shows the difference and the new check result; writes only with write:true, and never a netlist that cannot be read back.', annotations: { readOnlyHint: false, destructiveHint: true },
        inputSchema: S({ board, ops: { type: 'array', items: { type: 'object', properties: { op: { type: 'string', enum: E.OPS } }, required: ['op'] } }, write: { type: 'boolean' } }, ['board', 'ops']),
        call: a => {
          const { raw, log } = E.apply(F.readBoard(a.board, boardsDir), a.ops), r = R.checkAll(F.build(raw));
          if (a.write) { const f = F.boardFile(a.board, boardsDir), tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(raw, null, 2) + '\n'); fs.renameSync(tmp, f); }
          return `${a.write ? 'Written' : 'Not written (write is not true)'}: ${path.basename(F.boardFile(a.board, boardsDir))}\n${log.join('\n')}\n\n${T.report(r)}`;
        } },
    ],
  });
}
module.exports = { server };
if (require.main === module) server().listen();
