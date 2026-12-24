// The developer view in a real browser (headless Chromium through Playwright; skipped when Playwright is not there).
//   node browser.test.mjs [folder-for-screenshots]     (about a minute; exit 1 when a check fails)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, REPO } from './build.mjs';
import { serve } from './serve.mjs';
import { unzip } from './test-zip.mjs';

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.log('skipped: Playwright is not installed here');
  process.exit(0);
}

let failed = 0;
const check = async (name, fn) => {
  try {
    await fn();
    console.log('ok    ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]);
  }
};
const CODE = '314159';
const shots = process.argv[2];
const out = mkdtempSync(join(tmpdir(), 'devview-site-'));
const features = JSON.parse(readFileSync(new URL('./features.json', import.meta.url), 'utf8')).features;
build(out, CODE, { features, ver: { v: 'dev-1', at: '2026-12-24', sha: 'aaaaaaa' } });
const site = await serve(out);
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: shots ? 2 : 1, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(e.message));
const outside = [];
page.on('request', (r) => !r.url().startsWith(site.url) && !r.url().startsWith('blob:') && !r.url().startsWith('data:') && outside.push(r.url()));
const type = async (digits) => {
  await page.click('#lock');
  await page.keyboard.type(digits, { delay: 20 });
};
const locked = () => page.evaluate(() => document.body.classList.contains('locked'));
const localStorage_seen = (kept) => JSON.parse(kept.slice(0, kept.indexOf('}{') + 1))['devview-seen'];

