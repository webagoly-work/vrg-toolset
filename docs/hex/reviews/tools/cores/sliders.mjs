// sliders.mjs: the six sliders, used as a person would: one press, a drag there and back, the keyboard; the notes under the two scales;
// the two scales at their ends; reduced motion.   node docs/hex/reviews/tools/cores/sliders.mjs <home folder> <pictures folder>
import path from 'node:path';
import { start, wait, settingsOf } from './rig.mjs';
import { measure, openSettings, twoPanes } from './measure.mjs';
import { SLIDERS, NOTES, FOCUS, VARS } from './page.mjs';

const [home, shots] = process.argv.slice(2).map(p => path.resolve(p));
const h = await start({ home });
const say = (...a) => console.log(...a);
const short = s => Object.entries(s).map(([k, v]) => `${k} ${v.shown}`).join(' · ');
const sliders = async () => short(await h.js(SLIDERS));
const saved = () => JSON.stringify((settingsOf(home) || {}).mix || null);
const boxShadow = () => h.js(`getComputedStyle(document.querySelector('#settings')).boxShadow`);

try {
  await twoPanes(h);
  await openSettings(h);
  say('start:        ', await sliders(), '| saved', saved());
  say('dialog shadow, default mix:', await boxShadow());

  say('\n-- one slider to the end and back');
  await h.slide('hex', 1); say('hex to 100%:  ', await sliders());
  say('dialog shadow, pure hex:   ', await boxShadow(), '| --hx-dialog-shadow =', JSON.stringify((await h.js(VARS(['dialog-shadow', 'sheen', 'fall'])))));
  await h.slide('hex', .4); say('hex to 40%:   ', await sliders(), '| saved', saved());

  say('\n-- trying to get the start mix back by hand: West 25, Hex 40, Tech 20, Machine 15, each pressed once, in order');
  for (const [a, v] of [['west', .25], ['hex', .4], ['tech', .2], ['machine', .15]]) { const got = await h.slide(a, v); say(`${a} pressed at ${v}, slider says ${got}: `, await sliders()); }
  say('and once more round:');
  for (const [a, v] of [['west', .25], ['hex', .4], ['tech', .2], ['machine', .15]]) await h.slide(a, v);
  say('              ', await sliders(), '| saved', saved());

  say('\n-- one drag, without letting go: West up to the end and back to where it was');
  const before = await h.js(SLIDERS), r = await h.rect('#settings input[data-axis="west"]'), xOf = v => Math.round(r.x + 9 + (r.w - 18) * v), y = Math.round(r.y + r.h / 2);
  await h.move(xOf(before.west.value), y);
  await h.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: xOf(before.west.value), y, button: 'left', clickCount: 1 });
  for (const v of [.5, .8, 1, 1, .8, .5, before.west.value]) { await h.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: xOf(v), y, button: 'left', buttons: 1 }); await wait(40); }
  await h.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: xOf(before.west.value), y, button: 'left', clickCount: 1 });
  await wait(150);
  say('before:       ', short(before)); say('after:        ', await sliders());

  say('\n-- the keyboard on a slider (the focus is on West after the drag)');
  say('focus:', JSON.stringify(await h.js(FOCUS)));
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'PageUp', 'PageDown', 'Home', 'End']) { await h.key(k); say(k.padEnd(11), await sliders()); }
  await h.key('Tab'); say('Tab →', JSON.stringify(await h.js(FOCUS)));

  say('\n-- the two scales: what the note says at each step, in the default weights');
  await h.slide('west', .25); await h.slide('hex', .4); await h.slide('tech', .2); await h.slide('machine', .15);
  for (const a of ['detail', 'motion']) for (const v of [0, .05, .1, .2, .3, .4, .5, .6, .65, .7, .75, .8, .9, 1]) {
    const got = await h.slide(a, v), notes = await h.js(NOTES);
    say(`${a} ${String(got).padEnd(5)}`, notes[a === 'detail' ? 0 : 1]);
  }
  say('saved', saved());

  say('\n-- the ends of the scales, on the same screen');
  for (const [name, d, m] of [['detail0-motion0', 0, 0], ['detail1-motion1', 1, 1]]) {
    await h.slide('detail', d); await h.slide('motion', m); await wait(500);
    say(name, JSON.stringify(await h.js(VARS(['dur', 'gap', 'pad', 'outline', 'ground', 'enter', 'lock-in', 'more', 'extra', 'ticks']))).slice(0, 300));
    await measure(h, path.join(shots, `default-${name}-settings.png`));
    await h.key('Escape'); await wait(700); await h.move(900, 620); await wait(1500);
    await measure(h, path.join(shots, `default-${name}-shell.png`));
    say('   specks:', JSON.stringify(await h.js('HexSpecks.stats()')));
    await openSettings(h);
  }

  say('\n-- Windows asks for reduced motion while the settings are open');
  await h.cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await wait(300);
  say('note at once: ', (await h.js(NOTES))[1], '| specks:', JSON.stringify(await h.js('HexSpecks.stats()')));
  await h.slide('motion', .8);
  say('after a move: ', (await h.js(NOTES))[1], '| --hx-dur', JSON.stringify(await h.js(`getComputedStyle(document.documentElement).getPropertyValue('--hx-dur')`)));
  await h.cdp.send('Emulation.setEmulatedMedia', { features: [] });
  say('errors', JSON.stringify(h.errors));
} finally {
  const end = await h.stop();
  say('closed cleanly:', end.clean);
}
