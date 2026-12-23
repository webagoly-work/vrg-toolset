import test from 'node:test';
import assert from 'node:assert/strict';
import { MatterError, Num, bytes, id, plain, typed, value } from '../core/index.mjs';
import * as R from './random.mjs';

test('round trips: value → bytes → value and value → text → value', () => {
  const r = R.rng(7);
  for (let i = 0; i < 6000; i++) {
    const v = R.value(r), b = value.encode(v), t = plain.write(v);
    assert.ok(bytes.equal(value.encode(value.decode(b)), b)); assert.ok(bytes.equal(value.encode(plain.read(t)), b));
    assert.equal(plain.write(value.decode(b)), t); assert.equal(plain.write(plain.read(plain.write(v, { indent: 1 + r.below(8) }))), t);
  }
});

test('one byte form: whatever decode accepts, encode writes back bit for bit', () => {
  const r = R.rng(8); let accepted = 0, refused = 0;
  const probe = b => {
    let v; try { v = value.decode(b); } catch (e) { assert.ok(e instanceof MatterError, String(e.stack)); refused++; return; }
    accepted++; assert.equal(bytes.toHex(value.encode(v)), bytes.toHex(b));
  };
  for (let i = 0; i < 40000; i++) probe(r.bytes(1 + r.below(10)));
  for (let i = 0; i < 12000; i++) { const b = value.encode(R.value(r)); for (let k = 1 + r.below(2); k > 0; k--) b[r.below(b.length)] ^= 1 << r.below(8); probe(b); probe(b.slice(0, r.below(b.length))); }
  assert.ok(accepted > 2000 && refused > 20000, `${accepted} accepted, ${refused} refused`);
});

test('IDs and fingerprints: 23 and 53 bytes, nothing lost, and no changed byte is read as something it is not', () => {
  const r = R.rng(23), hex = n => bytes.toHex(r.bytes(n));
  const old = (kind, t) => { const n = 'hex/' + kind, b = [...Buffer.from(n)], x = [...Buffer.from(t)]; return Uint8Array.from([0xd8, 27, 0x82, 0x60 + b.length, ...b, ...(x.length < 24 ? [0x60 + x.length] : [0x78, x.length]), ...x]); };
  for (let i = 0; i < 3000; i++) {
    const t = id.make({ randomBytes: () => r.bytes(12) }), method = ['sha-256', 'sha-512', 'md5', 'blake3', 'own-1'][r.below(5)];
    const f = `${method}:${hex({ 'sha-256': 32, 'sha-512': 64, md5: 16 }[method] || 16 + r.below(80))}`;
    for (const [kind, text, size] of [['id', t, 23], ['fingerprint', f, method === 'sha-256' ? 53 : 0]]) {
      const b = value.encode(typed(kind, text)), v = value.decode(b);
      if (size) assert.equal(b.length, size);
      assert.equal(v.kind, kind); assert.equal(v.text, text);
      if (text.length < 256) assert.throws(() => value.decode(old(kind, text)), { code: 'value.not-canonical', at: 0 });
      const c = b.slice(); c[r.below(c.length)] ^= 1 << r.below(8); let w; try { w = value.decode(c); } catch (e) { assert.ok(e instanceof MatterError); continue; }
      assert.ok(bytes.equal(value.encode(w), c)); assert.notEqual(plain.write(w), plain.write(v));
    }
  }
});
test('ordinary JSON means the same to JSON.parse', () => {
  const r = R.rng(9);
  const make = d => { const k = r.below(d > 3 ? 4 : 6); return k === 0 ? r.below(1e6) - 5e5 : k === 1 ? R.text(r).replace(/^\$/, '') : k === 2 ? null : k === 3 ? r.below(2) === 0 : k === 4 ? Array.from({ length: r.below(5) }, () => make(d + 1)) : Object.fromEntries(Array.from({ length: r.below(5) }, () => [R.text(r, 4).replace(/^\$+/, ''), make(d + 1)])); };
  for (let i = 0; i < 5000; i++) { const v = make(0); assert.deepEqual(JSON.parse(plain.write(plain.read(JSON.stringify(v, null, r.below(3))))), v); }
});

test('damaged text is refused, never half read', () => {
  const r = R.rng(10);
  for (let i = 0; i < 8000; i++) {
    const t = plain.write(R.value(r)), at = r.below(t.length), bad = r.below(2) ? t.slice(0, at) : t.slice(0, at) + r.pick([...'{}[]",:\\0e-$']) + t.slice(at + 1);
    let v; try { v = plain.read(bad); } catch (e) { assert.ok(e instanceof MatterError, String(e.stack)); continue; }
    plain.write(v);
  }
});

test('what JavaScript would silently change is refused', () => {
  const code = (c, v) => assert.throws(() => value.encode(v), e => e.code === c);
  code('value.kind', undefined); code('value.kind', { a: undefined }); code('value.kind', [,]); code('value.kind', new Date()); code('value.kind', new Map()); code('value.kind', () => 1); code('value.kind', Symbol('x')); code('value.kind', new Uint16Array(2)); code('number.float', [0.1]); code('number.float', NaN);
  const loop = []; loop.push(loop); code('value.depth', loop);
  assert.throws(() => JSON.stringify(typed('date', '2026-12-22')), e => e.code === 'argument');
});

test('details of the JavaScript side', () => {
  const v = plain.read('{"__proto__":{"x":1},"n":1.5,"w":1e3,"big":12345678901234567890}');
  assert.equal(Object.getPrototypeOf(v), null); assert.equal(({}).x, undefined); assert.ok(v.n instanceof Num); assert.equal(v.w, 1000); assert.ok(v.big instanceof Num);
  assert.ok(value.equal({ a: 1, b: '1' }, { b: '1', a: 1 })); assert.ok(!value.equal(1, '1')); assert.ok(value.equal(-0, 0));
  const b = value.encode(new Uint8Array([1, 2])), out = value.decode(b); out[0] = 9; assert.equal(b[1], 1, 'decoded bytes are a copy');
  const inside = new Uint8Array([9, 9, ...value.encode([1, 70000, 5e9])]); assert.deepEqual(value.decode(inside.subarray(2)), [1, 70000, 5e9]);
});
