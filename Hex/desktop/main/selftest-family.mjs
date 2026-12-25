// selftest-family.mjs: the session view with an orchestrator and its sub-sessions, in the real window, on made-up records and notes.
//   'family': the row and its totals, tiles, the way back, a grandchild that waits, bad notes, the start form, the two settings, the phone
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { writeNote } from '../connectors/claude-code/note.mjs';

const id = c => `${c.repeat(8)}-2222-4222-8222-222222222222`;
const CHIEF = id('a'), MID = id('b'), LEAF = id('c'), ASKS = id('d'), DONE = id('e'), ALONE = id('f'), LOOP1 = id('1'), LOOP2 = id('2'), TWO = id('3'), LATE = id('4');
const MANY = Array.from({ length: 14 }, (x, i) => '5555555' + i.toString(16) + id('5').slice(8));   // a large family, all ended
export function seedFamily(home) {
  const now = Date.now(), dir = path.join(home, 'claude', 'projects', 'demo'), notes = path.join(home, 'links', 'sessions'), at = min => new Date(now - min * 60_000).toISOString();
  fs.mkdirSync(dir, { recursive: true });
  const say = text => ({ type: 'text', text }), use = (name, input) => ({ type: 'tool_use', id: 'u', name, input });
  const write = (k, title, min, content, stop = 'end_turn') => fs.writeFileSync(path.join(dir, k + '.jsonl'), [
    { type: 'user', timestamp: at(min + 60), message: { role: 'user', content: title } }, { type: 'assistant', timestamp: at(min), message: { role: 'assistant', model: 'claude-made-up', content, stop_reason: stop } },
  ].map(o => JSON.stringify({ cwd: 'C:\\demo\\terkep', gitBranch: 'demo', entrypoint: 'cli', permissionMode: 'default', ...o })).join('\n') + '\n');
  write(CHIEF, 'Karmester', 9, [say(Array.from({ length: 14 }, (x, i) => `${i + 1}. lépés: ez a rész kész, a következő indulhat.`).join('\n'))]);
  write(MID, 'Adatok', 7, [say('Két részre bontottam.')]);
  write(LEAF, 'Domborzat', 0.2, [say('A szintvonalak fele kész.'), use('Bash', { command: 'node domborzat.mjs' })], 'tool_use');
  write(ASKS, 'Ösvények', 6, [use('AskUserQuestion', { questions: [{ question: 'Melyik forrás számítson?', options: [{ label: 'A frissebb' }, { label: 'A részletesebb' }] }] })], 'tool_use');
  write(DONE, 'Nyomtatás', 70, [say('A lap elkészült, A4-en is egy oldal.')]);
  write(ALONE, 'Versek', 90, [say('Négy mappában vannak.')]);
  write(LOOP1, 'Hurok egy', 100, [say('x')]); write(LOOP2, 'Hurok kettő', 101, [say('x')]); write(TWO, 'Két irányító', 102, [say('x')]); write(LATE, 'Később érkezik', 103, [say('Kész.')]);
  MANY.forEach((k, i) => write(k, 'Rész ' + (i + 1), 200 + i, [say('Kész a rész.')]));
  fs.writeFileSync(path.join(home, 'claude', 'list.json'), JSON.stringify([[CHIEF, 'idle'], [MID, 'idle'], [LEAF, 'busy'], [ASKS, 'waiting'], [ALONE, 'idle'], [LOOP1, 'idle'], [LOOP2, 'idle'], [TWO, 'idle'], [LATE, 'idle']]
    .map(([sessionId, status], i) => ({ sessionId, kind: 'interactive', status, cwd: 'C:\\demo', pid: i + 1 }))));
  for (const [child, parent] of [[MID, CHIEF], [DONE, CHIEF], [LEAF, MID], [ASKS, MID], [LOOP1, LOOP2], [LOOP2, LOOP1], [TWO, CHIEF], ...MANY.map(k => [k, TWO])]) writeNote(notes, { child, parent });
  fs.writeFileSync(path.join(notes, 'masik.json'), fs.readFileSync(path.join(notes, TWO + '.json'), 'utf8').replace(CHIEF, ALONE));   // the same child, another parent
  fs.writeFileSync(path.join(notes, 'rossz.json'), '{"format":"hex-session-link"');
  fs.mkdirSync(path.join(home, 'data', 'shell'), { recursive: true });
  fs.writeFileSync(path.join(home, 'data', 'shell', 'settings.json'), JSON.stringify({ format: 'hex-settings', version: 1, values: { connectors: { 'claude-code': true } } }));
}

