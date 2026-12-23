'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../primitives');
const I = require('../identity');
const K = require('../keystore');
const V = require('../invite');
const { Contacts } = require('../contacts');
const { T0, FAST, PASS, refuses, flip } = require('./helpers');
const { DAY, MINUTE } = P;

const device = name => ({ identity: I.createIdentity({ name, now: T0 }), contacts: new Contacts() });
const scan = (inv, d, now = T0) => V.scanInvite(inv, { ...d, now });
const accept = (req, d, now = T0) => V.acceptRequest(req, { ...d, now });
const finish = (conf, d, pending, now = T0) => V.acceptConfirm(conf, { ...d, pending, now });
const tokenOf = inv => P.unb64(inv.token, 32);

test('happy path: over text, both end up verified, and it survives a restart in the middle', () => {
  const a = device('Alapító PC'), b = device('Szerelő telefon');
  const qr = JSON.stringify(V.createInvite(a.identity, { relay: 'ws://192.168.1.10:47390', now: T0 }));
  assert.ok(qr.length < 400, `fits a QR easily (${qr.length} characters)`);
  a.identity = K.load(K.save(a.identity, PASS, FAST), PASS);
  const { request, pending } = scan(qr, b);
  assert.equal(pending.relay, 'ws://192.168.1.10:47390');
  const { contact, confirm } = accept(JSON.stringify(request), a);
  assert.equal(contact.fingerprint, b.identity.fingerprint);
  assert.equal(contact.name, 'Szerelő telefon');
  assert.equal(b.contacts.list().length, 0, 'B trusts nobody before the confirmation');
  assert.equal(finish(JSON.stringify(confirm), b, pending).fingerprint, a.identity.fingerprint);
  assert.equal(a.contacts.get(b.identity.deviceId).verifiedBy, 'invited');
  assert.equal(b.contacts.byFingerprint(a.identity.fingerprint).verifiedBy, 'scanned');
});

test('the relay sees neither the token nor a name or key', () => {
  const a = device('Alapító PC'), b = device('Szerelő telefon');
  const inv = V.createInvite(a.identity, { now: T0 });
  const { request } = scan(inv, b), { confirm } = accept(request, a);
  for (const m of [request, confirm]) {
    const wire = JSON.stringify(m) + Buffer.from(m.data, 'base64url').toString('latin1');
    for (const s of [inv.token, 'Alap', 'Szerel', a.identity.identityKey, b.identity.identityKey]) assert.ok(!wire.includes(s));
  }
});

test('a used token is refused, for the same request and for another device, also after a restart', () => {
  const a = device('a'), b = device('b'), c = device('c');
  const inv = V.createInvite(a.identity, { now: T0 });
  const { request } = scan(inv, b);
  accept(request, a);
  refuses(() => accept(request, a), 'unknown-invite');
  refuses(() => accept(scan(inv, c).request, a), 'unknown-invite');
  a.identity = K.load(K.save(a.identity, PASS, FAST), PASS);
  refuses(() => accept(request, a), 'unknown-invite');
  assert.equal(a.contacts.list().length, 1);
});

test('a used confirmation is refused', () => {
  const a = device('a'), b = device('b');
  const { request, pending } = scan(V.createInvite(a.identity, { now: T0 }), b);
  const { confirm } = accept(request, a);
  finish(confirm, b, pending);
  b.contacts.remove(a.identity.deviceId);
  refuses(() => finish(confirm, b, pending), 'unknown-invite');
  assert.equal(b.contacts.list().length, 0);
});

test('an expired token is refused on both sides', () => {
  const a = device('a'), b = device('b');
  const inv = V.createInvite(a.identity, { now: T0 }), late = T0 + 15 * MINUTE + 1;
  const { request } = scan(inv, b, T0 + 15 * MINUTE);
  refuses(() => scan(inv, b, late), 'invite-expired');
  refuses(() => accept(request, a, late), 'invite-expired');
  const stretched = scan({ ...inv, expires: T0 + DAY }, b, late).request;       // a doctored expiry fools only the scanner
  refuses(() => accept(stretched, a, late), 'invite-expired');
  a.identity.rotate(late);
  refuses(() => accept(request, a, late), 'unknown-invite');
  assert.equal(a.contacts.list().length, 0);
});

