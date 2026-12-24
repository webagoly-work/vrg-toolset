// build: one offline page from the modules and parts. node SandPet/build.js [--check]
// Modules (src/modules) are real ES modules, tested with plain node. Parts (src/parts) share one scope and need the page.
// The page gets them all in one script: import lines dropped, "export" dropped, files in the order below.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url)),
  SRC = path.join(DIR, 'src'),
  OUT = path.join(DIR, 'sand-pet.html');
export const MODULES = [
  'util',
  'view',
  'shaders',
  'fields',
  'settings',
  'bed',
  'cube',
  'hand',
  'sand',
  'forms',
  'limbs',
  'anatomy',
  'table',
  'arms',
  'chain',
  'skeleton',
  'field',
  'matter',
  'grains',
  'plates', 'morph',
  'growth',
  'mind', 'spider',
  'needs',
  'life',
  'tend',
  'develop',
  'aware',
  'day',
  'move',
  'manners',
  'body',
  'creature',
  'say',
  'echo',
  'echo-glsl',
  'pool',
  'engine',
];
// Modules taken whole from elsewhere keep their own names: in the page each is one object (import * as ECHO from './echo.js' in the
// modules, the same name here), so that nothing in them can meet a name of ours.
export const NAMESPACES = { echo: 'ECHO', 'echo-glsl': 'ECHOGL' };
export function build() {
  const parts = fs
    .readdirSync(path.join(SRC, 'parts'))
    .filter((f) => f.endsWith('.js'))
    .sort();
  const strip = (s) =>
    s
      .split('\n')
      .filter((l) => !/^import\s/.test(l))
      .map((l) => l.replace(/^export\s+/, ''))
      .join('\n');
  const first = fs.readFileSync(path.join(SRC, 'parts', parts[0]), 'utf8');
  const wrap = (m, src) => {
    const ns = NAMESPACES[m];
    if (!ns) return strip(src);
    const names = [...src.matchAll(/^export\s+(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)].map((x) => x[1]);
    return 'const ' + ns + ' = (() => {\n' + strip(src) + '\nreturn { ' + names.join(', ') + ' };\n})();';
  };
  const mods = MODULES.map((m) => '// ==== module ' + m + '\n' + wrap(m, fs.readFileSync(path.join(SRC, 'modules', m + '.js'), 'utf8'))).join('\n');
  const rest = parts
    .slice(1)
    .map((p) => fs.readFileSync(path.join(SRC, 'parts', p), 'utf8'))
    .join('\n');
  // the modules go inside the page's own block, after the WebGL2 check opens it
  const script = first.trimEnd() + '\n' + mods.trimEnd() + '\n' + rest.trimEnd();
  const page = fs.readFileSync(path.join(SRC, 'page.html'), 'utf8');
  if (!page.includes('/*SCRIPT*/')) throw new Error('build: src/page.html has no /*SCRIPT*/ mark');
  return page.replace('/*SCRIPT*/', () => script);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = build();
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (cur !== html) {
      console.error('sand-pet.html is stale: run node SandPet/build.js');
      process.exit(1);
    }
    console.log('ok: sand-pet.html is current');
  } else {
    fs.writeFileSync(OUT, html);
    console.log('wrote sand-pet.html, ' + html.length + ' bytes');
  }
}
