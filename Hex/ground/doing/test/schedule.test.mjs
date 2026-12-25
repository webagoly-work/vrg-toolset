import test from 'node:test';
import assert from 'node:assert/strict';
import { typed } from '../../matter/core/index.mjs';
import * as S from '../core/schedule.mjs';
import { Computer, code, counter, door } from './lib.mjs';

const BP = 'Europe/Budapest', at = t => typed('instant', t);
const setup = async (rule, more = {}, c = new Computer()) => {
  const runs = [], kinds = { k: { repeatable: true, step({ due, covers }) { runs.push(covers === 1 ? due : `${due} x${covers}`); return { done: null }; } } };
  const e = await c.open(kinds), s = await e.addSchedule({ kind: 'k', rule, ...more });
  const go = async t => { c.at(t); await e.wake(); await e.idle(); return runs.splice(0); };
  return { c, e, s, go, runs, kinds };
};
test('once: at its moment, one time, also when the device was off then', async () => {
  const { e, s, go } = await setup({ once: '2026-12-23T10:00:00Z' });
  assert.equal(e.nextAt().text, '2026-12-23T10:00:00Z');
  assert.deepEqual(await go('2026-12-23T09:59:59Z'), []); assert.deepEqual(await go('2026-12-25T00:00:00Z'), ['2026-12-23T10:00:00Z']);
  assert.deepEqual(await go('2027-01-25T00:00:00Z'), []); assert.equal(e.schedule(s.id).on, false); assert.equal(e.nextAt(), null);
  await assert.rejects(e.addSchedule({ kind: 'k', rule: { once: '2026-01-01T00:00:00Z' } }), code('schedule.past'));
});
test('every N seconds, counted from a fixed moment, so it does not drift', async () => {
  const { go } = await setup({ every: 600, from: '2026-12-23T09:05:00Z' });
  assert.deepEqual(await go('2026-12-23T09:04:00Z'), []); assert.deepEqual(await go('2026-12-23T09:07:12Z'), ['2026-12-23T09:05:00Z']);
  assert.deepEqual(await go('2026-12-23T09:14:59Z'), []); assert.deepEqual(await go('2026-12-23T09:15:00Z'), ['2026-12-23T09:15:00Z']);
  assert.deepEqual(await go('2026-12-23T10:16:00Z'), ['2026-12-23T10:15:00Z x6']);
});
test('daily at a local time: missed runs become one, or are skipped', async () => {
  const one = await setup({ daily: '07:30', zone: BP });
  assert.deepEqual(await one.go('2026-12-24T06:30:00Z'), ['2026-12-24T06:30:00Z']);
  assert.deepEqual(await one.go('2026-12-28T12:00:00Z'), ['2026-12-28T06:30:00Z x4']);
  assert.equal(one.e.nextAt().text, '2026-12-29T06:30:00Z');
  const skip = await setup({ daily: '07:30', zone: BP }, { missed: 'skip' });
  assert.deepEqual(await skip.go('2026-12-24T06:34:00Z'), ['2026-12-24T06:30:00Z']);                   // within the grace of 5 minutes
  assert.deepEqual(await skip.go('2026-12-28T12:00:00Z'), []); assert.equal(skip.e.schedule(skip.s.id).skipped, 4);
  assert.deepEqual(await skip.go('2026-12-30T06:31:00Z'), ['2026-12-30T06:30:00Z']); assert.equal(skip.e.schedule(skip.s.id).skipped, 5);
});
test('daily over the clock changes: 02:30 runs once on every day', async () => {
  const c = new Computer(); c.at('2026-03-27T12:00:00Z');
  const spring = await setup({ daily: '02:30', zone: BP }, {}, c), out = [];
  for (let h = 0; h < 96; h++) out.push(...await spring.go(new Date(Date.parse('2026-03-27T12:00:00Z') + h * 1800e3 * 2).toISOString()));
  assert.deepEqual(out, ['2026-03-28T01:30:00Z', '2026-03-29T01:30:00Z', '2026-03-30T00:30:00Z', '2026-03-31T00:30:00Z']);  // 29th: 03:30 local, the hour was skipped
  const d = new Computer(); d.at('2026-10-24T12:00:00Z');
  const autumn = await setup({ daily: '02:30', zone: BP }, {}, d), fall = [];
  for (let h = 0; h < 72; h++) fall.push(...await autumn.go(new Date(Date.parse('2026-10-24T12:00:00Z') + h * 3600e3).toISOString()));
  assert.deepEqual(fall, ['2026-10-25T00:30:00Z', '2026-10-26T01:30:00Z', '2026-10-27T01:30:00Z']);       // 25th: the first of the two 02:30
});
test('a day that did not exist (Samoa, 2011-12-30) gives no second run; a year of days gives a year of runs', () => {
  const h = new Computer().host(), r = S.rule(h, { daily: '07:30', zone: 'Pacific/Apia' }), list = [];
  for (let t = at('2011-12-28T20:00:00Z'); list.length < 3;) { t = S.next(h, r, t); list.push(t.text); }
  assert.equal(new Set(list).size, 3);
  for (const zone of [BP, 'America/New_York', 'Australia/Lord_Howe']) {
    const q = S.rule(h, { daily: '02:15', zone }); let n = 0, t = at('2026-01-01T00:00:00Z'), last = t;
    while ((t = S.next(h, q, t)).text < '2027') { n++; assert.ok(S.before(last, t)); assert.deepEqual(S.latest(h, q, t, t), { due: t, covers: 1 }); last = t; }
    assert.equal(n, 365, zone);
  }
});
test('the clock is put right: back a little nothing runs twice; back from far ahead it goes on', async () => {
  const { c, e, s, go } = await setup({ daily: '07:30', zone: BP });
  assert.deepEqual(await go('2026-12-24T06:31:00Z'), ['2026-12-24T06:30:00Z']);
  assert.deepEqual(await go('2026-12-24T06:00:00Z'), []); assert.deepEqual(await go('2026-12-24T06:30:30Z'), []);
  assert.equal((await go('2099-01-01T12:00:00Z')).length, 1);
  assert.deepEqual(await go('2026-12-24T12:00:00Z'), []); assert.equal(e.schedule(s.id).passed.text, '2026-12-24T12:00:00Z');
  await go('2026-12-25T07:00:00Z'); assert.deepEqual(await go('2026-12-26T07:00:00Z'), ['2026-12-26T06:30:00Z']); assert.ok(c);
});
test('runs of one schedule do not overlap; those due meanwhile become one', async () => {
  const c = new Computer(), d = door(), e = await c.open({ count: counter(true, [], () => d.p) });
  await e.addSchedule({ kind: 'count', input: { n: 1 }, rule: { every: 60, from: '2026-12-23T09:00:00Z' } });
  c.at('2026-12-23T09:01:00Z'); assert.equal((await e.wake()).length, 1); assert.equal(e.nextAt(), null);
  c.at('2026-12-23T09:05:00Z'); assert.equal((await e.wake()).length, 0);
  d.open(); await e.idle(); assert.deepEqual(e.list().map(t => t.covers), [1, 4]);
});
test('switched off is not missed', async () => {
  const { e, s, go } = await setup({ every: 60, from: '2026-12-23T09:00:00Z' });
  await e.switchSchedule(s.id, false); assert.deepEqual(await go('2026-12-23T09:10:30Z'), []);
  await e.switchSchedule(s.id, true); assert.deepEqual(await go('2026-12-23T09:10:40Z'), []); assert.deepEqual(await go('2026-12-23T09:11:00Z'), ['2026-12-23T09:11:00Z']);
});
test('dying at every moment of a due run: no run is lost and none is made twice', async () => {
  for (let i = 1; ; i++) {
    const { c, kinds, runs } = await setup({ every: 3600, from: '2026-12-23T09:00:00Z' });
    c.at('2026-12-23T10:00:00Z'); c.life(i);
    const end = await Promise.race([(async () => { const e = await c.open(kinds); await e.wake(); await e.idle(); return 'end'; })(), c.dead]);
    c.life(); c.at('2026-12-23T11:00:00Z'); runs.length = 0;
    const e = await c.open(kinds); await e.wake(); await e.idle();
    const all = e.list(), covered = all.reduce((n, t) => n + t.covers, 0);
    assert.equal(covered, 2, `died at ${i}`); assert.ok(all.every(t => t.state === 'done')); assert.equal(new Set(all.map(t => t.due.text)).size, all.length);
    if (end === 'end') { assert.ok(i > 8); break; }
  }
});
test('rules that make no sense are refused', async () => {
  const { e } = await setup({ every: 60, from: '2026-12-23T09:00:00Z' });
  for (const rule of [null, {}, { every: 0, from: '2026-12-23T09:00:00Z' }, { every: 1.5, from: '2026-12-23T09:00:00Z' }, { daily: '24:00', zone: BP }, { daily: '7:30', zone: BP }, { once: '2027-01-01T00:00:00Z', every: 5 }]) await assert.rejects(e.addSchedule({ kind: 'k', rule }), code('schedule.rule'));
  await assert.rejects(e.addSchedule({ kind: 'k', rule: { daily: '07:30', zone: 'Europe/Budapestt' } }), code('time.zone'));
  await assert.rejects(e.addSchedule({ kind: 'k', rule: { daily: '07:30', zone: BP }, missed: 'all' }), code('argument'));
});
