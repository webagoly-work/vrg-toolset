// Levelezo/crypto/invite.js — how two devices become verified contacts (the idea of Delta Chat's SecureJoin):
//
//   inviter A                                   scanner B
//   createInvite  ── QR, face to face ────────> scanInvite      B now knows A's fingerprint and the token
//   acceptRequest <── levelezo-request, relay ─                 A learns B's keys; the token is spent
//                  ── levelezo-confirm, relay ─> acceptConfirm  B checks A's keys against the fingerprint
//
// The token never travels through the relay. Both messages are encrypted under keys derived from it, so only
// someone who saw the QR can write or read them; a relay that saw the token could enrol a device of its own.
'use strict';

const P = require('./primitives');
const { MINUTE, DAY, DOMAIN, fail, b64, unb64, is } = P;
const { deviceIdOf, fingerprint, readKey, checkKeyTime } = require('./identity');

const LIFETIME = 15 * MINUTE, MAX_LIFETIME = DAY;
const SEALED = { to: is.hex(32), inviteId: is.hex(32), nonce: is.bytes(P.NONCE), data: is.text(8192) };

const derive = (token, what, length) => P.hkdf(token, Buffer.alloc(0), Buffer.from(DOMAIN + 'invite/' + what), length);
const inviteIdOf = token => derive(token, 'id', 16).toString('hex');

/** A one-time invite to show as a QR code (JSON.stringify it). Save the keystore before showing it. */
function createInvite(identity, { relay = '', lifetime = LIFETIME, now = Date.now() } = {}) {
  P.checkNow(now);
  if (!is.text(256)(relay)) fail('bad-argument', 'relay: at most 256 characters');
  if (!Number.isSafeInteger(lifetime) || lifetime <= 0 || lifetime > MAX_LIFETIME) fail('bad-argument', 'lifetime: up to one day');
  const token = P.randomBytes(32), expires = now + lifetime;
  identity.invites = identity.invites.filter(i => now <= i.expires);
  identity.invites.push({ inviteId: inviteIdOf(token), token: b64(token), expires });
  return { format: 'levelezo-invite', version: 1, fingerprint: identity.fingerprint, deviceId: identity.deviceId, relay, token: b64(token), expires };
}

function readInvite(input, now) {
  const v = P.read(input, 'levelezo-invite', {
    fingerprint: is.hex(64), deviceId: is.hex(32), relay: is.text(256), token: is.bytes(32), expires: is.time,
  });
  if (v.deviceId !== deviceIdOf(v.fingerprint)) fail('bad-field', 'invite: deviceId does not match the fingerprint');
  if (now > v.expires) fail('invite-expired', 'the invite has expired; ask for a new one');
  return v;
}

/** Encrypts a signed introduction under the token's key for this direction. `nonce` is given by tests only. */
function seal(what, token, to, body, nonce = P.randomBytes(P.NONCE)) {
  const head = { format: 'levelezo-' + what, version: 1, to, inviteId: inviteIdOf(token), nonce: b64(nonce) };
  return { ...head, data: b64(P.gcmSeal(derive(token, what), nonce, P.context(what, head), Buffer.from(JSON.stringify(body), 'utf8'))) };
}

/** Decrypts one and checks its inner signatures; `extra` are the fields that tie it to this handshake. */
function unseal(what, sealed, token, extra, now) {
  const plain = P.gcmOpen(derive(token, what), unb64(sealed.nonce, P.NONCE), P.context(what, P.without(sealed, 'data')), unb64(sealed.data));
  if (!plain) fail('wrong-token', 'not written by someone who holds this invite');
  const body = P.fields(P.snapshot(plain.toString('utf8')),
    { identityKey: is.bytes(32), key: is.object, name: is.name, ...extra, signature: is.bytes(64) }, what);
  const id = unb64(body.identityKey, 32);
  if (!P.verify(id, what, P.without(body, 'signature'), body.signature)) fail('bad-signature', `${what}: forged signature`);
  const key = readKey(body.key, id);
  checkKeyTime(key, now);
  return { ...body, key, fingerprint: fingerprint(id) };
}

