// circle.js — Kör (Circle to Search / Circle to Text) in the VRG Asztal: a hotkey freezes the display under the cursor into a
// full-screen overlay, the user circles (or underlines, or taps) what they want, and the circled part is read with the offline OCR
// (Voice/screen/ocr.js, tesseract.js, hun+eng). The text goes to the clipboard at once (Circle to Text), every capture is kept as a
// clip (format "vrg-circle-clips" v1, shared/circle/circle-core.js, docs/circle/CIRCLE.md), and the Data Vault's circle-text plugin
// imports the exported bundle. The same overlay opens a photo from disk ("Kép bekarikázása…").
//   const k = createCircle({ BrowserWindow, ipcMain, screen, clipboard, nativeImage, shell, dialog, capture, ocr, store, page, preload, log });
//   k.start()            the screen under the cursor        k.startPhoto()   a picture chosen from disk
//   k.close()            k.destroy()                        k.channels       the IPC channel names (tests)
// Rules:
// - the overlay page (page/circle.html) has its own preload (circle-preload.js) and only these channels; every call is refused unless
//   it comes from the overlay window itself;
// - the page never sends a URL or a path: a search is { text, engine } and main builds the URL from the fixed engine list; image search
//   puts the circled image on the clipboard and opens Google Lens, where the user pastes it (nothing is uploaded by us);
// - the screenshot stays in memory; only the clip text (never the picture) is written, to the user folder, not the repo.
'use strict';
const fs = require('fs'), path = require('path');
const C = require('../../../shared/circle/circle-core.js');

const CH = {
  ready: 'circle:ready', ocr: 'circle:ocr', copy: 'circle:copy', search: 'circle:search', lens: 'circle:lens',
  save: 'circle:save', list: 'circle:list', exportAll: 'circle:export', close: 'circle:close', photo: 'circle:photo',
};
const MAX_PNG = 24 * 1024 * 1024;                  // a circled crop of a 4K screen is well under this
const PNG_URL = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

// the clip store: one JSON bundle in the user folder; written whole through a temporary file, merged without loss
function createClipStore({ file, platform = 'desktop', now = () => Date.now() }) {
  function read() {
    try { const r = C.parse(fs.readFileSync(file, 'utf8')); return r.ok ? r.bundle.clips : []; } catch (e) { return []; }
  }
  function write(clips) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(C.bundle(platform, clips, now()), null, 1));
    fs.renameSync(tmp, file);
  }
  // a file that exists but does not parse is moved aside (clips.json.broken-<time>), never overwritten
  function keepBroken() {
    let raw;
    try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { return; }
    if (C.parse(raw).ok) return;
    try { fs.renameSync(file, file + '.broken-' + new Date(now()).toISOString().replace(/[:.]/g, '-')); } catch (e) {}
  }
  function add(clip) {
    const r = C.checkClip(clip);
    if (!r.ok) return { ok: false, err: r.err };
    keepBroken();
    const m = C.merge(read(), [clip]);
    write(m.clips);
    return { ok: true, id: clip.id, count: m.clips.length };
  }
  function bundleText() { return JSON.stringify(C.bundle(platform, read(), now()), null, 1); }
  return { file, read, add, bundleText };
}

// The clipboard: Electron 44 made it asynchronous and dropped writeImage (clipboard.write([new ClipboardItem({ mime: Blob })]));
// older Electrons have writeImage. Both are awaited, so a failure comes back as an answer instead of a silent miss.
async function copyText(clipboard, t) { await clipboard.writeText(t); }
async function copyPng(clipboard, nativeImage, ClipboardItem, buf) {
  if (typeof clipboard.writeImage === 'function') return clipboard.writeImage(nativeImage.createFromBuffer(buf));
  if (typeof ClipboardItem !== 'function') throw new Error('clipboard: no way to write an image');
  await clipboard.write([new ClipboardItem({ 'image/png': new Blob([buf], { type: 'image/png' }) })]);
}

