import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { createBridge, PHONE } from '../ui/bridge.mjs';

// two pages of one feature, played by hand
async function pair(t) {
  let hello;
  globalThis.addEventListener = (name, f) => { hello = f; };
  const calls = [], codes = [], ports = [];
  let stale = 0;
  const bridge = createBridge({ look: () => ({}), onFocus() {}, onKey() {}, onSaveFail: c => codes.push(c), onStale: () => { stale++; },
    call: async (name, arg) => { calls.push([name, arg]); return { ok: true, value: null }; } });
  const page = key => {
    const got = [], frame = { contentWindow: { postMessage(m, origin, [port]) { page.port = port; got.push(m); } } };
    bridge.add({ id: 'notes', name: 'N', documents: { note: 3 }, connectors: ['mail'] }, frame, key);
    hello({ data: { hex: 'hello' }, source: frame.contentWindow, origin: 'hex-app://notes' });
    const port = page.port; ports.push(port);
    port.onmessage = e => got.push(e.data);
    return { got, say: async m => { port.postMessage(m); await wait(20); } };
  };
  t.after(() => ports.forEach(p => p.close()));
  return { bridge, desk: page(undefined), phone: page(PHONE), calls, codes, stale: () => stale };
}
const save = text => ({ ask: 1, what: 'write', args: { name: 'note', data: text } });

test('bridge: both copies listen, so each hears what the other saved, and only that one', async t => {
  const { desk, phone, codes, stale } = await pair(t);
  assert.equal(desk.got[0].device, 'desktop'); assert.equal(phone.got[0].device, 'phone');
  await desk.say({ watch: 'note' }); await phone.say({ watch: 'note' });
  await phone.say(save('from the phone'));
  assert.deepEqual(desk.got.at(-1), { changed: 'note', value: { version: 3, data: 'from the phone' } });
  assert.deepEqual(phone.got.at(-1), { answer: 1, ok: true, value: null });
  await desk.say(save('from the desk'));
  assert.equal(phone.got.at(-1).value.data, 'from the desk');
  assert.deepEqual([codes, stale()], [[], 0]);
});
test('bridge: the phone may not save under a desktop copy that does not listen; the phone page is loaded again instead', async t => {
  const { desk, phone, calls, codes, stale } = await pair(t);
  await phone.say(save('old'));
  assert.deepEqual(phone.got.at(-1), { answer: 1, ok: false, code: 'mirror' });
  assert.deepEqual([calls, codes, stale()], [[], ['mirror'], 0]);
  await desk.say(save('new'));
  assert.equal(calls.length, 1); assert.equal(stale(), 1);
});
test('bridge: news of a connector reaches only a page that asked, and only for a connector its manifest names', async t => {
  const { bridge, desk, phone } = await pair(t), before = [desk.got.length, phone.got.length];
  await desk.say({ listen: 'mail' }); await desk.say({ listen: 'bank' });
  bridge.connector('mail', { n: 1 }); bridge.connector('bank', { n: 2 }); await wait(20);
  assert.deepEqual(desk.got.slice(before[0]), [{ news: 'mail', data: { n: 1 } }]); assert.equal(phone.got.length, before[1]);
});
