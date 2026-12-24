#!/usr/bin/env node
// Facility/test/phone-page.js: the phone's page in a real (headless) browser at phone size, against the real server with invented sessions.
//   node Facility/test/phone-page.js                 about 40 s, most of it waiting for a cut line to be called lost
//   node Facility/test/phone-page.js --shots <dir>   pictures instead of checks
// Needs Playwright (require('playwright'), or Full\tools\playwright above the repo); without it: skipped, exit 0. Everything on 127.0.0.1.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { createServer } = require('../serve.js'), demo = require('../side/demo.js'), L = require('../build.js').readSideLayout();
function loadPlaywright() {
  try { return require('playwright'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
  for (let d = __dirname; path.dirname(d) !== d; d = path.dirname(d)) { const t = path.join(d, 'tools', 'playwright'); if (fs.existsSync(path.join(t, 'node_modules', 'playwright'))) { if (!process.env.PLAYWRIGHT_BROWSERS_PATH) process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(t, 'browsers'); return require(path.join(t, 'node_modules', 'playwright')); } }
  return null;
}
const pw = loadPlaywright(); if (!pw) { console.log('phone-page: skipped, Playwright not found'); process.exit(0); }
const SHOTS = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : '', sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0, count = 0; const ok = (c, m, more) => { count++; if (!c) fails++; console.log((c ? '  ok   ' : '  FAIL ') + m + (c || more === undefined ? '' : ' → ' + JSON.stringify(more))); };

const CODES = ['Fennel', 'Maple', 'Clover', 'Thistle', 'Juniper', 'Bramble', 'Sorrel', 'Hazel', 'Yarrow', 'Tansy', 'Alder', 'Nettle', 'Rowan', 'Sedge', 'Teasel', 'Willow', 'Burdock', 'Aspen', 'Mallow', 'Larch'];
// a PC with invented sessions, whose state the test decides
async function pc(n, { edit = s => s, still = true, port = 0 } = {}) {
  const gen = demo.create(n, L), t0 = 1792000000000; let shift = 0;
  const o = { edit, broken: false, poll() { if (o.broken) throw new Error('unreadable'); const real = Date.now(), at = still ? t0 + shift : t0 + shift + real % 1e7, s = gen.at(at), d = real - at, time = v => v + d; s.at = real; s.sessions.forEach(x => { x.nameBy = 'code'; x.name = x.orchestrator ? 'Torony' : CODES[Number(x.id.slice(-12)) % CODES.length]; x.since = o.t0 - (at - x.since); x.at = time(x.at); x.agents.forEach(a => { a.since = time(a.since); }); }); s.feed.forEach(e => { e.t = o.t0 - (at - e.t); }); return o.edit(s) || s; }, t0: Date.now(), move(ms) { shift += ms; } };
  if (!port) { const p = http.createServer(); await new Promise(r => p.listen(0, '127.0.0.1', r)); port = p.address().port; await new Promise(r => p.close(r)); }
  o.port = port; o.start = async () => { o.srv = createServer({ live: o, port, every: 200 }); await new Promise(r => o.srv.listen(port, '127.0.0.1', r)); }; o.stop = async () => { o.srv.closeAllConnections(); await new Promise(r => o.srv.close(r)); }; await o.start(); return o;
}
const PORTRAIT = { width: 390, height: 780 }, LANDSCAPE = { width: 780, height: 360 };
const state = p => p.evaluate(() => VF.phone.state), text = (p, r) => p.locator('[data-role="' + r + '"]').innerText(), until = async (f, ms) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await f()) return Date.now() - t; await sleep(100); } return -1; };

