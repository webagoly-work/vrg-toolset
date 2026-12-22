// Runs vectors.json against the implementation. No Node and no browser calls, so the same file runs in both.
import { MatterError } from '../core/index.mjs';
import { calls } from '../calls.mjs';

// The host's time zones, replaced by the small tables in the vectors file.
export const hostOf = zones => ({
  now: () => 0,
  randomBytes: n => new Uint8Array(n),
  zoneOffset(zone, at) {
    if (!Object.prototype.hasOwnProperty.call(zones, zone)) throw new MatterError('time.zone', `unknown zone ${zone}`);
    const [first, ...changes] = zones[zone]; let o = first;
    for (const [from, next] of changes) if (at >= from) o = next;
    return o;
  },
});
const input = x => (x && typeof x === 'object' && x.repeat ? x.repeat[0].repeat(x.repeat[1]) : x);

// → { total, failed: [{ call, in, want, got }], answers }
export function runVectors(V) {
  if (V.format !== 'hex-matter-vectors' || V.version !== 1) throw new Error('not a hex-matter-vectors file, version 1');
  const table = calls(hostOf(V.zones)), failed = [], answers = [];
  for (const { call, cases } of V.groups) {
    for (const c of cases) {
      let got;
      try { got = table[call][1](...c.in.map(input)); } catch (e) { got = { error: e instanceof MatterError ? e.code : String(e.stack) }; }
      const want = 'error' in c ? { error: c.error } : c.out;
      answers.push(got);
      if (JSON.stringify(got) !== JSON.stringify(want)) failed.push({ call, in: JSON.stringify(c.in).slice(0, 200), want, got });
    }
  }
  return { total: answers.length, failed, answers };
}
