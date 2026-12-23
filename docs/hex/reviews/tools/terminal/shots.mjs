// shots.mjs (Tern): the HEX window in the default mix and in the terminal core, pure and mixed in; every visible text measured against the
// pixels it stands on, and the focus ring. Built on Ridge's rig in ../cores. The window's own sliders know four cores only, so the look is put on
// the pages the way the window does it: HexMix.mix(record).vars written on <html>, in the shell and in the open feature.
//   node docs/hex/reviews/tools/terminal/shots.mjs <home folder> <pictures folder> <data folder>
import fs from 'node:fs';
import path from 'node:path';
import { start, wait, askFrame } from '../cores/rig.mjs';
import { readPng, grounds, ratio, rgbOf, hex as hexOf } from '../cores/png.mjs';
import { TEXTS, FONTS, FOCUS } from '../cores/page.mjs';

const [home, shots, data] = process.argv.slice(2).map(p => path.resolve(p));
fs.mkdirSync(data, { recursive: true });
const h = await start({ home });
const say = (...a) => console.log(...a);

const LOOKS = {
  default: `HexMix.DEFAULT`,
  terminal: `HexMix.pure('terminal')`,
  'mix-30': `({ format: 'hex-mix', version: 2, weights: { west: .175, hex: .28, tech: .14, machine: .105, terminal: .3 }, detail: .5, motion: .5, parts: {} })`,
  'terminal-detail': `({ ...HexMix.pure('terminal'), detail: 1, motion: 1 })`,
};
const wear = async rec => {
  const code = `(() => { const v = HexMix.mix(${rec}).vars; for (const [k, x] of Object.entries(v)) document.documentElement.style.setProperty(k, x); return Object.keys(v).length; })()`;
  const n = await h.js(code);
  for (const t of await h.targets()) if (t.type === 'iframe' || (t.type === 'page' && !t.url.startsWith('hex-app://shell'))) { try { await askFrame(t, code); } catch { /* not a feature page */ } }
  await wait(500);
  return n;
};
async function measure(look, screen) {
  const file = path.join(shots, `${look}-${screen}.png`);
  await h.shot(file);
  const texts = await h.js(TEXTS), img = readPng(file), rows = [];
  for (const t of texts) {
    const fg = rgbOf(t.color); if (!fg) continue;
    const g = grounds(img, t), same = c => Math.abs(c[0] - fg.c[0]) + Math.abs(c[1] - fg.c[1]) + Math.abs(c[2] - fg.c[2]) < 12;
    const bg = (g.find(x => !same(x.c)) || g[0]).c, a = fg.a * t.opacity, ink = fg.c.map((v, i) => Math.round(v * a + bg[i] * (1 - a)));
    const need = t.size >= 24 || (t.size >= 18.66 && t.weight >= 700) ? 3 : 4.5;
    rows.push({ ...t, ink: hexOf(ink), ground: hexOf(bg), ratio: +ratio(ink, bg).toFixed(2), need });
  }
  fs.writeFileSync(path.join(data, `${look}-${screen}.json`), JSON.stringify(rows, null, 1));
  const low = rows.filter(r => r.ratio < r.need).sort((a, b) => a.ratio - b.ratio);
  say(`${look} ${screen}: ${rows.length} texts, lowest ${rows.length ? Math.min(...rows.map(r => r.ratio)) : '-'}, below AA ${low.length}` + low.map(r => `\n   ${r.ratio} (${r.ink} on ${r.ground}, ${r.size}px/${r.weight}) "${r.text}" ${r.path}`).join(''));
  const cut = rows.filter(r => r.cut); if (cut.length) say('   cut off: ' + cut.map(r => `"${r.text}"`).join(' | '));
}
const clickText = async (sel, text) => {
  const r = await h.js(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => (x.lastElementChild || x).textContent.trim() === ${JSON.stringify(text)}); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  if (!r) throw new Error('no ' + sel + ' with ' + text);
  await h.clickAt(Math.round(r.x), Math.round(r.y));
};
try {
  await clickText('.empty .picks button', 'Példa');
  await h.until('the example', () => h.js(`!!document.querySelector('iframe[data-feature="example"]')`));
  await wait(1200);
  const f = await h.rect('iframe[data-feature="example"]');
  await h.clickAt(Math.round(f.x + f.w / 2), Math.round(f.y + f.h / 2));
  await h.type('Árvíztűrő tükörfúrógép. ŐŰ őű ÁÉÍÓÖÚÜ áéíóöúü');
  await wait(400);
  await h.click('.pane.active .acts button:nth-child(1)'); await wait(600);

  const record = {};
  for (const [look, rec] of Object.entries(LOOKS)) {
    say(`\n== ${look}: ${await wear(rec)} values`);
    await h.key(',', 2);
    await h.until('the settings', () => h.js(`document.querySelector('#settings').open`));
    await wait(500);
    record[look] = { fonts: await h.js(FONTS) };
    await measure(look, 'settings');
    // focus: the first slider by Tab
    await h.key('Tab'); await h.key('Tab');
    const fs1 = await h.js(FOCUS); await h.shot(path.join(shots, `${look}-focus-slider.png`));
    const img = readPng(path.join(shots, `${look}-focus-slider.png`)), ring = rgbOf(fs1.outline), beside = img.at(fs1.x + 6, Math.max(0, fs1.y - 6));
    say(`   focus ring: ${fs1.outline} | ${ring ? hexOf(ring.c) : '?'} on ${hexOf(beside)} = ${ring ? ratio(ring.c, beside).toFixed(2) : '?'}`);
    await h.key('Escape'); await wait(600);
    await h.move(640, 500);
    await measure(look, 'shell');
    await h.key('k', 2);
    await h.until('the palette', () => h.js(`document.querySelector('#palette').open`));
    await wait(700);
    await measure(look, 'palette');
    await h.key('Escape'); await wait(300);
  }
  // the opt-in CRT overlay, on the shell only, never part of a look
  await wear(LOOKS.terminal);
  await h.js(`document.body.classList.add('hx-crt')`); await wait(500);
  await h.shot(path.join(shots, 'terminal-crt-shell.png'));
  await h.js(`document.body.classList.remove('hx-crt')`);
  // which faces really drew ő and ű
  await wear(LOOKS.terminal);
  record.glyphs = await h.js(`(async () => { await document.fonts.ready; const t = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '') + ' ' + f.weight + ' ' + (f.unicodeRange.includes('0100') ? 'ext' : 'latin'));
    const ok = ['VT323', 'Barlow'].map(n => n + ' ő ű: ' + [...document.fonts].filter(f => f.family.includes(n)).map(f => f.status).join(',')); return { loaded: t, ok }; })()`);
  fs.writeFileSync(path.join(data, 'looks.json'), JSON.stringify(record, null, 1));
} finally {
  const end = await h.stop();
  say('closed cleanly:', end.clean, '| page errors:', JSON.stringify(h.errors));
}
