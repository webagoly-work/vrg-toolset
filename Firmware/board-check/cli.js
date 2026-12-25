#!/usr/bin/env node
// cli.js — the board checker from a terminal.
//   node cli.js list | check <board> [--json] | states <board> | trace <board> <net> [state no.]
//   node cli.js meter <board> [--out file.md] | draw <board> [block|pins] [--out file.svg|.md]
// Exit code of check: 0 pass, 1 warnings, 2 stop, 3 the file cannot be read.
'use strict';
const fs = require('fs');
const F = require('./lib/format'), R = require('./lib/rules'), T = require('./lib/text');

const argv = process.argv.slice(2), opt = k => { const i = argv.indexOf(k); if (i < 0) return null; return argv.splice(i, 2)[1]; };
const flag = k => { const i = argv.indexOf(k); if (i < 0) return false; argv.splice(i, 1); return true; };
const out = opt('--out'), json = flag('--json'), [cmd, name, a, c] = argv;
const emit = s => { if (out) { fs.writeFileSync(out, s); console.log('written: ' + out); } else console.log(s); };
const board = () => { const raw = /\.json$/.test(name || '') ? JSON.parse(fs.readFileSync(name, 'utf8')) : F.readBoard(name); return F.build(raw); };

try {
  if (cmd === 'list') emit(F.listBoards().join('\n'));
  else if (cmd === 'check') { const r = R.checkAll(board()); emit(json ? JSON.stringify(r, null, 2) : T.report(r)); process.exitCode = { pass: 0, warn: 1, stop: 2 }[r.verdict]; }
  else if (cmd === 'states') emit(T.stateTable(R.checkAll(board())));
  else if (cmd === 'trace') { const b = board(), l = R.states(b).list.filter(s => !s.button), s = l[a && c ? Number(c) - 1 : l.length - 1]; if (!s) throw new Error(`states: 1 to ${l.length}`); emit(`State: ${s.id}\n${R.trace(b, a, s)}`); }
  else if (cmd === 'meter') emit(require('./lib/meter').sheet(board()));
  else if (cmd === 'draw') { const D = require('./lib/draw'), b = board(); emit(a === 'pins' ? D.pinTable(b) : D.block(b)); }
  else { console.log('usage: node cli.js list | check <board> | states <board> | trace <board> <net> [n] | meter <board> | draw <board> [block|pins]   [--out file] [--json]'); process.exitCode = 3; }
} catch (e) { console.error('Error: ' + e.message); process.exitCode = 3; }
