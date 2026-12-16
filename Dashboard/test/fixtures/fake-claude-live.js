// fake-claude-live.js — a Claude Code stand-in that stays up (VRG_CLAUDE_BIN, shell/selftest/open-claude.js): after 800 ms it prints
// its argv and folder, then echoes what is typed, until it is killed, stdin ends, or 30 s pass (never an orphan).
'use strict';
const argv = process.argv.slice(2);
setTimeout(() => {
  process.stdout.write('FAKE_CLAUDE_LIVE ' + argv.join('|') + '\r\n');
  process.stdout.write('CWD=' + process.cwd() + '\r\n');
}, 800);
process.stdin.on('data', d => process.stdout.write('ECHO ' + String(d).replace(/[\r\n]+/g, ' ') + '\r\n'));
process.stdin.on('end', () => process.exit(0));
setTimeout(() => process.exit(0), 30000);
