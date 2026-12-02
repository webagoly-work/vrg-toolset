// vault.js — what git-credential-kulcstarto needs from the Kulcstartó vault, as an interface.
//
//   listTokens()          -> Promise<[{ id, name, host, username, repos[], expires, behaviour }]>   NO secrets
//   release(id, pin)      -> Promise<{ ok: true, secret } | { ok: false, reason: 'pin' | 'locked' | 'missing' }>
//
// release() checks the PIN (the entry's own, else the stick's) and only then hands the token over, as a string
// in memory. A vault counts wrong PINs: after MAX_PIN_TRIES it is locked for the rest of the process, whatever
// is typed. Neither method writes anything anywhere.
//
// Two drivers:
//   FakeVault       tests only: tokens from an invented fixture object, PINs as PBKDF2 check values (model.js).
//   KeepassxcVault  the real one, on H: — reads the stick's vault through keepassxc-cli. Not written here
//                   (TP-Q26 B: KeePassXC and Windows belong to the H: session); see ../README.md for its contract.
'use strict';
const model = require('../keyring/model');

const MAX_PIN_TRIES = 3;

class FakeVault {
  // fixture: { stickPinHash, tokens: [{ id, name, host, username, repos, expires, behaviour, secret, pinHash? }] }
  constructor(fixture) {
    this._tokens = fixture.tokens.map(t => Object.assign({}, t));
    this._stickPinHash = fixture.stickPinHash;
    this._fails = 0;
  }
  async listTokens() {
    return this._tokens.map(({ id, name, host, username, repos, expires, behaviour }) => ({ id, name, host, username, repos: repos || [], expires, behaviour: behaviour || 'pin' }));
  }
  async release(id, pin) {
    const t = this._tokens.find(x => x.id === id);
    if (!t) return { ok: false, reason: 'missing' };
    if ((t.behaviour || 'pin') !== 'pin') return { ok: true, secret: t.secret };
    if (this._fails >= MAX_PIN_TRIES) return { ok: false, reason: 'locked' };
    if (!(await model.checkPin(pin, t.pinHash || this._stickPinHash))) { this._fails++; return { ok: false, reason: this._fails >= MAX_PIN_TRIES ? 'locked' : 'pin' }; }
    return { ok: true, secret: t.secret };
  }
}

module.exports = { FakeVault, MAX_PIN_TRIES };
