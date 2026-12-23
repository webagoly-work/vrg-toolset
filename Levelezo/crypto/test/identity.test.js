'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const util = require('node:util');
const crypto = require('node:crypto');
const P = require('../primitives');
const I = require('../identity');
const K = require('../keystore');
const { T0, FAST, PASS, refuses, flip } = require('./helpers');
const { DAY } = P;
const hex = s => Buffer.from(s, 'hex');

test('primitives give the RFC answers', () => {
  // RFC 8032 7.1, test 2
  const ed = P.privateKey('ed25519', hex('4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb'));
  assert.equal(P.publicRaw(ed).toString('hex'), '3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c');
  assert.equal(crypto.sign(null, hex('72'), ed).toString('hex'),
    '92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00');
  // RFC 7748 6.1
  const a = P.privateKey('x25519', hex('77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a'));
  assert.equal(P.publicRaw(a).toString('hex'), '8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a');
  assert.equal(P.ecdh(a, hex('de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f')).toString('hex'),
    '4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742');
  // RFC 5869 A.1
  assert.equal(P.hkdf(Buffer.alloc(22, 0x0b), hex('000102030405060708090a0b0c'), hex('f0f1f2f3f4f5f6f7f8f9'), 42).toString('hex'),
    '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865');
});

test('X25519 low-order public keys are refused', () => {
  const a = P.generate('x25519');
  refuses(() => P.ecdh(a, Buffer.alloc(32)), 'bad-key');
  refuses(() => P.ecdh(a, Buffer.from('01' + '00'.repeat(31), 'hex')), 'bad-key');
});

test('AES-GCM: empty input works, a short or cut tag does not', () => {
  const key = P.randomBytes(32), nonce = P.randomBytes(12), aad = Buffer.from('a');
  const c = P.gcmSeal(key, nonce, aad, Buffer.alloc(0));
  assert.equal(c.length, 16);
  assert.equal(P.gcmOpen(key, nonce, aad, c).length, 0);
  for (let n = 0; n < 16; n++) assert.equal(P.gcmOpen(key, nonce, aad, c.subarray(0, n)), null);
  assert.equal(P.gcmOpen(key, nonce, Buffer.from('b'), c), null);
});

test('canonical JSON: sorted, and strict about what it signs', () => {
  assert.equal(P.canonical({ b: [1, null, true], a: 'ő\n"' }), '{"a":"ő\\n\\"","b":[1,null,true]}');
  for (const bad of [1.5, NaN, 2 ** 53, -0, undefined, { a: undefined }, '\ud800', { 'é': 1 }, [,], 1n]) {
    refuses(() => P.canonical(bad), 'not-canonical');
  }
});

test('strict base64url', () => {
  assert.equal(P.unb64('AAE', 2).toString('hex'), '0001');
  for (const bad of ['AAF', 'AAE=', 'A A E', 'AA+', 5, null]) refuses(() => P.unb64(bad), 'bad-field');
  refuses(() => P.unb64('AAE', 3), 'bad-field');
});

test('a new identity: self-certifying ids and a signed first key', () => {
  const id = I.createIdentity({ name: 'Műhely PC', now: T0 });
  assert.equal(id.fingerprint, crypto.createHash('sha256').update(P.unb64(id.identityKey, 32)).digest('hex'));
  assert.match(I.showFingerprint(id.fingerprint), /^([0-9a-f]{4} ){15}[0-9a-f]{4}$/);
  assert.equal(id.deviceId, id.fingerprint.slice(0, 32));
  const k = I.readKey(id.currentKey, id.publicRaw);
  assert.equal(k.notBefore, T0);
  assert.equal(k.notAfter, T0 + 35 * DAY);
  assert.notEqual(I.createIdentity({ name: 'x', now: T0 }).fingerprint, id.fingerprint);
  for (const name of ['', '  ', 'a\nb', 'a\u202eb', 'x'.repeat(65), 5]) refuses(() => I.createIdentity({ name, now: T0 }), 'bad-argument');
});

