// shots.mjs: checks the mockup by using it, and takes a picture of each case.
//   node docs/hex/mockups/sessions-multi/shots.mjs            five windows side by side (GROUPS), each on a throw-away profile; about 10 s
//   … shots.mjs phone                                         only that group
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';

const GROUPS = ['same', 'few', 'thirty', 'states', 'phone'];
const HERE = import.meta.dirname, OUT = path.join(HERE, 'shots'), FILE = path.join(HERE, '..', 'sessions-multi.html');

if (!process.versions.electron) {
  const { spawn } = await import('node:child_process');
  const { findElectron, cleanEnv } = await import('../../../../Hex/desktop/tools/electron.mjs');
  const { execFileSync } = await import('node:child_process');
  const today = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hex-today-')), 'today.html');
  execFileSync(process.execPath, [path.join(HERE, 'build.mjs'), '--today', today]);
  const run = group => new Promise(done => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-mockup-'));
    const child = spawn(findElectron(), [import.meta.filename, '--group=' + group, '--today=' + today, '--user-data-dir=' + home], { stdio: ['ignore', 'pipe', 'pipe'], env: cleanEnv({}) });
    let out = '';                                                    // printed in one piece, so the groups do not mix
    for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', d => { out += d; });
    const t = setTimeout(() => { out += 'no end after 45 s\n'; child.kill(); }, 45_000);
    child.on('close', code => { clearTimeout(t); fs.rmSync(home, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); console.log('--- ' + group + '\n' + out.trim()); done(code === 0); });
  });
  const only = GROUPS.filter(g => process.argv.includes(g));
  const all = await Promise.all((only.length ? only : GROUPS).map(run));
  fs.rmSync(path.dirname(today), { recursive: true, force: true });
  console.log(all.every(Boolean) ? 'ALL PASS' : 'FAULTS');
  process.exitCode = all.every(Boolean) ? 0 : 1;
} else {
  const { app, BrowserWindow } = await import('electron');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let bad = 0;
  const ok = (what, v, seen = '') => { if (!v) bad++; console.log((v ? 'ok    ' : 'FAULT ') + what + (v || seen === '' ? '' : '  ' + JSON.stringify(seen))); };
  app.whenReady().then(async () => {
    fs.mkdirSync(OUT, { recursive: true });
    const win = new BrowserWindow({ width: 1280, height: 860, useContentSize: true, show: false, webPreferences: { offscreen: true, sandbox: true } });
    win.webContents.session.webRequest.onBeforeRequest((d, done) => done({ cancel: !/^(file|data|blob|about|devtools):/.test(d.url) }));
    win.webContents.on('console-message', e => { if (e.level === 'error') { bad++; console.log('FAULT page: ' + e.message); } });
    const page = () => win.webContents.mainFrame.frames[0], js = code => page().executeJavaScript(code);
    const text = q => js(`document.querySelector(${JSON.stringify(q)})?.innerText ?? ''`), count = q => js(`document.querySelectorAll(${JSON.stringify(q)}).length`);
    const click = async q => { await js(`document.querySelector(${JSON.stringify(q)}).click()`); await wait(80); };
    const fits = () => js(`document.documentElement.scrollWidth <= innerWidth && document.querySelector('#info').scrollWidth <= document.querySelector('#info').clientWidth + 1`);
    const open = async (scene, device = 'desktop', h = 860, file = FILE) => {
      win.setContentSize(device === 'phone' ? 392 : 1280, h);
      await win.loadURL('about:blank'); await win.loadURL(pathToFileURL(file) + `#case=${scene}&device=${device}&bare`);
      for (let i = 0; i < 100; i++) { try { if (await js(`document.documentElement.hasAttribute('data-sessions-ready')`)) break; } catch { /* not there yet */ } await wait(50); }
      await wait(120);
    };
    const shot = async name => { await wait(200); fs.writeFileSync(path.join(OUT, name + '.png'), (await win.webContents.capturePage()).toPNG()); };
    const chief = '.item[data-id="karmester"]', tile = id => `.family [data-id="${id}"]`, inList = id => `#list [data-id="${id}"]`;

    const group = process.argv.find(a => a.startsWith('--group=')).slice(8);
    if (group === 'same') {                                          // the page of one session, letter for letter against today's page
      const today = process.argv.find(a => a.startsWith('--today=')).slice(8), out = {};
      const cases = [['none', 'karmester'], ['none', 'versek'], ['five', 'csempek'], ['five', 'utvonal'], ['five', 'nyomtatas'], ['waiting', 'csempek'], ['waiting', 'kereso'], ['waiting', 'szinek'], ['none', 'karmester', 'phone'], ['waiting', 'kereso', 'phone']];
      for (const file of [today, FILE]) for (const c of cases) {
        await open(c[0], c[2] || 'desktop', 860, file); await click(`.item[data-id="${c[1]}"], .item[data-id="karmester"]`);
        if (await js(`!document.querySelector('.item[data-id="${c[1]}"][aria-current]')`)) await click(`.item[data-id="${c[1]}"]`);
        await wait(80);
        (out[c.join(' ')] ||= []).push(await js(`(() => { const n = document.querySelector('#info').cloneNode(true); n.querySelector('.crumb')?.remove(); return [n.innerHTML, ${c[0] === 'none'} ? document.querySelector('#list').innerHTML : '', document.querySelector('#top').innerHTML].join('|').replace(/\\d+ perce/g, 'x perce'); })()`));
      }
      for (const [k, [a, b]] of Object.entries(out)) ok('the same as today but for the way back: ' + k, a === b && a.length > 400, [a.length, b.length]);
    } else if (group === 'few') {
    await open('none'); await click(chief);
    ok('nobody under it: no new part on the page', !await count('.family, .crumb, .whole, .fam')); await shot('0-none');

    await open('one'); await click(chief);
    ok('one: one tile', await count('.tile') === 1); await shot('1-one');

    await open('five');
    ok('five: the list has one row for the family', await count('#list .item') === 3, await count('#list .item'));
    ok('five: the row says what goes on under it', /5 alatta · 3 dolgozik/.test(await text('#list .fam')), await text('#list .fam'));
    await click(chief); ok('five: five tiles', await count('.tile') === 5); ok('five: nothing is cut off', await fits()); await shot('2-five');
    await click(tile('utvonal'));
    ok('a tile opens the one-session page', await text('#info h2') === 'Útvonal mentése fájlba' && !await count('.family'));
    ok('its siblings stand in the list, once each', await js(`(() => { const a = [...document.querySelectorAll('#list [data-id]')].map(n => n.dataset.id); return a.length === new Set(a).size && a.length === 8; })()`), await js(`[...document.querySelectorAll('#list [data-id]')].map(n => n.dataset.id)`));
    await shot('3-opened');
    await click('[data-act="up"]');
    ok('the way back returns to the orchestrator, on the tile just left', await js(`document.querySelector('#info h2').innerText.startsWith('Karmester') && document.activeElement.dataset.id === 'utvonal' && !!document.activeElement.closest('.family')`), await js(`document.activeElement.outerHTML.slice(0, 120)`));

    } else if (group === 'thirty') {
    await open('thirty'); ok('thirty: whoever waits has a row of its own in the list', await count('#list .item:not(.under)') === 7, await count('#list .item:not(.under)'));
    await click(chief); ok('thirty: counted right', /\(30\)/.test(await text('.family h3')), await text('.family h3')); ok('thirty: nothing is cut off', await fits()); await shot('4-thirty');
    const tall = () => js(`document.querySelector('.last').offsetHeight`), cut = await tall(); await click('.whole');
    ok('a long result is cut to six lines, and opens whole', await tall() > cut * 1.8 && !await count('.whole'), [cut, await tall()]);
    await click('.family .more'); ok('thirty: "+ n" shows the rest', await count('.tile') === 30, await count('.tile'));
    await js(`document.querySelector('.tiles.running').scrollIntoView()`); await shot('5-thirty-below');
    await click(tile('t9')); ok('thirty: the unfolded list stays short', await count('#list .under.item') <= 8, await count('#list .under.item')); await shot('6-thirty-opened');

    } else if (group === 'states') {
    await open('nested'); await click(chief);
    ok('nested: the waiting grandchild is on the top page, with its orchestrator named', /Irányítója: Adatok/.test(await text(tile('utak'))), await text(tile('utak')));
    await shot('7-nested'); await click(tile('utak'));
    ok('nested: the way back has both steps', await count('.crumb button') === 2); await shot('8-nested-opened');
    await click('.crumb button:last-child'); ok('nested: the middle one has the same kind of page', await count('.tile') === 3 && await count('.crumb button') === 1); await shot('9-nested-middle');

    await open('live'); await click(chief); ok('in Hex: its tiles have more room above the terminal than another session has', await js(`document.querySelector('#info').offsetHeight`) === 560); await shot('18-in-hex');

    await open('waiting'); ok('waiting: the one that waits longest opens by itself, as today', await text('#info h2') === 'Térképcsempék hálózat nélkül', await text('#info h2'));
    await shot('10-waiting-opened'); await click('[data-act="up"]'); ok('waiting: two sure ones and one guess', await count('.tiles.waiting .tile') === 2 && await count('.tiles.maybe .tile') === 1); await js(`document.querySelector('#info').scrollTop = 0`); await shot('11-waiting');
    await click(tile('csempek')); await wait(600);                   // the page takes no answer in the first half second
    const [x, y] = await js(`(() => { const r = document.querySelector('[data-key="answer-1"]').getBoundingClientRect(); return [Math.round(r.x + 40), Math.round(r.y + r.height / 2)]; })()`);
    for (const type of ['mouseDown', 'mouseUp']) win.webContents.sendInputEvent({ type, x, y, button: 'left', clickCount: 1 });
    await wait(400); ok('waiting: a real click answers, on the page of the session', !await count('.ask'));
    await click('[data-act="up"]'); ok('waiting: its tile has moved to the running ones', await count('.tiles.running [data-id="csempek"]') === 1);

    await win.loadURL(pathToFileURL(FILE).href); await wait(700);
    const bar = label => win.webContents.executeJavaScript(`[...document.querySelectorAll('#bar button')].find(b => b.textContent === ${JSON.stringify(label)}).click()`);
    await bar('Nested'); await wait(700); await click(chief); await bar('Outline what is new'); ok('the bar of the mockup changes the case and marks what is new', await count('.marked .family') === 1 && await count('.tile') === 4, await count('.tile')); await shot('19-mockup-bar');

    await open('ended'); ok('ended: not folded away while something runs under it', await count(inList('karmester')) === 1 && await count('#list .more') === 1); await click(chief); await shot('12-ended'); await click(tile('nyomtatas')); ok('ended: the sub-session can be continued from its own page', await count('[data-act="resume"]') === 1); await shot('13-ended-opened');

    } else {
    await open('waiting', 'phone', 780); await shot('14-phone-list');
    await click(chief); ok('phone: nothing is wider than the screen', await fits()); await shot('15-phone-orchestrator');
    await js(`document.querySelector('.family').scrollIntoView()`); await shot('16-phone-tiles');
    await click(tile('kereso')); ok('phone: both ways out are there', await count('[data-act="back"]') === 1 && await count('[data-act="up"]') === 1); ok('phone: the page fits', await fits()); await shot('17-phone-opened');
    await click('[data-act="up"]'); ok('phone: back on the tile just left', await js(`document.activeElement.dataset.id === 'kereso'`));
    await open('thirty', 'phone', 780); await click(chief); ok('phone, thirty: the page fits', await fits());
    }
    console.log(bad ? `${bad} FAULT(S)` : 'PASS'); app.exit(bad ? 1 : 0);
  }).catch(e => { console.log(e); app.exit(1); });
}
