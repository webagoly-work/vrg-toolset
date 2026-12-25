// prompter.js — how git-credential-kulcstarto talks to the person, never through git's stdin/stdout (those carry
// the protocol). Interface:
//   choose(lines, count) -> Promise<index | null>      show the list, read a number (Enter = 1, q = none)
//   askPin(label)        -> Promise<string | null>     read 4 digits without echo
//
// TtyPrompter: POSIX uses /dev/tty with `stty -echo` for the PIN. Windows (CONIN$ / CONOUT$, the PIN through
// PowerShell's Read-Host -AsSecureString) is written but NOT tested here: the H: session tests it.
// ScriptedPrompter: tests only, answers from a list.
'use strict';
const fs = require('fs');
const cp = require('child_process');

class ScriptedPrompter {
  constructor(answers) { this.answers = answers.slice(); this.shown = []; }
  async choose(lines) { this.shown.push(...lines); return this._index(this.answers.shift()); }
  async askPin(label) { this.shown.push(label); const a = this.answers.shift(); return a === undefined || a === 'q' ? null : a; }
  _index(a) { if (a === undefined || a === 'q') return null; const n = a === '' ? 1 : Number(a); return Number.isInteger(n) && n >= 1 ? n - 1 : null; }
}

class TtyPrompter {
  constructor() {
    this.win = process.platform === 'win32';
    this.inPath = this.win ? '\\\\.\\CONIN$' : '/dev/tty';
    this.outPath = this.win ? '\\\\.\\CONOUT$' : '/dev/tty';
  }
  _write(s) { const fd = fs.openSync(this.outPath, 'w'); try { fs.writeSync(fd, s); } finally { fs.closeSync(fd); } }
  _readLine() {
    const fd = fs.openSync(this.inPath, 'r');
    try {
      const buf = Buffer.alloc(1); let s = '';
      while (fs.readSync(fd, buf, 0, 1, null) === 1) { const c = buf.toString('latin1'); if (c === '\n') break; if (c !== '\r') s += c; if (s.length > 64) break; }
      return s;
    } finally { fs.closeSync(fd); }
  }
  async choose(lines, count) {
    this._write(lines.join('\n') + '\nToken number (Enter = 1, q = none): ');
    const a = this._readLine().trim();
    if (a === 'q') return null;
    const n = a === '' ? 1 : Number(a);
    return Number.isInteger(n) && n >= 1 && n <= count ? n - 1 : null;
  }
  async askPin(label) {
    if (this.win) {
      // The PIN comes back on a pipe to this process only; it is never in a file or on a command line.
      const ps = 'powershell.exe';
      const script = "$s = Read-Host -AsSecureString -Prompt '" + label.replace(/'/g, "''").replace(/[^\x20-\x7e]/g, '?') + "'; " +
        "[Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))";
      const r = cp.spawnSync(ps, ['-NoProfile', '-NonInteractive', '-Command', script], { stdio: ['inherit', 'pipe', 'inherit'], encoding: 'utf8' });
      const v = (r.stdout || '').trim();
      return v === '' ? null : v;
    }
    this._write(label);
    cp.spawnSync('stty', ['-echo'], { stdio: [fs.openSync('/dev/tty', 'r'), 'ignore', 'ignore'] });
    try { const v = this._readLine().trim(); return v === '' ? null : v; }
    finally { cp.spawnSync('stty', ['echo'], { stdio: [fs.openSync('/dev/tty', 'r'), 'ignore', 'ignore'] }); this._write('\n'); }
  }
}

module.exports = { ScriptedPrompter, TtyPrompter };
