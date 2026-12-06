// node --test Dashboard/test/circle.test.js — Kör in the VRG Asztal (lib/circle.js, page/circle.html, circle-preload.js), with fake Electron objects
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { createCircle, createClipStore, CH } = require('../shell/lib/circle.js');
const C = require('../../shared/circle/circle-core.js');

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-circle-'));

function rig({ ocrText = 'Resi9 C16\nkismegszakító', ocrOk = true, electron44 = false } = {}) {
  const handlers = {}, opened = [], clip = { text: null, image: null }, wins = [];
  class FakeWin {
    constructor(o) { this.o = o; this.visible = false; this.destroyed = false; this.webContents = { send: () => {}, setWindowOpenHandler: () => {}, on: () => {} }; this.ev = {}; wins.push(this); }
    setAlwaysOnTop() {} setBounds() {} show() { this.visible = true; } focus() {} isVisible() { return this.visible; } isDestroyed() { return this.destroyed; }
    close() { this.visible = false; this.destroyed = true; (this.ev.closed || (() => {}))(); } destroy() { this.close(); }
    on(n, f) { this.ev[n] = f; } once(n, f) { this.ev[n] = f; } loadFile() { return Promise.resolve(); }
  }
  const dir = tmpDir();
  const store = createClipStore({ file: path.join(dir, 'circle', 'clips.json') });
  const k = createCircle({
    BrowserWindow: FakeWin, store,
    ipcMain: { handle: (ch, fn) => { handlers[ch] = fn; } },
    screen: { getCursorScreenPoint: () => ({ x: 1, y: 1 }), getDisplayNearestPoint: () => ({ id: 1, bounds: { x: 0, y: 0, width: 800, height: 600 }, size: { width: 800, height: 600 }, scaleFactor: 1 }) },
    // Electron 44: async, no writeImage, write([ClipboardItem]); older: writeImage(nativeImage)
    clipboard: electron44
      ? { writeText: async t => { clip.text = t; }, write: async items => { clip.image = items[0].data['image/png']; } }
      : { writeText: t => { clip.text = t; }, writeImage: i => { clip.image = i; } },
    ClipboardItem: electron44 ? class { constructor(d) { this.data = d; } } : undefined,
    nativeImage: { createFromBuffer: b => ({ bytes: b.length }) },
    shell: { openExternal: async u => { opened.push(u); } },
    dialog: { showSaveDialog: async () => ({ canceled: false, filePath: path.join(dir, 'export.json') }), showOpenDialog: async () => ({ canceled: true }) },
    capture: async () => ({ png: Buffer.from('x'), width: 800, height: 600 }),
    ocr: { engine: 'tesseract-js', available: () => (ocrOk ? { ok: true } : { ok: false, hu: 'Hiányzik az OCR nyelvi adat.' }), recognize: async () => ({ text: ocrText + '  ', conf: 87, ms: 5 }) },
  });
  return { k, handlers, opened, clip, wins, store, dir };
}

test('every channel refuses a caller that is not the overlay window', async () => {
  const r = rig();
  for (const ch of Object.values(CH)) assert.deepEqual(await r.handlers[ch]({ sender: {} }, {}), { ok: false, err: 'forbidden' }, ch);
  await r.k.start();
  const stranger = { sender: { id: 'main page' } };
  assert.equal((await r.handlers[CH.copy](stranger, { text: 'x' })).err, 'forbidden');
  assert.equal(r.clip.text, null);
});

test('the hotkey opens the overlay with the shot; pressing it again closes it', async () => {
  const r = rig();
  assert.ok((await r.k.start()).ok);
  const e = { sender: r.wins[0].webContents };
  r.wins[0].show();
  const ready = await r.handlers[CH.ready](e, {});
  assert.equal(ready.shot.source, 'screen'); assert.match(ready.shot.img, /^data:image\/png;base64,/);
  assert.deepEqual(ready.engines, Object.keys(C.ENGINES));
  assert.equal((await r.k.start()).closed, true);
});

test('ocr reads only a PNG data URL and returns cleaned text; copy goes to the clipboard', async () => {
  const r = rig();
  await r.k.start(); r.wins[0].show();
  const e = { sender: r.wins[0].webContents };
  assert.equal((await r.handlers[CH.ocr](e, { png: 'file:///C:/x.png' })).err, 'bad-request');
  const o = await r.handlers[CH.ocr](e, { png: PNG });
  assert.ok(o.ok); assert.equal(o.text, 'Resi9 C16\nkismegszakító'); assert.equal(o.conf, 87);
  assert.ok((await r.handlers[CH.copy](e, { text: o.text })).ok);
  assert.equal(r.clip.text, o.text);
});

test('ocr unavailable says why in Hungarian', async () => {
  const r = rig({ ocrOk: false });
  await r.k.start(); r.wins[0].show();
  const o = await r.handlers[CH.ocr]({ sender: r.wins[0].webContents }, { png: PNG });
  assert.equal(o.ok, false); assert.match(o.hu, /OCR/);
});

