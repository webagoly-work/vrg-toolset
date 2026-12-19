#!/usr/bin/env node
// VRG Kamera teszter offline: downloads the pinned files of kamera-files.json (npm packages, each sha512-checked before
// anything is extracted; MediaPipe models, each sha256-checked) into <outdir>, and writes <outdir>/files.json, which the
// hub reads to find them and its service worker to cache them. A sibling of Mobile/gesture/fetch-mp.js (the Kézjel
// tester's MediaPipe, which the hub also uses: run that one too).
//   node Mobile/kamera/fetch-kamera.js _site/mobile/kamera/vendor     (the Pages deploy)
//   node Mobile/kamera/fetch-kamera.js                                (default: Mobile/web/kamera/vendor, git-ignored)
// Uses curl and tar (both on GitHub runners and Windows 10+). A file already present with the right hash is kept.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const spec = JSON.parse(fs.readFileSync(path.join(__dirname, 'kamera-files.json'), 'utf8'));
if (spec.format !== 'vrg-kamera-files' || spec.version !== 1) throw new Error('kamera-files.json: unknown format');
const out = path.resolve(process.argv[2] || path.join(__dirname, '..', 'web', 'kamera', 'vendor'));
const hash = (alg, buf) => crypto.createHash(alg).update(buf).digest();
const sha = (buf) => hash('sha256', buf).toString('hex');
const curl = (url, dst) => execFileSync('curl', ['-sSfL', '--retry', '4', '--retry-all-errors', '-o', dst, url], { stdio: 'inherit' });
const put = (rel, buf) => { const f = path.join(out, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf); };
const prev = fs.existsSync(path.join(out, 'files.json')) ? JSON.parse(fs.readFileSync(path.join(out, 'files.json'), 'utf8')) : null;
const sums = new Map((prev && prev.files || []).map((f) => [f.path, f.sha256]));
const okLocal = (rel) => sums.get(rel) && fs.existsSync(path.join(out, rel)) && sha(fs.readFileSync(path.join(out, rel))) === sums.get(rel);

const files = [];
for (const p of spec.packages) {
  const stamp = prev && (prev.packages || []).find((x) => x.id === p.id);
  if (!(stamp && stamp.version === p.version && p.files.every((f) => okLocal(f.to)))) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kamera-pkg-'));
    const tgz = path.join(tmp, 'p.tgz');
    console.log(`${p.name} ${p.version}: downloading`);
    curl(p.tarball, tgz);
    const [alg, b64] = p.integrity.split('-');
    if (hash(alg, fs.readFileSync(tgz)).toString('base64') !== b64) throw new Error(`${p.name}: integrity mismatch, nothing extracted`);
    execFileSync('tar', ['xzf', tgz, '-C', tmp], { stdio: 'inherit' });
    for (const f of p.files) put(f.to, fs.readFileSync(path.join(tmp, 'package', f.from)));
    fs.rmSync(tmp, { recursive: true, force: true });
  } else console.log(`${p.name} ${p.version}: present`);
  for (const f of p.files) {
    const buf = fs.readFileSync(path.join(out, f.to));
    files.push({ path: f.to, pkg: p.id, bytes: buf.length, sha256: sha(buf) });
  }
}
for (const m of spec.models) {
  const dst = path.join(out, m.to);
  const good = () => fs.existsSync(dst) && sha(fs.readFileSync(dst)) === m.sha256;
  if (!good()) {
    console.log(`${m.to}: downloading`);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    curl(m.url, dst);
    if (!good()) { fs.rmSync(dst, { force: true }); throw new Error(`${m.to}: sha256 mismatch (the model at ${m.url} changed)`); }
  } else console.log(`${m.to}: present`);
  files.push({ path: m.to, id: m.id, bytes: fs.statSync(dst).size, sha256: m.sha256 });
}
put('NOTICE.txt', 'VRG Kamera teszter, third-party files, unchanged from their sources (Mobile/kamera/kamera-files.json):\n' +
  spec.packages.map((p) => `  ${p.name} ${p.version} (${p.license})`).join('\n') + '\n' +
  spec.models.map((m) => `  MediaPipe model ${path.basename(m.to)}: ${m.about} (${m.license}), ${m.url}`).join('\n') + '\n' +
  'Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0\n');
const doc = { format: 'vrg-kamera-files', version: 1, packages: spec.packages.map((p) => ({ id: p.id, name: p.name, version: p.version })), files };
fs.writeFileSync(path.join(out, 'files.json'), JSON.stringify(doc, null, 1) + '\n');
const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
console.log(`files.json written: ${files.length} files, ${mb(files.reduce((s, f) => s + f.bytes, 0))} in ${out}`);
