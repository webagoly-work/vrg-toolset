#!/usr/bin/env node
// band.js - the VRG terminal type band: Claude Code's status line for a typed terminal (launcher/terminals).
//   statusLine: { type:'command', command:'"<node>" "<this file>"' }   (vrg-term.ps1 and master-hook.ps1 pass it with --settings)
// Prints one coloured band  "■ VRG DEV · <info>"  (VRG_TYPE picks the type from types.json, VRG_TERM_INFO adds the detail:
// the worktree, the job, ...), then the user's own status line (the statusLine of ~/.claude/settings.json, the claude-hud),
// fed the same JSON, so the band sits on top of the HUD instead of replacing it. No VRG_TYPE: only the user's line.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

function readStdin() { try { return fs.readFileSync(0, 'utf8'); } catch (e) { return ''; } }
function rgb(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); const n = m ? parseInt(m[1], 16) : 0x888888; return [n >> 16, (n >> 8) & 255, n & 255]; }

function bandLine(type, info, ansi) {
  const label = ' ■ ' + type.name.toUpperCase() + ' ';
  const tail = info ? ' ' + info : '';
  if (!ansi) return label.trim() + (info ? ' · ' + info : '');
  const [r, g, b] = rgb(type.hex);
  const fg = (r * 299 + g * 587 + b * 114) / 1000 > 140 ? '30' : '97';     // dark text on a light band, white on a dark one
  return `\x1b[48;2;${r};${g};${b}m\x1b[${fg};1m${label}\x1b[0m\x1b[38;2;${r};${g};${b}m${tail}\x1b[0m`;
}

function userLine(input) {
  // the user's own status line, unless it is this file (no loop)
  const dir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  let cmd = '';
  try { const s = JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8')); cmd = (s.statusLine && s.statusLine.command) || ''; } catch (e) { return ''; }
  if (!cmd || cmd.includes('band.js')) return '';
  const bash = process.env.CLAUDE_CODE_GIT_BASH_PATH || 'bash';
  const r = spawnSync(bash, ['-c', cmd], { input, encoding: 'utf8', timeout: 4000, windowsHide: true });
  return r.status === 0 && r.stdout ? r.stdout.replace(/\s+$/, '') : '';
}

// the living strip (tools/living/strip.js): this session's last 8 minutes as a fire, newest on the right; a cold right
// end means the session has stalled. While a living-console recording plays (START C > V), the strip shows the replay.
// VRG_LIVE_BAND=0 turns it off; any failure leaves the band as it was.
function liveStrip(input, ansi) {
  if (process.env.VRG_LIVE_BAND === '0') return '';
  try {
    const j = JSON.parse(input || '{}');
    const { strip, replayNow } = require(path.join(__dirname, '..', '..', 'tools', 'living', 'strip.js'));
    return '  ' + strip(j.transcript_path || '', { ansi, cols: +process.env.VRG_LIVE_COLS || 24, replay: replayNow() });
  } catch (e) { return ''; }
}

function main() {
  const input = readStdin();
  const id = process.env.VRG_TYPE || '';
  let type = null;
  if (id) {
    try { type = JSON.parse(fs.readFileSync(path.join(__dirname, 'types.json'), 'utf8')).types.find(t => t.id === id) || null; } catch (e) { type = null; }
  }
  const out = [];
  if (type) out.push(bandLine(type, process.env.VRG_TERM_INFO || '', process.env.NO_COLOR ? false : true) + liveStrip(input, !process.env.NO_COLOR));
  const u = userLine(input);
  if (u) out.push(u);
  process.stdout.write(out.join('\n') + '\n');
}

if (require.main === module) main();
module.exports = { bandLine, rgb };
