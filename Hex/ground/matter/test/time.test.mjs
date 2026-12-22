import test from 'node:test';
import assert from 'node:assert/strict';
import { time as T, needs } from '../core/index.mjs';
import host from '../host/today.mjs';
import * as R from './random.mjs';

test('every day from year 0000 to 9999 agrees with Date', () => {
  const d = new Date(0); d.setUTCFullYear(0, 0, 1); let day = '0000-01-01', ms = d.getTime(), n = 0;
  for (; day !== '9999-12-31'; ms += 86400000 * 7, n += 7) {                                // every 7th day in full, the others by counting
    const want = new Date(ms).toISOString().slice(0, 10); if (T.addDays('0000-01-01', n) !== want) assert.fail(`${n}: ${want}`);
    if (ms > Date.UTC(9999, 11, 24)) break;
  }
  assert.equal(T.daysBetween('0000-01-01', '9999-12-31'), 3652424);
});
test('days, weekdays and instants agree with Date', () => {
  const r = R.rng(11);
  for (let i = 0; i < 20000; i++) {
    const a = R.date(r), n = r.below(4000) - 2000, d = new Date(a + 'T00:00:00Z'), w = new Date(d.getTime() + n * 86400000), y = w.getUTCFullYear();
    if (y >= 0 && y <= 9999) { const b = T.addDays(a, n); assert.equal(b, w.toISOString().slice(0, 10)); assert.equal(T.daysBetween(a, b), n); }
    assert.equal(T.weekday(a) % 7, d.getUTCDay());
    const ms = r.next() * 1000 - 2e12 + r.below(1000); assert.equal(Date.parse(T.instantFromMs(ms)), ms);
  }
});
test('real time zones, 1975 to 2037: there and back, and every answer is one the zone agrees with', () => {
  const r = R.rng(12), zones = ['Europe/Budapest', 'America/New_York', 'Australia/Lord_Howe', 'Asia/Kolkata', 'Pacific/Apia', 'America/St_Johns', 'Africa/Casablanca', 'Etc/UTC'], seen = { gap: 0, overlap: 0 };
  for (let i = 0; i < 6000; i++) {
    const zone = r.pick(zones), at = T.instantFromMs((157766400 + r.below(1987200000)) * 1000), z = T.zonedAt(host, at, zone), wall = z.slice(0, 19);
    assert.equal(T.instantOf(z), at); assert.ok(T.stillRight(host, z));
    const both = [T.resolve(host, wall, zone, 'earlier'), T.resolve(host, wall, zone, 'later')]; assert.ok(both.includes(z), z);
  }
  for (const zone of zones) for (let y = 1980; y < 2030; y += 7) for (let d = 0; d < 365; d++) {                       // the hours when clocks change
    const wall = T.addDays(`${y}-01-01`, d) + 'T02:15'; let only; try { only = T.resolve(host, wall, zone); } catch (e) { assert.match(e.code, /^time\.(gap|overlap)$/); only = null; seen[e.code.slice(5)]++; }
    if (only) { assert.equal(only.slice(0, 16), wall); continue; }
    const [a, b] = ['earlier', 'later'].map(c => T.resolve(host, wall, zone, c)); assert.equal(T.compareInstants(T.instantOf(a), T.instantOf(b)), -1); assert.ok(T.stillRight(host, a) && T.stillRight(host, b));
  }
  assert.ok(seen.gap > 10 && seen.overlap > 5, JSON.stringify(seen));
});
test('the host of today', () => {
  needs.check(host); assert.equal(T.doubts(T.now(host), { notBefore: '2026-12-22T00:00:00Z' }).length, 0); assert.equal(host.randomBytes(12).length, 12);
  assert.equal(host.zoneOffset('Europe/Budapest', 1782900000), 7200); assert.equal(host.zoneOffset('Asia/Kolkata', 0), 19800);
  for (const z of ['Europe/Budapset', 'europe/budapest', 'Mars/Base']) assert.throws(() => T.zonedAt(host, '2026-01-01T00:00:00Z', z), e => e.code === 'time.zone');
  assert.throws(() => T.now({ now: () => NaN }), e => e.code === 'host.clock'); assert.throws(() => needs.check({ now() {} }), e => e.code === 'host.missing'); assert.throws(() => needs.check({ ...host, sha256: 1 }), e => e.code === 'host.missing');
});
