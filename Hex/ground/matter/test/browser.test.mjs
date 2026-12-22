// The same files in a real browser engine: the portable Electron, or the one named in HEX_ELECTRON.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { at, vectors } from './lib.mjs';
import { runVectors } from './run-vectors.mjs';
import { program } from './random.mjs';
import { id, time } from '../core/index.mjs';

function electron() {
  if (process.env.HEX_ELECTRON) return process.env.HEX_ELECTRON;
  for (let d = at('.'), up; (up = path.dirname(d)) !== d; d = up) { const f = path.join(up, 'tools', 'electron', 'electron.exe'); if (fs.existsSync(f)) return f; }
  return null;
}
const exe = electron();
test('a sandboxed browser page gives the same answers as Node', { skip: exe ? false : 'no Electron found; set HEX_ELECTRON' }, async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-matter-el-')), out = path.join(home, 'answer.json');
  try {
    const env = { ...process.env, HEX_MATTER_OUT: out, HEX_MATTER_HOME: home }; delete env.ELECTRON_RUN_AS_NODE; delete env.NODE_OPTIONS;
    const code = await new Promise((done, no) => { const p = spawn(exe, [at('test/browser-main.cjs')], { env, stdio: 'ignore', windowsHide: true }); p.on('error', no); p.on('close', done); });
    assert.ok(fs.existsSync(out), `Electron ended with ${code} and no answer`);
    const b = JSON.parse(fs.readFileSync(out, 'utf8')); assert.equal(b.error, undefined); t.diagnostic(`${b.agent.match(/Chrome\/\S+/)[0]}, own SHA-256 ${b.hashMBs} MB/s`);
    assert.equal(b.node, false); assert.deepEqual(b.failed, []);
    const here = runVectors(vectors()); assert.equal(b.total, here.total); assert.equal(b.answers, JSON.stringify(here.answers));
    assert.deepEqual(b.programs, [1, 2, 3].map(s => program(s, 1200)));
    assert.ok(id.isCanonical(b.id)); assert.ok(Math.abs(Date.now() - Date.parse(b.now)) < 60000); assert.equal(b.zone, '2026-07-01T12:00:00+02:00[Europe/Budapest]'); assert.equal(time.zoned(b.zone), b.zone);
  } finally { fs.rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); }
});
