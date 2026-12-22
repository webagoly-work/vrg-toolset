import { fail, show } from './error.mjs';
import { need, toHex } from './bytes.mjs';
import { sha256, stream } from './sha256.mjs';
import { encode } from './value.mjs';

const KNOWN = { 'sha-256': 32 };                                                           // name in IANA's Named Information registry → bytes
const FORM = /^([a-z][a-z0-9-]*):((?:[0-9a-f]{2}){16,})$/;

// host.sha256, when there is one, is only a faster way to the same answer.
export function ofBytes(bytes, host) { need(bytes); return 'sha-256:' + toHex(host && host.sha256 ? host.sha256(bytes) : sha256(bytes)); }
export const ofValue = (value, host) => ofBytes(encode(value), host);
// For a large file in pieces: f = begin(); f.add(bytes); …; f.end() → fingerprint
export function begin() { const s = stream(); return { add(b) { s.add(b); return this; }, end: () => 'sha-256:' + toHex(s.end()) }; }

export function read(text) {
  const m = typeof text === 'string' && FORM.exec(text);
  if (!m || (Object.hasOwnProperty.call(KNOWN, m[1]) && m[2].length !== 2 * KNOWN[m[1]])) fail('fingerprint.text', `not a fingerprint: ${show(text)}`);
  return text;
}
// true or false; an unknown method is an error, never "false".
export function matches(bytes, text, host) {
  const name = read(text).split(':')[0];
  if (name !== 'sha-256') fail('fingerprint.unknown-algorithm', `unknown method ${show(name)}`);
  return ofBytes(bytes, host) === text;
}
