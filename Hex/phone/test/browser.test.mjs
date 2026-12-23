// The shell in a real browser at 390 × 844, over the made-up host. Needs Playwright with Chromium; without it the test is skipped.
//   HEX_SHOT=<file.png> keeps a picture of the example feature.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { PHONE, build } from '../tools/build.mjs';
import { serve } from '../tools/serve.mjs';

let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* skipped */ }
const opt = { skip: !chromium && 'no Playwright here', timeout: 60000 };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-phone-browser-'));
let browser, site;
test.before(async () => {
  if (!chromium) return;
  build({ out: path.join(tmp, 'www'), extra: path.join(PHONE, 'test', 'features') });
  site = await serve({ root: path.join(tmp, 'www') });
  browser = await chromium.launch();
});
test.after(async () => { if (browser) await browser.close(); if (site) await site.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

// disk: a host that outlives the page, spoken to by the same messages as Android's
async function open(t, disk = null) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'hu-HU' });
  t.after(() => context.close());
  const page = await context.newPage(), faults = [], outside = [];
  page.on('pageerror', e => faults.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') faults.push(m.text()); });
  page.on('request', q => { if (!/^(data:|blob:|http:\/\/[a-z]+\.localhost:)/.test(q.url())) outside.push(q.url()); });
  if (disk) {
    await context.exposeFunction('testDisk', m => { if (m.do === 'write') disk.set(m.path, m.text); return { id: m.id, ok: true, value: m.do === 'read' ? disk.get(m.path) ?? null : null }; });
    await context.addInitScript(() => { if (location.hostname === 'shell.localhost') globalThis.hexHost = { postMessage(t) { testDisk(JSON.parse(t)).then(a => this.onmessage({ data: JSON.stringify(a) })); } }; });
  }
  await page.goto(`http://shell.localhost:${site.port}/`);
  await page.waitForSelector('html[data-ready]');
  const feature = id => page.frameLocator('#stage iframe[src*="//' + id + '."]');
  return { page, context, faults, outside, feature };
}
const NOTE = 'data/features/example/note.json';

test('opens on a feature, in the look, with Hungarian text and nothing asked from outside', opt, async t => {
  const { page, faults, outside, feature } = await open(t);
  const note = feature('example').locator('#note');
  await note.fill('Árvíztűrő tükörfúrógép: csütörtökön a jegyzet a telefonon is megmarad.');
  await feature('example').getByText('Mentve').waitFor();
  assert.equal(await page.textContent('#title'), 'Példa');
  const bg = l => l.evaluate(n => [getComputedStyle(n).backgroundColor, getComputedStyle(n).fontFamily]);
  assert.deepEqual(await bg(page.locator('body')), await bg(feature('example').locator('body')));
  assert.notEqual((await bg(page.locator('body')))[0], 'rgba(0, 0, 0, 0)');
  assert.equal(await feature('example').locator('html').getAttribute('data-hex-device'), 'phone');
  assert.ok(await page.evaluate(() => document.fonts.ready.then(f => [...f].some(x => x.status === 'loaded'))));
  if (process.env.HEX_SHOT) await page.screenshot({ path: process.env.HEX_SHOT });
  assert.deepEqual(faults, []); assert.deepEqual(outside, []);
});

test('every control is large enough for a finger, and nothing hangs over the side', opt, async t => {
  const { page, feature } = await open(t);
  await feature('example').locator('#note').waitFor();
  await page.tap('#settings-open');
  const small = await page.$$eval('button, input', all => all.filter(n => n.offsetParent).map(n => [n.id || n.dataset.axis || n.dataset.open, n.getBoundingClientRect()]).filter(([, r]) => r.height < 48 || r.width < 48 || r.right > innerWidth + 0.5).map(([n]) => n));
  assert.deepEqual(small, []);
  const west = page.locator('[data-axis="west"]'), drawn = await west.screenshot();          // the track is really there: without it the picture differs
  await page.evaluate(() => document.documentElement.style.setProperty('--hx-track-fill', 'none'));
  assert.ok(!drawn.equals(await west.screenshot()), 'the slider has no visible track');
  assert.equal(await page.evaluate(() => document.querySelector('#settings').scrollWidth > innerWidth || document.documentElement.scrollWidth > innerWidth), false);
  assert.ok(await page.evaluate(() => document.querySelector('#bar').getBoundingClientRect().bottom === innerHeight));
});

