// glyphs.mjs (Tern): do the terminal core's two faces draw ő and ű? Puts a probe line in each face on the shell page and reads which font files loaded
// (the latin-ext file is the one that carries ő and ű), and measures that the glyph is not the browser's fallback (same width as in a font without it would differ).
//   node docs/hex/reviews/tools/terminal/glyphs.mjs <home folder>
import path from 'node:path';
import { start, wait } from '../cores/rig.mjs';
const h = await start({ home: path.resolve(process.argv[2]) });
try {
  const r = await h.js(`(async () => {
    const out = {};
    for (const [name, family, weight] of [['VT323', '"HX VT323"', 400], ['Barlow 400', '"HX Barlow"', 400], ['Barlow 500', '"HX Barlow"', 500], ['Barlow 700', '"HX Barlow"', 700]]) {
      const el = document.createElement('span'); el.style.cssText = 'position:fixed;left:0;top:0;font:' + weight + ' 24px ' + family + ',serif';
      el.textContent = 'Árvíztűrő tükörfúrógép ŐŰ őű'; document.body.append(el);
      await document.fonts.load(weight + ' 24px ' + family, 'őűŐŰ'); await document.fonts.ready;
      const w = el.getBoundingClientRect().width;
      el.style.fontFamily = 'serif'; const wf = el.getBoundingClientRect().width; el.remove();
      out[name] = { check: document.fonts.check(weight + ' 24px ' + family, 'őűŐŰ'), width: Math.round(w), fallbackWidth: Math.round(wf) };
    }
    out.loaded = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '') + ' ' + f.weight + (f.unicodeRange.includes('0100') ? ' ext' : ' latin')).sort();
    return out;
  })()`);
  console.log(JSON.stringify(r, null, 1));
} finally { const e = await h.stop(); console.log('closed cleanly:', e.clean); }
