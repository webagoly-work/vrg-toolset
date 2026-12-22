// build.mjs: node docs/hex/mockups/sessions-multi/build.mjs   → docs/hex/mockups/sessions-multi.html, one file that opens by a double click.
// It takes the real page from Hex/desktop/features/sessions/, applies patch.mjs, and puts mock.mjs in the place of HEX. It writes only that file.
//   build.mjs --today <file>   the same without the changes: today's page, for the comparison in shots.mjs
import fs from 'node:fs';
import path from 'node:path';
import { TEXT, PAGE } from './patch.mjs';

const HERE = import.meta.dirname, HEX = path.join(HERE, '../../../../Hex'), FEATURE = path.join(HEX, 'desktop/features/sessions');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8').replace(/\r\n/g, '\n');
const b64 = s => Buffer.from(s).toString('base64');
const at = process.argv.indexOf('--today'), today = at > 0 ? path.resolve(process.argv[at + 1]) : '';
function patch(name, src, list) {
  if (today) return src;
  for (const [from, to] of list) {
    if (src.split(from).length !== 2) throw new Error(`${name}: this no longer occurs exactly once:\n${from.slice(0, 160)}`);
    src = src.split(from).join(to);
  }
  return src;
}

// the look: the default mix as plain CSS, and the letters it needs
const want = /barlow-condensed-latin(-ext)?-(400|500|600)-|barlow-latin(-ext)?-(400|500)-|jetbrains-mono-latin(-ext)?-400-/;
const fonts = read(HEX, 'design/fonts/fonts.css').split('\n').filter(l => l.startsWith('@font-face') && want.test(l))
  .map(l => l.replace(/url\("([^"]+)"\)/, (m, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(HEX, 'design/fonts', f)).toString('base64')})`)).join('\n');
const look = [fonts, read(HEX, 'design/motion.css'), read(HEX, 'design/tokens.css')].join('\n');
const base = read(HEX, 'desktop/ui/client/base.css').replace(/^@import .*\n/gm, '');

// the modules, under names an import map can find from anywhere
const modules = {
  'hx-client': read(HERE, 'mock.mjs'), 'hx-divider': read(HEX, 'desktop/ui/client/divider.mjs'), 'hx-family': read(HERE, 'family.mjs'), 'hx-logic': read(FEATURE, 'logic.mjs'),
  'hx-text': patch('text.mjs', read(FEATURE, 'text.mjs'), TEXT), 'hx-page': patch('sessions.mjs', read(FEATURE, 'sessions.mjs'), PAGE),
};
const names = { '/_hex/client.mjs': 'hx-client', '/_hex/divider.mjs': 'hx-divider', './text.mjs': 'hx-text', './logic.mjs': 'hx-logic', './family.mjs': 'hx-family', './terminal.mjs': 'hx-client' };
const imports = Object.fromEntries(Object.entries(modules).map(([k, src]) => [k, 'data:text/javascript;base64,' + b64(src.replace(/from '([^']+)'/g, (m, f) => (names[f] ? `from '${names[f]}'` : m)))]));

const html = read(FEATURE, 'index.html'), body = html.slice(html.indexOf('<body>'), html.indexOf('</body>'));
const page = `<!doctype html><html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Munkamenetek</title>
<style>${look}\n${base}\n${read(FEATURE, 'sessions.css')}\n${today ? '' : read(HERE, 'multi.css')}
.marked :is(.crumb, .family, .fam, .by, .whole, .item.under) { outline: 1px dashed var(--hx-live); outline-offset: 2px; }</style>
<script>window.MOCK = "MOCK";</script><script type="importmap">${JSON.stringify({ imports })}</script></head>
${body}<script type="module">import 'hx-page';</script></body></html>`;

const out = today || path.join(HERE, '..', 'sessions-multi.html');
fs.writeFileSync(out, read(HERE, 'frame.html').replace('/*LOOK*/', () => look).replace('/*PAGE*/', () => b64(page)));
const lines = l => l.reduce((n, [a, b]) => n + b.split('\n').length - a.split('\n').length, 0);
console.log(`${path.relative(process.cwd(), out)}  ${Math.round(fs.statSync(out).size / 1024)} KB; ${PAGE.length} changes in sessions.mjs (${lines(PAGE)} lines more), ${TEXT.length} in text.mjs`);
