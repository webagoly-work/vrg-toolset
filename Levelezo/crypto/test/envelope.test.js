'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('..');
const P = require('../primitives');
const K = require('../keystore');
const E = require('../envelope');
const { T0, FAST, PASS, refuses, flip } = require('./helpers');
const { DAY } = P;

/** Devices that are all verified with each other. */
function crew(...names) {
  const all = names.map(name => ({ identity: L.createIdentity({ name, now: T0 }), contacts: new L.Contacts(), seen: new L.Seen() }));
  all.forEach((a, i) => all.slice(i + 1).forEach(b => {
    const { request, pending } = L.scanInvite(L.createInvite(a.identity, { now: T0 }), { ...b, now: T0 });
    L.acceptConfirm(L.acceptRequest(request, { ...a, now: T0 }).confirm, { ...b, pending, now: T0 });
  }));
  return all;
}
const send = (from, to, payload = 'Szia', o = {}) => L.seal(payload, { type: 'text/plain', to: [].concat(to).map(d => d.identity.deviceId), ...from, now: T0, ...o });
const recv = (e, d, now = T0) => L.open(e, { ...d, now });
/** Signs a changed envelope again as `who`: what a dishonest contact could do. */
const resign = (who, e, x) => { const body = { ...P.without(e, 'signature'), ...x }; return { ...body, signature: who.identity.sign('envelope', body) }; };

test('round trip: text, bytes, a card, over JSON text', () => {
  const [a, b] = crew('a', 'b');
  const all = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
  for (const [payload, type] of [['Árvíztűrő ⚡', 'text/plain'], [all, 'application/octet-stream'], [new Uint8Array(all.buffer, all.byteOffset + 5, 9), 'x'], ['{"format":"vrg-card","version":1}', 'vrg-card']]) {
    const { id, envelopes } = send(a, b, payload, { type });
    const m = recv(JSON.stringify(envelopes[0]), b);
    assert.deepEqual(m.payload, Buffer.from(payload));
    assert.deepEqual([m.id, m.type, m.time, m.from.name], [id, type, T0, 'a']);
  }
});

test('the content type is hidden from the relay, and cannot be put back in the header', () => {
  const [a, b] = crew('a', 'b');
  const e = send(a, b, '{}', { type: 'vrg-card' }).envelopes[0];
  assert.deepEqual(Object.keys(e).sort(), ['data', 'epk', 'format', 'from', 'id', 'keyId', 'nonce', 'signature', 'time', 'to', 'version']);
  assert.ok(!(JSON.stringify(e) + Buffer.from(e.data, 'base64url').toString('latin1')).includes('vrg-card'));
  refuses(() => recv({ ...e, type: 'vrg-card' }, b), 'bad-field');
  assert.equal(recv(e, b).type, 'vrg-card');
  assert.equal(recv(send(a, b, '', { type: 'x'.repeat(100) }).envelopes[0], b).type.length, 100);
});

test('a contact that encrypts content without a valid type is refused, and uses up no id', () => {
  const [a, b] = crew('a', 'b'), contact = a.contacts.get(b.identity.deviceId);
  const raw = content => {        // seals exactly `content`, without the framing of seal()
    const ephemeral = P.generate('x25519'), epk = P.publicRaw(ephemeral), to = P.unb64(contact.key.publicKey, 32), nonce = P.randomBytes(12);
    const head = { ...P.without(send(a, b).envelopes[0], 'epk', 'nonce', 'data', 'signature') };
    const key = E.messageKey(P.ecdh(ephemeral, to), epk, to, { from: head.from, toFingerprint: contact.fingerprint, keyId: head.keyId });
    const body = { ...head, epk: P.b64(epk), nonce: P.b64(nonce), data: P.b64(P.gcmSeal(key, nonce, E.aadOf(head), content)) };
    return { ...body, signature: a.identity.sign('envelope', body) };
  };
  for (const c of [[], [0], [0, 120], [5, 120], [1, 10], [1, 0xe9], [101, ...Buffer.alloc(101, 120)], [255]]) refuses(() => recv(raw(Buffer.from(c)), b), 'bad-content');
  assert.equal(b.seen.size, 0);
  assert.equal(recv(raw(Buffer.from([1, 120])), b).payload.length, 0);
});