test('a forged signature is refused even from someone who holds the token, and does not spend the invite', () => {
  const a = device('a'), b = device('b'), evil = device('evil');
  const inv = V.createInvite(a.identity, { now: T0 }), token = tokenOf(inv);
  const extra = { inviteId: V.inviteIdOf(token), inviter: a.identity.fingerprint };
  const send = body => accept(V.seal('request', token, inv.deviceId, body), a);
  const good = V.introduce(b.identity, 'request', extra, T0);
  refuses(() => send({ ...good, signature: flip(good.signature) }), 'bad-signature');
  refuses(() => send({ ...good, name: 'Főnök' }), 'bad-signature');
  refuses(() => send({ ...V.introduce(evil.identity, 'request', extra, T0), identityKey: b.identity.identityKey }), 'bad-signature');
  refuses(() => send(V.introduce(b.identity, 'confirm', extra, T0)), 'bad-signature');       // signed for another purpose
  // evil signs properly, but slips in b's encryption key
  const body = { ...P.without(V.introduce(evil.identity, 'request', extra, T0), 'signature'), key: b.identity.currentKey };
  refuses(() => send({ ...body, signature: evil.identity.sign('request', body) }), 'wrong-device');
  assert.equal(a.contacts.list().length, 0);
  accept(scan(inv, b).request, a);
});

test('a relay without the token can neither forge nor change anything', () => {
  const a = device('a'), b = device('b'), evil = device('evil');
  const inv = V.createInvite(a.identity, { now: T0 });
  const { request, pending } = scan(inv, b);
  const guess = P.randomBytes(32), extra = { inviteId: request.inviteId, inviter: a.identity.fingerprint };
  const forged = { ...V.seal('request', guess, inv.deviceId, V.introduce(evil.identity, 'request', extra, T0)), inviteId: request.inviteId };
  refuses(() => accept(forged, a), 'wrong-token');
  for (const bad of [{ data: flip(request.data) }, { nonce: flip(request.nonce) }, { data: '' }]) refuses(() => accept({ ...request, ...bad }, a), 'wrong-token');
  refuses(() => accept({ ...request, inviteId: flip(request.inviteId) }, a), 'unknown-invite');
  refuses(() => accept({ ...request, to: evil.identity.deviceId }, a), 'wrong-recipient');
  refuses(() => accept({ ...request, data: 'A'.repeat(8193) }, a), 'bad-field');
  const { confirm } = accept(request, a);
  refuses(() => finish({ ...confirm, data: flip(confirm.data) }, b, pending), 'wrong-token');
  refuses(() => finish({ ...request, format: 'levelezo-confirm', to: b.identity.deviceId }, b, pending), 'wrong-token');     // reflection
  finish(confirm, b, pending);
});

test('wrong fingerprint: the answer must come from the device whose code was scanned', () => {
  const a = device('a'), b = device('b'), evil = device('evil');
  const inv = V.createInvite(a.identity, { now: T0 }), token = tokenOf(inv);
  const { pending } = scan(inv, b);
  const confirm = V.seal('confirm', token, b.identity.deviceId, V.introduce(evil.identity, 'confirm',
    { inviteId: V.inviteIdOf(token), scanner: b.identity.fingerprint, request: pending.request }, T0));
  refuses(() => finish(confirm, b, pending), 'wrong-fingerprint');
  // a QR whose fingerprint was swapped: the inviter refuses, because the request names the fingerprint it was for
  const swapped = { ...inv, fingerprint: evil.identity.fingerprint, deviceId: evil.identity.deviceId };
  const r = scan(swapped, b).request;
  refuses(() => accept(r, a), 'wrong-recipient');
  refuses(() => accept(V.seal('request', token, a.identity.deviceId, V.introduce(b.identity, 'request',
    { inviteId: V.inviteIdOf(token), inviter: evil.identity.fingerprint }, T0)), a), 'wrong-fingerprint');
  refuses(() => scan({ ...inv, deviceId: evil.identity.deviceId }, b), 'bad-field');
  assert.equal(a.contacts.list().length + b.contacts.list().length, 0);
});

test('a confirmation for another request or another scanner is refused', () => {
  const a = device('a'), b = device('b');
  const inv = V.createInvite(a.identity, { now: T0 }), token = tokenOf(inv), id = V.inviteIdOf(token);
  const { pending } = scan(inv, b);
  const conf = x => V.seal('confirm', token, b.identity.deviceId, V.introduce(a.identity, 'confirm', { inviteId: id, ...x }, T0));
  refuses(() => finish(conf({ scanner: b.identity.fingerprint, request: 'a'.repeat(64) }), b, pending), 'wrong-request');
  refuses(() => finish(conf({ scanner: a.identity.fingerprint, request: pending.request }), b, pending), 'wrong-request');
  finish(conf({ scanner: b.identity.fingerprint, request: pending.request }), b, pending);
});