test('a levelezo-key is refused when any field changes or another device signed it', () => {
  const id = I.createIdentity({ name: 'a', now: T0 }), other = I.createIdentity({ name: 'b', now: T0 });
  const k = id.currentKey, re = c => () => I.readKey(c, id.publicRaw);
  refuses(re({ ...k, notAfter: k.notAfter - 1 }), 'bad-signature');
  refuses(re({ ...k, notBefore: k.notBefore + 1 }), 'bad-signature');
  refuses(re({ ...k, notAfter: k.notAfter + 1 }), 'bad-field');            // longer than allowed, even if signed
  refuses(re({ ...k, publicKey: other.currentKey.publicKey }), 'bad-field');
  refuses(re({ ...k, publicKey: other.currentKey.publicKey, keyId: other.currentKey.keyId }), 'bad-signature');
  refuses(re({ ...k, deviceId: other.deviceId }), 'wrong-device');
  refuses(re(other.currentKey), 'wrong-device');
  refuses(re({ ...k, signature: flip(k.signature, 3) }), 'bad-signature');
  refuses(re({ ...k, extra: 1 }), 'bad-field');
  refuses(re({ ...k, format: 'x' }), 'unknown-format');
  refuses(re({ ...k, version: 2 }), 'unknown-version');
  refuses(re({ ...k, version: '1' }), 'unknown-version');
  refuses(re('{"__proto__":1}'), 'unknown-format');
  refuses(re('nope'), 'bad-json');
  refuses(re('[]'), 'bad-json');
});

test('rotation: weekly; a key may be written to for 35 days, not longer', () => {
  const id = I.createIdentity({ name: 'a', now: T0 });
  const first = id.currentKey;
  assert.deepEqual(id.rotate(T0 + 7 * DAY - 1), { created: null, deleted: [] });
  assert.equal(id.currentKey.keyId, first.keyId);
  const r = id.rotate(T0 + 7 * DAY);
  assert.equal(r.created.keyId, id.currentKey.keyId);
  assert.notEqual(id.currentKey.keyId, first.keyId);
  I.checkKeyTime(first, T0 + 35 * DAY);
  refuses(() => I.checkKeyTime(first, T0 + 35 * DAY + 1), 'key-expired');
  I.checkKeyTime(first, T0 - P.SKEW);
  refuses(() => I.checkKeyTime(first, T0 - P.SKEW - 1), 'key-not-yet-valid');
  refuses(() => id.rotate(NaN), 'bad-argument');
});

test('old private keys are deleted 14 days after their replacement, also from the saved keystore', () => {
  const id = I.createIdentity({ name: 'a', now: T0 });
  const first = id.currentKey.keyId;
  id.rotate(T0 + 7 * DAY);
  const secret = id.exportSecrets().keys[0].private;
  id.rotate(T0 + 21 * DAY - 1);
  assert.ok(id.keyFor(first, T0 + 21 * DAY - 1));
  assert.equal(id.keyFor(first, T0 + 21 * DAY), null, 'due for deletion counts as deleted even before rotate() runs');
  assert.deepEqual(id.rotate(T0 + 21 * DAY).deleted, [first]);
  assert.ok(!JSON.stringify(id.exportSecrets()).includes(secret));
  assert.equal(K.load(K.save(id, PASS, FAST), PASS).keyFor(first, T0), null);
});

test('a device that slept for months wakes with one fresh key and no old ones', () => {
  const id = I.createIdentity({ name: 'a', now: T0 });
  const first = id.currentKey.keyId;
  const r = id.rotate(T0 + 100 * DAY);
  assert.deepEqual(r.deleted, [first]);
  assert.equal(id.keys.length, 1);
  assert.equal(id.currentKey.notBefore, T0 + 100 * DAY);
});

test('a key made while the clock was wrong is replaced once the clock is right', () => {
  const id = I.createIdentity({ name: 'a', now: T0 + 400 * DAY });
  assert.ok(id.rotate(T0).created);
  assert.equal(id.currentKey.notBefore, T0);
  assert.equal(id.rotate(T0 + 14 * DAY).deleted.length, 1);
});

