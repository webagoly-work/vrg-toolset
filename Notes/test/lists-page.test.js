// VRG Listák (WP M78): the built Desktop page in a real browser (Playwright, Chromium), served over http so
// localStorage works. Run: node --test Notes/test/lists-page.test.js   (SHOT=<file.png> also saves a screenshot)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');

let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
const PAGE = path.join(__dirname, '..', 'dist', 'vrg-listak.html');

test('the list page: add, merge, check, step, delete + undo, sort, a new list', { skip: !chromium && 'no Playwright' }, async () => {
  const html = fs.readFileSync(PAGE);
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(html); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 860 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://127.0.0.1:' + srv.address().port + '/');
    const names = () => page.$$eval('#items .it .nm', els => els.map(e => e.textContent));
    const sections = () => page.$$eval('#items .sec', els => els.map(e => e.firstChild.nextSibling.textContent.trim()));
    const body = () => page.evaluate(() => JSON.parse(localStorage.getItem('vrg-listak')).notes.find(n => !n.trashed).body);

    // the example list, grouped by category, the checked item in the basket at the bottom
    assert.equal(await page.textContent('#count'), '1 / 6 kész');
    const secs = await sections();
    assert.ok(secs[0].includes('Kábel'), secs.join('|'));
    assert.ok(secs[secs.length - 1].includes('kosárban'), secs.join('|'));
    // a category header carries its colour (computed, not a class)
    const col = await page.$eval('#items .sec', e => getComputedStyle(e).color);
    assert.equal(col, 'rgb(224, 176, 32)');

    // add with the quantity in the text; the preview shows the parse first
    await page.fill('#add', '2 kg alma');
    assert.match(await page.textContent('#preview'), /Alma · 2 kg · .*Zöldség/);
    await page.press('#add', 'Enter');
    assert.ok((await names()).includes('Alma'));
    assert.match(await body(), /- \[ \] Alma · 2 kg/);

    // a duplicate merges into the line that is there
    await page.fill('#add', 'wago 221-413 5 db');
    await page.press('#add', 'Enter');
    assert.match(await body(), /- \[ \] Wago 221-413 · 25 db · 85 Ft/);
    assert.equal((await names()).filter(n => n === 'Wago 221-413').length, 1);

    // suggestions: typing shows the kit's items, arrow + Enter picks one
    await page.fill('#add', 'utp');
    await page.waitForSelector('#sugg li[data-i]');
    await page.press('#add', 'ArrowDown');
    await page.press('#add', 'Enter');
    assert.match(await body(), /- \[ \] UTP Cat6 · 1 m · @gyenge/);

    // tap = into the basket; + steps by the unit
    await page.click('#items .it:has-text("Kávé") .txt');
    assert.match(await body(), /- \[x\] Kávé/);
    await page.click('#items .it:has-text("Alma") [data-step="1"]');
    assert.match(await body(), /Alma · 2,5 kg/);

    // Delete key removes, Visszavonás brings it back
    await page.focus('#items .it:has-text("Szerelvénydoboz")');
    await page.keyboard.press('Delete');
    assert.doesNotMatch(await body(), /Szerelvénydoboz/);
    assert.equal(await page.isVisible('#undoBtn'), true);
    await page.click('#undoBtn');
    assert.match(await body(), /Szerelvénydoboz · 6 db/);

    // the edit sheet: a category set by hand is written as @id
    await page.click('#items .it:has-text("Kávé") [data-edit]');
    await page.fill('#edit [name=price]', '2490');
    await page.click('#catChips [data-cat="egyeb"]');
    await page.click('#edit button.primary');
    assert.match(await body(), /- \[x\] Kávé · 2490 Ft · @egyeb/);
    assert.match(await page.textContent('#sum'), /Összesen/);

    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });

    // A–Z: one section of open items, sorted without accents
    await page.click('#sortSeg [data-sort="alpha"]');
    const open = await page.$$eval('#items .it:not(.done) .nm', els => els.map(e => e.textContent));
    assert.deepEqual(open, open.slice().sort((a, b) => a.localeCompare(b, 'hu')));

    // Kész törlése with undo; then a new, empty list shows up on the side
    await page.click('#clearDone');
    assert.doesNotMatch(await body(), /\[x\]/);
    await page.click('#undoBtn');
    assert.match(await body(), /\[x\] Kávé/);
    await page.click('#newList');
    await page.fill('#title', 'Bolt');
    await page.fill('#add', 'tej');
    await page.press('#add', 'Enter');
    assert.equal(await page.$$eval('#lists .li', els => els.length), 2);
    assert.match(await page.textContent('#lists .li.sel'), /Bolt/);

    // a reload keeps everything (localStorage)
    await page.reload();
    assert.match(await page.textContent('#lists'), /Bolt/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    srv.close();
  }
});
