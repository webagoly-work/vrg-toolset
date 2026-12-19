#!/usr/bin/env node
// VRG Kamera teszter (devline Prism): the hub in headless Chromium with a FAKE CAMERA. A synthetic scene (a QR code, an
// EAN-13 bar code, the VRG mérőkártya, a type plate, colour patches, a sheet of paper, a meter display) is drawn in the
// browser, written as a .y4m clip, and Chromium plays it as its camera (--use-file-for-fake-video-capture). Then the
// cards run on it the way they run on a phone: camera, overlay, photos into IndexedDB, codes, OCR, MediaPipe, the
// touch-to-scan card with a synthetic Kézjel hand pointing at the QR card. The Kézjel tester is smoke-tested too (its
// hand pipeline now lives in hands.js, shared with the hub). Engines missing on this server (no fetch-kamera.js /
// fetch-mp.js run) are skipped, not failed.
//   node Mobile/tests/kamera.js [--shots <dir>]      (screenshots of the hub and the cards into <dir>)
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const REPO = path.resolve(__dirname, '..', '..');
const WEB = path.join(REPO, 'Mobile', 'web');
function loadPlaywright() {
  try { return require('playwright'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
  // portable, outside the repo: Full\tools\playwright (a worktree sits deeper in the tree: walk up to it)
  for (let d = REPO; d !== path.dirname(d); d = path.dirname(d)) {
    const t = path.join(d, 'tools', 'playwright');
    if (fs.existsSync(path.join(t, 'node_modules', 'playwright'))) {
      if (!process.env.PLAYWRIGHT_BROWSERS_PATH) process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(t, 'browsers');
      return require(path.join(t, 'node_modules', 'playwright'));
    }
  }
  throw new Error('Playwright not found (npm install playwright, or Full\\tools\\playwright)');
}
const { chromium } = loadPlaywright();
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const SHOTS = arg('--shots');
const ONLY = arg('--only');           // run only the checks whose name contains this
let fails = 0, skips = 0;
const check = (cond, msg) => { console.log((cond ? '  ok   ' : '  FAIL ') + msg); if (!cond) fails++; return cond; };
const skip = (msg) => { console.log('  skip ' + msg); skips++; };

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
const server = http.createServer((q, res) => {
  let p = decodeURIComponent(q.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(WEB, p);
  if (!file.startsWith(WEB) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
});

// ---- the scene: drawn in the page, returned as RGBA ----
const W = 960, H = 720;
function eanBits(code) {   // EAN-13 modules (1 = bar) for a 12-digit body; returns [bits, full code]
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const G = L.map((s) => s.split('').map((b) => (b === '1' ? '0' : '1')).reverse().join(''));
  const R = L.map((s) => s.split('').map((b) => (b === '1' ? '0' : '1')).join(''));
  const PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const d = code.split('').map(Number);
  const sum = d.slice().reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0);
  d.push((10 - (sum % 10)) % 10);
  let bits = '101';
  for (let i = 1; i <= 6; i++) bits += (PAR[d[0]][i - 1] === 'L' ? L : G)[d[i]];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += R[d[i]];
  bits += '101';
  return [bits, d.join('')];
}
const [EAN_BITS, EAN] = eanBits('599820000001');
const QR_TEXT = 'VRG-KAMERA-TESZT';
async function drawScene(page, base) {
  await page.goto(base + 'kamera/lib/marker.js');   // any page on the origin, for the imports below
  return page.evaluate(async ({ W, H, base, EAN_BITS, QR_TEXT }) => {
    const { qrEncode } = await import(base + 'js/qr.js');
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = base + 'kamera/lib/marker.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, W, H); grd.addColorStop(0, '#77766f'); grd.addColorStop(1, '#5f5e58'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // the QR card (the touch-to-scan object)
    g.fillStyle = '#fff'; g.fillRect(30, 30, 230, 230);
    const q = qrEncode(QR_TEXT, { ecc: 'M', border: 2 }), s = Math.floor(210 / q.w);
    g.fillStyle = '#000'; for (let y = 0; y < q.n; y++) for (let x = 0; x < q.n; x++) if (q.get(x, y)) g.fillRect(40 + (x + q.border) * s, 40 + (y + q.border) * s, s, s);
    // the VRG mérőkártya (60 mm card), drawn from its SVG
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(window.VRGMarker.svg(2));
    await img.decode(); g.fillStyle = '#fff'; g.fillRect(290, 30, 240, 270); g.drawImage(img, 295, 35, 230, 230 * img.height / img.width);
    // the type plate
    g.fillStyle = '#f4f2ea'; g.fillRect(560, 30, 370, 240); g.fillStyle = '#111'; g.font = 'bold 40px Arial, sans-serif';
    g.fillText('VRG Kamera', 580, 88); g.font = 'bold 44px Arial, sans-serif'; g.fillText('230V 16A IP44', 580, 158); g.font = 'bold 36px Arial, sans-serif'; g.fillText('S/N 4711-0815', 580, 230);
    // the EAN-13 bar code
    g.fillStyle = '#fff'; g.fillRect(30, 300, 250, 150); g.fillStyle = '#000';
    for (let i = 0; i < EAN_BITS.length; i++) if (EAN_BITS[i] === '1') g.fillRect(45 + i * 2.2, 315, 2.2, 110);
    // the meter display
    g.fillStyle = '#1d1f1c'; g.fillRect(30, 480, 300, 100); g.fillStyle = '#e8f0d8'; g.font = 'bold 64px "Courier New", monospace'; g.fillText('012345', 50, 555);
    // the colour patches: brown, blue, green-yellow, black, grey
    const P = [['#7a4a26', 0], ['#1f55b8', 1], ['#111111', 3], ['#8a8a86', 4]];
    for (const [col, i] of P) { g.fillStyle = col; g.fillRect(30 + i * 70, 610, 60, 80); }
    for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#d8c21c' : '#2f9a3a'; g.fillRect(170, 610 + k * 10, 60, 10); }
    // a sheet of paper, slightly turned
    g.save(); g.translate(735, 485); g.rotate(-0.08); g.fillStyle = '#fbfbf7'; g.fillRect(-170, -150, 340, 300);
    g.fillStyle = '#222'; g.font = 'bold 30px Arial, sans-serif'; g.fillText('Áramköri lista', -150, -100); g.font = '26px Arial, sans-serif';
    g.fillText('1 Konyha C16', -150, -50); g.fillText('2 Fürdő B10', -150, -5); g.fillText('3 Nappali C16', -150, 40); g.restore();
    const d = g.getImageData(0, 0, W, H).data;
    let bin = ''; const CH = 0x8000; for (let i = 0; i < d.length; i += CH) bin += String.fromCharCode.apply(null, d.subarray(i, i + CH));
    return btoa(bin);
  }, { W, H, base, EAN_BITS, QR_TEXT });
}
function y4m(rgba, frames) {
  const ySize = W * H, cSize = (W / 2) * (H / 2), fr = Buffer.alloc(ySize + 2 * cSize);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    fr[y * W + x] = Math.max(0, Math.min(255, Math.round(16 + (65.738 * r + 129.057 * g + 25.064 * b) / 256)));
  }
  for (let y = 0; y < H / 2; y++) for (let x = 0; x < W / 2; x++) {
    let r = 0, g = 0, b = 0;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = ((2 * y + dy) * W + 2 * x + dx) * 4; r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2]; }
    r /= 4; g /= 4; b /= 4;
    fr[ySize + y * (W / 2) + x] = Math.round(128 + (-37.945 * r - 74.494 * g + 112.439 * b) / 256);
    fr[ySize + cSize + y * (W / 2) + x] = Math.round(128 + (112.439 * r - 94.154 * g - 18.285 * b) / 256);
  }
  const parts = [Buffer.from(`YUV4MPEG2 W${W} H${H} F15:1 Ip A1:1 C420jpeg\n`)];
  for (let i = 0; i < frames; i++) parts.push(Buffer.from('FRAME\n'), fr);
  return Buffer.concat(parts);
}

