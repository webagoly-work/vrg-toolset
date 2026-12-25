// fonts.mjs: do the bundled faces carry ő and ű, and what does a press on the window's own buttons do while the settings are open?
//   node docs/hex/reviews/tools/cores/fonts.mjs <home folder>
import path from 'node:path';
import { start, wait } from './rig.mjs';
import { openSettings } from './measure.mjs';

const h = await start({ home: path.resolve(process.argv[2]) });
try {
  console.log('faces that draw "őűŐŰ":', JSON.stringify(await h.js(`(async () => { const out = {};
    for (const [fam, w] of [['HX Barlow Condensed', 400], ['HX Barlow Condensed', 500], ['HX Barlow Condensed', 600], ['HX Barlow', 400], ['HX Barlow', 500], ['HX Inter', 400], ['HX Inter', 600], ['HX JetBrains Mono', 400], ['HX JetBrains Mono', 500]]) {
      const faces = await document.fonts.load(w + ' 16px "' + fam + '"', 'őűŐŰ');
      const c = document.createElement('canvas').getContext('2d'); c.font = w + ' 16px "' + fam + '"'; const own = c.measureText('őűŐŰ').width; c.font = w + ' 16px monospace'; const other = c.measureText('őűŐŰ').width;
      out[fam + ' ' + w] = faces.length + ' face(s), width ' + own.toFixed(1) + ' (the fallback would be ' + other.toFixed(1) + ')';
    } return out; })()`), null, 1));
  await openSettings(h);
  for (const b of ['minimize', 'close']) {
    if (!await h.js(`document.querySelector('#settings').open`)) await openSettings(h);
    const r = await h.rect(`[data-win="${b}"]`);
    await h.clickAt(Math.round(r.x + r.w / 2), Math.round(r.y + r.h / 2)); await wait(500);
    console.log(`settings open, one press on the window's ${b}: settings open =`, await h.js(`document.querySelector('#settings').open`), '| the page still answers');
  }
} finally {
  const end = await h.stop();
  console.log('closed cleanly:', end.clean);
}
