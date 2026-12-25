// Size and speed on made-up items.   node --expose-gc tools/bench.mjs [items]      (run it with nothing else busy)
import { performance } from 'node:perf_hooks';
import { Finder } from '../core/index.mjs';
import { typed } from '../../matter/core/index.mjs';
import { made, rng } from '../test/made-up.mjs';

const COUNT = Number(process.argv[2] || 50000), r = rng(1), mb = () => { global.gc(); const m = process.memoryUsage(); return (m.heapUsed + m.arrayBuffers) / 1048576; };
const say = (name, x, unit) => console.log(`${name.padEnd(52)}${x.toFixed(x < 10 ? 2 : 0).padStart(9)} ${unit}`);
const empty = mb(), items = Array.from({ length: COUNT }, (_, i) => made(r, i, COUNT, { long: 30, extra: 60000 }));
const before = mb(), f = new Finder({ life: 'bench' });
let t = performance.now(); for (const it of items) f.put(it); f.text.settle(); say(`building, ${COUNT} items`, performance.now() - t, 'ms');
say('memory of the finder, its own copies of the items too', mb() - before, 'MB');
say('the same with the texts and the caller\'s items', mb() - empty, 'MB');
let entries = 0; for (const w of f.text.words.values()) entries += w.list.length;
say('different words', f.text.words.size, ''); say('words of all items together, each once an item', entries, '');

const time = (name, one, times = 40) => { const ms = []; let last; for (let i = 0; i < times; i++) { const s = performance.now(); last = one(i); ms.push(performance.now() - s); } ms.sort((a, b) => a - b); say(name, ms[times >> 1], `ms   (slowest ${ms[times - 1].toFixed(1)})${last && last.total !== undefined ? `, ${last.total} found` : ''}`); };
const q = (where, more) => () => f.find({ format: 'hex-query', version: 1, ...(where ? { where } : {}), limit: 50, ...more });
const day = typed('date', '2024-06-01');
time('one word, árvíz', q({ words: 'árvíz' })); time('two words, árvíz rajz', q({ words: 'árvíz rajz' })); time('one letter, a', q({ words: 'a' })); time('a word that is nowhere', q({ words: 'xyzxyz' }));
time('a number between two', q({ field: 'price', from: 20, below: 30 })); time('a day from', q({ field: 'day', from: day })); time('type, tag and day', q({ and: [{ type: 'idea' }, { tag: 'core' }, { field: 'day', from: day }] })); time('contains, in the titles', q({ field: 'title', contains: 'viz' }));
time('everything, newest day first', q(null, { order: [{ field: 'day', down: true }] }));
const s = performance.now(); q(null, { order: [{ field: 'title', as: 'hu-windows-1' }] })(); say('everything by title as Windows does, the first time', performance.now() - s, 'ms'); time('the same again', q(null, { order: [{ field: 'title', as: 'hu-windows-1' }] }), 10);
time('within 2 steps', i => f.within(items[i * 7].id, 2)); time('the way between two items', i => f.way(items[i].id, items[COUNT - 1 - i].id)); time('near 3 steps and a word', q({ and: [{ near: items[5].id, steps: 3 }, { words: 'terv' }] }));
time('changing one item', i => { f.put(made(r, i, COUNT, { long: 30, extra: 60000 })); }); time('one word right after a change', i => { f.put(made(r, i, COUNT, { long: 30, extra: 60000 })); return q({ words: 'árvíz' })(); });
time('what changed since 50 changes ago', () => { const p = f.position(); return f.since({ ...p, at: p.at - 50 }); }); time('overview', () => { f.overview(); }, 5);
const again = [...items]; t = performance.now(); const did = f.sync(again); say(`sync with the full list again (${did.same} the same)`, performance.now() - t, 'ms');
say('memory at the end, sort keys too', mb() - before, 'MB');