test('own invite, bad invites, bad arguments, expired own key', () => {
  const a = device('a'), b = device('b');
  const inv = V.createInvite(a.identity, { now: T0 });
  refuses(() => scan(inv, a), 'own-invite');
  refuses(() => scan({ ...inv, version: 2 }, b), 'unknown-version');
  refuses(() => scan({ ...inv, format: 'x' }, b), 'unknown-format');
  refuses(() => scan({ ...inv, token: 'AAAA' }, b), 'bad-field');
  refuses(() => scan('', b), 'bad-json');
  for (const o of [{ lifetime: 0 }, { lifetime: DAY + 1 }, { relay: 'x'.repeat(257) }, { relay: 5 }]) refuses(() => V.createInvite(a.identity, { now: T0, ...o }), 'bad-argument');
  const later = V.createInvite(a.identity, { now: T0 + 36 * DAY });
  refuses(() => scan(later, b, T0 + 36 * DAY), 'key-expired');       // rotate() was forgotten
});

function pair() {
  const a = device('a'), b = device('b');
  const { request, pending } = scan(V.createInvite(a.identity, { now: T0 }), b);
  finish(accept(request, a).confirm, b, pending);
  return { a, b };
}

test('contacts file: signed by its owner, refused when changed, foreign or older', () => {
  const { a, b } = pair();
  const f = a.contacts.save(a.identity);
  assert.deepEqual(Contacts.load(JSON.stringify(f, null, 2), a.identity).list(), a.contacts.list());
  const c = f.contacts[0];
  for (const bad of [{ contacts: [] }, { revision: 9 }, { contacts: [{ ...c, name: 'x' }] }]) refuses(() => Contacts.load({ ...f, ...bad }, a.identity), 'bad-signature');
  refuses(() => Contacts.load(f, b.identity), 'wrong-device');
  refuses(() => Contacts.load({ ...f, owner: b.identity.fingerprint }, b.identity), 'bad-signature');
  const g = a.contacts.save(a.identity);
  assert.equal(g.revision, 2);
  refuses(() => Contacts.load(f, a.identity, { minRevision: 2 }), 'contacts-older');
  const resign = x => { const body = { ...P.without(f, 'signature'), ...x }; return { ...body, signature: a.identity.sign('contacts', body) }; };
  refuses(() => Contacts.load(resign({ contacts: [c, c] }), a.identity), 'bad-field');
  refuses(() => Contacts.load(resign({ contacts: [{ ...c, fingerprint: 'a'.repeat(64) }] }), a.identity), 'bad-field');
});

test('a contact\'s new weekly key is taken; an older, foreign, future or unsigned one is not', () => {
  const { a, b } = pair();
  const old = b.identity.currentKey, t = T0 + 7 * DAY;
  assert.equal(a.contacts.updateKey(old, T0), false);
  const next = b.identity.rotate(t).created;
  refuses(() => a.contacts.updateKey(next, T0), 'key-not-yet-valid');
  refuses(() => a.contacts.updateKey({ ...next, notBefore: next.notBefore + 1 }, t), 'bad-signature');
  assert.equal(a.contacts.updateKey(JSON.stringify(next), t), true);
  refuses(() => a.contacts.updateKey(old, t), 'key-older');
  refuses(() => a.contacts.updateKey(device('c').identity.currentKey, t), 'unknown-contact');
  assert.equal(a.contacts.get(b.identity.deviceId).key.keyId, next.keyId);
});

test('what contacts hand out is a copy', () => {
  const { a, b } = pair();
  a.contacts.get(b.identity.deviceId).key.publicKey = 'x';
  a.contacts.list()[0].name = 'x';
  assert.equal(a.contacts.get(b.identity.deviceId).name, 'b');
  assert.equal(a.contacts.get(b.identity.deviceId).key.publicKey, b.identity.currentKey.publicKey);
});

test('an introduction with an expired encryption key is refused by the other side', () => {
  const a = device('a'), b = device('b'), t = T0 + 36 * DAY;
  a.identity.rotate(t);
  const inv = V.createInvite(a.identity, { now: t }), token = tokenOf(inv);
  const old = V.introduce(b.identity, 'request', { inviteId: V.inviteIdOf(token), inviter: a.identity.fingerprint }, T0);
  refuses(() => accept(V.seal('request', token, inv.deviceId, old), a, t), 'key-expired');
});

test('meeting again never brings back an older key', () => {
  const { a, b } = pair(), t = T0 + 7 * DAY;
  const old = b.identity.currentKey, next = b.identity.rotate(t).created;
  a.contacts.updateKey(next, t);
  a.contacts.addVerified({ identityKey: b.identity.identityKey, key: old, name: 'b2', verifiedAt: t, verifiedBy: 'invited' });
  const c = a.contacts.get(b.identity.deviceId);
  assert.deepEqual([c.name, c.key.keyId], ['b2', next.keyId]);
});
