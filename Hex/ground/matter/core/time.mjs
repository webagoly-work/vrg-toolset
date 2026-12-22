import { fail, show } from './error.mjs';
import * as N from './number.mjs';

// All times go in and come out as their text form. Inside: days, and nanoseconds since 1970-01-01T00:00:00Z as a BigInt.
const DAY = 86400, NS = 1000000000n, DAY_NS = 86400n * NS;
const isText = t => (typeof t === 'string' ? t : fail('argument', 'expected text'));
const pad = (n, w) => String(n).padStart(w, '0');
const div = Math.floor;

// ---- calendar: the Gregorian calendar, also before 1582 (ISO 8601-1)
const leap = y => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
export const daysInMonth = (y, m) => (m === 2 ? (leap(y) ? 29 : 28) : m === 4 || m === 6 || m === 9 || m === 11 ? 30 : 31);
// Counting years from 1 March puts the leap day last. An era is 400 years = 146097 days; 719468 days lie between 0000-03-01 and 1970-01-01.
function toDays(y, m, d) {
  if (m <= 2) { y--; m += 12; }
  const era = div(y / 400), yoe = y - era * 400, doy = div((153 * (m - 3) + 2) / 5) + d - 1;
  return era * 146097 + yoe * 365 + div(yoe / 4) - div(yoe / 100) + doy - 719468;
}
function fromDays(n) {
  n += 719468;
  const era = div(n / 146097), doe = n - era * 146097;
  const yoe = div((doe - div(doe / 1460) + div(doe / 36524) - div(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + div(yoe / 4) - div(yoe / 100)), mp = div((5 * doy + 2) / 153);
  const m = mp < 10 ? mp + 3 : mp - 9;
  return [yoe + era * 400 + (m <= 2 ? 1 : 0), m, doy - div((153 * mp + 2) / 5) + 1];
}
const FIRST = toDays(0, 1, 1), LAST = toDays(9999, 12, 31);
const dateText = n => { if (n < FIRST || n > LAST) fail('time.range', 'outside the years 0000 to 9999'); const [y, m, d] = fromDays(n); return `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`; };

const DATE = '([0-9]{4})-([0-9]{2})-([0-9]{2})', CLOCK = '([0-9]{2}):([0-9]{2}):([0-9]{2})(?:\\.([0-9]{1,9}))?', OFFSET = '([+-])([0-9]{2}):([0-9]{2})';
const R_DATE = new RegExp(`^${DATE}$`), R_INSTANT = new RegExp(`^${DATE}T${CLOCK}(?:Z|${OFFSET})$`);
const R_LOCAL = new RegExp(`^${DATE}T${CLOCK}$`), R_SHORT = new RegExp(`^${DATE}T[0-9]{2}:[0-9]{2}$`);
const R_ZONED = new RegExp(`^(${DATE}T${CLOCK})(${OFFSET})\\[([^\\]]*)\\]$`);
const R_ZONE = /^[A-Za-z._][A-Za-z._0-9+-]*(?:\/[A-Za-z._][A-Za-z._0-9+-]*)*$/;

function dayOf(m, i, code, text) {
  const y = +m[i], mo = +m[i + 1], d = +m[i + 2];
  if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) fail(code, `no such day: ${show(text)}`);
  return toDays(y, mo, d);
}
function clockOf(m, i, code, text) {
  const h = +m[i], mi = +m[i + 1], s = +m[i + 2];
  if (h < 24 && mi < 60 && s === 60) fail('time.leap-second', `leap second: ${show(text)}`);
  if (h > 23 || mi > 59 || s > 59) fail(code, `no such time of day: ${show(text)}`);
  return BigInt(h * 3600 + mi * 60 + s) * NS + BigInt((m[i + 3] || '').padEnd(9, '0'));
}
function offsetOf(m, i, code, text) {                                                      // in minutes
  if (m[i] === undefined) return 0;
  if (+m[i + 1] > 23 || +m[i + 2] > 59) fail(code, `no such offset: ${show(text)}`);
  return (m[i] === '-' ? -1 : 1) * (+m[i + 1] * 60 + +m[i + 2]);
}
const floorDiv = (a, b) => (a >= 0n ? a / b : -((-a + b - 1n) / b));
function wallText(ns) {                                                                    // ns on a clock face, without Z
  const day = floorDiv(ns, DAY_NS), rest = ns - day * DAY_NS, s = Number(rest / NS), f = rest % NS;
  return `${dateText(Number(day))}T${pad(div(s / 3600), 2)}:${pad(div(s / 60) % 60, 2)}:${pad(s % 60, 2)}` + (f ? '.' + pad(f, 9).replace(/0+$/, '') : '');
}

export function date(text) { const m = R_DATE.exec(isText(text)); if (!m) fail('time.date', `not a date: ${show(text)}`); dayOf(m, 1, 'time.date', text); return text; }
const days = text => dayOf(R_DATE.exec(date(text)), 1, 'time.date', text);
export function addDays(text, n) { if (!Number.isSafeInteger(n)) fail('argument', 'expected a whole number of days'); return dateText(days(text) + n); }
export const daysBetween = (a, b) => days(b) - days(a);
export const weekday = text => (days(text) + 3 - 7 * div((days(text) + 3) / 7)) + 1;       // 1 Monday to 7 Sunday; 1970-01-01 was a Thursday

function instantNs(text) {
  const m = R_INSTANT.exec(isText(text));
  if (!m) fail('time.instant', `not an instant: ${show(text)}`);
  return BigInt(dayOf(m, 1, 'time.instant', text)) * DAY_NS + clockOf(m, 4, 'time.instant', text) - BigInt(offsetOf(m, 8, 'time.instant', text) * 60) * NS;
}
const instantText = ns => wallText(ns) + 'Z';
export const instant = text => instantText(instantNs(text));                               // any offset in, Z out
export function instantFromMs(ms) { if (!Number.isSafeInteger(ms)) fail('argument', 'expected whole milliseconds'); return instantText(BigInt(ms) * 1000000n); }
export const secondsBetween = (a, b) => N.multiply(instantNs(b) - instantNs(a), '1e-9');
export function addSeconds(text, seconds) {
  const x = N.multiply(seconds, 1000000000n);
  if (!N.isWhole(x)) fail('time.instant', 'finer than a nanosecond');
  return instantText(instantNs(text) + x.c * 10n ** BigInt(x.e));
}
export const compareInstants = (a, b) => { const x = instantNs(a), y = instantNs(b); return x < y ? -1 : x > y ? 1 : 0; };

function localNs(text) {
  if (R_SHORT.test(isText(text))) text += ':00';
  const m = R_LOCAL.exec(text);
  if (!m) fail('time.local', `not a local time: ${show(text)}`);
  return BigInt(dayOf(m, 1, 'time.local', text)) * DAY_NS + clockOf(m, 4, 'time.local', text);
}
export const local = text => wallText(localNs(text));

// ---- time zones. The rules come from the system underneath: host.zoneOffset(zone, seconds since 1970) → seconds ahead of UTC.
export function zone(name) { return R_ZONE.test(isText(name)) && !name.split('/').some(p => p === '.' || p === '..') ? name : fail('time.zone', `not a zone name: ${show(name)}`); }
function hostOffset(host, name, ns) {
  const s = host.zoneOffset(zone(name), Number(floorDiv(ns, NS)));
  if (!Number.isSafeInteger(s) || Math.abs(s) >= DAY) fail('time.zone', `the system gave no offset for ${show(name)}`);
  if (s % 60) fail('time.offset', `${name} was ${s} seconds from UTC`);
  return BigInt(s) * NS;
}
const zonedText = (ns, off, name) => {
  const o = Number(off / NS) / 60, a = Math.abs(o);
  return `${wallText(ns + off)}${o < 0 ? '-' : '+'}${pad(div(a / 60), 2)}:${pad(a % 60, 2)}[${name}]`;
};
function readZoned(text) {
  const m = R_ZONED.exec(isText(text));
  if (!m) fail('time.zoned', `not a time in a zone: ${show(text)}`);
  const wall = localNs(m[1]), off = BigInt(offsetOf(m, 10, 'time.zoned', text) * 60) * NS;
  return { wall, off, zone: zone(m[13]) };
}
export const zoned = text => { const z = readZoned(text); return zonedText(z.wall - z.off, z.off, z.zone); };
export const instantOf = text => { const z = readZoned(text); return instantText(z.wall - z.off); };
export const zonedAt = (host, at, name) => { const ns = instantNs(at); return zonedText(ns, hostOffset(host, name, ns), name); };

// A clock-face time in a zone. choice: 'only' (the default: a gap or an overlap is an error), 'earlier' or 'later'.
export function resolve(host, text, name, choice = 'only') {
  if (!['only', 'earlier', 'later'].includes(choice)) fail('argument', 'choice is only, earlier or later');
  const wall = localNs(text), before = hostOffset(host, name, wall - DAY_NS), after = hostOffset(host, name, wall + DAY_NS);
  const fits = [...new Set([before, after])].filter(o => hostOffset(host, name, wall - o) === o).map(o => wall - o).sort((a, b) => (a < b ? -1 : 1));
  const at = ns => zonedText(ns, hostOffset(host, name, ns), name);
  if (fits.length === 1) return at(fits[0]);
  if (choice === 'only') fail(fits.length ? 'time.overlap' : 'time.gap', `${wallText(wall)} in ${name} ${fits.length ? 'happened twice' : 'was skipped'}`);
  const [early, late] = fits.length ? fits : [wall - after, wall - before];                // in a gap: moved back, or moved on, by its length
  return at(choice === 'earlier' ? early : late);
}
// Do today's zone rules still give the recorded offset? Laws change after an appointment is written down.
export function stillRight(host, text) { const z = readZoned(text); return hostOffset(host, z.zone, z.wall - z.off) === z.off; }

// ---- uncertain dates: a part of EDTF level 1 (ISO 8601-2:2019)
function partOf(text, whole) {
  const m = /^(?:([0-9]{4})(?:-([0-9]{2}|XX)(?:-([0-9]{2}|XX))?)?|([0-9]{3}X|[0-9]{2}XX))([?~%])?$/.exec(text);
  const bad = () => fail('time.when', `not an uncertain date: ${show(whole)}`);
  if (!m) bad();
  if (m[4]) { const lo = +m[4].replace(/X/g, '0'), hi = +m[4].replace(/X/g, '9'); return [toDays(lo, 1, 1), toDays(hi, 12, 31), m[5]]; }
  const y = +m[1], mo = m[2], d = m[3];
  if (mo === undefined || mo === 'XX') { if (d !== undefined && d !== 'XX') bad(); return [toDays(y, 1, 1), toDays(y, 12, 31), m[5]]; }
  if (+mo < 1 || +mo > 12) bad();
  if (d === undefined || d === 'XX') return [toDays(y, +mo, 1), toDays(y, +mo, daysInMonth(y, +mo)), m[5]];
  if (+d < 1 || +d > daysInMonth(y, +mo)) bad();
  return [toDays(y, +mo, +d), toDays(y, +mo, +d), m[5]];
}
// → { earliest, latest, approximate, uncertain }: the days the text covers as written; null at an open end.
export function bounds(text) {
  const parts = isText(text).split('/');
  if (parts.length > 2 || (parts.length === 2 && parts[0] === '..' && parts[1] === '..')) fail('time.when', `not an uncertain date: ${show(text)}`);
  const [a, b = a] = parts.map(p => (p === '..' && parts.length === 2 ? null : partOf(p, text)));
  if (a && b && a !== b && (a[0] > b[0] || a[1] > b[1])) fail('time.when', `the end is before the start: ${show(text)}`);
  const marks = (a && a[2] || '') + (b && b[2] || '');
  return { earliest: a && dateText(a[0]), latest: b && dateText(b[1]), approximate: /[~%]/.test(marks), uncertain: /[?%]/.test(marks) };
}
export const when = text => { bounds(text); return text; };

// ---- the clock, which may be wrong
export function now(host) {
  const ms = host.now();
  if (!Number.isSafeInteger(ms)) fail('host.clock', `the clock gave ${ms}`);
  return instantFromMs(ms);
}
// Reasons to doubt a clock reading. notBefore: a time already past for certain (the program's build date). last: the newest time already stored.
export function doubts(at, { notBefore, last, maxAhead = 400 * DAY } = {}) {
  const out = [];
  if (notBefore !== undefined && compareInstants(at, notBefore) < 0) out.push('before-build');
  if (last !== undefined && compareInstants(at, last) < 0) out.push('before-last');
  if (last !== undefined && N.compare(secondsBetween(last, at), maxAhead) > 0) out.push('far-ahead');
  return out;
}
