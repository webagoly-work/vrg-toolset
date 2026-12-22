// s5: empty and full states, odd input, wrong dates, many items. Each graph is put into a folder of its own and chosen with "Másik mappa".
import path from 'node:path';
import { scenario, freshHome } from './drive.mjs';
import { SCRATCH, writeStack, odd, small, madeUpStack } from './stacks.mjs';

const home = freshHome(path.join(SCRATCH, 'home-s5'), { on: true });
const say = (what, v) => console.log('  ' + what + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));
const dir = name => path.join(SCRATCH, 'stacks', name);
const now = new Date(), iso = d => d.toISOString(), today = iso(now).slice(0, 10);
const bare = (nodes = [], edges = []) => ({ schema: 2, generated: iso(now), layers: [], entities: [], nodes, edges });

writeStack(path.join(home, 'stack'), odd());
writeStack(dir('empty'), bare());
writeStack(dir('one'), bare([{ id: 'S:egyetlen', kind: 'ask', title: 'Az egyetlen kérés', t: today, state: 'open' }]));
writeStack(dir('undated'), bare([{ id: 'T:a', kind: 'todo', title: 'Dátum nélküli teendő', state: 'open' }, { id: 'Q:b', kind: 'decision', title: 'Dátum nélküli döntés', state: 'open' }]));
{ const g = small(); const S = g.nodes.filter(n => n.id.startsWith('S:k'));
  S[0].t = '1970-01-01'; S[0].title = 'Kérés 1970-ből (nulla időbélyeg)'; S[1].t = '2099-06-01'; S[1].title = 'Kérés a jövőből'; S[2].t = '2026-02-30'; S[2].title = 'Február 30.'; S[3].t = 'tegnap'; S[3].title = 'Dátum helyett szó';
  writeStack(dir('dates'), g); }
{ const late = new Date(now); late.setHours(0, 30, 0, 0); writeStack(dir('built-0030'), small({ builtAt: iso(late) })); }
{ const y = new Date(now.getTime() - 86_400_000); y.setHours(20, 0, 0, 0); writeStack(dir('built-yesterday'), small({ builtAt: iso(y) })); }
{ const g = small(); for (let i = 0; i < 600; i++) g.nodes.push({ id: 'S:suru' + i, kind: 'ask', title: `Sűrű nap ${i + 1}. kérése`, t: '2026-12-10', state: 'open' }); writeStack(dir('busy-day'), g); }
writeStack(dir('schema3'), { ...small(), schema: 3 });
writeStack(dir('no-nodes'), { schema: 2, generated: iso(now), nodes: 'nincs', edges: [] });
writeStack(dir('zero-bytes'), '');
writeStack(dir('bom'), '\uFEFF' + JSON.stringify(small()));
for (const scale of [1, 3, 5, 8]) writeStack(dir('big' + scale), madeUpStack({ scale, builtAt: iso(now), last: today }));

// "Másik mappa" (or the question itself), the path typed, Enter; then the picture or the reason
async function use(hex, name) {
  if (!(await hex.ms(`document.querySelector('#cols').hidden`))) { await hex.click('[data-act="change"]'); await hex.until('the question', () => hex.has('#folder')); }
  await hex.focusOn('#folder'); await hex.key('a', { ctrl: true }); await hex.type(dir(name));
  const t = Date.now(); await hex.key('Enter');
  const r = await hex.until('an answer', async () => { if (!(await hex.ms(`document.querySelector('#cols').hidden`))) return { shown: true }; const w = await hex.text('#setup .warn'); return w ? { shown: false, warn: w } : null; }, 60);
  return { ...r, ms: Date.now() - t };
}
const look = async hex => { const s = await hex.state(); return { items: s.items, cells: s.cells, top: (await hex.text('#top')).split('\n')[0], frameMs: await hex.frameMs() }; };

await scenario('s5a empty and nearly empty', home, async hex => {
  await hex.open(); await hex.wait(800);
  say('empty graph', await use(hex, 'empty')); await hex.wait(500);
  say('what the page says', { ...(await look(hex)), right: (await hex.text('#right')).replace(/\n+/g, ' | '), left: (await hex.text('#left')).replace(/\n+/g, ' | ').slice(0, 160) });
  await hex.shot('50-empty-graph');
  say('one item', await use(hex, 'one')); await hex.wait(400); say('', await look(hex)); await hex.shot('51-one-item');
  say('only undated items', await use(hex, 'undated')); await hex.wait(400); say('', await look(hex)); await hex.shot('52-only-undated');
  for (const n of ['schema3', 'no-nodes', 'zero-bytes', 'bom']) say(n, await use(hex, n));
  await hex.shot('53-bom-file');
  say('main process said', hex.out.filter(l => l.startsWith('[hex]')).slice(-6));
});