test('keystore: save and load give the same device; every save uses a new salt and nonce', () => {
  const id = I.createIdentity({ name: 'Műhely PC', now: T0 });
  id.rotate(T0 + 7 * DAY);
  const a = K.save(id, PASS, FAST), b = K.save(id, PASS, FAST);
  assert.notEqual(a.kdf.salt, b.kdf.salt);
  assert.notEqual(a.cipher.nonce, b.cipher.nonce);
  const back = K.load(JSON.stringify(a), PASS);
  assert.deepEqual(back.exportSecrets(), id.exportSecrets());
  assert.equal(K.load(a, PASS.normalize('NFD')).fingerprint, id.fingerprint, 'the same passphrase typed decomposed');
  const secrets = id.exportSecrets();
  for (const s of [secrets.identityPrivate, ...secrets.keys.map(k => k.private), 'Műhely']) assert.ok(!JSON.stringify(a).includes(s));
});

test('keystore: wrong passphrase, tampering and hostile parameters are refused', () => {
  const id = I.createIdentity({ name: 'a', now: T0 });
  const k = K.save(id, PASS, FAST);
  for (const p of ['wrong passphrase', PASS + ' ', '', undefined, 'x'.repeat(5000)]) refuses(() => K.load(k, p), 'unlock-failed');
  const other = I.createIdentity({ name: 'b', now: T0 }).deviceId;
  for (const bad of [
    { ...k, data: flip(k.data) }, { ...k, data: k.data.slice(0, 20) }, { ...k, data: '' }, { ...k, deviceId: other },
    { ...k, kdf: { ...k.kdf, salt: flip(k.kdf.salt) } }, { ...k, kdf: { ...k.kdf, N: 2 ** 15 } },
    { ...k, cipher: { ...k.cipher, nonce: flip(k.cipher.nonce) } },
  ]) refuses(() => K.load(bad, PASS), 'unlock-failed');
  for (const kdf of [{ N: 2 ** 30 }, { N: 1024 }, { N: 2 ** 14 + 1 }, { r: 1024 }, { p: 99 }, { name: 'md5' }]) {
    refuses(() => K.load({ ...k, kdf: { ...k.kdf, ...kdf } }, PASS), 'bad-field');
  }
  refuses(() => K.load({ ...k, format: 'levelezo-contacts' }, PASS), 'unknown-format');
  refuses(() => K.load({ ...k, version: 2 }, PASS), 'unknown-version');
  for (const p of ['', 'short', undefined, 'x'.repeat(1025)]) refuses(() => K.save(id, p, FAST), 'bad-passphrase');
  refuses(() => K.save(id, PASS, { N: 2 }), 'bad-argument');
});

test('keystore: the default cost works', () => {
  const k = K.save(I.createIdentity({ name: 'a', now: T0 }), PASS);
  assert.equal(k.kdf.N, 131072);
  K.load(k, PASS);
});

test('keystore: files are written whole, over an older one, and leave nothing behind', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'levelezo-'));
  try {
    const file = path.join(dir, 'keystore.json'), id = I.createIdentity({ name: 'a', now: T0 });
    K.writeJson(file, { old: true });
    K.writeJson(file, K.save(id, PASS, FAST));
    assert.equal(K.load(K.readJson(file), PASS).deviceId, id.deviceId);
    assert.deepEqual(fs.readdirSync(dir), ['keystore.json']);
    if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600);
    assert.throws(() => K.writeJson(path.join(dir, 'x.json'), { a: 1n }));
    assert.deepEqual(fs.readdirSync(dir), ['keystore.json']);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('an identity never prints its secrets', () => {
  const id = I.createIdentity({ name: 'a', now: T0 }), s = id.exportSecrets();
  for (const text of [JSON.stringify(id), util.inspect(id), util.inspect({ id }, { depth: 9 }), String(id)]) {
    assert.ok(!text.includes(s.identityPrivate) && !text.includes(s.keys[0].private));
  }
});