test('fan-out: one envelope per device, each with its own key and nonce; duplicates once', () => {
  const [a, b, c] = crew('a', 'b', 'c');
  const { id, envelopes } = send(a, [b, c, b]);
  assert.equal(envelopes.length, 2);
  for (const f of ['epk', 'nonce', 'data', 'keyId', 'to', 'signature']) assert.notEqual(envelopes[0][f], envelopes[1][f], f);
  assert.ok(envelopes.every(e => e.id === id));
  recv(envelopes[0], b); recv(envelopes[1], c);
  const many = Array.from({ length: 200 }, () => send(a, b).envelopes[0]);
  for (const f of ['epk', 'nonce', 'id']) assert.equal(new Set(many.map(e => e[f])).size, 200, f);
});

test('zero length and size limit', () => {
  const [a, b] = crew('a', 'b');
  assert.equal(recv(send(a, b, '').envelopes[0], b).payload.length, 0);
  assert.equal(recv(send(a, b, Buffer.alloc(L.MAX_PAYLOAD, 7)).envelopes[0], b).payload.length, L.MAX_PAYLOAD);
  refuses(() => send(a, b, Buffer.alloc(L.MAX_PAYLOAD + 1)), 'too-large');
  const e = send(a, b).envelopes[0];
  refuses(() => recv({ ...e, data: 'A'.repeat(6 * 1024 * 1024) }, b), 'bad-field');
  refuses(() => recv('x'.repeat(8 * 1024 * 1024 + 1), b), 'too-large');
  refuses(() => recv(resign(a, e, { data: '' }), b), 'decrypt-failed');
  for (const bad of ['', '[]', 'null', '{}'.slice(1)]) refuses(() => recv(bad, b), 'bad-json');
});

const CHANGES = b => ({
  from: 'a'.repeat(64), to: 'a'.repeat(32), keyId: 'a'.repeat(32), id: 'a'.repeat(32), time: T0 - 1,
  epk: b.contacts.list()[0].key.publicKey, nonce: 'AAAAAAAAAAAAAAAA',
});

test('tampering: every field, and every byte position class of the ciphertext, breaks the signature', () => {
  const [a, b] = crew('a', 'b');
  const e = send(a, b, 'x'.repeat(64)).envelopes[0];
  const codes = { from: 'unknown-sender', to: 'wrong-recipient' };
  for (const [f, v] of Object.entries(CHANGES(b))) refuses(() => recv({ ...e, [f]: v }, b), codes[f] || 'bad-signature');
  for (const at of [0, 40, 84, 100]) refuses(() => recv({ ...e, data: flip(e.data, at) }, b), 'bad-signature');
  refuses(() => recv({ ...e, data: e.data.slice(0, -4) }, b), 'bad-signature');
  refuses(() => recv({ ...e, signature: flip(e.signature, 9) }, b), 'bad-signature');
  refuses(() => recv({ ...e, version: 2 }, b), 'unknown-version');
  refuses(() => recv({ ...e, format: 'levelezo-envelop' }, b), 'unknown-format');
  refuses(() => recv({ ...e, note: 'x' }, b), 'bad-field');
  refuses(() => recv(P.without(e, 'time'), b), 'bad-field');
  assert.equal(b.seen.size, 0);
  recv(e, b);
});

test('tampering under a valid signature: the header is bound to the ciphertext too', () => {
  const [a, b] = crew('a', 'b');
  const e = send(a, b, 'x'.repeat(64)).envelopes[0];
  const c = CHANGES(b);
  for (const f of ['id', 'time', 'epk', 'nonce']) refuses(() => recv(resign(a, e, { [f]: c[f] }), b), 'decrypt-failed');
  refuses(() => recv(resign(a, e, { data: flip(e.data) }), b), 'decrypt-failed');
  refuses(() => recv(resign(a, e, { epk: P.b64(Buffer.alloc(32)) }), b), 'bad-key');
  refuses(() => recv(resign(a, e, { keyId: c.keyId }), b), 'unknown-key');
});

