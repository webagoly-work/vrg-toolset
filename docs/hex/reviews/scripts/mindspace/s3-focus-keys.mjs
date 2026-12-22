// s3: the focus in all its kinds, what happens to half-typed text, dates typed by hand, Escape, and the page by keyboard alone.
import path from 'node:path';
import { scenario, freshHome } from './drive.mjs';
import { SCRATCH, writeStack, odd } from './stacks.mjs';

const home = freshHome(path.join(SCRATCH, 'home-s3'), { on: true });
writeStack(path.join(home, 'stack'), odd());
const say = (what, v) => console.log('  ' + what + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));

await scenario('s3 first click, empty picture', home, async hex => {
  await hex.palette('mindspace'); await hex.ready(); await hex.drawn();
  // the first click right after the page opened (s2 lost two of them)
  const spot = () => hex.ms(`(() => { const r = document.querySelector('[data-layer="S"]').getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), document.fonts.status]; })()`);
  say('checkbox S at once', await spot());
  const t0 = Date.now(), tries = [], at = await hex.spotIn('[data-layer="S"]');
  const under = () => hex.shell(`(() => { const n = document.elementFromPoint(${at[0]}, ${at[1]}); return n ? n.tagName + '.' + n.className + (document.querySelector('dialog[open]') ? ' (a dialog is open)' : '') + ' active:' + document.activeElement.tagName : 'nothing'; })()`);
  for (let i = 0; i < 12 && !(await hex.state()).view.off.includes('S'); i++) { tries.push(`${Date.now() - t0} ms: under the pointer ${await under()}, focus in the page: ${await hex.ms('document.hasFocus()')}`); await hex.clickAt(...at); }
  say('clicks on the checkbox until one is taken', tries);
  say('taken after', (Date.now() - t0) + ' ms');
  for (const l of ['I', 'Q', 'T', 'L', 'R', 'J']) await hex.click(`[data-layer="${l}"]`);
  const none = await hex.state();
  say('every layer off', { off: none.view.off, items: none.items, cells: none.cells, right: (await hex.text('#right')).replace(/\n+/g, ' | '), status: await hex.text('#say'), flow: await hex.text('#flow-count') });
  await hex.shot('20-every-layer-off');
  await hex.wait(600); await hex.close();
});

await scenario('s3 the empty picture comes back', home, async hex => {
  await hex.ready(); await hex.wait(1500);
  say('after a restart', { off: (await hex.state()).view.off, cells: (await hex.state()).cells });
  await hex.click('[data-act="all"]'); await hex.wait(700); await hex.close();
});

