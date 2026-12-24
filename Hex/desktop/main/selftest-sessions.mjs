// selftest-sessions.mjs: the session view in the real window, with the stand-in CLI (test/fake-claude.mjs) and made-up records.
//   'sessions': off at first, on, the list, start, answer, type, phone, and closing while one runs      'sessions-again': it can be continued
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const id = n => `${String(n).repeat(8)}-1111-4111-8111-111111111111`;
export function seed(config) {
  const now = Date.now(), dir = path.join(config, 'projects', 'demo'), at = min => new Date(now - min * 60_000).toISOString();
  fs.mkdirSync(dir, { recursive: true });
  const write = (n, folder, entrypoint, rows) => fs.writeFileSync(path.join(dir, id(n) + '.jsonl'), rows.map(([min, type, message, more]) => JSON.stringify({ type, timestamp: at(min), cwd: 'C:\\demo\\' + folder, gitBranch: 'demo/' + folder, entrypoint, permissionMode: 'default', message, ...more })).join('\n') + '\n');
  const me = (min, content) => [min, 'user', { role: 'user', content }], claude = (min, content, stop_reason = 'tool_use') => [min, 'assistant', { role: 'assistant', model: 'claude-made-up', content, stop_reason }];
  const say = text => ({ type: 'text', text }), use = (tid, name, input) => ({ type: 'tool_use', id: tid, name, input }), got = (min, tid, bad) => me(min, [{ type: 'tool_result', tool_use_id: tid, content: 'x', is_error: !!bad }]);
  // seven busy minutes for the living strip: reading, a pause, an error, then edits
  const step = (min, n, name, input, bad) => [claude(min, [use('s' + n, name, input)]), got(min - 0.05, 's' + n, bad)], file = { file_path: 'C:\\demo\\idojaras\\ora.js' };
  const busy = [[7.4, 'Read', file], [7.1, 'Grep', { pattern: 'ora' }], [6.7, 'Read', file], [6.3, 'Bash', { command: 'node --test' }, true], [6.2, 'Read', file], [3.6, 'Read', file], [3.2, 'Edit', file], [2.8, 'Edit', file], [2.75, 'Edit', file],
    [2.4, 'Bash', { command: 'node --test' }], [1.9, 'Edit', file], [1.85, 'Edit', file], [1.8, 'Edit', file], [1.5, 'Bash', { command: 'git commit -m "x"' }], [1.45, 'Edit', file], [1.4, 'Edit', file], [1.0, 'Edit', file], [0.6, 'Bash', { command: 'node --test' }]].flatMap(([min, ...a], i) => step(min, i, ...a));
  write(1, 'jegyzetek', 'claude-desktop', [me(30, 'A két eszköz jegyzetei egyezzenek'), claude(12, [say('Mindkét eszközön változott ugyanaz a jegyzet.'), use('q', 'AskUserQuestion', { questions: [{ question: 'Melyik változat maradjon meg?', options: [{ label: 'A frissebb' }, { label: 'Mindkettő, egymás alatt' }] }] })])]);
  write(2, 'terkep', 'cli', [me(20, 'A térkép működjön hálózat nélkül'), claude(6, [say('A mintafájl már jó. A teljes térképhez egy csomag kell.'), use('b', 'Bash', { command: 'npm install kitalalt-csomag' })])]);
  write(3, 'idojaras', 'cli', [me(9, 'Rajzold ki a következő 24 órát'), ...busy, claude(0.2, [say('Az órás grafikon kész, most futtatom a próbákat.'), use('t', 'Bash', { command: 'node --test' })])]);
  write(4, 'paletta', 'cli', [me(90, 'Elgépelve is találja meg a parancsot'), claude(80, [use('e', 'Edit', { file_path: 'C:\\demo\\paletta\\kereses.js' })]), got(79, 'e'), claude(78, [use('c', 'Bash', { command: 'git commit -m "x"' })]), got(77, 'c'), claude(76, [say('A keresés most már elgépelt parancsot is megtalál.\n\nElmentettem, más nyitott dolog nincs.')], 'end_turn')]);
  write(5, 'dunek', 'cli', [me(3000, 'Mozogjon a homok a széllel'), claude(2990, [say('A dűnék a szél irányába vándorolnak.')], 'end_turn')]);
  const list = [[2, 'waiting'], [3, 'busy'], [4, 'idle']].map(([n, status]) => ({ sessionId: id(n), kind: 'interactive', status, cwd: 'C:\\demo', pid: n, ...(status === 'waiting' ? { waitingFor: 'permission prompt' } : {}) }));
  fs.writeFileSync(path.join(config, 'list.json'), JSON.stringify(list));
}

