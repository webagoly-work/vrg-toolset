// selftest.mjs: starts the real window on throw-away home folders (main/selftest.mjs). Nine runs go side by side:
//   it is used and closed, then opened again to check what was saved      the phone view      the session view, used and opened again
//   the look: a saved one it cannot read, and its sliders
//   MindSpace on a small invented graph, used and opened again      MindSpace at full size: speed and pictures
//   MindSpace's categories and every layer at once, used and opened again
//   the faults once found in MindSpace, each done again, in four parts (--fault F1,F4: only those)
//   node Hex/desktop/tools/selftest.mjs [shell | phone | look | sessions | mindspace | mindspace-views | mindspace-full | mindspace-faults] [--shots <folder>] [--stack <folder>]   exit code 0 = everything passed
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { seed } from '../main/selftest-sessions.mjs';
import { seedStack } from '../main/selftest-mindspace.mjs';
import { seedLook } from '../main/selftest-look.mjs';
import { seedFaults } from '../main/selftest-mindspace-faults.mjs';
import { seedFamily } from '../main/selftest-family.mjs';
import { APP, findElectron, cleanEnv } from './electron.mjs';

const at = process.argv.indexOf('--shots');
const shots = at > 0 ? path.resolve(process.argv[at + 1]) : '';
if (shots) fs.mkdirSync(shots, { recursive: true });

// --stack: mindspace-full on a real Hex Stack (%APPDATA%\HexFields\stack). Its pictures then show private content: keep that folder out of git.
const own = process.argv.indexOf('--stack'), stack = own > 0 ? path.resolve(process.argv[own + 1]) : '';

const one = process.argv.indexOf('--fault'), faults = one > 0 ? [process.argv[one + 1]] : ['F1,F2,F3,F4', 'F5,F6,F7,F8,C2,LARGE', 'L1,L2,L3,C1,C4,C5', 'C6,C7,UNDO,P1,P2,P3'];

// never the real Claude Code and never its real records: a stand-in and an empty folder, for every run
const claude = home => ({ HEX_CLAUDE: path.join(APP, 'test', 'fake-claude.mjs'), HEX_CLAUDE_NODE: process.execPath, CLAUDE_CONFIG_DIR: path.join(home, 'claude') });
const run = (phase, home, fault = '') => new Promise(done => {
  let out = '';                                                     // printed in one piece, so the two runs do not mix
  const child = spawn(findElectron(), [APP, '--selftest=' + phase], { stdio: ['ignore', 'pipe', 'pipe'], env: cleanEnv({ HEX_HOME: home, HEX_SHOTS: shots, HEX_STACK_HOME: stack, HEX_FAULT: fault, ...claude(home) }) });
  for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', d => { out += d; });
  const most = phase === 'mindspace-faults' ? 90 : 50, t = setTimeout(() => { out += `[selftest] no end after ${most} s\n`; child.kill(); }, most * 1000);
  child.on('close', code => { clearTimeout(t); console.log('--- ' + phase + '\n' + out.trim()); done(code === 0); });
});
async function inOrder(phases, prepare, fault) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-selftest-'));
  if (prepare) prepare(home);
  try { for (const p of phases) if (!await run(p, home, fault)) return false; return true; }
  finally { try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch (e) { console.log('[selftest] left behind: ' + home + ' (' + e.code + ')'); } }
}
const RUNS = { shell: () => inOrder(['use', 'again']), phone: () => inOrder(['phone']), look: () => inOrder(['look-keep', 'look'], seedLook), sessions: () => inOrder(['sessions', 'sessions-again'], home => seed(path.join(home, 'claude'))),
  mindspace: () => inOrder(['mindspace', 'mindspace-again'], home => seedStack(home, .12, 'masik-stack')), 'mindspace-full': () => inOrder(['mindspace-full'], home => { if (!stack) seedStack(home, 1); }),
  'mindspace-views': () => inOrder(['mindspace-views', 'mindspace-views-again'], home => seedStack(home, 1)),
  'mindspace-faults': async () => (await Promise.all(faults.map(f => inOrder(['mindspace-faults'], seedFaults, f)))).every(Boolean) };
RUNS.family = () => inOrder(['family'], seedFamily);                 // the session view with sub-sessions: tiles, the way back, the settings, the phone
const only = process.argv.find(a => Object.hasOwn(RUNS, a));
const ok = (await Promise.all(Object.entries(RUNS).filter(([k]) => !only || k === only).map(([, f]) => f()))).every(Boolean);
console.log('[selftest] ' + (ok ? 'PASS' : 'FAIL'));
process.exitCode = ok ? 0 : 1;
