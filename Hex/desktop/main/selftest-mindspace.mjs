// selftest-mindspace.mjs: MindSpace in the real window, on an invented graph (test/made-up-stack.mjs).
//   'mindspace': off, switched on, the folder, layers, axes, all kinds of focus, keyboard, dividers, the phone      'mindspace-again': the setup is back
//   'mindspace-views', 'mindspace-views-again': the categories, every layer at once, the flip, at full size
//   'mindspace-full': the real number of items: speed, and the pictures. With --stack <folder> it runs on a Hex Stack of the person's own choice.
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { madeUpStack } from '../test/made-up-stack.mjs';
import { localDay } from '../features/mindspace/model.mjs';

// folder: 'stack' is where HEX looks by itself, any other has to be chosen
export function seedStack(home, scale, folder = 'stack') {
  const dir = path.join(home, folder, 'out');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'stack.json'), JSON.stringify(madeUpStack({ scale })));
}

// the hands of the self-test: how it looks into the page, clicks, types and waits
export function hands({ js, wc, key, storage, cdp }) {
  const until = async (what, f, s = 15) => { for (let i = 0; i < s * 20; i++) { try { const v = await f(); if (v) return v; } catch { /* not there yet */ } await wait(50); } throw new Error('waited in vain for: ' + what); };
  const frame = () => wc.mainFrame.frames.find(f => f.url.startsWith('hex-app://mindspace/') && f.name !== 'phone'), phone = () => wc.mainFrame.frames.find(f => f.name === 'phone');
  const within = code => frame().executeJavaScript(code), inPhone = code => phone().executeJavaScript(code), q = JSON.stringify;
  const text = s => within(`document.querySelector(${q(s)})?.innerText ?? ''`), has = s => within(`!!document.querySelector(${q(s)})`), state = () => within('globalThis.mindspace?.state()');
  const origin = () => js(`(() => { const r = document.querySelector('iframe[data-feature="mindspace"]').getBoundingClientRect(); return [r.x, r.y]; })()`);
  const mouse = async (list) => { const o = await origin(); for (const [type, x, y, more] of list) await cdp('Input.dispatchMouseEvent', { type, x: Math.round(o[0] + x), y: Math.round(o[1] + y), ...more }); await wait(120); };
  // whole key presses, as from a keyboard: Chromium now and then drops a lone character that no key went before
  const type = async text => { for (const c of text) { await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: c, text: c }); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: c }); } };
  const press = (x, y) => mouse([['mouseMoved', x, y], ['mousePressed', x, y, { button: 'left', clickCount: 1 }], ['mouseReleased', x, y, { button: 'left', clickCount: 1 }]]);
  const dragged = (x, y, dx, dy) => mouse([['mouseMoved', x, y], ['mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 }], ...[1, 2, 3, 4].map(i => ['mouseMoved', x + dx * i / 4, y + dy * i / 4, { button: 'left', buttons: 1 }]), ['mouseReleased', x + dx, y + dy, { button: 'left', clickCount: 1 }]]);
  const middle = s => within(`(() => { const n = document.querySelector(${q(s)}); n.scrollIntoView({ block: 'nearest' }); const r = n.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  const clickIn = async s => press(...await middle(s));
  const set = (s, value) => within(`(() => { const n = document.querySelector(${q(s)}); n.value = ${q(value)}; n.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  const onPicture = async p => { const r = await within(`(() => { const r = document.querySelector('#picture').getBoundingClientRect(); return [r.x, r.y]; })()`); return [r[0] + p[0], r[1] + p[1]]; };
  const picKey = k => within(`(() => { const c = document.querySelector('#picture'); c.focus(); c.dispatchEvent(new KeyboardEvent('keydown', { key: ${q(k)}, bubbles: true, cancelable: true })); })()`);
  const ctrlZ = s => within(`(() => { const n = document.querySelector(${q(s)}); n.focus(); n.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true })); })()`);
  const ready = () => until('the page', () => within(`document.documentElement?.hasAttribute('data-mindspace-ready') === true`));
  const saved = () => JSON.parse(fs.readFileSync(path.join(storage.home, 'data/features/mindspace/view.json'), 'utf8')).data;
  const switchOn = async () => {
    await key(',', true); await until('the settings', () => js(`document.querySelector('#settings').open`));
    await js(`[...document.querySelectorAll('#settings label')].find(l => l.textContent === 'Hex Stack').querySelector('input').click()`);
    await until('the switch', () => storage.settings().connectors['hex-stack'] === true); await key('Escape'); await until('the settings to close', () => js(`!document.querySelector('#settings').open`));
  };
  // a click sent before the page is on the screen in its final layout would go to what was there before
  const settled = async () => { await within(`document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))))`); await wait(150); };
  const useFolder = async folder => { await until('the question for the folder', () => has('#folder')); await settled(); await within(`document.querySelector('#folder').value = ${q(folder)}`); await clickIn('[data-act="use"]'); };
  const drawn = () => until('the picture', async () => !await within(`document.querySelector('#cols').hidden`) && (await state()).cells > 0);

  return { until, frame, phone, within, inPhone, q, text, has, state, mouse, type, press, dragged, middle, clickIn, set, onPicture, picKey, ctrlZ, ready, saved, switchOn, settled, useFolder, drawn };
}

export function mindspacePhases(o) {
  const { ok, js, key, click, shot, choose, storage } = o, { until, within, inPhone, q, text, has, state, mouse, type, press, dragged, middle, clickIn, set, onPicture, picKey, ready, saved, switchOn, useFolder, drawn } = hands(o);

  async function use() {
    await choose('mindspace'); await ready();
    ok('the connector is off at first, and the page says how to switch it on', /ki van kapcsolva/.test(await text('#setup')));
    await shot('m1-off'); await switchOn(); await until('the usual place', () => has('#folder'));
    ok('it looks in HEX\'s own folder first, and says when nothing is there', await within(`document.querySelector('#folder').value`) === path.join(storage.home, 'stack') && /nincs stack\.json/.test(await text('#setup')));
    await useFolder('C:\\nincs-ilyen-mappa'); await until('the reason', async () => /nincs stack\.json/.test(await text('#setup')));
    ok('a wrong folder is said, not guessed', true); await shot('m2-folder');
    await useFolder(path.join(storage.home, 'masik-stack')); await drawn();
    ok('the folder is chosen by the person, and the page shows how old the data is', /2026\. dec\. 20\./.test(await text('#top')), await text('#top'));
    const age = localDay(Date.now()) - localDay(Date.parse('2026-12-20T08:00:00Z')), heap = await within(`[document.querySelectorAll('#top .grains i').length, document.querySelectorAll('.layer .grains').length]`);
    ok('every three days of age are one grain, by the date and by the layers kept by hand', heap[0] === Math.min(120, Math.floor(age / 3)) && heap[1] === 2, heap);
    ok('a tick has room to be seen in its box', await within(`(() => { const n = document.querySelector('[data-layer]'), c = getComputedStyle(n); return n.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) >= 8 && n.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom) >= 6; })()`));
    const first = await state(); ok('all seven layers are shown', first.items > 400 && first.view.off.length === 0, first);
    ok('the picture is really painted', await within(`(() => { const c = document.querySelector('#picture'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 40) s.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return s.size > 8; })()`));

    await clickIn('[data-layer="R"]'); const less = await state();
    ok('a layer can be switched off', less.items < first.items && less.view.off.join() === 'R', less);
    for (const l of ['S', 'I', 'T', 'Q', 'J']) await clickIn(`[data-layer="${l}"]`);
    ok('one layer alone is a picture too', (await state()).items > 20 && (await state()).cells > 0); await clickIn('[data-act="all"]');
    ok('and all come back', (await state()).items === first.items);

    await set('#axis-y', 'state'); ok('an axis can mean something else', (await state()).view.y === 'state');
    await set('#axis-x', 'state'); ok('the two never mean the same: they change places', q([(await state()).view.x, (await state()).view.y]) === '["state","time"]', await state());
    await set('#axis-x', 'time'); await set('#axis-y', 'path');

    // choosing in the picture, details, links
    const cell = await until('a cell with single items', () => within(`mindspace.cells().find(c => c.mode === 'items' && c.n > 1 && c.x > 200)`));
    await press(...await onPicture([cell.x, cell.y - 1])); let s = await state();
    if (s.chosen < 0) { await clickIn('#right .rows button'); s = await state(); }
    ok('a click shows an item with its details', s.chosen >= 0 && /Réteg/.test(await text('#right')), s);
    await until('its text', async () => /Kitalált leírás/.test(await text('#right')));
    const line = `[...document.querySelectorAll('#focus-line option')]`;
    await set('#focus-kind', 'line'); const lineId = await within(line + '[1].value'); await set('#focus-line', lineId); s = await until('the line', async () => { const v = await state(); return v.near > 0 && v; });
    ok('a dev line can be the focus', s.view.focus.kind === 'line' && s.near > 1, s);
    await clickIn('[data-act="only"]'); const only = await state(); ok('what is not connected can be hidden', only.items <= only.near && only.items > 0, only); await clickIn('[data-act="only"]');
    await set('#axis-y', 'step'); ok('steps from the focus are an axis then', (await state()).view.y === 'step');
    await clickIn('[data-act="clear-focus"]'); ok('without a focus that axis goes back', (await state()).view.y === 'path' && (await state()).view.focus === null);
    await set('#focus-kind', 'word'); await within(`document.querySelector('#focus-text').focus()`); await wait(120); await type('du');
    await within(`mindspace.redraw()`); await type('ne'); ok('typed text survives a redraw of the panel', await within(`document.querySelector('#focus-text').value`) === 'dune'); await clickIn('[data-act="word-go"]');
    s = await until('the word', async () => { const v = await state(); return v.near > 0 && v; }); ok('a word can be the focus', s.view.focus.text === 'dune', s.view.focus);
    await set('#focus-kind', 'day'); await set('#focus-day', '2026-11-20'); s = await state(); ok('a date can be the focus', s.view.focus.day === '2026-11-20', s.view.focus);
    await set('#focus-kind', 'item'); await within(`document.querySelector('#focus-item').focus()`); await wait(120); await type('vonal: '); await until('hits', () => has('.few button')); await clickIn('.few button');
    s = await until('the item', async () => { const v = await state(); return v.view.focus?.kind === 'item' && v; }); ok('an item can be the focus', s.near > 0, s); await shot('m3-focus');

    // keyboard only
    await clickIn('[data-act="clear-focus"]'); await picKey('ArrowRight'); await picKey('ArrowDown');
    ok('the arrows walk the picture and say what is there', /elem/.test(await text('#say')), await text('#say'));
    await picKey('Enter'); ok('Enter opens the list and goes into it', await within(`document.activeElement.closest('#right') !== null && document.activeElement.tagName === 'BUTTON'`));
    await key('Enter'); await until('the item by keyboard', async () => (await state()).chosen >= 0); await key('Escape'); await wait(60); await key('Escape'); await wait(60);
    ok('Escape goes back step by step', (await state()).chosen === -1 && await within(`document.activeElement.id === 'picture'`));
    await picKey('+'); const k = (await state()).view.cam.k; await picKey('0'); ok('plus comes closer, zero is the whole', k > 1.4 && (await state()).view.cam.k === 1, k);
    const c0 = await onPicture([500, 250]); await mouse([['mouseWheel', ...c0, { deltaX: 0, deltaY: -600 }]]); const a = (await state()).view.cam; await dragged(...c0, -120, 0); const b = (await state()).view.cam;
    ok('the wheel zooms and dragging pans', a.k > 2 && b.x > a.x, [a, b]);

    // dividers
    const wide = () => within(`document.querySelector('#left').offsetWidth`), w0 = await wide(), d = await middle('#left-divider');
    await dragged(...d, 50, 0); ok('a divider moves', await wide() === w0 + 50, [w0, await wide()]);
    await clickIn('[data-act="dividers"]'); await dragged(...await middle('#left-divider'), 50, 0); ok('switched off it does not', await wide() === w0 + 50);
    await clickIn('[data-layer="J"]'); await set('#axis-y', 'pillar'); await until('the save', () => saved().y === 'pillar'); 
    ok('the setup is saved as a HEX document, without content', saved().dividers === false && saved().off.join() === 'J' && !/Kitalált/.test(q(saved())), saved());

    // the phone's page
    await click('#phone-toggle'); await until('the phone', () => inPhone(`globalThis.mindspace?.state().cells > 0`)); await wait(400);
    ok('the phone shows the same setup, and fits', await inPhone(`mindspace.state().view.y === 'pillar' && document.documentElement.scrollWidth <= innerWidth && getComputedStyle(document.querySelector('#left')).display === 'none'`));
    await inPhone(`document.querySelector('[data-act="setting"]').click()`); ok('the controls are a page of their own there', await inPhone(`getComputedStyle(document.querySelector('#left')).display !== 'none'`)); await shot('m4-phone-controls');
    await inPhone(`(() => { const s = document.querySelector('#axis-y'); s.value = 'path'; s.dispatchEvent(new Event('change')); document.querySelector('[data-act="close-setting"]').click(); })()`);
    await until('the change on the desktop', async () => (await state()).view.y === 'path'); ok('what is set on the phone arrives on the desktop', true);
    await inPhone(`(() => { const c = document.querySelector('#picture'); c.focus(); for (const key of ['ArrowRight', 'Enter']) c.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); })()`); await wait(200);
    ok('the list opens over the lower part', await inPhone(`document.querySelectorAll('#right .rows button').length > 0 && document.querySelector('#right').getBoundingClientRect().top > 100`)); await shot('m5-phone');
    await click('#phone-toggle'); await wait(300);
    const off = await js(`hexShell.call('connector.turn', { id: 'hex-stack', on: false })`); await until('the notice', async () => /ki van kapcsolva/.test(await text('#setup')));
    ok('switched off, the data leaves the page', off.ok && await within(`document.querySelector('#cols').hidden`)); await js(`hexShell.call('connector.turn', { id: 'hex-stack', on: true })`); await drawn();
    await picKey('+'); console.log('[selftest] closing right after a zoom step');
  }

  async function again() {
    await ready(); await drawn(); const v = (await state()).view;
    ok('the setup is back', v.y === 'path' && v.off.join() === 'J' && v.dividers === false && v.left === 290 && v.cam.k > 1, v);
  }

  async function full() {
    await choose('mindspace'); await ready(); await switchOn(); await drawn(); await wait(300);
    const s = await state(); console.log(`[selftest] ${s.items} items, ${s.cells} cells in the whole picture`);
    ok('it is the full size', s.items > 6000, s.items);
    // every step lays out and paints anew, through the whole range of zoom, with panning in between
    const run = kind => within(`(() => { const all = []; const step = () => { const t = performance.now(); mindspace.draw(); all.push(performance.now() - t); }; mindspace.whole(); for (let i = 0; i < 40; i++) { mindspace.zoom(1.1, 500, 200); step(); } for (let i = 0; i < 40; i++) { mindspace.zoom(1 / 1.1, 700, 300); step(); } mindspace.whole(); all.sort((a, b) => a - b); return { median: all[40], p95: all[75], worst: all[79] }; })()`);
    const say = (what, r) => console.log(`[selftest] ${what}: median ${r.median.toFixed(1)} ms, 95% ${r.p95.toFixed(1)} ms, worst ${r.worst.toFixed(1)} ms`);
    const whole = await run(); say('layout + drawing, all layers', whole); ok('a frame at full size takes less than a 60 Hz frame', whole.median < 16, whole);
    await wait(600);                                                 // the 80 frames above are still on their way to the screen
    const frames = await within(`new Promise(done => { const at = []; let i = 0; mindspace.whole(); const f = t => { at.push(t); mindspace.zoom(i++ % 60 < 30 ? 1.12 : 1 / 1.12, 600, 250); if (i < 90) requestAnimationFrame(f); else { const d = at.slice(1).map((x, k) => x - at[k]).sort((a, b) => a - b); mindspace.whole(); done({ median: d[44], p95: d[84], worst: d[88] }); } }; requestAnimationFrame(f); })`);
    say('time between frames while zooming', frames);
    await shot('f1-whole');
    await within(`mindspace.zoom(4, 700, 200)`); await shot('f2-closer'); await within(`mindspace.zoom(6, 600, 200)`); await shot('f3-close'); await within('mindspace.whole()');
    const cell = await within(`mindspace.cells().filter(c => c.mode === 'group').sort((a, b) => b.n - a.n)[0]`); await press(...await onPicture([cell.x, cell.y])); await shot('f4-group');
    await clickIn('#right .rows li:nth-child(3) button'); await wait(300); await shot('f5-item'); await picKey('Escape'); await picKey('Escape');
    // the line with the most around it
    await set('#focus-kind', 'line'); const ids = await within(`[...document.querySelectorAll('#focus-line option')].slice(1).map(o => o.value)`); let best = ids[0], most = 0;
    for (const id of ids.slice(0, 50)) { await set('#focus-line', id); const n = (await state()).near; if (n > most) { most = n; best = id; } }
    await set('#focus-line', best); await shot('f6-line'); say('with a focus', await run()); await clickIn('[data-act="only"]'); await set('#axis-y', 'step'); await shot('f7-steps');
    await clickIn('[data-act="clear-focus"]'); await set('#axis-x', 'time'); await set('#axis-y', 'state'); await shot('f8-state'); await set('#axis-x', 'pillar'); await set('#axis-y', 'path'); await shot('f9-pillar');
    await set('#axis-x', 'time'); await click('#phone-toggle'); await until('the phone', () => inPhone(`globalThis.mindspace?.state().cells > 0`)); await wait(500); await shot('f10-phone');
  }
  // round 2: the categories, and every layer at once with the core in the middle, at full size
  async function views() {
    await choose('mindspace'); await ready(); await switchOn(); await drawn(); await wait(300); const pick = async id => { await set('#tag', id); await until('the category ' + id, async () => (await state()).got === id); await wait(150); };
    const rows = async () => (await state()).bands.join(''), middle = () => text('#middle'), layers = () => within(`[...document.querySelectorAll('[data-layer]')].map(n => n.dataset.layer).join('')`), first = await state();
    ok('it starts with the confirmed view', first.view.tag === 'core' && await rows() === 'SIQTLRJ' && await layers() === 'SIQTLRJ' && !await has('[data-act="flip"]'), first.view);
    for (const [id, x, y] of [['work', 'time', 'path'], ['known', 'path', 'pillar'], ['made', 'state', 'path']]) {
      await pick(id); const s = await state(); ok(`the category "${id}" comes with its own layers and axes`, s.view.x === x && s.view.y === y && s.items > 300 && s.cells > 10 && (y === 'pillar' ? s.bands.length > 10 : await rows() === await layers()), [s.view, await rows()]); await shot('v-' + id);
    }
    await pick('all'); const all = await state(); ok('every layer: all 21, the core in the middle, and the page says so', all.bands.length === 21 && all.items > first.items + 5000 && all.bands.join('').slice(5, 16).includes('SIQTLRJ') && /A munka útja/.test(await middle()), [all.bands.join(''), all.items, await middle()]); await shot('v-all');
    await clickIn('[data-act="flip"]'); const turned = await rows(); ok('flipped: the finished things in the middle, the core at the two ends', /CVDNFM/.test(turned) && /^SIQT/.test(turned) && /LRJ$/.test(turned) && /Ami elkészült/.test(await middle()), [turned, await middle()]); await shot('v-flipped');
    const run = await within(`(() => { const all = []; const step = () => { const t = performance.now(); mindspace.draw(); all.push(performance.now() - t); }; for (let i = 0; i < 40; i++) { mindspace.zoom(1.1, 500, 200); step(); } mindspace.whole(); all.sort((a, b) => a - b); return { median: all[20], p95: all[38] }; })()`);
    console.log(`[selftest] every layer, ${all.items} items: layout + drawing median ${run.median.toFixed(1)} ms, 95% ${run.p95.toFixed(1)} ms`); ok('a frame with every layer takes less than a 60 Hz frame', run.median < 16, run);
    // a focus goes along from category to category, and what is not there is said
    await set('#focus-kind', 'line'); await set('#focus-line', await within(`document.querySelectorAll('#focus-line option')[1].value`)); await until('the line', async () => (await state()).near > 1); const id = (await state()).view.focus.id; await shot('v-focus');
    await pick('work'); ok('the focus goes along', (await state()).view.focus?.id === id && (await state()).near > 1, (await state()).view.focus);
    await pick('made'); ok('where it is not among the layers, the page says so', /nincs a mostani adatok között/.test(await text('#left')) && (await state()).items > 300); await clickIn('[data-act="clear-focus"]');
    // two choices, one right after the other: the last one counts
    await within(`(() => { const n = document.querySelector('#tag'); for (const v of ['all', 'known']) { n.value = v; n.dispatchEvent(new Event('change')); } })()`); await until('the last category', async () => (await state()).got === 'known'); await wait(300); ok('two choices in a row: the last one counts, picture and list agree', (await state()).got === 'known' && (await state()).bands.length > 10 && await layers() === 'QGKOWE', [await rows(), await layers()]);
    // the phone changes the category; the desktop follows with the right layers
    await click('#phone-toggle'); await until('the phone', () => inPhone(`globalThis.mindspace?.state().cells > 0`)); await inPhone(`(() => { const n = document.querySelector('#tag'); n.value = 'all'; n.dispatchEvent(new Event('change')); })()`);
    await until('the desktop to follow', async () => (await state()).got === 'all'); await wait(400); ok('a category chosen on the phone brings its layers to the desktop too', (await state()).bands.length === 21 && await inPhone(`mindspace.state().bands.length === 21 && document.documentElement.scrollWidth <= innerWidth`), await rows()); await shot('v-phone');
    await click('#phone-toggle'); await until('the save', () => saved().tag === 'all'); ok('the category is saved', saved().y === 'ring', saved());
  }
  async function viewsAgain() { await ready(); await drawn(); const s = await state(); ok('the category is back after a restart, with its layers', s.view.tag === 'all' && s.got === 'all' && s.bands.length === 21, s.view); }
  return { mindspace: use, 'mindspace-again': again, 'mindspace-full': full, 'mindspace-views': views, 'mindspace-views-again': viewsAgain };
}
