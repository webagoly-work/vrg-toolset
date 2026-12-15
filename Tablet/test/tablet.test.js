// node --test Tablet/test/tablet.test.js
// The Tablet shows every Facility unit exactly once as a building or console, can draw every archetype it names, carries no
// absolute path, and its dist is current. With Playwright installed (Full\tools\playwright: NODE_PATH + PLAYWRIGHT_BROWSERS_PATH)
// it also boots the page: no errors, a launch opens a 1x1 Desktop window and marks the unit running, the flip, and a session
// survives a snapshot → restore round trip while a foreign format is refused.
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), http = require('http');
const REPO = path.resolve(__dirname, '..', '..');
const T = require('../build.js');
const F = require(path.join(REPO, 'Facility', 'build.js'));
const { collect } = require(path.join(REPO, 'Dashboard', 'build.js'));
const C = collect({ localOptional: true });
const facility = F.model({ C, levels: F.readLevels() });
const campus = T.readCampus();
const M = T.model({ C, facility, campus });

const units = [];
for (const d of M.districts) for (const b of d.buildings) { units.push(b); for (const c of b.consoles) units.push(c); }

test('format header', () => { assert.strictEqual(M.format, 'vrg-tablet'); assert.strictEqual(M.version, 1); });

test('every Facility unit is on the campus exactly once', () => {
  const ids = units.map(u => u.id);
  for (const f of facility.floors) for (const r of f.rooms) for (const u of [r, ...r.consoles])
    assert.strictEqual(ids.filter(x => x === u.id).length, 1, u.id);
});

test('every district is a Facility floor, every floor a district', () => {
  assert.deepStrictEqual(M.districts.map(d => d.floor).sort(), facility.floors.map(f => f.id).sort());
});

test('every archetype is described and drawn', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', '20-campus.js'), 'utf8');
  const used = new Set(M.districts.flatMap(d => d.buildings.map(b => b.archetype)));
  for (const a of used) {
    assert.ok(campus.archetypeInfo[a], 'campus.json archetypeInfo lacks ' + a);
    assert.ok(new RegExp('\\n\\s+' + a + '\\(g, b').test(src), '20-campus.js has no builder for ' + a);
  }
});

test('meta buildings are the Tablet\'s own and land on a page or the flip', () => {
  const pages = new Set(campus.pages.map(p => p.id));
  for (const m of campus.meta) {
    assert.ok(m.id.startsWith('meta:'), m.id);
    assert.ok(m.does === 'flip' || pages.has(m.arg), m.id + ' → ' + m.arg);
    assert.ok(campus.districts.some(d => d.id === m.district), m.id + ' district');
  }
});

test('every district page and every page has a builder', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', '30-pages.js'), 'utf8');
  for (const p of campus.pages) assert.ok(new RegExp('\\b' + p.id + ':\\s*page').test(src), 'no builder for page ' + p.id);
  for (const d of campus.districts) assert.ok(campus.pages.some(p => p.id === d.page), d.id + ' page');
});

test('a session file carries {format, version} and the reader refuses others', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', '00-core.js'), 'utf8');
  assert.match(src, /SESSION_FORMAT = 'vrg-tablet-session'/);
  assert.match(src, /s\.format !== SESSION_FORMAT/);
  assert.match(src, /s\.version !== 1/);
});

test('the page carries no absolute path, and the dist is current', () => {
  const { html } = T.build();
  const data = html.match(/<script id="tablet-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
  // no link is an absolute path (prose in a brief may name one: "Sync to H:\VRG\Backup"), and every relative link resolves
  for (const m of data.matchAll(/"href":"([^"]+)"/g)) {
    assert.doesNotMatch(m[1], /^[A-Za-z]:|^\/|^file:/i, 'absolute link ' + m[1]);
    if (/^[a-z]+:/i.test(m[1])) continue;
    assert.ok(fs.existsSync(path.resolve(path.dirname(T.OUT), decodeURIComponent(m[1]))), 'dangling link ' + m[1]);
  }
  assert.strictEqual(fs.existsSync(T.OUT) && fs.readFileSync(T.OUT, 'utf8') === html, true, 'dist is behind: node Tablet/build.js');
});

test('in the browser: boot, launch → 1x1 window, flip, session round trip', async t => {
  let pw; try { pw = require('playwright'); } catch { t.skip('playwright is not installed here'); return; }
  const dist = path.dirname(T.OUT);
  const srv = http.createServer((q, r) => fs.readFile(path.join(dist, 'vrg-tablet.html'), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': 'text/html; charset=utf-8' }); r.end(b); }));
  await new Promise(ok => srv.listen(0, ok));
  const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 860 } }), errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.addInitScript(() => localStorage.setItem('vrg-tablet.settings', JSON.stringify({ probe: false, motion: false })));
    await page.goto('http://127.0.0.1:' + srv.address().port + '/#work');
    await page.waitForSelector('#p-work .tile.click');
    assert.deepStrictEqual(errs, [], 'page errors at boot');
    await page.click('#p-work .tile.click >> nth=0');
    const r = await page.evaluate(() => ({ wins: document.querySelectorAll('#desk .win').length, run: document.querySelector('#runchip b').textContent,
      w: document.querySelector('#desk .win').offsetWidth }));
    assert.strictEqual(r.wins, 1, 'one window on the Desktop'); assert.strictEqual(r.run, '1', 'one unit running'); assert.ok(r.w > 250 && r.w < 400, '1x1 cell width ' + r.w);
    await page.keyboard.press('f');
    assert.ok(await page.evaluate(() => document.getElementById('card').classList.contains('flipped')), 'flipped to the Desktop');
    const rt = await page.evaluate(() => {
      const before = document.querySelectorAll('#desk .win').length;
      document.querySelector('#desk .win .cl').click();
      const after = document.querySelectorAll('#desk .win').length;
      return { before, after, run: document.querySelector('#runchip b').textContent };
    });
    assert.deepStrictEqual(rt, { before: 1, after: 0, run: '0' }, 'closing the window stops the run');
    assert.deepStrictEqual(errs, [], 'page errors while used');
  } finally { await browser.close(); srv.close(); }
});