export function familyPhases({ ok, js, wc, click, shot, choose, storage, cdp }) {
  const until = async (what, f, s = 15) => { for (let i = 0; i < s * 20; i++) { try { const v = await f(); if (v) return v; } catch { /* not there yet */ } await wait(50); } throw new Error('waited in vain for: ' + what); };
  const frame = () => wc.mainFrame.frames.find(f => f.url.startsWith('hex-app://sessions/') && f.name !== 'phone'), within = code => frame().executeJavaScript(code);
  const q = s => `document.querySelector(${JSON.stringify(s)})`, has = s => within(`!!${q(s)}`), text = s => within(`${q(s)}?.innerText ?? ''`), count = s => within(`document.querySelectorAll(${JSON.stringify(s)}).length`);
  const rows = () => within(`[...document.querySelectorAll('#list [data-id]')].map(n => n.dataset.id[0]).join('')`);
  const clickIn = async s => {                                      // a real mouse click on something inside the page
    const o = await js(`(() => { const r = document.querySelector('iframe[data-feature="sessions"]').getBoundingClientRect(); return [r.x, r.y]; })()`);
    const p = await within(`(() => { const n = ${q(s)}; n.scrollIntoView({ block: 'nearest' }); const r = n.getBoundingClientRect(); return [r.x + Math.min(r.width / 2, 120), r.y + r.height / 2]; })()`);
    const at = { x: Math.round(o[0] + p[0]), y: Math.round(o[1] + p[1]) };
    await within(`window.mouseSeen = false; addEventListener('pointermove', () => { window.mouseSeen = true; }, { once: true, capture: true });`);
    let n = 0;                                                       // a new frame gets the mouse only a moment after it is drawn; a click before that goes nowhere
    await until('the mouse to reach the page', async () => { await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x + (n++ % 2), y: at.y }); return within('window.mouseSeen'); });
    for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
    await wait(80);
  };
  const inList = k => `#list [data-id="${k}"]`, tile = k => `.family [data-id="${k}"]`, notes = path.join(storage.home, 'links', 'sessions');

  async function family() {
    await choose('munkamenetek');
    await until('the page', () => within(`document.documentElement?.hasAttribute('data-sessions-ready') === true`));
    await until('Claude Code\'s own list', async () => !await has('[data-first]') && await has(inList(ASKS)));
    ok('whoever waits longest opens by itself, with its family unfolded', await text('#info h2') === 'Ösvények' && await has(inList(LEAF)), await text('#info h2'));
    await clickIn(inList(ALONE)); await until('the other one', async () => await text('#info h2') === 'Versek');
    const here = await rows();
    ok('a family is one row, whoever waits has its own, and bad notes hide nobody', [...here].sort().join('') === '1234adf' && here[0] === 'd', here);
    ok('the row carries the totals', /4 alatta · 1 vár rád · 1 dolgozik/.test(await text(inList(CHIEF))), await text(inList(CHIEF)));
    ok('the waiting one names its orchestrator', /Irányítója: Adatok/.test(await text(inList(ASKS))), await text(inList(ASKS)));

    ok('a session with nobody under it has no new part', !await count('.family, .crumb, .whole, #info .fam'), await text('#info'));

    // the button goes down on a row, news arrives, the button comes up: it is still a click
    const o = await js(`(() => { const r = document.querySelector('iframe[data-feature="sessions"]').getBoundingClientRect(); return [r.x, r.y]; })()`), p = await within(`(() => { const r = (window.pressed = ${q(inList(LATE))}).getBoundingClientRect(); return [r.x + 60, r.y + 10]; })()`);
    const mouse = (type, more) => cdp('Input.dispatchMouseEvent', { type, x: Math.round(o[0] + p[0]), y: Math.round(o[1] + p[1]), ...more }), left = { button: 'left', clickCount: 1 };
    await mouse('mouseMoved'); await mouse('mousePressed', left);
    fs.appendFileSync(path.join(storage.home, 'claude', 'projects', 'demo', LATE + '.jsonl'), JSON.stringify({ type: 'custom-title', customTitle: 'Új nevet kapott' }) + '\n');
    await wait(3500); const kept = await within('window.pressed.isConnected');
    await mouse('mouseReleased', left); await wait(150);
    ok('news that arrives while the mouse button is down does not take the click away', kept && await text('#info h2') === 'Új nevet kapott', [kept, await text('#info h2')]);
    await clickIn(inList(CHIEF)); await until('the tiles', () => has(tile(MID)));
    ok('the orchestrator\'s page has its sub-sessions under the latest result', await within(`!!(${q('.last')}.compareDocumentPosition(${q('.family')}) & Node.DOCUMENT_POSITION_FOLLOWING)`) && await count('.tile') === 3 && /\(4\)/.test(await text('.family h3')), await text('.family'));
    ok('it shows its own state: the turn is over', /Te jössz/.test(await text('#info .chip')), await text('#info .chip'));
    ok('a grandchild that waits is here too, with the question and its orchestrator', /Irányítója: Adatok[\s\S]*Melyik forrás számítson/.test(await text(tile(ASKS))), await text(tile(ASKS)));
    ok('no answer can be given on a tile', !await has('.tile button, .tile [data-key]'));
    await shot('f1-orchestrator');
    const tall = () => within(`${q('.last')}.offsetHeight`), cut = await tall();
    await clickIn('.whole'); ok('a long result is cut, and opens whole', await tall() > cut * 1.8 && !await has('.whole'), [cut, await tall()]);

    await clickIn(tile(MID)); await until('its page', async () => /^Adatok/.test(await text('#info h2')));
    ok('a sub-session with sub-sessions has the same page, and the way back', await count('.tile') === 2 && await text('.crumb') === '‹ Karmester' && !await has('.last.short + .whole:not([style*="none"])'), [await count('.tile'), await text('.crumb')]);
    await clickIn(tile(ASKS)); await until('the question', () => has('.ask'));
    ok('two levels down there are two steps back', await count('.crumb button') === 2 && /Melyik forrás/.test(await text('.ask')) && !await has('.family'), await text('.crumb'));
    ok('the open family is unfolded in the list, each session once', await within(`(() => { const a = [...document.querySelectorAll('#list [data-id]')].map(n => n.dataset.id); return new Set(a).size === a.length; })()`) && await has(inList(LEAF)) && await has(inList(DONE)), await rows());
    await shot('f2-two-down');
    await clickIn('.crumb button'); await until('the top page', async () => /^Karmester/.test(await text('#info h2')));
    ok('the way back lands on the tile left', await within(`document.activeElement.dataset.id === ${JSON.stringify(ASKS)} && !!document.activeElement.closest('.family')`), await within(`document.activeElement.outerHTML.slice(0, 120)`));

    // a large family
    await clickIn(inList(TWO)); await until('its tiles', () => has('.tile'));
    ok('of many that have ended eight are shown, the rest behind "+ n"', await count('.tile') === 8 && await text('.family .more') === '+ 6' && /\(14\)/.test(await text('.family h3')), [await count('.tile'), await text('.family .more')]);
    await clickIn('.family .more'); ok('and all of them after a click', await count('.tile') === 14 && !await has('.family .more'), await count('.tile'));
    await clickIn(tile(MANY[13])); await until('the last one', () => has('.crumb'));
    ok('unfolded in the list they stay few, the open one among them', await count('#list .item.under') === 7 && await has(inList(MANY[13])) && await text('#list .more.under') === '+ 7', [await count('#list .item.under'), await text('#list .more.under')]);
    await clickIn(inList(CHIEF)); await until('the first family', () => has(tile(MID)));

    // a note that arrives while the page is open
    writeNote(notes, { child: LATE, parent: CHIEF });
    await until('the new note', () => has(tile(LATE)), 20);
    ok('a new note puts a session under its orchestrator by itself', !await has(inList(LATE)) && /\(5\)/.test(await text('.family h3')), await text('.family h3'));

    // the start form says whose sub-session it will be
    await clickIn('[data-act="new"]'); await until('the form', () => has('#f-prompt'));
    ok('from an orchestrator\'s page a new one goes under it, and says so', /Irányítója: Karmester/.test(await text('.above')), await text('.above'));
    await shot('f3-form');
    await clickIn('[data-act="alone"]'); ok('that can be taken back', /Kerüljön ez alá: Karmester/.test(await text('.above')), await text('.above'));
    await clickIn(inList(ALONE)); await clickIn('[data-act="new"]'); await until('the form', () => has('#f-prompt'));
    ok('from another session\'s page nothing is assumed', !await has('[data-act="alone"]') && /Kerüljön ez alá: Versek/.test(await text('.above')), await text('.above'));
    await clickIn('[data-act="under"]');
    const work = path.join(storage.home, 'munka mappa'); fs.mkdirSync(work);
    await within(`${q('#f-cwd')}.value = ${JSON.stringify(work)}`); await clickIn('[data-act="start"]');
    await until('the new session', () => has('.crumb'));
    const own = JSON.parse(fs.readFileSync(path.join(storage.home, 'data/connectors/claude-code/sessions.json'), 'utf8'));
    ok('a start from HEX notes the parent in HEX\'s own file', own.version === 2 && own.sessions[0].parent === ALONE && await text('.crumb') === '‹ Versek', [own.sessions[0], await text('.crumb')]);
    ok('and writes nothing among the notes', fs.readdirSync(notes).length === 24, fs.readdirSync(notes).length);
    await until('its terminal', () => has('#term .xterm-rows')); await wait(200); await shot('f4-started');
    await clickIn('[data-act="stop"]'); await clickIn('[data-act="stop-yes"]'); await until('its end', () => has('[data-act="resume"]'));

    // the settings
    await clickIn('#list [data-act="options"]'); await until('the settings', () => has('[data-act="source-notes"]'));
    ok('the notes are on at first, the count of bad ones is said, and the state is the orchestrator\'s own', await within(`${q('[data-act="source-notes"]')}.checked && !${q('[data-act="carry"]')}.checked`) && /23 jegyzet · 1 hibás/.test(await text('.form')), await text('.form'));
    await shot('f5-settings');
    await clickIn('[data-act="carry"]'); await until('the carried state', () => has(`.item[data-id="${CHIEF}"] .pip.running`));
    ok('"Dolgozik" for an orchestrator while others work under it, if chosen', /Alatta még dolgoznak/.test(await text(inList(CHIEF))), await text(inList(CHIEF)));
    await clickIn('[data-act="carry"]'); await until('its own state again', () => has(`.item[data-id="${CHIEF}"] .pip.idle`));
    await clickIn('[data-act="source-notes"]'); await until('the notes to go', () => has(inList(MID)));
    ok('with the notes off each stands on its own, but for the one HEX started', await within(`[...document.querySelectorAll('#list .fam')].length === 1`) && /1 alatta/.test(await text(inList(ALONE))), await rows());
    ok('the choice is saved', JSON.parse(fs.readFileSync(path.join(storage.home, 'data/connectors/claude-code/links.json'), 'utf8')).on.notes === false);
    await clickIn('[data-act="source-notes"]'); await until('the notes to come back', async () => !await has(inList(MID)));
    await clickIn('[data-act="options-done"]'); ok('and the page is as it was', !await has('.form'));

    // the phone's page
    await clickIn(inList(CHIEF)); await click('#phone-toggle');
    const phone = () => wc.mainFrame.frames.find(f => f.name === 'phone'), inPhone = code => phone().executeJavaScript(code), tap = s => inPhone(`${q(s)}.click()`);
    const fits = () => inPhone(`document.documentElement.scrollWidth <= innerWidth && ${q('#info')}.scrollWidth <= ${q('#info')}.clientWidth + 1`);
    await until('the phone page', () => inPhone(`!!${q(inList(CHIEF))}`));
    ok('phone: the list has the family as one row, and fits', await inPhone(`!${q(inList(MID))} && document.documentElement.scrollWidth <= innerWidth`));
    await wait(400); await shot('f6-phone-list');
    await tap(inList(CHIEF)); await until('the orchestrator on the phone', () => inPhone(`!!${q(tile(MID))}`));
    ok('phone: the orchestrator is a page, its tiles one under the other', await fits() && await inPhone(`(() => { const a = [...document.querySelectorAll('.tile')].map(n => n.getBoundingClientRect()); return a.every((r, i) => !i || r.top >= a[i - 1].bottom); })()`));
    await shot('f7-phone-orchestrator');
    await inPhone(`void (${q('#cols')}.scrollTop = 1e6)`); await tap(tile(DONE)); await until('the sub-session on the phone', () => inPhone(`${q('#info h2')}.innerText === 'Nyomtatás'`));
    ok('phone: a sub-session starts at its top, with both ways out', await fits() && await inPhone(`!!${q('[data-act="back"]')} && ${q('.crumb')}.getBoundingClientRect().top >= ${q('#top')}.getBoundingClientRect().bottom - 1`), await inPhone(`${q('.crumb')}.getBoundingClientRect().top`));
    await shot('f8-phone-opened');
    await tap('.crumb button'); await wait(100); await shot('f8b-phone-back'); ok('phone: one level up, on the tile left, in sight', await inPhone(`(() => { const r = document.activeElement.getBoundingClientRect(); return document.activeElement.dataset.id === ${JSON.stringify(DONE)} && r.top >= 0 && r.bottom <= innerHeight; })()`));
    await tap('[data-act="back"]'); ok('phone: "Lista" always goes to the list', await inPhone(`getComputedStyle(${q('#main')}).display === 'none'`));
    await tap('[data-act="options"]'); await wait(100); ok('phone: the settings are a page too', await inPhone(`!!${q('[data-act="source-notes"]')} && document.documentElement.scrollWidth <= innerWidth`)); await shot('f9-phone-settings');
    ok('phone: nothing on the page has pushed the phone out of its frame', await js(`[...document.querySelectorAll('#phone, #phone *, #work, #work *')].every(n => n.closest('.list') || (!n.scrollTop && !n.scrollLeft))`));
    await click('#phone-toggle'); await wait(200);
  }
  return { family };
}
