// tabprobe.mjs: does Tab reach the panes? And is the settings dialog scrolled when it opens in a small window?
//   node docs/hex/reviews/tools/cores/tabprobe.mjs <home folder> <pictures folder>
import path from 'node:path';
import { start, wait } from './rig.mjs';
import { openSettings, twoPanes } from './measure.mjs';
import { FOCUS } from './page.mjs';

const [home, shots] = process.argv.slice(2).map(p => path.resolve(p));
const h = await start({ home });
const say = (...a) => console.log(...a);
const where = async () => { const f = await h.js(FOCUS); return f.at === 'body' ? 'body' : `${f.at} "${f.label}"${f.visible ? '' : ' (no ring)'}`; };
try {
  say('-- a new window, one empty pane: Tab from the top');
  const a = [];
  for (let i = 0; i < 16; i++) { await h.key('Tab'); a.push(await where()); }
  say(a.join('\n'));
  await twoPanes(h);
  say('\n-- the example on the left, an empty pane on the right');
  say('buttons in the work area:', JSON.stringify(await h.js(`[...document.querySelectorAll('#work button, #work iframe, #work .divider')].map(b => ({ what: b.tagName + ' ' + (b.title || b.textContent || b.className).slice(0, 14), tab: b.tabIndex, takes: (b.focus(), document.activeElement === b) }))`)));
  await h.js(`document.querySelector('#nav-divider').focus()`);
  const b = [];
  for (let i = 0; i < 14; i++) { await h.key('Tab'); b.push(await where()); }
  say('Tab from the list\'s divider:\n' + b.join('\n'));
  await h.js(`document.querySelector('#nav-toggle').focus()`);
  const c = [];
  for (let i = 0; i < 8; i++) { await h.key('Tab', 8); c.push(await where()); }
  say('Shift+Tab from the HEX mark:\n' + c.join('\n'));

  say('\n-- the settings in a 720 x 480 window');
  await h.cdp.send('Emulation.setDeviceMetricsOverride', { width: 720, height: 480, deviceScaleFactor: 1, mobile: false });
  await wait(500);
  await openSettings(h); await wait(400);
  say('opened by Ctrl+,: scrollTop', await h.js(`document.querySelector('#settings').scrollTop`), '| header', JSON.stringify(await h.rect('#settings header')), '| first heading', JSON.stringify(await h.rect('#settings h3')));
  await h.shot(path.join(shots, 'default-small-settings.png'));
  await h.key('Escape'); await wait(300);
  await h.cdp.send('Emulation.clearDeviceMetricsOverride'); await wait(400);
  await openSettings(h); await wait(300);
  say('at 1280 x 800:    scrollTop', await h.js(`document.querySelector('#settings').scrollTop`), '| header', JSON.stringify(await h.rect('#settings header')), '| first heading', JSON.stringify(await h.rect('#settings h3')));
  for (let i = 0; i < 9; i++) await h.key('Tab');
  say('after Tab to the last check: scrollTop', await h.js(`document.querySelector('#settings').scrollTop`), '| focus', await where());
  await h.key(' '); await wait(300);
  say('Space on it: focus', await where(), '| scrollTop', await h.js(`document.querySelector('#settings').scrollTop`), '| notice:', JSON.stringify(await h.js(`document.querySelector('#notice').textContent`)));
  await h.key('Escape');
  say('errors', JSON.stringify(h.errors));
} finally {
  const end = await h.stop();
  say('closed cleanly:', end.clean);
}
