// units.json is the source. This writes core/units.mjs (so the core needs no file access) and the table in SPEC.md.
//   node tools/build-units.mjs           write
//   node tools/build-units.mjs --check   only say whether they are up to date (exit 1 if not)
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const at = p => fileURLToPath(new URL('../' + p, import.meta.url));
const T = JSON.parse(fs.readFileSync(at('units.json'), 'utf8'));
// A row added after version 1 says so ("since": 2) and must not touch anything version 1 could have stored: SPEC §7.1.
const first = T.units.filter(u => !u.since), seen = new Set(), wrong = [];
if (createHash('sha256').update(JSON.stringify(first.map(({ code, kind, times, over, plus, also }) => [code, kind, times, over, plus, also]))).digest('hex') !== '273f26b1fdf7a5da01b603b0c5e5553cdc6d73d0279ebe95aed4c65b75f9ad6e') wrong.push('the rows of version 1 were changed, or a new row has no "since"');
for (const u of T.units) {
  for (const n of [u.code, ...(u.also || [])]) { if (seen.has(n)) wrong.push(`${n} stands twice`); seen.add(n); }
  if (!/^(1|[\x21-\x2b\x2d\x2f\x3a-\x7e][\x21-\x7e]*)$/.test(u.code)) wrong.push(`${u.code}: a code is visible ASCII and begins with no digit, point or comma`);
  if (u.since) for (const n of u.also || []) if (/^[\x21-\x7e]+$/.test(n)) wrong.push(`${u.code}: "${n}" is plain ASCII, so version 1 may have stored it as a unit of its own; only names with other characters can be added`);
}
if (wrong.length) { console.error('units.json:\n  ' + wrong.join('\n  ')); process.exit(1); }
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
