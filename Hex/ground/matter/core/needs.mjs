// Everything layer 1 needs from below. Layer 0 will provide the same four; host/today.mjs does it for today's systems.
import { fail } from './error.mjs';

export const NEEDS = {
  randomBytes: { must: true, says: 'randomBytes(n) → n bytes nobody can predict, from the system\'s secure source', usedBy: 'id.make' },
  now: { must: true, says: 'now() → whole milliseconds since 1970-01-01T00:00:00Z, without leap seconds; it may be wrong', usedBy: 'time.now' },
  zoneOffset: { must: true, says: 'zoneOffset(zone, seconds) → how many seconds that IANA time zone is ahead of UTC at that moment; an error for an unknown name', usedBy: 'time.resolve, time.zonedAt, time.stillRight' },
  sha256: { must: false, says: 'sha256(bytes) → 32 bytes; only for speed', usedBy: 'fingerprint' },
};
// From the language itself: whole numbers of any size. Not Unicode's NFC and NFD: those are in unicode.mjs, so that no host can change them.

export function check(host) {
  const missing = Object.keys(NEEDS).filter(k => (NEEDS[k].must || (host && host[k] !== undefined)) && typeof (host && host[k]) !== 'function');
  if (missing.length) fail('host.missing', `missing: ${missing.join(', ')}`);
  return host;
}
