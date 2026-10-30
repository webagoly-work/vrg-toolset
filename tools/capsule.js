#!/usr/bin/env node
// ---------------------------------------------------------------------------
// capsule.js — one text file that holds the project: a readable blueprint plus
// the whole Git history as checked base64. The failsafe if every copy is lost.
//
//   node tools/capsule.js build [--out H:\VRG\Backup\capsule]
//   node tools/capsule.js verify <capsule.txt>
//
// Strand 1 is for reading, by a person or a model. Strand 4 is for decoding by
// code; no model can read it directly. verify rebuilds the repo from strand 4
// and compares it with the refs the capsule recorded.
//
// The capsule is NOT encrypted: base64 hides nothing. Treat it like the bare
// repos in H:\VRG\Backup, and never upload it unprotected. History is included
// as it stands, so old client codes that anonymise.js left in history are in it.
// ---------------------------------------------------------------------------

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const REPO = path.resolve(__dirname, '..');
const BLOCK = 1024 * 1024;
const LINE = 120;
const MAX_DOC = 256 * 1024;
const OUTSIDE = ['H:\\VRG\\Full\\jobs', 'H:\\VRG\\Full\\tools', 'H:\\VRG\\Full\\programs', 'H:\\VRG\\Shared'];
const STRAND4 = '=== STRAND 4: SEQUENCE ===';

const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const git = (args, cwd = REPO) => execFileSync('git', args, { cwd, maxBuffer: 1 << 30 });
const gitText = (args, cwd) => git(args, cwd).toString('utf8').trim();

function usage() {
  console.error('node tools/capsule.js build [--out dir] | verify <capsule.txt>');
  process.exit(2);
}

function blueprintFiles() {
  const keep = /(^GO-[A-Z]+\.md$|^CLAUDE\.md$|\.md$|^launcher\/vrg-menu\.json$|^docs\/hub\/hub-seed\.json$|(^|\/)package\.json$)/;
  return gitText(['ls-tree', '-r', '--name-only', 'main']).split('\n').filter(p => keep.test(p));
}

/* Metadata only: reading sizes never downloads a cloud-only OneDrive file. */
function measure(root) {
  const areas = {};
  let real;
  try { real = fs.realpathSync(root); } catch { return areas; }
  const walk = (dir, top) => {
    let list;
    try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, top || e.name);
      else if (e.isFile()) {
        const a = areas[top || '(root)'] = areas[top || '(root)'] || { files: 0, bytes: 0 };
        a.files++;
        a.bytes += fs.statSync(p).size;
      }
    }
  };
  walk(real, '');
  return areas;
}

