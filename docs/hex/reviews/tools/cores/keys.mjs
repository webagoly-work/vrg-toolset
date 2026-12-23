// keys.mjs: the keyboard alone. Where Tab goes in the window and in the settings, whether the focus can be seen in each core, what
// Escape gives back, the palette with and without accents, a divider moved by the arrows, and the smallest window.
//   node docs/hex/reviews/tools/cores/keys.mjs <home folder> <pictures folder>
import path from 'node:path';
import { start, wait, settingsOf } from './rig.mjs';
import { measure, openSettings, twoPanes } from './measure.mjs';
import { FOCUS } from './page.mjs';
import { readPng, ratio, rgbOf, hex as hexOf } from './png.mjs';

const [home, shots] = process.argv.slice(2).map(p => path.resolve(p));
const h = await start({ home });
const say = (...a) => console.log(...a);
const where = async () => { const f = await h.js(FOCUS); return f.at === 'body' ? 'body' : `${f.at} "${f.label}"${f.visible ? '' : ' (no ring)'}`; };

try {
  await twoPanes(h);
  await h.js(`document.activeElement.blur()`);
  say('-- Tab through the window, from the top');
  const stops = [];
  for (let i = 0; i < 26; i++) { await h.key('Tab'); const w = await where(); stops.push(w); if (i > 3 && w === stops[0]) break; }
  stops.forEach((s, i) => say(String(i + 1).padStart(3), s));
  say('   focus inside the example\'s frame counts as one stop here; the frame is another page');

  say('\n-- the focus ring on the same thing in each look: the first row of the feature list, and a slider');
  for (const look of ['default', 'west', 'hex', 'tech', 'machine']) {
    await openSettings(h);
    if (look !== 'default') await h.slide(look, 1);
    await wait(500);
    await h.key('Tab'); await h.key('Tab');
    const s = await h.js(FOCUS);
    await h.shot(path.join(shots, `${look}-focus-slider.png`));
    await h.key('Escape'); await wait(500);
    await h.js(`document.activeElement.blur()`);
    for (let i = 0; i < 40; i++) { await h.key('Tab'); if (await h.js(`document.activeElement.parentElement && document.activeElement.parentElement.id === 'nav'`)) break; }
    const f = await h.js(FOCUS), file = path.join(shots, `${look}-focus-row.png`);
    await h.shot(file);
    const img = readPng(file), ring = rgbOf(f.outline).c, beside = img.at(f.x + 6, f.y + 6);
    say(`${look.padEnd(8)} row: ${f.outline} | ring ${hexOf(ring)} on ${hexOf(beside)} = ${ratio(ring, beside).toFixed(2)} | slider: ${s.at} ${s.outline}`);
  }

  say('\n-- the settings: Tab inside the dialog, Escape, and where the focus is afterwards');
  await h.click('#settings-open'); await wait(400);
  const inside = [];
  for (let i = 0; i < 16; i++) { inside.push(await where()); await h.key('Tab'); }
  say(inside.join('\n'));
  await h.key(' '); say('Space on it:', await where(), '| dividers saved as', (settingsOf(home) || {}).dividers);
  await h.key('Escape'); await wait(300);
  say('after Escape: settings open =', await h.js(`document.querySelector('#settings').open`), '| focus:', await where());

  say('\n-- the palette');
  for (const q of ['', 'pelda', 'PÉLDA', 'uj panel', 'elvalaszto', 'beall', 'megjelenes', 'west']) {
    await h.key('k', 2); await h.until('the palette', () => h.js(`document.querySelector('#palette').open`));
    if (q) await h.type(q);
    await wait(150);
    say(`"${q}":`, JSON.stringify(await h.js(`[...document.querySelectorAll('#palette-list li')].slice(0, 4).map(li => li.firstChild.textContent)`)), '| of', await h.js(`document.querySelectorAll('#palette-list li').length`));
    await h.key('Escape'); await wait(150);
  }
  await h.key('k', 2); await wait(250); await h.key('ArrowDown'); await h.key('ArrowDown');
  say('two down:', await h.js(`document.querySelector('#palette-list [aria-selected="true"]')?.textContent`), '| focus', await where());
  await h.key('Escape'); await wait(200);
  say('after Escape focus:', await where());

  say('\n-- a divider by the arrows');
  await h.js(`document.querySelector('#work > .divider').focus()`);
  const d0 = await h.rect('#work > .divider');
  await h.key('ArrowRight'); await h.key('ArrowRight'); await wait(200);
  const d1 = await h.rect('#work > .divider');
  say('moved from x', Math.round(d0.x), 'to', Math.round(d1.x), '| focus', await where());
  await h.shot(path.join(shots, 'machine-focus-divider.png'));

  say('\n-- the smallest window HEX allows (720 x 480), machine and then the default mix');
  await h.cdp.send('Emulation.setDeviceMetricsOverride', { width: 720, height: 480, deviceScaleFactor: 1, mobile: false });
  await wait(700);
  await measure(h, path.join(shots, 'machine-small-shell.png'));
  await openSettings(h); await wait(400);
  await measure(h, path.join(shots, 'machine-small-settings.png'));
  await h.slide('west', .25); await h.slide('hex', .52); await wait(300);
  await h.key('Escape'); await wait(400);
  // three panes side by side: how a pane's name fares when it has little room
  await h.click('.pane.active .acts button:nth-child(1)'); await wait(400);
  await h.click('.pane.active .acts button:nth-child(1)'); await wait(600);
  await measure(h, path.join(shots, 'mix-small-four-panes.png'));
  say('heads:', JSON.stringify(await h.js(`[...document.querySelectorAll('.pane .head')].map(x => ({ label: x.querySelector('.label').textContent, w: Math.round(x.getBoundingClientRect().width), labelW: Math.round(x.querySelector('.label').getBoundingClientRect().width), need: x.querySelector('.label').scrollWidth, acts: Math.round(x.querySelector('.acts').getBoundingClientRect().width) }))`)));
  await h.cdp.send('Emulation.clearDeviceMetricsOverride');
  say('errors', JSON.stringify(h.errors));
} finally {
  const end = await h.stop();
  say('closed cleanly:', end.clean);
}
