// The developer view: checks on the build.   node test.mjs   (seconds; exit 1 when one fails)
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDecipheriv, webcrypto } from 'node:crypto';
import { unzip } from './test-zip.mjs';
import { build, zip, crc32, keyOf, seal, terms, experiments, history, walk, REPO, KDF, CHECK } from './build.mjs';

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

const openWith = (key, iv, body) => {
  const d = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  d.setAuthTag(body.subarray(body.length - 16));
  return Buffer.concat([d.update(body.subarray(0, body.length - 16)), d.final()]);
};

const CODE = '271828';
const out = mkdtempSync(join(tmpdir(), 'devview-'));
const built = build(out, CODE);
const vault = JSON.parse(readFileSync(join(out, 'vault.json'), 'utf8'));
const key = keyOf(CODE, Buffer.from(vault.kdf.salt, 'base64'));
const take = (name) => openWith(key, vault.files[name].iv, readFileSync(join(out, vault.files[name].path)));

await check('checksum: the standard test value', () => assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926));
await check('an archive reads back whole, names in UTF-8', () => {
  const entries = [{ name: 'a.txt', data: Buffer.from('one') }, { name: 'mappa/ő.txt', data: Buffer.alloc(5000, 7) }, { name: 'empty', data: Buffer.alloc(0) }];
  assert.deepEqual(unzip(zip(entries)), entries);
});
await check('the build refuses anything but six digits', () => {
  for (const bad of [undefined, '', '12345', '1234567', 'abcdef']) assert.throws(() => build(out + '-x', bad), /six digits/);
});
await check('the vault names its format and its key settings; 600,000 rounds', () => {
  assert.deepEqual([vault.format, vault.version, vault.kdf.name, vault.kdf.hash, vault.kdf.iterations], ['vrg-devview-vault', 1, 'PBKDF2', 'SHA-256', 600000]);
  assert.equal(KDF.iterations, 600000);
});
await check('the right code opens every file, and each is what was put in', () => {
  assert.equal(openWith(key, vault.check.iv, Buffer.from(vault.check.body, 'base64')).toString(), CHECK);
  for (const [name, size] of Object.entries(built.sizes)) assert.equal(take(name).length, size, name);
  assert.deepEqual(take('sand-pet.html'), readFileSync(join(REPO, 'SandPet/sand-pet.html')));
});
await check('a wrong code opens nothing', () => {
  const wrong = keyOf('271829', Buffer.from(vault.kdf.salt, 'base64'));
  assert.throws(() => openWith(wrong, vault.check.iv, Buffer.from(vault.check.body, 'base64')));
  assert.throws(() => openWith(wrong, vault.files['data.json'].iv, readFileSync(join(out, vault.files['data.json'].path))));
});
await check('the browser can open what node sealed (same key, same cipher)', async () => {
  const s = webcrypto.subtle;
  const base = await s.importKey('raw', new TextEncoder().encode(CODE), 'PBKDF2', false, ['deriveKey']);
  const k = await s.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: Buffer.from(vault.kdf.salt, 'base64'), iterations: vault.kdf.iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const plain = await s.decrypt({ name: 'AES-GCM', iv: Buffer.from(vault.check.iv, 'base64') }, k, Buffer.from(vault.check.body, 'base64'));
  assert.equal(Buffer.from(plain).toString(), CHECK);
});
await check('nothing readable is left outside the vault: no code, no data, no pet, no lab text', () => {
  const secrets = [CODE, 'Hidden skeleton', 'grayScott', 'taxedTurning', 'experiment X4', 'Gray-Scott model', 'vrg-sandpet-life'];
  for (const f of walk(out)) {
    if (/[/\\]fonts[/\\]/.test(f)) continue;
    const text = readFileSync(f).toString('latin1');
    const shell = /(index\.html|hex\.css|app\.js|view3d\.js)$/.test(f);
    for (const s of secrets) {
      if (shell && s !== CODE && s !== 'Hidden skeleton' && s !== 'experiment X4' && s !== 'vrg-sandpet-life') continue; // the page's own code names the lab functions it calls
      assert.ok(!text.includes(s), s + ' in ' + f);
    }
  }
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(out, 'version.json'), 'utf8'))), ['v', 'at', 'sha']);
});
await check('two builds of the same work share no key material', () => {
  const again = build(out + '-2', CODE);
  assert.notEqual(again.vault.kdf.salt, vault.kdf.salt);
  assert.notEqual(again.vault.files['data.json'].iv, vault.files['data.json'].iv);
  rmSync(out + '-2', { recursive: true, force: true });
});
await check('the downloads: the lab alone, and the pet with the lab', () => {
  const lab = unzip(take('sand-pet-lab.zip'));
  const duo = unzip(take('sand-pet-duo.zip'));
  const labFiles = walk(join(REPO, 'docs/research/sand-pet-lab')).length;
  assert.equal(lab.length, labFiles + 1);
  assert.equal(duo.length, labFiles + 2);
  assert.ok(lab.some((e) => e.name === 'sand-pet-lab/check.mjs') && lab.some((e) => e.name === 'READ-ME.txt'));
  assert.deepEqual(duo.find((e) => e.name === 'sand-pet/sand-pet.html').data, readFileSync(join(REPO, 'SandPet/sand-pet.html')));
  assert.deepEqual(duo.find((e) => e.name === 'sand-pet-lab/x0/worlds.mjs').data, readFileSync(join(REPO, 'docs/research/sand-pet-lab/x0/worlds.mjs')));
});
await check('the data: format, a version, every experiment of the lab, the history newest first', () => {
  const d = JSON.parse(take('data.json').toString());
  assert.deepEqual([d.format, d.version], ['vrg-devview-data', 1]);
  assert.match(d.built.sha, /^[0-9a-f]{7}$/);
  assert.ok(d.experiments.length >= 8 && d.experiments.filter((e) => e.state === 'done').length >= 7);
  assert.ok(d.history.length >= 40);
  for (let i = 1; i < d.history.length; i++) assert.ok(d.history[i - 1].date >= d.history[i].date);
  assert.deepEqual(experiments(), d.experiments);
  assert.equal(history().length, d.history.length);
});
await check('features: ids are unique, states are known, an active one has its day, labels are two words at most', () => {
  const f = JSON.parse(readFileSync(new URL('./features.json', import.meta.url), 'utf8'));
  assert.deepEqual([f.format, f.version], ['vrg-devview-features', 1]);
  assert.equal(new Set(f.features.map((x) => x.id)).size, f.features.length);
  for (const x of f.features) {
    assert.ok(['active', 'work', 'planned'].includes(x.state) && ['pet', 'lab', 'notes'].includes(x.creation), x.id);
    assert.equal(x.state === 'active', /^\d{4}-\d\d-\d\d$/.test(x.since || ''), x.id);
    assert.ok(x.label.split(' ').length <= 2 && x.text.endsWith('.'), x.id);
  }
});
await check('terms: at least ninety, none twice, each with a meaning, each found somewhere in the work', () => {
  const t = terms();
  assert.ok(t.list.length >= 90);
  assert.equal(new Set(t.list.map((x) => x.term)).size, t.list.length);
  for (const x of t.list) {
    assert.ok(x.meaning.endsWith('.') && x.field, x.term);
    assert.ok(x.pet + x.lab + x.notes > 0, x.term + ' is nowhere in the work');
  }
});
await check('the page loads nothing from another site', () => {
  for (const f of readdirSync(new URL('./src', import.meta.url))) {
    const text = readFileSync(new URL('./src/' + f, import.meta.url), 'utf8').replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
    assert.ok(!/https?:\/\//.test(text), 'an outside address in ' + f);
  }
});
rmSync(out, { recursive: true, force: true });
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
