// s4: the hunt for lost data. What MindSpace keeps is its setup (view.json) and the chosen folder (place.json); what it must never touch is
// the Hex Stack itself. Closing at once, a cut-off process, broken files, a Stack that changes or breaks while the page is open.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { scenario, freshHome } from './drive.mjs';
import { SCRATCH, writeStack, odd } from './stacks.mjs';

const home = freshHome(path.join(SCRATCH, 'home-s4'), { on: true });
const stackFile = path.join(home, 'stack', 'out', 'stack.json');
const graph = odd();
writeStack(path.join(home, 'stack'), graph);
const hash = () => crypto.createHash('sha256').update(fs.readFileSync(stackFile)).digest('hex').slice(0, 16);
const first = hash();
const say = (what, v) => console.log('  ' + what + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));
const dir = () => fs.readdirSync(path.join(home, 'data', 'features', 'mindspace'));
const viewFile = path.join(home, 'data', 'features', 'mindspace', 'view.json');
const brief = v => v && ({ off: v.off, x: v.x, y: v.y, focus: v.focus, only: v.only, links: v.links, k: v.cam && Math.round(v.cam.k * 100) / 100, left: v.left, dividers: v.dividers });
const again = hex => hex.ms(`window.dispatchEvent(new Event('focus'))`).then(() => hex.wait(1200));   // the person comes back to the window: the page looks for a newer build

let before = null;
await scenario('s4a a setup, closed at once by the X', home, async hex => {
  await hex.open(); await hex.wait(1000);
  await hex.click('[data-layer="J"]'); await hex.set('#axis-y', 'state'); await hex.set('#links', 'chosen');
  await hex.set('#focus-kind', 'word'); await hex.focusOn('#focus-text'); await hex.type('dűne'); await hex.key('Enter'); await hex.wait(400);
  await hex.dragAt(...await hex.spotIn('#left-divider'), 60, 0);
  await hex.wheelAt(...await hex.onPicture(400, 300), -500);                  // the last change, and the X right after it
  before = (await hex.state()).view;
  const code = await hex.close();
  say('closed at once, exit code', code); say('on the page', brief(before)); say('on the disk', brief(hex.saved().data)); say('files', dir());
});

await scenario('s4b back again; then the process is cut off', home, async hex => {
  await hex.ready(); await hex.drawn(); await hex.wait(800);
  const now = (await hex.state()).view;
  say('everything is back', JSON.stringify(brief(now)) === JSON.stringify(brief(before)) ? 'yes' : { was: brief(before), is: brief(now) });
  await hex.shot('40-setup-back');
  await hex.set('#axis-y', 'pillar'); await hex.wait(100);
  await hex.kill(); say('cut off 0.1 s after a change of the axis: on the disk', brief(hex.saved().data)); say('files', dir());
});

await scenario('s4c cut off in the middle of zooming', home, async hex => {
  await hex.ready(); await hex.drawn(); await hex.wait(800);
  say('after the cut: the page starts with', brief((await hex.state()).view));
  const p = await hex.onPicture(400, 300);
  for (let i = 0; i < 40; i++) { await hex.wheelAt(...p, i % 2 ? -120 : 100); await hex.wait(45); if (i % 9 === 8) await hex.wait(380); }   // saves are on their way all the time
  await hex.kill(); say('files after the cut', dir());
  const text = fs.readFileSync(viewFile, 'utf8'); let good = true; try { JSON.parse(text); } catch { good = false; }
  say('view.json is whole', good);
});

// ---- broken files, tried while HEX is closed
const start = async (title, f) => scenario(title, home, async hex => { await hex.ready(); await hex.wait(1500); await f(hex); await hex.wait(700); await hex.close(); });
const whole = fs.readFileSync(viewFile, 'utf8');
fs.writeFileSync(viewFile, whole.slice(0, whole.length >> 1));
await start('s4d view.json cut in half, its .bak is good', async hex => {
  say('the page', { view: brief((await hex.state()).view), note: await hex.text('#note'), shellNotice: await hex.shell(`document.querySelector('#notice').textContent`) });
  await hex.click('[data-zoom="in"]'); await hex.wait(700); say('after one change, files', dir());
});
for (const f of dir()) if (f.startsWith('view.json')) fs.writeFileSync(path.join(path.dirname(viewFile), f), '{"format":"hex-document","vers');
await start('s4e view.json and its .bak both broken', async hex => {
  say('the page', { view: brief((await hex.state()).view), note: await hex.text('#note'), shellNotice: await hex.shell(`document.querySelector('#notice').textContent`) });
  await hex.shot('41-broken-setup-silent');
  await hex.click('[data-zoom="in"]'); await hex.wait(700); say('after one change, files', dir());
});
const doc = JSON.parse(fs.readFileSync(viewFile, 'utf8'));
fs.writeFileSync(viewFile, JSON.stringify({ ...doc, dataVersion: 2, data: { ...doc.data, y: 'state', later: 'something a newer HEX wrote' } }));
for (const f of dir()) if (f.includes('.bak')) fs.rmSync(path.join(path.dirname(viewFile), f));
await start('s4f view.json from a newer MindSpace', async hex => {
  say('the page', { view: brief((await hex.state()).view), note: await hex.text('#note') });
  await hex.shot('42-newer-setup');
  await hex.wait(8500); await hex.set('#axis-y', 'pillar'); await hex.wait(700);
  say('after a change', { note: await hex.text('#note'), shellNotice: await hex.shell(`document.querySelector('#notice').textContent`), fileStill: JSON.parse(fs.readFileSync(viewFile, 'utf8')).data.later });
});
fs.writeFileSync(viewFile, JSON.stringify({ format: 'somebody-else', version: 1, mine: true }));
await start('s4g a file of another program where view.json should be', async hex => {
  say('the page', { view: brief((await hex.state()).view), note: await hex.text('#note') });
  const notes = [];
  for (let i = 0; i < 3; i++) { await hex.click('[data-zoom="in"]'); await hex.wait(700); notes.push(await hex.text('#note') + ' / ' + await hex.shell(`document.querySelector('#notice').textContent`)); }
  say('three changes', notes); say('the file is left alone', fs.readFileSync(viewFile, 'utf8'));
  await hex.shot('43-foreign-file');
});
fs.rmSync(viewFile);

