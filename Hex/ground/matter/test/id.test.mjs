import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { bytes, fingerprint, id, unit } from '../core/index.mjs';
import { sha256 } from '../core/sha256.mjs';
import host from '../host/today.mjs';
import * as R from './random.mjs';

const refused = t => { try { id.read(t); return false; } catch (e) { return e.code === 'id.check' || e.code === 'id.nil'; } };
test('every wrong character and every swap of two is caught', () => {
  const r = R.rng(13); let tried = 0;
  for (let n = 0; n < 60; n++) {
    const good = [...id.make({ randomBytes: k => r.bytes(k) }).replace(/-/g, '')];
    for (let i = 0; i < 20; i++) {
      for (const c of id.ALPHABET) if (c !== good[i]) { const bad = [...good]; bad[i] = c; tried++; if (!refused(bad.join(''))) assert.fail(`${good.join('')} → ${bad.join('')}`); }
      for (let j = i + 1; j < 20; j++) if (good[i] !== good[j]) { const bad = [...good]; [bad[i], bad[j]] = [bad[j], bad[i]]; tried++; if (!refused(bad.join(''))) assert.fail(`${good.join('')} → ${bad.join('')}`); }
    }
  }
  assert.ok(tried > 45000);
});
test('random mistakes slip through about 1 time in 32', () => {
  const r = R.rng(14); let through = 0; const n = 64000;
  for (let i = 0; i < n; i++) if (!refused(Array.from({ length: 20 }, () => r.pick([...id.ALPHABET])).join(''))) through++;
  assert.ok(Math.abs(through / n - 1 / 32) < 0.004, String(through / n));
});
test('100,000 real IDs: all different, all valid, every character used in every place', () => {
  const seen = new Set(), used = Array.from({ length: 20 }, () => new Set());
  for (let i = 0; i < 100000; i++) { const x = id.make(host); seen.add(x); if (i < 3000) { assert.ok(id.isCanonical(x)); [...x.replace(/-/g, '')].forEach((c, k) => used[k].add(c)); } }
  assert.equal(seen.size, 100000); assert.ok(used.every(s => s.size === 32));
});
test('SHA-256 agrees with the host at every length up to 300, and in any pieces', () => {
  const r = R.rng(15), want = b => crypto.createHash('sha256').update(b).digest('hex');
  for (let n = 0; n <= 300; n++) { const b = r.bytes(n); assert.equal(bytes.toHex(sha256(b)), want(b)); }
  for (let i = 0; i < 300; i++) { const b = r.bytes(r.below(3000)), f = fingerprint.begin(); for (let p = 0; p < b.length;) { const k = r.below(200); f.add(b.subarray(p, p + k)); p += k; } assert.equal(f.end(), 'sha-256:' + want(b)); }
  const fast = { sha256: b => new Uint8Array(crypto.createHash('sha256').update(b).digest()) }, b = r.bytes(999); assert.equal(fingerprint.ofBytes(b, fast), fingerprint.ofBytes(b));
});
test('units: every one converts to every other of its kind and back', () => {
  const all = unit.list(); let n = 0;
  for (const a of all) for (const b of all) {
    if (a.kind !== b.kind) { assert.throws(() => unit.convert(`1 ${a.code}`, b.code), e => e.code === 'unit.kind'); continue; }
    let there; try { there = unit.convert(`7.25 ${a.code}`, b.code); } catch (e) { assert.match(e.code, /^number\.(inexact|too-long)$/); continue; }
    n++; assert.equal(unit.write(unit.convert(there, a.code)), `7.25 ${a.code}`); assert.equal(unit.compare(there, `7.25 ${a.code}`), 0);
  }
  assert.ok(n > 400, String(n));
});