test('a contact cannot pass on someone else\'s ciphertext as its own', () => {
  const [a, b, c] = crew('a', 'b', 'c');
  const e = send(a, b).envelopes[0];
  refuses(() => recv(resign(c, e, { from: c.identity.fingerprint }), b), 'decrypt-failed');
  refuses(() => recv(resign(c, e, {}), b), 'bad-signature');
});

test('wrong recipient: refused by address, and by key when readdressed', () => {
  const [a, b, c] = crew('a', 'b', 'c');
  const e = send(a, b).envelopes[0];
  refuses(() => recv(e, c), 'wrong-recipient');
  refuses(() => recv(resign(a, e, { to: c.identity.deviceId }), c), 'unknown-key');
  refuses(() => recv(resign(a, e, { to: c.identity.deviceId, keyId: c.identity.currentKey.keyId }), c), 'decrypt-failed');
});

test('only verified contacts: strangers and removed devices are refused both ways', () => {
  const [a, b] = crew('a', 'b'), [x] = crew('x');
  refuses(() => send(a, x), 'unknown-contact');
  const e = send(a, b).envelopes[0];
  b.contacts.remove(a.identity.deviceId);
  refuses(() => recv(e, b), 'unknown-sender');
  refuses(() => send(b, a), 'unknown-contact');
});

test('an expired key is not written to, and a message that did so is refused', () => {
  const [a, b, c] = crew('a', 'b', 'c');
  const t = T0 + 35 * DAY + 1;
  refuses(() => send(a, b, 'x', { now: t }), 'key-expired');
  c.identity.rotate(t);
  a.contacts.updateKey(c.identity.currentKey, t);
  refuses(() => send(a, [b, c], 'x', { now: t }), 'key-expired');
  const r = send(a, [b, c], 'x', { now: t, partial: true });
  assert.deepEqual(r.skipped, [{ deviceId: b.identity.deviceId, code: 'key-expired' }]);
  assert.equal(recv(r.envelopes[0], c, t).payload.toString(), 'x');
  // a sender that ignores the rule: correct encryption and signature, dated after the key's end
  const contact = a.contacts.get(b.identity.deviceId);
  contact.key.notAfter += DAY;
  const late = E.sealOne(Buffer.from('x'), { identity: a.identity, contact, id: 'a'.repeat(32), time: T0 + 35.5 * DAY, type: 'x', ephemeral: P.generate('x25519'), nonce: P.randomBytes(12) });
  refuses(() => recv(late, b, T0 + 36 * DAY), 'key-expired');
  const early = E.sealOne(Buffer.from('x'), { identity: a.identity, contact, id: 'b'.repeat(32), time: T0 - P.SKEW, type: 'x', ephemeral: P.generate('x25519'), nonce: P.randomBytes(12) });
  recv(early, b);
  contact.key.notBefore -= DAY;
  const tooEarly = E.sealOne(Buffer.from('x'), { identity: a.identity, contact, id: 'c'.repeat(32), time: T0 - P.SKEW - 1, type: 'x', ephemeral: P.generate('x25519'), nonce: P.randomBytes(12) });
  refuses(() => recv(tooEarly, b), 'key-expired');
});

test('a device off for four weeks can be written to all the time, and reads everything when it is back', () => {
  const [a, b] = crew('a', 'b');
  const off = T0 + 7 * DAY - 1, back = off + 28 * DAY;       // the worst case: its key was about to be replaced
  b.identity.rotate(off);
  const sent = [1, 14, 27, 28].map(d => send(a, b, `nap ${d}`, { now: off + d * DAY }).envelopes[0]);
  b.identity.rotate(back);
  assert.deepEqual(sent.map(e => recv(e, b, back).payload.toString()), ['nap 1', 'nap 14', 'nap 27', 'nap 28']);
});

test('the long validity does not keep keys longer on a device in use: a sender that missed the new keys is refused', () => {
  const [a, b] = crew('a', 'b');
  for (let d = 1; d <= 22; d++) b.identity.rotate(T0 + d * DAY);
  const e = send(a, b, 'x', { now: T0 + 22 * DAY }).envelopes[0];       // still to b's first key
  refuses(() => recv(e, b, T0 + 22 * DAY), 'unknown-key');
  a.contacts.updateKey(b.identity.currentKey, T0 + 22 * DAY);
  recv(send(a, b, 'x', { now: T0 + 22 * DAY }).envelopes[0], b, T0 + 22 * DAY);
});

