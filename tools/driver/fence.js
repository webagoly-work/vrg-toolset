// fence.js - PreToolUse hook for driver sessions: file-writing tools may only touch the folders listed in
// VRG_DRIVER_ALLOW (or, for the night driver's contract, VRG_NIGHT_ALLOW), separated by ';'. The temp folder is always
// allowed. Anything else is blocked: exit 2, the reason on stderr (Claude Code shows it to the model).
// A copy of tools/night/fence.js with the same contract; test/run.js runs the same cases against both.
'use strict';
const path = require('path');
const os = require('os');

function norm(p) {
  if (!p) return '';
  let s = String(p).trim().replace(/\//g, '\\');
  const m = /^\\([a-zA-Z])\\(.*)$/.exec(s);          // /h/VRG/... (git-bash style)
  if (m) s = m[1] + ':\\' + m[2];
  return path.win32.resolve(s).toLowerCase().replace(/\\+$/, '');
}

let raw = '';
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('end', () => {
  let input;
  try { input = JSON.parse(raw); } catch (e) { process.stderr.write('fence: unreadable hook input'); process.exit(2); }
  const ti = input.tool_input || {};
  const target = ti.file_path || ti.notebook_path || ti.path || '';
  if (!target) process.exit(0);
  const list = process.env.VRG_DRIVER_ALLOW || process.env.VRG_NIGHT_ALLOW || '';
  const allow = String(list).split(';').filter(Boolean).map(norm);
  allow.push(norm(os.tmpdir()));
  const t = norm(target);
  const ok = allow.some((a) => t === a || t.startsWith(a + '\\'));
  if (ok) process.exit(0);
  process.stderr.write('Blocked by the driver fence: ' + target + ' is outside this session\'s writable area (' +
    allow.join(' ; ') + '). Do not retry; record it in your report if it matters.');
  process.exit(2);
});
