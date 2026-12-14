#!/usr/bin/env node
// Kézjel tester offline: downloads the pinned MediaPipe files of mp-files.json (the tasks-vision npm package, its
// sha512 integrity checked before extraction, and the three .task models, each sha256-checked) into <outdir>, and
// writes <outdir>/mp.json, which the tester reads to load MediaPipe from the site and its service worker to cache it.
//   node Mobile/gesture/fetch-mp.js _site/mobile/kezjel/mp      (the Pages deploy)
//   node Mobile/gesture/fetch-mp.js                              (default: Mobile/web/kezjel/mp, git-ignored)
// Uses curl and tar (both on GitHub runners and Windows 10+). A file already present with the right hash is kept.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const spec = JSON.parse(fs.readFileSync(path.join(__dirname, 'mp-files.json'), 'utf8'));
if (spec.format !== 'vrg-kezjel-mp' || spec.version !== 1) throw new Error('mp-files.json: unknown format');
const out = path.resolve(process.argv[2] || path.join(__dirname, '..', 'web', 'kezjel', 'mp'));
const hash = (alg, buf) => crypto.createHash(alg).update(buf).digest();
const curl = (url, dst) => execFileSync('curl', ['-sSfL', '--retry', '3', '-o', dst, url], { stdio: 'inherit' });
const put = (rel, buf) => { const f = path.join(out, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf); };

const files = [];
// the npm package
const tv = spec.tasksVision;
const have = tv.files.every((f) => fs.existsSync(path.join(out, f.to)));
const prev = fs.existsSync(path.join(out, 'mp.json')) ? JSON.parse(fs.readFileSync(path.join(out, 'mp.json'), 'utf8')) : null;
const sums = new Map((prev && prev.files || []).map((f) => [f.path, f.sha256]));
const okLocal = (rel) => sums.get(rel) && fs.existsSync(path.join(out, rel)) && hash('sha256', fs.readFileSync(path.join(out, rel))).toString('hex') === sums.get(rel);
if (!(have && prev && prev.tasksVision === tv.version && tv.files.every((f) => okLocal(f.to)))) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kezjel-mp-'));
  const tgz = path.join(tmp, 'p.tgz');
  console.log(`tasks-vision ${tv.version}: downloading`);
  curl(tv.tarball, tgz);
  const [alg, b64] = tv.integrity.split('-');
  if (hash(alg, fs.readFileSync(tgz)).toString('base64') !== b64) throw new Error('tasks-vision: integrity mismatch, nothing extracted');
  execFileSync('tar', ['xzf', tgz, '-C', tmp], { stdio: 'inherit' });
  for (const f of tv.files) put(f.to, fs.readFileSync(path.join(tmp, 'package', f.from)));
  put('tasks-vision/LICENSE.txt', `@mediapipe/tasks-vision ${tv.version}, Copyright Google LLC, Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0).\nFiles copied unchanged from the npm package.\n`);
  fs.rmSync(tmp, { recursive: true, force: true });
} else console.log(`tasks-vision ${tv.version}: present`);
for (const f of tv.files) {
  const buf = fs.readFileSync(path.join(out, f.to));
  files.push({ path: f.to, bytes: buf.length, sha256: hash('sha256', buf).toString('hex'), pre: f.pre });
}
// the models
for (const m of spec.models) {
  const dst = path.join(out, m.to);
  const good = () => fs.existsSync(dst) && hash('sha256', fs.readFileSync(dst)).toString('hex') === m.sha256;
  if (!good()) {
    console.log(`${m.to}: downloading`);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    curl(m.url, dst);
    if (!good()) { fs.rmSync(dst, { force: true }); throw new Error(`${m.to}: sha256 mismatch (the model at ${m.url} changed)`); }
  } else console.log(`${m.to}: present`);
  files.push({ path: m.to, id: m.id, bytes: fs.statSync(dst).size, sha256: m.sha256, pre: m.pre });
}
const doc = { format: 'vrg-kezjel-mp', version: 1, tasksVision: tv.version, files };
fs.writeFileSync(path.join(out, 'mp.json'), JSON.stringify(doc, null, 1) + '\n');
const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
console.log(`mp.json written: ${files.length} files, ${mb(files.reduce((s, f) => s + f.bytes, 0))} (${mb(files.filter((f) => f.pre).reduce((s, f) => s + f.bytes, 0))} cached at install) in ${out}`);