test('forward secrecy: a late message opens during the overlap; once the key is deleted it never opens again', () => {
  const [a, b] = crew('a', 'b');
  const [e1, e2] = [send(a, b, 'egy').envelopes[0], send(a, b, 'kettő').envelopes[0]];
  b.identity.rotate(T0 + 7 * DAY);
  const t = T0 + 21 * DAY - 1;
  b.identity.rotate(t);
  assert.equal(recv(e1, b, t).payload.toString(), 'egy');
  b.identity.rotate(T0 + 21 * DAY);
  // the thief's view: the unlocked keystore after the deletion, any clock, no memory of what was seen
  const stolen = { ...b, identity: K.load(K.save(b.identity, PASS, FAST), PASS), seen: new L.Seen() };
  for (const now of [T0, t, T0 + 22 * DAY]) for (const e of [e1, e2]) refuses(() => recv(e, stolen, now), 'unknown-key');
  // and no key still held decrypts it, even if the message is pointed at that key
  for (const k of stolen.identity.keys) refuses(() => recv(resign(a, e2, { keyId: k.cert.keyId, time: k.cert.notBefore }), stolen, T0 + 22 * DAY), 'decrypt-failed');
});

test('replay: refused at once, after a restart, and after the key is gone', () => {
  const [a, b, c] = crew('a', 'b', 'c');
  const e = send(a, b).envelopes[0];
  recv(e, b);
  refuses(() => recv(e, b), 'replay');
  refuses(() => recv(resign(a, e, { nonce: 'AAAAAAAAAAAAAAAA' }), b), 'replay');
  const file = b.seen.save(b.identity);
  b.seen = L.Seen.load(JSON.stringify(file), b.identity);
  refuses(() => recv(e, b), 'replay');
  refuses(() => L.Seen.load({ ...file, ids: [] }, b.identity), 'bad-signature');
  refuses(() => L.Seen.load(file, a.identity), 'wrong-device');
  refuses(() => L.open(e, { ...b, seen: undefined, now: T0 }), 'bad-argument');
  // the same message id from another sender is another message
  const fromC = E.sealOne(Buffer.from('c'), { identity: c.identity, contact: c.contacts.get(b.identity.deviceId), id: e.id, time: T0, type: 'x', ephemeral: P.generate('x25519'), nonce: P.randomBytes(12) });
  recv(fromC, b);
  b.identity.rotate(T0 + 7 * DAY); b.seen.prune(b.identity);
  assert.equal(b.seen.size, 2);
  b.identity.rotate(T0 + 21 * DAY); b.seen.prune(b.identity);
  assert.equal(b.seen.size, 0);
  refuses(() => recv(e, b, T0 + 21 * DAY), 'unknown-key');
});

test('a refused message does not use up its id', () => {
  const [a, b] = crew('a', 'b');
  const e = send(a, b).envelopes[0];
  refuses(() => recv(resign(a, e, { time: T0 - 1 }), b), 'decrypt-failed');
  recv(e, b);
});

test('clocks: a little ahead is fine, more is refused', () => {
  const [a, b] = crew('a', 'b');
  recv(send(a, b, 'x', { now: T0 + P.SKEW }).envelopes[0], b);
  refuses(() => recv(send(a, b, 'x', { now: T0 + P.SKEW + 1 }).envelopes[0], b), 'from-the-future');
});

test('bad arguments', () => {
  const [a, b] = crew('a', 'b');
  for (const type of ['', ' ', 'x'.repeat(101), 'ő', 'a\nb', undefined]) refuses(() => send(a, b, 'x', { type }), 'bad-argument');
  for (const p of [undefined, null, 5, {}]) refuses(() => L.seal(p, { type: 'x', to: [b.identity.deviceId], ...a, now: T0 }), 'bad-argument');
  for (const to of [[], undefined, b.identity.deviceId]) refuses(() => send(a, b, 'x', { to }), 'bad-argument');
});
