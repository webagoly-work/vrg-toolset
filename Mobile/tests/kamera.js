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
const runCard = async (page, id) => { await openCard(page, id); await page.evaluate((id) => window.KC.run(id), id); await page.waitForFunction((id) => window.KC.active && window.KC.active.id === id, id); };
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

async function kezjelSmoke(browser, base) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, permissions: ['camera', 'microphone'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + 'kezjel/teszter.html');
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
    permissions: ['camera', 'microphone', 'geolocation'], geolocation: { latitude: 47.4979, longitude: 19.0402, accuracy: 12 }, locale: 'hu-HU' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|favicon/.test(m.text())) errors.push(m.text()); });
  await page.goto(base + 'kamera/teszter.html');
  await page.waitForSelector('.kc');
  const tctx = { base, EAN, QR_TEXT, has: (rel) => has(base, rel) };
  for (const [name, fn] of CHECKS) {
    if (ONLY && !name.includes(ONLY)) continue;
    try { await fn(page, base, tctx); } catch (e) { check(false, `${name}: ${String(e.message || e).split('\n')[0]}`); }
    await page.evaluate(() => window.KC.stopCard()).catch(() => {});
  }
  check(!errors.length, 'hub: no console errors' + (errors.length ? ': ' + [...new Set(errors)].slice(0, 6).join(' | ') : ''));
  await kezjelSmoke(browser, base);
  await browser.close();
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fails ? `kamera: ${fails} failed, ${skips} skipped` : `kamera: all passed${skips ? `, ${skips} skipped` : ''}`);
  process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
