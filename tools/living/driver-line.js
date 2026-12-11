#!/usr/bin/env node
// driver-line.js - the living console inside the driver window (step 3 of the living-console brief). run-driver.ps1 calls it
// every 5 seconds while a claude run works, and it redraws one line in place (\r, no newline):
//
//   [fire strip] 01 akashic-verify  12/90 min [time bar]  [tools a minute, sparkline] 4/min  Edit core.js  3s  ctx 120k  +2
//
// - the fire strip: the run's own events as the status band draws them (strip.js: 20-second columns, newest right, edits
//   and commits burn hottest, a stalled run goes dark);
// - the time bar: minutes used of the part's timeout (yellow past 3/4, red past 9/10);
// - the sparkline (after rsille's spark): tool calls a minute over the last 12 minutes, so the rhythm of the run shows;
// - the last tool and what it touched, how long ago anything happened, the context size, other Claude sessions alive.
// Reads the run's stream-json output file only. Writes straight to the console (truecolor, or plain with --ascii).
//
//   node tools/living/driver-line.js <run.jsonl> --part "01 akashic" --started <ms> --timeout 90 [--cols 120] [--ascii]
// Our own code; ASCII source.
'use strict';
const fs = require('fs');
const path = require('path');
const { strip, events } = require('./strip.js');

const SPARK = ' \u2581\u2582\u2583\u2584\u2585\u2586\u2587\u2588';
const kfmt = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(n);

// the tail of the run: the last tool (name and target) and the latest context size
function lastOf(file) {
  const out = { tool: '', target: '', ctx: 0 };
  let st; try { st = fs.statSync(file); } catch (e) { return out; }
  const len = Math.min(st.size, 256 * 1024), buf = Buffer.alloc(len);
  const fd = fs.openSync(file, 'r'); try { fs.readSync(fd, buf, 0, len, st.size - len); } finally { fs.closeSync(fd); }
  const lines = buf.toString('utf8').split('\n'); if (len < st.size) lines.shift();
  for (const ln of lines) {
    if (!ln.startsWith('{"type":"assistant"')) continue;
    let j; try { j = JSON.parse(ln); } catch (e) { continue; }
    const u = j.message && j.message.usage;
    if (u) out.ctx = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
    for (const c of (j.message && j.message.content) || []) {
      if (c.type !== 'tool_use') continue;
      const inp = c.input || {};
      out.tool = c.name || '';
      const fp = inp.file_path || inp.path || inp.notebook_path || '';
      out.target = fp ? path.basename(String(fp)) : String(inp.command || inp.pattern || inp.description || '').replace(/\s+/g, ' ').slice(0, 30);
    }
  }
  return out;
}

// tool calls a minute, the last n minutes (oldest first)
function perMinute(evs, now, n) {
  const m = new Array(n).fill(0);
  for (const e of evs) { if (e.kind === 'think' || e.kind === 'text') continue; const k = n - 1 - Math.floor((now - e.t) / 60000); if (k >= 0 && k < n) m[k]++; }
  return m;
}

function line(file, o) {
  const now = o.now || Date.now(), ansi = !o.ascii;
  const started = o.started || now;
  const mins = Math.max(0, (now - started) / 60000), timeout = o.timeout || 0;
  const whole = strip(file, { cols: 20, ansi, now, others: o.others });          // the strip, then " <age> [+others]"
  const cut = ansi ? whole.lastIndexOf('\x1b[0m', whole.length - 5) + 4 : 20;
  const fire = whole.slice(0, cut), tail = whole.slice(cut).trim();
  const evs = events(file, now - 12 * 60000);
  const pm = perMinute(evs, now, 12), max = Math.max(1, ...pm);
  const spark = pm.map((v) => v ? SPARK[Math.max(1, Math.round(v / max * 8))] : (ansi ? SPARK[0] : ' ')).join('');
  const sparkA = ansi ? spark : spark.replace(/[^\x00-\x7f]/g, (c) => ' .:-=+*#'[Math.max(0, SPARK.indexOf(c) - 1)] || '#');
  const last = lastOf(file);
  const share = timeout ? Math.min(1, mins / timeout) : 0;
  const bar = timeout ? Array.from({ length: 8 }, (_, k) => k < Math.round(share * 8) ? (ansi ? '\u25b0' : '#') : (ansi ? '\u25b1' : '-')).join('') : '';
  const time = Math.round(mins) + (timeout ? '/' + timeout : '') + ' min';
  const rate = pm[pm.length - 1] + '/min';
  const what = (last.tool ? last.tool + (last.target ? ' ' + last.target : '') : '').slice(0, 40);
  const ctx = last.ctx ? 'ctx ' + kfmt(last.ctx) : '';
  if (!ansi) return ['  [' + fire + ']', o.part || '', time, bar, '[' + sparkA + ']', rate, what, tail, ctx].filter(Boolean).join('  ');
  const barC = share > 0.9 ? '31' : share > 0.75 ? '33' : '36';
  return '  ' + fire + '  \x1b[1m' + (o.part || '') + '\x1b[22m  ' + time +
    (bar ? ' \x1b[' + barC + 'm' + bar + '\x1b[0m' : '') + '  \x1b[38;2;150;200;255m' + spark + '\x1b[0m ' + rate +
    '  \x1b[2m' + what + '\x1b[0m' + '  ' + tail + '\x1b[0m' + (ctx ? '  \x1b[2m' + ctx + '\x1b[0m' : '');
}

if (require.main === module) {
  const a = process.argv.slice(2);
  const opt = (k) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : null; };
  const file = a.find((x, i) => !x.startsWith('--') && (i === 0 || !a[i - 1].startsWith('--')));
  let s;
  try { s = line(file, { part: opt('part'), started: +opt('started') || 0, timeout: +opt('timeout') || 0, ascii: a.includes('--ascii') }); }
  catch (e) { s = '  (living line: ' + e.message + ')'; }
  const cols = +opt('cols') || process.stdout.columns || 120;
  // cut to the console width by visible characters, so the line never wraps (a wrapped line breaks the \r redraw)
  let vis = 0, out = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\x1b') { const m = /^\x1b\[[0-9;]*m/.exec(s.slice(i)); if (m) { out += m[0]; i += m[0].length - 1; continue; } }
    if (vis >= cols - 1) break;
    out += s[i]; vis++;
  }
  process.stdout.write('\r' + out + (a.includes('--ascii') ? '' : '\x1b[0m\x1b[K'));
}
module.exports = { line, perMinute, lastOf };
