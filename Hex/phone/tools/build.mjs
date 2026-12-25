// build.mjs: puts together everything the phone app shows, from inside Hex/ only, into build/www:
//   node Hex/phone/tools/build.mjs [--out <folder>] [--features <another folder of features>]
//   shell/      the phone's own page (web/), and the desktop's files at the paths they expect: core/, ui/, design/, ground/
//   features/   the features that can run here
//   www.json    'hex-phone-build' v1: every file with its source and SHA-256, and what was left out and why
// The files are copied byte for byte. Two of them have the desktop's address written in; those lines are listed in ADDRESS, and the
// build stops when one is not found exactly once, so a change on the desktop cannot slip through.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { scanFeatures } from '../../desktop/main/features.mjs';

export const PHONE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HEX = path.resolve(PHONE, '..');
export const sha256 = b => createHash('sha256').update(b).digest('hex');

// On the phone every page has a host of its own under one name (https://shell.hex.invalid, https://example.hex.invalid), and in the
// browser test the same under localhost. The page works out the others from its own address, so one build serves both.
export const ADDRESS = {
  'desktop/ui/client/client.mjs': ["const SHELL = 'hex-app://shell';", "const SHELL = location.protocol + '//shell' + location.host.slice(location.host.indexOf('.'));"],
  'desktop/ui/bridge.mjs': ["'hex-app://' + link.about.id", "location.protocol + '//' + link.about.id + location.host.slice(location.host.indexOf('.'))"],
};
export function readdress(text, [from, to], name) {
  const n = text.split(from).length - 1;
  if (n !== 1) throw new Error(`${name}: the desktop's address was expected once, found ${n} times. Look at ADDRESS in tools/build.mjs.`);
  return text.replace(from, () => to);
}

const DESIGN = ['cores.js', 'hex-mix.js', 'hex-specks.js', 'motion.css'];
const SKIP = /^(\.|_)|^(test|tests|node_modules)$/;

export function build({ out = path.join(PHONE, 'build', 'www'), extra = null } = {}) {
  const files = [], left = [];
  const mark = path.join(out, 'www.json');
  if (fs.existsSync(out) && fs.readdirSync(out).length && !fs.existsSync(mark)) throw new Error('not a folder of this build, so it is not emptied: ' + out);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(mark, '{}\n');                                    // an interrupted build can be emptied again
  const put = (from, to) => {
    const name = path.relative(HEX, from).split(path.sep).join('/'), raw = fs.readFileSync(from), change = ADDRESS[name];
    const body = change ? Buffer.from(readdress(raw.toString('utf8'), change, name)) : raw, target = path.join(out, to);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, body);
    files.push({ to, from: name, sha256: sha256(raw), ...(change ? { changed: 'address', written: sha256(body) } : {}) });
  };
  const tree = (from, to) => {
    for (const e of fs.readdirSync(from, { withFileTypes: true })) {
      if (SKIP.test(e.name)) continue;
      if (e.isDirectory()) tree(path.join(from, e.name), to + '/' + e.name); else if (e.isFile()) put(path.join(from, e.name), to + '/' + e.name);
    }
  };
  const desktop = path.join(HEX, 'desktop');
  tree(path.join(PHONE, 'web'), 'shell');
  tree(path.join(desktop, 'core'), 'shell/core');
  tree(path.join(desktop, 'ui', 'client'), 'shell/ui/client');
  for (const f of ['bridge.mjs', 'dom.mjs', 'wear.mjs', 'text.mjs']) put(path.join(desktop, 'ui', f), 'shell/ui/' + f);
  for (const f of DESIGN) put(path.join(HEX, 'design', f), 'shell/design/' + f);
  tree(path.join(HEX, 'design', 'fonts'), 'shell/design/fonts');     // with their licences
  tree(path.join(HEX, 'ground', 'matter', 'core'), 'shell/ground/matter/core');

  const features = [];
  for (const root of [path.join(desktop, 'features'), extra].filter(Boolean)) {
    const found = scanFeatures(root);
    for (const p of found.problems) left.push({ id: p.folder, why: 'faulty', detail: p.why });
    for (const f of found.features) {
      const why = features.some(x => x.id === f.id) ? 'twice' : f.phone === false ? 'no-phone' : f.connectors.length ? 'connector' : '';
      if (why) { left.push({ id: f.id, name: f.name, why }); continue; }
      features.push(f);
      tree(path.join(root, f.id), 'features/' + f.id);
    }
  }
  if (!features.length) throw new Error('no feature can run on the phone');
  const app = JSON.stringify({ format: 'hex-phone-features', version: 1, features, left }, null, 1) + '\n';
  fs.writeFileSync(path.join(out, 'shell', 'features.json'), app);
  files.push({ to: 'shell/features.json', from: null, sha256: sha256(app) });
  files.sort((a, b) => (a.to < b.to ? -1 : 1));
  fs.writeFileSync(mark, JSON.stringify({ format: 'hex-phone-build', version: 1, features: features.map(f => f.id), left, files }, null, 1) + '\n');
  return { out, files, features, left };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = n => { const i = process.argv.indexOf(n); return i < 0 ? undefined : path.resolve(process.argv[i + 1]); };
  const r = build({ out: arg('--out'), extra: arg('--features') });
  console.log(`${r.files.length} files in ${r.out}; features: ${r.features.map(f => f.id).join(', ')}; left out: ${r.left.map(l => l.id + ' (' + l.why + ')').join(', ') || 'none'}`);
}