function build(outDir) {
  const head = gitText(['rev-parse', 'main']);
  const stamp = new Date().toISOString().slice(0, 10);
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, 'VRG-CAPSULE-' + stamp + '-' + head.slice(0, 7) + '.txt');
  const tmp = path.join(os.tmpdir(), 'vrg-capsule-' + process.pid + '.bundle');
  git(['bundle', 'create', tmp, '--branches', '--tags']);
  const bundle = fs.readFileSync(tmp);
  fs.unlinkSync(tmp);
  const refs = gitText(['for-each-ref', '--format=%(objectname) %(refname)', 'refs/heads', 'refs/tags']);

  const docs = [];
  for (const p of blueprintFiles()) {
    const b = git(['show', 'main:' + p]);
    if (b.length > MAX_DOC) { docs.push('--- FILE ' + p + ' SKIPPED ' + b.length + ' bytes, see strand 4'); continue; }
    docs.push('--- FILE ' + p + ' sha256=' + sha(b) + ' bytes=' + b.length, b.toString('utf8'));
  }

  const outside = [];
  for (const root of OUTSIDE) {
    outside.push('ROOT ' + root);
    for (const [k, v] of Object.entries(measure(root))) outside.push('  ' + k + ' files=' + v.files + ' bytes=' + v.bytes);
  }

  const fd = fs.openSync(file, 'w');
  const put = s => fs.writeSync(fd, s + '\n');
  put('VRG-CAPSULE v1  built=' + stamp + '  main=' + head);
  put('');
  put('This file rebuilds the VRG project. It has four strands, each opened by a line starting "=== STRAND".');
  put('1 BLUEPRINT: the project\'s documents as plain text. Read this first; start at CLAUDE.md and GO-MAIN.md.');
  put('2 FILE MAP: every tracked file with mode, blob id, size and path.');
  put('3 OUTSIDE GIT: what exists beyond this capsule. Counts only: that data is NOT in here.');
  put('4 SEQUENCE: a git bundle. Do not try to read it. Decode it with code:');
  put('  After the LAST line equal to "' + STRAND4 + '", each "#BLOCK n bytes sha256" line is followed by base64');
  put('  lines ending at the next line starting with "#". Join the lines of a block, base64-decode, check the');
  put('  length and SHA-256, and append to a binary file. "#END bytes sha256" checks the whole file. Then run:');
  put('  git clone <file> rebuilt');
  put('A damaged block is named by its number; every other block still decodes, but a git bundle needs them all.');
  put('');
  put('REFS');
  put(refs);
  put('');
  put('=== STRAND 1: BLUEPRINT ===');
  put(docs.join('\n'));
  put('=== STRAND 2: FILE MAP ===');
  put(gitText(['ls-tree', '-r', '-l', 'main']));
  put('=== STRAND 3: OUTSIDE GIT ===');
  put(outside.join('\n'));
  const strand1 = fs.fstatSync(fd).size;
  put(STRAND4);
  for (let o = 0, n = 1; o < bundle.length; o += BLOCK, n++) {
    const b = bundle.subarray(o, o + BLOCK);
    put('#BLOCK ' + n + ' ' + b.length + ' ' + sha(b));
    const t = b.toString('base64');
    for (let i = 0; i < t.length; i += LINE) put(t.slice(i, i + LINE));
  }
  put('#END ' + bundle.length + ' ' + sha(bundle));
  fs.closeSync(fd);
  console.log('Capsule: ' + file);
  console.log('Readable part: ' + (strand1 / 1e6).toFixed(1) + ' MB, total ' + (fs.statSync(file).size / 1e6).toFixed(1) + ' MB');
}

function verify(file) {
  const text = fs.readFileSync(file, 'latin1');
  const at = text.lastIndexOf('\n' + STRAND4 + '\n');
  if (at < 0) { console.error('No strand 4'); process.exit(1); }
  const lines = text.slice(at + STRAND4.length + 2).split('\n');
  const parts = [];
  let cur = null, end = null;
  const close = () => {
    if (!cur) return;
    const b = Buffer.from(cur.t.join(''), 'base64');
    if (b.length !== cur.len || sha(b) !== cur.hash) { console.error('Damaged block ' + cur.n); process.exit(1); }
    parts.push(b);
    cur = null;
  };
  for (const l of lines) {
    if (l.startsWith('#BLOCK ')) { close(); const f = l.split(' '); cur = { n: +f[1], len: +f[2], hash: f[3], t: [] }; }
    else if (l.startsWith('#END ')) { close(); end = l.split(' '); }
    else if (cur) cur.t.push(l);
  }
  const bundle = Buffer.concat(parts);
  if (!end || bundle.length !== +end[1] || sha(bundle) !== end[2]) { console.error('Whole-file check failed'); process.exit(1); }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-capsule-'));
  try {
    const bf = path.join(dir, 'repo.bundle'), out = path.join(dir, 'rebuilt');
    fs.writeFileSync(bf, bundle);
    git(['clone', '--quiet', '--no-checkout', bf, out], dir);
    git(['fsck', '--full', '--strict'], out);
    const m = /^VRG-CAPSULE v1 .* main=([0-9a-f]{40})/.exec(text.slice(0, 200));
    const got = gitText(['rev-parse', 'origin/main'], out);
    if (!m || got !== m[1]) { console.error('main differs: ' + got); process.exit(1); }
    const files = gitText(['ls-tree', '-r', '--name-only', 'origin/main'], out).split('\n').length;
    console.log('OK: ' + parts.length + ' blocks, ' + bundle.length + ' bytes, main ' + got.slice(0, 7) + ', ' + files + ' files, fsck clean');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const [cmd, arg, val] = process.argv.slice(2);
if (cmd === 'build') build(arg === '--out' && val ? val : 'H:\\VRG\\Backup\\capsule');
else if (cmd === 'verify' && arg) verify(arg);
else usage();
