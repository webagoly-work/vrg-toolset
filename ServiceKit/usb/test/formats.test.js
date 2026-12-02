// formats.test.js — the three Pendrive Műhely formats: readers accept the good, refuse the unknown and the bad.
// Run: node --test ServiceKit/usb/test/
// All fixtures are invented (no real disks, serials, accounts or tokens).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const F = require('../formats/formats');
const SV = require('../formats/stick-verify');

const USB = path.join(__dirname, '..');
const clone = o => JSON.parse(JSON.stringify(o));
const recipe = () => clone(require('../recipes/templates/kulcstarto.json'));
const profile = () => clone(require('../keyring/profile.json'));

test('every format refuses an unknown format, a missing header and a newer version', () => {
  assert.equal(F.read('{"format":"vrg-stick-nonsense","version":1}').ok, false);
  assert.match(F.read('{"format":"vrg-stick-nonsense","version":1}').errors[0], /unknown format/);
  assert.match(F.read('{"version":1}').errors[0], /no "format"/);
  assert.match(F.read('not json').errors[0], /not JSON/);
  assert.match(F.read('[1,2]').errors[0], /not a JSON object/);
  for (const name of Object.keys(F.FORMATS)) {
    const r = F.read({ format: name, version: F.FORMATS[name] + 1 });
    assert.equal(r.ok, false, name);
    assert.match(r.errors[0], /newer than this reader/);
    assert.match(F.read({ format: name, version: 0 }).errors[0], /positive integer/);
  }
  // a typed reader refuses another format even when that one is known
  assert.match(F.readRecipe(profile()).errors[0], /expected format "vrg-stick-recipe"/);
});

test('the six premade templates of PLAN-USB §2 are valid recipes', () => {
  const dir = path.join(USB, 'recipes', 'templates');
  const want = { szerviz: ['boot', 'kit'], telepito: ['deployer'], vandor: ['kit', 'roam', 'keyring'],
    kulcstarto: ['keyring', 'signer'], karanten: ['container'], mentes: ['backup'] };
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort();
  assert.deepEqual(files, Object.keys(want).map(k => k + '.json').sort());
  for (const f of files) {
    const r = F.readRecipe(fs.readFileSync(path.join(dir, f), 'utf8'));
    assert.ok(r.ok, f + ': ' + r.errors.join('; '));
    assert.equal(r.value.template, true);
    assert.deepEqual(r.value.modules.map(m => m.id), want[f.replace('.json', '')]);
  }
  assert.equal(F.readRecipe(fs.readFileSync(path.join(dir, 'kulcstarto.json'), 'utf8')).value.layout.volumes[0].label, 'KULCSTARTO');
});

test('recipe: layout, labels, module fit and options are checked', () => {
  const bad = (mut, re) => { const r = recipe(); mut(r); const out = F.readRecipe(r); assert.equal(out.ok, false); assert.ok(out.errors.some(e => re.test(e)), out.errors.join('; ')); };
  bad(r => { r.id = 'Has Space'; }, /^id:/);
  bad(r => { r.layout.volumes[0].label = 'kulcstarto'; }, /label/);                       // lowercase
  bad(r => { r.layout.volumes[0].label = 'WAY_TOO_LONG_LABEL'; }, /at most 15/);           // exFAT max 15
  bad(r => { r.layout.volumes[0] = { fs: 'fat32', label: 'TWELVE_CHARS', size: 'rest' }; }, /at most 11/);
  bad(r => { r.layout.volumes[0].fs = 'btrfs'; }, /\.fs:/);
  bad(r => { r.layout.volumes.unshift({ fs: 'exfat', label: 'A', size: 'rest' }); }, /only on the last/);
  bad(r => { r.layout.volumes[0].size = '12TB'; }, /size/);
  bad(r => { r.modules = [{ id: 'signer' }]; }, /needs "keyring"/);
  bad(r => { r.modules.push({ id: 'boot' }); }, /does not fit layout "exfat"/);
  bad(r => { r.modules.push({ id: 'keyring' }); }, /listed twice/);
  bad(r => { r.modules.push({ id: 'teleport' }); }, /unknown module/);
  bad(r => { r.options.sizeCapGB = 512; }, /sizeCapGB/);                                 // TP-Q10 cap
  bad(r => { delete r.options.backup.image; }, /options.backup/);
  bad(r => { r.layout = { scheme: 'ventoy', volumes: [{ fs: 'exfat', label: 'X', size: 'rest' }] }; }, /Ventoy owns/);
  // a user recipe with a small second partition for the vault fits keyring
  const two = recipe();
  two.id = 'my-keyring'; two.template = false;
  two.layout.volumes = [{ fs: 'exfat', label: 'KULCS', size: '64MB' }, { fs: 'exfat', label: 'ADAT', size: 'rest' }];
  assert.ok(F.readRecipe(two).ok, F.readRecipe(two).errors.join('; '));
});

