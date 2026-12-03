// push-to-phone.js - drops finished .md reports on the M12 board (the phone relay's Átadás), so VRG Mobile lists them.
//
//   node push-to-phone.js <file> [<file> ...] [--prefix ejjel-2026-12-01-] [--until 11:00]
//   node push-to-phone.js --watch <done-mark-glob-dir> <mark-prefix> <file> ... [--until 11:00]
//       waits until a file named <mark-prefix>*.done newer than this start appears in that folder, then pushes
//
// The relay must run (START O -> 7, port 47291..47298). While it is not reachable, the push is retried every
// 5 minutes until --until. Files already pushed (same SHA-256) are skipped; the record is state\pushed.json.
// Upload contract (Planner/projects/varler-planner/tools/relay-board.js): POST /board/upload?name=&sha256=&target=
// from the PC itself, Origin = http://<Host>, Content-Length required, target 'inbox'.
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

// The main checkout, from this file's place (tools/night): a worktree's .git file names it
// (gitdir: <main>/.git/worktrees/<name>). Its parent is the work root, which holds night/ (see night-lib.ps1).
function mainCheckout() {
  const checkout = path.resolve(__dirname, '..', '..');
  const dotGit = path.join(checkout, '.git');
  try {
    if (fs.statSync(dotGit).isFile()) {
      const gitdir = path.resolve(checkout, fs.readFileSync(dotGit, 'utf8').split(/\r?\n/)[0].replace(/^gitdir:\s*/, '').trim());
      return path.dirname(path.dirname(path.dirname(gitdir)));
    }
  } catch (e) { /* no .git: treat this folder as the checkout */ }
  return checkout;
}
const MAIN = mainCheckout();
const RECORD = path.join(path.dirname(MAIN), 'night', 'state', 'pushed.json');
// --night: the standard morning set from the two night worktrees
const OBS = path.join(MAIN, '.claude', 'worktrees', 'night-observer', 'docs', 'night-review', 'observer');
const QUAL = path.join(MAIN, '.claude', 'worktrees', 'night-quality', 'docs', 'night-review', 'quality');
const NIGHT_FILES = [path.join(OBS, '99-MORNING.md'), path.join(OBS, '99-META-PROTOCOLS.md'),
  path.join(QUAL, '00-SUMMARY.md'), path.join(QUAL, 'DK-driverkit.md')];
const PORTS = [47291, 47292, 47293, 47294, 47295, 47296, 47297, 47298];

function parseArgs(argv) {
  const o = { files: [], prefix: '', until: '11:00', watch: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--prefix') o.prefix = argv[++i];
    else if (a === '--until') o.until = argv[++i];
    else if (a === '--watch') o.watch = { dir: argv[++i], prefix: argv[++i] };
    else if (a === '--night') {
      o.files.push(...NIGHT_FILES);
      if (!o.prefix) { const d = new Date(); o.prefix = 'ejjel-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '-'; }
    }
    else o.files.push(a);
  }
  return o;
}

function untilTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const t = new Date(); t.setHours(h, m, 0, 0);
  if (t <= new Date()) t.setDate(t.getDate() + 1);
  return t;
}

const log = (s) => console.log(new Date().toTimeString().slice(0, 8) + '  ' + s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function request(port, method, url, headers, body) {
  return new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: url, headers, timeout: 15000 }, (res) => {
      let data = ''; res.setEncoding('utf8');
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', (e) => resolve({ status: 0, body: e.message }));
    if (body) req.write(body);
    req.end();
  });
}

async function findRelay() {
  for (const port of PORTS) {
    const r = await request(port, 'GET', '/board/list.json', { Host: 'localhost:' + port });
    if (r.status === 200) return port;
  }
  return 0;
}

function readRecord() { try { return JSON.parse(fs.readFileSync(RECORD, 'utf8')); } catch (e) { return { format: 'vrg-night-pushed', version: 1, pushed: {} }; } }
function writeRecord(r) { fs.mkdirSync(path.dirname(RECORD), { recursive: true }); fs.writeFileSync(RECORD, JSON.stringify(r, null, 2)); }

async function pushAll(files, prefix, deadline) {
  const record = readRecord();
  const todo = files.filter((f) => fs.existsSync(f));
  for (const f of files) if (!fs.existsSync(f)) log('missing, skipped: ' + f);
  while (true) {
    const port = await findRelay();
    if (port) {
      let failed = 0;
      for (const f of todo) {
        const body = fs.readFileSync(f);
        const sha = crypto.createHash('sha256').update(body).digest('hex');
        if (record.pushed[sha]) { log('already on the board: ' + path.basename(f)); continue; }
        const name = prefix + path.basename(f);
        const host = 'localhost:' + port;
        const q = '/board/upload?name=' + encodeURIComponent(name) + '&sha256=' + sha + '&target=inbox';
        const r = await request(port, 'POST', q, { Host: host, Origin: 'http://' + host, 'Content-Type': 'application/octet-stream', 'Content-Length': body.length }, body);
        if (r.status >= 200 && r.status < 300) { record.pushed[sha] = { name, from: f, at: new Date().toISOString() }; writeRecord(record); log('pushed: ' + name); }
        else { failed++; log('upload refused (' + r.status + '): ' + name + ' ' + r.body.slice(0, 160)); }
      }
      return failed === 0;
    }
    if (new Date() >= deadline) { log('relay not reachable and the time is up; run this again once the relay runs'); return false; }
    log('relay not reachable on 47291-47298 (start it: START O -> 7); retrying in 5 min');
    await sleep(5 * 60 * 1000);
  }
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  const deadline = untilTime(o.until);
  if (o.watch) {
    const started = Date.now();
    log('watching ' + o.watch.dir + ' for ' + o.watch.prefix + '*.done');
    while (true) {
      let hit = false;
      try {
        hit = fs.readdirSync(o.watch.dir).some((n) => n.startsWith(o.watch.prefix) && n.endsWith('.done') &&
          fs.statSync(path.join(o.watch.dir, n)).mtimeMs > started);
      } catch (e) { /* the folder appears with the first done mark */ }
      if (hit) break;
      if (new Date() >= deadline) { log('no done mark before ' + o.until + '; pushing what exists'); break; }
      await sleep(60 * 1000);
    }
  }
  const ok = await pushAll(o.files, o.prefix, deadline);
  process.exit(ok ? 0 : 1);
}

main();
