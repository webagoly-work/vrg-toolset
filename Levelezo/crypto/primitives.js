// Levelezo/crypto/primitives.js — thin wrappers over Node's built-in crypto, plus the two rules every
// format here shares: canonical JSON (what gets signed) and strict reading (what gets accepted).
//
// No primitive is implemented here. X25519, Ed25519, HKDF, AES-256-GCM, scrypt and SHA-256 are OpenSSL's,
// through node:crypto. Zero dependencies.
'use strict';

const crypto = require('node:crypto');

const DOMAIN = 'vrg-levelezo/v1/';      // prefix of every signature context and HKDF info
const MINUTE = 60_000, DAY = 86_400_000;
const SKEW = 5 * MINUTE;                // how far ahead another device's clock may be

/** Every refusal is one of these; `code` is stable, the message is for people. */
class LevelezoError extends Error {
  constructor(code, message) { super(message || code); this.name = 'LevelezoError'; this.code = code; }
}
const fail = (code, message) => { throw new LevelezoError(code, message); };

// ---- bytes -------------------------------------------------------------------------------------------

const b64 = buf => Buffer.from(buf).toString('base64url');

/** Strict base64url: Node's decoder skips junk, so only text that encodes back to itself is accepted. */
function unb64(text, bytes) {
  if (typeof text !== 'string') fail('bad-field', 'base64url text expected');
  const buf = Buffer.from(text, 'base64url');
  if (buf.toString('base64url') !== text) fail('bad-field', 'not canonical base64url');
  if (bytes !== undefined && buf.length !== bytes) fail('bad-field', `${bytes} bytes expected, got ${buf.length}`);
  return buf;
}

const sha256 = data => crypto.createHash('sha256').update(data).digest();

// ---- keys --------------------------------------------------------------------------------------------
// Raw 32-byte keys in, KeyObjects out: the fixed DER headers of RFC 8410.

const PKCS8 = { ed25519: '302e020100300506032b657004220420', x25519: '302e020100300506032b656e04220420' };
const SPKI = { ed25519: '302a300506032b6570032100', x25519: '302a300506032b656e032100' };

function privateKey(curve, raw) {
  if (raw.length !== 32) fail('bad-field', 'private key must be 32 bytes');
  const der = Buffer.concat([Buffer.from(PKCS8[curve], 'hex'), raw]);
  try { return crypto.createPrivateKey({ key: der, format: 'der', type: 'pkcs8' }); } finally { der.fill(0); }
}
function publicKey(curve, raw) {
  if (raw.length !== 32) fail('bad-field', 'public key must be 32 bytes');
  return crypto.createPublicKey({ key: Buffer.concat([Buffer.from(SPKI[curve], 'hex'), raw]), format: 'der', type: 'spki' });
}
const publicRaw = key => crypto.createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32);
const privateRaw = key => key.export({ format: 'der', type: 'pkcs8' }).subarray(-32);
const generate = curve => crypto.generateKeyPairSync(curve).privateKey;

/** X25519. OpenSSL refuses an all-zero result, so a low-order public key ends here as bad-key. */
function ecdh(priv, pubRaw) {
  try { return crypto.diffieHellman({ privateKey: priv, publicKey: publicKey('x25519', pubRaw) }); }
  catch { return fail('bad-key', 'X25519 refused the public key'); }
}

const hkdf = (ikm, salt, info, length = 32) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, length));

// ---- AES-256-GCM: ciphertext || 16-byte tag ------------------------------------------------------------

const TAG = 16, NONCE = 12;

function gcmSeal(key, nonce, aad, plain) {
  const c = crypto.createCipheriv('aes-256-gcm', key, nonce, { authTagLength: TAG });
  c.setAAD(aad);
  return Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]);
}

/** The plaintext, or null when the tag does not match. Nothing unauthenticated ever leaves this function. */
function gcmOpen(key, nonce, aad, data) {
  if (data.length < TAG) return null;
  const d = crypto.createDecipheriv('aes-256-gcm', key, nonce, { authTagLength: TAG });
  d.setAAD(aad);
  d.setAuthTag(data.subarray(data.length - TAG));
  const plain = d.update(data.subarray(0, data.length - TAG));
  try { return Buffer.concat([plain, d.final()]); } catch { plain.fill(0); return null; }
}

// ---- canonical JSON ------------------------------------------------------------------------------------

/**
 * The bytes that get signed: RFC 8785 (JCS), limited to what we use — plain objects with ASCII keys, arrays,
 * well-formed strings, safe integers, booleans, null. Everything else is refused rather than guessed.
 */
