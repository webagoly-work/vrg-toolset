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

export function lookPhases({ ok, js, win, inFrame, noteReady, choose, key, shot, storage, cdp }) {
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

    ok('one line says that the four weights share the whole', /mindig 100 ?%/.test(await js(`document.querySelector('[data-axis="machine"]').closest('label').nextElementSibling.textContent`)));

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
    const ring = () => js(`(() => { const s = document.querySelector('[data-axis="hex"]'); s.focus(); const c = getComputedStyle(s); return c.outlineStyle + ' ' + c.outlineWidth; })()`);
    await press('Tab'); const rings = [await ring()]; await press('End'); rings.push(await ring());
    ok('the focus ring is 2 px wide, in the start mix and in hex', rings.every(r => r === 'solid 2px'), rings);
    await js(`[...document.querySelectorAll('#settings button')].find(b => b.textContent === 'Alapkeverék').click()`); await wait(150);
    ok('one button brings the start mix back, and it is saved', same(saved(), START), saved());
    ok('the sliders show it', same(await js(`[...document.querySelectorAll('#settings [data-axis]')].map(s => Number(s.value))`), [...weights(START), START.detail, START.motion]));
    await shot('l2-start-mix');

    // a check pressed by keyboard keeps the focus
    const focus = () => js(`document.activeElement.closest('label')?.textContent ?? document.activeElement.tagName`);
    await js(`document.querySelector('[data-axis="motion"]').focus()`);
    for (let i = 0; i < 6 && !/elválasztók/.test(await focus()); i++) await press('Tab');
    const label = await focus(), was = storage.settings().dividers;
    await press(' '); ok('a check pressed by keyboard changes, and keeps the focus', storage.settings().dividers === !was && /elválasztók/.test(label) && await focus() === label, [label, await focus()]);
    await press(' ');
    await press('Tab'); const other = await focus();
    await press(' '); await until('the connector', () => Object.values(storage.settings().connectors).includes(true)); await wait(200);
    ok('a connector\'s check too', other !== label && await focus() === other, [other, await focus()]);
    await press(' '); await wait(200);
    await key('Escape');

    // the slider under a quick hand
    await choose('pelda'); await noteReady();
    await openSettings();
    await inFrame(`window.looks = 0; document.addEventListener('hx:mix', () => window.looks++)`);
    await js(`(() => { const mix = HexMix.mix, set = CSSStyleDeclaration.prototype.setProperty; window.done = { mixes: 0, values: 0 };
      HexMix.mix = m => { done.mixes++; return mix(m); };
      CSSStyleDeclaration.prototype.setProperty = function (k, ...v) { if (this === document.documentElement.style) done.values++; return set.call(this, k, ...v); };
      window.move = (a, v) => { const s = document.querySelector('[data-axis="' + a + '"]'); s.value = v; s.dispatchEvent(new Event('input')); };
      window.letGo = a => document.querySelector('[data-axis="' + a + '"]').dispatchEvent(new Event('change')); })()`);
    await js(`(async () => { for (let i = 0; i < 12; i++) move('hex', .4 + i / 30); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); })()`);
    const quick = await js('done');
    ok('many steps between two frames are one mix', quick.mixes <= 2, quick);
    await js(`letGo('hex')`); await wait(300);
    await js('done.values = 0'); await js(`move('motion', .55)`); await wait(100);
    const few = (await js('done')).values;
    ok('only the values that changed are written', few > 0 && few < 20, few);
    await js(`letGo('motion')`); await wait(300); await inFrame('window.looks = 0');
    await js(`(async () => { for (let i = 0; i < 40; i++) { move('west', .2 + i / 100); await new Promise(r => setTimeout(r, 25)); } })()`);
    const heard = await inFrame('window.looks');
    ok('a feature page hears a few steps a second, not all', heard > 0 && heard < 12, heard);
    await js(`letGo('west')`); await wait(150);
    const live = `getComputedStyle(document.documentElement).getPropertyValue('--hx-live')`;
    ok('when the hand lets go it wears the same look as the window', saved().west === .59 && await js(live) === await inFrame(live), [saved(), await js(live), await inFrame(live)]);

    // hex's own dialog has its bright top edge
    for (const a of ['hex', 'tech', 'machine']) { await js(`move('${a}', 1); letGo('${a}')`); await wait(100); const s = await js(`getComputedStyle(document.querySelector('#settings')).boxShadow`); ok('the dialog keeps its top edge in ' + a, /inset/.test(s), s); }
    await shot('l3-machine');
    await key('Escape');

    // four panes side by side, then the smallest window HEX allows
    const wear = async a => { await openSettings(); await js(a ? `move('${a}', 1); letGo('${a}')` : `[...document.querySelectorAll('#settings button')].find(b => b.textContent === 'Alapkeverék').click()`); await key('Escape'); await wait(150); };
    const panes = () => js(`[...document.querySelectorAll('.pane')].map(p => { const r = p.getBoundingClientRect(), b = [...p.querySelectorAll('.acts button')].map(x => x.getBoundingClientRect()), l = p.querySelector('.label'), c = getComputedStyle(l);
      return { w: Math.round(r.width), whole: b.every(q => q.left >= r.left - .5 && q.right <= r.right + .5), aside: p.querySelector('.empty') ? p.querySelector('.empty').scrollWidth > p.querySelector('.empty').clientWidth : false, cut: l.scrollWidth > l.clientWidth, dots: c.textOverflow === 'ellipsis' && c.display !== 'flex' && c.overflowX === 'hidden' }; })`);
    const splitAt = i => js(`document.querySelectorAll('.pane')[${i}].querySelector('.acts button').click()`).then(() => wait(250));
    await wear('');
    for (let i = 0; i < 3; i++) await splitAt((await panes()).reduce((m, p, k, all) => (p.w > all[m].w ? k : m), 0));
    const four = await panes(); ok('there is room for four side by side', four.length === 4 && four.every(p => p.w >= 140 && p.whole), four);
    win.setBounds({ width: 720, height: 480 }); await wait(400);
    for (const a of ['', 'west']) { await wear(a); const p = await panes(); ok('the smallest window: every pane keeps its buttons, and a cut name ends in dots' + (a && ', in ' + a), p.length === 4 && p.every(x => x.whole && x.dots && !x.aside) && p.some(x => x.cut), p); await shot('l4-small' + (a && '-' + a)); }
    await splitAt(0); const more = await panes();
    ok('a pane too small to share is not split, and the window says so', more.length === 4 && /hely/.test(await js(`document.querySelector('#notice').textContent`)), [more, await js(`document.querySelector('#notice').textContent`)]);
    for (let i = 0; i < 2; i++) { await js(`document.querySelector('.pane .acts button:last-child').click()`); await wait(250); }
    await js(`document.querySelector('#work > .divider').focus()`); await press('ArrowLeft', 40);
    const pushed = await panes(); ok('a divider stops where a pane would get too small', pushed.length === 2 && pushed.every(p => p.w >= 140) && pushed.some(p => p.w < 150), pushed);
  }

  return { 'look-keep': keep, look };
}