// ---- the checks; each gets (page, base, ctx) and may skip when an engine is missing ----
const CHECKS = [];
const T = (name, fn) => CHECKS.push([name, fn]);
const openCard = async (page, id) => {
  await page.evaluate((id) => { window.KC.open(id, true); window.KC.defs.get(id).el.scrollIntoView({ block: 'start' }); }, id);
};
const runCard = async (page, id) => {
  await openCard(page, id);
  await page.evaluate((id) => window.KC.run(id), id);
  await page.waitForFunction((id) => window.KC.active && window.KC.active.id === id && (window.KC.active.ready || window.KC.active.err), id, { timeout: 90000 });
  const err = await page.evaluate(() => window.KC.active && window.KC.active.err && String(window.KC.active.err.message || window.KC.active.err));
  if (err) throw new Error(`${id} did not start: ${err}`);
};
const shoot = async (page) => { await page.click('#sShot'); await page.waitForTimeout(150); };
const card = (page, id, fn, arg) => page.evaluate(({ id, src, arg }) => (0, eval)('(' + src + ')')(window.KC.defs.get(id), arg), { id, src: fn.toString(), arg });
/** Poll an async page function until it returns something truthy (waitForFunction does not await a returned promise). */
async function until(page, fn, arg, ms) {
  const end = Date.now() + (ms || 30000);
  for (;;) {
    const v = await page.evaluate(fn, arg);
    if (v) return v;
    if (Date.now() > end) throw new Error('timed out waiting for ' + fn.toString().slice(0, 80));
    await page.waitForTimeout(250);
  }
}
const photos = (page, card) => page.evaluate((card) => window.KC.photos((p) => p.card === card).then((r) => r.map((p) => ({ purpose: p.purpose, item: p.item, role: p.role, gps: p.gps, of: p.of, marks: p.marks && p.marks.length }))), card);
const outText = (page, id) => page.evaluate((id) => window.KC.defs.get(id).out.textContent, id);
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const has = (base, rel) => fs.existsSync(path.join(WEB, rel));
const waitOut = (page, id, re, ms) => page.waitForFunction(({ id, src }) => new RegExp(src).test(window.KC.defs.get(id).out.textContent), { id, src: re.source }, { timeout: ms || 30000 });

T('hub', async (page) => {
  const n = await page.$$eval('.kc', (els) => els.length);
  const want = await page.evaluate(() => window.KC.defs.size);
  check(n === want && n >= 3, `hub: ${n} cards drawn`);
  const nat = await page.$$eval('#nativeBox tr', (els) => els.length);
  check(nat > 30, `hub: the partly / native list has ${nat} rows`);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check(bg === 'rgb(22, 22, 22)', 'Grafit background ' + bg);
  await shot(page, '01-hub');
  await page.click('#fSeg [data-f="nat"]'); await page.waitForTimeout(1200);
  const vis = await page.evaluate(() => { const s = document.getElementById('secPart').getBoundingClientRect(); return s.top >= 0 && s.top < innerHeight - 80; });
  check(vis, 'hub: "Natív" jumps to the partly / native list');
  await shot(page, '01b-nativ');
  await page.evaluate(() => { document.getElementById('scroll').scrollTop = 0; });
});
T('foto', async (page) => {
  await runCard(page, 'foto');
  await page.waitForFunction(() => document.getElementById('vid').videoWidth > 0, null, { timeout: 15000 });
  const vw = await page.evaluate(() => document.getElementById('vid').videoWidth);
  check(vw === W, `fake camera plays (${vw} px wide)`);
  await page.click('#sShot');
  await waitOut(page, 'foto', /fotó/);
  const n = await page.evaluate(async () => (await window.KC.photos((p) => p.card === 'foto')).length);
  check(n >= 1, `foto: the photo is in IndexedDB (${n})`);
  await shot(page, '02-foto');
});
T('kepesseg', async (page) => {
  await runCard(page, 'kepesseg');
  await waitOut(page, 'kepesseg', /képesség/);
  check(/képesség/.test(await outText(page, 'kepesseg')), 'képesség-próba lists what the camera gives');
});
T('offline', async (page) => {
  await openCard(page, 'offline');
  await waitOut(page, 'offline', /fotók/);
  check(/service worker/.test(await outText(page, 'offline')), 'offline: the state is shown');
});