await scenario('s5b wrong dates, build time, odd titles', home, async hex => {
  await hex.ready(); await hex.wait(1500);
  say('dates', await use(hex, 'dates')); await hex.wait(500); say('', await look(hex)); await hex.shot('54-wrong-dates');
  for (const [word, what] of [['1970', 'the 1970 one'], ['jovobol', 'the 2099 one'], ['februar 30', 'Feb 30'], ['datum helyett', 'a word for a date']]) {
    await hex.set('#focus-kind', 'item'); await hex.focusOn('#focus-item'); await hex.key('a', { ctrl: true }); await hex.type(word); await hex.wait(200);
    say(what, await hex.ms(`document.querySelector('.few button')?.innerText.replace(/\\n+/g, ' | ') ?? 'not found'`));
  }
  await hex.set('#focus-kind', '');
  say('built at 00:30 today (local time)', await use(hex, 'built-0030')); say('', (await look(hex)).top + '   [today is ' + new Date().toLocaleDateString('hu-HU') + ']');
  await hex.shot('55-built-after-midnight');
  say('built yesterday 20:00', await use(hex, 'built-yesterday')); say('', (await look(hex)).top);

  // odd titles: back to the usual place
  await hex.click('[data-act="change"]'); await hex.until('the question', () => hex.has('#folder')); await hex.click('[data-act="usual"]'); await hex.drawn(); await hex.wait(500);
  for (const [word, what] of [['img', 'a title that looks like HTML'], ['sor', 'a title with a line break, an emoji and Hebrew'], ['SzokozNelkuli', 'a title without spaces']]) {
    await hex.set('#focus-kind', 'item'); await hex.focusOn('#focus-item'); await hex.key('a', { ctrl: true }); await hex.type(word); await hex.wait(200);
    if (!(await hex.has('.few button'))) { say(what, 'not found by "' + word + '"'); continue; }
    await hex.click('.few button'); await hex.wait(400);
    const s = await hex.state(); await hex.clickAt(...await hex.onPicture(...await hex.ms(`mindspace.at(${JSON.stringify(s.view.focus.id)})`))); await hex.wait(400);
    say(what, { h2: (await hex.text('#right h2')).slice(0, 90), realTags: await hex.ms(`document.querySelectorAll('#right img, #right b, #left img, #tip img').length`), wider: await hex.ms(`document.querySelector('#right').scrollWidth > document.querySelector('#right').clientWidth`) });
    if (word === 'img') await hex.shot('56-html-in-title');
    if (word === 'sor') { for (let i = 0; i < 9; i++) await hex.click('[data-zoom="in"]'); await hex.shot('57-odd-titles-in-rows'); await hex.click('[data-zoom="whole"]'); }
  }
  say('the item without a title', await (async () => { await hex.focusOn('#focus-item'); await hex.key('a', { ctrl: true }); await hex.type('S:k3'); await hex.wait(200); return hex.ms(`document.querySelector('.few')?.innerText`); })());
  await hex.set('#focus-kind', ''); await hex.wait(500); await hex.close();
});

await scenario('s5c a busy day and many items', home, async hex => {
  await hex.arrive();
  say('busy day', await use(hex, 'busy-day')); await hex.wait(500);
  let s = await hex.state();
  const cell = (await hex.ms('mindspace.cells()')).filter(c => c.mode === 'group').sort((a, b) => b.n - a.n)[0];
  await hex.clickAt(...await hex.onPicture(cell.x, cell.y)); await hex.wait(500);
  say('the list of the biggest group', { n: cell.n, title: await hex.text('#right h2'), facts: await hex.text('#right .hint'), rows: await hex.ms(`document.querySelectorAll('#right .rows button').length`), last: await hex.text('#right .rows li:last-child') });
  await hex.ms(`document.querySelector('#right').scrollTop = 1e6`); await hex.shot('58-busy-day-list-cut');
  for (let i = 0; i < 12 && await hex.has('[data-act="zoom-cell"]'); i++) { await hex.click('[data-act="zoom-cell"]'); await hex.wait(250); }
  s = await hex.state();
  say('"Ráközelítés" pressed until it goes no further', { k: Math.round(s.view.cam.k * 10) / 10, title: await hex.text('#right h2'), rows: await hex.ms(`document.querySelectorAll('#right .rows button').length`), last: await hex.text('#right .rows li:last-child'), cellNow: (await hex.ms('mindspace.cells()')).sort((a, b) => b.n - a.n)[0] });
  await hex.shot('58b-busy-day-greatest-zoom');
  await hex.key('Escape'); await hex.click('[data-zoom="whole"]');

  for (const scale of [1, 3, 5, 8]) {
    const r = await use(hex, 'big' + scale);
    say('scale ' + scale, r.shown ? { ...r, ...(await look(hex)) } : r);
    if (!r.shown) { await hex.shot('59-too-many-items'); say('main process said', hex.out.filter(l => l.startsWith('[hex]')).slice(-3)); break; }
  }
  await hex.click('[data-act="usual"]').catch(() => {}); await hex.wait(1500); await hex.close();
});
