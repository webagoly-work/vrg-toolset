// Everything layer 6 needs from below. The first three are layer 1's own needs; `list` and `put` will come from layer 2, `budget` from layer 0.
import { fail } from './error.mjs';

export const NEEDS = {
  randomBytes: 'randomBytes(n) → n unpredictable bytes (as in layer 1)',
  now: 'now() → whole milliseconds since 1970 UTC; it may be wrong (as in layer 1)',
  zoneOffset: 'zoneOffset(zone, seconds) → seconds ahead of UTC (as in layer 1)',
  list: 'list() → every saved record as [key, text], in any order; may be a promise',
  put: 'put(key, text) → saves one record, all of it or nothing; when it returns (or its promise is fulfilled) the record survives a power cut',
  budget: 'budget() → { power: "mains" | "battery" | "unknown", battery: 0 to 100 or null, memory: free bytes or null }; may be a promise',
};
export function check(host) {
  const missing = Object.keys(NEEDS).filter(k => typeof (host && host[k]) !== 'function');
  if (missing.length) fail('host.missing', `missing: ${missing.join(', ')}`);
  return host;
}