function introduce(identity, what, extra, now) {
  const key = identity.currentKey;
  checkKeyTime(key, now);                 // our own: rotate() was forgotten when this throws
  const body = { identityKey: identity.identityKey, key, name: identity.name, ...extra };
  return { ...body, signature: identity.sign(what, body) };
}

const hashOf = signedBody => P.sha256(P.context('request-hash', signedBody)).toString('hex');

/**
 * B's step. Returns { request, pending }: send `request` to the inviter, keep `pending` in memory (it holds the
 * token) until acceptConfirm.
 */
function scanInvite(input, { identity, now = Date.now() }, testNonce) {
  P.checkNow(now);
  const inv = readInvite(input, now);
  if (inv.fingerprint === identity.fingerprint) fail('own-invite', 'this is our own invite');
  const token = unb64(inv.token, 32);
  const body = introduce(identity, 'request', { inviteId: inviteIdOf(token), inviter: inv.fingerprint }, now);
  return {
    request: seal('request', token, inv.deviceId, body, testNonce),
    pending: { fingerprint: inv.fingerprint, relay: inv.relay, token: inv.token, request: hashOf(body) },
  };
}

/**
 * A's step. Spends the invite, stores B as verified, returns { contact, confirm }. Save the keystore and the
 * contacts before sending `confirm`; if it gets lost, send the same one again. A refused request spends nothing.
 */
function acceptRequest(input, { identity, contacts, now = Date.now() }, testNonce) {
  P.checkNow(now);
  const r = P.read(input, 'levelezo-request', SEALED);
  if (r.to !== identity.deviceId) fail('wrong-recipient', 'the request is for another device');
  const invite = identity.invites.find(i => i.inviteId === r.inviteId);
  if (!invite) fail('unknown-invite', 'no such open invite: used, expired or never made here');
  if (now > invite.expires) fail('invite-expired', 'the invite has expired');
  const token = unb64(invite.token, 32);
  const body = unseal('request', r, token, { inviteId: v => v === r.inviteId, inviter: is.hex(64) }, now);
  if (body.inviter !== identity.fingerprint) fail('wrong-fingerprint', 'the request was written to another inviter');
  if (body.fingerprint === identity.fingerprint) fail('own-invite', 'the request is our own');
  const reply = introduce(identity, 'confirm', {
    inviteId: r.inviteId, scanner: body.fingerprint, request: hashOf(P.without(body, 'fingerprint')),
  }, now);
  const confirm = seal('confirm', token, deviceIdOf(body.fingerprint), reply, testNonce);
  const contact = contacts.addVerified({ ...pick(body), verifiedAt: now, verifiedBy: 'invited' });
  identity.invites = identity.invites.filter(i => i !== invite);
  return { contact, confirm };
}

/** B's last step: A's identity key must have the fingerprint that was in the QR. Stores A as verified. */
function acceptConfirm(input, { identity, contacts, pending, now = Date.now() }) {
  P.checkNow(now);
  const c = P.read(input, 'levelezo-confirm', SEALED);
  if (c.to !== identity.deviceId) fail('wrong-recipient', 'the confirmation is for another device');
  if (!pending || !pending.token) fail('unknown-invite', 'no open handshake');
  const token = unb64(pending.token, 32);
  const body = unseal('confirm', c, token, { inviteId: v => v === c.inviteId, scanner: is.hex(64), request: is.hex(64) }, now);
  if (body.fingerprint !== pending.fingerprint) fail('wrong-fingerprint', 'not the device whose code was scanned');
  if (body.scanner !== identity.fingerprint || body.request !== pending.request) fail('wrong-request', 'the confirmation answers another request');
  const contact = contacts.addVerified({ ...pick(body), verifiedAt: now, verifiedBy: 'scanned' });
  pending.token = null;                   // done: the same confirmation cannot be used again
  return contact;
}

const pick = b => ({ identityKey: b.identityKey, key: b.key, name: b.name });

module.exports = { LIFETIME, MAX_LIFETIME, createInvite, scanInvite, acceptRequest, acceptConfirm, inviteIdOf, derive, seal, introduce };
