// units.json is the source. This writes core/units.mjs (so the core needs no file access) and the table in SPEC.md.
//   node tools/build-units.mjs           write
//   node tools/build-units.mjs --check   only say whether they are up to date (exit 1 if not)
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = p => fileURLToPath(new URL('../' + p, import.meta.url));
const T = JSON.parse(fs.readFileSync(at('units.json'), 'utf8'));
const js = `// Generated from units.json by tools/build-units.mjs. Do not edit.\nexport default ${JSON.stringify(T)};\n`;
const cell = s => '`' + s.replace(/\|/g, '\\|') + '`';
const rows = T.units.map(u => `| ${cell(u.code)} | ${u.symbol} | ${u.kind} | ${u.times}${u.over ? ' / ' + u.over : ''}${u.plus ? ', after adding ' + u.plus : ''} | ${(u.also || []).map(cell).join(' ')} |`);
const table = ['| Code | Shown as | Kind | Times this = the kind\'s base unit | Also read |', '|---|---|---|---|---|', ...rows].join('\n');
const spec = fs.readFileSync(at('SPEC.md'), 'utf8').replace(/\r\n/g, '\n');
const marked = /(<!-- units:begin -->\n)[\s\S]*?(\n<!-- units:end -->)/;
if (!marked.test(spec)) throw new Error('SPEC.md has no units markers');
const next = spec.replace(marked, (_, a, b) => a + table + b);
if (process.argv.includes('--check')) {
  const ok = fs.readFileSync(at('core/units.mjs'), 'utf8').replace(/\r\n/g, '\n') === js && next === spec;
  console.log(ok ? 'units: up to date' : 'units: run node tools/build-units.mjs'); process.exitCode = ok ? 0 : 1;
} else { fs.writeFileSync(at('core/units.mjs'), js); fs.writeFileSync(at('SPEC.md'), next); console.log(`${T.units.length} units written`); }
