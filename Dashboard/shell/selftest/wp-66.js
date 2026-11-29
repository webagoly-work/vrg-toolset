// WP-66 probe (real Electron): the window's × next to the split buttons closes its group with every tab; the phone's palettes
// recolour the frame (computed --mv-* values and the body background) or switch the whole look (Fényjel, Grafit), and the ◐ goes
// back to a look's own palette; ui.scale zooms the frame and the home view, and the home view's rect follows the zoom.
// VRG_SHOTS=<folder>: also writes wp66-korall.png (the Beállítások sheet in Korallzátony) and wp66-scale.png (1.2×).
'use strict';
const fs = require('fs'), path = require('path');
module.exports = async function probe({ win }) {
  const errors = [], info = {};
  const { frame, views } = win.desk;
  const W = frame.webContents;
  const fjs = code => W.executeJavaScript(code);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const wait = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch (e) {} await sleep(100); } return false; };
  const SHOTS = process.env.VRG_SHOTS || '';
  frame.setPosition(-4000, 0); frame.setSize(1600, 1000); frame.showInactive();
  const shot = async name => { if (!SHOTS) return; await sleep(450); fs.mkdirSync(SHOTS, { recursive: true }); const img = await W.capturePage(); fs.writeFileSync(path.join(SHOTS, name), img.toPNG()); };
  const setting = (k, v) => fjs(`window.vrg.call('app', 'setting', ${JSON.stringify(v === undefined ? { k } : { k, v })})`);

  if (!(await wait(() => fjs(`!!(window.VRGDesk && window.VRGDesk.state().ready)`), 12000))) return { ok: false, errors: ['the VRG Asztal did not become ready'] };
  await fjs(`window.VRGDesk.setView('desktop')`);
  await wait(() => fjs(`document.querySelectorAll('#root [data-role="group"]').length > 0`));

  // ---- the window's ×: after | and —, one per group; a click closes that group, the split collapses
  const strip = await fjs(`[...document.querySelectorAll('#root [data-role="tabs"]')].map(s => [...s.querySelectorAll(':scope > button')].map(b => b.dataset.role))`);
  info.strips = strip;
  if (!strip.length || strip.some(r => r.join() !== 'split-h,split-v,close-group')) errors.push('the strip buttons are not | — ×: ' + JSON.stringify(strip));
  await fjs(`window.VRGFrame && window.VRGFrame.layout ? 0 : 0`);
  const before = await fjs(`document.querySelectorAll('#root [data-role="group"]').length`);
  if (before < 2) {                                                      // make a second window first
    await fjs(`document.querySelector('#root [data-role="split-h"]').click()`);
    await wait(() => fjs(`document.querySelectorAll('#root [data-role="group"]').length >= 2`));
  }
  const n0 = await fjs(`document.querySelectorAll('#root [data-role="group"]').length`);
  await fjs(`(() => { const g = [...document.querySelectorAll('#root [data-role="group"]')].pop(); g.querySelector('[data-role="close-group"]').click(); })()`);
  await sleep(200);
  const n1 = await fjs(`document.querySelectorAll('#root [data-role="group"]').length`);
  info.groups = [n0, n1];
  if (n1 !== n0 - 1) errors.push('the window × did not close its group: ' + n0 + ' → ' + n1);

  // ---- palettes
  const look = () => fjs(`(() => { const h = document.documentElement, cs = getComputedStyle(h); return { look: h.dataset.look || 'melyviz', pal: h.dataset.palette || '',
    bg: cs.getPropertyValue('--mv-bg').trim(), accent: cs.getPropertyValue('--mv-accent').trim(), body: getComputedStyle(document.body).backgroundColor, scheme: cs.colorScheme }; })()`);
  const own = await look();
  info.own = own;
  await fjs(`window.VRGDesk.setPalette('korall')`);
  await sleep(150);
  const k = await look();
  info.korall = k;
  if (k.look !== 'melyviz' || k.pal !== 'korall' || k.bg !== '#140a0d' || k.accent !== '#ff8a6b') errors.push('Korallzátony did not recolour the frame: ' + JSON.stringify(k));
  if (!/^rgba?\(20, 10, 13/.test(k.body)) errors.push('the body background is not Korall abyss: ' + k.body);
  const saved = await setting('ui.palette');
  if (!saved || saved.v !== 'korall') errors.push('ui.palette not saved: ' + JSON.stringify(saved));
  await fjs(`window.VRGDesk.setPalette('sekely')`);
  await sleep(100);
  const s = await look();
  if (s.scheme !== 'light' || s.bg !== '#e4f2f5') errors.push('Sekély víz is not a light frame: ' + JSON.stringify(s));
  await fjs(`window.VRGDesk.setPalette('fenyjel')`);
  await sleep(150);
  const f = await look();
  info.fenyjel = f;
  if (f.look !== 'fenyjel' || f.pal) errors.push('the Fényjel palette did not switch the look: ' + JSON.stringify(f));
  if (f.bg === '#e4f2f5') errors.push('Sekély tokens left behind under Fényjel');
  await fjs(`window.VRGDesk.setPalette('kit-grafit')`);
  await sleep(150);
  if ((await look()).look !== 'grafit') errors.push('the Grafit palette did not switch the look');
  await fjs(`window.VRGDesk.setLook('toggle')`);                         // grafit → fenyjel
  await fjs(`window.VRGDesk.setLook('toggle')`);                         // fenyjel → melyviz, its own palette
  await sleep(150);
  const back = await look();
  if (back.look !== 'melyviz' || back.pal || back.bg !== own.bg) errors.push('the ◐ did not return to the own Mélyvíz colours: ' + JSON.stringify(back));
  if ((await setting('ui.palette')).v !== 'melyviz') errors.push('the ◐ did not save the look\'s own palette');

  // ---- the Beállítások sheet: the palette list and the size row
  await fjs(`window.VRGDesk.setPalette('korall')`);
  await fjs(`document.querySelector('[data-role="sheet"]') && document.querySelector('[data-role="sheet"]').remove(); window.VRGDesk && window.VRGDesk.openSettings ? window.VRGDesk.openSettings() : null`);
  if (!(await fjs(`!!document.querySelector('[data-role="sheet"]')`))) await fjs(`(() => { const b = [...document.querySelectorAll('button')].find(x => /Beállítások/.test(x.title || x.textContent)); if (b) b.click(); })()`);
  if (await wait(() => fjs(`!!document.querySelector('[data-role="sheet"] [data-role="palettes"]')`), 3000)) {
    const sh = await fjs(`({ n: document.querySelectorAll('[data-role="palettes"] .pal').length, on: [...document.querySelectorAll('[data-role="palettes"] .pal[aria-pressed="true"]')].map(b => b.dataset.palette), range: !!document.querySelector('[data-role="ui-scale"]') })`);
    info.sheet = sh;
    if (sh.n !== 13 || sh.on.join() !== 'korall' || !sh.range) errors.push('the Beállítások sheet: ' + JSON.stringify(sh));
    await shot('wp66-korall.png');
    await fjs(`document.querySelector('[data-role="sheet-close"]').click()`);
  } else info.sheet = 'not opened by the probe (no page hook); the sheet is covered by wp-66.test.js';
  await fjs(`window.VRGDesk.setPalette('melyviz')`);

  // ---- ui.scale: the frame and the home view zoom; the home view's rect is the CSS rect × the zoom
  const homeRect = () => views.rect('home');
  const cssRect = () => fjs(`(() => { const e = document.querySelector('#root [data-view="home"]'); if (!e || e.closest('[hidden]')) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
  await fjs(`window.VRGDesk.showWindows(true)`);                          // the windows workspace, where the home pane sits
  await wait(() => fjs(`(() => { const e = document.querySelector('#root [data-view="home"]'); return !!e && e.getBoundingClientRect().width > 0; })()`), 4000);
  await setting('ui.scale', 1.2);
  await wait(async () => Math.abs(W.getZoomFactor() - 1.2) < 1e-6);
  info.zoom = W.getZoomFactor();
  if (Math.abs(W.getZoomFactor() - 1.2) > 1e-6) errors.push('the frame zoom is ' + W.getZoomFactor());
  const hv = views.get('home');
  if (hv && Math.abs(hv.webContents.getZoomFactor() - 1.2) > 1e-6) errors.push('the home view zoom is ' + hv.webContents.getZoomFactor());
  await sleep(400);
  const c = await cssRect(), r = homeRect();
  info.rects = { css: c, view: r };
  if (!c || !r || !r.w) errors.push('no visible home pane to measure: ' + JSON.stringify(info.rects));
  else if ((Math.abs(r.w - Math.round(c.w * 1.2)) > 2 || Math.abs(r.x - Math.round(c.x * 1.2)) > 2)) errors.push('the home view is not placed at the zoomed rect: ' + JSON.stringify(info.rects));
  await shot('wp66-scale.png');
  await setting('ui.scale', 1);
  await wait(async () => Math.abs(W.getZoomFactor() - 1) < 1e-6);
  if (Math.abs(W.getZoomFactor() - 1) > 1e-6) errors.push('the frame did not zoom back to 1');

  return { ok: errors.length === 0, errors, info };
};
