// start.js — Vezérlőmező P7 (E9): runs INSIDE the Windows Sandbox (Containment profile "agent"), started by run.cmd at logon.
// The board staged this folder read-only at C:\Containment\inbox: job.json (vrg-contain-job v1), prompt.md, settings.json,
// work.tar (git archive of the work line's HEAD: tracked files only). The writable C:\Containment\outbox is this run's own
// folder on the host (Containment\exchange\outbox\<ticket>). Node and Git come read-only from the host's toolchain
// (C:\vrg\node, C:\vrg\git). No credential crosses: the session logs in inside (/login).
// What comes out: started.json, then work.patch (git diff of everything the session changed), changes.txt, transcripts\*.jsonl
// and result.json (vrg-contain-result v1). The host never runs any of it: the board shows the patch to review.
// Console text stays ASCII (the sandbox console's codepage). Every path can be moved by an environment variable for tests.
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');

const IN = process.env.VRG_CONTAIN_IN || 'C:\\Containment\\inbox';
const OUT = process.env.VRG_CONTAIN_OUT || 'C:\\Containment\\outbox';
const WORK = process.env.VRG_CONTAIN_WORK || 'C:\\work';
const NODE_DIR = process.env.VRG_CONTAIN_NODE || 'C:\\vrg\\node';
const GIT = process.env.VRG_CONTAIN_GIT || 'git';
const TAR = process.env.VRG_CONTAIN_TAR || (process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar');
const HOME = process.env.VRG_CONTAIN_HOME || os.homedir();
const say = m => process.stdout.write('[karanten] ' + m + '\n');
const write = (f, o) => fs.writeFileSync(path.join(OUT, f), typeof o === 'string' ? o : JSON.stringify(o, null, 2) + '\n');

// claude.cmd is an npm shim: run what it points at directly, so the prompt is one argument with no cmd quoting in the way
function resolveClaude(nodeDir) {
  const own = process.env.VRG_CONTAIN_CLAUDE;
  if (own) return /\.(c|m)?js$/i.test(own) ? [process.execPath, [own]] : [own, []];
  const shim = path.join(nodeDir, 'claude.cmd');
  if (fs.existsSync(shim)) {
    const hits = [...fs.readFileSync(shim, 'utf8').matchAll(/%(?:~)?dp0%?\\([^"\r\n]+?\.(?:js|exe))/gi)].map(m => m[1]);
    const rel = hits[hits.length - 1];
    if (rel) {
      const target = path.join(nodeDir, rel);
      if (fs.existsSync(target)) return /\.js$/i.test(target) ? [path.join(nodeDir, 'node.exe'), [target]] : [target, []];
    }
  }
  for (const rel of [['node_modules', '@anthropic-ai', 'claude-code', 'cli.js'], ['node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe']]) {
    const target = path.join(nodeDir, ...rel);
    if (fs.existsSync(target)) return /\.js$/i.test(target) ? [path.join(nodeDir, 'node.exe'), [target]] : [target, []];
  }
  return null;
}

function git(cwd, args, opts = {}) {
  return cp.execFileSync(GIT, ['-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', '-c', 'user.name=karanten', '-c', 'user.email=karanten@vrg.local', ...args], Object.assign({ cwd, maxBuffer: 256 << 20 }, opts));
}

function copyTranscripts(dir) {
  const root = path.join(HOME, '.claude', 'projects');
  const files = [];
  const walk = d => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; } for (const e of es) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.name.endsWith('.jsonl')) files.push(f); } };
  walk(root);
  if (!files.length) return 0;
  fs.mkdirSync(dir, { recursive: true });
  let n = 0, bytes = 0;
  for (const f of files.slice(0, 20)) { const sz = fs.statSync(f).size; if (bytes + sz > 50 << 20) break; fs.copyFileSync(f, path.join(dir, path.basename(f))); bytes += sz; n++; }
  return n;
}

function main() {
  const job = JSON.parse(fs.readFileSync(path.join(IN, 'job.json'), 'utf8'));
  if (job.format !== 'vrg-contain-job' || job.version !== 1) throw new Error('job.json: unknown format');
  if (!/^\d{8}-\d{6}-[a-z0-9]{4}$/.test(job.ticket)) throw new Error('job.json: bad ticket id');
  const prompt = fs.readFileSync(path.join(IN, 'prompt.md'), 'utf8');
  fs.mkdirSync(OUT, { recursive: true });
  write('started.json', { format: 'vrg-contain-status', version: 1, ticket: job.ticket, title: String(job.title || '').slice(0, 120), at: new Date().toISOString() });

  const dir = path.join(WORK, String(job.repoName || 'work').replace(/[^\w.-]/g, '_'));
  fs.mkdirSync(dir, { recursive: true });
  say('unpacking the work copy (' + job.branch + ' @ ' + String(job.head || '').slice(0, 10) + ') into ' + dir);
  cp.execFileSync(TAR, ['-xf', path.join(IN, 'work.tar'), '-C', dir]);
  git(dir, ['init', '-q']);
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-q', '--no-verify', '-m', 'karanten: ' + job.branch + ' @ ' + String(job.head || '').slice(0, 10)]);

  const cl = resolveClaude(NODE_DIR);
  let exit = null;
  if (!cl) say('claude was not found in ' + NODE_DIR + ': nothing to run.');
  else {
    say('starting claude (' + job.model + ', ' + job.permissionMode + '). Log in with /login if asked: no credential comes in from the host.');
    const args = [...cl[1], '--model', job.model, '--permission-mode', job.permissionMode, '--settings', path.join(IN, 'settings.json'), prompt];
    const r = cp.spawnSync(cl[0], args, { cwd: dir, stdio: 'inherit', env: Object.assign({}, process.env, { DISABLE_AUTOUPDATER: '1' }) });
    exit = r.error ? String(r.error.message).slice(0, 200) : r.status;
  }

  say('collecting the changes');
  git(dir, ['add', '-A']);
  const patch = git(dir, ['diff', '--cached', '--binary', 'HEAD']);
  fs.writeFileSync(path.join(OUT, 'work.patch'), patch);
  write('changes.txt', git(dir, ['diff', '--cached', '--stat', 'HEAD']).toString('utf8'));
  let files = 0, ins = 0, del = 0;
  for (const l of git(dir, ['diff', '--cached', '--numstat', 'HEAD']).toString('utf8').split(/\r?\n/)) {
    const m = /^(\d+|-)\t(\d+|-)\t/.exec(l); if (!m) continue;
    files++; ins += m[1] === '-' ? 0 : +m[1]; del += m[2] === '-' ? 0 : +m[2];
  }
  const transcripts = copyTranscripts(path.join(OUT, 'transcripts'));
  write('result.json', { format: 'vrg-contain-result', version: 1, ticket: job.ticket, exit, files, insertions: ins, deletions: del, patchBytes: patch.length, transcripts, at: new Date().toISOString() });
  say('done: ' + files + ' file(s) changed, ' + patch.length + ' bytes of patch, ' + transcripts + ' transcript(s).');
}

if (require.main === module) {
  try { main(); }
  catch (e) {
    say('FAILED: ' + (e && e.message || e));
    try { fs.mkdirSync(OUT, { recursive: true }); write('result.json', { format: 'vrg-contain-result', version: 1, ticket: '', exit: 'failed: ' + String(e && e.message || e).slice(0, 200), files: 0, insertions: 0, deletions: 0, patchBytes: 0, transcripts: 0, at: new Date().toISOString() }); } catch (x) { /* nothing more to do */ }
    process.exitCode = 1;
  }
}
module.exports = { resolveClaude };
