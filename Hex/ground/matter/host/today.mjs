// What layer 1 needs, taken from today's systems: Node, Electron, a browser or an Android WebView. All offer the same three.
import { fail } from '../core/error.mjs';

const formats = new Map();
function format(zone) {
  if (!formats.has(zone)) {
    let f; try { f = new Intl.DateTimeFormat('en-US', { timeZone: zone, calendar: 'iso8601', numberingSystem: 'latn', hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch { fail('time.zone', `unknown time zone ${JSON.stringify(zone)}`); }
    // Intl takes any capitals; the text form does not, or one zone would have several names.
    const own = f.resolvedOptions().timeZone;
    if (own !== zone && own.toLowerCase() === zone.toLowerCase()) fail('time.zone', `unknown time zone ${JSON.stringify(zone)}; did you mean ${own}?`);
    formats.set(zone, f);
  }
  return formats.get(zone);
}

export default Object.freeze({
  randomBytes(n) { const c = globalThis.crypto; return c && c.getRandomValues ? c.getRandomValues(new Uint8Array(n)) : fail('host.random', 'no secure random source'); },
  now: () => Date.now(),
  zoneOffset(zone, seconds) {
    const p = {}; for (const x of format(zone).formatToParts(new Date(seconds * 1000))) p[x.type] = x.value;
    const y = /^B/.test(p.era) ? 1 - p.year : +p.year, d = new Date(0);
    d.setUTCFullYear(y, p.month - 1, +p.day); d.setUTCHours(+p.hour, +p.minute, +p.second);
    return d.getTime() / 1000 - seconds;
  },
});
