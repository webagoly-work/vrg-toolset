// The developer view of the Sand pet work: build.
//   DEVVIEW_CODE=123456 node docs/sand-pet/devview/build.mjs <out-folder>
// Writes a static site. Everything the page shows after its lock (the data, the pet's page, the downloads, the lab
// modules for the live window) is encrypted with a key made from the six-digit code. The code is never written
// anywhere: it comes from the environment (in GitHub Actions, a repository secret) and is needed again to open the page.
// No dependency; node's own crypto and zlib.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pbkdf2Sync, randomBytes, createCipheriv } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
export const REPO = join(HERE, '..', '..', '..');
export const KDF = { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000 };
export const CHECK = 'vrg-devview: the code is right';
const LAB = 'docs/research/sand-pet-lab';
const PET = 'SandPet/sand-pet.html';

// ---- files ----
export function walk(dir, keep = () => true, out = []) {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, keep, out);
    else if (keep(p)) out.push(p);
  }
  return out;
}

// ---- zip (deflate), enough for a browser's or any system's unzip ----
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
export function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
// entries: [{ name, data: Buffer }]. A fixed date, so the same files give the same archive.
export function zip(entries) {
  const parts = [];
  const central = [];
  let offset = 0;
  const DATE = ((2026 - 1980) << 9) | (12 << 5) | 24;
  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8');
    const packed = deflateRawSync(e.data, { level: 9 });
    const crc = crc32(e.data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(0x0800, 6); // names are UTF-8
    head.writeUInt16LE(8, 8);
    head.writeUInt16LE(0, 10);
    head.writeUInt16LE(DATE, 12);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(packed.length, 18);
    head.writeUInt32LE(e.data.length, 22);
    head.writeUInt16LE(name.length, 26);
    head.writeUInt16LE(0, 28);
    parts.push(head, name, packed);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0x0800, 8);
    c.writeUInt16LE(8, 10);
    c.writeUInt16LE(0, 12);
    c.writeUInt16LE(DATE, 14);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(packed.length, 20);
    c.writeUInt32LE(e.data.length, 24);
    c.writeUInt16LE(name.length, 28);
    c.writeUInt32LE(offset, 42);
    central.push(c, name);
    offset += 30 + name.length + packed.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dir, end]);
}

// ---- the vault ----
export const keyOf = (code, salt) => pbkdf2Sync(String(code), salt, KDF.iterations, 32, 'sha256');
export function seal(key, data) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([c.update(data), c.final(), c.getAuthTag()]); // ciphertext then tag, as WebCrypto reads it
  return { iv: iv.toString('base64'), body };
}

// ---- what the page shows ----
const git = (...args) => execFileSync('git', ['-C', REPO, ...args], { encoding: 'utf8', maxBuffer: 1 << 26 }).trim();

export function history() {
  const areas = {
    pet: ['SandPet'],
    lab: [LAB],
    notes: ['docs/sand-pet', 'docs/research/2026-12-22_sand-pet-parts.md', 'docs/research/2026-12-22_sand-pet-parts.json', 'docs/research/2026-12-23_sand-pet-lineage', 'docs/research/2026-12-23_evolution-games.md', 'docs/research/reports/Digital world experiment guideline.md', 'docs/research/research_notes/Digital world experiment guideline'],
  };
  const seen = new Map();
  for (const [area, paths] of Object.entries(areas)) {
    const out = git('log', '--date=short', '--format=%H%x09%ad%x09%s', '--', ...paths);
    for (const line of out ? out.split('\n') : []) {
      const [hash, date, subject] = line.split('\t');
      if (!seen.has(hash)) seen.set(hash, { sha: hash.slice(0, 7), date, subject, areas: [] });
      seen.get(hash).areas.push(area);
    }
  }
  // in the order git gives them: newest first
  const order = git('log', '--format=%H').split('\n');
  return order.filter((h) => seen.has(h)).map((h) => seen.get(h));
}

