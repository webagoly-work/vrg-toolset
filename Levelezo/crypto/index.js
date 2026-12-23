// Levelezo/crypto — end-to-end encrypted messages between a few verified devices. Library only; see DESIGN.md.
//
//   const L = require('./Levelezo/crypto');
//   const me = L.createIdentity({ name: 'Műhely PC' });            // once per device
//   L.writeJson('keystore.json', L.saveKeystore(me, passphrase));  // again after every rotate / invite / accept
//   const contacts = new L.Contacts(), seen = new L.Seen();
//   me.rotate(Date.now());                                         // at start-up and daily; publish me.currentKey
//   const { envelopes } = L.seal('Szia', { type: 'text/plain', to: [deviceId], identity: me, contacts });
//   const msg = L.open(envelope, { identity: me, contacts, seen });
'use strict';

const { LevelezoError } = require('./primitives');
const { createIdentity, showFingerprint } = require('./identity');
const keystore = require('./keystore');
const { Contacts } = require('./contacts');
const { createInvite, scanInvite, acceptRequest, acceptConfirm } = require('./invite');
const { seal, open, Seen, MAX_PAYLOAD } = require('./envelope');

// The variants that take a nonce or an ephemeral key stay inside their modules: they exist for the test vectors.
module.exports = {
  LevelezoError, createIdentity, showFingerprint,
  saveKeystore: (identity, passphrase) => keystore.save(identity, passphrase), loadKeystore: keystore.load,
  writeJson: keystore.writeJson, readJson: keystore.readJson,
  Contacts, createInvite,
  scanInvite: (input, o) => scanInvite(input, o), acceptRequest: (input, o) => acceptRequest(input, o), acceptConfirm,
  seal, open, Seen, MAX_PAYLOAD,
};
