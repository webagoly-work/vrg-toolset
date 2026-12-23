// The own NFD and NFC: equal to an engine with the same Unicode version, and independent of the engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { at, vectors } from './lib.mjs';
import { rng } from './random.mjs';
import { runVectors } from './run-vectors.mjs';
import { VERSION } from '../core/unicode-data.mjs';
import { classOf, nfc, nfd } from '../core/unicode.mjs';

const sameVersion = { skip: process.versions.unicode !== VERSION && `this Node carries Unicode ${process.versions.unicode}` };
test('the generated table is up to date', () => { execFileSync(process.execPath, [at('tools/build-unicode.mjs'), '--check']); });
test('NFD and NFC of every character, and of 150,000 random texts, are the engine\'s', sameVersion, () => {
  const hot = [];
  for (let c = 0; c <= 0x10ffff; c++) {
    if (c >= 0xd800 && c <= 0xdfff) continue;
    const s = String.fromCodePoint(c), d = s.normalize('NFD');
    if (nfd(s) !== d || nfc(s) !== s.normalize('NFC')) assert.fail(c.toString(16));
    if ((d !== s && (c < 0xac00 || c % 97 === 0)) || classOf(c)) hot.push(s);
  }
  for (const s of 'aouAOU\u1100\u1161\u11a8\uac00\u0301\u0308\u0323\u030b\u0345\u0334') for (let i = 0; i < 60; i++) hot.push(s);
  const r = rng(11);
  for (let i = 0; i < 150000; i++) { const s = Array.from({ length: 1 + r.below(6) }, () => r.pick(hot)).join(''); if (nfd(s) !== s.normalize('NFD') || nfc(s) !== s.normalize('NFC')) assert.fail([...s].map(x => x.codePointAt(0).toString(16)).join(' ')); }
});
test('every vector comes out right on a host without any normalisation', () => {
  const real = String.prototype.normalize; String.prototype.normalize = () => { throw new Error('the host was asked'); };
  let failed; try { failed = runVectors(vectors()).failed; } finally { String.prototype.normalize = real; }
  assert.deepEqual(failed, []);
});