await scenario('s3 focus and typing', home, async hex => {
  await hex.ready(); await hex.drawn(); await hex.wait(1200);
  say('the page came back by itself after a restart', (await hex.state()).items);

  // ---- item: found without accents, long titles
  await hex.set('#focus-kind', 'item'); await hex.focusOn('#focus-item'); await hex.type('arvizturo');
  say('"arvizturo" finds', await hex.ms(`[...document.querySelectorAll('.few button .name')].map(n => n.textContent.slice(0, 50))`));
  await hex.shot('21-search-long-title');
  await hex.click('.few button'); await hex.wait(500);
  let s = await hex.state(); say('an item as focus', { focus: s.view.focus, near: s.near, cam: s.view.cam });
  await hex.shot('22-item-focus');
  // the long one opened in the details
  await hex.clickAt(...await hex.onPicture(...await hex.ms(`mindspace.at(${JSON.stringify(s.view.focus.id)})`))); await hex.wait(500);
  say('its details', { h2: (await hex.text('#right h2')).length + ' letters', brief: (await hex.text('#right .brief')).slice(-60), briefLength: (await hex.text('#right .brief')).length, wider: await hex.ms(`document.querySelector('#right').scrollWidth > document.querySelector('#right').clientWidth`) });
  await hex.shot('23-long-title-details');
  // the search field again: more than a dozen hits?
  await hex.focusOn('#focus-item'); await hex.type('a');
  say('one letter "a"', { hits: await hex.ms(`document.querySelectorAll('.few button').length`), more: await hex.ms(`document.querySelector('.few').innerText.split('\\n').slice(-2)`) });
  // the kind changed while a focus is on
  await hex.set('#focus-kind', 'word');
  s = await hex.state(); say('kind set to "Szó" while an item is the focus', { focusStill: s.view.focus, panel: (await hex.ms(`document.querySelector('#focus-kind').closest('section').innerText`)).replace(/\n+/g, ' | ') });
  await hex.shot('24-kind-changed-focus-stays');

  // ---- word: half-typed, then a click elsewhere
  await hex.focusOn('#focus-text'); await hex.type('dűne mentése');
  say('typed, not sent', await hex.value('#focus-text'));
  await hex.click('[data-layer="J"]'); say('after a click on a layer', { field: await hex.value('#focus-text'), focus: (await hex.state()).view.focus }); await hex.click('[data-layer="J"]');
  await hex.focusOn('#focus-text'); await hex.type('dűne'); await hex.key('Enter'); await hex.wait(500);
  s = await hex.state(); say('word "dűne"', { focus: s.view.focus, near: s.near });
  await hex.focusOn('#focus-text'); await hex.key('a', { ctrl: true }); await hex.type('DUNE'); await hex.key('Enter'); await hex.wait(500); say('"DUNE"', (await hex.state()).near);
  await hex.focusOn('#focus-text'); await hex.key('a', { ctrl: true }); await hex.type('nincsilyenszó'); await hex.key('Enter'); await hex.wait(500);
  say('a word nothing holds', { near: (await hex.state()).near, items: (await hex.state()).items, panel: (await hex.ms(`document.querySelector('#focus-kind').closest('section').innerText`)).replace(/\n+/g, ' | ') });
  await hex.shot('25-word-not-found');
  await hex.focusOn('#focus-text'); await hex.key('a', { ctrl: true }); await hex.type('x'.repeat(130)); say('a long word: letters taken', (await hex.value('#focus-text')).length);
  await hex.key('a', { ctrl: true }); await hex.key('Delete'); await hex.key('Enter'); await hex.wait(300); say('an empty word sent', (await hex.state()).view.focus);

  // ---- the item search loses its text the same way?
  await hex.set('#focus-kind', 'item'); await hex.focusOn('#focus-item'); await hex.type('ter');
  await hex.click('[data-layer="J"]'); say('item search after a click on a layer', { field: await hex.value('#focus-item'), listShown: await hex.ms(`!document.querySelector('.few').hidden`) }); await hex.click('[data-layer="J"]');

  // ---- a date typed by hand, digit by digit
  await hex.set('#focus-kind', 'day'); await hex.focusOn('#focus-day');
  const seen = [];
  for (const c of '20261120') { await hex.type(c); seen.push((await hex.value('#focus-day')) + '/' + ((await hex.state()).view.focus?.day ?? '-') + '/' + (await hex.active())); }
  say('typing 2026 11 20 into the date field', seen);
  await hex.shot('26-date-typed');
  await hex.set('#focus-day', '2026-11-20'); s = await hex.state(); say('a day', { focus: s.view.focus, near: s.near, frame: await hex.frameMs() });
  await hex.shot('27-day-focus');
  for (const day of ['2031-01-01', '1990-05-05', '1900-01-01', '0002-01-01', '9999-12-31']) {
    await hex.set('#focus-day', day); await hex.wait(300);
    s = await hex.state(); say('focus day ' + day, { taken: s.view.focus?.day, cells: s.cells, frameMs: await hex.frameMs() });
    if (day === '1990-05-05') await hex.shot('28-day-1990');
  }
  await hex.wait(600); say('saved with the far date', hex.saved().data.focus);
  await hex.shot('29-day-9999');
  await hex.click('[data-act="clear-focus"]'); say('cleared', { focus: (await hex.state()).view.focus, frameMs: await hex.frameMs() });

  // ---- a line; Escape, step by step
  await hex.set('#focus-kind', 'line'); const id = await hex.ms(`document.querySelectorAll('#focus-line option')[1].value`); await hex.set('#focus-line', id);
  await hex.click('[data-act="only"]'); await hex.set('#axis-y', 'step');
  await hex.clickAt(...await hex.onPicture(500, 300)); await hex.wheelAt(...await hex.onPicture(500, 300), -300); await hex.wait(300);
  s = await hex.state(); say('a line, only what belongs, steps down, zoomed', { focus: s.view.focus, only: s.view.only, y: s.view.y, k: s.view.cam.k, cell: 'chosen by the click' });
  await hex.shot('30-line-steps');
  for (let i = 1; i <= 3; i++) { await hex.key('Escape'); await hex.wait(200); s = await hex.state(); say('Escape ' + i, { focus: s.view.focus, only: s.view.only, y: s.view.y, k: s.view.cam.k }); }
  await hex.key('z', { ctrl: true }); await hex.wait(200); say('Ctrl+Z after that', (await hex.state()).view.focus);

  await hex.close();
});
