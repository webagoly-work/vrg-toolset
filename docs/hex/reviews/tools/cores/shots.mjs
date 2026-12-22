// shots.mjs: the same three screens in the default mix and in each pure core, with every visible text measured against the pixels
// it stands on.   node docs/hex/reviews/tools/cores/shots.mjs <home folder> <pictures folder> <data folder>
import fs from 'node:fs';
import path from 'node:path';
import { start, wait, settingsOf } from './rig.mjs';
import { readPng, grounds, ratio, rgbOf, hex as hexOf } from './png.mjs';
import { TEXTS, FONTS, VARS } from './page.mjs';

const [home, shots, data] = process.argv.slice(2).map(p => path.resolve(p));
fs.mkdirSync(data, { recursive: true });
const LOOKS = ['default', 'west', 'hex', 'tech', 'machine'];
const NAMES = ['bg', 'panel', 'raised', 'sunk', 'ink', 'dim', 'faint', 'live', 'run', 'ask', 'stop', 'pass', 'edge', 'line', 'hair', 'frame', 'button-line', 'font-label', 'font-text', 'font-data',
  'label-size', 'text-size', 'head-size', 'control', 'row', 'gap', 'pad', 'dur', 'corners', 'corner', 'focus-w'];

const h = await start({ home });
const clickText = async (sel, text) => {
  const r = await h.js(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => (x.lastElementChild || x).textContent.trim() === ${JSON.stringify(text)}); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  if (!r) throw new Error('no ' + sel + ' with ' + text);
  await h.clickAt(Math.round(r.x), Math.round(r.y));
};
// every visible text against the most common colour inside its own box in the picture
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
  console.log(`${look} ${screen}: ${rows.length} texts, lowest ${Math.min(...rows.map(r => r.ratio))}, below AA ${low.length}` + low.map(r => `\n   ${r.ratio} (${r.ink} on ${r.ground}, ${r.size}px/${r.weight}) "${r.text}" ${r.path}`).join(''));
  const cut = rows.filter(r => r.cut);
  if (cut.length) console.log('   cut off: ' + cut.map(r => `"${r.text}"${r.ellipsis ? '' : ' (no ellipsis)'} ${r.path}`).join(' | '));
}

try {
  // the same layout for every look: the example with a note on the left, an empty pane on the right
  await clickText('.empty .picks button', 'Példa');
  await h.until('the example', () => h.js(`!!document.querySelector('iframe[data-feature="example"]')`));
  await wait(1200);
  console.log('targets', (await h.targets()).map(t => t.type + ' ' + t.url).join(' | '));
  const f = await h.rect('iframe[data-feature="example"]');
  await h.clickAt(Math.round(f.x + f.w / 2), Math.round(f.y + f.h / 2));
  await h.type('Árvíztűrő tükörfúrógép. ŐŰ őű ÁÉÍÓÖÚÜ áéíóöúü');
  await wait(400);
  await h.click('.pane.active .acts button:nth-child(1)');
  await wait(600);

  const record = {};
  for (const look of LOOKS) {
    await h.key(',', 2);
    await h.until('the settings', () => h.js(`document.querySelector('#settings').open`));
    if (look !== 'default') { const v = await h.slide(look, 1); if (v !== 1) console.log(`!! ${look}: one press at the end of the slider gave ${v}`); }
    await wait(900);
    record[look] = { saved: (settingsOf(home) || {}).mix || null, vars: await h.js(VARS(NAMES)), fonts: await h.js(FONTS) };
    await measure(look, 'settings');
    await h.key('Escape'); await wait(600);
    await h.move(640, 500);
    await measure(look, 'shell');
    await h.key('k', 2);
    await h.until('the palette', () => h.js(`document.querySelector('#palette').open`));
    await wait(700);
    await measure(look, 'palette');
    await h.key('Escape'); await wait(300);
  }
  fs.writeFileSync(path.join(data, 'looks.json'), JSON.stringify(record, null, 1));
} finally {
  const end = await h.stop();
  console.log('closed cleanly:', end.clean, '| page errors:', JSON.stringify(h.errors));
}
