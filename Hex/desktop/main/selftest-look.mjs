// selftest-look.mjs: the look in the real window: what a slip of the hand on a slider costs, and a saved look this HEX cannot read.
//   'look-keep': starts on a settings file with a version 2 mix and closes, nothing touched      'look': finds it untouched, then works with the sliders
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { START } from '../core/mix.mjs';

const fileOf = home => path.join(home, 'data', 'shell', 'settings.json');
// as the design's own engine writes it once a part is chosen
const CHOSEN = { format: 'hex-mix', version: 2, weights: { west: .1, hex: .2, tech: .3, machine: .4 }, detail: .5, motion: .5, parts: { icons: 'machine' } };
export function seedLook(home) {
  fs.mkdirSync(path.dirname(fileOf(home)), { recursive: true });
  fs.writeFileSync(fileOf(home), JSON.stringify({ format: 'hex-settings', version: 1, values: { mix: CHOSEN } }));
}

export function lookPhases({ ok, js, key, shot, storage, cdp }) {
  const until = async (what, f) => { for (let i = 0; i < 100; i++) { try { if (await f()) return; } catch { /* not there yet */ } await wait(50); } throw new Error('waited in vain for: ' + what); };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const saved = () => JSON.parse(fs.readFileSync(fileOf(storage.home), 'utf8')).values.mix;
  const KEYS = { Tab: 9, ' ': 32, End: 35, Home: 36, ArrowLeft: 37, ArrowRight: 39 };
  const press = async (name, times = 1) => {
    const e = { code: name === ' ' ? 'Space' : name, key: name, windowsVirtualKeyCode: KEYS[name] };
    for (let i = 0; i < times; i++) { await cdp('Input.dispatchKeyEvent', { type: name === ' ' ? 'keyDown' : 'rawKeyDown', ...(name === ' ' ? { text: ' ' } : {}), ...e }); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...e }); }
    await wait(150);
  };
  const mouse = (type, p, more = { button: 'left', clickCount: 1 }) => cdp('Input.dispatchMouseEvent', { type, ...p, ...more });
  const spot = (axis, v) => js(`(() => { const r = document.querySelector('[data-axis="${axis}"]').getBoundingClientRect(); return { x: Math.round(r.x + 9 + (r.width - 18) * ${v}), y: Math.round(r.y + r.height / 2) }; })()`);
  const pressAt = async (axis, v) => { const p = await spot(axis, v); await mouse('mousePressed', p); await mouse('mouseReleased', p); await wait(150); };
  const openSettings = async () => { await key(',', true); await until('the settings', () => js(`document.querySelector('#settings').open`)); };
  const faults = () => js(`[...document.querySelectorAll('#settings .bad')].map(n => n.textContent)`);
  const weights = m => [m.west, m.hex, m.tech, m.machine];

  async function keep() { ok('it starts on a saved look it cannot read', same(storage.settings().mix, START), storage.settings().mix); }

  async function look() {
    const said = await js(`document.querySelector('#notice').textContent`);
    ok('the window says that the saved look cannot be read', /Megjelenés/.test(said), said);
    ok('a look it cannot read outlives a start and a close, nothing touched', same(saved(), CHOSEN), saved());
    await openSettings();
    ok('it is listed under the data', (await faults()).some(t => /Megjelenés/.test(t)), await faults());
    await shot('l1-unreadable');

    // the keyboard: to the end and back is one gesture
    await js(`document.querySelector('[data-axis="west"]').focus()`);
    await press('End');
    ok('changing the setting writes it', saved().version === 1 && saved().west === 1, saved());
    ok('and the line under the data is gone', !(await faults()).length, await faults());
    await press('Home'); await press('ArrowRight', 25);
    ok('keys: to the end and back leaves the other three as they were', same(weights(saved()), weights(START)), saved());

    // the mouse: one drag, and two presses on the same slider
    const from = await spot('hex', .4), far = await spot('hex', 1);
    await mouse('mousePressed', from);
    for (const p of [far, { ...far, x: far.x + 40 }, from]) { await mouse('mouseMoved', p, { button: 'left', buttons: 1 }); await wait(40); }
    await mouse('mouseReleased', from); await wait(150);
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= .012);   // a pixel of the track is not a whole percent
    ok('one drag to the end and back does too', near(weights(saved()), weights(START)), saved());
    await pressAt('hex', 1); await pressAt('hex', .4);
    ok('and two presses, the end and back', near(weights(saved()), weights(START)), saved());

    // the way back to the start
    await pressAt('tech', .9); await pressAt('machine', .7); await pressAt('motion', .1);
    await js(`[...document.querySelectorAll('#settings button')].find(b => b.textContent === 'Alapkeverék').click()`); await wait(150);
    ok('one button brings the start mix back, and it is saved', same(saved(), START), saved());
    ok('the sliders show it', same(await js(`[...document.querySelectorAll('#settings [data-axis]')].map(s => Number(s.value))`), [...weights(START), START.detail, START.motion]));
    await shot('l2-start-mix');
    await key('Escape');
  }

  return { 'look-keep': keep, look };
}