// ---- C2: the Onyx top 10 ----
T('cel', async (page) => {
  await runCard(page, 'cel');
  await page.click('[data-card="cel"] .chips button[data-v="Típustábla"]');
  await shoot(page);
  await waitOut(page, 'cel', /Típustábla/);
  const ph = await photos(page, 'cel');
  check(ph.length === 1 && ph[0].purpose === 'Típustábla', `cel: the photo carries its purpose (${ph.map((p) => p.purpose).join(',')})`);
});
T('lista', async (page) => {
  await runCard(page, 'lista');
  await shoot(page); await page.waitForTimeout(300); await shoot(page);
  await page.waitForFunction(() => /2 \/ 9 kész/.test(document.querySelector('[data-card="lista"] .kb').textContent), null, { timeout: 10000 });
  const ph = await photos(page, 'lista');
  check(ph.length === 2 && ph[0].item !== ph[1].item, 'képlista: two items done, the next missing one is selected');
  await shot(page, '03-lista');
});
T('dso', async (page) => {
  await runCard(page, 'dso');
  await shoot(page);
  await page.waitForFunction(() => /1 \/ 6 kész/.test(document.querySelector('[data-card="dso"] .kb').textContent), null, { timeout: 10000 });
  check(true, 'DSO képlista: the plomba list counts 1 / 6');
});
T('tabla', async (page, base, t) => {
  if (!t.has('kamera/vendor/tesseract/tesseract.min.js')) return skip('típustábla OCR: no vendor/ (run Mobile/kamera/fetch-kamera.js)');
  await runCard(page, 'tabla');
  await card(page, 'tabla', (d) => { d.rect = [0.58, 0.04, 0.97, 0.38]; return d.read(); });
  const txt = await outText(page, 'tabla');
  const raw = await page.evaluate(() => (window.KC.defs.get('tabla').out.querySelector('pre') || {}).textContent || '');
  check(/230V/.test(txt) && /IP44/i.test(txt), 'típustábla OCR reads 230V and IP44 (' + raw.replace(/\s+/g, ' ') + ')');
  check(/Gyári szám/.test(txt) && /4711-0815/.test(txt), 'típustábla: the serial number field');
  await shot(page, '04-tabla');
});
T('adat', async (page, base, t) => {
  if (!t.has('kamera/vendor/models/blaze_face_short_range.tflite')) return skip('adatvédelem: no face model in vendor/');
  await runCard(page, 'adat');
  await shoot(page);
  await waitOut(page, 'adat', /kiadott/);
  const txt = await outText(page, 'adat');
  check(/metaadat nélküli/.test(txt), 'adatvédelem: the exported copy has no EXIF / GPS (read back)');
});
T('hely', async (page) => {
  await runCard(page, 'hely');
  await shoot(page);
  await waitOut(page, 'hely', /bélyeggel/);
  const ph = await photos(page, 'hely');
  check(ph[0] && ph[0].gps && Math.abs(ph[0].gps.lat - 47.4979) < 1e-4, 'idő + hely: the GPS fix is in the photo data');
});
T('elotte', async (page) => {
  await runCard(page, 'elotte');
  await shoot(page); await page.waitForTimeout(300); await shoot(page);
  await page.waitForFunction(() => /1 utána-kép/.test(document.querySelector('[data-card="elotte"] .kb').textContent), null, { timeout: 10000 });
  const ph = await photos(page, 'elotte');
  check(ph.length === 2 && ph[0].role === 'elotte' && ph[1].role === 'utana', 'előtte / utána: one pair, the slider view is drawn');
  await shot(page, '05-elotte');
});
T('zaras', async (page) => {
  await runCard(page, 'zaras');
  await shoot(page);
  await page.waitForFunction(() => /Konyha: 1 \/ 6/.test(document.querySelector('[data-card="zaras"] .kb').textContent), null, { timeout: 10000 });
  check(true, 'falak zárás előtt: Konyha 1 / 6, the next wall selected');
});
T('jkv', async (page) => {
  const html = await page.evaluate(() => window.KC.report({ job: 'teszt' }));
  const n = (html.match(/<figure>/g) || []).length;
  const all = await page.evaluate(() => window.KC.photos((p) => !p.of).then((r) => r.length));
  check(n === all && n >= 5, `fotó-jegyzőkönyv: ${n} photos of ${all} in the report`);
});
T('jelol', async (page) => {
  await openCard(page, 'jelol');
  await page.waitForFunction(() => window.KC.defs.get('jelol').ed, null, { timeout: 10000 });
  await page.waitForTimeout(300);
  const out = await card(page, 'jelol', (d) => { d.ed.add({ tool: 'blur', a: [0.1, 0.1], b: [0.4, 0.4] }); d.ed.add({ tool: 'arrow', a: [0.6, 0.6], b: [0.8, 0.8] }); return d.ed.burn().then((r) => ({ of: r.of, marks: r.marks.length })); });
  check(out.of && out.marks === 2, 'jelölés: a marked copy saved, the original keeps its pixels');
  await shot(page, '06-jelol');
});

// ---- C2: the Founder's touch-to-scan and paper buttons (synthetic Kézjel hand, real fake-camera picture) ----
T('erint', async (page, base, t) => {
  await openCard(page, 'erint');
  await page.check('[data-card="erint"] .ctl input[type=checkbox] >> nth=1');                 // demó kéz
  await page.selectOption('[data-card="erint"] .ctl select >> nth=0', 'area');
  await runCard(page, 'erint');
  await card(page, 'erint', (d) => { d.demo = [0.151, 0.24]; });                              // the fingertip on the QR card
  const s = await until(page, () => window.KC.db.all('scans').then((r) => r.length && r.map((x) => ({ label: x.label, kind: x.kind, how: x.how }))), null, 45000);
  check(s[0].label === t.QR_TEXT && s[0].kind === 'kód', `érintés: dwell → crop → the QR under the fingertip read and saved (${s[0].label}, ${s[0].how})`);
  await shot(page, '07-erint');
  const [dl] = await Promise.all([page.waitForEvent('download'), card(page, 'erint', (d) => d.export('zip'))]);
  const zip = fs.readFileSync(await dl.path());
  check(zip.readUInt32LE(0) === 0x04034b50 && zip.includes('targyak.json') && zip.includes('vrg-kamera-scans'), `érintés: ZIP export (${zip.length} B, targyak.json + kepek/)`);
  if (t.has('kamera/vendor/models/magic_touch.tflite')) {
    await page.selectOption('[data-card="erint"] .ctl select >> nth=0', 'auto');
    await card(page, 'erint', (d) => { d.demo = [0.80, 0.21]; });                             // the type plate
    const s2 = await until(page, () => window.KC.db.all('scans').then((r) => r.length > 1 && r.sort((a, b) => b.t - a.t)[0]).then((x) => x && { how: x.how, label: x.label, tried: x.tried }), null, 90000);
    check(!!s2 && !!s2.how, `érintés auto: ${s2.how} → "${s2.label}" (${(s2.tried || []).join(' · ')})`);
  } else skip('érintés auto: no magic_touch model in vendor/');
});
T('papirgomb', async (page) => {
  await openCard(page, 'papirgomb');
  await page.check('[data-card="papirgomb"] .ctl input[type=checkbox]');
  await runCard(page, 'papirgomb');
  await page.waitForFunction(() => (window.KC.defs.get('papirgomb').btns || []).some((b) => b.key === 'card:2'), null, { timeout: 20000, polling: 200 });
  const keys = await card(page, 'papirgomb', (d) => d.btns.map((b) => b.key));
  check(keys.includes('card:2'), 'papírgomb: the 60 mm VRG card found as a button (' + keys.join(', ') + ')');
  await card(page, 'papirgomb', (d) => { const b = d.btns.find((x) => x.key === 'card:2'); d.demo = [b.pts.reduce((s, p) => s + p[0], 0) / 4, b.pts.reduce((s, p) => s + p[1], 0) / 4]; });
  await page.waitForFunction(() => window.KC.defs.get('papirgomb').cnt >= 1, null, { timeout: 15000, polling: 200 });
  check(true, 'papírgomb: the fingertip on the card pressed it (számláló +1)');
  await shot(page, '08-papirgomb');
});

