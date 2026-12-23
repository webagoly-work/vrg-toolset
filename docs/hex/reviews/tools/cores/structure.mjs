// structure.mjs: do the four cores share one structure, or drift? Reads the built bundle and the style sheets; no window.
//   node docs/hex/reviews/tools/cores/structure.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT } from './rig.mjs';

const require = createRequire(import.meta.url);
const D = path.join(ROOT, 'Hex', 'design');
const { ORDER, CORES } = require(path.join(D, 'cores.js')), M = require(path.join(D, 'hex-mix.js'));
const say = (...a) => console.log(...a);
const diff = (what, sets) => {
  const all = [...new Set(Object.values(sets).flat())];
  const odd = all.filter(k => !Object.values(sets).every(s => s.includes(k)));
  say(`${odd.length ? 'DRIFT' : 'same '} ${what}: ${all.length} names` + odd.map(k => `\n      ${k}: only in ${Object.keys(sets).filter(c => sets[c].includes(k)).join(', ')}`).join(''));
};

say('== the same names in every core');
for (const g of ['color', 'type', 'num', 'form', 'voice', 'speck', 'claims', 'details', 'icons', 'marks', 'empty']) diff(g, Object.fromEntries(ORDER.map(c => [c, Object.keys(CORES[c][g] || {})])));
diff('dress parts', Object.fromEntries(ORDER.map(c => [c, Object.keys(CORES[c].dress)])));
for (const p of Object.keys(CORES[ORDER[0]].dress)) diff('dress.' + p, Object.fromEntries(ORDER.map(c => [c, Object.keys(CORES[c].dress[p] || {})])));

