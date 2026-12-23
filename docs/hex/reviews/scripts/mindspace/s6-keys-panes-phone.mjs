// s6: the page by keyboard alone, the palette's commands, a chosen group under zoom, narrow panes, a small window, and the phone view beside it.
import path from 'node:path';
import { scenario, freshHome } from './drive.mjs';
import { SCRATCH, writeStack, odd } from './stacks.mjs';

const home = freshHome(path.join(SCRATCH, 'home-s6'), { on: true });
writeStack(path.join(home, 'stack'), odd());
const say = (what, v) => console.log('  ' + what + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));
const where = async hex => { const a = await hex.shell(`document.activeElement.tagName + (document.activeElement.id ? '#' + document.activeElement.id : '') + (document.activeElement.dataset?.feature ? '[' + document.activeElement.dataset.feature + ']' : '')`); return a.startsWith('IFRAME') ? 'page: ' + await hex.active() : 'shell: ' + a; };

await scenario('s6a keyboard only', home, async hex => {
  await hex.palette('mindspace'); await hex.ready(); await hex.drawn(); await hex.wait(1200);
  say('after opening from the palette the focus is on', await where(hex));
  const stops = [];
  for (let i = 0; i < 34; i++) { await hex.key('Tab'); stops.push(await where(hex)); }
  say('34 presses of Tab', stops.map(s => s.replace('page: ', '')).join(' > '));
  await hex.focusOn('#picture');
  const walk = [];
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) { await hex.key(k); walk.push(k.slice(5) + ': ' + await hex.text('#say')); }
  say('arrows on the picture', walk);
  await hex.shot('60-keyboard-cursor');
  await hex.key('Enter'); await hex.wait(200); say('Enter', { focus: await hex.active(), title: await hex.text('#right h2') });
  await hex.key('ArrowDown'); await hex.key('ArrowDown'); await hex.key('Enter'); await hex.wait(400); say('two down, Enter', { focus: await hex.active(), title: await hex.text('#right h2'), chosen: (await hex.state()).chosen });
  await hex.key('Tab'); await hex.key('Enter'); await hex.wait(400); say('Tab, Enter ("Legyen ez a fókusz")', { focus: await hex.active(), viewFocus: (await hex.state()).view.focus });
  await hex.key('Escape'); await hex.wait(200); say('Escape', { focus: await hex.active(), chosen: (await hex.state()).chosen, viewFocus: (await hex.state()).view.focus });
  await hex.key('Escape'); await hex.wait(200); await hex.key('Escape'); await hex.wait(200); say('Escape twice more', { focus: await hex.active(), viewFocus: (await hex.state()).view.focus });
  for (const k of ['+', '+', '-', '0']) { await hex.key(k); } say('+ + - 0', (await hex.state()).view.cam);
  await hex.key('+'); await hex.key('ArrowRight', { shift: true }); say('Shift+Right pans', (await hex.state()).view.cam); await hex.key('0');
  // the left panel by keys: a checkbox by Space, a select by arrows
  await hex.focusOn('[data-layer="I"]'); await hex.key(' '); await hex.wait(200); say('Space on a layer', { off: (await hex.state()).view.off, focus: await hex.active() }); await hex.key(' ');

  // the palette's own commands
  await hex.set('#focus-kind', 'day'); await hex.set('#focus-day', '2026-11-20'); await hex.click('[data-zoom="in"]');
  await hex.palette('tengelyek'); say('"Tengelyek felcserélése" from the palette', [(await hex.state()).view.x, (await hex.state()).view.y]);
  await hex.palette('fokusz torlese'); say('"Fókusz törlése"', (await hex.state()).view.focus);
  await hex.click('[data-zoom="in"]'); await hex.palette('teljes kep'); say('"A teljes kép"', (await hex.state()).view.cam);
  await hex.palette('tengelyek');

  // ---- a chosen group, then zoom
  const group = (await hex.ms('mindspace.cells()')).filter(c => c.mode === 'group').sort((a, b) => b.n - a.n)[0];
  await hex.clickAt(...await hex.onPicture(group.x, group.y)); const t0 = await hex.text('#right h2');
  await hex.wheelAt(...await hex.onPicture(group.x, group.y), -300); await hex.wait(300); const t1 = await hex.text('#right h2');
  await hex.wheelAt(...await hex.onPicture(group.x, group.y), -300); await hex.wait(300); const t2 = await hex.text('#right h2');
  say('a group chosen, then the wheel twice over it: the title of the details', [t0, t1, t2]);
  await hex.shot('61-chosen-group-after-wheel');
  await hex.key('Escape'); await hex.click('[data-zoom="whole"]');
  // the hover
  const one = (await hex.ms('mindspace.cells()')).find(c => c.mode === 'items' && c.x > 250);
  const p = await hex.onPicture(one.x, one.y); await hex.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(p[0]), y: Math.round(p[1]) }); await hex.wait(300);
  say('hover', (await hex.text('#tip')).replace(/\n+/g, ' | ')); await hex.shot('62-hover');
  await hex.wait(600); await hex.close();
});

