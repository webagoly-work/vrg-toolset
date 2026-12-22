// drive.mjs: the reviewer's hands. Opens the real HEX window on a throw-away home folder and works it from outside, through Chromium's
// own debugging door on 127.0.0.1: real mouse and key events, pictures of the window, and a look at what the pages say.
// Nothing of HEX is changed for it. The window is started the way tools/start.mjs does, with one more switch for the door.
//   const hex = await launch({ home });  …  await hex.close();   (or hex.kill(): the process is cut off, as in a crash)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { APP, findElectron, cleanEnv } from '../../../../../Hex/desktop/tools/electron.mjs';

export { wait };
export const REPO = path.join(APP, '..', '..');
export const SHOTS = path.join(REPO, 'docs', 'hex', 'reviews', 'shots', 'mindspace');
const PORT = 9339;

// a fresh home; the window is put where only its corner shows, so it does not sit on the Founder's screen (bounds: 1280 x 800 as by default)
// on: the Hex Stack connector is already switched on, as after a first visit
export function freshHome(home, { on = false, width = 1280, height = 800 } = {}) {
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  fs.mkdirSync(path.join(home, 'data', 'shell'), { recursive: true });
  fs.writeFileSync(path.join(home, 'data', 'shell', 'settings.json'), JSON.stringify({ format: 'hex-settings', version: 1, values: { window: { bounds: { x: 3110, y: 1030, width, height }, max: false }, ...(on ? { connectors: { 'hex-stack': true } } : {}) } }));
  return home;
}

const KEYS = { Enter: [13, '\r'], Escape: [27], Tab: [9], Backspace: [8], Delete: [46], ArrowLeft: [37], ArrowUp: [38], ArrowRight: [39], ArrowDown: [40], Home: [36], End: [35], ' ': [32, ' '] };

