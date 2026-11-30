// fence.js - PreToolUse hook for the night sessions: file-writing tools may only touch the folders
// listed in VRG_NIGHT_ALLOW (separated by ';'). Anything else is blocked (exit 2, reason on stderr).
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
  const allow = String(process.env.VRG_NIGHT_ALLOW || '').split(';').filter(Boolean).map(norm);
  allow.push(norm(os.tmpdir()));
  const t = norm(target);
  const ok = allow.some((a) => t === a || t.startsWith(a + '\\'));
  if (ok) process.exit(0);
  process.stderr.write('Blocked by the night fence: ' + target + ' is outside this session\'s writable area (' +
    allow.join(' ; ') + '). Do not retry; record it in your report if it matters.');
  process.exit(2);
});