// ---- C3: the other cards ----
/** A JPEG with an EXIF block (Make "VRGTest", GPS 47.4979 N, 19.0402 E) put in after its SOI. */
function exifJpeg(jpeg) {
  const t = Buffer.alloc(148);
  t.write('II', 0, 'latin1'); t.writeUInt16LE(42, 2); t.writeUInt32LE(8, 4);
  const entry = (o, tag, type, n, v) => { t.writeUInt16LE(tag, o); t.writeUInt16LE(type, o + 2); t.writeUInt32LE(n, o + 4); if (typeof v === 'string') t.write(v, o + 8, 'latin1'); else t.writeUInt32LE(v, o + 8); };
  t.writeUInt16LE(2, 8); entry(10, 0x010F, 2, 8, 38); entry(22, 0x8825, 4, 1, 46); t.writeUInt32LE(0, 34);
  t.write('VRGTest\0', 38, 'latin1');
  t.writeUInt16LE(4, 46); entry(48, 1, 2, 2, 'N\0'); entry(60, 2, 5, 3, 100); entry(72, 3, 2, 2, 'E\0'); entry(84, 4, 5, 3, 124); t.writeUInt32LE(0, 96);
  [[47, 1], [29, 1], [5244, 100], [19, 1], [2, 1], [2472, 100]].forEach(([a, b], i) => { t.writeUInt32LE(a, 100 + i * 8); t.writeUInt32LE(b, 104 + i * 8); });
  const head = Buffer.alloc(10); head.writeUInt16BE(0xFFE1, 0); head.writeUInt16BE(2 + 6 + t.length, 2); head.write('Exif\0\0', 4, 'latin1');
  return Buffer.concat([jpeg.subarray(0, 2), head, t, jpeg.subarray(2)]);
}
const orient = (page, a, b, g) => page.evaluate(([a, b, g]) => { for (const type of ['deviceorientationabsolute', 'deviceorientation']) window.dispatchEvent(new DeviceOrientationEvent(type, { alpha: a, beta: b, gamma: g, absolute: true })); }, [a, b, g]);
const needs = (t, rel, what) => { if (t.has(rel)) return true; skip(`${what}: no ${rel} (run Mobile/kamera/fetch-kamera.js)`); return false; };
const OCR = 'kamera/vendor/tesseract/tesseract.min.js';