export function experiments() {
  const rows = [];
  for (const line of readFileSync(join(REPO, LAB, 'README.md'), 'utf8').split('\n')) {
    const m = /^\| (X\d[^|]*)\|([^|]*)\|([^|]*)\|$/.exec(line);
    if (!m) continue;
    const state = m[2].trim();
    const done = /^done (\d{4}-\d\d-\d\d)[^:]*: ?(.*)$/.exec(state);
    rows.push({ name: m[1].trim(), state: done ? 'done' : state, date: done ? done[1] : null, result: done ? done[2] : '', where: m[3].replace(/`/g, '').trim() });
  }
  return rows;
}

const SCAN = ['SandPet/src', 'SandPet/test', 'SandPet/README.md', 'docs/sand-pet', LAB, 'docs/research/reports/Digital world experiment guideline.md', 'docs/research/research_notes/Digital world experiment guideline', 'docs/research/2026-12-22_sand-pet-parts.md', 'docs/research/2026-12-23_sand-pet-lineage', 'docs/research/2026-12-23_evolution-games.md'];
const areaOf = (rel) => (rel.startsWith('SandPet') ? 'pet' : rel.startsWith(LAB) ? 'lab' : 'notes');
export function terms() {
  const files = [];
  for (const root of SCAN) {
    const p = join(REPO, root);
    if (!existsSync(p)) continue;
    const list = statSync(p).isDirectory() ? walk(p, (f) => ['.md', '.mjs', '.js'].includes(extname(f)) && !f.includes(join('sand-pet', 'devview'))) : [p];
    for (const f of list) files.push({ area: areaOf(relative(REPO, f).split('\\').join('/')), text: readFileSync(f, 'utf8') });
  }
  for (const f of files) f.lower = f.text.toLowerCase();
  const out = [];
  for (const line of readFileSync(join(HERE, 'terms.txt'), 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [term, field, meaning, words] = line.split('|').map((s) => s.trim());
    const look = (words || term).split(';').map((w) => w.trim()).filter(Boolean);
    const hit = (f) =>
      look.some((w) => (/^[A-Z]{2,5}$/.test(w) ? new RegExp('\\b' + w + '\\b').test(f.text) : f.lower.includes(w.toLowerCase())));
    const count = { pet: 0, lab: 0, notes: 0 };
    for (const f of files) if (hit(f)) count[f.area]++;
    out.push({ term, field, meaning, ...count });
  }
  return { list: out, files: files.length };
}

export function stats() {
  const labFiles = walk(join(REPO, LAB));
  return {
    petModules: readdirSync(join(REPO, 'SandPet/src/modules')).filter((f) => f.endsWith('.js')).length,
    petTests: readdirSync(join(REPO, 'SandPet/test')).length,
    petBytes: statSync(join(REPO, PET)).size,
    labFiles: labFiles.length,
    labChecks: labFiles.filter((f) => /test\.mjs$|check-results\.mjs$/.test(f)).length,
    labExperiments: experiments().filter((e) => e.state === 'done').length,
  };
}

export function version() {
  return { v: 'dev-' + git('rev-list', '--count', 'HEAD'), at: git('log', '-1', '--date=short', '--format=%ad'), sha: git('rev-parse', '--short=7', 'HEAD') };
}

// ---- build ----
// over: for tests only. { features, ver } replace the feature list and the version of this build.
export function build(out, code, over = {}) {
  if (!/^\d{6}$/.test(String(code || ''))) throw new Error('DEVVIEW_CODE must be six digits');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'v'), { recursive: true });
  mkdirSync(join(out, 'fonts'), { recursive: true });

  const ver = over.ver || version();
  const data = {
    format: 'vrg-devview-data',
    version: 1,
    built: ver,
    features: over.features || JSON.parse(readFileSync(join(HERE, 'features.json'), 'utf8')).features,
    experiments: experiments(),
    history: history(),
    terms: terms(),
    stats: stats(),
  };

  const pet = readFileSync(join(REPO, PET));
  const labEntries = walk(join(REPO, LAB)).map((f) => ({ name: 'sand-pet-lab/' + relative(join(REPO, LAB), f).split('\\').join('/'), data: readFileSync(f) }));
  const note = (what) => Buffer.from(`Sand pet work, ${ver.v} (${ver.at}, ${ver.sha}).\n${what}\nThird-party notices travel inside the files that carry copied code.\n`);
  const labZip = zip([{ name: 'READ-ME.txt', data: note('The lab: plain node, no dependency.  node sand-pet-lab/check.mjs --quick') }, ...labEntries]);
  const duoZip = zip([
    { name: 'READ-ME.txt', data: note('The pet: open sand-pet/sand-pet.html in a browser with WebGL2.\nThe lab: plain node, no dependency.  node sand-pet-lab/check.mjs --quick') },
    { name: 'sand-pet/sand-pet.html', data: pet },
    ...labEntries,
  ]);

  // the lab modules the live window runs, in the order they must be linked (each only imports those before it)
  const live = ['x0/worlds.mjs', 'x1/rules.mjs', 'x2/rules.mjs', 'x3/bodies.mjs', 'x3-cost/cost.mjs', 'x4/trail.mjs'];
  const assets = {
    'data.json': Buffer.from(JSON.stringify(data)),
    'sand-pet.html': pet,
    'sand-pet-lab.zip': labZip,
    'sand-pet-duo.zip': duoZip,
    ...Object.fromEntries(live.map((m) => ['lab/' + m, readFileSync(join(REPO, LAB, m))])),
  };

  const salt = randomBytes(16);
  const key = keyOf(code, salt);
  const vault = { format: 'vrg-devview-vault', version: 1, kdf: { ...KDF, salt: salt.toString('base64') }, check: null, live, files: {} };
  const check = seal(key, Buffer.from(CHECK));
  vault.check = { iv: check.iv, body: check.body.toString('base64') };
  let i = 0;
  for (const [name, buf] of Object.entries(assets)) {
    const s = seal(key, buf);
    const path = 'v/' + i++ + '.bin';
    writeFileSync(join(out, path), s.body);
    vault.files[name] = { iv: s.iv, path, size: buf.length };
  }
  writeFileSync(join(out, 'vault.json'), JSON.stringify(vault, null, 1) + '\n');
  writeFileSync(join(out, 'version.json'), JSON.stringify(ver) + '\n');

  for (const f of readdirSync(join(HERE, 'src'))) copyFileSync(join(HERE, 'src', f), join(out, f));
  // where the live relay is (docs/sand-pet/relay): the page reads this when Live is opened, and asks nothing of it before
  const relayAt = over.relay ? { format: 'vrg-devview-live', version: 1, relay: over.relay } : JSON.parse(readFileSync(join(HERE, 'relay.json'), 'utf8'));
  writeFileSync(join(out, 'live.json'), JSON.stringify(relayAt) + '\n');
  // our hand tracker (Kézjel, WP M76), for the 3D view's hand: used from here only when the site's own copy
  // (../mobile/kezjel/hands.js, with its MediaPipe files beside it) is not there
  mkdirSync(join(out, 'kezjel'), { recursive: true });
  copyFileSync(join(REPO, 'Mobile/web/kezjel/hands.js'), join(out, 'kezjel', 'hands.js'));
  const fonts = join(REPO, 'shared/vrg-ui-kit/fonts');
  for (const f of readdirSync(fonts)) if (/^(BarlowCondensed|JetBrainsMono|Inter-Regular|LICENSE-(BarlowCondensed|JetBrainsMono|Inter))/.test(f)) copyFileSync(join(fonts, f), join(out, 'fonts', f));
  return { ver, data, vault, sizes: Object.fromEntries(Object.entries(assets).map(([k, v]) => [k, v.length])) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2];
  if (!out) throw new Error('give the folder to build into');
  const r = build(out, process.env.DEVVIEW_CODE);
  console.log(`built ${r.ver.v} (${r.ver.sha}) into ${out}`);
  console.log(`features ${r.data.features.length}, experiments ${r.data.experiments.length}, history ${r.data.history.length}, terms ${r.data.terms.list.length} over ${r.data.terms.files} files`);
  for (const [k, v] of Object.entries(r.sizes)) console.log(String(v).padStart(9) + '  ' + k);
}
