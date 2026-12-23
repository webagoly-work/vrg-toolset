// The computer dies at every single moment, and once more at every moment of the repair. The world is never touched twice unseen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { open } from '../core/index.mjs';
import { host } from '../host/node.mjs';
import { Computer, counter } from './lib.mjs';

const N = 3;
// Writes line 1, 2, 3 into the world. `sets` can be repeated (it puts line k at place k); `adds` cannot (it adds a line at the end).
const kinds = (c, world) => {
  const step = act => async ({ step: k }) => { await c.moment(); act(k); await c.moment(); return k + 1 === N ? { done: 'all' } : { next: k + 1 }; };
  return { sets: { repeatable: true, step: step(k => { world.sets[k] = k; world.runs++; }) }, adds: { repeatable: false, step: step(k => world.adds.push(k)) } };
};
// One life: open, add what is missing, answer questions by looking at the world, run to the end or die.
async function live(c, world, ID, n) {
  c.life(n);
  const work = (async () => {
    const e = await c.open(kinds(c, world), { atOnce: 1 });
    for (const t of e.questions()) {
      world.asked++;
      const k = t.unsure.step, ran = world.adds.length > k;
      await e.answer(t.id, ran ? 'ran' : 'again', ran ? (k + 1 === N ? { done: 'all' } : { next: k + 1 }) : undefined);
    }
    for (const kind of ['sets', 'adds']) if (!e.list().some(t => t.id.text === ID[kind])) await e.add({ kind, id: ID[kind] });
    await e.wake(); await e.idle();
    return e;
  })();
  return Promise.race([work, c.dead]);
}
const { id } = await import('../../matter/core/index.mjs');
const ID = { sets: id.derive('test', 'sets'), adds: id.derive('test', 'adds') };
const right = (e, world, label) => {
  assert.deepEqual([world.sets, world.adds], [[0, 1, 2], [0, 1, 2]], label);
  assert.deepEqual(e.list().map(t => [t.kind, t.state, t.result, t.unsure]), [['sets', 'done', 'all', null], ['adds', 'done', 'all', null]], label);
};
test('dying at every moment, then at every moment of the life after it', async t => {
  const fresh = () => ({ sets: [], adds: [], runs: 0, asked: 0 });
  const c0 = new Computer(), w0 = fresh(); right(await live(c0, w0, ID), w0, 'no crash');
  const moments = c0.moments; let lives = 0, asked = 0;
  assert.ok(moments > 30, `${moments} moments`); assert.deepEqual([w0.runs, w0.asked], [N, 0]);
  for (let i = 1; i <= moments; i++) for (let j = 1; ; j++) {
    const c = new Computer(), w = fresh();
    assert.equal(await live(c, w, ID, i), 'dead');
    const second = await live(c, w, ID, j); lives++;
    if (second !== 'dead') { right(second, w, `died at ${i}`); break; }        // j went past the end of the second life
    right(await live(c, w, ID), w, `died at ${i}, then at ${j}`); asked += w.asked;
    assert.ok(w.runs <= N + 2, 'a repeatable step runs again at most once for each crash');
  }
  t.diagnostic(`${moments} moments, ${lives} pairs of lives, ${asked} questions`);
  assert.ok(lives > 500 && asked > 100, `${lives} lives, ${asked} questions`);
});
test('a step that may have run is not run again by itself, whatever is asked, until a person answers', async () => {
  const c = new Computer(), w = { sets: [], adds: [], asked: 0, runs: 0 };
  c.life(8); assert.equal(await Promise.race([(async () => { const e = await c.open(kinds(c, w)); await e.add({ kind: 'adds', id: ID.adds }); await e.wake(); await e.idle(); })(), c.dead]), 'dead');
  assert.deepEqual(w.adds, [0]);
  c.life(); let e = await c.open({ ...kinds(c, w), adds: { ...kinds(c, w).adds, repeatable: true } });   // even when the new program says it is repeatable
  assert.equal(e.task(ID.adds).state, 'paused'); assert.equal(e.questions().length, 1);
  await e.wake(); await assert.rejects(e.resume(ID.adds), x => x.code === 'task.question');
  await e.stop(ID.adds); e = await c.open(kinds(c, w)); await assert.rejects(e.resume(ID.adds), x => x.code === 'task.question');
  assert.deepEqual(w.adds, [0]);
  await e.answer(ID.adds, 'ran', { next: 1 }); await e.wake(); await e.idle(); assert.deepEqual(w.adds, [0, 1, 2]);
  await assert.rejects(e.answer(ID.adds, 'again'), x => x.code === 'task.no-question');
});
test('a step that failed halfway asks too, unless it is repeatable', async () => {
  const c = new Computer(), k = repeatable => ({ repeatable, step() { throw new Error('cable out'); } }), e = await c.open({ safe: k(true), once: k(false) });
  const a = await e.add({ kind: 'safe' }), b = await e.add({ kind: 'once' }); await e.wake(); await e.idle();
  assert.deepEqual([e.task(a.id).state, e.task(b.id).state], ['failed', 'failed']);
  assert.equal((await e.resume(a.id)).state, 'waiting'); await assert.rejects(e.resume(b.id), x => x.code === 'task.question');
  assert.equal((await e.answer(b.id, 'again')).state, 'waiting');
});
test('a wish to pause or stop outlives a crash', async () => {
  for (const [ask, state] of [['pause', 'paused'], ['stop', 'stopped']]) {
    const c = new Computer(), e = await c.open({ count: counter(true, [], () => new Promise(() => {})) }), t = await e.add({ kind: 'count', input: { n: 2 } });
    await e.wake(); await e[ask](t.id);
    assert.equal((await c.open({ count: counter() })).task(t.id).state, state);
  }
});
test('a real process killed in the middle of a step, with real files', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-doing-'));
  try {
    const p = spawn(process.execPath, [fileURLToPath(new URL('killed.mjs', import.meta.url)), folder], { stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((ok, no) => { p.stdout.once('data', ok); p.once('exit', () => no(new Error('ended too early'))); });
    const gone = new Promise(r => p.once('exit', r)); p.kill('SIGKILL'); await gone;
    const e = await open(host(folder), { count: counter(), once: counter(false) }), [a, b] = e.list();
    assert.deepEqual([a.state, a.checkpoint, b.state, b.checkpoint, b.unsure.step], ['waiting', 2, 'paused', 2, 2]);
    await e.answer(b.id, 'again'); await e.wake(); await e.idle();
    assert.deepEqual(e.list().map(t => t.result), [5, 5]); assert.deepEqual(e.unread, []);
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
});