say('\n== the same kind of value under one name (a colour here and a picture there breaks whoever uses it as one of them)');
const kind = v => (/^(none)$/.test(v) ? 'none' : /^(transparent|currentColor|#[0-9a-f]{3,8}|var\(--hx-[a-z-]+\))$/i.test(v) ? 'colour' : /gradient|url\(/.test(v) ? (/,\s*var\(--hx-[a-z-]+\)\s*$/.test(v) ? 'pictures over a colour' : 'picture') : /^[\d.]+(px|%|em|s|ms)?$/.test(v) ? 'number' : 'other');
for (const p of Object.keys(CORES[ORDER[0]].dress)) for (const k of Object.keys(CORES[ORDER[0]].dress[p])) {
  const kinds = Object.fromEntries(ORDER.map(c => [c, kind(String(CORES[c].dress[p][k]))]));
  const set = new Set(Object.values(kinds));
  if (set.size > 1 && !(set.size === 2 && set.has('picture') && set.has('pictures over a colour'))) say(`   ${k}: ` + ORDER.map(c => c + ' ' + kinds[c]).join(' · '));
}

say('\n== every --hx-* a style sheet reads is one the engine writes (in every pure core and the default mix)');
const sheets = ['Hex/design/hex.css', 'Hex/desktop/ui/shell.css', 'Hex/desktop/ui/client/base.css', 'Hex/desktop/features/example/example.css', 'Hex/desktop/features/sessions/sessions.css'];
const css = Object.fromEntries(sheets.map(f => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]));
for (const f of fs.readdirSync(path.join(ROOT, 'Hex/desktop/features/mindspace')).filter(f => f.endsWith('.css'))) css['Hex/desktop/features/mindspace/' + f] = fs.readFileSync(path.join(ROOT, 'Hex/desktop/features/mindspace', f), 'utf8');
const looks = { default: M.DEFAULT, ...Object.fromEntries(ORDER.map(c => [c, M.pure(c)])) };
const written = new Set(Object.values(looks).flatMap(r => Object.keys(M.mix(r).vars)));
const dressText = ORDER.map(c => JSON.stringify(CORES[c].dress)).join(' ');
const read = new Map();
for (const [f, text] of Object.entries(css)) for (const [, n] of text.matchAll(/var\((--hx-[a-z0-9-]+)/g)) { if (!read.has(n)) read.set(n, new Set()); read.get(n).add(path.basename(f)); }
const local = new Set(Object.values(css).flatMap(t => [...t.matchAll(/(--hx-[a-z0-9-]+)\s*:/g)].map(m => m[1])));
const dangling = [...read.keys()].filter(n => !written.has(n) && !local.has(n));
say(dangling.length ? 'READ BUT NEVER WRITTEN: ' + dangling.map(n => n + ' (' + [...read.get(n)].join(', ') + ')').join('; ') : 'none dangling (' + read.size + ' names read)');
for (const [n, r] of Object.entries(looks)) { const v = M.mix(r).vars, miss = [...written].filter(k => !(k in v)); if (miss.length) say(`   ${n} does not write: ${miss.join(', ')}`); }
const inDress = new Set([...dressText.matchAll(/var\((--hx-[a-z0-9-]+)/g)].map(m => m[1]));
const badDress = [...inDress].filter(n => !written.has(n));
say(badDress.length ? 'A DRESSING READS A NAME NOBODY WRITES: ' + badDress.join(', ') : 'dressings read only written names (' + inDress.size + ')');
const unused = [...written].filter(n => !read.has(n) && !inDress.has(n));
say(`written but read by no sheet and no dressing: ${unused.length}` + (unused.length ? '\n   ' + unused.join(' ') : ''));
const shell = new Set([...css['Hex/desktop/ui/shell.css'].matchAll(/var\((--hx-[a-z0-9-]+)/g)].map(m => m[1])), base = new Set([...css['Hex/desktop/ui/client/base.css'].matchAll(/var\((--hx-[a-z0-9-]+)/g)].map(m => m[1]));
say(`the shell reads ${shell.size} of ${written.size} names, a feature's base.css ${base.size}`);

say('\n== a value that may be "none" inside a comma list makes the whole declaration invalid');
const maybeNone = [...written].filter(n => Object.values(looks).some(r => M.mix(r).vars[n] === 'none'));
for (const [f, text] of Object.entries(css)) for (const line of text.split('\n')) for (const n of maybeNone) {
  const m = new RegExp('(box-shadow|filter|transition|text-shadow)\\s*:[^;]*,\\s*var\\(' + n + '\\)|(box-shadow|text-shadow)\\s*:\\s*var\\(' + n + '\\)\\s*,').exec(line);
  if (m) say(`   ${path.basename(f)}: ${n} in "${m[0].slice(0, 90)}"   none in: ${Object.keys(looks).filter(k => M.mix(looks[k]).vars[n] === 'none').join(', ')}`);
}

say('\n== who gives each part in the default mix, and the engine\'s own contrast list at its lowest');
const def = M.mix(M.DEFAULT);
say('   ' + Object.entries(def.cast).map(([p, c]) => p + ':' + c).join(' '));
for (const [n, r] of Object.entries(looks)) { const x = M.mix(r), low = [...x.contrast].sort((a, b) => a.ratio / a.min - b.ratio / b.min)[0]; say(`   ${n}: ${x.contrast.length} pairs, tightest ${low.pair} ${low.ratio.toFixed(2)} (needs ${low.min}); moved by the guard: ${x.adjusted.join(', ') || 'none'}`); }

say('\n== pairs the shell paints that the guard does not list');
const pairs = [['dim', 'hair', 'a divider line is not text'], ['line', 'bg', 'the divider between panes (a control when dividers are on)'], ['frame', 'bg', 'the frame of an idle pane'], ['button-line', 'bg', 'a button\'s outline on the ground'],
  ['button-line', 'panel', 'a button\'s outline on a panel'], ['edge', 'raised', 'a slider track or a check in the settings dialog'], ['edge', 'bg', 'the empty-state drawing on the ground'], ['hair', 'panel', 'the rule between list rows']];
for (const [n, r] of Object.entries(looks)) { const v = M.mix(r).vars; say(`   ${n}: ` + pairs.slice(1).map(([a, b]) => `${a}/${b} ${M.color.ratio(v['--hx-' + a], v['--hx-' + b]).toFixed(2)}`).join(' · ')); }
