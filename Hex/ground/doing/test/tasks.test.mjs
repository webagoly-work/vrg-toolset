import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS } from '../core/index.mjs';
import { allow } from '../core/task.mjs';
import { Computer, code, counter, door, turnOver } from './lib.mjs';

const make = async (kinds, limits, c = new Computer()) => ({ c, e: await c.open(kinds, limits) });

test('a task runs to its end and its record says so', async () => {
  const { c, e } = await make({ count: counter() });
  const t = await e.add({ kind: 'count', input: { n: 3 } });
  assert.equal(t.state, 'waiting');
  assert.deepEqual(await e.wake(), [t.id.text]); await e.idle();
  const d = e.task(t.id);
  assert.deepEqual([d.state, d.step, d.result, d.checkpoint], ['done', 3, 3, 2]);
  assert.match(c.disk.get(`task-${t.id.text}`), /"format": "hex-task"/);
  assert.equal((await c.open({})).task(t.id).result, 3, 'readable by a program that does not know the kind');
});
test('only the listed steps between states are allowed', async () => {
  for (const a of Object.keys(STEPS)) for (const b of Object.keys(STEPS)) if (a !== b) {
    if (STEPS[a].includes(b)) allow(a, b); else assert.throws(() => allow(a, b), code('task.step'));
  }
  const { e } = await make({ count: counter() }), t = await e.add({ kind: 'count', input: { n: 1 } });
  await e.wake(); await e.idle();
  for (const f of ['pause', 'stop', 'resume']) await assert.rejects(e[f](t.id), code('task.step'), f);
});
test('refused: unknown kind, a kind that does not say if it is repeatable, bad fields, the same ID twice', async () => {
  const { c, e } = await make({ count: counter() });
  await assert.rejects(e.add({ kind: 'other' }), code('kind.unknown'));
  await assert.rejects(c.open({ x: { step() {} } }), code('kind.declare'));
  for (const bad of [{ priority: 1.5 }, { needs: { memory: -1 } }, { needs: { power: 'sun' } }, { needs: { disk: 1 } }, { after: 'x' }]) await assert.rejects(e.add({ kind: 'count', ...bad }), code('argument'));
  await assert.rejects(e.add({ kind: 'count', input: 0.5 }), code('number.float'));
  const t = await e.add({ kind: 'count', input: { n: 1 } });
  await assert.rejects(e.add({ kind: 'count', id: t.id }), code('task.exists'));
  await assert.rejects(c.open({}, { atOnce: 0 }), code('argument'));
  assert.equal(c.disk.size, 1);
});
test('higher priority first, then the order they were added; never more at once than the limit', async () => {
  const order = []; let now = 0, most = 0;
  const kind = { repeatable: true, async step({ input }) { order.push(input); most = Math.max(most, ++now); await turnOver(); now--; return { done: null }; } };
  const { e } = await make({ k: kind }, { atOnce: 2 });
  for (const [input, priority] of [['a', 0], ['b', 0], ['low', -1], ['high', 5], ['c', 0]]) await e.add({ kind: 'k', input, priority });
  await e.wake(); await e.idle();
  assert.deepEqual(order, ['high', 'a', 'b', 'c', 'low']); assert.equal(most, 2);
});
test('a task waits for the ones it depends on; a cycle and an unknown ID are refused', async () => {
  const order = [], kind = { repeatable: true, step({ input }) { order.push(input); return { done: null }; } };
  const { e } = await make({ k: kind });
  const a = await e.add({ kind: 'k', input: 'a' }), b = await e.add({ kind: 'k', input: 'b', after: [a.id] }), c = await e.add({ kind: 'k', input: 'c', after: [b.id], priority: 9 });
  await assert.rejects(e.waitFor(a.id, [c.id]), code('task.cycle'));
  await assert.rejects(e.waitFor(a.id, [a.id]), code('task.cycle'));
  await assert.rejects(e.add({ kind: 'k', after: ['K7QM-4TZ9-P2RX-8HVN-3WBD'] }));
  assert.deepEqual(await e.why(c.id), [{ code: 'after.open', id: b.id.text }]);
  await e.wake(); await e.idle();
  assert.deepEqual(order, ['a', 'b', 'c']);
});
test('behind a failed task the others wait, and go on when it is resumed', async () => {
  let broken = true;
  const kind = { repeatable: true, step() { if (broken) throw new Error('no paper \ud800'); return { done: 1 }; } };
  const { e } = await make({ k: kind, count: counter() }), a = await e.add({ kind: 'k' }), b = await e.add({ kind: 'count', input: { n: 1 }, after: [a.id] });
  await e.wake(); await e.idle();
  assert.deepEqual({ ...e.task(a.id).error }, { code: 'step.error', detail: 'no paper ?' });
  assert.deepEqual(await e.why(b.id), [{ code: 'after.failed', id: a.id.text }]);
  broken = false; await e.resume(a.id); await e.wake(); await e.idle();
  assert.equal(e.task(b.id).state, 'done'); assert.equal(e.task(a.id).error, null);
});
test('pause and stop take hold at the end of the step; resume goes on from the checkpoint', async () => {
  for (const [ask, state] of [['pause', 'paused'], ['stop', 'stopped']]) {
    const seen = [], doors = [door(), door(), door()];
    const { e } = await make({ count: counter(true, seen, () => doors[seen.length - 1].p) }), t = await e.add({ kind: 'count', input: { n: 3 } });
    await e.wake(); await turnOver();
    assert.equal((await e[ask](t.id)).state, 'running');
    doors.forEach(d => d.open()); await e.idle();
    assert.deepEqual([e.task(t.id).state, e.task(t.id).checkpoint, seen], [state, 1, [0]]);
    assert.deepEqual(await e.wake(), []);
    await e.resume(t.id); await e.wake(); await e.idle();
    assert.deepEqual([e.task(t.id).result, seen], [3, [0, 1, 2]]);
  }
});
test('close lets the step end and puts the task back in the queue', async () => {
  const c = new Computer(), d = door(), e = await c.open({ count: counter(true, [], () => d.p) }), t = await e.add({ kind: 'count', input: { n: 3 } });
  await e.wake(); const closed = e.close(); d.open(); await closed;
  assert.deepEqual([e.task(t.id).state, e.task(t.id).checkpoint], ['waiting', 1]);
  await assert.rejects(e.wake(), code('closed'));
  const f = await c.open({ count: counter() }); await f.wake(); await f.idle(); assert.equal(f.task(t.id).result, 3);
});
test('a step that returns nonsense fails; what it was given cannot be changed', async () => {
  const kinds = { none: { repeatable: true, step() {} }, both: { repeatable: true, step: () => ({ next: 1, done: 1 }) }, fraction: { repeatable: true, step: () => ({ done: 0.1 }) }, spoil: { repeatable: true, step({ input }) { input.n = 9; return { done: null }; } } };
  const { e } = await make(kinds);
  for (const k of ['none', 'both', 'fraction']) { const t = await e.add({ kind: k }); await e.wake(); await e.idle(); assert.equal(e.task(t.id).error.code, 'step.result', k); }
  const t = await e.add({ kind: 'spoil', input: { n: 1 } }); await e.wake(); await e.idle(); assert.equal(e.task(t.id).input.n, 1);
});
test('records it cannot read are reported and left alone', async () => {
  const c = new Computer(), e = await c.open({ count: counter() }), t = await e.add({ kind: 'count', input: { n: 1 } }), key = `task-${t.id.text}`, good = c.disk.get(key);
  for (const [text, why] of [[good.replace('"version": 1', '"version": 2'), 'record.format'], [good.replace('"waiting"', '"asleep"'), 'record.broken'], [good.slice(0, 40), 'plain.text']]) {
    c.disk.set(key, text);
    const f = await c.open({ count: counter() });
    assert.deepEqual(f.unread.map(u => u.code), [why]); await assert.rejects(f.add({ kind: 'count', id: t.id }), code('task.exists'));
    await f.wake(); await f.idle(); assert.equal(c.disk.get(key), text);
  }
  c.disk.set(key, good.replace('"wanted": null', '"wanted": null,\n  "colour": "red"'));                // a field from a later program is kept
  const f = await c.open({ count: counter() }); await f.wake(); await f.idle(); assert.match(c.disk.get(key), /"done"[^]*|"colour"/); assert.match(c.disk.get(key), /"colour": "red"/);
});
test('when saving fails nothing more is started, and opening again goes on', async () => {
  const c = new Computer(), h = c.host(), put = h.put, { open } = await import('../core/index.mjs'); let full = false;
  h.put = async (k, t) => { if (full) throw new Error('disk full'); return put(k, t); };
  const e = await open(h, { count: { repeatable: true, step({ checkpoint }) { if (checkpoint === 2) full = true; return checkpoint === 4 ? { done: 5 } : { next: (checkpoint || 0) + 1 }; } } });
  const t = await e.add({ kind: 'count' }), u = await e.add({ kind: 'count' });
  await e.wake(); await assert.rejects(e.idle(), code('store.failed')); await assert.rejects(e.wake(), code('store.failed'));
  full = false; const f = await c.open({ count: counter() }); assert.ok(f.task(t.id).checkpoint <= 2);
  assert.equal(f.task(u.id).state, 'waiting');
});
test('limits: battery, mains and memory hold back new tasks and say why', async () => {
  const { c, e } = await make({ count: counter() }), add = needs => e.add({ kind: 'count', input: { n: 1 }, needs });
  const usual = await add({}), any = await add({ power: 'any' }), mains = await add({ power: 'mains' }), big = await add({ memory: 1e9 });
  const why = async t => (await e.why(t.id)).map(x => x.code);
  c.reading = { power: 'battery', battery: 19, memory: 1.1e9 };
  assert.deepEqual([await why(usual), await why(any), await why(mains), await why(big)], [['power.battery-low'], [], ['power.not-on-mains'], ['power.battery-low', 'memory.low']]);
  assert.deepEqual(await e.wake(), [any.id.text]); await e.idle();
  c.reading = { power: 'battery', battery: 20, memory: null };
  assert.deepEqual(await why(big), ['memory.unknown']); assert.deepEqual(await e.wake(), [usual.id.text]); await e.idle();
  c.reading = 'nonsense'; assert.deepEqual(await why(mains), ['power.unknown']);
  c.host().budget = null; c.reading = { power: 'mains', battery: 3, memory: 1.2e9 };
  await e.wake(); await e.idle(); assert.deepEqual([e.task(mains.id).state, e.task(big.id).state], ['done', 'done']);
});
test('a cycle already in the store is named and starts nothing', async () => {
  const { c, e } = await make({ count: counter() }), a = await e.add({ kind: 'count', input: { n: 1 } }), b = await e.add({ kind: 'count', input: { n: 1 }, after: [a.id] }), key = `task-${a.id.text}`;
  c.disk.set(key, c.disk.get(key).replace('"after": []', `"after": [{"$id": "${b.id.text}"}]`));
  const f = await c.open({ count: counter() }); assert.deepEqual(await f.wake(), []); assert.deepEqual((await f.why(a.id)).map(x => x.code), ['after.open', 'task.cycle']);
});
test('anything asked at any moment, with crashes: no state is wrong and every task ends when all is let go', async () => {
  let x = 7; const rnd = n => (x = (x * 48271) % 2147483647) % n;
  for (let round = 0; round < 60; round++) {
    const c = new Computer(); let most = 0, now = 0;
    const kinds = { k: { repeatable: v => v.step % 2 === 0, async step({ step, input }) { most = Math.max(most, ++now); try { for (let i = rnd(3); i > 0; i--) await turnOver(); if (rnd(12) === 0) throw new Error('no'); return step + 1 >= input ? { done: step } : { next: step }; } finally { now--; } } } };
    let e = await c.open(kinds);
    for (let i = 0; i < 40; i++) {
      const all = e.list(), t = all[rnd(all.length || 1)], quiet = f => f.catch(err => { if (!['task.step', 'task.question', 'task.no-question', 'task.cycle'].includes(err.code)) throw err; });
      switch (rnd(9)) {
        case 0: case 1: await e.add({ kind: 'k', input: 1 + rnd(4), priority: rnd(3), after: t ? [t.id] : [] }); break;
        case 2: if (t) await quiet(e.pause(t.id)); break;
        case 3: if (t) await quiet(e.stop(t.id)); break;
        case 4: if (t) await quiet(e.resume(t.id)); break;
        case 5: if (t) await quiet(e.answer(t.id, 'again')); break;
        case 6: if (t) await quiet(e.waitFor(t.id, [all[rnd(all.length)].id])); break;
        case 7: if (rnd(3) === 0) { c.life(1); await turnOver(); await turnOver(); await turnOver(); await turnOver(); c.life(); now = 0; e = await c.open(kinds); assert.equal(e.running().length, 0); assert.deepEqual(e.unread, []); } break;
        default: await e.wake(); await turnOver();
      }
      assert.ok(e.running().length <= 2);
      for (const y of e.list()) { assert.ok(!(y.state === 'waiting' && y.unsure)); assert.ok(!(y.wanted && y.state !== 'running')); if (y.state === 'running' || y.state === 'done') assert.ok(y.after.every(a => e.task(a).state === 'done')); }
    }
    for (let i = 0; i < 200 && e.list().some(t => t.state !== 'done'); i++) {
      for (const t of e.list()) if (['paused', 'stopped', 'failed'].includes(t.state)) await (t.unsure ? e.answer(t.id, 'again') : e.resume(t.id));
      await e.wake(); await e.idle();
    }
    assert.ok(e.list().every(t => t.state === 'done'), `round ${round}`); assert.ok(most <= 2);
  }
});
test('2,000 waiting tasks in one long chain are no burden', async () => {
  const { e } = await make({ count: counter() }); let last = [];
  for (let i = 0; i < 2000; i++) last = [(await e.add({ kind: 'count', input: { n: 1 }, after: last })).id];
  await e.wake(); await e.idle(); assert.equal(e.list('done').length, 2000);
});
test('memory promised to running tasks is not promised twice', async () => {
  const d = door(), { c, e } = await make({ count: counter(true, [], () => d.p) }); c.reading.memory = 1.7e9;
  const [a, b] = [await e.add({ kind: 'count', input: { n: 1 }, needs: { memory: 1e9 } }), await e.add({ kind: 'count', input: { n: 1 }, needs: { memory: 1e9 } })];
  assert.deepEqual(await e.wake(), [a.id.text]); assert.deepEqual(await e.why(b.id), [{ code: 'memory.low' }]);
  d.open(); await e.idle(); assert.equal(e.task(b.id).state, 'done');
});
