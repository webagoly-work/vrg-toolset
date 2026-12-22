import test from 'node:test';
import assert from 'node:assert/strict';
import { bytes, text } from '../core/index.mjs';
import { rng } from './random.mjs';

test('UTF-8 agrees with the host on 60,000 random byte strings and on every character', () => {
  const r = rng(1), host = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  for (let i = 0; i < 60000; i++) {
    const b = r.bytes(1 + r.below(6)); if (r.below(2)) for (let k = 0; k < b.length; k++) b[k] |= 0x80;   // mostly multi-byte forms
    let want, got; try { want = host.decode(b); } catch { want = null; }
    try { got = text.decode(b); } catch (e) { assert.equal(e.code, 'text.utf8'); got = null; }
    assert.equal(got, want, bytes.toHex(b));
  }
  let all = ''; for (let c = 0; c <= 0x10ffff; c++) if (c < 0xd800 || c > 0xdfff) all += String.fromCodePoint(c);
  const enc = text.encode(all); assert.ok(Buffer.from(enc).equals(Buffer.from(all, 'utf8'))); assert.ok(text.decode(enc) === all);
});

test('Hungarian order agrees with ICU wherever ICU sees a difference', () => {
  const icu = new Intl.Collator('hu'), r = rng(2);
  assert.equal(icu.resolvedOptions().locale, 'hu', 'this Node has no Hungarian data');
  const parts = 'a á b c cs ccs d dz ddz dzs ddzs e é f g gy ggy h i í j k l ly lly m n ny nny o ó ö ő p r s sz ssz t ty tty u ú ü ű v z zs zzs'.split(' ');
  const word = () => { const w = Array.from({ length: 1 + r.below(4) }, () => r.pick(parts)).join(''); const k = r.below(4); return k === 0 ? w.toUpperCase() : k === 1 ? w[0].toUpperCase() + w.slice(1) : w; };
  const phrase = () => { let s = word(); for (let i = r.below(3); i > 0; i--) s += r.pick([' ', '-', ', ', '.', '/', ' 1', '20', '_', '(', '%', '+']) + (r.below(2) ? word() : ''); return s; };
  let compared = 0; const wrong = [];
  for (let i = 0; i < 60000; i++) {
    const a = phrase(), b = r.below(3) ? phrase() : a.replace(/[aeiou]/, c => ({ a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' }[c])), want = Math.sign(icu.compare(a, b));
    if (want === 0) continue;
    compared++; if (text.compare(a, b) !== want) wrong.push([a, b, want]);
  }
  assert.deepEqual(wrong.slice(0, 12), [], `${wrong.length} of ${compared}`);
  assert.ok(compared > 40000);
});

test('every ASCII sign and digit sorts where ICU puts it', () => {
  const icu = new Intl.Collator('hu'), all = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
  assert.deepEqual(text.sort(all), [...all].sort(icu.compare));
});
test('the order is total: only the identical text compares as 0', () => {
  assert.notEqual(text.compare('é', 'e\u0301'), 0); assert.equal(text.compare('é', 'é'), 0); assert.equal(text.compare('b', 'a'), 1);
});