function createCircle({ BrowserWindow, ipcMain, screen, clipboard, ClipboardItem, nativeImage, shell, dialog, capture, ocr, store, page, preload, log = () => {}, engine = () => 'google' }) {
  let win = null, pending = null;

  const fromOverlay = e => !!(win && !win.isDestroyed() && e && e.sender === win.webContents);
  const guard = fn => async (e, p) => {
    if (!fromOverlay(e)) return { ok: false, err: 'forbidden' };
    try { return await fn(p && typeof p === 'object' && !Array.isArray(p) ? p : {}); }
    catch (x) { log('circle', 'failed', x && x.message); return { ok: false, err: 'error', hu: 'Hiba történt: ' + String(x && x.message || x).slice(0, 200) }; }
  };
  const text = (v, n) => typeof v === 'string' && v.length <= n ? v : null;

  function open(bounds, shot) {
    pending = shot;
    // full screen on the display, taskbar included: a plain frameless window is trimmed to the work area and the frozen screen would shrink
    if (win && !win.isDestroyed()) { win.setFullScreen(false); win.setBounds(bounds); win.setFullScreen(true); win.webContents.send('circle:shot', shot); win.show(); win.focus(); return; }
    win = new BrowserWindow({
      ...bounds, frame: false, transparent: false, resizable: false, movable: false, skipTaskbar: true, alwaysOnTop: true,
      fullscreenable: true, fullscreen: true, hasShadow: false, show: false, backgroundColor: '#000000',
      webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
    });
    win.setAlwaysOnTop(true, 'screen-saver');
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', e => e.preventDefault());
    win.on('closed', () => { win = null; pending = null; });
    win.once('ready-to-show', () => { win.show(); win.focus(); });
    win.loadFile(page).catch(e => log('circle', 'load failed', e && e.message));
  }

  async function start() {
    if (win && !win.isDestroyed() && win.isVisible()) { close(); return { ok: true, closed: true }; }   // the hotkey again: out
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const shot = await capture(d);
    if (!shot || !shot.png) return { ok: false, err: 'capture' };
    open(d.bounds, { source: 'screen', img: 'data:image/png;base64,' + shot.png.toString('base64'), w: shot.width, h: shot.height });
    return { ok: true };
  }

  async function startPhoto() {
    const r = await dialog.showOpenDialog({ title: 'Kép bekarikázása', properties: ['openFile'], filters: [{ name: 'Képek', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp'] }] });
    if (!r || r.canceled || !r.filePaths || !r.filePaths[0]) return { ok: false, err: 'cancelled' };
    const img = nativeImage.createFromPath(r.filePaths[0]);
    if (!img || img.isEmpty()) return { ok: false, err: 'not-an-image', hu: 'Ez nem olvasható kép.' };
    const s = img.getSize();
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    open(d.bounds, { source: 'photo', img: img.toDataURL(), w: s.width, h: s.height });
    return { ok: true };
  }

  function close() { if (win && !win.isDestroyed()) win.close(); }
  function destroy() { if (win && !win.isDestroyed()) win.destroy(); win = null; }

  // ---- the overlay's channels ----
  ipcMain.handle(CH.ready, guard(async () => ({ ok: true, shot: pending, engine: engine(), engines: Object.keys(C.ENGINES), ocr: ocr ? ocr.available() : { ok: false, hu: 'Nincs OCR.' } })));
  ipcMain.handle(CH.ocr, guard(async p => {
    const png = text(p.png, MAX_PNG);
    if (!png || !PNG_URL.test(png)) return { ok: false, err: 'bad-request' };
    if (!ocr) return { ok: false, err: 'unavailable', hu: 'Az OCR nem érhető el.' };
    const a = ocr.available();
    if (!a.ok) return { ok: false, err: 'unavailable', hu: a.hu };
    const r = await ocr.recognize(Buffer.from(png.slice(png.indexOf(',') + 1), 'base64'));
    return { ok: true, text: C.cleanText(r.text), conf: r.conf, ms: r.ms, engine: ocr.engine, words: (r.words || []).slice(0, 4000) };
  }));
  ipcMain.handle(CH.copy, guard(async p => {
    const t = text(p.text, C.LIMITS.text);
    if (t == null) return { ok: false, err: 'bad-request' };
    await copyText(clipboard, t);
    return { ok: true };
  }));
  ipcMain.handle(CH.search, guard(async p => {
    const t = text(p.text, C.LIMITS.text), eng = Object.keys(C.ENGINES).includes(p.engine) ? p.engine : engine();
    const url = t && C.searchUrl(t, eng);
    if (!url) return { ok: false, err: 'empty', hu: 'Nincs mit keresni.' };
    await shell.openExternal(url);
    close();
    return { ok: true };
  }));
  ipcMain.handle(CH.lens, guard(async p => {
    const png = text(p.png, MAX_PNG);
    if (!png || !PNG_URL.test(png)) return { ok: false, err: 'bad-request' };
    await copyPng(clipboard, nativeImage, ClipboardItem, Buffer.from(png.slice(png.indexOf(',') + 1), 'base64'));
    await shell.openExternal(C.LENS_URL);
    close();
    return { ok: true, hu: 'A kép a vágólapon: a Google Lens oldalán Ctrl+V.' };
  }));
  ipcMain.handle(CH.save, guard(async p => {
    const clip = C.makeClip({ text: text(p.text, C.LIMITS.text) || '', conf: p.conf, engine: text(p.engine, 40) || '', platform: 'desktop',
      source: C.SOURCES.includes(p.source) ? p.source : 'screen', mode: C.MODES.includes(p.mode) ? p.mode : 'text', w: p.w, h: p.h, note: text(p.note, C.LIMITS.note) || '' });
    if (!clip.text) return { ok: false, err: 'empty' };
    return store.add(clip);
  }));
  ipcMain.handle(CH.list, guard(async () => ({ ok: true, clips: store.read().slice(0, 50) })));
  ipcMain.handle(CH.exportAll, guard(async () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const r = await dialog.showSaveDialog(win, { title: 'Klipek exportja a Data Vaultnak', defaultPath: 'vrg-circle-clips-' + stamp + '.json', filters: [{ name: 'VRG Kör klipek', extensions: ['json'] }] });
    if (!r || r.canceled || !r.filePath) return { ok: false, err: 'cancelled' };
    fs.writeFileSync(r.filePath, store.bundleText());
    return { ok: true, count: store.read().length };
  }));
  ipcMain.handle(CH.close, guard(async () => { close(); return { ok: true }; }));
  ipcMain.handle(CH.photo, guard(async () => startPhoto()));

  return { start, startPhoto, close, destroy, channels: CH, isOpen: () => !!(win && !win.isDestroyed() && win.isVisible()) };
}

module.exports = { createCircle, createClipStore, CH };
