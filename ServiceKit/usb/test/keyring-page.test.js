// keyring-page.test.js — K-3: the Kulcstartó setup page, served (never file://), in headless Chromium.
//   - the server: 127.0.0.1 only, allow-listed paths, KDBX 4 only on PUT, a .bak kept, DNS-rebinding and CSRF refused
//   - the page: a new vault, entries from every preset kind, behaviour + own PIN, TOTP, git tokens with expiry,
//     saved to the "stick" (a temp file), locked, reopened, round-tripped; the VRG.* custom fields are in the KDBX
//   - colours read from computed styles; nothing in localStorage / sessionStorage / cookies; no request leaves 127.0.0.1
// Every value is invented. Skipped when Playwright or the vendored libraries are missing.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { createServer, isKdbx4, DEFAULT_PORT } = require('../keyring/serve');

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { /* not installed */ }
const REPO = path.join(__dirname, '..', '..', '..');
const vendored = fs.existsSync(path.join(REPO, 'Vendor', 'kdbxweb', 'dist', 'kdbxweb.min.js')) && fs.existsSync(path.join(REPO, 'Vendor', 'hash-wasm', 'dist', 'argon2.umd.min.js'));
const skip = !chromium ? 'Playwright is not installed' : !vendored ? 'run node tools/fetch-vendor.js kdbxweb hash-wasm' : false;

const PASS = 'fixture-passphrase-not-real-01';
const PIN = '4821';
const day = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

function listen(opts) {
  const srv = createServer(opts);
  return new Promise(r => srv.listen(opts.port, '127.0.0.1', () => r(srv)));
}
function request(port, method, p, headers, body) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: p, headers: Object.assign({ host: '127.0.0.1:' + port }, headers) }, res => {
      const c = []; res.on('data', d => c.push(d)); res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(c), headers: res.headers }));
    });
    req.on('error', reject); if (body) req.write(body); req.end();
  });
}

test('the default port is free in launcher/vrg-menu.json', () => {
  const menu = fs.readFileSync(path.join(REPO, 'launcher', 'vrg-menu.json'), 'utf8');
  const ports = [...menu.matchAll(/"port"\s*:\s*(\d+)/g)].map(m => Number(m[1]));
  assert.ok(ports.length > 5, 'found the servers block');
  assert.ok(!ports.includes(DEFAULT_PORT), DEFAULT_PORT + ' is already taken');
});