test('search builds the URL in main from the fixed engines; the page never sends one', async () => {
  const r = rig();
  await r.k.start(); r.wins[0].show();
  const e = { sender: r.wins[0].webContents };
  assert.ok((await r.handlers[CH.search](e, { text: 'Resi9 C16', engine: 'bing' })).ok);
  assert.equal(r.opened[0], 'https://www.bing.com/search?q=Resi9%20C16');
  await r.k.start(); r.wins[1].show();
  await r.handlers[CH.search]({ sender: r.wins[1].webContents }, { text: 'x', engine: 'https://evil.example/?q=' });
  assert.ok(r.opened[1].startsWith('https://www.google.com/search?q='));
  await r.k.start(); r.wins[2].show();
  assert.equal((await r.handlers[CH.search]({ sender: r.wins[2].webContents }, { text: '  ' })).ok, false);
});

test('image search puts the crop on the clipboard and opens Google Lens only', async () => {
  const r = rig();
  await r.k.start(); r.wins[0].show();
  const res = await r.handlers[CH.lens]({ sender: r.wins[0].webContents }, { png: PNG });
  assert.ok(res.ok); assert.ok(r.clip.image.bytes > 0); assert.deepEqual(r.opened, [C.LENS_URL]);
});

test('Electron 44 clipboard: text awaited, the image goes in as an image/png ClipboardItem Blob', async () => {
  const r = rig({ electron44: true });
  await r.k.start(); r.wins[0].show();
  const e = { sender: r.wins[0].webContents };
  assert.ok((await r.handlers[CH.copy](e, { text: 'NYM-J' })).ok);
  assert.equal(r.clip.text, 'NYM-J');
  assert.ok((await r.handlers[CH.lens](e, { png: PNG })).ok);
  assert.ok(r.clip.image instanceof Blob); assert.equal(r.clip.image.type, 'image/png');
  assert.equal(Buffer.from(await r.clip.image.arrayBuffer()).subarray(1, 4).toString(), 'PNG');
});

test('save keeps clips in the user folder as vrg-circle-clips v1; export writes the bundle', async () => {
  const r = rig();
  await r.k.start(); r.wins[0].show();
  const e = { sender: r.wins[0].webContents };
  assert.equal((await r.handlers[CH.save](e, { text: '  ' })).err, 'empty');
  const s = await r.handlers[CH.save](e, { text: 'NYM-J 3x1,5', conf: 90, engine: 'tesseract-js', source: 'screen', mode: 'text', w: 300, h: 40 });
  assert.ok(s.ok, JSON.stringify(s));
  await r.handlers[CH.save](e, { text: 'második', source: 'nowhere', mode: 'x' });
  const b = C.parse(fs.readFileSync(r.store.file, 'utf8'));
  assert.ok(b.ok); assert.equal(b.bundle.clips.length, 2);
  assert.ok(b.bundle.clips.every(c => c.platform === 'desktop' && C.SOURCES.includes(c.source) && C.MODES.includes(c.mode)));
  const list = await r.handlers[CH.list](e, {});
  assert.equal(list.clips.length, 2);
  const x = await r.handlers[CH.exportAll](e, {});
  assert.equal(x.count, 2);
  assert.equal(C.parse(fs.readFileSync(path.join(r.dir, 'export.json'), 'utf8')).bundle.clips.length, 2);
});

test('a broken clip file is not lost data: it reads as empty and the next save rewrites it as a valid bundle', () => {
  const dir = tmpDir(), file = path.join(dir, 'clips.json');
  fs.writeFileSync(file, '{ broken');
  const s = createClipStore({ file });
  assert.deepEqual(s.read(), []);
  assert.ok(s.add(C.makeClip({ text: 'a' })).ok);
  assert.equal(s.read().length, 1);
  const kept = fs.readdirSync(dir).filter(f => f.startsWith('clips.json.broken-'));
  assert.equal(kept.length, 1);
  assert.equal(fs.readFileSync(path.join(dir, kept[0]), 'utf8'), '{ broken');
});

test('the page loads the shared core and its own script, with no inline script, through the circle preload only', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', 'page', 'circle.html'), 'utf8');
  const srcs = [...page.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(srcs, ['../../shared/circle/circle-core.js', 'circle.js']);
  for (const s of srcs) assert.ok(fs.existsSync(path.join(__dirname, '..', 'page', s)), s);
  assert.ok(!/<script>/.test(page), 'no inline script');
  assert.match(page, /script-src 'self' file:;/);
  const js = fs.readFileSync(path.join(__dirname, '..', 'page', 'circle.js'), 'utf8');
  assert.ok(!/window\.vrg\b|require\(|ipcRenderer/.test(js));
  const pre = fs.readFileSync(path.join(__dirname, '..', 'shell', 'circle-preload.js'), 'utf8');
  for (const ch of Object.values(CH)) assert.ok(pre.includes("'" + ch.split(':')[1] + "'"), ch);
});
