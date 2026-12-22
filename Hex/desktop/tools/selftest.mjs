// selftest.mjs: starts the real window on throw-away home folders (main/selftest.mjs). Two runs go side by side:
//   it is used and closed, then opened again to check what was saved      and      the phone view
//   node Hex/desktop/tools/selftest.mjs [--shots <folder>]   exit code 0 = everything passed
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { APP, findElectron, cleanEnv } from './electron.mjs';

const at = process.argv.indexOf('--shots');
const shots = at > 0 ? path.resolve(process.argv[at + 1]) : '';
if (shots) fs.mkdirSync(shots, { recursive: true });

const run = (phase, home) => new Promise(done => {
  let out = '';                                                     // printed in one piece, so the two runs do not mix
  const child = spawn(findElectron(), [APP, '--selftest=' + phase], { stdio: ['ignore', 'pipe', 'pipe'], env: cleanEnv({ HEX_HOME: home, HEX_SHOTS: shots }) });
  for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', d => { out += d; });
  const t = setTimeout(() => { out += '[selftest] no end after 40 s\n'; child.kill(); }, 40_000);
  child.on('close', code => { clearTimeout(t); console.log('--- ' + phase + '\n' + out.trim()); done(code === 0); });
});
async function inOrder(...phases) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-selftest-'));
  try { for (const p of phases) if (!await run(p, home)) return false; return true; }
  finally { try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch (e) { console.log('[selftest] left behind: ' + home + ' (' + e.code + ')'); } }
}
const ok = (await Promise.all([inOrder('use', 'again'), inOrder('phone')])).every(Boolean);
console.log('[selftest] ' + (ok ? 'PASS' : 'FAIL'));
process.exitCode = ok ? 0 : 1;