(async () => {
  const browser = await pw.chromium.launch(), noise = [];
  const open = async (port, viewport = PORTRAIT, init) => { const c = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'hu-HU' }), p = await c.newPage(); p.on('pageerror', e => noise.push('page: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) noise.push(m.text()); }); if (init) await init(p); await p.goto('http://localhost:' + port + '/phone'); return p; };
  try {
    if (SHOTS) { await shots(open); return; }
    const a = await pc(9), b = await pc(4), c = await pc(3);
    const [page, frozen, empty] = await Promise.all([open(a.port), open(b.port), open(c.port, LANDSCAPE)]);
    ok(await until(async () => (await state(page)) === 'live', 5000) >= 0, 'the page connects by itself and calls the picture live');
    ok(/^Élő · \d\d:\d\d:\d\d$/.test((await text(page, 'link')).trim()), 'the link line: live, with the time of the last sign', await text(page, 'link')); await page.waitForTimeout(400);
    const people = await page.evaluate(() => VF.phone.people.map(s => [s.name, s.mark, s.room])); ok(people.length === 9 && people.every(x => x[2]), 'nine sessions, each in a room'); ok(await page.locator('.list > button').count() === 9, 'nine rows in the list');
    const chips = await page.evaluate(() => VF.phone.chips.map(x => [x.w, x.h, x.x, x.y])), W = PORTRAIT.width; ok(chips.length === 9 && chips.every(x => x[1] >= 18 && x[2] > -10 && x[2] + x[0] <= W + 10), 'every session has its mark on the picture', chips);
    for (const [p, w] of [[page, 'portrait'], [empty, 'landscape']]) { const v = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, down: document.documentElement.scrollHeight - innerHeight, small: [...document.querySelectorAll('button')].filter(e => e.offsetParent && e.offsetHeight < 40).length, out: [...document.querySelectorAll('button, h1, p, b, em')].filter(e => { const q = e.getBoundingClientRect(), h = e.closest('.head, .list, .tools, .stage'); if (!q.width || !h) return false; const k = h.getBoundingClientRect(); return q.right > k.right + 1 || q.left < k.left - 1; }).map(e => e.textContent), font: Math.min(...[...document.querySelectorAll('body *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())).map(e => parseFloat(getComputedStyle(e).fontSize))), stage: document.querySelector('.stage').getBoundingClientRect().height })); ok(v.over <= 0 && v.down <= 0 && v.out.length === 0 && v.small === 0 && v.font >= 14 && v.stage > 150, w + ': nothing sticks out, every button at least 40 px, no text under 14 px', v); }

    // battery: nothing new, nothing drawn
    ok(await until(async () => !(await page.evaluate(() => VF.phone.drawing)), 4000) >= 0, 'the picture is drawn, then the drawing stops'); const frames = await page.evaluate(() => new Promise(r => { const f = VF.phone.V.frame; let n = 0; const g = VF.phone.S.step; VF.phone.S.step = d => { n++; return g(d); }; setTimeout(() => { VF.phone.S.step = g; r(n); }, 1500); })); ok(frames === 0, 'no frame while nothing changes', frames);

    // a state change and a prompt
    const first = people.find(x => x[1] !== 'ask')[0]; a.edit = s => { const x = s.sessions.find(q => q.name === first); x.state = 'ask'; x.failed = x.stalled = false; s.feed.push({ t: Date.now(), kind: 'prompt', sid: x.id, text: 'TITOK' }); }; ok(await until(async () => (await page.evaluate(n => VF.phone.people.find(s => s.name === n).mark, first)) === 'ask', 2500) >= 0, 'a session that starts to wait shows within a moment'); ok(/^Rád vár/.test(await text(page, 'title')), 'the headline says who needs you', await text(page, 'title')); ok(!/TITOK/.test(await page.content()), 'no prompt text on the page');
    a.edit = s => { s.sessions.forEach(x => { x.state = 'done'; x.failed = x.stalled = false; }); }; ok(await until(async () => /^Kész, mind/.test(await text(page, 'title')), 2500) >= 0, 'all done: the headline says so'); a.edit = s => { s.sessions[2].failed = true; s.sessions.forEach(x => { if (x.state === 'ask') x.state = 'work'; }); }; ok(await until(async () => /^Hiba: /.test(await text(page, 'title')), 2500) >= 0, 'a failure: the headline says so', await text(page, 'title'));

    // fingers
    const cdp = await page.context().newCDPSession(page), touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }), cam = () => page.evaluate(() => ({ ...VF.phone.V.cam })), box = await page.locator('[data-role="stage"]').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    const c0 = await cam(); await touch('touchStart', [cx - 30, cy], [cx + 30, cy]); for (let i = 1; i <= 8; i++) await touch('touchMove', [cx - 30 - i * 9, cy], [cx + 30 + i * 9, cy]); await touch('touchEnd'); const c1 = await cam(); ok(c1.z > c0.z * 2, 'two fingers apart: closer', [c0.z, c1.z]);
    await touch('touchStart', [cx, cy]); for (let i = 1; i <= 6; i++) await touch('touchMove', [cx - i * 12, cy]); await touch('touchEnd'); const c2 = await cam(); ok(c2.x > c1.x + 20 && Math.abs(c2.z - c1.z) < 1e-6, 'one finger: the picture moves along'); await page.locator('[data-do="whole"]').tap(); ok(await until(async () => Math.abs((await cam()).z - c0.z) < .01, 1500) >= 0, 'Egész: the whole building again', [c0, await cam()]);
    await page.locator('.list > button').nth(1).tap(); await page.waitForTimeout(200); ok((await cam()).z > .9 && await page.locator('.list dl').count() === 1, 'a tap on a row goes to the room and opens its numbers'); ok(await page.evaluate(() => VF.phone.chips.some(x => x.text && x.h >= 18)), 'near a room the names are there'); await page.locator('[data-do="list"]').tap(); ok(!(await page.locator('.list').isVisible()), 'Lista: the list goes away'); await page.locator('[data-do="list"]').tap();
    const h0 = await page.evaluate(() => document.querySelector('.list').offsetHeight), sp = await page.locator('.split').boundingBox(); await touch('touchStart', [sp.x + 100, sp.y + 8]); await touch('touchMove', [sp.x + 100, sp.y + 60]); await touch('touchEnd'); ok(await page.evaluate(() => document.querySelector('.list').offsetHeight) < h0 - 30, 'the divider moves');

    // in a pocket: no stream, no drawing; out of it: live again
    await page.evaluate(() => { window.__hide = v => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }; __hide(true); }); await sleep(400); const conns = () => new Promise(r => a.srv.getConnections((e, n) => r(n))), polls = async () => { let n = 0; const f = a.poll; a.poll = () => { n++; return f(); }; await sleep(700); a.poll = f; return n; }; ok(await polls() === 0, 'page hidden: the PC is not asked for anything', await conns()); await page.evaluate(() => __hide(false)); ok(await until(async () => (await state(page)) === 'live', 4000) >= 0, 'page back: live again');

    // the line is cut, and separately: the line stays open but the PC has nothing to say
    await a.stop(); b.broken = true; const cut = Date.now(); ok(await until(async () => (await state(page)) !== 'live', 2500) >= 0, 'the line is cut: not called live any more within two seconds'); ok(/óta nincs új kép/.test(await text(page, 'link')), 'and it says for how long', await text(page, 'link'));
    ok(await until(async () => (await state(frozen)) === 'late', 16e3) >= 0, 'an open line without a sign: not live after 11 s'); ok(await until(async () => (await state(page)) === 'lost' && (await state(frozen)) === 'lost', 30e3) >= 0, 'both are called lost after 25 s', [(Date.now() - cut) / 1000, await state(page), await state(frozen)]);
    for (const p of [page, frozen]) { const v = await p.evaluate(() => ({ old: document.documentElement.classList.contains('old'), filter: getComputedStyle(document.querySelector('[data-role="base"]')).filter, title: document.querySelector('[data-role="title"]').textContent })); ok(v.old && /grayscale\(1\)/.test(v.filter) && /^Akkor: /.test(v.title), 'lost: the picture is grey, the headline speaks in the past', v); ok(/^Ez a kép \d+ (mp|perc) régi \(\d\d:\d\d\)$/.test(await text(p, 'gone-title')), 'and the age of the picture is on it', await text(p, 'gone-title')); }
    ok(/naplója most nem olvasható/.test(await frozen.evaluate(async () => { await new Promise(r => setTimeout(r, 100)); return document.querySelector('[data-role="gone-why"]').textContent; })) || await until(async () => /naplója/.test(await text(frozen, 'gone-why')), 9000) >= 0, 'the reason is told when the PC is there but cannot read', await text(frozen, 'gone-why'));
    await a.start(); b.broken = false; ok(await until(async () => (await state(page)) === 'live' && (await state(frozen)) === 'live', 35e3) >= 0, 'the PC is back: live by itself, without a touch'); ok(await page.evaluate(() => !document.documentElement.classList.contains('old')) && !(await page.locator('.gone').isVisible()), 'and the colours are back');

    // the pass of the relay has run out
    const late = await open(a.port, PORTRAIT, async p => { await p.route('**/phone/live', r => r.fulfill({ status: 403, body: '' })); await p.route('**/phone/state', r => r.fulfill({ status: 403, body: '' })); }); ok(await until(async () => /Lejárt a belépő/.test(await late.locator('[data-role="gone-why"]').textContent()), 5000) >= 0, 'a pass that has run out: it says what to do');
    c.edit = s => { s.sessions = []; s.feed = []; }; ok(await until(async () => /Üres az épület/.test(await text(empty, 'title')), 3000) >= 0, 'nobody there: an empty building, still live'); ok(noise.length === 0, 'no error in the page', noise);
    await b.stop(); await c.stop(); await a.stop();
  } finally { await browser.close(); }
  if (!SHOTS) console.log(fails ? '\n' + fails + ' of ' + count + ' FAILED' : '\nall ok (' + count + ')'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

async function shots(open) {
  fs.mkdirSync(SHOTS, { recursive: true }); const a = await pc(12), snap = async (p, name) => { await p.waitForTimeout(700); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); console.log(name); };
  const live = async v => { const p = await open(a.port, v); await until(async () => (await state(p)) === 'live', 5000); return p; };
  const p = await live(PORTRAIT); await snap(p, '40-phone-portrait'); await p.locator('.list > button').nth(0).tap(); await snap(p, '41-phone-room'); await p.locator('[data-do="whole"]').tap(); await p.locator('[data-do="theme"]').tap(); await snap(p, '42-phone-day'); await p.locator('[data-do="theme"]').tap();
  const l = await live(LANDSCAPE); await snap(l, '43-phone-landscape'); await l.locator('[data-do="list"]').tap(); await snap(l, '44-phone-landscape-picture');
  const all = await pc(20), many = await open(all.port); await until(async () => (await state(many)) === 'live', 5000); await snap(many, '45-phone-twenty');
  a.edit = s => { s.sessions.forEach(x => { x.state = 'done'; x.failed = x.stalled = false; }); }; await sleep(1500); await snap(p, '46-phone-done');
  a.edit = s => s; await sleep(1500); await a.stop(); await sleep(3000); await snap(p, '47-phone-reconnecting'); await sleep(26e3); await snap(p, '48-phone-lost'); await snap(l, '49-phone-lost-landscape'); await all.stop();
}