await scenario('s6b narrow panes and the phone view', home, async hex => {
  await hex.arrive(); await hex.drawn();
  await hex.shell(`document.querySelector('iframe[data-feature="mindspace"]').focus()`);
  await hex.palette('jobbra'); await hex.wait(600); await hex.palette('pelda'); await hex.wait(800);
  say('split to the right: MindSpace is', await hex.ms(`[innerWidth, innerHeight, document.querySelector('#stage').offsetWidth, matchMedia('(max-width: 640px)').matches]`));
  await hex.shot('63-split-right');
  await hex.dragAt(...await hex.spotShell('#work > .divider'), -230, 0); await hex.wait(500);
  say('the divider pulled left: MindSpace is', await hex.ms(`[innerWidth, innerHeight, document.querySelector('#stage').offsetWidth, matchMedia('(max-width: 640px)').matches]`));
  await hex.shot('64-narrow-pane');
  say('in the narrow pane', { top: (await hex.text('#top')).replace(/\n+/g, ' | '), leftShown: await hex.ms(`getComputedStyle(document.querySelector('#left')).display`), cells: (await hex.state()).cells });
  await hex.dragAt(...await hex.spotShell('#work > .divider'), 230, 0); await hex.wait(400);

  // closing the pane right after a change, then opening it again
  await hex.shell(`document.querySelector('iframe[data-feature="mindspace"]').focus()`);
  await hex.click('[data-layer="T"]'); await hex.click('[data-zoom="in"]');
  const was = (await hex.state()).view; await hex.clickShell('[data-pane] .acts button:nth-child(3)'); await hex.wait(800);
  say('its pane closed at once after two changes: on the disk', { off: hex.saved().data.off, k: hex.saved().data.cam.k, wasK: was.cam.k });
  await hex.palette('mindspace'); await hex.ready(); await hex.drawn(); await hex.wait(600);
  say('opened again', { off: (await hex.state()).view.off, k: (await hex.state()).view.cam.k }); await hex.click('[data-layer="T"]'); await hex.click('[data-zoom="whole"]');

  // ---- the phone view beside it
  await hex.clickShell('#phone-toggle'); await hex.until('the phone copy', () => hex.phone(`globalThis.mindspace?.state().cells > 0`), 20); await hex.wait(800);
  say('the phone copy', await hex.phone(`({ size: [innerWidth, innerHeight], device: document.documentElement.dataset.hexDevice, top: document.querySelector('#top').innerText.replace(/\\n+/g, ' | '), overflow: document.documentElement.scrollWidth > innerWidth })`));
  await hex.shot('65-phone-beside');
  await hex.phone(`document.querySelector('[data-act="setting"]').click()`); await hex.wait(300); await hex.shot('66-phone-controls');
  await hex.phone(`document.querySelector('[data-layer="R"]').click()`); await hex.wait(900);
  say('a layer switched off on the phone', { phone: await hex.phone('mindspace.state().view.off'), desktop: (await hex.state()).view.off, disk: hex.saved().data.off });
  await hex.phone(`document.querySelector('[data-act="close-setting"]').click()`);
  // both at once: the desktop zooms (its save is on its way), the phone switches a layer within the same moment
  const p = await hex.onPicture(400, 300);
  await hex.wheelAt(...p, -200); await hex.phone(`document.querySelector('[data-layer="S"]').click()`); await hex.wheelAt(...p, -200);
  await hex.wait(2000);
  say('desktop zooms while the phone switches "Kérések" off', { phone: await hex.phone('mindspace.state().view.off'), desktop: (await hex.state()).view.off, disk: hex.saved().data.off, phoneBoxTicked: await hex.phone(`document.querySelector('[data-layer="S"]').checked`) });
  await hex.shot('67-phone-and-desktop-differ');
  // a group opened on the phone
  await hex.phone(`(() => { const c = document.querySelector('#picture'); c.focus(); for (const key of ['ArrowRight', 'ArrowDown', 'Enter']) c.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); })()`); await hex.wait(400);
  say('a list on the phone', await hex.phone(`({ rows: document.querySelectorAll('#right .rows button').length, top: Math.round(document.querySelector('#right').getBoundingClientRect().top), close: !!document.querySelector('#right [data-act="close"]') })`));
  await hex.shot('68-phone-list');
  await hex.click('[data-act="all"]').catch(() => {}); await hex.wait(700);
  await hex.clickShell('#phone-toggle'); await hex.wait(600); await hex.close();
});

const tiny = freshHome(path.join(SCRATCH, 'home-s6-small'), { on: true, width: 720, height: 480 });
writeStack(path.join(tiny, 'stack'), odd());
await scenario('s6c the smallest window', tiny, async hex => {
  await hex.palette('mindspace'); await hex.ready(); await hex.drawn(); await hex.wait(1000);
  say('720 x 480: MindSpace is', await hex.ms(`[innerWidth, innerHeight, document.querySelector('#stage').offsetWidth, document.querySelector('#stage').offsetHeight, matchMedia('(max-width: 640px)').matches]`));
  await hex.shot('69-smallest-window');
  await hex.close();
});
