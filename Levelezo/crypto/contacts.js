// Levelezo/crypto/contacts.js — the devices this one trusts (format levelezo-contacts): only devices met through
// an invite, in a file signed by this device's identity key. Being in the list IS being verified.
'use strict';

const P = require('./primitives');
const { SKEW, fail, unb64, is } = P;
const { fingerprint, deviceIdOf, readKey } = require('./identity');

const CONTACT = {
  deviceId: is.hex(32), fingerprint: is.hex(64), identityKey: is.bytes(32), name: is.name, key: is.object,
  verifiedAt: is.time, verifiedBy: v => v === 'scanned' || v === 'invited',
};

class Contacts {
  #map = new Map();
  constructor() { this.revision = 0; }

  get(deviceId) { const c = this.#map.get(deviceId); return c ? structuredClone(c) : null; }
  byFingerprint(fp) { return typeof fp === 'string' ? this.#find(fp) : null; }
  #find(fp) { const c = this.get(deviceIdOf(fp)); return c && c.fingerprint === fp ? c : null; }
  list() { return [...this.#map.values()].map(c => structuredClone(c)); }

  /** Called by the handshake only: whoever calls it vouches that the identity key was verified. */
  addVerified({ identityKey, key, name, verifiedAt, verifiedBy }) {
    const c = readContact({ deviceId: deviceIdOf(fingerprint(unb64(identityKey, 32))), fingerprint: fingerprint(unb64(identityKey, 32)),
      identityKey, name, key, verifiedAt, verifiedBy });
    const old = this.#map.get(c.deviceId);
    if (old && old.key.notBefore > c.key.notBefore) c.key = old.key;      // meeting again never brings back an older key
    this.#map.set(c.deviceId, c);
    return structuredClone(c);
  }

  /**
   * Takes a contact's newer levelezo-key, from any source: its identity key signed it, so the relay may carry it.
   * Returns false when it is the one we have. An older key is refused: a relay must not be able to turn keys back.
   */
  updateKey(input, now) {
    P.checkNow(now);
    const seen = P.snapshot(input);
    const c = this.#map.get(seen.deviceId);
    if (!c) fail('unknown-contact', 'the key belongs to no verified contact');
    const k = readKey(seen, unb64(c.identityKey, 32));
    if (k.keyId === c.key.keyId) return false;
    if (k.notBefore <= c.key.notBefore) fail('key-older', 'an older key than the one we have');
    if (k.notBefore > now + SKEW) fail('key-not-yet-valid', 'the key starts in the future; check the clocks');
    c.key = k;
    return true;
  }

  /** Revokes a device here: nothing is encrypted to it and nothing is accepted from it any more. */
  remove(deviceId) { return this.#map.delete(deviceId); }

  /** The signed file. `revision` grows with every save, so an older copy put back can be noticed (see load). */
  save(identity) {
    this.revision++;
    const body = { format: 'levelezo-contacts', version: 1, owner: identity.fingerprint, revision: this.revision, contacts: this.list() };
    return { ...body, signature: identity.sign('contacts', body) };
  }

  /** `minRevision`: the last revision the caller remembers from elsewhere; an older file is refused. */
  static load(input, identity, { minRevision = 0 } = {}) {
    const f = P.read(input, 'levelezo-contacts', { owner: is.hex(64), revision: is.time, contacts: is.array, signature: is.bytes(64) });
    if (f.owner !== identity.fingerprint) fail('wrong-device', 'the contacts belong to another device');
    if (!P.verify(identity.publicRaw, 'contacts', P.without(f, 'signature'), f.signature)) fail('bad-signature', 'the contacts file was changed');
    if (f.revision < minRevision) fail('contacts-older', 'an older contacts file was put back');
    const out = new Contacts();
    out.revision = f.revision;
    for (const raw of f.contacts) {
      const c = readContact(raw);
      if (out.#map.has(c.deviceId)) fail('bad-field', 'a contact is listed twice');
      out.#map.set(c.deviceId, c);
    }
    return out;
  }
}

function readContact(raw) {
  const c = P.fields(raw, CONTACT, 'contact');
  const id = unb64(c.identityKey, 32);
  if (c.fingerprint !== fingerprint(id) || c.deviceId !== deviceIdOf(c.fingerprint)) fail('bad-field', 'contact: ids do not match its identity key');
  return { ...c, key: readKey(c.key, id) };
}

module.exports = { Contacts };
