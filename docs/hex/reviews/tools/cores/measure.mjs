// measure.mjs: one picture, and every visible text of the shell page measured against the pixels it stands on (WCAG AA: 4.5, large text 3).
import fs from 'node:fs';
import path from 'node:path';
import { readPng, grounds, ratio, rgbOf, hex as hexOf } from './png.mjs';
import { TEXTS } from './page.mjs';

export async function measure(h, file, dataFile = null) {
  await h.shot(file);
  const texts = await h.js(TEXTS), img = readPng(file), rows = [];
  for (const t of texts) {
    const fg = rgbOf(t.color); if (!fg) continue;
    const g = grounds(img, t), same = c => Math.abs(c[0] - fg.c[0]) + Math.abs(c[1] - fg.c[1]) + Math.abs(c[2] - fg.c[2]) < 12;
    const bg = (g.find(x => !same(x.c)) || g[0]).c, a = fg.a * t.opacity, ink = fg.c.map((v, i) => Math.round(v * a + bg[i] * (1 - a)));
    const need = t.size >= 24 || (t.size >= 18.66 && t.weight >= 700) ? 3 : 4.5;
    rows.push({ ...t, ink: hexOf(ink), ground: hexOf(bg), ratio: +ratio(ink, bg).toFixed(2), need });
  }
  if (dataFile) { fs.mkdirSync(path.dirname(dataFile), { recursive: true }); fs.writeFileSync(dataFile, JSON.stringify(rows, null, 1)); }
  const low = rows.filter(r => r.ratio < r.need).sort((a, b) => a.ratio - b.ratio), cut = rows.filter(r => r.cut);
  console.log(`${path.basename(file, '.png')}: ${rows.length} texts, lowest ${Math.min(...rows.map(r => r.ratio))}, below AA ${low.length}` + low.map(r => `\n   ${r.ratio} (${r.ink} on ${r.ground}, ${r.size}px/${r.weight}) "${r.text}" ${r.path}`).join(''));
  if (cut.length) console.log('   cut off: ' + cut.map(r => `"${r.text}"${r.ellipsis ? '' : ' (no ellipsis)'} ${r.path}`).join(' | '));
  return rows;
}

export async function clickText(h, sel, text) {
  const r = await h.js(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => (x.lastElementChild || x).textContent.trim() === ${JSON.stringify(text)}); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  if (!r) throw new Error('no ' + sel + ' with ' + text);
  await h.clickAt(Math.round(r.x), Math.round(r.y));
}
export const openSettings = async h => { await h.key(',', 2); await h.until('the settings', () => h.js(`document.querySelector('#settings').open`)); await h.wait(250); };
// the example with a note on the left, an empty pane on the right
export async function twoPanes(h) {
  await clickText(h, '.empty .picks button', 'Példa');
  await h.until('the example', () => h.js(`!!document.querySelector('iframe[data-feature="example"]')`));
  await h.wait(1200);
  const f = await h.rect('iframe[data-feature="example"]');
  await h.clickAt(Math.round(f.x + f.w / 2), Math.round(f.y + f.h / 2));
  await h.type('Árvíztűrő tükörfúrógép. ŐŰ őű ÁÉÍÓÖÚÜ áéíóöúü');
  await h.wait(400);
  await h.click('.pane.active .acts button:nth-child(1)');
  await h.wait(600);
}
