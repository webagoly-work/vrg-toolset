// What the vectors cover: cases per call, and every case of the calls named on the command line.
//   node 00-vectors-overview.mjs [call ...]
import fs from 'node:fs';
const file = new URL('../../../../Hex/ground/matter/vectors.json', import.meta.url);
const v = JSON.parse(fs.readFileSync(file, 'utf8'));
const want = process.argv.slice(2);
if (!want.length) {
  for (const g of v.groups) console.log(String(g.cases.length).padStart(4), g.call, g.note ? '- ' + g.note : '');
  console.log('zones:', Object.keys(v.zones || {}).join(', '));
} else {
  for (const g of v.groups) {
    if (!want.includes(g.call)) continue;
    console.log('== ' + g.call);
    for (const c of g.cases) console.log(JSON.stringify(c.in !== undefined ? c.in : c.repeat ? { repeat: c.repeat } : c), '=>', c.error ? 'ERROR ' + c.error : JSON.stringify(c.out));
  }
}
