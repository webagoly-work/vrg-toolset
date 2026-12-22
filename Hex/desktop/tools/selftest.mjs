// selftest.mjs: starts the real window twice on a throw-away home folder: first it is used and closed, then it is opened again and what
// was saved is checked (main/selftest.mjs).   node Hex/desktop/tools/selftest.mjs [--shots <folder>]   exit code 0 = everything passed
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { APP, findElectron, cleanEnv } from './electron.mjs';

const at = process.argv.indexOf('--shots');
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-selftest-'));
const shots = at > 0 ? path.resolve(process.argv[at + 1]) : '';
if (shots) fs.mkdirSync(shots, { recursive: true });

const run = phase => new Promise(done => {
  const child = spawn(findElectron(), [APP, '--selftest=' + phase], { stdio: 'inherit', env: cleanEnv({ HEX_HOME: home, HEX_SHOTS: shots }) });
  const t = setTimeout(() => { console.log('[selftest] ' + phase + ': no end after 25 s'); child.kill(); }, 25_000);
  child.on('exit', code => { clearTimeout(t); done(code === 0); });
});
let ok = false;
try { ok = await run('use') && await run('again'); }
finally { try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch (e) { console.log('[selftest] left behind: ' + home + ' (' + e.code + ')'); } }
console.log('[selftest] ' + (ok ? 'PASS' : 'FAIL'));
process.exitCode = ok ? 0 : 1;