await page.goto(site.url + '?idle=6&poll=2&q=low');
await check('it opens as a void: black, no words, only the hex and six empty points', async () => {
  assert.equal(await locked(), true);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#lock')).backgroundColor), 'rgb(0, 0, 0)');
  assert.equal((await page.evaluate(() => document.body.innerText)).trim(), '');
  assert.equal(await page.locator('#mark .cell').count(), 6);
  assert.equal(await page.locator('#mark .cell.on').count(), 0);
  assert.equal(await page.evaluate(() => document.querySelector('#view').children.length), 0);
  // the picture itself: every corner pixel black
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 40, height: 40 } });
  assert.ok(png.length < 400, 'the corner of the lock screen is not plain');
});
await check('each digit lights one point and shows no number', async () => {
  await type('123');
  assert.equal(await page.locator('#mark .cell.on').count(), 3);
  assert.equal((await page.evaluate(() => document.body.innerText)).trim(), '');
  if (shots) await page.screenshot({ path: join(shots, 'devview-lock.png') });
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  assert.equal(await page.locator('#mark .cell.on').count(), 0);
});
await check('a wrong code opens nothing, turns the points red and makes the next try wait', async () => {
  await type('000000');
  await page.waitForSelector('#lock.no', { timeout: 20000 });
  assert.equal(await locked(), true);
  assert.equal(await page.evaluate(() => document.querySelector('#view').children.length), 0);
  await type(CODE); // too soon: inside the wait
  await page.waitForTimeout(300);
  assert.equal(await locked(), true);
  await page.waitForSelector('#lock:not(.wait)', { timeout: 5000 });
});
await check('the right code opens the view, with all six panels', async () => {
  await type(CODE);
  await page.waitForSelector('#view:not([hidden])', { timeout: 20000 });
  assert.equal(await locked(), false);
  assert.deepEqual(await page.$$eval('.panel', (p) => p.map((x) => x.id)), ['now', 'creations', 'window', 'experiments', 'history', 'terms']);
  assert.equal(await page.textContent('#build'), 'dev-1 · 2026-12-24 · aaaaaaa');
});
await check('every panel wears the Hex suit: the tokens, the chamfer, the capsule, the caps, the one live colour', async () => {
  await page.evaluate(() => document.fonts.ready);
  const s = await page.evaluate(() => {
    const cs = (sel) => getComputedStyle(document.querySelector(sel));
    return {
      bg: cs('body').backgroundColor,
      panels: [...document.querySelectorAll('.panel')].map((p) => [getComputedStyle(p).backgroundColor, getComputedStyle(p).clipPath.startsWith('polygon'), getComputedStyle(p).borderRadius]),
      button: [cs('#lockbtn').clipPath.startsWith('polygon'), cs('#lockbtn').textTransform, cs('#lockbtn').fontFamily],
      go: cs('#open-pet').backgroundColor,
      title: [cs('h1').textTransform, cs('h1').fontFamily],
      heads: [...document.querySelectorAll('.panel > h2')].map((h) => getComputedStyle(h).textTransform),
      data: cs('#build').fontFamily,
      live: cs('.live').color,
    };
  });
  // the vendored fonts must be there to load (a machine that has the real ones installed never asks for them)
  s.fontsLoaded = await page.evaluate(async () => {
    const got = [];
    for (const f of ['VK Barlow Condensed', 'VK JetBrains Mono', 'VK Inter']) if ((await document.fonts.load((f === 'VK Barlow Condensed' ? '600 ' : '') + '14px "' + f + '"', 'Aő')).length === 2) got.push(f);
    return got;
  });
  assert.equal(s.bg, 'rgb(4, 4, 5)');
  for (const p of s.panels) assert.deepEqual(p, ['rgb(11, 11, 13)', true, '0px']);
  assert.deepEqual(s.button.slice(0, 2), [true, 'uppercase']);
  assert.match(s.button[2], /Barlow Condensed/);
  assert.equal(s.go, 'rgb(126, 211, 223)');
  assert.equal(s.title[0], 'uppercase');
  assert.ok(s.heads.every((t) => t === 'uppercase'));
  assert.match(s.data, /JetBrains Mono/);
  assert.equal(s.live, 'rgb(126, 211, 223)');
  assert.deepEqual(s.fontsLoaded, ['VK Barlow Condensed', 'VK JetBrains Mono', 'VK Inter'], 'a vendored font did not load');
});
await check('Now lists every feature; the filter narrows it', async () => {
  assert.equal(await page.locator('#features > li').count(), features.length);
  await page.click('#now button:has-text("Lab")');
  assert.equal(await page.locator('#features > li').count(), features.filter((f) => f.creation === 'lab').length);
  await page.click('#now button:has-text("All")');
});
await check('Terms shows the whole list and finds by word', async () => {
  const all = await page.locator('#termlist > div').count();
  assert.ok(all >= 90);
  await page.fill('#terms input', 'lenia');
  assert.equal(await page.locator('#termlist > div').count(), 3);
  await page.fill('#terms input', '');
  assert.equal(await page.locator('#termlist > div').count(), all);
});
await check('the lab window runs the lab’s own modules: every world steps and draws; wound and cut answer', async () => {
  for (const world of ['spots', 'turning', 'taxed', 'trail']) {
    await page.click(`#window button[data-world="${world}"]`);
    await page.waitForFunction(() => Number(document.querySelector('#r-step').textContent) > 60, null, { timeout: 20000 });
    const lit = await page.evaluate(() => {
      const c = document.querySelector('#stage');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 60) n++;
      return n;
    });
    assert.ok(lit > 50, world + ' drew nothing');
    await page.click('#wound');
    assert.equal(await page.locator('#cut').isDisabled(), world === 'turning' || world === 'trail', world);
  }
  await page.click('#window button[data-world="taxed"]');
  await page.waitForFunction(() => Number(document.querySelector('#r-step').textContent) > 30);
  await page.click('#cut');
  assert.equal(await page.locator('#cut').isDisabled(), true);
  if (shots) {
    await page.click('#window button[data-world="spots"]');
    await page.waitForFunction(() => Number(document.querySelector('#r-step').textContent) > 2500, null, { timeout: 30000 });
    await page.mouse.move(5, 5);
    await page.screenshot({ path: join(shots, 'devview-open.png') });
  }
});
await check('the three downloads arrive whole: the pet, the lab, the duo', async () => {
  const get = async (id) => {
    await page.mouse.move(3, 3);
    const [d] = await Promise.all([page.waitForEvent('download'), page.click(id)]);
    return { name: d.suggestedFilename(), data: readFileSync(await d.path()) };
  };
  const pet = await get('#get-pet');
  assert.equal(pet.name, 'sand-pet.html');
  assert.deepEqual(pet.data, readFileSync(join(REPO, 'SandPet/sand-pet.html')));
  const lab = await get('#get-lab');
  assert.equal(lab.name, 'sand-pet-lab.zip');
  assert.ok(unzip(lab.data).some((e) => e.name === 'sand-pet-lab/x4/RESULTS.md'));
  const duo = await get('#get-duo');
  assert.equal(duo.name, 'sand-pet-duo.zip');
  const names = unzip(duo.data).map((e) => e.name);
  assert.ok(names.includes('sand-pet/sand-pet.html') && names.includes('sand-pet-lab/check.mjs'));
});
await check('Open shows the pet itself, running, and Close puts it away', async () => {
  await page.click('#open-pet');
  const frame = page.frameLocator('#petview iframe');
  await frame.locator('canvas').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  await page.mouse.move(8, 8);
  await page.click('#petview button');
  assert.equal(await page.locator('#petview').count(), 0);
});
await check('3D view: opens on the arctic fox, draws a lit scene, runs the lab’s worlds, and closes with Escape', async () => {
  await page.mouse.move(9, 9);
  await page.click('#go3d');
  await page.waitForFunction(() => window.__view3d && window.__view3d.stats.frames > 3, null, { timeout: 60000 });
  const v = await page.evaluate(() => ({ form: window.__view3d.form, q: window.__view3d.quality, live: window.__view3d.liveBed, labels: document.querySelectorAll('#view3d .lab').length, read: document.querySelector('#v3-read').textContent }));
  assert.equal(v.form, 'Arctic fox');
  assert.equal(v.q, 'low');
  assert.equal(v.labels, 6);
  // the picture is not empty: the middle of the screen holds far more than a flat colour would
  const mid = await page.screenshot({ clip: { x: 440, y: 250, width: 400, height: 400 } });
  assert.ok(mid.length > 25000, 'the middle of the 3D view looks empty (' + mid.length + ' bytes)');
  if (shots) await page.screenshot({ path: join(shots, 'devview-3d.png') });
  const before = await page.evaluate(() => window.__view3d.stats.frames);
  await page.mouse.move(700, 450);
  await page.mouse.down();
  await page.mouse.move(820, 430, { steps: 4 });
  await page.mouse.up();
  await page.click('#v3-q');
  assert.equal(await page.evaluate(() => window.__view3d.quality), 'mid');
  await page.waitForFunction((b) => window.__view3d.stats.frames > b + 2, before, { timeout: 60000 });
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#view3d').count(), 0);
  assert.equal(await page.evaluate(() => 'view3d' in window && window.__view3d !== undefined && document.querySelector('#view3d') !== null), false);
});
await check('3D view: locking the page takes it away too', async () => {
  await page.mouse.move(9, 9);
  await page.click('#go3d');
  await page.waitForFunction(() => document.querySelector('#view3d canvas') && window.__view3d && window.__view3d.stats.frames > 1, null, { timeout: 60000 });
  await page.evaluate(() => document.querySelector('#lockbtn').click());
  assert.equal(await locked(), true);
  assert.equal(await page.locator('#view3d').count(), 0);
  assert.equal(await page.evaluate(() => window.__view3d), undefined);
  await type(CODE);
  await page.waitForSelector('#view:not([hidden])', { timeout: 20000 });
});
await check('live: a newer build arrives by itself, and a feature that became active is marked new', async () => {
  const next = features.map((f) => (f.id === 'lab-transport' ? { ...f, state: 'active', since: '2026-12-25' } : f));
  build(out, CODE, { features: next, ver: { v: 'dev-2', at: '2026-12-25', sha: 'bbbbbbb' } });
  // keep a hand on the page while it waits, so the idle lock does not fire first
  for (let i = 0; i < 12 && (await page.textContent('#build')) !== 'dev-2 · 2026-12-25 · bbbbbbb'; i++) {
    await page.mouse.move(10 + i, 10);
    await page.waitForTimeout(500);
  }
  assert.equal(await page.textContent('#build'), 'dev-2 · 2026-12-25 · bbbbbbb');
  assert.equal(await page.locator('#features > li.new').count(), 1);
  assert.equal(await page.getAttribute('#features > li.new', 'data-id'), 'lab-transport');
  assert.ok((await page.locator('.toast').allTextContents()).some((t) => /new: transport/i.test(t)));
});
await check('the Lock button empties the page at once', async () => {
  await page.mouse.move(6, 6);
  await page.click('#lockbtn');
  assert.equal(await locked(), true);
  assert.equal(await page.evaluate(() => document.querySelector('#view').children.length + document.querySelector('#toasts').children.length), 0);
  assert.equal((await page.evaluate(() => document.body.innerText)).trim(), '');
});
await check('left alone, it locks itself: open, hands off for longer than the idle time, and it is a void again', async () => {
  await type(CODE);
  await page.waitForSelector('#view:not([hidden])', { timeout: 20000 });
  await page.waitForTimeout(3000);
  assert.equal(await locked(), false, 'it locked before the idle time was up');
  await page.waitForFunction(() => document.body.classList.contains('locked'), null, { timeout: 8000 });
  assert.equal(await page.evaluate(() => document.querySelector('#view').children.length), 0);
  assert.equal((await page.evaluate(() => document.body.innerText)).trim(), '');
  assert.equal(await page.title(), '\u2B21');
});
await check('a page that was locked keeps nothing: reload, and the code is asked again', async () => {
  await page.reload();
  assert.equal(await locked(), true);
  const kept = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
  assert.ok(!kept.includes('314159') && !/skeleton|Gray-Scott|pet-|lab-/i.test(kept), 'the page stored something it should not: ' + kept.slice(0, 80));
  assert.match(JSON.parse(localStorage_seen(kept))[0], /^[0-9a-f]{12}$/);
});
await check('no page error, and no request to any other site', () => {
  assert.deepEqual(errors, []);
  assert.deepEqual(outside, []);
});

await browser.close();
site.close();
rmSync(out, { recursive: true, force: true });
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
