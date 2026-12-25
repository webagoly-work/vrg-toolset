#!/usr/bin/env node
// stick-verify.js — build and check STICK.json (vrg-stick-manifest v1) against a folder (Node side).
//
// The PowerShell core (K-1) writes STICK.json on Windows; this is the same rule in Node so the format has a
// second, independent reader, and so a stick can be checked from any machine with Node:
//
//   node stick-verify.js verify <stick-root> [<volume-label>]     exit 0 = every file matches, 1 = not
//   node stick-verify.js hash   <folder>                          print { path, size, sha256 } rows
//
// STICK.json itself is never listed in its own files[] (it changes when verifiedAt is written).
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const F = require('./formats');

const SELF = 'STICK.json';

function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

// Every regular file under dir, as "/" separated relative paths, sorted. Symlinks are not followed.
function walk(dir, rel = '', out = []) {
  for (const ent of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? rel + '/' + ent.name : ent.name;
    if (ent.isDirectory()) walk(dir, r, out);
    else if (ent.isFile() && r !== SELF) out.push(r);
  }
  return out.sort();
}

function hashFolder(dir, volume) {
  return walk(dir).map(p => {
    const full = path.join(dir, ...p.split('/'));
    return { path: p, size: fs.statSync(full).size, sha256: sha256File(full), volume };
  });
}

// Check one volume's folder against the manifest. Returns { ok, missing, changed, extra, checked }.
// extra = files on the stick the manifest does not know; reported, not a failure on their own (a user may
// add files to a data stick), but the caller shows them.
function verifyFolder(manifest, dir, volume) {
  const r = F.readManifest(manifest);
  if (!r.ok) return { ok: false, errors: r.errors, missing: [], changed: [], extra: [], checked: 0 };
  const want = r.value.files.filter(f => f.volume === volume);
  const have = new Set(walk(dir));
  const missing = [], changed = [];
  for (const f of want) {
    if (!have.has(f.path)) { missing.push(f.path); continue; }
    have.delete(f.path);
    const full = path.join(dir, ...f.path.split('/'));
    if (fs.statSync(full).size !== f.size || sha256File(full) !== f.sha256) changed.push(f.path);
  }
  const extra = [...have];
  return { ok: !missing.length && !changed.length, errors: [], missing, changed, extra, checked: want.length };
}

module.exports = { hashFolder, verifyFolder, walk, sha256File };

if (require.main === module) {
  const [cmd, dir, vol] = process.argv.slice(2);
  if (cmd === 'hash' && dir) {
    process.stdout.write(JSON.stringify(hashFolder(dir, vol || 'KULCSTARTO'), null, 2) + '\n');
  } else if (cmd === 'verify' && dir) {
    const manifest = fs.readFileSync(path.join(dir, SELF), 'utf8');
    const parsed = F.readManifest(manifest);
    const label = vol || (parsed.ok ? parsed.value.volumes[0].label : '');
    const res = verifyFolder(manifest, dir, label);
    for (const e of res.errors) console.log('FORMAT  ' + e);
    for (const p of res.missing) console.log('MISSING ' + p);
    for (const p of res.changed) console.log('CHANGED ' + p);
    for (const p of res.extra) console.log('EXTRA   ' + p);
    console.log((res.ok ? 'OK ' : 'FAIL ') + res.checked + ' files checked on ' + label);
    process.exit(res.ok ? 0 : 1);
  } else {
    console.log('usage: node stick-verify.js verify <stick-root> [<volume-label>] | hash <folder> [<volume-label>]');
    process.exit(2);
  }
}