T('kod', async (page, base, t) => {
  if (!needs(t, 'kamera/vendor/zxing/zxing.min.js', 'kódolvasó')) return;
  await runCard(page, 'kod');
  const seen = () => page.evaluate(() => [...window.KC.defs.get('kod').seen.values()].map((x) => ({ text: x.text, format: x.format, gtin: x.gtin, n: x.n })));
  const s = await until(page, () => window.KC.defs.get('kod').seen.size >= 2, null, 20000).then(seen, async () => seen());
  const qr = s.find((x) => x.text === t.QR_TEXT), ean = s.find((x) => x.text === t.EAN);
  check(!!qr, 'kódolvasó: the QR code (' + s.map((x) => x.format + ' ' + x.text).join(', ') + ')');
  check(!!ean && ean.gtin === true, 'kódolvasó: the EAN-13 with a good check digit');
  await shot(page, '09-kod');
});
T('ocr', async (page, base, t) => {
  if (!needs(t, OCR, 'OCR')) return;
  await runCard(page, 'ocr');
  await card(page, 'ocr', (d) => { d.rect = [0.58, 0.45, 0.97, 0.92]; return d.read(); });
  const txt = await outText(page, 'ocr');
  check(/Konyha/.test(txt) && /Fürdő|Furdo|Fürd/.test(txt), 'OCR: the Hungarian list on the turned sheet (' + txt.replace(/\s+/g, ' ').slice(0, 90) + ')');
  await shot(page, '10-ocr');
});
T('kor', async (page, base, t) => {
  if (!needs(t, OCR, 'bekarikázott szöveg')) return;
  await runCard(page, 'kor');
  await card(page, 'kor', (d) => { const c = [0.775, 0.205], P = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * 2 * Math.PI; P.push([c[0] + 0.21 * Math.cos(a), c[1] + 0.1 * Math.sin(a)]); } d.pointer('down', ...P[0]); P.slice(1).forEach((p) => d.pointer('move', ...p)); d.pointer('up', ...P[P.length - 1]); });
  await waitOut(page, 'kor', /szó a karikán belül/, 60000);
  const txt = await outText(page, 'kor');
  check(/230V|16A|IP44|1P44/.test(txt), 'bekarikázott szöveg: the line inside the lasso (' + txt.replace(/\s+/g, ' ').slice(0, 60) + ')');
});
T('mero', async (page, base, t) => {
  if (!needs(t, OCR, 'mérőóra')) return;
  await runCard(page, 'mero');
  const v = await card(page, 'mero', (d) => { d.rect = [0.03, 0.66, 0.35, 0.81]; return d.read(); });
  check(/^0?12345$/.test(v), `mérőóra: the dark display read as digits (${v})`);
  await shoot(page);
  const ph = await until(page, () => window.KC.photos((p) => p.meter != null).then((r) => r.length && r[r.length - 1].meter));
  check(/12345/.test(ph), 'mérőóra: the reading is saved with the photo');
});
T('muszer', async (page, base, t) => {
  if (!needs(t, OCR, 'műszer')) return;
  await runCard(page, 'muszer');
  const r = await card(page, 'muszer', async (d) => { d.rect = [0.03, 0.66, 0.35, 0.81]; await d.read(); await d.add(); return (await d.rows()).map((x) => ({ v: x.value, u: x.unit })); });
  check(r.length === 1 && r[0].v === 12345 && r[0].u === 'Ω', `műszer: the value went to the measurement log (${JSON.stringify(r)})`);
});
T('cimke', async (page) => {
  await openCard(page, 'cimke');
  const r = await card(page, 'cimke', async (d) => { d.name.value = 'Főelosztó'; d.place.value = 'pince'; const a = await d.make(); await d.onCode('VRG:ESZKOZ:' + a.code); return { code: a.code, sheet: d.sheet.textContent, svg: !!d.listEl.querySelector('svg') }; });
  check(r.svg && /Főelosztó/.test(r.sheet) && /pince/.test(r.sheet), `QR címke: label made (${r.code}), its code opens the data sheet`);
});
T('alkatresz', async (page, base, t) => {
  if (!needs(t, OCR, 'alkatrész')) return;
  await runCard(page, 'alkatresz');
  const p = await card(page, 'alkatresz', async (d) => { d.rect = [0.58, 0.45, 0.97, 0.92]; await d.read(); return d.found.map((x) => x.code); });
  check(p.includes('C16') && p.includes('B10'), `alkatrész: breakers from the label (${p.join(', ')})`);
});
T('szovegmos', async (page, base, t) => {
  if (!needs(t, OCR, 'szöveg elmosása')) return;
  await runCard(page, 'szovegmos');
  await shoot(page);
  const n = await until(page, () => window.KC.defs.get('szovegmos').lastN, null, 90000).catch(() => 0);
  check(n >= 2, `szöveg elmosása: ${n} numbers blurred on the copy`);
});
T('qrkuld', async (page) => {
  if (!(await page.evaluate(() => window.KC.photos((p) => !p.of && !p.png).then((r) => r.length)))) { await runCard(page, 'foto'); await shoot(page); await page.waitForTimeout(300); }
  const r = await page.evaluate(async () => {
    const d = window.KC.defs.get('qrkuld'); window.KC.open('qrkuld', true);
    const ph = await KC.photos((p) => !p.of && !p.png), rec = ph[ph.length - 1], fr = await d.frames(rec);
    d.got = new Map(); let out = null;
    for (const f of fr.slice().reverse()) out = (await d.feed(f)) || out;           // any order
    const q = await KC.qr(), e = q.qrEncode(fr[0], { ecc: 'L', border: 3 }), c = document.createElement('canvas'), s = 5;
    c.width = c.height = e.w * s; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
    for (let y = 0; y < e.n; y++) for (let x = 0; x < e.n; x++) if (e.get(x, y)) g.fillRect((x + e.border) * s, (y + e.border) * s, s, s);
    const dec = await KC.codes.detect(c);
    return { n: fr.length, ok: !!out, bytes: out && out.bytes, round: !!dec.length && dec[0].text === fr[0], version: e.version };
  });
  check(r.ok && r.n > 1, `QR-sorozat: ${r.n} QR frames back into one picture (${r.bytes} B)`);
  check(r.round, `QR-sorozat: one frame through the encoder and the code reader (version ${r.version})`);
});
T('targy', async (page, base, t) => {
  if (!needs(t, 'kamera/vendor/models/efficientdet_lite0.tflite', 'tárgyfelismerés')) return;
  await runCard(page, 'targy');
  await waitOut(page, 'targy', /tárgy|Nincs/, 30000);
  check(true, 'tárgyfelismerés: the detector runs on the picture (' + (await outText(page, 'targy')).slice(0, 50) + ')');
});
T('osztaly', async (page, base, t) => {
  if (!needs(t, 'kamera/vendor/models/efficientnet_lite0_int8.tflite', 'osztályozás')) return;
  await runCard(page, 'osztaly');
  const c = await card(page, 'osztaly', (d) => d.run().map((x) => x.categoryName));
  check(c.length >= 3, 'osztályozás: top labels ' + c.slice(0, 3).join(', '));
});
T('dok', async (page) => {
  await runCard(page, 'dok');
  const r = await card(page, 'dok', async (d) => { const rec = await d.shoot(); if (!rec) return null; const img = await KC.imgOf(rec), c = KC.grab(200, img), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < px.length; i += 4) s += px[i + 1]; return { w: rec.w, h: rec.h, mean: s / (px.length / 4) }; });
  check(!!r && Math.abs(r.w / r.h - 340 / 300) < 0.15 && r.mean > 180, `dokumentum: the sheet found, straightened, flattened (${r && r.w}×${r && r.h}, mean ${r && Math.round(r.mean)})`);
  await shot(page, '11-dok');
});
T('vizszint', async (page) => {
  await runCard(page, 'vizszint');
  await orient(page, 0, 80, 10);
  await waitOut(page, 'vizszint', /°/, 5000);
  check(/nem vízszintes/.test(await outText(page, 'vizszint')), 'vízszintező: the tilt from orientation events');
  await orient(page, 0, 90, 0);
  await waitOut(page, 'vizszint', /✓ vízszintes/, 5000);
  check(true, 'vízszintező: level when upright');
});
T('irany', async (page) => {
  await runCard(page, 'irany');
  await orient(page, 90, 90, 0);
  await waitOut(page, 'irany', /270°/, 5000);
  check(true, 'irány: heading 270° from an absolute orientation event');
});
T('kartya', async (page) => {
  await runCard(page, 'kartya');
  const m = await until(page, () => { const f = window.KC.defs.get('kartya').found; return f && f.length && f[0].mm; }, null, 15000);
  check(m === 60, 'VRG kártya: the 60 mm card found live');
});
T('sik', async (page) => {
  await runCard(page, 'sik');
  await until(page, () => !!window.KC.defs.get('sik').ref, null, 15000);
  const r = await card(page, 'sik', (d) => {
    const P = d.ref.pts.map(([u, v]) => [u * 960, v * 720]), side = [0, 1, 2, 3].reduce((s, i) => s + Math.hypot(P[(i + 1) % 4][0] - P[i][0], P[(i + 1) % 4][1] - P[i][1]), 0) / 4;
    return { mm: d.dist([30 / 960, 145 / 720], [260 / 960, 145 / 720]), want: 230 * 60 / side };
  });
  check(Math.abs(r.mm - r.want) / r.want < 0.04, `síkmérés: the QR card's width ${Math.round(r.mm)} mm (from pixels ${Math.round(r.want)} mm)`);
  await card(page, 'sik', (d) => { d.pts = [[30 / 960, 145 / 720], [260 / 960, 145 / 720]]; d.show(); });
  await shot(page, '12-sik');
});
T('magassag', async (page) => {
  await runCard(page, 'magassag');
  await orient(page, 0, 60, 0); await page.waitForTimeout(50);
  const d = await card(page, 'magassag', (c) => c.base());
  await orient(page, 0, 100, 0); await page.waitForTimeout(50);
  const hh = await card(page, 'magassag', (c) => c.top());
  check(Math.abs(d - 2.598) < 0.02 && Math.abs(hh - 1.958) < 0.02, `magasság: ${d && d.toFixed(2)} m away, ${hh && hh.toFixed(2)} m high (want 2.60 / 1.96)`);
});
T('egyenes', async (page) => {
  await openCard(page, 'egyenes');
  await until(page, () => !!window.KC.defs.get('egyenes').img, null, 10000);
  const r = await card(page, 'egyenes', async (d) => { d.ang.value = '5'; d.ang.oninput(); const o = await d.save(); return { a: o.straighten, w: o.w, w0: d.rec.w }; });
  check(r.a === 5 && r.w < r.w0, `egyenesítés: 5° turned, edges cut (${r.w0} → ${r.w} px)`);
});
T('korkep', async (page) => {
  await runCard(page, 'korkep');
  await orient(page, 0, 90, 0); await page.waitForTimeout(50);
  await card(page, 'korkep', (d) => d.shoot());
  await orient(page, 315, 90, 0); await page.waitForTimeout(300);
  const st = await page.textContent('#pillSub');
  await card(page, 'korkep', (d) => d.shoot());
  const ph = await page.evaluate(() => window.KC.photos((p) => p.pano === window.KC.defs.get('korkep').sid).then((r) => r.map((p) => [p.k, p.heading, p.target])));
  check(ph.length === 2 && ph[1][1] === 45 && ph[1][2] === 45 && /✓/.test(st), `körkép: 2 shots, the second at the 45° target (${JSON.stringify(ph)}, "${st}")`);
});
T('nap', async (page) => {
  await runCard(page, 'nap');
  await orient(page, 180, 100, 0);
  const el = await card(page, 'nap', (d) => d.noonEl);
  check(el > 18 && el < 67, `napút: noon elevation in Budapest ${el.toFixed(1)}°`);
  // a fixed day against the almanac: Budapest, 2026-12-17, sunrise 07:26, sunset 15:54 CET (±3 min)
  const rs = await page.evaluate(() => { const d = window.KC.sunDay(Date.UTC(2026, 11, 17, 12), 47.4979, 19.0402), m = (t) => Math.round(((t / 60000 + 60) % 1440 + 1440) % 1440); return [m(d.rise), m(d.set)]; });
  check(Math.abs(rs[0] - (7 * 60 + 26)) <= 3 && Math.abs(rs[1] - (15 * 60 + 54)) <= 3, `napút: sunrise / sunset ${Math.floor(rs[0] / 60)}:${String(rs[0] % 60).padStart(2, '0')} / ${Math.floor(rs[1] / 60)}:${String(rs[1] % 60).padStart(2, '0')} CET (almanac 7:26 / 15:54)`);
  await shot(page, '13-nap');
});
T('atfedes', async (page) => {
  await runCard(page, 'atfedes');
  await card(page, 'atfedes', (d) => d.shoot());
  const s = await until(page, () => window.KC.defs.get('atfedes').ov && window.KC.defs.get('atfedes').ov.share, null, 5000);
  check(s > 0.95, `átfedés: a still scene overlaps ${Math.round(s * 100)}%`);
});
T('terv', async (page) => {
  await openCard(page, 'terv');
  await page.waitForTimeout(300);
  const n = await card(page, 'terv', async (d) => { await d.pin(0.3, 0.4); return (await d.pins()).length; });
  check(n === 1, 'terv: a photo pinned on the sample plan');
});
T('szin', async (page) => {
  await runCard(page, 'szin');
  const w = await card(page, 'szin', (d) => [d.sample(0.135, 0.9).wire, d.sample(0.0625, 0.9).wire, d.sample(0.208, 0.9).wire, d.sample(0.281, 0.9).wire]);
  check(w[0] === 'kék' && w[1] === 'barna' && w[2] === 'zöld-sárga' && w[3] === 'fekete', `színminta: wire colours ${w.join(', ')}`);
  await shot(page, '14-szin');
});
T('hiszto', async (page) => {
  await runCard(page, 'hiszto');
  const s = await until(page, () => window.KC.defs.get('hiszto').stats, null, 5000);
  check(s.mean > 50 && s.mean < 230, `hisztogram: mean ${Math.round(s.mean)}, clipped ${(s.hi * 100).toFixed(1)}%`);
});
T('elesseg', async (page) => {
  await runCard(page, 'elesseg');
  const s = await until(page, () => window.KC.defs.get('elesseg').s && window.KC.defs.get('elesseg').s.score, null, 5000);
  check(s > 10, `élesség: Laplacian variance ${Math.round(s)}`);
});
T('vizsgalat', async (page) => {
  await runCard(page, 'vizsgalat');
  const r = await card(page, 'vizsgalat', async (d) => { await d.setZoom(2); return { opt: !!d.opt, tf: KC.$('vid').style.transform, z: KC.cam.settings().zoom }; });
  check(r.opt ? r.z === 2 : /scale\(2\)/.test(r.tf), `vizsgálat: ${r.opt ? 'optical' : 'digital'} zoom 2×`);
});
T('gesztus', async (page) => {
  await openCard(page, 'gesztus');
  await page.check('[data-card="gesztus"] .ctl input[type=checkbox]');
  await runCard(page, 'gesztus');
  const n = await until(page, () => window.KC.defs.get('gesztus').count, null, 12000);
  check(n >= 1, 'gesztus: an open palm held 1 s → countdown → photo (demo hand)');
});
T('sorozat', async (page) => {
  await runCard(page, 'sorozat');
  await shoot(page); await page.waitForTimeout(200); await shoot(page); await page.waitForTimeout(200);
  const n = await card(page, 'sorozat', async (d) => { d.close(); await d.again(); return (await KC.photos((p) => p.series === d.closed)).length; });
  check(n === 3, 'sorozat: 2 shots, ✓, + once more = 3 in the series');
});
T('video', async (page) => {
  await runCard(page, 'video');
  await card(page, 'video', (d) => d.rec());
  await page.waitForTimeout(1600);
  const v = await card(page, 'video', (d) => d.end().then((x) => x && { bytes: x.bytes, audio: x.audio, mime: x.mime, ms: x.ms }));
  check(v && v.bytes > 1000 && v.audio, `séta videó: ${v && (v.ms / 1000).toFixed(1)} s, ${v && v.bytes} B, ${v && v.mime}, with sound`);
});
T('galeria', async (page) => {
  await openCard(page, 'galeria');
  const g = await until(page, () => window.KC.defs.get('galeria').groups, null, 10000);
  check(g >= 3, `galéria: ${g} groups by day and purpose`);
});
T('kiad', async (page) => {
  await openCard(page, 'kiad');
  const [dl] = await Promise.all([page.waitForEvent('download'), card(page, 'kiad', (d) => d.zip().then((m) => m.files.length))]);
  const z = fs.readFileSync(await dl.path());
  check(z.includes('vrg-kamera-export') && z.includes('"gps": false') && !z.includes('"lat"') && z.includes('"sha256"'), `kiadás: ZIP ${(z.length / 1024).toFixed(0)} kB, manifest with SHA-256, no coordinates`);
});
T('jegyzet', async (page) => {
  await openCard(page, 'jegyzet');
  await until(page, () => !!window.KC.defs.get('jegyzet').rec, null, 10000);
  const f = await card(page, 'jegyzet', async (d) => { d.note.value = 'veszély: laza bekötés'; const r = await d.save(); return r.flag; });
  check(f && f.includes('veszély'), 'jegyzet: the watched word flags the photo');
});
T('lencse', async (page) => {
  await runCard(page, 'lencse');
  const n = await card(page, 'lencse', (d) => d.devs.length);
  check(n >= 1, `lencse: ${n} camera(s) listed`);
});
T('zar', async (page) => {
  await runCard(page, 'zar');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('Enter');
  const n = await until(page, () => window.KC.defs.get('zar').n, null, 5000);
  check(n === 1, 'távkioldó: the Enter key took a photo');
  await card(page, 'zar', (d) => d.lock(true));
  const box = await page.locator('#lockLayer').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.waitForTimeout(1150); await page.mouse.up();
  check(await page.evaluate(() => document.getElementById('lockLayer').hidden), 'érintészár: locked, opened by a 1 s press');
});
T('tukor', async (page) => {
  await runCard(page, 'tukor');
  const r = await page.evaluate(() => { const f = document.getElementById('frame'); return { fill: f.classList.contains('fill'), pad: f.style.padding, mir: document.getElementById('vid').classList.contains('mirror') }; });
  check(r.fill && r.pad === '60px' && r.mir, 'tükör: the front camera mirrored, with the fill light');
});
T('exif', async (page) => {
  await openCard(page, 'exif');
  const jpg = Buffer.from((await page.evaluate(() => window.KC.grab(320).toDataURL('image/jpeg', 0.8))).split(',')[1], 'base64');
  await page.setInputFiles('[data-card="exif"] .ctl input[type=file]', { name: 'telefon.jpg', mimeType: 'image/jpeg', buffer: exifJpeg(jpg) });
  const r = await until(page, () => { const x = window.KC.defs.get('exif').res; return x && { gps: x.ex.gps, lat: x.ex.tags.lat, lon: x.ex.tags.lon, make: x.ex.tags.make, gps2: x.ex2.gps, exif2: x.ex2.exif }; }, null, 10000);
  check(r.gps && Math.abs(r.lat - 47.4979) < 1e-4 && Math.abs(r.lon - 19.0402) < 1e-4 && r.make === 'VRGTest', `EXIF: read Make and GPS (${r.lat && r.lat.toFixed(4)}, ${r.lon && r.lon.toFixed(4)})`);
  check(!r.gps2 && !r.exif2, 'EXIF: the cleaned copy has none');
});
T('app', async (page) => {
  await openCard(page, 'app');
  const jpg = Buffer.from((await page.evaluate(() => window.KC.grab(320).toDataURL('image/jpeg', 0.8))).split(',')[1], 'base64');
  await page.setInputFiles('[data-card="app"] .ctl input[type=file]', { name: 'kamera-app.jpg', mimeType: 'image/jpeg', buffer: exifJpeg(jpg) });
  const r = await until(page, () => window.KC.photos((p) => p.card === 'app').then((x) => x.length && { n: x.length, gps: x[x.length - 1].exifGps }), null, 10000);
  check(r.n >= 1 && r.gps === true, 'kamera-app: the picked photo imported, its GPS noted');
});
T('hash', async (page) => {
  await openCard(page, 'hash');
  const r = await card(page, 'hash', async (d) => { const m = await d.make(); const v = await d.verify(); return { n: m.files.length, v }; });
  check(r.n >= 3 && r.v.ok === r.n && r.v.bad === 0, `SHA-256 jegyzék: ${r.n} files, all verified`);
});
T('kivag', async (page, base, t) => {
  if (!needs(t, 'kamera/vendor/models/magic_touch.tflite', 'kivágás')) return;
  await runCard(page, 'kivag');
  const r = await card(page, 'kivag', async (d) => { await d.pointer('down', 0.78, 0.2); if (!d.seg) return { frac: 0 }; const rec = await d.save(); return { frac: d.seg.frac, png: rec && rec.png, w: rec && rec.w }; });
  check(r.frac > 0.01 && r.png, `kivágás: the plate's outline (${(r.frac * 100).toFixed(1)}% of the picture) cut out as PNG (${r.w} px)`);
  await shot(page, '15-kivag');
});
T('emberek', async (page, base, t) => {
  if (!needs(t, 'kamera/vendor/models/selfie_segmenter.tflite', 'ember-elmosás')) return;
  await runCard(page, 'emberek');
  await page.waitForTimeout(800);
  await card(page, 'emberek', (d) => d.shoot().then(() => 0));
  check(/Másolat mentve/.test(await outText(page, 'emberek')), 'ember-elmosás: the segmenter runs, the copy is saved');
});
T('alair', async (page) => {
  await openCard(page, 'alair');
  const pad = page.locator('[data-card="alair"] .view canvas');
  await pad.scrollIntoViewIfNeeded(); await page.waitForTimeout(200);
  const b = await pad.boundingBox();
  await page.mouse.move(b.x + 20, b.y + b.height * 0.6); await page.mouse.down(); await page.mouse.move(b.x + b.width * 0.4, b.y + b.height * 0.3, { steps: 8 }); await page.mouse.move(b.x + b.width * 0.8, b.y + b.height * 0.7, { steps: 8 }); await page.mouse.up();
  const n = await card(page, 'alair', (d) => d.save().then((s) => s && s.png.length));
  check(n > 1000, 'aláírás: drawn and saved (it ends the photo report)');
});
T('diktal', async (page) => {
  await openCard(page, 'diktal');
  await card(page, 'diktal', (d) => d.rec());
  await page.waitForTimeout(1100);
  const r = await card(page, 'diktal', (d) => d.end().then((x) => x && { ms: x.voiceMs, size: x.voice.size }));
  check(r && r.size > 0, `hangjegyzet: ${r && (r.ms / 1000).toFixed(1)} s on the latest photo`);
});
T('kar', async (page, base, t) => {
  if (!needs(t, 'kamera/vendor/models/pose_landmarker_lite.task', 'kar')) return;
  await runCard(page, 'kar');
  await waitOut(page, 'kar', /ember/i, 30000);
  check(true, 'kar: the pose model runs (no one in the scene)');
});
T('kesztyu', async (page, base, t) => {
  if (!t.has('kezjel/mp/mp.json')) return skip('kesztyűteszt: no kezjel/mp');
  await runCard(page, 'kesztyu');
  await card(page, 'kesztyu', (d) => { d.secs = 1; d.measure('csupasz'); });
  const r = await until(page, () => window.KC.defs.get('kesztyu').res.csupasz, null, 8000);
  check(r.n > 3 && r.rate === 0, `kesztyűteszt: ${r.n} frames measured, no hand in the scene (0%)`);
});
T('idozito', async (page) => {
  await runCard(page, 'idozito');
  await card(page, 'idozito', (d) => { d.dly.value = '1'; d.self(); });
  const n = await until(page, () => window.KC.photos((p) => p.cap === 'önkioldó').then((r) => r.length), null, 5000);
  check(n === 1, 'önkioldó: a photo after the countdown');
});
T('kockak', async (page) => {
  await runCard(page, 'kockak');
  const r = await card(page, 'kockak', (d) => { d.dur.value = '1'; return d.live().then((x) => x.map((p) => p.sharp)); });
  check(r.length === 3 && r[0] >= r[2], `éles kockák: the 3 sharpest frames kept (${r.join(', ')})`);
});
T('duplak', async (page) => {
  await openCard(page, 'duplak');
  const r = await card(page, 'duplak', (d) => d.find());
  check(r.groups >= 1 && r.extra >= 1, `ismétlődők: ${r.groups} groups, ${r.extra} to drop`);
});
T('arc3d', async (page, base, t) => {
  if (!t.has('kezjel/mp/mp.json')) return skip('archáló: no kezjel/mp');
  await runCard(page, 'arc3d');
  await waitOut(page, 'arc3d', /arcok/, 30000);
  check(true, 'archáló: the face mesh model runs on the front camera');
});
T('kettos', async (page) => {
  await openCard(page, 'kettos');
  const r = await card(page, 'kettos', (d) => d.test());
  check(r && r.live >= 1 && /egyszerre élő/.test(await outText(page, 'kettos')), `két kamera: ${r.live} / 2 live (fake device: ${r.same ? 'the same camera twice' : 'two'})`);
  await card(page, 'kettos', (d) => d.halt());
});
T('kezjel', async (page, base, t) => {
  await openCard(page, 'kezjel');
  const href = await page.getAttribute('[data-card="kezjel"] a[href*="teszter"]', 'href');
  check(href === '../kezjel/teszter.html', 'Kézjel: the link to the Kézjel tester');
  if (t.has('kezjel/mp/mp.json')) { await page.click('[data-card="kezjel"] .ctl button'); await waitOut(page, 'kezjel', /kész|Hiba|bad/, 60000); check(/kész/.test(await outText(page, 'kezjel')), 'Kézjel: the hub loads the same hand tracker'); }
});

