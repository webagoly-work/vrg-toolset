// Levelezo/crypto — end-to-end encrypted messages between a few verified devices. Library only; see DESIGN.md.
//
//   const L = require('./Levelezo/crypto');
//   const me = L.createIdentity({ name: 'Műhely PC' });            // once per device
//   L.saveKeystoreFile(me, passphrase);                            // again after every rotate / invite / accept
//   // default %LOCALAPPDATA%\VRG\keys; { file } chooses another place, never inside OneDrive or a backed-up folder
//   const contacts = new L.Contacts(), seen = new L.Seen();
//   me.rotate(Date.now());                                         // at start-up and daily; publish me.currentKey
//   const { envelopes } = L.seal('Szia', { type: 'text/plain', to: [deviceId], identity: me, contacts });
//   const msg = L.open(envelope, { identity: me, contacts, seen });
'use strict';

const { LevelezoError } = require('./primitives');
const { createIdentity, showFingerprint } = require('./identity');
const keystore = require('./keystore');
const { defaultKeystorePath } = require('./location');
const { Contacts } = require('./contacts');
const { createInvite, scanInvite, acceptRequest, acceptConfirm } = require('./invite');
const { seal, open, Seen, MAX_PAYLOAD } = require('./envelope');

// The variants that take a nonce or an ephemeral key stay inside their modules: they exist for the test vectors.
module.exports = {
  LevelezoError, createIdentity, showFingerprint,
  saveKeystore: (identity, passphrase) => keystore.save(identity, passphrase), loadKeystore: keystore.load,
  saveKeystoreFile: (identity, passphrase, { file } = {}) => keystore.saveFile(identity, passphrase, { file }),
  loadKeystoreFile: keystore.loadFile, defaultKeystorePath,
  writeJson: keystore.writeJson, readJson: keystore.readJson,
  Contacts, createInvite,
  scanInvite: (input, o) => scanInvite(input, o), acceptRequest: (input, o) => acceptRequest(input, o), acceptConfirm,
  seal, open, Seen, MAX_PAYLOAD,
};