// An invented stick in a temp folder, hashed into a STICK.json, then tampered with.
function fakeStick() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-stick-'));
  fs.mkdirSync(path.join(dir, 'engine'));
  fs.writeFileSync(path.join(dir, 'KULCSTARTO.cmd'), '@echo off\r\necho fixture\r\n');
  fs.writeFileSync(path.join(dir, 'engine', 'readme.txt'), 'fixture engine\n');
  fs.writeFileSync(path.join(dir, 'vault.kdbx'), Buffer.from([0x03, 0xd9, 0xa2, 0x9a, 1, 2, 3]));
  const manifest = {
    format: 'vrg-stick-manifest', version: 1,
    recipe: { id: 'tpl-kulcstarto', version: 1 },
    builder: { name: 'kulcstarto-keszito', version: '0.1.0' },
    createdAt: '2026-12-02T10:00:00Z',
    disk: { model: 'Fixture Flash 32', sizeBytes: 32000000000, serialTail: 'A1B2' },
    volumes: [{ label: 'KULCSTARTO', fs: 'exfat' }],
    modules: [{ id: 'keyring', version: '0.1.0' }, { id: 'signer', version: '0.1.0' }],
    files: SV.hashFolder(dir, 'KULCSTARTO')
  };
  fs.writeFileSync(path.join(dir, 'STICK.json'), JSON.stringify(manifest, null, 2));
  return { dir, manifest };
}

test('manifest (STICK.json): built from a folder, verified, tampering found', () => {
  const { dir, manifest } = fakeStick();
  try {
    const r = F.readManifest(JSON.stringify(manifest));
    assert.ok(r.ok, r.errors.join('; '));
    assert.deepEqual(manifest.files.map(f => f.path), ['KULCSTARTO.cmd', 'engine/readme.txt', 'vault.kdbx']); // STICK.json not listed
    assert.equal(SV.verifyFolder(manifest, dir, 'KULCSTARTO').ok, true);

    fs.appendFileSync(path.join(dir, 'engine', 'readme.txt'), 'x');
    fs.rmSync(path.join(dir, 'vault.kdbx'));
    fs.writeFileSync(path.join(dir, 'extra.txt'), 'user file');
    const v = SV.verifyFolder(manifest, dir, 'KULCSTARTO');
    assert.equal(v.ok, false);
    assert.deepEqual(v.changed, ['engine/readme.txt']);
    assert.deepEqual(v.missing, ['vault.kdbx']);
    assert.deepEqual(v.extra, ['extra.txt']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('manifest: unsafe paths, bad hashes, full serials and unknown modules are refused', () => {
  const { dir, manifest } = fakeStick();
  fs.rmSync(dir, { recursive: true, force: true });
  const bad = (mut, re) => { const m = clone(manifest); mut(m); const r = F.readManifest(m); assert.equal(r.ok, false); assert.ok(r.errors.some(e => re.test(e)), r.errors.join('; ')); };
  bad(m => { m.files[0].path = '../evil.cmd'; }, /\.path/);
  bad(m => { m.files[0].path = 'C:/evil.cmd'; }, /\.path/);
  bad(m => { m.files[0].path = '/abs'; }, /\.path/);
  bad(m => { m.files[0].path = 'engine\\readme.txt'; }, /\.path/);
  bad(m => { m.files[0].sha256 = 'ABC'; }, /sha256/);
  bad(m => { m.files[0].volume = 'OTHER'; }, /volume/);
  bad(m => { m.files.push(Object.assign({}, m.files[0], { path: m.files[0].path.toLowerCase() })); }, /listed twice/);
  bad(m => { m.disk.serialTail = 'FULLSERIAL123'; }, /last 4/);
  bad(m => { m.modules.push({ id: 'teleport', version: '1' }); }, /known ids/);
  bad(m => { m.createdAt = '2026-12-02 10:00'; }, /createdAt/);
  assert.equal(F.safeRelPath('a/b/c.txt'), true);
  assert.equal(F.safeRelPath('a/./c'), false);
});

test('profile: the shipped preset list is valid and carries no secret', () => {
  const r = F.readProfile(fs.readFileSync(path.join(USB, 'keyring', 'profile.json'), 'utf8'));
  assert.ok(r.ok, r.errors.join('; '));
  const ids = r.value.presets.map(p => p.id);
  for (const id of ['microsoft', 'google', 'github', 'github-token', 'claude', 'custom']) assert.ok(ids.includes(id), id);
  const claude = r.value.presets.find(p => p.id === 'claude');
  assert.equal(claude.kind, 'login-via'); assert.equal(claude.via, 'google');
  assert.equal(r.value.defaults.behaviour, 'pin');
  assert.equal(r.value.defaults.expiryWarnDays, 14);
});

test('profile: a secret, a dangling "via" or a bad behaviour is refused', () => {
  const bad = (mut, re) => { const p = profile(); mut(p); const r = F.readProfile(p); assert.equal(r.ok, false); assert.ok(r.errors.some(e => re.test(e)), r.errors.join('; ')); };
  bad(p => { p.presets[0].password = 'hunter2-fixture'; }, /never carries secrets/);
  bad(p => { p.presets[3].token = 'abc'; }, /never carries secrets/);
  bad(p => { p.presets[1].note = 'otpauth://totp/x?secret=JBSWY3DPEHPK3PXP'; }, /looks like a secret/);
  bad(p => { p.presets[3].note = 'github_pat_FIXTURE'; }, /looks like a secret/);
  bad(p => { p.presets[4].via = 'yahoo'; }, /no preset "yahoo"/);
  bad(p => { p.presets[0].behaviour = 'always'; }, /behaviour/);
  bad(p => { p.presets[0].url = 'http://insecure.example/'; }, /https URL/);
  bad(p => { p.presets.push(clone(p.presets[0])); }, /duplicate/);
  bad(p => { p.defaults.clipboardClearSeconds = 1; }, /clipboardClearSeconds/);
  // empty secret-named keys are allowed (a form shape), values are not
  const ok = profile(); ok.presets[0].password = ''; assert.ok(F.readProfile(ok).ok);
});