function canonical(v) {
  if (v === null || typeof v === 'boolean') return String(v);
  if (typeof v === 'number') { if (!Number.isSafeInteger(v) || Object.is(v, -0)) fail('not-canonical', 'only safe integers'); return String(v); }
  if (typeof v === 'string') { if (/\p{Surrogate}/u.test(v)) fail('not-canonical', 'lone surrogate'); return JSON.stringify(v); }
  if (Array.isArray(v)) return '[' + Array.from(v, canonical).join(',') + ']';
  if (typeof v === 'object') {
    return '{' + Object.keys(v).sort().map(k => {
      if (!/^[\x21-\x7e]+$/.test(k)) fail('not-canonical', 'only ASCII keys');
      return JSON.stringify(k) + ':' + canonical(v[k]);
    }).join(',') + '}';
  }
  return fail('not-canonical', `cannot sign a ${typeof v}`);
}

/** Context line + canonical JSON. The context keeps a signature made for one purpose useless for another. */
const context = (what, body) => Buffer.from(DOMAIN + what + '\n' + canonical(body), 'utf8');

const sign = (priv, what, body) => b64(crypto.sign(null, context(what, body), priv));
function verify(pubRaw, what, body, signature) {
  try { return crypto.verify(null, context(what, body), publicKey('ed25519', pubRaw), unb64(signature, 64)); }
  catch { return false; }
}

const without = (obj, ...keys) => Object.fromEntries(Object.entries(obj).filter(([k]) => !keys.includes(k)));

// ---- strict reading -----------------------------------------------------------------------------------

const MAX_TEXT = 8 * 1024 * 1024;       // no JSON we read is larger

/** A private snapshot of a JSON text or object, so a caller cannot change it between check and use. */
function snapshot(input) {
  let text = input;
  if (typeof input !== 'string') { try { text = JSON.stringify(input); } catch { text = undefined; } }
  if (typeof text !== 'string') fail('bad-json', 'JSON expected');
  if (text.length > MAX_TEXT) fail('too-large', 'JSON too large');
  let v;
  try { v = JSON.parse(text); } catch { fail('bad-json', 'not JSON'); }
  if (v === null || typeof v !== 'object' || Array.isArray(v)) fail('bad-json', 'a JSON object expected');
  return v;
}

/** Exactly the fields of `spec`, each passing its check. A missing, extra or misshapen field is refused. */
function fields(v, spec, what) {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) fail('bad-field', `${what}: object expected`);
  for (const k of Object.keys(v)) if (!Object.hasOwn(spec, k)) fail('bad-field', `${what}: unknown field ${k.slice(0, 40)}`);
  for (const k of Object.keys(spec)) {
    if (!Object.hasOwn(v, k)) fail('bad-field', `${what}: ${k} is missing`);
    if (!spec[k](v[k])) fail('bad-field', `${what}: ${k} is not valid`);
  }
  return v;
}

/** Reads one of our formats: first the house rule { format, version }, then the exact fields. */
function read(input, format, spec) {
  const v = snapshot(input);
  if (v.format !== format) fail('unknown-format', `${format} expected`);
  if (v.version !== 1) fail('unknown-version', `${format}: this reader knows version 1 only`);
  return fields(v, { format: () => true, version: () => true, ...spec }, format);
}

const is = {
  hex: chars => v => typeof v === 'string' && v.length === chars && /^[0-9a-f]+$/.test(v),
  bytes: n => v => { try { unb64(v, n); return true; } catch { return false; } },
  time: v => Number.isSafeInteger(v) && v >= 0,
  text: max => v => typeof v === 'string' && v.length <= max && !/\p{Surrogate}/u.test(v),
  /** A name shown to people: no control or text-direction characters that could disguise it. */
  name: v => typeof v === 'string' && v.trim() !== '' && v.length <= 64 &&
    !/[\p{Cc}\p{Surrogate}\u2028\u2029\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/u.test(v),
  object: v => v !== null && typeof v === 'object' && !Array.isArray(v),
  array: v => Array.isArray(v),
};

function checkNow(now) { if (!is.time(now)) fail('bad-argument', 'now must be a time in ms'); return now; }

module.exports = {
  DOMAIN, MINUTE, DAY, SKEW, NONCE, TAG, LevelezoError, fail, b64, unb64, sha256, privateKey, publicKey, publicRaw,
  privateRaw, generate, ecdh, hkdf, gcmSeal, gcmOpen, canonical, context, sign, verify, without, snapshot, fields,
  read, is, checkNow, randomBytes: crypto.randomBytes,
};