export function sessionPhases({ ok, js, wc, win, key, type, click, shot, choose, storage, cdp }) {
  const until = async (what, f, s = 15) => { for (let i = 0; i < s * 20; i++) { try { const v = await f(); if (v) return v; } catch { /* not there yet */ } await wait(50); } throw new Error('waited in vain for: ' + what); };
  const frame = () => wc.mainFrame.frames.find(f => f.url.startsWith('hex-app://sessions/') && f.name !== 'phone');
  const within = code => frame().executeJavaScript(code);
  const has = s => within(`!!document.querySelector(${JSON.stringify(s)})`), text = s => within(`document.querySelector(${JSON.stringify(s)})?.innerText ?? ''`);
  const clickIn = async s => {                                      // a real mouse click on something inside the page
    const o = await js(`(() => { const r = document.querySelector('iframe[data-feature="sessions"]').getBoundingClientRect(); return [r.x, r.y]; })()`);
    const p = await within(`(() => { const n = document.querySelector(${JSON.stringify(s)}); n.scrollIntoView({ block: 'nearest' }); const r = n.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    const at = { x: Math.round(o[0] + p[0]), y: Math.round(o[1] + p[1]) };
    await within(`window.mouseSeen = false; addEventListener('pointermove', () => { window.mouseSeen = true; }, { once: true, capture: true });`);
    let n = 0;                                                       // a new frame gets the mouse only a moment after it is drawn; a click before that goes nowhere
    await until('the mouse to reach the page', async () => { await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x + (n++ % 2), y: at.y }); return within('window.mouseSeen'); });
    for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
    await wait(80);
  };
  const work = path.join(storage.home, 'munka mappa');
  const closeByWord = async () => { await until('the closing question', () => js(`document.querySelector('#hold').open`)); await click('[data-hold="close"]'); };

  async function sessions() {
    fs.mkdirSync(work, { recursive: true });
    await choose('munkamenetek');
    await until('the page', () => within(`document.documentElement?.hasAttribute('data-sessions-ready') === true`));
    ok('the connector is off at first, and the page says how to switch it on', /ki van kapcsolva/.test(await text('#info')) && !await has('.item'));
    await shot('s1-off');
    await key(',', true); await until('the settings', () => js(`document.querySelector('#settings').open`));
    await js(`[...document.querySelectorAll('#settings label')].find(l => l.textContent === 'Claude Code').querySelector('input').click()`);
    await until('the switch', () => storage.settings().connectors['claude-code'] === true); await key('Escape');
    await until('the list', () => within(`document.querySelectorAll('.item').length === 5`));
    await until('Claude Code\'s own list', async () => /Engedélyt kér/.test(await text(`[data-id="${id(2)}"]`)));
    const order = await within(`[...document.querySelectorAll('.item')].map(n => n.dataset.id[0]).join('')`);
    ok('waiting ones first, the longest wait on top', order === '12345', order);
    ok('a waiting Bash call is shown as waiting', /2 vár rád/.test(await text('#top')), await text('#top'));
    await clickIn(`[data-id="${id(2)}"]`);
    await until('the waiting one', async () => /kitalalt-csomag/.test(await text('.ask')));
    ok('one that runs elsewhere has no answer buttons, only the place', !await has('.ask button') && /abban a terminálablakban/.test(await text('.ask')), await text('.ask'));
    const flying = await within(`({ ...HexSpecks.stats(), lines: document.querySelectorAll('.item .hx-flow').length })`);
    ok('running work has its line and its particles', flying.lines > 0 && (flying.quiet || (flying.running && flying.work === flying.lines)), flying);
    // the living strip
    const strips = await within(`[...document.querySelectorAll('#list .heat')].map(n => n.dataset.heat[0]).join('')`);
    ok('the strip stands where something happened in the last 8 minutes', strips === '23', strips);
    ok('it is really drawn', await within(`(() => { const n = document.querySelector('#list .heat'), s = getComputedStyle(n); return n.offsetWidth > 100 && n.offsetHeight === 8 && (s.backgroundImage.match(/linear-gradient/g) || []).length === 2; })()`), await within(`getComputedStyle(document.querySelector('#list .heat')).backgroundImage.slice(0, 200)`));
    await shot('s2-list');
    await clickIn(`[data-id="${id(3)}"]`); await until('its strip on the page', () => within(`document.querySelector('#info .heat-box')?.hidden === false`));
    const sign = await text('.sign'), flame = () => within(`document.querySelector('#info .heat').style.background`), first = await flame();
    ok('the page says the time of the last sign, in seconds', /utolsó jel: \d+ másodperce/.test(sign), sign);
    await wait(2300);
    ok('it flickers and the seconds go on, while nothing new happened', await text('.sign') !== sign && (await within(`matchMedia('(prefers-reduced-motion: reduce)').matches`) || await flame() !== first), await text('.sign'));
    await shot('s2b-strip');
    await clickIn('#list [data-act="options"]'); await until('its switch', () => has('[data-act="heat"]'));
    await clickIn('[data-act="heat"]'); ok('it can be switched off', !await has('#list .heat')); await shot('s2c-switch');
    await clickIn('[data-act="heat"]'); ok('and on again', await has('#list .heat'));
    await clickIn('[data-act="options-done"]');
    await clickIn(`[data-id="${id(4)}"]`); await until('its last result', async () => /elgépelt parancsot/.test(await text('.last')));
    await shot('s3-done');

    // start one
    await clickIn('[data-act="new"]'); await until('the form', () => has('#f-prompt'));
    ok('the form starts in the normal permission mode and has no way to skip permissions', await within(`document.querySelector('#f-mode').value === 'manual' && ![...document.querySelectorAll('#f-mode option')].some(o => /bypass|dont/i.test(o.value))`));
    await within(`(() => { document.querySelector('#f-cwd').value = ${JSON.stringify(work)}; document.querySelector('#f-prompt').focus(); })()`);
    await type('Próbakérés & "idézet"'); await within(`document.querySelector('#f-name').focus()`); await type('Próba');
    await shot('s4-form');
    await within(`document.querySelector('[data-act="start"]').click()`); await wait(400);
    ok('a click made by a script starts nothing', !fs.existsSync(path.join(storage.home, 'data/connectors/claude-code/sessions.json')));
    await clickIn('[data-act="start"]');
    await until('its question', () => has('[data-key="answer-1"]'));
    ok('it runs in a terminal inside the page', await until('the terminal', async () => /Do you want to proceed/.test(await text('#term .xterm-rows'))));
    ok('its question is read from the screen', /echo demo/.test(await text('.ask pre')), await text('.ask'));
    await wait(700); await shot('s5-asks');
    await within(`document.querySelector('[data-key="answer-1"]').click()`); await wait(300);
    ok('a script cannot answer', await has('[data-key="answer-1"]') && !/Kész/.test(await text('.last')));
    await clickIn('[data-key="answer-1"]');
    await until('the answer to arrive', async () => /Kész: a parancs lefutott/.test(await text('.last')));
    ok('a real click answers it', await until('the question to go', async () => !await has('.ask')));
    await clickIn('#term'); await type('kézzel írt');
    ok('the terminal takes typing', await until('the typed text', async () => /kézzel írt/.test(await text('#term .xterm-rows'))));
    await wait(200); await shot('s6-answered');
    const h = await within(`document.querySelector('#info').offsetHeight`), o = await js(`(() => { const r = document.querySelector('iframe[data-feature="sessions"]').getBoundingClientRect(); return [r.x, r.y]; })()`);
    const d = await within(`(() => { const r = document.querySelector('#term-divider').getBoundingClientRect(); return [r.x + r.width / 2, r.y + 3]; })()`), p = { x: Math.round(o[0] + d[0]), y: Math.round(o[1] + d[1]) };
    const at = (type, y) => cdp('Input.dispatchMouseEvent', { type, x: p.x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    await at('mousePressed', p.y); for (let i = 1; i <= 4; i++) await at('mouseMoved', p.y - 20 * i); await at('mouseReleased', p.y - 80); await wait(200);
    ok('the divider above the terminal moves', await within(`document.querySelector('#info').offsetHeight`) === h - 80, [h, await within(`document.querySelector('#info').offsetHeight`)]);

    // the phone's page
    await click('#phone-toggle');
    const phone = () => wc.mainFrame.frames.find(f => f.name === 'phone'), inPhone = code => phone().executeJavaScript(code);
    await until('the phone page', () => inPhone(`document.querySelectorAll('.item').length === 6`));
    ok('on the phone the list is the first page', await inPhone(`getComputedStyle(document.querySelector('#main')).display === 'none' && document.documentElement.scrollWidth <= innerWidth`));
    await wait(500); await shot('s7-phone-list');
    await inPhone(`document.querySelector('.item[data-id="${id(1)}"]').click()`); await until('the session on the phone', () => inPhone(`!!document.querySelector('.ask')`));
    ok('a session is a page of its own there, with a way back', await inPhone(`getComputedStyle(document.querySelector('#list')).display === 'none' && !!document.querySelector('[data-act="back"]') && document.documentElement.scrollWidth <= innerWidth`));
    await wait(200); await shot('s8-phone-session');
    await click('#phone-toggle'); await wait(300);

    const off = await js(`hexShell.call('connector.turn', { id: 'claude-code', on: false })`);
    ok('the connector cannot be switched off under a running session', off.ok === false && off.code === 'connector-busy', off);
    win.close(); await until('the closing question', () => js(`document.querySelector('#hold').open`));
    ok('closing asks first, with the names', /1 munkamenet még fut.*Próba/.test(await js(`document.querySelector('#hold').innerText.replace(/\\n/g, ' ')`)));
    await shot('s9-closing');
    await click('[data-hold="stay"]'); await wait(200);
    ok('"stay" keeps the window and the session', !win.isDestroyed() && await has('#term .xterm-rows'));
    return closeByWord;
  }

  async function again() {
    await until('the page', () => within(`document.documentElement?.hasAttribute('data-sessions-ready') === true`));
    const own = JSON.parse(fs.readFileSync(path.join(storage.home, 'data/connectors/claude-code/sessions.json'), 'utf8')).sessions[0];
    ok('what ran at closing is marked as cut off, without its message', own.cut === true && own.endedAt > 0 && !/Próbakérés/.test(JSON.stringify(own)), own);
    await until('the list', async () => await has(`[data-id="${own.id}"]`) && !await has('[data-first]')); await clickIn(`[data-id="${own.id}"]`);
    await until('the way to continue', () => has('[data-act="resume"]')); await shot('s10-cut');
    await clickIn('[data-act="resume"]');
    ok('it continues where it was', await until('the terminal', async () => (await text('#term .xterm-rows')).replace(/\s/g, '').includes('Folytatom:' + own.id.slice(0, 8))));
    await clickIn('[data-act="stop"]'); await clickIn('[data-act="stop-yes"]');
    await until('the end', () => has('[data-act="resume"]'));
    ok('it can be stopped from the page', true);
  }
  return { sessions, 'sessions-again': again };
}
