// WP-69 probe (real Electron, temp home): the Rövidkódok box on by default. At the Dev level the Claude munka and Dev/Code presets
// carry a 1 × 1 cat:powerwords window; a new sheet from Claude munka opens it as an in-shell app view on vrg-app://powerwords/, the
// card reads powerwords.json (86 words), its filter chips and search work, a click on a word copies it (the clipboard is stubbed
// in the view: a selftest never touches the real clipboard), the Mélyvíz colours are computed, and the view sits in its 1 × 1 cell.
// VRG_SHOTS=<folder>: powerwords-sheet.png (the frame) and powerwords-box.png (the box itself).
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
  const save = async (wc, name) => { if (!SHOTS) return; await sleep(400); try { wc.invalidate(); } catch (e) {} await sleep(300); fs.mkdirSync(SHOTS, { recursive: true }); fs.writeFileSync(path.join(SHOTS, name), (await wc.capturePage()).toPNG()); };

  if (!(await wait(() => fjs(`!!(window.VRGDesk && window.VRGDesk.state().ready && window.VRGSheets)`), 12000))) return { ok: false, errors: ['the VRG Asztal did not become ready'] };
  await fjs(`window.VRGDesk.setLevel('dev')`);
  await fjs(`window.VRGDesk.setView('desktop')`);
  await sleep(300);

  // ---- the presets: both carry the box, 1 × 1
  const pres = await fjs(`window.VRGSheets.presets().filter(p => ['claude', 'devcode'].includes(p.id)).map(p => ({ id: p.id, pw: p.wins.filter(w => w.open === 'cat:powerwords').map(w => w.w + 'x' + w.h) }))`);
  info.presets = pres;
  for (const id of ['claude', 'devcode']) { const p = pres.find(x => x.id === id); if (!p || p.pw.join() !== '1x1') errors.push(id + ' preset has no 1x1 powerwords window: ' + JSON.stringify(p)); }
  const listed = await fjs(`(window.VRGDesk.items() || []).filter(i => i.id === 'powerwords').map(i => ({ win: i.win, opens: i.opens }))`);
  if (!listed.length || !listed[0].win) errors.push('the catalog item powerwords is not a window at the Dev level: ' + JSON.stringify(listed));

  // ---- a sheet from Claude munka: the box opens with it
  await fjs(`window.VRGSheets.newSheet(window.VRGSheets.presets().find(p => p.id === 'claude'))`);
  if (!(await wait(() => fjs(`(() => { const d = window.VRGSheets.doc(); const s = d.sheets.find(q => q.id === d.active); return !!s && s.wins.length === 4; })()`), 10000)))
    errors.push('Claude munka opens 4 windows: ' + JSON.stringify(await fjs(`window.VRGSheets.state()`)));
  if (!(await wait(() => views.has('app:powerwords'), 10000))) return { ok: false, errors: [...errors, 'the powerwords view was not made'], info };
  const v = views.get('app:powerwords');
  const V = code => v.webContents.executeJavaScript(code);
  await wait(() => v.webContents.getURL().startsWith('vrg-app://powerwords/') && !v.webContents.isLoading(), 8000);
  info.url = v.webContents.getURL();
  if (info.url !== 'vrg-app://powerwords/docs/research/powerwords/powerwords.html') errors.push('the box loads in-shell: ' + info.url);
  if (!(await wait(() => V(`document.body.dataset.ready === '1'`), 8000))) return { ok: false, errors: [...errors, 'the card did not get ready'], info };
  info.card = await V(`({ title: document.title, rows: document.querySelectorAll('.row').length, chips: [...document.querySelectorAll('[data-filter]')].map(b => b.dataset.filter + ':' + b.textContent), fav: document.body.dataset.fav || '', state: window.VRGPowerwordsCard.state() })`);
  if (info.card.rows !== 86) errors.push('the card shows ' + info.card.rows + ' of 86 words');
  if (!/Rövidkódok/.test(info.card.title)) errors.push('title: ' + info.card.title);
  const above = await V(`fetch('/docs/desktop/LOG.md').then(r => r.status, () => 'refused')`);
  if (above === 200) errors.push('the powerwords origin reads outside its folder');

  // ---- filter, search, copy (stubbed), colours
  await V(`document.querySelector('[data-filter="proposed"]').click()`); await sleep(100);
  info.proposedFirst = await V(`(document.querySelector('.row') || {}).dataset && document.querySelector('.row').dataset.word`);
  if (info.proposedFirst !== 'LINE') errors.push('Javasolt starts with LINE: ' + info.proposedFirst);
  const typeQ = t => V(`(() => { const q = document.querySelector('[data-role="q"]'); q.value = ${JSON.stringify(t)}; q.dispatchEvent(new Event('input')); return true; })()`);
  await V(`document.querySelector('[data-filter="all"]').click(); true`);
  await typeQ('premortem'); await sleep(100);
  info.search = await V(`[...document.querySelectorAll('.row')].map(r => r.dataset.word)`);
  if (info.search[0] !== 'PREMORTEM') errors.push('search premortem: ' + JSON.stringify(info.search));
  info.copied = await V(`(async () => { navigator.clipboard.writeText = async t => { window.__copied = t; }; document.querySelector('.row .w').click(); await new Promise(r => setTimeout(r, 50)); return window.__copied || ''; })()`);
  if (info.copied !== 'PREMORTEM') errors.push('a click on the word copies it: ' + JSON.stringify(info.copied));
  await typeQ(''); await sleep(100);
  info.colours = await V(`(() => { const c = s => { const e = document.querySelector(s); return e ? getComputedStyle(e).color : null; };
    return { wordB: c('.row[data-set="B"] .w'), wordA: c('.row[data-set="A"] .w'), bg: getComputedStyle(document.body).backgroundColor, chip: getComputedStyle(document.querySelector('[data-filter="all"]')).backgroundColor }; })()`);
  if (info.colours.wordB !== 'rgb(147, 211, 230)' || info.colours.bg !== 'rgb(10, 20, 28)' || info.colours.chip !== 'rgb(147, 211, 230)') errors.push('Mélyvíz colours: ' + JSON.stringify(info.colours));

  // ---- the view sits in its 1 × 1 window (bottom right)
  const s = await fjs(`(() => { const d = window.VRGSheets.doc(); return d.sheets.find(q => q.id === d.active).wins.find(w => w.open === 'cat:powerwords') || null; })()`);
  info.tile = s && s.c + ',' + s.r + ' ' + s.w + 'x' + s.h;
  if (info.tile !== '3,3 1x1') errors.push('the box tile: ' + info.tile);
  const box = s && await fjs(`(() => { const e = document.querySelector('[data-win="${s.id}"] [data-role="sh-body"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
  await fjs(`window.dispatchEvent(new Event('resize')); true`);
  await wait(() => { const q = views.rect('app:powerwords'); return q && q.w > 0; }, 5000);
  const vr = views.rect('app:powerwords');
  if (!vr || !vr.w) info.whyHidden = await fjs(`JSON.stringify({ st: window.VRGSheets.state(), holding: window.VRGSheets.holding && window.VRGSheets.holding(), view: window.VRGDesk.state(), menus: document.querySelectorAll('[data-role="sh-menu"], [data-role="top-menu"]').length })`);
  const near = (a, b) => Math.abs(a - b) <= 4;
  if (!box || !vr || !(near(vr.x, box.x) && near(vr.w, box.w) && near(vr.h, box.h))) errors.push('the view sits in its 1 × 1 window: ' + JSON.stringify({ vr, box }));
  // a view off-screen has no display surface: for the shots only, the window comes on screen for a moment
  if (SHOTS) {
    try { frame.setPosition(0, 0); frame.showInactive(); await sleep(700); await save(W, 'powerwords-sheet.png'); }
    catch (e) { info.shotError = e.message; }
    finally { frame.setPosition(-4000, 0); }
  }
  return { ok: !errors.length, errors, info };
};