export async function launch({ home, env = {}, args = [] }) {
  const out = [], errors = [];
  // quiet/: the same program, its window shown without taking the keyboard focus (see quiet/main.mjs)
  const child = spawn(findElectron(), ['--remote-debugging-port=' + PORT, path.join(import.meta.dirname, 'quiet'), ...args], { stdio: ['ignore', 'pipe', 'pipe'], env: cleanEnv({ HEX_HOME: home, HEX_STACK_HOME: '', ...env }) });
  let gone = false;
  const ended = new Promise(done => child.on('close', code => { gone = true; done(code); }));
  for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', d => { for (const l of d.split(/\r?\n/)) if (l.trim()) out.push(l); });

  let version = null;
  for (let i = 0; i < 200 && !version && !gone; i++) { try { version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); } catch { await wait(100); } }
  if (!version) { child.kill(); throw new Error('the window did not open its debugging door: ' + out.join(' | ')); }
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((yes, no) => { ws.addEventListener('open', yes); ws.addEventListener('error', no); });
  let n = 0;
  const waiting = new Map(), kids = new Map();                      // kids: sessionId → targetInfo (the features' frames)
  const send = (method, params = {}, sessionId) => new Promise((yes, no) => { const id = ++n; waiting.set(id, { yes, no, method }); ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); });
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (w) { if (m.error) w.no(new Error(w.method + ': ' + m.error.message)); else w.yes(m.result); } return; }
    if (m.method === 'Target.attachedToTarget') { kids.set(m.params.sessionId, m.params.targetInfo); send('Runtime.enable', {}, m.params.sessionId).catch(() => {}); }
    else if (m.method === 'Target.detachedFromTarget') kids.delete(m.params.sessionId);
    else if (m.method === 'Target.targetInfoChanged') { for (const [k, v] of kids) if (v.targetId === m.params.targetInfo.targetId) kids.set(k, m.params.targetInfo); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n').slice(0, 2).join(' '));
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  });

  let page = null;
  for (let i = 0; i < 200 && !page; i++) { page = (await send('Target.getTargets')).targetInfos.find(t => t.type === 'page' && t.url.startsWith('hex-app://shell/')); if (!page) await wait(100); }
  if (!page) { child.kill(); throw new Error('no shell page'); }
  const S = (await send('Target.attachToTarget', { targetId: page.targetId, flatten: true })).sessionId;
  await send('Page.enable', {}, S); await send('Runtime.enable', {}, S);
  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, S);
  await send('Emulation.setFocusEmulationEnabled', { enabled: true }, S);

  const evalIn = async (sessionId, code) => {
    const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId);
    if (r.exceptionDetails) throw new Error('in the page: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  };
  const shell = code => evalIn(S, code);
  // the frame of a feature: its desktop copy, or the one in the phone view
  async function frameOf(feature, phone) {
    for (const [sid, t] of kids) {
      if (!t.url.startsWith(`hex-app://${feature}/`)) continue;
      try { if (((await evalIn(sid, 'window.name')) === 'phone') === phone) return sid; } catch { /* a frame on its way out */ }
    }
    return null;
  }
  const until = async (what, f, seconds = 15) => { for (let i = 0; i < seconds * 10; i++) { try { const v = await f(); if (v) return v; } catch { /* not yet */ } await wait(100); } throw new Error('waited in vain for: ' + what); };
  const inFrame = (feature, phone) => async code => evalIn(await until('the frame of ' + feature, () => frameOf(feature, phone)), code);
  const ms = inFrame('mindspace', false), phone = inFrame('mindspace', true);
  const q = JSON.stringify;

  // ---- hands
  const mouseEvent = (type, x, y, more = {}) => send('Input.dispatchMouseEvent', { type, x: Math.round(x), y: Math.round(y), ...more }, S);
  const clickAt = async (x, y, count = 1) => { await mouseEvent('mouseMoved', x, y); for (let c = 1; c <= count; c++) { await mouseEvent('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: c }); await mouseEvent('mouseReleased', x, y, { button: 'left', clickCount: c }); } await wait(150); };
  const dragAt = async (x, y, dx, dy) => { await mouseEvent('mouseMoved', x, y); await mouseEvent('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 }); for (let i = 1; i <= 6; i++) { await mouseEvent('mouseMoved', x + dx * i / 6, y + dy * i / 6, { button: 'left', buttons: 1 }); await wait(20); } await mouseEvent('mouseReleased', x + dx, y + dy, { button: 'left', clickCount: 1 }); await wait(200); };
  const wheelAt = (x, y, deltaY, more = {}) => mouseEvent('mouseWheel', x, y, { deltaX: 0, deltaY, ...more });
  const origin = async () => shell(`(() => { const r = document.querySelector('iframe[data-feature="mindspace"]').getBoundingClientRect(); return [r.x, r.y]; })()`);
  const spotIn = async sel => { const [ox, oy] = await origin(); const p = await ms(`(() => { const n = document.querySelector(${q(sel)}); if (!n) return null; n.scrollIntoView({ block: 'nearest' }); const r = n.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); if (!p) throw new Error('not on the page: ' + sel); return [ox + p[0], oy + p[1]]; };
  const spotShell = async sel => { const p = await shell(`(() => { const n = document.querySelector(${q(sel)}); if (!n) return null; const r = n.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); if (!p) throw new Error('not in the shell: ' + sel); return p; };
  // the place of a point of the picture (canvas coordinates) in the window
  const onPicture = async (x, y) => { const [ox, oy] = await origin(); const r = await ms(`(() => { const r = document.querySelector('#picture').getBoundingClientRect(); return [r.x, r.y]; })()`); return [ox + r[0] + x, oy + r[1] + y]; };
  const key = async (name, { ctrl = false, shift = false, alt = false } = {}) => {
    const [vk, text] = KEYS[name] || [name === ',' ? 188 : name.toUpperCase().charCodeAt(0), ctrl || alt ? undefined : name], modifiers = (alt ? 1 : 0) | (ctrl ? 2 : 0) | (shift ? 8 : 0);
    const e = { key: name, code: KEYS[name] ? name : name === ',' ? 'Comma' : 'Key' + name.toUpperCase(), windowsVirtualKeyCode: vk, modifiers };
    await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...(text ? { text } : {}), ...e }, S);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...e }, S);
    await wait(60);
  };
  const type = async text => { for (const c of text) { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: c, text: c }, S); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: c }, S); } await wait(120); };
  const shot = async name => { fs.mkdirSync(SHOTS, { recursive: true }); await wait(350); const r = await send('Page.captureScreenshot', { format: 'png' }, S); fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64')); console.log('  [picture] ' + name + '.png'); };

  const hex = {
    home, child, out, errors, shell, ms, phone, until, wait, q, send: (m, p) => send(m, p, S),
    clickAt, dragAt, wheelAt, onPicture, key, type, shot, spotIn, spotShell,
    click: async sel => clickAt(...await spotIn(sel)),               // in MindSpace's desktop copy
    clickShell: async sel => clickAt(...await spotShell(sel)),
    state: () => ms('globalThis.mindspace?.state()'),
    // a select or a date field set in one step (a person's click on the list of a select cannot be sent from outside)
    set: (sel, value) => ms(`(() => { const n = document.querySelector(${q(sel)}); n.value = ${q(value)}; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); })()`).then(() => wait(250)),
    focusOn: sel => ms(`document.querySelector(${q(sel)}).focus()`).then(() => wait(100)),
    value: sel => ms(`document.querySelector(${q(sel)})?.value`),
    active: () => ms(`(() => { const a = document.activeElement; return a ? a.tagName + (a.id ? '#' + a.id : '') + (a.dataset.layer ? '[layer ' + a.dataset.layer + ']' : '') + (a.dataset.act ? '[' + a.dataset.act + ']' : '') : ''; })()`),
    // how long one layout + painting takes now (ms)
    frameMs: () => ms(`(() => { const t = performance.now(); mindspace.draw(); return Math.round((performance.now() - t) * 10) / 10; })()`),
    async open() { await hex.palette('mindspace'); await hex.ready(); await hex.drawn(); await wait(300); },
    // MindSpace is on the screen: opened now, or still there from the last visit
    async arrive() { if (!(await shell(`!!document.querySelector('iframe[data-feature="mindspace"]')`))) await hex.palette('mindspace'); await hex.ready(); await wait(1500); },
    text: sel => ms(`document.querySelector(${q(sel)})?.innerText ?? ''`),
    has: sel => ms(`!!document.querySelector(${q(sel)})`),
    ready: () => until('MindSpace', () => ms(`document.documentElement.hasAttribute('data-mindspace-ready')`), 20),
    drawn: () => until('the picture', async () => !await ms(`document.querySelector('#cols').hidden`) && (await ms('mindspace.state()')).cells > 0, 20),
    // the saved setup as it is on the disk
    saved: () => { try { return JSON.parse(fs.readFileSync(path.join(home, 'data', 'features', 'mindspace', 'view.json'), 'utf8')); } catch (e) { return { missing: e.code || e.message }; } },
    // Ctrl+K, a word, Enter: as a person opens a feature
    async palette(word) { await key('k', { ctrl: true }); await until('the palette', () => shell(`document.querySelector('#palette').open`)); await type(word); await wait(150); await key('Enter'); await wait(300); },
    async switchOn() {                                               // Ctrl+, and the checkbox of the Hex Stack
      await key(',', { ctrl: true }); await until('the settings', () => shell(`document.querySelector('#settings').open`));
      const p = await shell(`(() => { const l = [...document.querySelectorAll('#settings label')].find(l => l.textContent === 'Hex Stack'); l.scrollIntoView({ block: 'center' }); const r = l.querySelector('input').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
      await clickAt(...p); await wait(400);
    },
    // the window's own X: HEX asks the features to save first
    async close() { if (gone) return; shell(`hexShell.call('window.do', 'close')`).catch(() => {}); const code = await Promise.race([ended, wait(8000).then(() => 'late')]); if (code === 'late') { child.kill(); await ended; } try { ws.close(); } catch { /* gone */ } await wait(400); return code; },
    // cut off, as in a crash or a power cut: nothing gets the chance to save
    async kill() { if (!gone) { child.kill(); await ended; } try { ws.close(); } catch { /* gone */ } await wait(400); },
    gone: () => gone,
  };
  await until('the shell', () => shell(`'ready' in document.documentElement.dataset`));
  return hex;
}

// one scenario: a title, and whatever it prints. A thrown error is printed and the window is closed all the same.
//   REVIEW_ONLY=s5c node s5-odd-and-big.mjs   runs only the scenarios whose title starts so
export async function scenario(title, home, f, options = {}) {
  if (process.env.REVIEW_ONLY && !title.startsWith(process.env.REVIEW_ONLY)) return;
  console.log('\n=== ' + title);
  let hex = null;
  try { hex = await launch({ home, ...options }); await f(hex); }
  catch (e) { console.log('  !! ' + e.message); if (hex) { try { await hex.shot('failed-' + title.replace(/\W+/g, '-').slice(0, 30)); } catch { /* no picture */ } } }
  finally { if (hex) { if (hex.errors.length) console.log('  page errors: ' + JSON.stringify(hex.errors)); const said = hex.out.filter(l => !/^\[\d+:\d+\/|GPU|gpu/.test(l)); if (said.length) console.log('  main process: ' + JSON.stringify(said.slice(-12))); await hex.kill(); } }
}
