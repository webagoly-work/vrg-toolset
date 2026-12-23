// Levelezo/crypto/envelope.js — one message for one device (format levelezo-envelope). A message to several
// devices is one envelope each, under the same message id.
//
//   fresh X25519 key ─ECDH─ recipient's weekly key ─HKDF-SHA256─> AES-256-GCM(type + payload, AAD = header) ─> Ed25519 signature
//
// The payload is opaque bytes. Its content type is encrypted with it: the relay does not learn what kind of message it is.
'use strict';

const P = require('./primitives');
const { SKEW, DOMAIN, fail, b64, unb64, is } = P;
const { checkKeyTime, deviceIdOf } = require('./identity');

const MAX_PAYLOAD = 4 * 1024 * 1024;
const MAX_TYPE = 100;
const MAX_DATA = Math.ceil((1 + MAX_TYPE + MAX_PAYLOAD + P.TAG) * 4 / 3);
const okType = v => typeof v === 'string' && /^[\x21-\x7e](?:[\x20-\x7e]{0,98}[\x21-\x7e])?$/.test(v);

const HEADER = { from: is.hex(64), to: is.hex(32), keyId: is.hex(32), id: is.hex(32), time: is.time };
const ENVELOPE = { ...HEADER, epk: is.bytes(32), nonce: is.bytes(P.NONCE), data: is.text(MAX_DATA), signature: is.bytes(64) };

const headerOf = e => ({ format: e.format, version: e.version, ...Object.fromEntries(Object.keys(HEADER).map(k => [k, e[k]])) });
const aadOf = e => P.context('envelope-header', headerOf(e));

/** The message key. Salt: both public keys of the exchange. Info: who, to whom, which key, which version. */
function messageKey(shared, epkRaw, recipientRaw, { from, toFingerprint, keyId }) {
  const info = P.context('envelope-key', { version: 1, from, to: toFingerprint, keyId, epk: b64(epkRaw) });
  try { return P.hkdf(shared, Buffer.concat([epkRaw, recipientRaw]), info); } finally { shared.fill(0); }
}

/** What gets encrypted: one byte with the length of the type, the type in ASCII, then the payload as it is. */
const frame = (type, payload) => Buffer.concat([Buffer.from([type.length]), Buffer.from(type, 'latin1'), payload]);
function unframe(plain) {
  const end = 1 + (plain.length ? plain[0] : 0), type = plain.toString('latin1', 1, end);
  if (plain.length < end || !okType(type)) fail('bad-content', 'the decrypted content has no valid type');
  return { type, payload: plain.subarray(end) };
}

function toBytes(payload) {
  if (typeof payload === 'string') return Buffer.from(payload, 'utf8');
  if (payload instanceof Uint8Array) return Buffer.from(payload.buffer, payload.byteOffset, payload.byteLength);
  return fail('bad-argument', 'payload: a string or bytes');
}

/** One envelope with every random value given. Internal: seal() and the test vectors only. */
function sealOne(plain, { identity, contact, id, time, type, ephemeral, nonce }) {
  checkKeyTime(contact.key, time);
  const recipientRaw = unb64(contact.key.publicKey, 32), epkRaw = P.publicRaw(ephemeral);
  const head = {
    format: 'levelezo-envelope', version: 1, from: identity.fingerprint, to: contact.deviceId, keyId: contact.key.keyId, id, time,
  };
  const key = messageKey(P.ecdh(ephemeral, recipientRaw), epkRaw, recipientRaw, { from: head.from, toFingerprint: contact.fingerprint, keyId: head.keyId });
  const body = { ...head, epk: b64(epkRaw), nonce: b64(nonce), data: b64(P.gcmSeal(key, nonce, aadOf(head), frame(type, plain))) };
  key.fill(0);
  return { ...body, signature: identity.sign('envelope', body) };
}

/**
 * Encrypts one payload to verified contacts, given by device id. Returns { id, envelopes, skipped }.
 * A recipient that cannot be written to (unknown, expired key) makes the whole call throw, so nothing is lost
 * silently; with `partial: true` the others are written and it is listed in `skipped` with its code.
 */
