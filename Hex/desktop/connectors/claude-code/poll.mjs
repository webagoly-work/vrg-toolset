// poll.mjs: a small process that asks `claude agents --json` again and again and prints each answer as one JSON line: { at, list } or { at, error }.
//   node poll.mjs <pause in ms> <exe> [args…]
// Why a process of its own: one call takes about 5 seconds on this PC, and starting so large a program can hold up the one that starts it
// (measured by CodeCity/agents-poll.js, where the idea comes from). It ends when HEX does.
import { execFile } from 'node:child_process';

const [pause, exe, ...args] = process.argv.slice(2);
// this process runs in Electron's Node; Claude Code should not inherit the switch that says so
const env = { ...process.env };
if (exe !== process.execPath) delete env.ELECTRON_RUN_AS_NODE;
function ask() {
  const at = Date.now();
  execFile(exe, args, { timeout: 30_000, env, windowsHide: true, maxBuffer: 8 << 20 }, (err, out) => {
    let a = { at, error: err ? String(err.code || 'failed') : 'answer' };
    if (!err) try { const list = JSON.parse(out); if (Array.isArray(list)) a = { at, list }; } catch { /* stays an error */ }
    process.stdout.write(JSON.stringify(a) + '\n');
    setTimeout(ask, Number(pause) || 12_000);
  });
}
process.stdin.on('end', () => process.exit(0)).on('error', () => process.exit(0)).resume();
ask();
