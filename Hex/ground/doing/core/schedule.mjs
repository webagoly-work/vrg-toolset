// When a task is due. A schedule saves how far it has got (`passed`), never the next moment: that is worked out each time from today's
// zone rules, so a change in the law about summer time needs no repair.
import { number, time, typed, Typed } from '../../matter/core/index.mjs';
import { DoingError, fail } from './error.mjs';
import { isMap, readRecord } from './task.mjs';

export const FORMAT = 'hex-schedule', VERSION = 1;
export const MISSED = ['one', 'skip'], GRACE = 300;                            // seconds
const instant = v => typed('instant', v instanceof Typed ? v.text : v), only = (r, ...keys) => Object.keys(r).sort().join() === keys.sort().join();
export const before = (a, b) => time.compareInstants(a.text, b.text) < 0;
export const later = (at, seconds) => instant(time.addSeconds(at.text, seconds));

export function rule(host, r) {
  const bad = () => fail('schedule.rule', 'not a rule for a schedule');
  if (!isMap(r)) bad();
  if (only(r, 'once')) return { once: instant(r.once) };
  if (only(r, 'every', 'from') && Number.isSafeInteger(r.every) && r.every > 0) return { every: r.every, from: instant(r.from) };
  if (only(r, 'daily', 'zone') && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.daily)) { host.zoneOffset(time.zone(r.zone), 0); return { daily: r.daily, zone: r.zone }; }
  return bad();
}

const dayIn = (host, at, zone) => time.zonedAt(host, at.text, zone).slice(0, 10);
// Clock put forward over the time: later by as much as was skipped (02:30 → 03:30). Clock put back: the first of the two.
function onDay(host, r, day) {
  const text = `${day}T${r.daily}:00`;
  try { return instant(time.instantOf(time.resolve(host, text, r.zone))); } catch (e) {
    if (e.code !== 'time.gap' && e.code !== 'time.overlap') throw e;
    return instant(time.instantOf(time.resolve(host, text, r.zone, e.code === 'time.gap' ? 'later' : 'earlier')));
  }
}
const turns = (r, at) => number.divide(time.secondsBetween(r.from.text, at.text), r.every, '1', 'floor');
const turn = (r, n) => instant(time.addSeconds(r.from.text, number.multiply(n, r.every)));

// The first due moment later than `at`, or null.
export function next(host, r, at) {
  if (r.once) return before(at, r.once) ? r.once : null;
  if (r.every) return before(at, r.from) ? r.from : turn(r, number.add(turns(r, at), 1));
  for (let day = time.addDays(dayIn(host, at, r.zone), -1); ; day = time.addDays(day, 1)) { const t = onDay(host, r, day); if (before(at, t)) return t; }
}
// Of the due moments from `first` to `now`: the last one, and how many there were.
export function latest(host, r, first, now) {
  if (r.once) return { due: first, covers: 1 };
  if (r.every) { const n = turns(r, now); return { due: turn(r, n), covers: Number(number.write(number.subtract(n, turns(r, first)))) + 1 }; }
  let day = time.addDays(dayIn(host, now, r.zone), 1), t = onDay(host, r, day);
  while (before(now, t)) { day = time.addDays(day, -1); t = onDay(host, r, day); }
  return { due: t, covers: Math.max(1, time.daysBetween(dayIn(host, first, r.zone), dayIn(host, t, r.zone)) + 1) };
}

const is = (v, kind) => v instanceof Typed && v.kind === kind;
export function read(host, text) {
  const s = readRecord(text, FORMAT, VERSION, {
    id: v => is(v, 'id'), kind: v => typeof v === 'string' && v !== '', input: v => v !== undefined, priority: Number.isSafeInteger,
    needs: v => isMap(v) && ['any', 'normal', 'mains'].includes(v.power) && Number.isSafeInteger(v.memory) && v.memory >= 0,
    rule: isMap, missed: v => MISSED.includes(v), grace: v => Number.isSafeInteger(v) && v >= 0, on: v => typeof v === 'boolean',
    passed: v => is(v, 'instant'), last: v => v === null || is(v, 'id'), skipped: v => Number.isSafeInteger(v) && v >= 0, made: v => is(v, 'instant'),
  });
  try { rule(host, s.rule); } catch (e) { throw new DoingError('record.broken', `the field rule: ${e.message}`); }
  return s;
}