/** Offline, for real: the test server is shut down, the hub reloads from its service worker, and cards whose engines
 *  were used once (the code reader, OCR, the hand tracker) run from the cache. */
async function offlineCheck(page) {
  const ctl = await page.evaluate(() => navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller));
  await new Promise((r) => { server.close(r); server.closeAllConnections(); });
  await page.reload();
  await page.waitForSelector('.kc', { timeout: 20000 });
  const n = await page.$$eval('.kc', (els) => els.length), want = await page.evaluate(() => window.KC.defs.size);
  check(ctl && n === want && n > 60, `offline: the hub opens with the server gone (${n} cards from the service worker)`);
  await runCard(page, 'kod');
  check(await until(page, () => window.KC.defs.get('kod').seen.size >= 2, null, 20000).then(() => true, () => false), 'offline: the code reader (ZXing) runs from the cache');
  await page.evaluate(() => window.KC.stopCard());
  if (has(null, OCR)) {
    await runCard(page, 'tabla');
    const txt = await card(page, 'tabla', (d) => { d.rect = [0.58, 0.04, 0.97, 0.38]; return d.read().then(() => d.out.textContent); }).catch((e) => 'ERR ' + e.message);
    check(/230V/.test(txt), 'offline: OCR (Tesseract, Hungarian + English) runs from the cache (' + txt.replace(/\s+/g, ' ').slice(0, 50) + ')');
    await page.evaluate(() => window.KC.stopCard());
  }
  if (has(null, 'kezjel/mp/mp.json')) {
    const ok = await page.evaluate(() => window.KC.hands.load('hl').then(() => true, (e) => 'ERR ' + e.message));
    check(ok === true, 'offline: the Kézjel hand tracker loads from the cache' + (ok === true ? '' : ` (${ok})`));
  }
}

