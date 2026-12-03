#!/usr/bin/env node
// Headless check of vezerlo-lite.html (Playwright, Chromium): 1600 and 390 px, no console errors, no horizontal scroll,
// the full-version toggle, the Go / No-Go flow, settings save, the pack round trip, and an exported copy that starts with
// its baked settings.   node Vezerlomezo/lite/test/verify.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const DIR = path.resolve(__dirname, '..');
const files = { '/': fs.readFileSync(path.join(DIR, 'vezerlo-lite.html'), 'utf8') };
const srv = http.createServer((q, r) => { const b = files[q.url.split('?')[0]]; if (b == null) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(b); });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch();
  for (const width of [1600, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test((m.location() || {}).url || '')) errs.push(m.text()); });
    page.on('pageerror', e => errs.push(String(e)));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.goto(base + '/');
    await page.waitForSelector('#prompt-out');
    const hs = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(await hs() <= 0, width + ': no horizontal scroll');
    ok(!(await page.isVisible('#z4')), width + ': zone 04 hidden by default');
    await page.click('#full-toggle');
    ok(await page.isVisible('#z4') && await page.isVisible('#g-launch'), width + ': full toggle shows the greyed parts');
    ok(await page.$$eval('#z4 button, #g-launch button', b => b.length > 0 && b.every(x => x.disabled)), width + ': greyed buttons are disabled');
    ok(await hs() <= 0, width + ': no horizontal scroll in full preview');
    await page.click('#full-toggle');
    // flow: empty → NO-GO, text → GO or HOLD; ack → GO
    await page.fill('#req', '');
    ok(await page.textContent('#verdict') === 'ÁLLJ', width + ': empty request is NO-GO');
    await page.fill('#req', 'Írd át a README bevezetőjét rövidebbre.');
    let v = await page.$eval('#verdict', e => e.dataset.state);
    for (let i = 0; i < 5 && v === 'hold'; i++) { await page.click('[data-ack]'); v = await page.$eval('#verdict', e => e.dataset.state); }
    ok(v === 'go', width + ': acknowledged → GO');
    ok((await page.textContent('#prompt-out')).includes('README'), width + ': prompt contains the request');
    ok(/claude --model \w+ --permission-mode \w+ --settings/.test(await page.textContent('#cmd-out')), width + ': command built');
    // a switch changes the prompt
    const before = (await page.textContent('#prompt-out')).length;
    await page.click('.opt[aria-pressed="false"]:not([data-blocked])');
    ok((await page.textContent('#prompt-out')).length !== before, width + ': a switch changes the prompt');
    // pad: click top-right corner → last effort, top mode
    await page.locator('#pad').scrollIntoViewIfNeeded();
    const box = await page.locator('#pad').boundingBox();
    await page.mouse.click(box.x + box.width - 3, box.y + 3);
    ok(await page.evaluate(() => { const s = VMLite.state(); return s.pack.effort === 'max' && s.pack.mode === 'auto'; }), width + ': pad sets effort × mode');
    ok(errs.length === 0, width + ': no console errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));
    await ctx.close();
  }
  // settings, pack round trip, export
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(base + '/');
  await page.keyboard.press(',');
  ok(await page.isVisible('#ov-settings'), 'comma opens settings');
  await page.fill('#s-title', 'Acme Prompt Desk');
  await page.selectOption('#s-lang', 'en');
  await page.click('#tab-project');
  await page.fill('#s-projectRoot', '/srv/acme');
  await page.selectOption('#s-shell', 'bash');
  await page.click('#tab-prompt');
  await page.fill('#s-snippets', 'Tests first | pre | Write a failing test before you change code.');
  await page.click('#set-save');
  ok(await page.textContent('#brand') === 'Acme Prompt Desk' && await page.textContent('#z1-h') === 'Where it runs', 'settings saved: title + English');
  ok((await page.textContent('#cmd-out')).includes("cd '/srv/acme'"), 'bash command with project root');
  ok(await page.isVisible('[data-sec="mine-pre"]'), 'own snippet section shown');
  const pack = await page.evaluate(() => VMLite.packOut());
  ok(pack.format === 'vrg-launch' && pack.version === 1, 'pack is vrg-launch v1');
  ok(await page.evaluate(p => !!VMLite.readPack(p) && VMLite.readPack(Object.assign({}, p, { format: 'other' })) === null, pack), 'pack reader refuses unknown formats');
  ok(await page.evaluate(() => VMLite.readConfig({ format: 'x', version: 1 }) === null && VMLite.readConfig({ format: 'vrg-mezo-lite-config', version: 2 }) === null), 'config reader refuses unknown formats');
  ok(await page.evaluate(() => VMLite.readConfig({ format: 'vrg-mezo-lite-config', version: 1, permissionModes: ['plan', 'bypassPermissions'] }).permissionModes.join() === 'plan'), 'bypass mode dropped');
  await page.fill('#req', 'Baked request text');
  const html = await page.evaluate(() => VMLite.exportHtml(true));
  ok(/^<!doctype html>/.test(html) && html.includes('"format": "vrg-mezo-lite-config"'), 'export is a full document with the config');
  files['/export'] = html;
  // the exported copy opens fresh (other origin storage is irrelevant: the new stamp ignores old storage)
  const p2 = await ctx.newPage();
  const e2 = []; p2.on('pageerror', e => e2.push(String(e)));
  await p2.goto(base + '/export');
  await p2.waitForSelector('#prompt-out');
  ok(await p2.textContent('#brand') === 'Acme Prompt Desk' && await p2.title() === 'Acme Prompt Desk', 'export: baked title');
  ok(await p2.textContent('#z1-h') === 'Where it runs', 'export: baked language');
  ok(await p2.inputValue('#req') === 'Baked request text', 'export: baked pack');
  ok((await p2.textContent('#cmd-out')).includes("cd '/srv/acme'"), 'export: baked project root');
  const html2 = await p2.evaluate(() => VMLite.exportHtml(false));
  ok(await p2.evaluate(h => new DOMParser().parseFromString(h, 'text/html').querySelectorAll('script#lite-config').length === 1, html2), 're-export carries exactly one config');
  ok(errs.length === 0 && e2.length === 0, 'no page errors' + (errs.concat(e2).length ? ' — ' + errs.concat(e2).join(' | ') : ''));
  await browser.close(); srv.close();
  console.log(fails ? fails + ' FAILED' : 'all passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
