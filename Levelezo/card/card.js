#!/usr/bin/env node
// Levél, the terminal renderer:  node Levelezo/card/card.js show <file> [--crt[=green|amber]] [--plain] [--width N]
// On a terminal: Enter turns the card over, Esc or q closes. Piped: prints both sides as plain text and exits.
'use strict';
const fs = require('fs');
const F = require('./format.js');
const T = require('./term.js');

const USAGE = 'usage: node card.js show <file> [--crt[=amber|green]] [--plain] [--width N]';

function parseArgs(argv) {
  const o = { cmd: argv[0], file: null, crt: null, phosphor: 'amber', columns: 0 };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    const m = /^--crt(?:=(amber|green))?$/.exec(a);
    if (m) { o.crt = true; if (m[1]) o.phosphor = m[1]; }
    else if (a === '--plain') o.crt = false;
    else if (a === '--width') { o.columns = Number(argv[++i]); if (!Number.isInteger(o.columns) || o.columns < 20) return null; }
    else if (a.startsWith('-') || o.file) return null;
    else o.file = a;
  }
  return o.cmd === 'show' && o.file ? o : null;
}

// runs the card on a terminal; resolves when it is closed
function show(card, o, stdin, stdout) {
  const crt = o.crt === null ? card.style === 'crt' : o.crt;
  if (!stdin.isTTY || !stdout.isTTY) {
    const opts = { columns: o.columns || stdout.columns || 80, crt, color: false };
    stdout.write(T.render(card, opts));
    if (card.back) stdout.write('\n' + T.render(card, { ...opts, side: 'back' }));
    return Promise.resolve();
  }
  return new Promise(resolve => {
    let side = 'front';
    const draw = () => stdout.write('\x1b[H\x1b[2J\n' + T.render(card, {
      columns: o.columns || stdout.columns, side, crt, phosphor: o.phosphor, color: !process.env.NO_COLOR,
    }));
    const done = () => {
      stdin.removeListener('data', onKey);
      stdout.removeListener('resize', draw);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\x1b[?25h\x1b[?1049l');
      resolve();
    };
    const onKey = chunk => {
      const act = T.keyAction(chunk);
      if (act === 'close') done();
      else if (act === 'flip' && card.back) { side = side === 'front' ? 'back' : 'front'; draw(); }
    };
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.on('data', onKey);
    stdin.resume();
    stdout.on('resize', draw);
    stdout.write('\x1b[?1049h\x1b[?25l');
    draw();
  });
}

function main(argv, stdin = process.stdin, stdout = process.stdout, stderr = process.stderr) {
  const o = parseArgs(argv);
  if (!o) { stderr.write(USAGE + '\n'); return Promise.resolve(2); }
  let json;
  try { json = fs.readFileSync(o.file, 'utf8'); } catch (e) { stderr.write('cannot read ' + o.file + ': ' + e.code + '\n'); return Promise.resolve(1); }
  const r = F.parse(json);
  if (!r.ok) { stderr.write('not a valid card:\n  ' + r.errors.join('\n  ') + '\n'); return Promise.resolve(1); }
  return show(r.card, o, stdin, stdout).then(() => 0);
}

if (require.main === module) main(process.argv.slice(2)).then(code => { process.exitCode = code; });
module.exports = { main, parseArgs };