test('switching saves the feature that leaves; back returns to it, then lets the app go', opt, async t => {
  const disk = new Map(), { page, faults, feature } = await open(t, disk);
  await feature('example').locator('#note').fill('még nem mentett szöveg');
  await page.tap('[data-open="proba"]');                            // at once, before the feature's own half second is over
  await feature('proba').locator('[data-done]').waitFor({ state: 'attached' }).catch(() => {});
  await feature('proba').getByText('Árvíztűrő tükörfúrógép').waitFor();
  assert.equal(await page.locator('#stage iframe').count(), 1);
  assert.equal(JSON.parse(disk.get(NOTE)).data.text, 'még nem mentett szöveg');
  await page.tap('#settings-open');
  const back = () => page.evaluate(() => hexBack());
  assert.equal(await back(), true);
  assert.equal(await page.isHidden('#settings'), true);
  assert.equal(await back(), true);
  await feature('example').locator('#note').waitFor();
  await page.waitForFunction(() => document.querySelector('#title').textContent === 'Példa');
  assert.equal(await feature('example').locator('#note').inputValue(), 'még nem mentett szöveg');
  assert.equal(await back(), false);
  assert.deepEqual(faults, []);
});

test('a slider changes the shell and the feature, and all of it is there after a restart', opt, async t => {
  const disk = new Map(), a = await open(t, disk);
  await a.feature('example').locator('#note').fill('megmarad');
  await a.feature('example').getByText('Mentve').waitFor();
  const look = p => p.evaluate(() => document.documentElement.getAttribute('style'));
  const inFeature = x => x.feature('example').locator('html').evaluate(n => n.style.getPropertyValue('--hx-live'));
  const was = await look(a.page), wasLive = await inFeature(a);
  await a.page.tap('#settings-open');
  await a.page.locator('[data-axis="machine"]').evaluate(n => { n.value = '1'; n.dispatchEvent(new Event('input')); n.dispatchEvent(new Event('change')); });
  await a.page.waitForFunction(w => document.documentElement.getAttribute('style') !== w, was);
  await assert.doesNotReject(async () => { for (let i = 0; await inFeature(a) === wasLive; i++) { if (i > 50) throw new Error('the feature did not hear it'); await a.page.waitForTimeout(50); } });
  await a.page.waitForTimeout(100);
  const mix = JSON.parse(disk.get('data/shell/settings.json')).values.mix;
  assert.equal(mix.machine, 1);
  const b = await open(t, disk);
  assert.equal(await b.feature('example').locator('#note').inputValue(), 'megmarad');
  assert.equal(await look(b.page), await look(a.page));
});

test('a feature cannot reach the host, the shell or another feature', opt, async t => {
  const { page, feature } = await open(t, new Map());
  await feature('example').locator('#note').waitFor();
  const seen = await page.frames()[1].evaluate(async port => {
    const t = async f => { try { return await f(); } catch (e) { return e.name; } };
    return [typeof globalThis.hexHost, await t(() => parent.document.title), await t(async () => (await fetch(`http://shell.localhost:${port}/features.json`)).status), await t(async () => (await fetch('https://example.com/')).status)];
  }, site.port);
  assert.deepEqual(seen, ['undefined', 'SecurityError', 'TypeError', 'TypeError']);
});

test('a note from a newer HEX is shown as such and never written over', opt, async t => {
  const text = JSON.stringify({ format: 'hex-document', version: 1, feature: 'example', name: 'note', dataVersion: 9, savedAt: 'x', data: {} }), disk = new Map([[NOTE, text]]);
  const { page, feature } = await open(t, disk);
  await feature('example').getByText('újabb HEX-ből').waitFor();
  await page.tap('[data-open="proba"]');
  await feature('proba').getByText('Árvíztűrő').waitFor();
  assert.equal(disk.get(NOTE), text);
});
