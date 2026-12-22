// How big and how fast.   node tools/bench.mjs      (run it with nothing else busy)
import fs from 'node:fs';
import zlib from 'node:zlib';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
const at = p => fileURLToPath(new URL('../' + p, import.meta.url));
let raw = 0, all = ''; for (const f of fs.readdirSync(at('core'))) { const s = fs.readFileSync(at('core/' + f), 'utf8'); raw += Buffer.byteLength(s); all += s; }
console.log(`core: ${(raw / 1024).toFixed(0)} kB in ${fs.readdirSync(at('core')).length} files, ${(zlib.gzipSync(all).length / 1024).toFixed(0)} kB compressed`);
const t0 = performance.now(), M = await import('../core/index.mjs'), host = (await import('../host/today.mjs')).default;
console.log(`loading: ${(performance.now() - t0).toFixed(0)} ms`);

const rate = (name, f, unit = '', per = 1) => {
  for (const end = performance.now() + 150; performance.now() < end;) f();                 // warm up
  let n = 0; const s = performance.now(); let e; do { f(); n++; e = performance.now(); } while (e - s < 500);
  const x = n * per / ((e - s) / 1000); console.log(`${name.padEnd(46)}${(x >= 100 ? Math.round(x).toLocaleString('en') : x.toFixed(1)).padStart(12)} ${unit || 'a second'}`);
};
const mb = new Uint8Array(4 << 20).map((_, i) => i * 31), a = M.number.of('1234.56'), b = M.number.of('1.27');
const words = Array.from({ length: 1000 }, (_, i) => ['kábelcsatorna', 'Összekötő', 'szigetelt vezeték', 'zsákos cement', 'dugalj'][i % 5] + ' ' + (i * 7919) % 1000);
const doc = { format: 'demo', version: 1, items: Array.from({ length: 200 }, (_, i) => ({ name: words[i], price: M.number.of(`${i}.5`), count: i, on: true })) }, enc = M.value.encode(doc), txt = M.plain.write(doc);
rate('SHA-256, our own', () => M.fingerprint.ofBytes(mb), 'MB/s', 4);
const { createHash } = await import('node:crypto'); rate('SHA-256, the host\'s', () => createHash('sha256').update(mb).digest(), 'MB/s', 4);
rate('text → UTF-8', () => M.text.encode(txt), 'MB/s', txt.length / 1048576);
rate('number.add', () => M.number.add(a, b)); rate('number.multiply', () => M.number.multiply(a, b)); rate('number.round to 0.01', () => M.number.round(a, '0.01', 'half-away'));
rate('unit.convert', () => M.unit.convert('2.5 km', 'm')); rate('time.addDays', () => M.time.addDays('2026-12-22', 30)); rate('time.resolve', () => M.time.resolve(host, '2026-12-22T10:46', 'Europe/Budapest'));
rate('id.make', () => M.id.make(host)); rate('id.read', () => M.id.read('KVGQ-ZNVW-RASB-HQYV-3J5G'));
rate('sorting 1,000 Hungarian names', () => M.text.sort(words), 'lists a second');
rate(`value.encode, ${(enc.length / 1024).toFixed(0)} kB`, () => M.value.encode(doc), 'MB/s', enc.length / 1048576); rate('value.decode', () => M.value.decode(enc), 'MB/s', enc.length / 1048576);
rate('plain.read', () => M.plain.read(txt), 'MB/s', txt.length / 1048576); rate('JSON.parse, for comparison', () => JSON.parse(txt.replace(/\$/g, '')), 'MB/s', txt.length / 1048576);
