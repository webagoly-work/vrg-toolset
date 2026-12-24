// Builds the fixed test vectors from fixed inputs. `node test/make-vectors.js --write` replaces vectors.json: only
// for a new format version, because every other implementation (Kotlin, browser) is checked against that file.
// THE PRIVATE KEYS HERE ARE PUBLIC. Never use them for anything else.
'use strict';
const P = require('../primitives');
const { Identity, keyIdOf, VALID } = require('../identity');
const { Contacts } = require('../contacts');
const V = require('../invite');
const E = require('../envelope');

const T = 1798027200000;                                  // 2026-12-23T12:00:00Z
const bytes = (n, start) => Buffer.from(Array.from({ length: n }, (_, i) => (start + i) & 255));

function device(name, idSeed, encSeed) {
  const identity = new Identity({ name, identityPrivate: bytes(32, idSeed), keys: [], invites: [] });
  const priv = P.privateKey('x25519', bytes(32, encSeed)), raw = P.publicRaw(priv);
  const body = { format: 'levelezo-key', version: 1, deviceId: identity.deviceId, keyId: keyIdOf(raw), publicKey: P.b64(raw), notBefore: T, notAfter: T + VALID };
  identity.keys.push({ cert: { ...body, signature: identity.sign('key', body) }, priv, replacedAt: null });
  return { identity, contacts: new Contacts() };
}
const show = d => ({
  name: d.identity.name, identityPrivate: d.identity.exportSecrets().identityPrivate, identityPublic: d.identity.identityKey,
  fingerprint: d.identity.fingerprint, deviceId: d.identity.deviceId, encryptionPrivate: d.identity.exportSecrets().keys[0].private, key: d.identity.currentKey,
});

function devices() { return { a: device('Alapító PC', 0x00, 0x20), b: device('Szerelő telefon', 0x40, 0x60) }; }

function build() {
  const { a, b } = devices();
  const out = {
    format: 'levelezo-vectors', version: 1,
    note: 'Fixed inputs, fixed outputs. The private keys are public: never use them. Rebuilt by test/make-vectors.js.',
    now: T, devices: { a: show(a), b: show(b) },
  };
  const token = bytes(32, 0x80), inviteId = V.inviteIdOf(token), expires = T + V.LIFETIME;
  a.identity.invites.push({ inviteId, token: P.b64(token), expires });
  const invite = { format: 'levelezo-invite', version: 1, fingerprint: a.identity.fingerprint, deviceId: a.identity.deviceId, relay: 'ws://192.168.1.10:47390', token: P.b64(token), expires };
  const s = V.scanInvite(invite, { identity: b.identity, now: T }, bytes(12, 0xa0));
  const r = V.acceptRequest(s.request, { ...a, now: T }, bytes(12, 0xb0));
  V.acceptConfirm(r.confirm, { ...b, pending: s.pending, now: T });
  out.handshake = {
    invite, inviteId, requestKey: P.b64(V.derive(token, 'request')), confirmKey: P.b64(V.derive(token, 'confirm')), request: s.request, confirm: r.confirm,
  };
  const cases = [
    { name: 'text', type: 'text/plain; charset=utf-8', plain: Buffer.from('Szia! Holnap 8-kor a műhelyben. ⚡') },
    { name: 'card', type: 'vrg-card', plain: Buffer.from('{"format":"vrg-card","version":1}') },
    { name: 'empty', type: 'text/plain', plain: Buffer.alloc(0) },
  ];
  out.envelopes = cases.map(({ name, type, plain }, i) => {
    const ephemeral = P.privateKey('x25519', bytes(32, 0xc0 + i)), contact = a.contacts.get(b.identity.deviceId);
    const id = bytes(16, 0x10 * i).toString('hex');
    const envelope = E.sealOne(plain, { identity: a.identity, contact, id, time: T + i, type, ephemeral, nonce: bytes(12, 0xd0 + i) });
    const epk = P.publicRaw(ephemeral), to = P.unb64(contact.key.publicKey, 32), shared = P.ecdh(ephemeral, to);
    return {
      name, type, payload: P.b64(plain), plaintext: P.b64(E.frame(type, plain)), ephemeralPrivate: P.b64(bytes(32, 0xc0 + i)), shared: P.b64(shared),
      messageKey: P.b64(E.messageKey(shared, epk, to, { from: envelope.from, toFingerprint: contact.fingerprint, keyId: envelope.keyId })),
      aad: E.aadOf(envelope).toString('utf8'), envelope,
    };
  });
  return out;
}

module.exports = { build, devices };
if (require.main === module) {
  const text = JSON.stringify(build(), null, 2) + '\n';
  if (process.argv.includes('--write')) require('node:fs').writeFileSync(require('node:path').join(__dirname, 'vectors.json'), text);
  else process.stdout.write(text);
}
