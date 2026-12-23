// selftest.mjs: drives the real window with real key and mouse events. Started only by tools/selftest.mjs, on a throw-away home folder.
//   phase 'use':   open the example, write, split, drag, switch, try the forbidden things, close the window
//   phase 'again': a new process finds all of it as it was left
//   phases 'sessions', 'sessions-again': the session view (selftest-sessions.mjs)
//   phases 'mindspace', 'mindspace-again', 'mindspace-views', 'mindspace-views-again', 'mindspace-full': MindSpace (selftest-mindspace.mjs)      'mindspace-faults': faults once found in it (selftest-mindspace-faults.mjs)
//   phases 'look-keep', 'look': the look and its sliders (selftest-look.mjs)
//   phase 'phone': the phone view beside the desktop copy (on a home folder of its own)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { tokensFor } from '../core/look.mjs';
import { sessionPhases } from './selftest-sessions.mjs';
import { mindspacePhases } from './selftest-mindspace.mjs';
import { mindspaceFaults } from './selftest-mindspace-faults.mjs';
import { lookPhases } from './selftest-look.mjs';
import { familyPhases } from './selftest-family.mjs';
import { AXES, START, setAxis } from '../core/mix.mjs';

const TEXT = 'Hexa jegyzet 42', LAST = ' vege';