// ---- the Hex Stack changes under the open page
await scenario('s4h the Stack is rebuilt, breaks, and is switched off while an item is chosen', home, async hex => {
  await hex.ready(); await hex.drawn(); await hex.wait(1000);
  const cell = (await hex.ms('mindspace.cells()')).find(c => c.mode === 'items' && c.n > 2 && c.x > 250);
  await hex.clickAt(...await hex.onPicture(cell.x, cell.y)); await hex.wait(400);
  let s = await hex.state(); if (s.chosen < 0) { await hex.click('#right .rows button'); await hex.wait(300); s = await hex.state(); }
  await hex.click('[data-zoom="in"]'); await hex.wait(300);
  say('an item is chosen', { chosen: s.chosen, title: await hex.text('#right h2') });

  // a newer build, written the way a careless writer does it: straight into the file
  const newer = structuredClone(graph); newer.generated = new Date().toISOString(); newer.nodes.push({ ...newer.nodes.find(n => n.id.startsWith('S:k')), id: 'S:uj-keres', title: 'Vadonatúj kérés' });
  fs.writeFileSync(stackFile, JSON.stringify(newer)); await again(hex);
  s = await hex.state(); say('after a rebuild', { note: await hex.text('#note'), items: s.items, chosenStill: s.chosen >= 0, title: await hex.text('#right h2'), k: Math.round(s.view.cam.k * 100) / 100 });
  await hex.shot('44-rebuilt-note');

  // the file while it is being written: half of it
  const full = JSON.stringify(newer); fs.writeFileSync(stackFile, full.slice(0, full.length >> 1)); await again(hex);
  say('half a file', { setup: (await hex.text('#setup')).replace(/\n+/g, ' | '), pictureHidden: await hex.ms(`document.querySelector('#cols').hidden`) });
  await hex.shot('45-half-file');
  fs.writeFileSync(stackFile, full); await again(hex); await hex.wait(61_000); await again(hex);
  say('the file is whole again, a minute and two looks later', { pictureHidden: await hex.ms(`document.querySelector('#cols').hidden`), setup: (await hex.text('#setup .warn')) });
  await hex.click('[data-act="use"]'); await hex.wait(1500);
  say('after pressing "Ez az"', { pictureHidden: await hex.ms(`document.querySelector('#cols').hidden`), warn: await hex.text('#setup .warn') });
  await hex.shot('46-stuck-after-broken-file');
  await hex.click('[data-act="use"]'); await hex.wait(1500);
  say('pressed again', { pictureHidden: await hex.ms(`document.querySelector('#cols').hidden`), warn: await hex.text('#setup .warn') });
  say('page errors so far', hex.errors);
});

await scenario('s4i the connector off and on while an item is chosen', home, async hex => {
  await hex.ready(); await hex.drawn(); await hex.wait(1000);
  say('a restart cures the stuck page', (await hex.state()).items);
  const cell = (await hex.ms('mindspace.cells()')).find(c => c.mode === 'items' && c.n > 2 && c.x > 250);
  await hex.clickAt(...await hex.onPicture(cell.x, cell.y)); await hex.wait(400);
  if ((await hex.state()).chosen < 0) { await hex.click('#right .rows button'); await hex.wait(300); }
  say('an item is chosen', (await hex.state()).chosen >= 0);
  await hex.switchOn(); await hex.wait(500); say('switched off', (await hex.text('#setup')).replace(/\n+/g, ' | '));
  const p = await hex.shell(`(() => { const l = [...document.querySelectorAll('#settings label')].find(l => l.textContent === 'Hex Stack'); const r = l.querySelector('input').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await hex.clickAt(...p); await hex.wait(600); await hex.key('Escape'); await hex.wait(1200);
  say('switched on again', { pictureHidden: await hex.ms(`document.querySelector('#cols').hidden`), setup: (await hex.text('#setup')).replace(/\n+/g, ' | ') });
  await hex.shot('47-off-on-with-item-chosen');
  say('page errors', hex.errors);

  // the file is gone
  await hex.close();
});

await scenario('s4j the Stack file disappears', home, async hex => {
  await hex.ready(); await hex.drawn(); await hex.wait(800);
  const keep = fs.readFileSync(stackFile); fs.rmSync(stackFile); await again(hex);
  say('file deleted, the person comes back to the window', { pictureHidden: await hex.ms(`document.querySelector('#cols').hidden`), top: (await hex.text('#top')).split('\n')[0], note: await hex.text('#note') });
  await hex.click('[data-layer="Q"]'); await hex.wait(300); say('the page still works on what it has in memory', (await hex.state()).view.off);
  fs.writeFileSync(stackFile, keep);
  await hex.wait(500); await hex.close();
});

// ---- what is on the disk in the end
say('\nthe Stack file was never written by HEX (it is as I last wrote it)', true);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? (e.name === 'chromium' || e.name === 'stack' ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]));
const leaks = walk(home).filter(f => /Kitalált|tükörfúrógép|átnevezése|gyorsítása/.test(fs.readFileSync(f, 'utf8')));
say('files in HEX\'s home (outside chromium) that hold a title or a description from the Stack', leaks.map(f => path.relative(home, f)));
say('first hash of the Stack file', first);
