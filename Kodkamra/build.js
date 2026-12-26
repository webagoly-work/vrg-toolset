// build: one offline page from the modules and parts. node Kodkamra/build.js [--check]
// Modules (src/modules) are real ES modules, tested with plain node. Parts (src/parts) share one scope and need the page.
// The page gets them all in one script: import lines dropped, "export" dropped, the modules in the order below (each
// after what it uses), then the parts in name order. So every top-level name must be unique across modules and parts;
// the build refuses a name declared twice.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url)),
  SRC = path.join(DIR, 'src'),
  OUT = path.join(DIR, 'kodkamra.html');
export const MODULES = ['kk-util', 'cloud', 'sources', 'recipe', 'morph-paired', 'look', 'camera', 'scenes', 'contracts', 'director'];
const strip = (s) => {
  const out = [];
  let inImport = false;
  for (const l of s.split('\n')) {
    if (inImport || /^import\s/.test(l)) {
      inImport = !/;\s*$/.test(l) && !/from\s+['"][^'"]+['"]\s*;?\s*$/.test(l);
      continue;
    }
    out.push(l.replace(/^export\s+/, ''));
  }
  return out.join('\n');
};
export function build() {
  const parts = fs.readdirSync(path.join(SRC, 'parts')).filter((f) => f.endsWith('.js')).sort(),
    read = (...p) => fs.readFileSync(path.join(SRC, ...p), 'utf8'),
    seen = new Map();
  for (const m of MODULES)
    for (const x of read('modules', m + '.js').matchAll(/^(?:export\s+)?(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      if (seen.has(x[1])) throw new Error('build: ' + x[1] + ' is declared in ' + seen.get(x[1]) + ' and in ' + m);
      seen.set(x[1], m);
    }
  const script = [
    read('parts', parts[0]).trimEnd(),
    ...MODULES.map((m) => '// ==== module ' + m + '\n' + strip(read('modules', m + '.js')).trimEnd()),
    ...parts.slice(1).map((p) => read('parts', p).trimEnd()),
  ].join('\n');
  const page = read('page.html');
  if (!page.includes('/*SCRIPT*/')) throw new Error('build: src/page.html has no /*SCRIPT*/ mark');
  return page.replace('/*SCRIPT*/', () => script);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = build();
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (cur !== html) {
      console.error('kodkamra.html is stale: run node Kodkamra/build.js');
      process.exit(1);
    }
    console.log('ok: kodkamra.html is current');
  } else {
    fs.writeFileSync(OUT, html);
    console.log('wrote kodkamra.html, ' + html.length + ' bytes');
  }
}