function seal(payload, { type, to, identity, contacts, now = Date.now(), partial = false }) {
  P.checkNow(now);
  const plain = toBytes(payload);
  if (plain.length > MAX_PAYLOAD) fail('too-large', `payload over ${MAX_PAYLOAD} bytes`);
  if (!okType(type)) fail('bad-argument', 'type: 1-100 printable ASCII characters');
  if (!Array.isArray(to) || to.length === 0) fail('bad-argument', 'to: at least one device id');
  const id = P.randomBytes(16).toString('hex'), envelopes = [], skipped = [];
  for (const deviceId of new Set(to)) {
    try {
      const contact = contacts.get(deviceId);
      if (!contact) fail('unknown-contact', 'not a verified contact');
      // a new key pair and nonce for every envelope: the message key is never used twice
      envelopes.push(sealOne(plain, { identity, contact, id, time: now, type, ephemeral: P.generate('x25519'), nonce: P.randomBytes(P.NONCE) }));
    } catch (e) {
      if (!partial || !(e instanceof P.LevelezoError)) throw e;
      skipped.push({ deviceId, code: e.code });
    }
  }
  return { id, envelopes, skipped };
}

/**
 * Checks and decrypts one envelope. Returns { from: contact, id, time, type, payload: Buffer } and marks the id as
 * seen. Order matters: nothing is decrypted before the sender is known and the signature holds.
 * Store the payload and seen.save() before acking: the relay deletes on the ack.
 */
function open(input, { identity, contacts, seen, now = Date.now() }) {
  P.checkNow(now);
  if (!(seen instanceof Seen)) fail('bad-argument', 'seen: a Seen list is required');
  const e = P.read(input, 'levelezo-envelope', ENVELOPE);
  if (e.to !== identity.deviceId) fail('wrong-recipient', 'the envelope is for another device');
  const from = contacts.byFingerprint(e.from);
  if (!from) fail('unknown-sender', 'the sender is not a verified contact');
  if (!P.verify(unb64(from.identityKey, 32), 'envelope', P.without(e, 'signature'), e.signature)) fail('bad-signature', 'forged or changed envelope');
  if (e.time > now + SKEW) fail('from-the-future', 'the message is dated in the future; check the clocks');
  if (seen.has(e.from, e.id)) fail('replay', 'this message was already received');
  const k = identity.keyFor(e.keyId, now);
  if (!k) fail('unknown-key', 'encrypted to a key this device no longer has');
  if (e.time > k.cert.notAfter + SKEW || e.time < k.cert.notBefore - SKEW) fail('key-expired', 'written outside the validity of its key');
  const epkRaw = unb64(e.epk, 32), ownRaw = unb64(k.cert.publicKey, 32);
  const key = messageKey(P.ecdh(k.priv, epkRaw), epkRaw, ownRaw, { from: e.from, toFingerprint: identity.fingerprint, keyId: e.keyId });
  const plain = P.gcmOpen(key, unb64(e.nonce, P.NONCE), aadOf(e), unb64(e.data));
  key.fill(0);
  if (!plain) fail('decrypt-failed', 'the content does not decrypt');
  const { type, payload } = unframe(plain);
  seen.add(e.from, e.id, e.keyId);
  return { from, id: e.id, time: e.time, type, payload };
}

/**
 * The replay window (format levelezo-seen): the message ids received, each kept as long as the key it was
 * encrypted to exists. After that the message cannot be decrypted anyway, so the window has no gap and does not
 * depend on the clock.
 */
class Seen {
  #ids = new Map();                       // "<sender deviceId>:<message id>" -> key id
  has(from, id) { return this.#ids.has(`${deviceIdOf(from)}:${id}`); }
  add(from, id, keyId) { this.#ids.set(`${deviceIdOf(from)}:${id}`, keyId); }
  get size() { return this.#ids.size; }

  /** Forgets the ids whose key is gone. Run after identity.rotate(). */
  prune(identity) {
    const live = new Set(identity.keys.map(k => k.cert.keyId));
    for (const [id, keyId] of this.#ids) if (!live.has(keyId)) this.#ids.delete(id);
  }
  save(identity) {
    this.prune(identity);
    const body = { format: 'levelezo-seen', version: 1, owner: identity.fingerprint, ids: [...this.#ids].map(([id, keyId]) => ({ id, keyId })) };
    return { ...body, signature: identity.sign('seen', body) };
  }
  static load(input, identity) {
    const f = P.read(input, 'levelezo-seen', { owner: is.hex(64), ids: is.array, signature: is.bytes(64) });
    if (f.owner !== identity.fingerprint) fail('wrong-device', 'the list belongs to another device');
    if (!P.verify(identity.publicRaw, 'seen', P.without(f, 'signature'), f.signature)) fail('bad-signature', 'the list was changed');
    const out = new Seen();
    for (const i of f.ids) {
      P.fields(i, { id: v => typeof v === 'string' && /^[0-9a-f]{32}:[0-9a-f]{32}$/.test(v), keyId: is.hex(32) }, 'seen id');
      out.#ids.set(i.id, i.keyId);
    }
    return out;
  }
}

module.exports = { MAX_PAYLOAD, seal, open, Seen, sealOne, messageKey, aadOf, frame };