export async function run({ app, win, phase, storage }) {
  const wc = win.webContents, bad = [];
  const ok = (what, good, seen) => { console.log(`[selftest] ${good ? 'ok  ' : 'FAIL'} ${what}${good ? '' : ' → ' + JSON.stringify(seen)}`); if (!good) bad.push(what); };
  const js = code => wc.executeJavaScript(code);
  const frame = () => wc.mainFrame.frames.find(f => f.url.startsWith('hex-app://example/') && f.name !== 'phone');
  const phone = () => wc.mainFrame.frames.find(f => f.name === 'phone');
  const inPhone = code => phone().executeJavaScript(code);
  const phoneReady = () => until('the note on the phone', () => inPhone(`document.querySelector('#note')?.disabled === false`));
  const inFrame = code => frame().executeJavaScript(code);
  const until = async (what, f) => {
    for (let i = 0; i < 100; i++) { try { if (await f()) return; } catch { /* not there yet */ } await wait(50); }
    throw new Error('waited in vain for: ' + what);
  };
  // keys go through the debugging channel: it hands them to the frame that has the focus, as a keyboard does (sendInputEvent does not)
  const cdp = (method, params) => wc.debugger.sendCommand(method, params);
  const CODES = { K: ['KeyK', 'k', 75], ',': ['Comma', ',', 188], Enter: ['Enter', 'Enter', 13], Escape: ['Escape', 'Escape', 27] };
  const key = async (name, ctrl) => {
    const [code, k, vk] = CODES[name], e = { code, key: k, windowsVirtualKeyCode: vk, modifiers: ctrl ? 2 : 0 };
    await cdp('Input.dispatchKeyEvent', { type: name === 'Enter' ? 'keyDown' : 'rawKeyDown', ...(name === 'Enter' ? { text: '\r' } : {}), ...e });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...e });
  };
  const type = async text => { for (const c of text) await cdp('Input.dispatchKeyEvent', { type: 'char', text: c }); };
  const middle = s => js(`(() => { const r = document.querySelector(${JSON.stringify(s)}).getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; })()`);
  const mouse = (t, p) => wc.sendInputEvent({ type: t, ...p, button: 'left', clickCount: 1 });
  const click = async s => { const p = await middle(s); mouse('mouseMove', p); mouse('mouseDown', p); mouse('mouseUp', p); };
  const drag = async (s, dx, dy) => {
    const p = await middle(s), q = { x: p.x + dx, y: p.y + dy };
    mouse('mouseMove', p); mouse('mouseDown', p);
    for (let i = 1; i <= 5; i++) { wc.sendInputEvent({ type: 'mouseMove', x: Math.round(p.x + dx * i / 5), y: Math.round(p.y + dy * i / 5), button: 'left', modifiers: ['leftButtonDown'] }); await wait(20); }
    mouse('mouseUp', q); await wait(150);
  };
  const shot = async name => {
    if (!process.env.HEX_SHOTS) return;
    for (let i = 0; i < 5; i++) {                                    // a picture can fail while the window is still being drawn
      await wait(300);
      try { fs.writeFileSync(path.join(process.env.HEX_SHOTS, name + '.png'), (await wc.capturePage()).toPNG()); return; } catch (e) { console.log('[selftest] no picture yet: ' + e.message); }
    }
  };
  const choose = async text => { await key('K', true); await until('the palette', () => js(`document.querySelector('#palette').open`)); await type(text); await wait(100); await key('Enter'); };
  // the colours really painted, against the engine's own answer for the saved mix
  const wears = async where => {
    const t = tokensFor(storage.settings().mix), rgb = h => 'rgb(' + [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(', ') + ')';
    const seen = await where(`(() => { const s = getComputedStyle(document.body); return [s.color, s.backgroundColor]; })()`);
    return seen[0] === rgb(t['--hx-ink']) && seen[1] === rgb(t['--hx-bg']);
  };
  let last = null;                                                  // what a phase still has to do once the window was asked to close
  const errors = [];
  wc.on('console-message', d => { if (d.level === 'error') errors.push(d.message); });
  const noteReady = () => until('the note', () => inFrame(`document.querySelector('#note')?.disabled === false`));

  try {
    win.setPosition(-3000, 0); win.showInactive();                    // drawn, but out of the way
    wc.debugger.attach('1.3');                                       // the page believes it has the focus, the user's own window keeps it
    await until('the shell', () => js(`'ready' in document.documentElement.dataset`));
    await cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
    last = await { use, again, phone: phoneView, ...sessionPhases({ ok, js, wc, win, key, type, click, shot, choose, storage, cdp }),
      ...familyPhases({ ok, js, wc, click, shot, choose, storage, cdp }),
      ...mindspacePhases({ ok, js, wc, key, click, shot, choose, storage, cdp }), ...mindspaceFaults({ ok, js, wc, key, click, shot, choose, storage, cdp }),
      ...lookPhases({ ok, js, win, inFrame, noteReady, choose, key, shot, storage, cdp }) }[phase]();
  } catch (e) { ok('ran to the end', false, e.message); await shot('failed-' + phase); }

  async function use() {
    ok('starts with one empty pane', await js(`document.querySelectorAll('.pane').length === 1 && !document.querySelector('iframe')`));
    await shot('1-empty');
    await choose('pelda');                                          // without the accent
    await noteReady();
    ok('the palette opens the example', true);
    await until('the focus on the example', () => js(`document.activeElement.tagName === 'IFRAME'`));
    await inFrame(`document.querySelector('#note').focus()`);
    await type(TEXT);
    await until('the first save', () => fs.readFileSync(path.join(storage.home, 'data/features/example/note.json'), 'utf8').includes(TEXT));
    ok('typed text is saved to its file', true);
    ok('the feature wears the look of the starting mix', await wears(inFrame));
    ok('the shell wears it too', await wears(js));
    ok('HEX\'s own label and data fonts are loaded', await js(`(async () => { await document.fonts.ready; const s = getComputedStyle(document.documentElement); const on = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')); return ['--hx-font-label', '--hx-font-data'].every(p => on.includes(s.getPropertyValue(p).split(',')[0].replace(/["']/g, '').trim())); })()`));

    // doors that must be shut
    ok('no Node and no shell door in a feature', await inFrame(`typeof require === 'undefined' && typeof process === 'undefined' && typeof hexShell === 'undefined'`));
    ok('no Node in the shell page', await js(`typeof require === 'undefined' && typeof process === 'undefined' && typeof ipcRenderer === 'undefined'`));
    const refused = code => inFrame(`(async () => { try { return await (${code}); } catch { return 'refused'; } })()`);
    let hits = 0;
    const server = http.createServer((q, a) => { hits++; a.setHeader('access-control-allow-origin', '*'); a.end('x'); });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    ok('a feature cannot reach the network', await refused(`fetch(${JSON.stringify(url)}).then(() => 'reached')`) === 'refused');
    ok('the pages\' session cannot either', await wc.session.fetch(url).then(() => 'reached', () => 'refused') === 'refused');
    ok('a real local server saw no request', hits === 0, hits);
    server.close();
    ok('a feature cannot read another host', await refused(`fetch('hex-app://shell/index.html').then(r => r.text())`) === 'refused');
    ok('a feature cannot look into the shell', await refused(`Promise.resolve(parent.document.title)`) === 'refused');
    ok('a feature cannot open a window', await refused(`Promise.resolve(window.open('https://example.invalid/') === null ? 'refused' : 'opened')`) === 'refused');
    for (const to of ['https://example.invalid/', 'hex-app://shell/index.html']) await inFrame(`void (location.href = ${JSON.stringify(to)})`);
    await inFrame(`(() => { try { top.location.href = 'https://example.invalid/'; } catch {} })()`);
    await js(`void (location.href = 'https://example.invalid/')`);
    await wait(400);
    ok('nothing leaves its place', wc.getURL() === 'hex-app://shell/index.html' && !!frame() && await inFrame(`document.querySelector('#note').value`) === TEXT, [wc.getURL(), wc.mainFrame.frames.map(f => f.url)]);
    const say = (name, arg) => js(`hexShell.call(${JSON.stringify(name)}, ${JSON.stringify(arg)})`);
    for (const [name, arg] of [['doc.read', { feature: 'example', name: 'other' }], ['doc.write', { feature: 'nobody', name: 'note', data: 1 }], ['doc.read', { feature: '../x', name: 'note' }],
      ['settings.set', { key: 'connectors', value: { x: true } }], ['settings.set', { key: 'mix', value: { west: 1 } }], ['layout.set', {}], ['app.unknown', {}]]) {
      const r = await say(name, arg);
      ok('refused: ' + name + ' ' + JSON.stringify(arg), r.ok === false && r.code === 'bad-request', r);
    }

    // panes and dividers, with the focus inside the feature when Ctrl+K is pressed
    await inFrame(`window.stamp = 7`);
    wc.focus(); await js(`document.querySelector('iframe').focus()`);
    await choose('jobbra');
    await until('two panes', () => js(`document.querySelectorAll('.pane').length === 2`));
    ok('Ctrl+K works from inside a feature', true);
    await wait(300);                                                 // time for a late focus message from the feature
    ok('the new pane is the active one', storage.layout().active === 'p2' && await js(`document.activeElement.closest('.pane')?.dataset.pane`) === 'p2', storage.layout().active);
    const before = storage.layout().root.ratio;
    await drag('#work > .divider', 160, 0);
    const after = storage.layout().root.ratio;
    ok('a dragged divider moves and is saved', after > before + 0.05, [before, after]);
    await drag('#work > .divider', -260, 0);                         // over the feature's page
    ok('dragging over a feature works', storage.layout().root.ratio < after - 0.1, storage.layout().root.ratio);
    await drag('#nav-divider', 60, 0);
    ok('the feature list can be resized', storage.layout().nav === 260, storage.layout().nav);
    ok('splitting did not reload the feature', await inFrame(`window.stamp`) === 7);
    await shot('2-split');
    await click('#dividers-toggle'); await wait(200);
    const still = storage.layout().root.ratio;
    await drag('#work > .divider', 100, 0);
    ok('with the dividers off nothing moves', storage.settings().dividers === false && storage.layout().root.ratio === still, storage.layout().root.ratio);

    await key('K', true); await wait(150); await type('p'); await shot('3-palette'); await key('Escape'); await wait(100);
    await key(',', true); await until('the settings', () => js(`document.querySelector('#settings').open`));
    await js(`(() => { const s = document.querySelector('[data-axis="hex"]'); s.value = 0.7; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); })()`);
    await wait(150);
    ok('the mix is saved as hex-mix v1, with its two scales', JSON.stringify(storage.settings().mix) === JSON.stringify({ format: 'hex-mix', version: 1, west: 0.125, hex: 0.7, tech: 0.1, machine: 0.075, detail: START.detail, motion: START.motion }), storage.settings().mix);
    ok('the new mix changes the shell and the feature at once', await wears(js) && await wears(inFrame));
    await shot('4-settings');
    const specks = () => js(`HexSpecks.stats()`), scale = (k, v) => js(`(() => { const s = document.querySelector('[data-axis="${k}"]'); s.value = ${v}; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); })()`);
    ok('at the start value nothing flies in the frame', !(await specks()).running && START.motion === .5, await specks());
    await scale('motion', 1); await wait(400);
    const high = await specks();
    ok('high motion: the swarm and the active pane\'s particles', high.quiet || (high.running && high.lock === 1 && high.swarm > 0 && high.specks > 0), high);
    ok('the scale is saved, and the four weights stay', storage.settings().mix.motion === 1 && storage.settings().mix.hex === .7, storage.settings().mix);
    await shot('4b-motion'); await key('Escape'); await wait(300); await shot('4c-swarm'); await key(',', true); await wait(200);
    await scale('motion', 0); await wait(300);
    ok('no motion: nothing runs', !(await specks()).running, await specks());
    await scale('motion', START.motion);
    await key('Escape'); await wait(100);
    if (process.env.HEX_SHOTS) {                                     // pictures of the four pure looks; the saved mix is not touched
      const wear = async mix => { const set = `for (const [k, v] of Object.entries(${JSON.stringify(tokensFor(mix))})) document.documentElement.style.setProperty(k, v)`; await js(set); await inFrame(set); };
      for (const a of AXES) { await wear(setAxis(storage.settings().mix, a, 1)); await shot('look-' + a); }
      await wear(storage.settings().mix);
    }

    await js(`document.querySelector('iframe').focus()`);            // the phone follows the active pane
    await until('the example\'s pane', () => storage.layout().active === 'p1');
    await click('#phone-toggle'); await phoneReady();
    await js(`document.querySelector('#phone .word').click()`); await wait(150);
    ok('without mirroring it keeps its own feature', storage.settings().phone.mirror === false && storage.settings().phone.feature === 'example', storage.settings().phone);
    await shot('9-phone-split');

    // type and close at once: the half-second save of the example has not run yet
    await js(`document.querySelector('iframe').focus()`);
    await inFrame(`(() => { const n = document.querySelector('#note'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); })()`);
    await type(LAST);
    await until('the last letters', () => inFrame(`document.querySelector('#note').value.endsWith(${JSON.stringify(LAST)})`));
    console.log('[selftest] closing with unsaved text');
  }

  async function phoneView() {
    await choose('pelda'); await noteReady();
    await until('the focus on the example', () => js(`document.activeElement.tagName === 'IFRAME'`));
    await inFrame(`document.querySelector('#note').focus()`);
    await type(TEXT);
    await until('the first save', () => fs.readFileSync(path.join(storage.home, 'data/features/example/note.json'), 'utf8').includes(TEXT));
    // the phone view: the same feature a second time, at a phone's size, both ways in step
    const width = win.getBounds().width, workWidth = () => js(`document.querySelector('#work').clientWidth`), work = await workWidth();
    await inFrame(`window.stamp = 5`);
    await click('#phone-toggle');
    await phoneReady(); await wait(200);
    const took = win.getBounds().width - width;
    // off-screen, Electron gives a resized frameless window 16 px too much inside; on a visible screen it is exact
    ok('the window made room for the phone view', took === storage.settings().phone.grew && took === 387 && [0, 16].includes(await workWidth() - work), [took, work, await workWidth()]);
    ok('opening it did not reload the desktop copy', await inFrame(`window.stamp`) === 5);
    ok('the page has a phone\'s size there', await inPhone(`innerWidth + 'x' + innerHeight + document.documentElement.dataset.hexDevice`) === '412x815phone', await inPhone(`innerWidth + 'x' + innerHeight`));
    ok('it fits into the panel', await js(`(() => { const a = document.querySelector('#phone .room').getBoundingClientRect(), b = document.querySelector('#phone .stage').getBoundingClientRect(); return a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom; })()`));
    ok('and shows the same note', await inPhone(`document.querySelector('#note').value`) === TEXT);
    await js(`document.querySelector('#phone iframe').focus()`);
    await inPhone(`(() => { const n = document.querySelector('#note'); n.focus(); n.setSelectionRange(0, 0); })()`);
    await type('Mobil ');
    await until('the phone\'s text on the desktop', () => inFrame(`document.querySelector('#note').value === ${JSON.stringify('Mobil ' + TEXT)}`));
    await inFrame(`(() => { const n = document.querySelector('#note'); n.value = ${JSON.stringify(TEXT)}; n.dispatchEvent(new Event('input')); })()`);
    await until('the desktop\'s text on the phone', () => inPhone(`document.querySelector('#note').value === ${JSON.stringify(TEXT)}`));
    ok('typing goes both ways', fs.readFileSync(path.join(storage.home, 'data/features/example/note.json'), 'utf8').includes(JSON.stringify(TEXT)));
    ok('the phone copy has the same walls', await inPhone(`typeof require === 'undefined' && typeof hexShell === 'undefined'`));
    await shot('6-phone');
    await click('#phone [title="Elforgatás"]'); await wait(200);
    ok('it can be turned', await inPhone(`innerWidth`) === 915, await inPhone(`innerWidth`));
    await shot('7-phone-turned');
    await click('#phone [title="Elforgatás"]');
    await js(`(() => { const s = document.querySelector('#phone select'); s.value = 'small'; s.dispatchEvent(new Event('change')); })()`); await wait(200);
    ok('another phone can be chosen', await inPhone(`innerWidth`) === 360 && storage.settings().phone.device === 'small', storage.settings().phone);
    const wide = storage.settings().phone.width;
    await drag('#phone-divider', -60, 0);
    ok('the panel can be resized', storage.settings().phone.width === wide + 60, storage.settings().phone.width);
    await drag('#phone-divider', 60, 0);
    await click('#phone .home'); await wait(150);
    ok('its HEX button lists the features', await js(`!document.querySelector('#phone .list').hidden`));
    await shot('8-phone-list');
    await click('#phone .list button'); await wait(150);
    ok('choosing one goes back to it', await js(`document.querySelector('#phone .list').hidden`));
    await click('#phone-toggle');
    await until('the phone view to close', async () => !phone() && win.getBounds().width === width);
    ok('closing gives the room back', true);
  }

  async function again() {
    await noteReady();
    const text = await inFrame(`document.querySelector('#note').value`);
    ok('the note is back, with what was typed right before closing', text === TEXT + LAST, text);
    ok('the panes are back', await js(`document.querySelectorAll('.pane').length === 2`) && storage.layout().nav === 260, storage.layout());
    await phoneReady();
    ok('the phone view is back, with the same note', await inPhone(`document.querySelector('#note').value`) === TEXT + LAST && await inPhone(`innerWidth`) === 412);
    ok('the phone copy wears the saved mix', await wears(inPhone));
    ok('the dividers are still off', await js(`document.body.classList.contains('locked')`));
    ok('the mix is back', storage.settings().mix.hex === 0.7 && await wears(js) && await wears(inFrame), storage.settings().mix);
    await choose('datum');
    const today = new Date().toLocaleDateString('hu-HU');
    await until('the date', () => inFrame(`document.querySelector('#note').value.includes(${JSON.stringify(today)})`));
    ok('a feature\'s own command runs from the palette', true);
    await shot('5-again');
  }

  // Errors the forbidden steps cause are expected; any other is a fault.
  const odd = errors.filter(m => !/Content Security Policy|ERR_BLOCKED_BY_CLIENT|example\.invalid|Unsafe attempt|Failed to load resource|Not allowed to load/.test(m));
  ok('no other error in the pages', !odd.length, odd);
  win.on('closed', () => app.exit(bad.length ? 1 : 0));
  win.close();
  if (typeof last === 'function') await last();
}
