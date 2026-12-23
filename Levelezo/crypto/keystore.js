// Levelezo/crypto/keystore.js — a device's secrets at rest (format levelezo-keystore):
// passphrase -> scrypt -> AES-256-GCM. A new salt and nonce on every save, so no key/nonce pair repeats.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const P = require('./primitives');
const { fail, b64, unb64, is } = P;
const { Identity } = require('./identity');
const { defaultKeystorePath, checkKeystorePath } = require('./location');

const SCRYPT = { N: 2 ** 17, r: 8, p: 1 };      // 128 MB, a few tenths of a second per guess
const N_MIN = 2 ** 14, N_MAX = 2 ** 20;         // what the reader accepts: a planted file must not eat the memory
const MIN_PASSPHRASE = 8, MAX_PASSPHRASE = 1024;

function deriveKey(passphrase, { N, r, p }, salt) {
  // NFKC: "ő" typed on a phone and on a PC may be different code points
  const pass = Buffer.from(passphrase.normalize('NFKC'), 'utf8');
  try { return crypto.scryptSync(pass, salt, 32, { N, r, p, maxmem: 256 * N * r + 1024 * 1024 }); } finally { pass.fill(0); }
}

const okN = N => Number.isSafeInteger(N) && N >= N_MIN && N <= N_MAX && Number.isInteger(Math.log2(N));
const KDF = { name: v => v === 'scrypt', N: okN, r: v => v === 8, p: v => v === 1, salt: is.bytes(16) };
const CIPHER = { name: v => v === 'aes-256-gcm', nonce: is.bytes(P.NONCE) };

/** The keystore as a JSON object. `scrypt.N` is only lowered by tests. */
function save(identity, passphrase, { N = SCRYPT.N } = {}) {
  if (typeof passphrase !== 'string' || passphrase.length < MIN_PASSPHRASE || passphrase.length > MAX_PASSPHRASE) {
    fail('bad-passphrase', `passphrase: ${MIN_PASSPHRASE}-${MAX_PASSPHRASE} characters`);
  }
  if (!okN(N)) fail('bad-argument', 'scrypt N not allowed');
  const salt = P.randomBytes(16), nonce = P.randomBytes(P.NONCE);
  const head = {
    format: 'levelezo-keystore', version: 1, deviceId: identity.deviceId,
    kdf: { name: 'scrypt', N, r: SCRYPT.r, p: SCRYPT.p, salt: b64(salt) },
    cipher: { name: 'aes-256-gcm', nonce: b64(nonce) },
  };
  const key = deriveKey(passphrase, head.kdf, salt);
  const plain = Buffer.from(JSON.stringify(identity.exportSecrets()), 'utf8');
  try { return { ...head, data: b64(P.gcmSeal(key, nonce, P.context('keystore', head), plain)) }; }
  finally { key.fill(0); plain.fill(0); }
}

/** Unlocks a keystore. A wrong passphrase and a damaged file give the same answer: `unlock-failed`. */
function load(input, passphrase) {
  const k = P.read(input, 'levelezo-keystore', { deviceId: is.hex(32), kdf: is.object, cipher: is.object, data: is.text(8 * 1024 * 1024) });
  P.fields(k.kdf, KDF, 'keystore kdf');
  P.fields(k.cipher, CIPHER, 'keystore cipher');
  if (typeof passphrase !== 'string' || passphrase.length > MAX_PASSPHRASE) fail('unlock-failed', 'wrong passphrase or damaged keystore');
  const key = deriveKey(passphrase, k.kdf, unb64(k.kdf.salt, 16));
  const plain = P.gcmOpen(key, unb64(k.cipher.nonce, P.NONCE), P.context('keystore', P.without(k, 'data')), unb64(k.data));
  key.fill(0);
  if (!plain) fail('unlock-failed', 'wrong passphrase or damaged keystore');
  try {
    const id = Identity.fromSecrets(P.snapshot(plain.toString('utf8')));
    if (id.deviceId !== k.deviceId) fail('wrong-device', 'keystore header and content disagree');
    return id;
  } finally { plain.fill(0); }
}

/** Writes any of our JSON files whole or not at all (temp file, flush, rename), readable by its owner only.
 * A keystore is refused inside OneDrive, whichever way it gets here. */
function writeJson(file, value) {
  if (value && value.format === 'levelezo-keystore') checkKeystorePath(file);
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${P.randomBytes(6).toString('hex')}.tmp`);
  try {
    const fd = fs.openSync(tmp, 'wx', 0o600);
    try { fs.writeFileSync(fd, JSON.stringify(value, null, 2) + '\n'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, file);
  } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
}
const readJson = file => P.snapshot(fs.readFileSync(file, 'utf8'));

/** Saves the keystore to its file (default: location.js) and returns the path. */
function saveFile(identity, passphrase, { file = defaultKeystorePath(), N } = {}) {
  checkKeystorePath(file);                // before the folder is made and the slow scrypt runs
  const k = save(identity, passphrase, { N });
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  writeJson(file, k);
  return file;
}
/** Unlocks it from there. Inside OneDrive it is refused here as well: move it out, and pair the device anew. */
function loadFile(passphrase, { file = defaultKeystorePath() } = {}) {
  checkKeystorePath(file);
  return load(readJson(file), passphrase);
}

module.exports = { SCRYPT, save, load, saveFile, loadFile, writeJson, readJson };
