// WP-61b probe (real Electron; Iris, Dev Night 2026-12-15): the Talca (the Asztal view's bottom dock) shows each program with
// its VRG Mobile icon over one whole word, at the same bar height. Mélyvíz first, then the Fényjel look (the chrome must keep
// the words and only fill an icon-less slot), then a crowded dock: open windows and a narrow frame drop the words to
// icon-only before anything goes into ⋯, and nothing sticks out of the bar. VRG_SHOTS=<folder>: writes talca-*.png.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = async function probe({ win }) {
  const errors = [], info = {};
  const { frame } = win.desk;
  const W = frame.webContents;
  const fjs = code => W.executeJavaScript(code);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const wait = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch (e) {} await sleep(100); } return false; };
  const SHOTS = process.env.VRG_SHOTS || '';
  frame.setPosition(-4000, 0); frame.setSize(1500, 950); frame.showInactive();
  const shot = async name => {
    if (!SHOTS) return;
    await sleep(500);
    const r = await fjs(`(() => { const b = document.querySelector('[data-role="dock"]').getBoundingClientRect(); return { x: 0, y: Math.max(0, Math.floor(b.top) - 40), width: Math.ceil(window.innerWidth), height: Math.ceil(b.height) + 40 }; })()`);
    fs.mkdirSync(SHOTS, { recursive: true });
    const img = await W.capturePage(r);
    fs.writeFileSync(path.join(SHOTS, name), img.toPNG());
  };
  const dockState = () => fjs(`(() => {
    const d = document.querySelector('[data-role="dock"]'), db = d.getBoundingClientRect(), cs = getComputedStyle(d);
    const L = db.left + parseFloat(cs.paddingLeft), R = db.right - parseFloat(cs.paddingRight);
    const vis = [...d.children].filter(e => !e.hidden && e.offsetWidth);
    const pins = [...d.querySelectorAll(':scope > button[data-id]')].map(b => { const w = b.querySelector(':scope > .tlc-w'), ic = b.querySelector(':scope > .tlc-ic'), r = b.getBoundingClientRect();
      return { id: b.dataset.id, tlc: b.classList.contains('tlc'), hidden: b.hidden, icon: ic ? (ic.querySelector('svg') ? ic.querySelector('svg').dataset.icon : 'text:' + ic.textContent) : null,
        word: w ? w.textContent : null, wordShown: !!(w && w.offsetWidth), cut: !!(w && w.offsetWidth && w.scrollWidth > w.clientWidth + 1), h: Math.round(r.height), w: Math.round(r.width) }; });
    const wins = [...d.querySelectorAll(':scope > button.win')].map(b => { const s = b.querySelector(':scope > .tlc-ic svg'); return { icon: s ? s.dataset.icon : null, lbl: (b.querySelector('.lbl') || {}).textContent, hidden: b.hidden }; });
    return { h: Math.round(db.height), fit: d.dataset.fit || '', more: !!d.querySelector(':scope > [data-role="dock-more"]'),
      over: !!vis.length && (vis[0].getBoundingClientRect().left < L - 0.5 || vis[vis.length - 1].getBoundingClientRect().right > R + 0.5), pins, wins };
  })()`);

  if (!(await wait(() => fjs(`!!(window.VRGDesk && window.VRGDesk.state().ready)`), 12000))) return { ok: false, errors: ['the VRG Asztal did not become ready'] };
  if (!(await fjs(`!!(window.VRGTalcaIcons && window.VRGTalcaIconsData && window.VRGTalcaIconsData.byFeature.planner)`))) errors.push('talca-icons.js / its data did not load');
  await fjs(`window.VRGDesk.setLevel('user'); window.VRGDesk.setLook('melyviz'); window.VRGDesk.setView('desktop'); window.VRGDesk.showWindows(false); 1`);
  await sleep(400);

  // ---- Mélyvíz: the pinned programs
  let s = await dockState(); info.melyviz = s;
  if (s.h !== 61) errors.push('the dock is ' + s.h + 'px high, not 61 (60 + its top border, as before)');
  if (!s.pins.length) errors.push('no pinned programs in the dock');
  for (const p of s.pins) {
    if (!p.tlc) errors.push(p.id + ': not a Talca button');
    if (!p.word || /\s{2}|…$/.test(p.word)) errors.push(p.id + ': word "' + p.word + '"');
    if (p.h !== 44) errors.push(p.id + ': button ' + p.h + 'px high, not 44');
    if (!s.fit && (!p.wordShown || p.cut)) errors.push(p.id + ': the word "' + p.word + '" is ' + (p.cut ? 'cut' : 'not shown') + ' on a roomy dock');
  }
  const pl = s.pins.find(p => p.id === 'planner');
  if (!pl) errors.push('Planner is not pinned'); else {
    if (pl.icon !== 'planner') errors.push('Planner shows ' + pl.icon + ', not its Mobile icon');
    if (pl.word !== 'Planner') errors.push('Planner says "' + pl.word + '"');
    if (!(pl.w > 44)) errors.push('the Planner button is not wider than before (' + pl.w + 'px)');
  }
  const colour = await fjs(`(() => { const g = document.querySelector('[data-role="dock"] button[data-id="planner"] .fj-ic g'); return g ? getComputedStyle(g).fill : 'no icon'; })()`);
  if (colour !== 'rgb(92, 200, 245)') errors.push('the Planner icon is not in the Tervezés colour: ' + colour);
  await shot('talca-melyviz.png');

  // ---- a window: its Mobile icon and its word
  await fjs(`window.VRGFrame.open('app', { id: 'planner', title: 'Varler Planner' }); 1`);
  await sleep(600);
  s = await dockState(); info.window = s.wins;
  const pw = s.wins.find(w => w.icon === 'planner');
  if (!pw) errors.push('the open Planner window has no Mobile icon in the dock: ' + JSON.stringify(s.wins));
  else if (pw.lbl !== 'Planner') errors.push('the Planner window says "' + pw.lbl + '"');
  const run = s.pins.find(p => p.id === 'planner');
  if (run && run.h !== 44) errors.push('the running Planner pin changed height');
  await shot('talca-melyviz-window.png');

  // ---- Fényjel: words stay, an icon-less slot gets the Fényjel glyph
  await fjs(`window.VRGDesk.setLook('fenyjel'); 1`);
  await sleep(500);
  const fj = await fjs(`[...document.querySelectorAll('[data-role="dock"] > button.tlc')].map(b => ({ id: b.dataset.id, word: (b.querySelector('.tlc-w') || {}).textContent || '', svg: !!b.querySelector('.tlc-ic svg'), fam: b.getAttribute('data-fj-family') }))`);
  info.fenyjel = fj;
  for (const b of fj) {
    if (!b.word) errors.push('Fényjel: ' + b.id + ' lost its word');
    if (!b.svg) errors.push('Fényjel: ' + b.id + ' has no glyph');
  }
  const fw = await fjs(`(() => { const s = document.querySelector('[data-role="dock"] > button.win .tlc-ic svg[data-icon="planner"]'); const l = s && s.closest('button').querySelector('.lbl'); return l ? { shown: l.offsetWidth > 0, cut: l.scrollWidth > l.clientWidth + 1, text: l.textContent } : null; })()`);
  info.fenyjelWindow = fw;
  if (!fw || !fw.shown || fw.cut) errors.push('Fényjel: the Planner window does not show its whole name: ' + JSON.stringify(fw));
  await shot('talca-fenyjel.png');
  await fjs(`window.VRGDesk.setLook('melyviz'); 1`);
  await sleep(400);
  const back = await fjs(`[...document.querySelectorAll('[data-role="dock"] > button.tlc .tlc-ic[data-fallback]')].every(i => !i.querySelector('svg') && i.textContent.length > 0)`);
  if (!back) errors.push('back in Mélyvíz an icon-less slot did not get its glyph text back');

  // ---- crowded: more windows and a narrow frame → icon-only first, nothing outside the bar
  await fjs(`for (const id of ['inventory', 'sketcher', 'calc-general', 'map', 'codecity', 'weather']) window.VRGFrame.open('app', { id, title: id }); 1`);
  await sleep(800);
  for (const width of [1500, 1100, 900]) {
    frame.setSize(width, 950);
    await sleep(700);
    s = await dockState();
    info['w' + width] = { fit: s.fit, more: s.more, over: s.over, words: s.pins.filter(p => p.wordShown).length };
    if (s.over) errors.push(width + 'px: the dock overflows its bar');
    if (s.h !== 61) errors.push(width + 'px: the dock is ' + s.h + 'px high');
    if (s.more && !s.fit) errors.push(width + 'px: buttons went into ⋯ before the words were dropped');
    if (s.fit && s.pins.some(p => p.wordShown)) errors.push(width + 'px: a tight dock still shows words');
    for (const p of s.pins) if (p.wordShown && p.cut) errors.push(width + 'px: ' + p.id + ' word cut');
    if (width === 1100) await shot('talca-melyviz-crowded.png');
  }
  frame.setSize(1500, 950);
  return { ok: !errors.length, errors, info };
};
