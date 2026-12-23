// save.mjs: what is saved and what comes back. Each step is one start of the real window on the same throw-away folder.
//   node docs/hex/reviews/tools/cores/save.mjs <home folder>
import fs from 'node:fs';
import path from 'node:path';
import { start, wait, settingsOf, settingsFile } from './rig.mjs';
import { openSettings, twoPanes } from './measure.mjs';
import { SLIDERS, FOCUS } from './page.mjs';

const home = path.resolve(process.argv[2]);
const say = (...a) => console.log(...a);
const short = s => Object.entries(s).map(([k, v]) => `${k} ${v.shown}`).join(' · ');
const mixOf = () => JSON.stringify((settingsOf(home) || {}).mix || null);
const where = async h => { const f = await h.js(FOCUS); return f.at === 'body' ? 'body' : `${f.at} "${f.label}"`; };
const window_ = async h => ({ panes: await h.js(`[...document.querySelectorAll('.pane .label')].map(x => x.textContent)`), dividers: await h.js(`document.querySelector('#dividers-toggle').getAttribute('aria-pressed')`),
  notice: await h.js(`document.querySelector('#notice').textContent`), look: await h.js(`getComputedStyle(document.documentElement).getPropertyValue('--hx-live')`) });
// a mix written into the file by hand, as another tool or an older or newer HEX would leave it
const plant = mix => { const f = settingsFile(home), j = JSON.parse(fs.readFileSync(f, 'utf8')); j.values.mix = mix; fs.writeFileSync(f, JSON.stringify(j, null, 1) + '\n'); for (const x of ['.bak']) try { fs.rmSync(f + x); } catch { /* none */ } };

say('== 1. set things, close the window with its own button');
let h = await start({ home });
await twoPanes(h); await openSettings(h);
await h.slide('west', .5); await h.slide('detail', .8); await h.slide('motion', .2);
say('set:   ', short(await h.js(SLIDERS)));
for (let i = 0; i < 4; i++) await h.key('Tab');                     // from Mozgás's neighbour to the check of the dividers
await h.js(`document.querySelector('#settings input[data-axis="motion"]').focus()`); await h.key('Tab');
say('focus: ', await where(h)); await h.key(' '); await wait(300);
say('Space: focus now', await where(h), '| check is', await h.js(`document.querySelector('#settings section:nth-of-type(2) input').checked`));
await h.key('Escape');
let end = await h.stop(); say('closed cleanly:', end.clean, '| file:', mixOf(), '| dividers', settingsOf(home).dividers, '| window', JSON.stringify(settingsOf(home).window));

say('\n== 2. open again');
h = await start({ home }); await wait(600);
say('window:', JSON.stringify(await window_(h)));
await openSettings(h); say('shown: ', short(await h.js(SLIDERS)));
say('-- then Tech to 30 % and the process is killed 150 ms after the mouse button is let go');
await h.slide('tech', .3); const want = short(await h.js(SLIDERS)); await wait(150); h.kill(); await wait(1200); h.cdp.close();
say('wanted:', want, '| file:', mixOf());

say('\n== 3. after the kill');
h = await start({ home }); await wait(500); await openSettings(h);
say('shown: ', short(await h.js(SLIDERS)), '| window:', JSON.stringify(await window_(h)));
await h.key('Escape'); end = await h.stop(); say('closed cleanly:', end.clean);

say('\n== 4. a mix saved before the two scales existed (no detail, no motion in the file)');
plant({ format: 'hex-mix', version: 1, west: .1, hex: .2, tech: .3, machine: .4 });
h = await start({ home }); await wait(500); await openSettings(h);
say('shown: ', short(await h.js(SLIDERS)));
await h.slide('west', .2); say('West moved, file:', mixOf());
await h.slide('detail', .6); say('Részlet moved, file:', mixOf());
await h.key('Escape'); end = await h.stop(); say('closed cleanly:', end.clean);

say('\n== 5. a version 2 mix with a chosen part, as the design\'s own engine writes it (HexMix.take)');
const v2 = { format: 'hex-mix', version: 2, weights: { west: .1, hex: .2, tech: .3, machine: .4 }, detail: .5, motion: .5, parts: { icons: 'machine' } };
plant(v2);
h = await start({ home }); await wait(500);
say('window:', JSON.stringify(await window_(h)));
await openSettings(h); say('shown: ', short(await h.js(SLIDERS)), '| problems the settings page lists:', JSON.stringify(await h.js(`[...document.querySelectorAll('#settings .bad')].map(p => p.textContent)`)));
say('file before closing:', mixOf());
await h.key('Escape'); end = await h.stop();
say('closed cleanly:', end.clean, '| file after closing, nothing touched:', mixOf());
say('the .bak beside it:', JSON.stringify((JSON.parse(fs.readFileSync(settingsFile(home) + '.bak', 'utf8')).values || {}).mix));

say('\n== 6. weights that add up to 0.9999 (a hand edit, or four decimals from another tool)');
plant({ format: 'hex-mix', version: 1, west: .1, hex: .2, tech: .3, machine: .3999, detail: .5, motion: .5 });
h = await start({ home }); await wait(500); await openSettings(h);
say('shown: ', short(await h.js(SLIDERS)), '| notice:', JSON.stringify(await h.js(`document.querySelector('#notice').textContent`)));
await h.key('Escape'); end = await h.stop(); say('file after closing:', mixOf());

say('\n== 7. the same mix as the engine itself rounds it (four decimals: west .3333, hex .3333, tech .3334)');
plant({ format: 'hex-mix', version: 1, west: .3333, hex: .3333, tech: .3334, machine: 0, detail: .5, motion: .5 });
h = await start({ home }); await wait(500); await openSettings(h);
say('shown: ', short(await h.js(SLIDERS)));
await h.key('Escape'); end = await h.stop(); say('file after closing:', mixOf());
