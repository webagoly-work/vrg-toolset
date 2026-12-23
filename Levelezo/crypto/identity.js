// Levelezo/crypto/identity.js — who a device is: one Ed25519 identity key for life, and a weekly X25519
// encryption key that the identity key signs (format levelezo-key).
//
// Key lifecycle (DESIGN.md §4), times from a key's creation:
//   day 0   created, current: others encrypt to it
//   day 7   rotate() makes the next key; this one still decrypts
//   day 21  its private half is deleted, 14 days after it was replaced
//   day 35  notAfter: nobody may encrypt to it any more. Only a device that was off, and so could not replace its
//           key, still needs it this long: whatever day it went off, it can be written to for four weeks
'use strict';

const P = require('./primitives');
const { DAY, SKEW, fail, b64, unb64, is } = P;

const ROTATE = 7 * DAY;                 // a key is replaced at this age
const VALID = 35 * DAY;                 // notAfter - notBefore: four weeks off + the key's age at that moment
const OVERLAP = 14 * DAY;               // a replaced private key is kept this long for late messages

/** SHA-256 of the raw 32-byte Ed25519 public key, 64 lower-case hex characters. */
const fingerprint = identityRaw => P.sha256(identityRaw).toString('hex');
/** The device id is the first half of the fingerprint, so it cannot be claimed by another key. */
const deviceIdOf = fp => fp.slice(0, 32);
/** For people: "3f2a 91c0 …", 16 groups of 4. */
const showFingerprint = fp => fp.match(/.{4}/g).join(' ');
const keyIdOf = encryptionRaw => P.sha256(encryptionRaw).toString('hex').slice(0, 32);

const KEY = {
  deviceId: is.hex(32), keyId: is.hex(32), publicKey: is.bytes(32), notBefore: is.time, notAfter: is.time,
  signature: is.bytes(64),
};

/** Reads a levelezo-key and checks that `identityRaw` signed it. Says nothing about whether it is valid now. */
function readKey(input, identityRaw) {
  const k = P.read(input, 'levelezo-key', KEY);
  if (k.deviceId !== deviceIdOf(fingerprint(identityRaw))) fail('wrong-device', 'the key belongs to another device');
  if (k.keyId !== keyIdOf(unb64(k.publicKey, 32))) fail('bad-field', 'keyId does not match the key');
  if (k.notAfter <= k.notBefore || k.notAfter - k.notBefore > VALID) fail('bad-field', 'validity window not allowed');
  if (!P.verify(identityRaw, 'key', P.without(k, 'signature'), k.signature)) fail('bad-signature', 'key not signed by its device');
  return k;
}

/** Throws unless a message may be encrypted to this key at `now`. */
function checkKeyTime(k, now) {
  if (now > k.notAfter) fail('key-expired', 'the encryption key has expired; fetch the newer one');
  if (now < k.notBefore - SKEW) fail('key-not-yet-valid', 'the encryption key starts in the future; check the clocks');
}

/**
 * One device's secrets, unlocked in memory. Made by createIdentity or keystore.load; written by keystore.save.
 * After rotate(), createInvite() or acceptRequest() the keystore must be saved before anything is sent.
 */
