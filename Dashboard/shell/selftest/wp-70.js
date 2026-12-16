// WP-70 probe (real Electron, temp home): the Kedvencek. The Irányítópult's first section lists them (the Rövidkódok box among them);
// a ☆ on a tile stars it and the list follows (fav.changed); the keyboard moves (Alt+↑), renames (F2, Enter) and removes (Del) a row;
// ＋ Hozzáadás finds a powerword and Enter stars it; opening a word copies it (the clipboard is stubbed: a selftest never touches the
// real one); the ★ of the top strip opens the popover over hidden native views and Esc closes it; export → import merges back; and
// the Rövidkódok card itself shows its stars through vrg-app://powerwords/__vrg/fav and a click there reaches the same list.
// VRG_SHOTS=<folder>: favorites-dashboard.png and favorites-popover.png.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = async function probe({ win }) {
  const errors = [], info = {};
  const { frame, views } = win.desk;
  const W = frame.webContents;
  const fjs = code => W.executeJavaScript(code);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const wait = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch (e) {} await sleep(80); } return false; };
  const SHOTS = process.env.VRG_SHOTS || '';
  frame.setPosition(-4000, 0); frame.setSize(1600, 1000); frame.showInactive();
  if (SHOTS) { try { W.setBackgroundThrottling(false); } catch (e) {} }
  const shot = async name => {
    if (!SHOTS) return;
    try { frame.setPosition(0, 0); frame.showInactive(); await sleep(600); try { W.invalidate(); } catch (e) {} await sleep(300); fs.mkdirSync(SHOTS, { recursive: true }); fs.writeFileSync(path.join(SHOTS, name), (await W.capturePage()).toPNG()); }
    catch (e) { info.shotError = e.message; } finally { frame.setPosition(-4000, 0); }
  };
  const refs = () => fjs(`window.VRGFav.items().map(x => x.ref)`);
  const key = (sel, k, mods) => fjs(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.focus(); e.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true, ${mods || ''} })); return true; })()`);

  if (!(await wait(() => fjs(`!!(window.VRGDesk && window.VRGDesk.state().ready && window.VRGFav)`), 12000))) return { ok: false, errors: ['the Asztal is not ready, or favorites.js is not on the frame page'] };
  await fjs(`window.VRGDesk.setLevel('dev')`);
  await fjs(`window.VRGDesk.setView('dashboard')`);
  await fjs(`window.VRGFav.refresh()`);
  // the temp home keeps its file between runs: make sure the Rövidkódok box is there, and nothing else this probe adds
  for (const r of await refs()) if (r !== 'cat:powerwords') await fjs(`window.VRGFav.remove(${JSON.stringify(r)})`);
  if (!(await refs()).includes('cat:powerwords')) await fjs(`window.VRGFav.toggle('cat:powerwords', 'Rövidkódok')`);
  await fjs(`window.VRGDesk.render(); true`);

  // ---- the section: first, with the box in it
  if (!(await wait(() => fjs(`!!document.querySelector('#sec-kedvencek [data-fav="cat:powerwords"]')`)))) errors.push('the Kedvencek section does not list the Rövidkódok box');
  info.firstSection = await fjs(`(document.querySelector('.dash-sec') || {}).dataset && document.querySelector('.dash-sec').dataset.section`);
  if (info.firstSection !== 'kedvencek') errors.push('the first section is ' + info.firstSection);

  // ---- a ☆ on a tile
  const tileId = await fjs(`(() => { const b = [...document.querySelectorAll('.tile[data-id] > .fav-star[aria-pressed="false"]')][0]; return b ? b.closest('.tile').dataset.id : ''; })()`);
  info.tile = tileId;
  if (!tileId) errors.push('no ☆ on any tile');
  else {
    await fjs(`document.querySelector('.tile[data-id="${tileId}"] > .fav-star').click()`);
    if (!(await wait(async () => (await refs()).includes('cat:' + tileId)))) errors.push('the tile star did not add cat:' + tileId);
    if (!(await wait(() => fjs(`document.querySelector('.tile[data-id="${tileId}"] > .fav-star').getAttribute('aria-pressed') === 'true' && !!document.querySelector('#sec-kedvencek [data-fav="cat:${tileId}"]')`), 3000))) errors.push('the star and the list did not follow');
    info.starColour = await fjs(`(() => { const p = document.createElement('i'); document.body.append(p); p.style.color = 'var(--mv-warm)'; const w = getComputedStyle(p).color; p.remove(); return { star: getComputedStyle(document.querySelector('.tile[data-id="${tileId}"] > .fav-star')).color, warm: w }; })()`);
    if (info.starColour.star !== info.starColour.warm) errors.push('a pressed star is not --mv-warm: ' + JSON.stringify(info.starColour));
  }

  // ---- keyboard: Alt+↑ moves, F2 renames, Del removes
  const R = 'cat:' + tileId;
  if (tileId) {
    await key(`#sec-kedvencek .fav-row[data-fav="${R}"]`, 'ArrowUp', 'altKey: true');
    if (!(await wait(async () => (await refs())[0] === R, 3000))) errors.push('Alt+↑ did not move the row up: ' + JSON.stringify(await refs()));
    await key(`#sec-kedvencek .fav-row[data-fav="${R}"]`, 'F2');
    if (!(await wait(() => fjs(`!!document.querySelector('#sec-kedvencek [data-role="fav-rename"]')`), 3000))) errors.push('F2 gave no rename field');
    else {
      await fjs(`(() => { const i = document.querySelector('#sec-kedvencek [data-role="fav-rename"]'); i.value = 'Próbanév'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
      if (!(await wait(() => fjs(`(window.VRGFav.items().find(x => x.ref === ${JSON.stringify(R)}) || {}).label === 'Próbanév'`), 3000))) errors.push('Enter did not save the new name');
    }
    await wait(() => fjs(`!!document.querySelector('#sec-kedvencek .fav-row[data-fav="${R}"]:not(.editing)')`), 2000);
    await key(`#sec-kedvencek .fav-row[data-fav="${R}"]`, 'Delete');
    if (!(await wait(async () => !(await refs()).includes(R), 3000))) errors.push('Del did not remove the row');
  }

  // ---- ＋ Hozzáadás → a powerword, Enter
  await fjs(`document.querySelector('#sec-kedvencek [data-role="fav-add"]').click()`);
  if (!(await wait(() => fjs(`!!document.querySelector('#sec-kedvencek [data-role="fav-add-q"]')`), 3000))) errors.push('＋ gave no search field');
  else {
    await wait(() => fjs(`!!document.querySelector('#sec-kedvencek [data-role="fav-add-list"] [data-pick]')`), 5000);
    await fjs(`(() => { const i = document.querySelector('#sec-kedvencek [data-role="fav-add-q"]'); i.value = 'LAND'; i.dispatchEvent(new Event('input')); return true; })()`);
    info.pickFirst = await fjs(`(document.querySelector('#sec-kedvencek [data-role="fav-add-list"] [aria-selected="true"]') || {}).dataset && document.querySelector('#sec-kedvencek [data-role="fav-add-list"] [aria-selected="true"]').dataset.pick`);
    await key('#sec-kedvencek [data-role="fav-add-q"]', 'Enter');
    if (!(await wait(async () => (await refs()).includes('word:LAND'), 3000))) errors.push('the picker did not star LAND (first pick: ' + info.pickFirst + ')');
  }
  // ---- opening a word copies it (stubbed clipboard)
  info.copied = await fjs(`(async () => { navigator.clipboard.writeText = async t => { window.__favCopied = t; }; await window.VRGFav.open('word:LAND'); return window.__favCopied || ''; })()`);
  if (info.copied !== 'LAND') errors.push('opening word:LAND did not copy it: ' + info.copied);
  await shot('favorites-dashboard.png');

  // ---- the ★ popover in the Desktop view, over hidden native views; Esc closes it
  await fjs(`window.VRGDesk.setView('desktop')`);
  await sleep(200);
  if (!(await fjs(`!!document.querySelector('[data-role="topstrip"] [data-role="fav-button"]')`))) errors.push('no ★ in the top strip');
  else {
    await fjs(`document.querySelector('[data-role="topstrip"] [data-role="fav-button"]').click()`);
    if (!(await wait(() => fjs(`!!document.querySelector('[data-role="fav-pop"] .fav-row')`), 3000))) errors.push('the popover shows no rows');
    if (!views.isHidden()) errors.push('the native views stay over the popover');
    await shot('favorites-popover.png');
    await fjs(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); true`);
    if (!(await wait(() => fjs(`!document.querySelector('[data-role="fav-pop"]')`), 2000))) errors.push('Esc did not close the popover');
    if (views.isHidden()) errors.push('the native views did not come back');
    await fjs(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, altKey: true, bubbles: true, cancelable: true })); true`);
    if (!(await wait(() => fjs(`!!document.querySelector('[data-role="fav-pop"]')`), 2000))) errors.push('Ctrl+Alt+F did not open the popover');
    await fjs(`window.VRGFav.closePopover(); true`);
  }

  // ---- export, remove, import merges it back
  const ex = await fjs(`window.VRGFav.exportFav()`);
  if (!ex || !ex.ok) errors.push('export: ' + JSON.stringify(ex));
  await fjs(`window.VRGFav.remove('word:LAND')`);
  const im = await fjs(`window.VRGFav.importFav()`);
  info.import = im;
  if (!im || !im.ok || im.added !== 1 || !(await refs()).includes('word:LAND')) errors.push('import did not merge LAND back: ' + JSON.stringify(im));

  // ---- the Rövidkódok card: its stars through the door, a click lands in the same list
  await fjs(`window.VRGDesk.open('powerwords')`);
  if (!(await wait(() => views.has('app:powerwords'), 10000))) errors.push('the powerwords view was not made');
  else {
    const v = views.get('app:powerwords'), V = c => v.webContents.executeJavaScript(c);
    await wait(() => V(`document.body.dataset.ready === '1'`), 8000);
    info.card = await V(`({ fav: document.body.dataset.fav || '', on: [...document.querySelectorAll('.row .star[aria-pressed="true"]')].map(b => b.closest('.row').dataset.word) })`);
    if (info.card.fav !== '1') errors.push('the card did not find its Kedvencek door');
    if (!info.card.on.includes('LAND')) errors.push('the card does not show LAND starred: ' + JSON.stringify(info.card.on));
    await V(`document.querySelector('.row[data-word="SITREP"] .star').click(); true`);
    if (!(await wait(async () => (await refs()).includes('word:SITREP'), 4000))) {
      errors.push('a star in the card did not reach the list (fav.changed)');
      info.doorPost = await V(`fetch('/__vrg/fav', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ word: 'SITREP', on: true }) }).then(async r => r.status + ' ' + await r.text(), e => 'err ' + e.message)`);
      info.cardToast = await V(`document.getElementById('toast').textContent`);
    }
    await V(`document.querySelector('.row[data-word="SITREP"] .star').click(); true`);
    await wait(async () => !(await refs()).includes('word:SITREP'), 3000);
  }
  await fjs(`window.VRGFav.remove('word:LAND')`);
  info.final = await refs();
  return { ok: !errors.length, errors, info };
};