test('server: allow-list, KDBX-only writes, .bak, host and CSRF checks', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kulcs-srv-'));
  const vault = path.join(dir, 'stick', 'kulcstarto.kdbx');
  const port = 18841;
  const srv = await listen({ port, vault });
  try {
    assert.equal((await request(port, 'GET', '/')).status, 200);
    assert.match((await request(port, 'GET', '/')).headers['content-security-policy'], /default-src 'none'/);
    assert.equal((await request(port, 'GET', '/../../CLAUDE.md')).status, 404);
    assert.equal((await request(port, 'GET', '/serve.js')).status, 404);
    assert.equal((await request(port, 'GET', '/', { host: 'evil.example:' + port })).status, 421);
    assert.equal((await request(port, 'GET', '/api/vault')).status, 404);              // nothing saved yet
    const fake = Buffer.alloc(64); fake.writeUInt32LE(0x9AA2D903, 0); fake.writeUInt32LE(0xB54BFB67, 4); fake.writeUInt16LE(4, 10);
    assert.equal(isKdbx4(fake), true);
    assert.equal((await request(port, 'PUT', '/api/vault', {}, fake)).status, 403);     // no header
    assert.equal((await request(port, 'PUT', '/api/vault', { 'x-kulcstarto': '1', origin: 'http://evil.example' }, fake)).status, 403);
    assert.equal((await request(port, 'PUT', '/api/vault', { 'x-kulcstarto': '1' }, Buffer.from('plain text'))).status, 400);
    const v3 = Buffer.from(fake); v3.writeUInt16LE(3, 10);
    assert.equal((await request(port, 'PUT', '/api/vault', { 'x-kulcstarto': '1' }, v3)).status, 400);
    assert.equal((await request(port, 'PUT', '/api/vault', { 'x-kulcstarto': '1' }, fake)).status, 200);
    const fake2 = Buffer.from(fake); fake2[63] = 7;
    assert.equal((await request(port, 'PUT', '/api/vault', { 'x-kulcstarto': '1', origin: 'http://127.0.0.1:' + port }, fake2)).status, 200);
    assert.deepEqual(fs.readFileSync(vault), fake2);
    assert.deepEqual(fs.readFileSync(vault + '.bak'), fake);                            // the previous one kept
    assert.equal(fs.existsSync(vault + '.tmp'), false);
  } finally { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('page: create, fill from presets, save to the stick, reopen, round-trip', { skip, timeout: 120000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kulcs-page-'));
  const vault = path.join(dir, 'kulcstarto.kdbx');
  const port = 18842, origin = 'http://127.0.0.1:' + port;
  const srv = await listen({ port, vault });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light' });
    const offOrigin = [], errors = [];
    await ctx.route('**/*', r => { const u = r.request().url(); if (u.startsWith(origin + '/') || u.startsWith('blob:')) r.continue(); else { offOrigin.push(u); r.abort(); } });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(origin + '/');
    assert.equal(await page.isVisible('#btn-save-stick'), false);            // hidden until a vault is open
    assert.equal(await page.isVisible('#btn-open-stick'), false);            // no vault on the stick yet

    // -- refuse a short passphrase and mismatched PINs
    await page.fill('#new-pass', 'short'); await page.fill('#new-pass2', 'short'); await page.fill('#new-pin', PIN); await page.fill('#new-pin2', PIN);
    await page.click('#btn-create');
    assert.match(await page.textContent('#msg'), /legalább 12/);
    assert.equal(await page.getAttribute('#msg', 'class'), 'error');
    await page.fill('#new-pass', PASS); await page.fill('#new-pass2', PASS); await page.fill('#new-pin2', '0000');
    await page.click('#btn-create');
    assert.match(await page.textContent('#msg'), /PIN nem egyezik/);

    await page.fill('#new-pin2', PIN);
    await page.click('#btn-create');
    await page.waitForSelector('#entries:not([hidden])');
    assert.match(await page.textContent('#vault-info'), /KDBX 4 · argon2id · chacha20 · stick PIN beállítva/);
    assert.equal(await page.inputValue('#new-pass'), '');                    // the passphrase is cleared from the form

    const addPreset = async (id) => { await page.selectOption('#preset', id); await page.click('#btn-add'); await page.waitForSelector('#editor:not([hidden])'); };
    const saveEntry = async () => { await page.click('#btn-save-entry'); };

    // Google: password + TOTP (spaced base32, as sites show it), PIN behaviour (the default)
    await addPreset('google');
    assert.equal(await page.isChecked('input[name=behaviour][value=pin]'), true);
    await page.fill('#e-user', 'fixture.user@example.invalid');
    await page.fill('#e-pass', 'fixture-google-password');
    await page.fill('#e-totp', 'not base32!');
    await saveEntry();
    assert.match(await page.textContent('#msg'), /totp/);
    await page.fill('#e-totp', 'jbsw y3dp ehpk 3pxp jbsw y3dp');
    await saveEntry();
    await page.waitForSelector('#editor', { state: 'hidden' });

    // Claude: login via Google, no password field
    await addPreset('claude');
    assert.equal(await page.isVisible('#l-pass'), false);
    assert.equal(await page.inputValue('#e-via'), 'google');
    await saveEntry(); await page.waitForSelector('#editor', { state: 'hidden' });

    // GitHub tokens: one expiring in 5 days (warn), one in 60 (ok), one expired; repos and a missing expiry refused
    const token = async (name, repos, expires, secret) => {
      await addPreset('github-token');
      assert.equal(await page.isVisible('#f-token'), true);
      await page.fill('#e-user', 'fixture-octo');
      await page.fill('#e-pass', secret);
      await page.fill('#t-name', name); await page.fill('#t-repos', repos);
      if (expires) await page.fill('#t-expires', expires);
      await saveEntry();
    };
    await token('no-expiry', 'fixture-org/app', '', 'github_pat_FIXTURE_NOEXP');
    assert.match(await page.textContent('#msg'), /token expiry/);
    await page.click('#btn-cancel');
    await token('deploy-soon', 'fixture-org/app, fixture-org/site', day(5), 'github_pat_FIXTURE_SOON');
    await page.waitForSelector('#editor', { state: 'hidden' });
    await token('all-repos', '*', day(60), 'github_pat_FIXTURE_LONG');
    await page.waitForSelector('#editor', { state: 'hidden' });
    await token('old', 'fixture-org/*', day(-3), 'github_pat_FIXTURE_OLD');
    await page.waitForSelector('#editor', { state: 'hidden' });

    // A custom manual entry with its own PIN
    await addPreset('custom');
    await page.fill('#e-title', 'Fixture forum');
    await page.fill('#e-url', 'https://forum.example.invalid/');
    await page.fill('#e-user', 'fixture'); await page.fill('#e-pass', 'fixture-forum-pass');
    await page.check('input[name=behaviour][value=manual]');
    await page.check('#e-ownpin');
    await page.fill('#e-newpin', '1357');
    await saveEntry(); await page.waitForSelector('#editor', { state: 'hidden' });

    // Microsoft: auto
    await addPreset('microsoft');
    await page.fill('#e-user', 'fixture@example.invalid'); await page.fill('#e-pass', 'fixture-ms-pass');
    await page.check('input[name=behaviour][value=auto]');
    await saveEntry(); await page.waitForSelector('#editor', { state: 'hidden' });

    const rows = await page.$$eval('#entry-list tbody tr', trs => trs.map(tr => [...tr.cells].map(c => c.textContent)));
    assert.equal(rows.length, 7);

    // -- colours, from computed styles (not a screenshot)
    const bg = sel => page.$eval(sel, el => getComputedStyle(el).backgroundColor);
    const rowBadge = (title, col) => `#entry-list tbody tr:has(td:text-is("${title}")) td:nth-child(${col}) .badge`;
    assert.equal(await bg(rowBadge('Microsoft-fiók', 4)), 'rgb(46, 125, 50)');            // auto: green
    assert.equal(await bg(rowBadge('Google / Gmail', 4)), 'rgb(31, 95, 139)');            // pin: blue
    assert.equal(await bg(rowBadge('Fixture forum', 4)), 'rgb(107, 113, 120)');           // manual: grey
    assert.match(await page.textContent(rowBadge('Fixture forum', 4)), /★/);              // own PIN marked
    const expiryBadges = await page.$$eval('#entry-list tbody td:nth-child(5) .badge', els => els.map(e => [e.className, e.textContent, getComputedStyle(e).backgroundColor]));
    const byClass = c => expiryBadges.filter(b => b[0].includes(c));
    assert.equal(byClass('exp-warn').length, 1); assert.equal(byClass('exp-warn')[0][1], '5 nap'); assert.equal(byClass('exp-warn')[0][2], 'rgb(255, 241, 194)');
    assert.equal(byClass('exp-expired').length, 1); assert.equal(byClass('exp-expired')[0][2], 'rgb(251, 213, 210)');
    assert.equal(byClass('exp-ok').length, 1); assert.equal(byClass('exp-ok')[0][2], 'rgb(220, 239, 220)');

    // -- PIN checks: the stick PIN gates Google, the forum's own PIN gates the forum
    const tryPin = async (title, pin) => {
      await page.click(`#entry-list tbody tr:has(td:text-is("${title}"))`);
      await page.fill('#try-pin', pin); await page.click('#btn-try-pin');
      await page.waitForFunction(() => document.getElementById('try-result').textContent !== '');
      const r = await page.textContent('#try-result'); await page.click('#btn-cancel'); return r;
    };
    assert.equal(await tryPin('Google / Gmail', PIN), 'jó PIN');
    assert.equal(await tryPin('Google / Gmail', '0000'), 'rossz PIN');
    assert.equal(await tryPin('Fixture forum', '1357'), 'jó PIN');
    assert.equal(await tryPin('Fixture forum', PIN), 'rossz PIN');

    // -- save to the stick, lock, reopen with a wrong then the right passphrase
    await page.click('#btn-save-stick');
    await page.waitForFunction(() => /Mentve a stickre/.test(document.getElementById('msg').textContent));
    const saved = fs.readFileSync(vault);
    assert.equal(isKdbx4(saved), true);
    for (const s of ['fixture-google-password', 'github_pat_FIXTURE_SOON', 'JBSWY3DPEHPK3PXP', 'fixture.user@example.invalid'])
      assert.equal(saved.includes(Buffer.from(s)), false, 'plain text in the vault file: ' + s);

    await page.click('#btn-lock');
    assert.equal(await page.isVisible('#entries'), false);
    await page.fill('#open-pass', 'wrong-passphrase-fixture');
    await page.click('#btn-open-stick');
    await page.waitForFunction(() => /Rossz jelmondat/.test(document.getElementById('msg').textContent));
    await page.fill('#open-pass', PASS);
    await page.click('#btn-open-stick');
    await page.waitForSelector('#entries:not([hidden])');
    assert.equal(await page.$$eval('#entry-list tbody tr', t => t.length), 7);

    // -- the round-trip, read with kdbxweb directly: KeePassXC-compatible fields + our VRG.* custom fields
    const dump = await page.evaluate(async ({ pass }) => {
      const r = await fetch('/api/vault');
      const db = await kdbxweb.Kdbx.load(await r.arrayBuffer(), new kdbxweb.KdbxCredentials(kdbxweb.ProtectedValue.fromString(pass)));
      const t = v => (v && v.getText) ? v.getText() : v;
      const out = {};
      for (const e of db.getDefaultGroup().allEntries()) {
        const f = {}; for (const [k, v] of e.fields) f[k] = { v: t(v), protected: !!(v && v.getText) };
        out[t(e.fields.get('Title'))] = { group: e.parentGroup.name, f };
      }
      const xml = await db.saveXml();
      return { out, xmlHasVrg: xml.includes('<Key>VRG.Behaviour</Key>'), version: db.header.versionMajor };
    }, { pass: PASS });
    assert.equal(dump.version, 4);
    assert.equal(dump.xmlHasVrg, true);
    const g = dump.out['Google / Gmail'];
    assert.equal(g.group, 'Bejelentkezesek');
    assert.equal(g.f['VRG.Behaviour'].v, 'pin');
    assert.equal(g.f.Password.protected, true);
    assert.equal(g.f.otp.protected, true);
    assert.match(g.f.otp.v, /^otpauth:\/\/totp\/.+\?secret=JBSWY3DPEHPK3PXPJBSWY3DP&period=30&digits=6/);
    assert.equal(dump.out['Claude'].f['VRG.Via'].v, 'google');
    assert.equal(dump.out['Claude'].f['VRG.Kind'].v, 'login-via');
    assert.equal(dump.out['Microsoft-fiók'].f['VRG.Behaviour'].v, 'auto');
    assert.equal(dump.out['Fixture forum'].f['VRG.PinHash'].protected, true);
    assert.match(dump.out['Fixture forum'].f['VRG.PinHash'].v, /^pbkdf2-sha256\$310000\$/);
    assert.equal(dump.out['Kulcstarto beallitas'].f['VRG.Kind'].v, 'settings');
    const tokens = Object.values(dump.out).filter(e => e.f['VRG.Kind'] && e.f['VRG.Kind'].v === 'git-token');
    assert.equal(tokens.length, 3);
    const soon = tokens.find(e => e.f['VRG.TokenName'].v === 'deploy-soon');
    assert.equal(soon.group, 'Git tokenek');
    assert.equal(soon.f['VRG.Repos'].v, 'fixture-org/app, fixture-org/site');
    assert.equal(soon.f['VRG.Expires'].v, day(5));
    assert.equal(soon.f['VRG.Host'].v, 'github.com');

    // -- edit keeps history, delete goes to the recycle bin
    await page.click('#entry-list tbody tr:has(td:text-is("Microsoft-fiók"))');
    await page.check('input[name=behaviour][value=manual]');
    await saveEntry(); await page.waitForSelector('#editor', { state: 'hidden' });
    assert.equal(await bg(rowBadge('Microsoft-fiók', 4)), 'rgb(107, 113, 120)');
    await page.click('#entry-list tbody tr:has(td:text-is("Fixture forum"))');
    await page.click('#btn-delete-entry');
    assert.equal(await page.$$eval('#entry-list tbody tr', t => t.length), 6);
    await page.click('#btn-save-stick');
    await page.waitForFunction(() => /Mentve a stickre/.test(document.getElementById('msg').textContent));
    assert.ok(fs.existsSync(vault + '.bak'));

    // -- nothing persisted in the browser, nothing left the origin
    const store = await page.evaluate(() => ({ ls: localStorage.length, ss: sessionStorage.length, ck: document.cookie }));
    assert.deepEqual(store, { ls: 0, ss: 0, ck: '' });
    assert.deepEqual((await ctx.cookies()), []);
    assert.deepEqual(offOrigin, []);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close(); srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('page: download-only mode without --vault, and dark-mode colours', { skip, timeout: 60000 }, async () => {
  const port = 18843, origin = 'http://127.0.0.1:' + port;
  const srv = await listen({ port });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ colorScheme: 'dark', acceptDownloads: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(origin + '/');
    await page.fill('#new-pass', PASS); await page.fill('#new-pass2', PASS); await page.fill('#new-pin', PIN); await page.fill('#new-pin2', PIN);
    await page.click('#btn-create');
    await page.waitForSelector('#save:not([hidden])');
    assert.equal(await page.isVisible('#btn-save-stick'), false);
    assert.equal(await page.$eval('body', el => getComputedStyle(el).backgroundColor), 'rgb(21, 24, 28)');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btn-download')]);
    assert.equal(dl.suggestedFilename(), 'kulcstarto.kdbx');
    const file = await dl.path();
    assert.equal(isKdbx4(fs.readFileSync(file)), true);
  } finally { await browser.close(); srv.close(); }
});
