// The built pages: copied unchanged, self-contained, answered alike in the browser and in the app.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { ADDRESS, HEX, PHONE, build, readdress, sha256 } from '../tools/build.mjs';
import { place, typeOf } from '../tools/serve.mjs';
import { createScheme } from '../../desktop/main/scheme.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-phone-www-')), out = path.join(tmp, 'www');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const made = build({ out });
const read = (...p) => fs.readFileSync(path.join(...p));

test('every file is recorded, and is the source byte for byte except the two addresses', () => {
  const list = JSON.parse(read(out, 'www.json'));
  assert.equal(list.format + list.version, 'hex-phone-build1');
  const there = fs.readdirSync(out, { recursive: true }).filter(p => fs.statSync(path.join(out, p)).isFile()).map(p => p.split(path.sep).join('/')).filter(p => p !== 'www.json').sort();
  assert.deepEqual(list.files.map(f => f.to).sort(), there);
  for (const f of list.files) {
    if (f.from) assert.equal(sha256(read(HEX, f.from)), f.sha256, f.from);
    assert.equal(sha256(read(out, f.to)), f.written || f.sha256, f.to);
  }
  assert.deepEqual(list.files.filter(f => f.changed).map(f => f.from).sort(), Object.keys(ADDRESS).sort());
  assert.ok(list.files.filter(f => /^(desktop\/core|design)\//.test(f.from)).every(f => !f.changed));
});
test('no page speaks to the desktop\'s address, and a moved one stops the build', () => {
  for (const f of made.files) if (/\.(mjs|js|html|css)$/.test(f.to)) assert.ok(!/['"]hex-app:\/\//.test(read(out, f.to).toString()), f.to);
  assert.throws(() => readdress('x', ['a', 'b'], 'f'), /found 0/);
  assert.throws(() => readdress('aa', ['a', 'b'], 'f'), /found 2/);
});
test('a folder that is not of this build is not emptied', () => {
  const mine = path.join(tmp, 'mine'); fs.mkdirSync(mine); fs.writeFileSync(path.join(mine, 'x'), '1');
  assert.throws(() => build({ out: mine }), /not emptied/);
  assert.equal(read(mine, 'x').toString(), '1');
});
test('features that need a connector stay out and are named', () => {
  assert.deepEqual(made.features.map(f => f.id), ['example']);
  assert.ok(made.left.every(l => l.why === 'connector' && l.name));
});
test('the feature\'s policy is the desktop\'s; the shell\'s differs only where the addresses do', () => {
  const s = createScheme({ root: path.join(HEX, 'desktop'), isFeature: id => id === 'example' }), p = JSON.parse(read(out, 'shell', 'policy.json'));
  assert.equal(p.feature.replace('{shell}', 'hex-app://shell'), s.resolve('hex-app://example/index.html').csp);
  assert.equal(p.shell.replace("connect-src 'self'; frame-src https:", 'frame-src hex-app: https:'), s.resolve('hex-app://shell/index.html').csp);
});
test('the phone\'s own style names no colour and no font', () => {
  const css = read(PHONE, 'web', 'phone.css').toString().replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(/i.test(css.replace(/[^{}]*\{/g, '{')), 'a colour');
  assert.ok(!/font-family/.test(css));
});
test('no network permission, an application id of its own', () => {
  const m = read(PHONE, 'android/app/src/main/AndroidManifest.xml').toString(), g = read(PHONE, 'android/app/build.gradle.kts').toString();
  assert.ok([...m.matchAll(/<uses-permission[^>]*>/g)].every(([t]) => t.includes('tools:node="remove"')));
  assert.ok(g.includes('applicationId = "hu.hexfields.phone"'));
  assert.ok(!/signingConfig/.test(g));
});

const jdk = spawnSync('javac', ['-version']).status === 0;
test('the Android side\'s table and file actions, with a plain JDK', { skip: !jdk && 'no javac here' }, () => {
  const src = path.join(PHONE, 'android/app/src/main/java/hu/hexfields/phone');
  execFileSync('javac', ['-encoding', 'UTF-8', '-d', tmp, path.join(src, 'Www.java'), path.join(src, 'Files.java'), path.join(PHONE, 'test', 'HostCheck.java')], { stdio: 'pipe' });
  const asks = [];
  for (const label of ['shell', 'example', 'Shell', '../x', 'a.b']) for (const rel of ['index.html', 'core/look.mjs', '_hex/client.mjs', '_hex/design/cores.js', 'ground/matter/core/text.mjs', '../shell/index.html', 'a/../b.js', 'a//b.js', '.x.js', 'x.exe', 'a%2e.js', 'b.woff2', 'x']) asks.push([label, rel]);
  const input = path.join(tmp, 'asks.txt');
  fs.writeFileSync(input, asks.map(a => a.join(' ')).join('\n'));
  const lines = execFileSync('java', ['-cp', tmp, 'hu.hexfields.phone.HostCheck', input, path.join(tmp, 'disk')], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split(/\r?\n/);
  assert.equal(lines.pop(), 'files ok');
  assert.deepEqual(lines, asks.map(([l, r]) => { const p = place(l, r); return p ? p + ' ' + typeOf(r) : 'null'; }));
});
