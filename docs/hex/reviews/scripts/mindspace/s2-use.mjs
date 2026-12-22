// s2: every visible action once, as a newcomer goes through the page from the top of the left panel to the picture and the details.
import path from 'node:path';
import { scenario, freshHome } from './drive.mjs';
import { SCRATCH, writeStack, odd } from './stacks.mjs';

const home = freshHome(path.join(SCRATCH, 'home-s2'), { on: true });
writeStack(path.join(home, 'stack'), odd());
const say = (what, v) => console.log('  ' + what + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));

await scenario('s2 layers, axes, picture, details', home, async hex => {
  await hex.open();
  const first = await hex.state();
  say('start', first);

  // ---- layers
  await hex.click('[data-layer="R"]'); await hex.click('[data-layer="S"]');
  say('two layers off', (await hex.state()).view.off);
  await hex.shot('10-two-layers-off');
  for (const l of ['I', 'Q', 'T', 'L', 'J']) await hex.click(`[data-layer="${l}"]`);
  const none = await hex.state();
  say('every layer off', { items: none.items, cells: none.cells, right: await hex.text('#right'), say: await hex.text('#say'), note: await hex.text('#note') });
  await hex.shot('11-every-layer-off');
  await hex.click('[data-act="all"]');
  say('"Mind" brings them back', (await hex.state()).items === first.items);

  // ---- axes: every pair, by the select's own keys
  await hex.focusOn('#axis-x'); await hex.key('ArrowDown');
  say('ArrowDown on the horizontal axis', { view: [(await hex.state()).view.x, (await hex.state()).view.y], focusStill: await hex.active() });
  await hex.key('ArrowDown'); await hex.key('ArrowDown');
  say('two more', { view: [(await hex.state()).view.x, (await hex.state()).view.y], focusStill: await hex.active() });
  const kinds = ['time', 'path', 'state', 'pillar'];
  for (const x of kinds) for (const y of kinds) {
    if (x === y) continue;
    await hex.set('#axis-x', x); await hex.set('#axis-y', y);
    const s = await hex.state();
    if (s.view.x !== x || s.view.y !== y) say('axis pair not taken', { asked: [x, y], got: [s.view.x, s.view.y] });
    if (!s.cells) say('no cells for', [x, y]);
    if (x === 'state' && y === 'pillar') await hex.shot('12-state-by-pillar');
    if (x === 'path' && y === 'time') await hex.shot('13-path-across-time-down');
  }
  await hex.set('#axis-x', 'time'); await hex.set('#axis-y', 'time');
  say('the same meaning on both', [(await hex.state()).view.x, (await hex.state()).view.y]);
  await hex.set('#axis-x', 'time'); await hex.set('#axis-y', 'path');
  await hex.click('[data-act="swap"]'); say('swap', [(await hex.state()).view.x, (await hex.state()).view.y]); await hex.click('[data-act="swap"]');

  // ---- the picture by mouse: a group, its list, an item, back
  const cells = await hex.ms('mindspace.cells()');
  const group = cells.filter(c => c.mode === 'group').sort((a, b) => b.n - a.n)[0];
  await hex.clickAt(...await hex.onPicture(group.x, group.y));
  say('a click on the biggest group', { n: group.n, title: await hex.text('#right h2'), rows: await hex.ms(`document.querySelectorAll('#right .rows button').length`), last: await hex.text('#right .rows li:last-child') });
  await hex.shot('14-group-list');
  await hex.click('#right .rows li:nth-child(2) button'); await hex.wait(400);
  say('an item from the list', (await hex.text('#right')).replace(/\n+/g, ' | ').slice(0, 400));
  await hex.shot('15-item-details');
  await hex.click('[data-act="back"]'); say('back to the list', await hex.text('#right h2'));
  await hex.click('[data-act="zoom-cell"]'); const z = await hex.state(); say('zoom to the cell', z.view.cam);
  await hex.shot('16-zoomed-to-cell');
  // zoom as far as it goes; is anything still a group?
  for (let i = 0; i < 14; i++) await hex.click('[data-zoom="in"]');
  const deep = await hex.state(), left = (await hex.ms('mindspace.cells()')).filter(c => c.mode === 'group');
  say('at the greatest zoom', { cam: deep.view.cam, groupsLeft: left.length, biggest: Math.max(0, ...left.map(c => c.n)) });
  await hex.shot('17-greatest-zoom');
  await hex.click('[data-zoom="whole"]'); say('"Teljes kép"', (await hex.state()).view.cam);
  const p = await hex.onPicture(500, 300);
  await hex.wheelAt(...p, -400); await hex.wait(200); const w1 = (await hex.state()).view.cam; await hex.dragAt(...p, -150, 40); const w2 = (await hex.state()).view.cam;
  await hex.wheelAt(...p, -200, { modifiers: 8 }); await hex.wait(200); const w3 = (await hex.state()).view.cam;
  say('wheel, drag, Shift+wheel', [w1, w2, w3]);
  await hex.clickAt(...p, 2); await hex.wait(200); say('double click', { cam: (await hex.state()).view.cam, chosen: (await hex.state()).chosen });
  await hex.click('[data-zoom="whole"]');

  // ---- links
  for (const m of ['flows', 'chosen', 'off']) { await hex.set('#links', m); say('links ' + m, { text: await hex.text('#flow-count'), flows: (await hex.state()).flows }); }
  await hex.set('#links', 'chosen');
  await hex.clickAt(...await hex.onPicture(group.x, group.y)); say('"only the chosen one\'s" with a group chosen', { text: await hex.text('#flow-count'), flows: (await hex.state()).flows });
  await hex.shot('18-links-chosen-group');
  await hex.set('#links', 'flows');

  // ---- top row
  await hex.click('[data-act="dividers"]'); say('dividers off', (await hex.state()).view.dividers); await hex.click('[data-act="dividers"]');
  const lw = () => hex.ms(`[document.querySelector('#left').offsetWidth, document.querySelector('#right').offsetWidth, document.querySelector('#stage').offsetWidth]`);
  const d = await hex.spotIn('#left-divider'); await hex.dragAt(...d, 500, 0); say('left divider dragged far right', await lw());
  const d2 = await hex.spotIn('#right-divider'); await hex.dragAt(...d2, -600, 0); say('right divider dragged far left', await lw());
  await hex.shot('19-dividers-at-their-ends');
  await hex.focusOn('#left-divider'); await hex.key('ArrowLeft', { shift: true }); await hex.key('ArrowLeft', { shift: true }); say('divider by keys', await lw());
  await hex.dragAt(...await hex.spotIn('#left-divider'), -600, 0); await hex.dragAt(...await hex.spotIn('#right-divider'), 700, 0); say('both to the other end', await lw());
  await hex.wait(600);
  say('saved', hex.saved().data);
  await hex.close();
});