async function kezjelSmoke(browser, base) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, permissions: ['camera', 'microphone'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + 'kezjel/teszter.html');
  check(await page.$('#bar a[href="../kamera/teszter.html"]') !== null, 'Kézjel tester: links to the Kamera teszter');
  await page.click('[data-go="camera"]');
  if (!has(base, 'kezjel/mp/mp.json')) skip('Kézjel smoke: no kezjel/mp (run Mobile/gesture/fetch-mp.js)');
  else {
    const st = await page.waitForFunction(() => /fut|hiba/.test(document.getElementById('trkList').innerText), null, { timeout: 60000 }).then(() => page.textContent('#trkList')).catch(() => '');
    check(/fut/.test(st), 'Kézjel tester: the hand tracker runs through hands.js (' + (st.match(/fut[^\n]*|hiba[^\n]*/) || ['?'])[0] + ')');
  }
  check(!errors.length, 'Kézjel tester: no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

async function main() {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  // 1. the scene → the fake camera clip
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kamera-test-'));
  const clip = path.join(tmp, 'scene.y4m');
  {
    const b = await chromium.launch();
    const p = await b.newPage();
    const rgba = Buffer.from(await drawScene(p, base), 'base64');
    fs.writeFileSync(clip, y4m(rgba, 3));
    await b.close();
  }
  console.log(`scene: ${W}x${H}, EAN ${EAN}, QR "${QR_TEXT}"`);
  // 2. the hub on that camera
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${clip}`] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    // the motion sensors too: new Chromium asks for them (DeviceOrientationEvent.requestPermission), as iOS does
    permissions: ['camera', 'microphone', 'geolocation', 'accelerometer', 'gyroscope', 'magnetometer'], geolocation: { latitude: 47.4979, longitude: 19.0402, accuracy: 12 }, locale: 'hu-HU' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // MediaPipe's WASM prints its INFO / warning lines through console.error: only real errors count
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|favicon|^INFO:|^W\d{4} |XNNPACK|OpenGL error checking is disabled|Estimating resolution as/.test(m.text())) errors.push(m.text()); });
  await page.goto(base + 'kamera/teszter.html');
  await page.waitForSelector('.kc');
  const tctx = { base, EAN, QR_TEXT, has: (rel) => has(base, rel) };
  for (const [name, fn] of CHECKS) {
    if (ONLY && !ONLY.split(',').includes(name)) continue;
    try { await fn(page, base, tctx); } catch (e) { check(false, `${name}: ${String(e.message || e).split('\n')[0]}`); }
    await page.evaluate(() => window.KC.stopCard()).catch(() => {});
  }
  check(!errors.length, 'hub: no console errors' + (errors.length ? ': ' + [...new Set(errors)].slice(0, 6).join(' | ') : ''));
  await kezjelSmoke(browser, base);
  if (!ONLY || ONLY.split(',').includes('offline-real')) {
    try { await offlineCheck(page); } catch (e) { check(false, 'offline: ' + String(e.message || e).split('\n')[0]); }
  }
  await browser.close();
  if (server.listening) server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fails ? `kamera: ${fails} failed, ${skips} skipped` : `kamera: all passed${skips ? `, ${skips} skipped` : ''}`);
  process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
