// The same without a screen.   node cli.mjs <items.json> <query.json | words …>
// items.json: a list of items; both files in the text form of layer 1 (JSON, with {"$date":"…"} for typed values).
import fs from 'node:fs';
import { Finder } from './core/index.mjs';
import { id, plain } from '../matter/core/index.mjs';
import host from '../matter/host/today.mjs';

const [from, ...rest] = process.argv.slice(2);
if (!from) { console.log('node cli.mjs <items.json> <query.json | words …>      without a query: what there is to ask for'); process.exit(2); }
try {
  const file = f => plain.read(fs.readFileSync(f, 'utf8')), f = new Finder({ life: id.make(host) });
  for (const x of f.sync(file(from)).leftOut) console.error(`left out: ${x.id}, ${x.at}: ${x.why}`);
  if (!rest.length) { const o = f.overview(), map = m => Object.fromEntries([...m].map(([k, v]) => [k, v instanceof Map ? map(v) : v])); console.log(plain.write({ items: o.items, types: map(o.types), tags: map(o.tags), fields: map(o.fields) }, { indent: 2 })); }
  else console.log(plain.write(f.find(/\.json$/.test(rest[0]) ? file(rest[0]) : { format: 'hex-query', version: 1, where: { words: rest.join(' ') }, limit: 50 }), { indent: 2 }));
} catch (e) { console.error(e.message + (e.hint ? `\n${e.hint}` : '')); process.exitCode = 1; }
