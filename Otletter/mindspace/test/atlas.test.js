// MindSpace · the node atlas as assets (nodes/atlas.js): the description finds what the classifier finds, the ZIP opens
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const F = require('../nodes/filetypes.js'), A = require('../nodes/atlas.js');

const m = A.manifest(F, { bodies: [{ id: 'ft-kodex', label: 'kódex' }], ideas: { lang: 'láng', fa: 'növekvő fa' }, theme: { id: 'original' }, now: 0 });

test('the description is a mindspace-atlas v1 with a picture for every category and idea body', () => {
  assert.strictEqual(m.format, 'mindspace-atlas'); assert.strictEqual(m.version, 1);
  assert.strictEqual(m.categories.length, F.CATEGORIES.length);
  assert.deepStrictEqual(m.categories.map(c => c.picture), F.CATEGORIES.map(c => 'kategoriak/' + c.id + '.png'));
  assert.deepStrictEqual(m.ideaBodies.map(i => i.picture), ['otlet-testek/lang.png', 'otlet-testek/fa.png']);
  assert.strictEqual(m.categories.find(c => c.body === 'ft-kodex').bodyLabel, 'kódex');
  assert.strictEqual(m.source.extensions, F.extensions().length);
  assert.ok(JSON.parse(JSON.stringify(m)), 'plain JSON');
});

test('from the description alone, every name finds the category and colours the classifier gives', () => {
  const names = [...F.extensions().map(e => 'x.' + e), ...F.extensions().map(e => 'Nagy.' + e.toUpperCase()),
    ...Object.keys(F.DOUBLE).map(d => 'a.' + d), ...Object.keys(F.NAMES), 'Dockerfile', 'mappa/', 'a/b/c.JPG', 'semmi', 'x.qqq', '.gitignore', '.env', 'pont.'];
  for (const n of names) {
    const a = A.lookup(m, n), c = F.classify(n);
    assert.strictEqual(a.category, c.category, n); assert.deepStrictEqual(a.colours, c.palette, n + ' colours');
    assert.strictEqual(a.picture, 'kategoriak/' + c.category + '.png');
  }
  assert.throws(() => A.lookup({ format: 'mindspace-atlas', version: 2 }, 'x.pdf'), /not a mindspace-atlas v1/);
});

// read a ZIP back the plain way: the end record → the central directory → each local header and its bytes
function unzip(z) {
  const dv = new DataView(z.buffer, z.byteOffset, z.byteLength), e = z.length - 22, out = {};
  assert.strictEqual(dv.getUint32(e, true), 0x06054b50);
  let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < dv.getUint16(e + 10, true); i++) {
    assert.strictEqual(dv.getUint32(p, true), 0x02014b50);
    const nl = dv.getUint16(p + 28, true), name = Buffer.from(z.slice(p + 46, p + 46 + nl)).toString('utf8'), off = dv.getUint32(p + 42, true), size = dv.getUint32(p + 24, true);
    assert.strictEqual(dv.getUint32(off, true), 0x04034b50);
    const at = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), data = z.slice(at, at + size);
    assert.strictEqual(A.crc32(data), dv.getUint32(p + 16, true), name + ' crc');
    out[name] = data; p += 46 + nl;
  }
  return out;
}

test('the ZIP holds every file byte for byte, and a stock unzipper lists it', () => {
  assert.strictEqual(A.crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const png = new Uint8Array(3000).map((_, i) => (i * 37) & 255);
  const z = A.zip([{ name: 'atlas.json', data: JSON.stringify(m) }, { name: 'kategoriak/kép.png', data: png }, { name: 'üres.txt', data: '' }], { date: new Date(2026, 11, 21, 20, 30) });
  const back = unzip(z);
  assert.deepStrictEqual(Object.keys(back), ['atlas.json', 'kategoriak/kép.png', 'üres.txt']);
  assert.deepStrictEqual(JSON.parse(Buffer.from(back['atlas.json']).toString('utf8')), JSON.parse(JSON.stringify(m)));
  assert.deepStrictEqual([...back['kategoriak/kép.png']], [...png]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-atlas-')), file = path.join(dir, 'a.zip');
  fs.writeFileSync(file, z);
  // a stock unzipper: Windows ships bsdtar, which reads ZIP (GNU tar does not, so it is never asked)
  const bsdtar = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'bsdtar';
  let list = null; try { list = execFileSync(bsdtar, ['-tf', 'a.zip'], { cwd: dir, encoding: 'latin1' }); } catch (e) { if (e.status !== undefined && e.status !== null) throw e; /* not installed here */ }
  if (list != null) assert.strictEqual(list.trim().split(/\r?\n/).length, 3, list);
  if (list != null) assert.ok(/^atlas\.json$/m.test(list) && /^kategoriak\//m.test(list), list);
  fs.rmSync(dir, { recursive: true, force: true });
  for (const bad of ['../x', '/x', 'a/../../b']) assert.throws(() => A.zip([{ name: bad, data: '' }]), /bad or repeated/);
  assert.throws(() => A.zip([{ name: 'a', data: '' }, { name: 'a', data: '' }]), /bad or repeated/);
});
