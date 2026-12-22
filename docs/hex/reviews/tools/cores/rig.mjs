// rig.mjs: the review's hands. Starts the real HEX window on a throw-away data folder, inactive (noactivate.cjs), and drives it
// through Chromium's debugging channel on 127.0.0.1: real key and mouse events inside the page, pictures of the page itself.
// Nothing is typed with SendKeys and the window never asks for the keyboard focus. Used by the scenario files beside it.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

export const ROOT = path.resolve(import.meta.dirname, '..', '..', '..', '..', '..');
export const APP = path.join(ROOT, 'Hex', 'desktop');
const { findElectron, cleanEnv } = await import('file:///' + path.join(APP, 'tools', 'electron.mjs').replace(/\\/g, '/'));
export { wait };

const PORT = 9417;

class Cdp {
  constructor(url) { this.url = url; this.n = 0; this.waiting = new Map(); this.on = new Map(); }
  open() {
    return new Promise((yes, no) => {
      this.ws = new WebSocket(this.url);
      this.ws.onopen = () => yes(this);
      this.ws.onerror = e => no(new Error('cdp: ' + (e.message || 'no connection')));
      this.ws.onmessage = m => {
        const d = JSON.parse(m.data);
        if (d.id) { const w = this.waiting.get(d.id); this.waiting.delete(d.id); if (w) { if (d.error) w.no(new Error(d.error.message)); else w.yes(d.result); } }
        else { const f = this.on.get(d.method); if (f) f(d.params); }
      };
    });
  }
  send(method, params = {}) { return new Promise((yes, no) => { const id = ++this.n; this.waiting.set(id, { yes, no }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  close() { try { this.ws.close(); } catch { /* gone */ } }
}

// a feature's page is a frame of its own process: ask it something through a channel of its own
export async function askFrame(target, expression) {
  const c = await new Cdp(target.webSocketDebuggerUrl).open();
  try {
    const r = await c.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('frame: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  } finally { c.close(); }
}

const list = async () => { try { return await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); } catch { return null; } };

// home: the data folder (kept between two starts, so "saved and restored" can be checked). Returns the hands.
export async function start({ home, log = null, extra = [] }) {
  if (await list()) throw new Error('port ' + PORT + ' is in use: another rig is still running');
  fs.mkdirSync(home, { recursive: true });
  const env = cleanEnv({ HEX_HOME: home, HEX_CLAUDE: path.join(APP, 'test', 'fake-claude.mjs'), HEX_CLAUDE_NODE: process.execPath,
    CLAUDE_CONFIG_DIR: path.join(home, 'claude'), HEX_STACK_HOME: path.join(home, 'no-stack') });
  const child = spawn(findElectron(), ['-r', path.join(import.meta.dirname, 'noactivate.cjs'), APP, '--remote-debugging-port=' + PORT,
    '--disable-features=CalculateNativeWinOcclusion', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...extra],
  { stdio: ['ignore', 'pipe', 'pipe'], env });
  let out = '';
  for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', d => { out += d; });
  let exited = null;
  child.on('exit', code => { exited = code ?? -1; });

  let page = null;
  for (let i = 0; i < 100 && !page && exited === null; i++) { await wait(150); page = ((await list()) || []).find(t => t.type === 'page' && t.url.startsWith('hex-app://shell')); }
  if (!page) { child.kill(); throw new Error('HEX did not start: ' + out); }
  const cdp = await new Cdp(page.webSocketDebuggerUrl).open();
  const errors = [];
  cdp.on.set('Runtime.exceptionThrown', p => errors.push('exception: ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text)));
  cdp.on.set('Runtime.consoleAPICalled', p => { if (p.type === 'error' || p.type === 'warning') errors.push(p.type + ': ' + p.args.map(a => a.value ?? a.description).join(' ')); });
  await cdp.send('Runtime.enable'); await cdp.send('Page.enable');
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });

  const js = async (expression, ctx) => {
    const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, ...(ctx ? { contextId: ctx } : {}) });
    if (r.exceptionDetails) throw new Error('page: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) + '\n in: ' + expression.slice(0, 200));
    return r.result.value;
  };
  const until = async (what, f, tries = 100) => { for (let i = 0; i < tries; i++) { try { if (await f()) return; } catch { /* not yet */ } await wait(50); } throw new Error('waited in vain for: ' + what); };
  await until('the shell', () => js(`'ready' in document.documentElement.dataset`));

  const KEYS = { Tab: ['Tab', 9], Enter: ['Enter', 13], Escape: ['Escape', 27], End: ['End', 35], Home: ['Home', 36], ArrowLeft: ['ArrowLeft', 37], ArrowUp: ['ArrowUp', 38],
    ArrowRight: ['ArrowRight', 39], ArrowDown: ['ArrowDown', 40], PageUp: ['PageUp', 33], PageDown: ['PageDown', 34], ' ': ['Space', 32], k: ['KeyK', 75], ',': ['Comma', 188] };
  // mods: 1 alt, 2 ctrl, 8 shift
  const key = async (name, mods = 0) => {
    const [code, vk] = KEYS[name], e = { code, key: name, windowsVirtualKeyCode: vk, modifiers: mods };
    const text = name === 'Enter' ? '\r' : name === ' ' ? ' ' : null;
    await cdp.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...(text ? { text } : {}), ...e });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...e });
    await wait(40);
  };
  const type = async text => { for (const c of text) await cdp.send('Input.dispatchKeyEvent', { type: 'char', text: c }); await wait(60); };
  const mouse = (type, x, y, more = {}) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...more });
  const move = (x, y) => cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  const clickAt = async (x, y) => { await move(x, y); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); await wait(60); };
  const rect = s => js(`(() => { const e = document.querySelector(${JSON.stringify(s)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
  const click = async s => { const r = await rect(s); if (!r) throw new Error('nothing to click: ' + s); await clickAt(Math.round(r.x + r.w / 2), Math.round(r.y + r.h / 2)); };
  const drag = async (x0, y0, x1, y1, steps = 8) => {
    await move(x0, y0); await mouse('mousePressed', x0, y0);
    for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(x0 + (x1 - x0) * i / steps), y: Math.round(y0 + (y1 - y0) * i / steps), button: 'left', buttons: 1 }); await wait(25); }
    await mouse('mouseReleased', x1, y1); await wait(120);
  };
  const shot = async file => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  };
  // a slider of the settings, moved as a hand would: one press at the place of the wanted value
  const slide = async (axis, value) => {
    const r = await rect(`#settings input[data-axis="${axis}"]`);
    if (!r) throw new Error('no slider: ' + axis);
    const thumb = 18, x = r.x + thumb / 2 + (r.w - thumb) * value;
    await clickAt(Math.round(x), Math.round(r.y + r.h / 2));
    return js(`Number(document.querySelector('#settings input[data-axis="${axis}"]').value)`);
  };
  const stop = async () => {
    // an open dialog covers the window's own buttons, so it is closed first
    if (exited === null) { try { await js(`document.querySelectorAll('dialog[open]').forEach(d => d.close())`); await click('[data-win="close"]'); } catch { /* the page is gone */ } }
    for (let i = 0; i < 100 && exited === null; i++) await wait(100);
    const clean = exited !== null;
    if (!clean) child.kill();                                        // only the process this rig started
    cdp.close();
    if (log) fs.writeFileSync(log, out);
    return { clean, code: exited, out };
  };
  return { wait, cdp, js, until, key, type, move, clickAt, click, drag, rect, shot, slide, stop, errors, pid: child.pid, kill: () => child.kill(), output: () => out, home, port: PORT, targets: list };
}

// what HEX has saved: the values of <home>/data/shell/settings.json, or null while there is no file yet
export const settingsFile = home => path.join(home, 'data', 'shell', 'settings.json');
export const settingsOf = home => { try { return JSON.parse(fs.readFileSync(settingsFile(home), 'utf8')).values; } catch { return null; } };