class Identity {
  #priv;
  constructor({ name, identityPrivate, keys, invites }) {
    this.#priv = P.privateKey('ed25519', identityPrivate);
    this.publicRaw = P.publicRaw(this.#priv);
    this.identityKey = b64(this.publicRaw);
    this.fingerprint = fingerprint(this.publicRaw);
    this.deviceId = deviceIdOf(this.fingerprint);
    this.name = name;
    this.keys = keys;                   // oldest first: { cert, priv: KeyObject, replacedAt: ms | null }
    this.invites = invites;             // open invites: { inviteId, token, expires }
  }

  sign(what, body) { return P.sign(this.#priv, what, body); }

  /** The levelezo-key others should use now: publish it after every rotate(). */
  get currentKey() { return this.keys.length ? structuredClone(this.keys.at(-1).cert) : null; }

  /**
   * Run at start-up and at least daily. Makes a new key when the current one is 7 days old (or lies in the
   * future after a clock correction) and deletes every private key whose overlap is over.
   */
  rotate(now) {
    P.checkNow(now);
    const cur = this.keys.at(-1);
    let created = null;
    if (!cur || now >= cur.cert.notBefore + ROTATE || now < cur.cert.notBefore - SKEW) {
      if (cur) cur.replacedAt = now;
      this.#addKey(P.generate('x25519'), now);
      created = this.currentKey;
    }
    const deleted = this.keys.filter(k => now >= deleteAt(k)).map(k => k.cert.keyId);
    this.keys = this.keys.filter(k => now < deleteAt(k));
    this.invites = this.invites.filter(i => now <= i.expires);
    return { created, deleted };
  }

  #addKey(priv, now) {
    const raw = P.publicRaw(priv);
    const body = {
      format: 'levelezo-key', version: 1, deviceId: this.deviceId, keyId: keyIdOf(raw), publicKey: b64(raw),
      notBefore: now, notAfter: now + VALID,
    };
    this.keys.push({ cert: { ...body, signature: this.sign('key', body) }, priv, replacedAt: null });
  }

  /** The private key for a key id, or null when it never existed, was deleted, or is due for deletion. */
  keyFor(keyId, now) { return this.keys.find(k => k.cert.keyId === keyId && now < deleteAt(k)) || null; }

  /** Everything secret, as plain JSON. For the keystore only. */
  exportSecrets() {
    return {
      name: this.name, identityPrivate: b64(P.privateRaw(this.#priv)),
      keys: this.keys.map(k => ({ cert: k.cert, private: b64(P.privateRaw(k.priv)), replacedAt: k.replacedAt })),
      invites: this.invites.map(i => ({ ...i })),
    };
  }

  static fromSecrets(s) {
    P.fields(s, { name: is.name, identityPrivate: is.bytes(32), keys: is.array, invites: is.array }, 'keystore data');
    const id = new Identity({ name: s.name, identityPrivate: unb64(s.identityPrivate, 32), keys: [], invites: [] });
    for (const k of s.keys) {
      P.fields(k, { cert: is.object, private: is.bytes(32), replacedAt: v => v === null || is.time(v) }, 'keystore key');
      const cert = readKey(k.cert, id.publicRaw);
      const priv = P.privateKey('x25519', unb64(k.private, 32));
      if (b64(P.publicRaw(priv)) !== cert.publicKey) fail('bad-field', 'keystore key: the halves do not match');
      id.keys.push({ cert, priv, replacedAt: k.replacedAt });
    }
    for (const i of s.invites) {
      id.invites.push(P.fields(i, { inviteId: is.hex(32), token: is.bytes(32), expires: is.time }, 'keystore invite'));
    }
    return id;
  }

  // keep secrets out of logs
  toJSON() { return { deviceId: this.deviceId, fingerprint: this.fingerprint, name: this.name }; }
  [Symbol.for('nodejs.util.inspect.custom')]() { return `Identity(${this.deviceId})`; }
}

/** 14 days after it was replaced, or after it expired if the device slept through its replacement. */
function deleteAt(k) {
  return Math.min(k.cert.notAfter, k.replacedAt === null ? Infinity : k.replacedAt) + OVERLAP;
}

/** A new device: a fresh identity key and its first encryption key. */
function createIdentity({ name, now = Date.now() }) {
  if (!is.name(name)) fail('bad-argument', 'name: 1-64 characters, no control characters');
  const id = new Identity({ name, identityPrivate: P.privateRaw(P.generate('ed25519')), keys: [], invites: [] });
  id.rotate(now);
  return id;
}

module.exports = {
  ROTATE, VALID, OVERLAP, Identity, createIdentity, fingerprint, deviceIdOf, showFingerprint, keyIdOf, readKey, checkKeyTime,
};
