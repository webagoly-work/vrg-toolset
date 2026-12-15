#!/usr/bin/env node
// statusline-post.js — a Claude Code status line command that also feeds the Asztal's session model (A2-4, feeds/statusline.js).
//   statusLine: { "type": "command", "command": "node <repo>/Dashboard/shell/lib/feeds/statusline-post.js" }   [--quiet]
// Reads the status line JSON from stdin, drops it as <VRG_STATUSLINE_DIR or %LOCALAPPDATA%\VRG\statusline>\<session id>.json
// ({ format: 'vrg-statusline', version: 1, at, status }, written atomically), and prints one short line (model · context % · cost),
// or nothing with --quiet (to sit behind another status line). It never fails the status line: any error prints the plain line.
// Installing it is a settings change: the Founder's choice (or a --settings / --plugin-dir per session), never a devline's.
'use strict';
const { writeDrop, defaultDir, parseStatusLine } = require('./statusline.js');

const quiet = process.argv.includes('--quiet');
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', c => { input += c; if (input.length > 1024 * 1024) input = ''; });
process.stdin.on('end', () => {
  let o = null;
  try { o = JSON.parse(input); } catch (e) { /* not JSON: print nothing useful */ }
  try { if (o) writeDrop(defaultDir(), o); } catch (e) { /* the drop is best effort */ }
  if (quiet) return;
  const p = o && parseStatusLine(o);
  const u = (p && p.facts.usage) || {};
  const parts = [];
  const m = o && o.model && (o.model.display_name || o.model.id);
  if (m) parts.push(String(m));
  if (u.context && u.context.pct != null) parts.push('ctx ' + Math.round(u.context.pct) + '%');
  if (u.cost && u.cost.usd != null) parts.push('$' + u.cost.usd.toFixed(2));
  if (u.limits && u.limits.fiveHour) parts.push('5h ' + Math.round(u.limits.fiveHour.pct) + '%');
  process.stdout.write(parts.join(' · ') + '\n');
});
