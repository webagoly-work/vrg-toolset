// selftest-mindspace-faults.mjs: the faults the fresh review found in MindSpace (docs/hex/reviews/mindspace.md on dn/pebble), each done again
// in the real window as a person would meet it. The names are the review's: F1 … F7, L1 … L3, C1.
//   node Hex/desktop/tools/selftest.mjs mindspace-faults [--fault F1,F4]
// Each starts from a page loaded anew, with a graph and a saved setup of its own, so one that fails does not hide the next.
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { hands } from './selftest-mindspace.mjs';
import { madeUpStack } from '../test/made-up-stack.mjs';

const two = n => String(n).padStart(2, '0');
const dayOf = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const daysAgo = (n, h = 12) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(h, 0, 0, 0); return d; };
// 98 days up to 19 December 2026, built just now
const small = (more = {}) => madeUpStack({ scale: .12, builtAt: new Date().toISOString(), ...more });

export function mindspaceFaults(o) {
  const { ok, js, choose, shot, storage } = o, h = hands(o), { until, frame, within, q, text, has, state, press, clickIn, set, onPicture, ready, drawn } = h;
  const stackFile = (folder = 'stack') => path.join(storage.home, folder, 'out', 'stack.json'), view = path.join(storage.home, 'data', 'features', 'mindspace', 'view.json');
  const write = (graph, folder) => { const f = stackFile(folder); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof graph === 'string' ? graph : JSON.stringify(graph)); };
  const turn = on => js(`hexShell.call('connector.turn', { id: 'hex-stack', on: ${on} })`);
  const soon = (what, f) => until(what, f, 4), drawnNow = async () => !await within(`document.querySelector('#cols').hidden`) && (await state()).cells > 0;
  // coming back to the window: that is when the page looks whether there is a newer build
  const comeBack = async () => { await within(`void dispatchEvent(new Event('focus'))`); await wait(400); };

  // saved: the values of a saved setup, or the text of the file as it stands on the disk
  async function open(graph = small(), saved = null) {
    await wait(500);                                                 // a save of the page before is over
    write(graph);
    for (const f of fs.existsSync(path.dirname(view)) ? fs.readdirSync(path.dirname(view)) : []) fs.rmSync(path.join(path.dirname(view), f));
    if (saved) { fs.mkdirSync(path.dirname(view), { recursive: true }); fs.writeFileSync(view, typeof saved === 'string' ? saved : JSON.stringify({ format: 'hex-document', version: 1, feature: 'mindspace', name: 'view', dataVersion: 1, savedAt: new Date().toISOString(), data: saved })); }
    if (frame()) { await within('void (globalThis.before = true)'); frame().reload(); await until('the page to go', () => within('!globalThis.before')); } else await choose('mindspace');
    await ready(); await h.settled();
  }
  // an item is chosen with the mouse, in the picture or in the list of its group
  async function chooseItem() {
    const cell = await soon('a cell with single items', () => within(`mindspace.cells().find(c => c.mode === 'items' && c.x > 200)`));
    // the first click on a page that has only just appeared can be lost on its way (seen by the review too): it is sent again
    for (let i = 0; i < 4 && (await state()).chosen < 0; i++) { if (await has('#right .rows button')) await clickIn('#right .rows button'); else await press(...await onPicture([cell.x, cell.y - 1])); }
    await soon('the chosen item', async () => (await state()).chosen >= 0);
  }

  const FAULTS = {
    // the data goes away while an item is chosen; the page must find its way back to the picture
    async F1(ok) {
      await open(); await drawn(); await chooseItem();
      await turn(false); await soon('the notice', async () => /ki van kapcsolva/.test(await text('#setup'))); await turn(true);
      ok('the connector switched off and on with an item chosen: the picture is back', await soon('the picture', drawnNow).catch(() => false), await text('#setup'));
      await open(); await drawn(); await chooseItem();
      const other = path.join(storage.home, 'felbemaradt'), good = path.join(storage.home, 'stack'); write('{"schema": 2, "nod', 'felbemaradt');
      await clickIn('[data-act="change"]'); await h.useFolder(other); await soon('the reason', async () => /nem olvasható/.test(await text('#setup')));
      await h.useFolder(good);
      ok('a broken file in another folder, then the good one again: the picture is back', await soon('the picture', drawnNow).catch(() => false), await text('#setup'));
      ok('and an item can be chosen again', await drawnNow() && await chooseItem().then(() => true, () => false));
    },
    // a focus far from the data: every frame took seconds, and the date was saved
    async F2(ok) {
      const slowest = () => within(`(() => { let most = 0; for (let i = 0; i < 3; i++) { const t = performance.now(); mindspace.draw(); most = Math.max(most, performance.now() - t); } return Math.round(most); })()`);
      await open(); await drawn(); await set('#focus-kind', 'day');
      for (const day of ['1900-01-01', '9999-12-31']) {
        await set('#focus-day', day); await wait(100); const ms = await slowest(), kept = (await state()).view.focus?.day ?? '';
        ok(`${day} as the focus: a frame stays fast`, ms < 100, ms + ' ms');
        ok(`${day} is held at the edge of the data, and the field and a line say so`, /^202[67]-/.test(kept) && kept === await within(`document.querySelector('#focus-day').value`) && /adatokon kívül/.test(await text('#note')), [kept, await text('#note')]);
      }
      await wait(600); ok('the far date is not saved', /^202[67]-/.test(h.saved().focus.day), h.saved().focus);
      await open(small(), { focus: { kind: 'day', day: '0002-11-20' } }); await drawn();
      ok('a far date saved earlier does not slow the next start', await slowest() < 100 && (await state()).view.focus.day > '2026', (await state()).view.focus);
      await set('#focus-day', '2026-11-20'); ok('a date inside the data stays as it is', (await state()).view.focus.day === '2026-11-20', (await state()).view.focus);
    },
    // a date typed by hand was taken at the first digit of the year, and the field lost the cursor
    async F3(ok) {
      const day = async () => (await state()).view.focus?.day ?? null, field = () => within(`(() => { const n = document.querySelector('#focus-day'); return { value: n.value, half: n.validity.badInput, cursor: document.activeElement === n }; })()`);
      const go = async () => { await within(`(() => { const n = document.querySelector('#focus-day'); n.blur(); n.focus(); })()`); await wait(120); };
      // day and month are the same number, so the order of the two in this PC's form of the field does not matter
      await open(); await drawn(); await set('#focus-kind', 'day'); await go(); const seen = [];
      for (const c of '11112026') { await h.type(c); await wait(60); seen.push([await day(), (await field()).cursor]); }
      ok('while a date is typed nothing is taken and the cursor stays', seen.every(([d, cursor]) => d === null && cursor), seen);
      ok('the field holds the whole date', (await field()).value === '2026-11-11', await field());
      await o.key('Enter'); await wait(150); ok('Enter takes it, and the panel knows', await day() === '2026-11-11' && (await field()).cursor && await has('[data-act="clear-focus"]') && await has('#focus-near'), [await day(), await field()]);
      await go(); await h.type('1010'); await within('mindspace.redraw()'); await h.type('2026'); ok('a redraw in the middle does not disturb the typing', (await field()).value === '2026-10-10' && await day() === '2026-11-11', [await field(), await day()]);
      await clickIn('[data-layer="R"]'); await wait(200); ok('leaving the field takes it too, and the click that left it counts', await day() === '2026-10-10' && (await state()).view.off.join() === 'R', (await state()).view);
      await clickIn('[data-act="clear-focus"]'); await set('#focus-kind', 'day'); await go(); await h.type('12'); await clickIn('[data-layer="R"]'); await wait(200);
      ok('half a date is kept as it was typed, and is no focus', (await field()).half && await day() === null && (await state()).view.off.length === 0, [await field(), await day()]);
      await set('#focus-day', '2026-11-20'); ok('a day picked from the calendar is taken at once', await day() === '2026-11-20', await day());
      await within(`(() => { const n = document.querySelector('#focus-day'); n.focus(); n.value = ''; n.blur(); })()`); await wait(150); ok('an emptied field takes the focus away', await day() === null, await day());
    },
    // after a zoom the details showed another group than the one chosen: the cells were counted anew, the chosen one kept its number
    async F4(ok) {
      const title = () => text('#right h2'), biggest = () => within(`mindspace.cells().filter(c => c.mode === 'group').sort((a, b) => b.n - a.n)[0]`);
      await open(); await drawn(); let cell = await biggest(); await press(...await onPicture([cell.x, cell.y])); const chosen = await title();
      ok('a group is chosen', / elem/.test(await text('#right')) && chosen.length > 10, chosen);
      for (const step of [1, 2, 3]) { if (await has('[data-act="zoom-cell"]')) await clickIn('[data-act="zoom-cell"]'); const now = await title(); ok(`"Ráközelítés", ${step}: the details show the same group, or none`, now === chosen || now === '', [chosen, now]); }
      await within('mindspace.whole()'); cell = await biggest(); await press(...await onPicture([cell.x, cell.y])); const second = await title();
      const at = await onPicture([cell.x, cell.y]); for (let i = 0; i < 4; i++) { await h.mouse([['mouseWheel', ...at, { deltaX: 0, deltaY: -300 }]]); }
      ok('the same with the wheel', [second, ''].includes(await title()), [second, await title()]);
      // the cursor of the arrow keys stays where it was in time
      await open(); await drawn(); await h.picKey('ArrowRight'); for (let i = 0; i < 3; i++) await h.picKey('ArrowRight');
      const before = (await text('#say')).split(', '); await h.picKey('+'); await h.picKey('+'); await h.picKey('Enter'); const after = (await title()).split(', ');
      const ends = t => t.split(' – ')[0].match(/\d+/g).map(Number), month = t => t.split(' ')[1], order = ['szept.', 'okt.', 'nov.', 'dec.'], no = t => order.indexOf(month(t)) * 31 + ends(t)[1];
      ok('the cursor stays in its row and within four weeks of where it was', after[0] === before[0] && no(after[1]) >= no(before[1]) && no(after[1]) <= no(before[1]) + 31, [before, after]);
    },
    // one item dated 1970 and one 2099 squeezed all the others into one column
    async F5(ok) {
      const g = small(), asks = g.nodes.filter(n => n.id.startsWith('S:k')); asks[0].t = '1970-01-01'; asks[1].t = '2099-06-01';
      await open(g); await drawn(); const seen = await within(`(() => { const c = mindspace.cells(), t = performance.now(); mindspace.draw(); return { ms: performance.now() - t, columns: new Set(c.map(x => Math.round(x.x))).size, wide: Math.max(...c.map(x => x.x)) - Math.min(...c.filter(x => x.x > 120).map(x => x.x)) }; })()`);
      await shot('fault-F5-wrong-dates'); ok('the picture keeps its columns, and is as fast as ever', seen.columns >= 6 && seen.ms < 60, seen);
      const late = await within(`mindspace.cells().sort((a, b) => b.x - a.x || a.y - b.y)[0]`); await press(...await onPicture([late.x, late.y]));
      ok('the far one is there at the end, with its own date', /2099\. jún\. 1\./.test(await text('#right')), await text('#right'));
    },
    // a build made after midnight was shown with the date of the day before; the age counted full 24 hours
    async F6(ok) {
      const top = async at => { await open(small({ builtAt: at.toISOString() })); await drawn(); return text('#top p'); }, now = new Date(), said = d => `${d.getFullYear()}. ${['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'][d.getMonth()]} ${d.getDate()}.`;
      const night = daysAgo(0, 0), evening = daysAgo(1, 23); night.setMinutes(0, 30);
      const a = await top(night); ok('built just after midnight: the date of today, and "mai"', a === `Hex Stack: ${said(now)}, mai.`, a);
      const b = await top(evening); ok('built late yesterday evening: the date of yesterday, one day old', b === `Hex Stack: ${said(evening)}, 1 napos.`, b);
    },
    // one failed look at the file threw the picture away, and the page never looked again; a deleted file was not mentioned at all
    async F7(ok) {
      const line = async () => /most nem olvasható/.test(await text('#top')), half = '{"schema": 2, "nod', seen = async () => ({ picture: await drawnNow(), top: await text('#top'), setup: await text('#setup') });
      await open(); await drawn(); await chooseItem(); const { chosen } = await state();
      write(half); await comeBack(); ok('half a file: the last picture stays with what was chosen, and a line says so', await drawnNow() && (await state()).chosen === chosen && await line(), await seen());
      write(small()); await comeBack(); ok('whole again: the next look finds it, and the line goes', await soon('the picture', async () => await drawnNow() && !await line()).catch(() => false), await seen());
      fs.rmSync(stackFile()); await comeBack(); ok('a deleted file: the picture stays, and a line says so', await drawnNow() && await line(), await seen());
      write(small()); await comeBack(); ok('there again: the line goes', await soon('the line to go', async () => await drawnNow() && !await line()).catch(() => false), await seen());
      // nothing to show from the start
      await open(half); await soon('the question', () => has('#folder')); await within(`document.querySelector('#folder').value = 'D:\\\\fel'`);
      await comeBack(); write(half + 'es'); await comeBack(); ok('looking again does not touch a half-typed folder', await within(`document.querySelector('#folder')?.value`) === 'D:\\fel', await seen());
      write(small()); await comeBack(); ok('a file that is whole by now is found without a word from the person', await soon('the picture', drawnNow).catch(() => false), await seen());
      await turn(false); await wait(200); ok('switched off, the picture goes', /ki van kapcsolva/.test(await text('#setup')) && !await drawnNow(), await seen()); await turn(true); await soon('the picture', drawnNow);
    },
    // about 50,000 items: "Ez most nem sikerült." and no reason
    async F8(ok) {
      const many = small(); for (let i = 0; i < 60_000; i++) many.nodes.push({ id: 'S:sok' + i, layer: 'S', kind: 'ask', title: 'sok ' + i, brief: '', t: '2026-12-01', state: '', ent: [] });
      const large = small(); for (let i = 0; i < 30_000; i++) large.nodes.push({ id: 'S:sok' + i, layer: 'S', kind: 'ask', title: 'hosszú cím '.repeat(15), brief: '', t: '2026-12-01', state: '', ent: [] });
      await open(large); await drawn(); ok('more than one answer can hold: all of it is there', (await state()).items > 30_000, await state());
      await open(many); await soon('the question', () => has('#folder')); ok('too many items: the page says so', /túl sok elem/i.test(await text('#setup .warn')), await text('#setup'));
      await open(); await drawn(); write(many); await comeBack(); await wait(1200);
      ok('a newer build that is too large: the last picture stays, and the line gives the reason', await drawnNow() && /túl sok elem/i.test(await text('#top')), await text('#top'));
    },
    // one Escape too many threw away the focus, "only what is connected", the axis of steps and the zoom
    async L1(ok) {
      await open(); await drawn(); await set('#focus-kind', 'line'); await set('#focus-line', await within(`document.querySelectorAll('#focus-line option')[1].value`)); await clickIn('[data-act="only"]'); await set('#axis-y', 'step'); await h.picKey('+');
      const before = q((await state()).view); await h.picKey('Escape'); await h.picKey('Escape');
      ok('Escape on the picture with nothing open changes nothing', q((await state()).view) === before && (await state()).view.focus.kind === 'line', [before, (await state()).view]);
      await h.picKey('0'); const cell = await within(`mindspace.cells()[0]`); await press(...await onPicture([cell.x, cell.y])); ok('something is chosen', await within(`document.body.classList.contains('reading')`));
      for (let i = 0; i < 4; i++) { await h.picKey('Escape'); await wait(40); }
      ok('it closes what is open, and stops there', !await within(`document.body.classList.contains('reading')`) && (await state()).view.focus?.kind === 'line' && (await state()).view.y === 'step', (await state()).view);
      await clickIn('[data-act="clear-focus"]'); ok('clearing the focus is the button\'s work', (await state()).view.focus === null);
    },
    // half-typed text in the left panel was thrown away by a click elsewhere in it
    async L2(ok) {
      const value = s => within(`document.querySelector('${s}')?.value`), go = async s => { await within(`document.querySelector('${s}').focus()`); await wait(120); };
      await open(); await drawn(); await set('#focus-kind', 'word'); await go('#focus-text'); await h.type('dune ment'); await clickIn('[data-layer="R"]');
      ok('a word stays when a layer is clicked', await value('#focus-text') === 'dune ment' && (await state()).view.off.join() === 'R', await value('#focus-text'));
      await set('#axis-y', 'state'); await go('#focus-text'); await within(`(() => { const n = document.querySelector('#focus-text'); n.setSelectionRange(9, 9); })()`); await h.type('es'); await within('mindspace.redraw()'); await h.type('e');
      ok('it can be finished later, a redraw in between does not matter', await value('#focus-text') === 'dune mentese', await value('#focus-text'));
      await clickIn('[data-act="word-go"]'); ok('and sent', await soon('the word', async () => (await state()).view.focus?.text === 'dune mentese').catch(() => false), (await state()).view.focus);
      await within(`(() => { const n = document.querySelector('#focus-text'); n.focus(); n.select(); document.execCommand('delete'); })()`); await clickIn('[data-layer="R"]'); ok('a deleted text stays deleted', await value('#focus-text') === '', await value('#focus-text'));
      await set('#focus-kind', 'item'); await go('#focus-item'); await h.type('vonal'); await soon('hits', () => has('.few button')); await clickIn('[data-layer="J"]');
      ok('the search for an item stays, with its hits', await value('#focus-item') === 'vonal' && await has('.few button'), await value('#focus-item'));
      await clickIn('.few button'); ok('and a hit can be chosen', (await state()).view.focus?.kind === 'item' && await value('#focus-item') === '', [(await state()).view.focus, await value('#focus-item')]);
    },
    // a saved setup that cannot be read was replaced by the default without a word
    async L3(ok) {
      await open(small(), '{"format": "hex-docum'); await drawn(); let said = await text('#note');
      ok('a broken setup: a line says so, and where its copy will be', /nem olvasható/.test(said) && /view\.json\.broken-/.test(said), said);
      await clickIn('[data-layer="R"]'); await soon('the save', () => h.saved().off.join() === 'R'); const kept = fs.readdirSync(path.dirname(view)).filter(f => f.startsWith('view.json.broken-'));
      ok('and the copy is there after the first change', kept.length === 1 && fs.readFileSync(path.join(path.dirname(view), kept[0]), 'utf8') === '{"format": "hex-docum', kept);
      await open(small(), '{"format": "somebody-elses", "version": 1}'); await drawn(); said = await text('#note'); ok('a file of another program: a line says so', /más program/.test(said), said);
      await open(); await drawn(); ok('no setup yet, no line', await text('#note') === '', await text('#note'));
    },
    // an empty picture was black, with "jan. 1." and not a word
    async C1(ok) {
      // what lies on top in the middle of the picture, in words
      const middle = () => within(`(() => { const r = document.querySelector('#picture').getBoundingClientRect(), n = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return n.closest('#empty') ? document.querySelector('#empty').innerText : ''; })()`);
      await open(small(), { off: ['S', 'I', 'T', 'Q', 'L', 'R', 'J'] }); await wait(300); let said = await middle();
      ok('every layer off, also after a restart: the page says so', /Minden réteg ki van kapcsolva/.test(said), said); await shot('fault-C1-layers-off');
      await clickIn('#empty button'); ok('and its button brings them back', await drawnNow() && (await state()).view.off.length === 0 && await middle() === '', (await state()).view.off);
      await open({ ...small(), nodes: [], edges: [] }); await wait(300); said = await middle(); ok('a Hex Stack without items is said', /nincs elem/.test(said), said);
      await open(small(), { focus: { kind: 'day', day: '2027-01-10' }, only: true }); await wait(300); said = await middle(); ok('nothing connected to the focus is said', /nincs mit mutatni/.test(said), said);
      await clickIn('[data-act="only"]'); ok('with something to show the words go', await drawnNow() && await middle() === '');
    },
  };

  return {
    'mindspace-faults': async () => {
      const only = (process.env.HEX_FAULT || '').split(',').filter(Boolean), odd = only.filter(n => !FAULTS[n]);
      if (odd.length) throw new Error('no such fault: ' + odd);
      for (const [name, f] of Object.entries(FAULTS)) {
        if (only.length && !only.includes(name)) continue;
        try { await f((what, good, seen) => ok(`${name}: ${what}`, good, seen)); } catch (e) { ok(`${name} ran to the end`, false, e.message); await shot('fault-' + name); }
      }
    },
  };
}

// the connector is on from the start, as after a first visit
export function seedFaults(home) {
  fs.mkdirSync(path.join(home, 'data', 'shell'), { recursive: true });
  fs.writeFileSync(path.join(home, 'data', 'shell', 'settings.json'), JSON.stringify({ format: 'hex-settings', version: 1, values: { connectors: { 'hex-stack': true } } }));
}
