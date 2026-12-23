// features.mjs: what the cores do to a feature's own page. The example and the session view (on the tests' made-up sessions, never the
// real Claude Code) side by side in every look, with the texts inside the frames measured too; then the phone view.
//   node docs/hex/reviews/tools/cores/features.mjs <home folder> <pictures folder>
import path from 'node:path';
import { start, wait, askFrame, APP } from './rig.mjs';
import { measure, clickText, openSettings } from './measure.mjs';
import { readPng, grounds, ratio, rgbOf, hex as hexOf } from './png.mjs';
import { TEXTS } from './page.mjs';

const [home, shots] = process.argv.slice(2).map(p => path.resolve(p));
const { seed } = await import('file:///' + path.join(APP, 'main', 'selftest-sessions.mjs').replace(/\\/g, '/'));
seed(path.join(home, 'claude'));
const h = await start({ home });
const say = (...a) => console.log(...a);

// the texts inside each feature's frame, against the same picture
async function frames(file) {
  const img = readPng(file);
  for (const t of (await h.targets()).filter(t => t.type === 'iframe' && t.url.startsWith('hex-app://'))) {
    const id = new URL(t.url).host, at = await h.rect(`#work iframe[data-feature="${id}"]`);
    if (!at) continue;
    const rows = [];
    for (const x of await askFrame(t, TEXTS)) {
      const fg = rgbOf(x.color); if (!fg) continue;
      const box = { x: x.x + at.x, y: x.y + at.y, w: x.w, h: x.h }, g = grounds(img, box), same = c => Math.abs(c[0] - fg.c[0]) + Math.abs(c[1] - fg.c[1]) + Math.abs(c[2] - fg.c[2]) < 12;
      const bg = (g.find(v => !same(v.c)) || g[0]).c, a = fg.a * x.opacity, ink = fg.c.map((v, i) => Math.round(v * a + bg[i] * (1 - a)));
      rows.push({ ...x, ink: hexOf(ink), ground: hexOf(bg), ratio: +ratio(ink, bg).toFixed(2), need: x.size >= 24 || (x.size >= 18.66 && x.weight >= 700) ? 3 : 4.5 });
    }
    const low = rows.filter(r => r.ratio < r.need).sort((p, q) => p.ratio - q.ratio), faces = [...new Set(rows.map(r => r.face))];
    say(`   frame ${id}: ${rows.length} texts, lowest ${rows.length ? Math.min(...rows.map(r => r.ratio)) : '-'}, below AA ${low.length}, faces ${faces.join(', ')}` + low.map(r => `\n      ${r.ratio} (${r.ink} on ${r.ground}, ${r.size}px/${r.weight}) "${r.text}" ${r.path}`).join(''));
    const cut = rows.filter(r => r.cut && !r.ellipsis);
    if (cut.length) say('      cut off without a sign: ' + cut.map(r => `"${r.text}"`).join(' | '));
  }
}

try {
  await openSettings(h);
  const box = await h.rect('#settings section:nth-of-type(3) input');
  await h.clickAt(Math.round(box.x + box.w / 2), Math.round(box.y + box.h / 2)); await wait(900);
  say('Claude Code connector (the tests\' stand-in):', await h.js(`document.querySelector('#settings section:nth-of-type(3) input').checked`), '| notice:', JSON.stringify(await h.js(`document.querySelector('#notice').textContent`)));
  await h.key('Escape'); await wait(300);
  await clickText(h, '.empty .picks button', 'Példa');
  await h.until('the example', () => h.js(`!!document.querySelector('iframe[data-feature="example"]')`)); await wait(1000);
  const f = await h.rect('iframe[data-feature="example"]');
  await h.clickAt(Math.round(f.x + f.w / 2), Math.round(f.y + f.h / 2));
  await h.type('Árvíztűrő tükörfúrógép. ŐŰ őű');
  await h.click('.pane.active .acts button:nth-child(1)'); await wait(500);
  await clickText(h, '.empty .picks button', 'Munkamenetek');
  await h.until('the session view', () => h.js(`!!document.querySelector('iframe[data-feature="sessions"]')`)); await wait(3000);
  // more room for the session view: the divider is dragged left
  const d = await h.rect('#work > .divider');
  await h.drag(Math.round(d.x + d.w / 2), 400, Math.round(d.x + d.w / 2) - 230, 400); await wait(500);

  for (const look of ['default', 'west', 'hex', 'tech', 'machine']) {
    if (look !== 'default') { await openSettings(h); await h.slide(look, 1); await h.key('Escape'); }
    await wait(1500); await h.move(640, 790);
    const file = path.join(shots, `${look}-features.png`);
    await measure(h, file);
    await frames(file);
  }
  say('\n-- the phone view, in machine and in the default mix');
  await h.click('#phone-toggle'); await wait(2000);
  let file = path.join(shots, 'machine-phone.png');
  await measure(h, file); await frames(file);
  say('window:', JSON.stringify(await h.js(`({ w: innerWidth, h: innerHeight })`)));
  say('errors', JSON.stringify(h.errors));
} finally {
  const end = await h.stop();
  say('closed cleanly:', end.clean, end.clean ? '' : end.out.slice(-600));
}
