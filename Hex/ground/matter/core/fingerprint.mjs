import { fail, show } from './error.mjs';
import { fromHex, need, toHex } from './bytes.mjs';
import { sha256, stream } from './sha256.mjs';
import { encode } from './value.mjs';

// Hex digits of the methods in IANA's registries "Named Information" and "Hash Function Textual Names". Closed, like the kinds (SPEC §7.1):
// a method that gets a name later is carried with any length, because version 1 may have stored it so.
const DIGITS = { 'sha-256': 64, 'sha-256-128': 32, 'sha-256-120': 30, 'sha-256-96': 24, 'sha-256-64': 16, 'sha-256-32': 8, 'sha-224': 56, 'sha-384': 96, 'sha-512': 128, 'sha3-224': 56, 'sha3-256': 64, 'sha3-384': 96, 'sha3-512': 128, 'blake2s-256': 64, 'blake2b-256': 64, 'blake2b-512': 128, 'k12-256': 64, 'k12-512': 128, 'sha-1': 40, md5: 32, md2: 32 };
const bare = name => name.replace(/-/g, '').replace(/^sha2(?=...$)/, 'sha');               // sha256, sha2-256 and sha-256 are one method: only the last is its name
const NAMES = new Map(Object.keys(DIGITS).map(n => [bare(n), n]));
const FORM = /^([a-z][a-z0-9-]*):((?:[0-9a-fA-F]{2}){16,})$/;                              // 32 digits, 128 bits, are the least that says anything

// host.sha256, when there is one, is only a faster way to the same answer.
export function ofBytes(bytes, host) { need(bytes); return 'sha-256:' + toHex(host && host.sha256 ? host.sha256(bytes) : sha256(bytes)); }
export const ofValue = (value, host) => ofBytes(encode(value), host);
// For a large file in pieces: f = begin(); f.add(bytes); …; f.end() → fingerprint
export function begin() { const s = stream(); return { add(b) { s.add(b); return this; }, end: () => 'sha-256:' + toHex(s.end()) }; }

export function read(text) {
  const m = typeof text === 'string' && FORM.exec(text);
  if (!m) fail('fingerprint.text', `not a fingerprint: ${show(text)}`);
  const name = NAMES.get(bare(m[1]));
  if (name && name !== m[1]) fail('fingerprint.text', `the method ${m[1]} is written ${name}`);
  if (name && m[2].length !== DIGITS[name]) fail('fingerprint.text', `${name} has ${DIGITS[name]} hex digits, not ${m[2].length}`);
  return `${m[1]}:${m[2].toLowerCase()}`;
}
// What stands for a fingerprint inside the byte form of a value (SPEC §7): the bytes alone for sha-256, else the method and the bytes.
export function pack(text) {
  const [name, hex] = read(text).split(':');
  return name === 'sha-256' ? [fromHex(hex)] : [name, fromHex(hex)];
}
export function unpack(name, b) {
  if (name === 'sha-256') fail('value.not-canonical', 'sha-256 is written without its name');
  return read(`${name === null ? 'sha-256' : name}:${toHex(b)}`);
}
// true or false; an unknown method is an error, never "false".
export function matches(bytes, text, host) {
  const want = read(text), name = want.split(':')[0];
  if (name !== 'sha-256') fail('fingerprint.unknown-algorithm', `unknown method ${show(name)}`);
  return ofBytes(bytes, host) === want;
}
