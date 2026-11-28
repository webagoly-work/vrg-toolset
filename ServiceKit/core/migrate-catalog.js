#!/usr/bin/env node
// ServiceKit catalogue migration: v1 ("version": "1.x", no format) -> v2 { format: "vrg-kit-catalog", version: 2 }.
//
//   node core/migrate-catalog.js                    migrate core/catalog.json in place (backup: core/catalog.v1.json,
//                                                   and refresh launcher/data/catalog.js)
//   node core/migrate-catalog.js --in a.json --out b.json   migrate one file to another (no backup, no catalog.js)
//   node core/migrate-catalog.js --check [--in f]   validate only, exit 1 on a problem
//
// A v2 input is validated and written back unchanged (unknown fields round-trip).
// The same mapping is implemented in PowerShell in kit.ps1 (ConvertTo-KitCatalogV2) for in-memory v1 reading;
// core/test/test-sk1.ps1 checks that both give the same result. Change both together.
'use strict';
const fs = require('fs');
const path = require('path');

const FORMAT = 'vrg-kit-catalog';
const VERSION = 2;
const RELEASE = '2.0.0';
const TYPE_MAP = { url: 'url', github: 'github-latest', scrape: 'scrape', sfrss: 'sfrss', manual: 'inbox' };
const SOURCE_TYPES = ['url', 'github-tag', 'github-latest', 'scrape', 'sfrss', 'winget', 'scoop-manifest', 'mirror',
  'archive-org', 'wayback', 'inbox'];
const ARCHES = ['x64', 'x86', 'arm64', 'any'];
const KINDS = ['zip', '7z', 'sfx', 'exe', 'msi', 'inno', 'nsis', 'installer', 'iso', 'msix'];
const RUNGS = ['A', 'B', 'C', 'D'];
const OS_WIN7 = '6.1.7601';
const OS_LEGACY_MAX = '6.3.9600';
const OS_WIN10 = '10.0.10240';
const CONTAINER_KEYS = ['strip', 'subdir'];      // install options of a part, not of one source

// ------------------------------------------------------------------ mapping helpers (mirror these in kit.ps1)
function reEscape(s) { return s.replace(/([.*+?^${}()|[\]\\])/g, '\\$1'); }

function hintText(src) {
  return ['url', 'asset', 'regex', 'file', 'path', 'inbox'].map(k => (typeof src[k] === 'string' ? src[k] : '')).join(' ');
}

function archOf(text, kind) {
  if (kind === 'iso') return 'any';                // boot media: not run on this PC
  if (/arm64|aarch64/i.test(text)) return 'arm64';
  if (/x86_64|x64|amd64|w64|win64|64-?bit|(^|[-_.\/\\])64([-_.\/\\]|$)/i.test(text)) return 'x64';
  if (/x86|w32|win32|mingw32|32-?bit|(^|[-_.\/\\])32([-_.\/\\]|$)/i.test(text)) return 'x86';
  return 'any';
}

function urlVersion(src) {
  if ((src.type || 'url') !== 'url' || typeof src.url !== 'string') return null;
  const m = /(?:^|[\/\-_v.])v?(\d+\.\d+(?:\.\d+)*)(?=$|[\/\-_]|\.[a-zA-Z])/.exec(src.url);
  return m ? m[1] : null;
}

function urlFileName(src) {
  if (typeof src.file === 'string' && src.file) return src.file;
  if (typeof src.url !== 'string') return null;
  let p;
  try { p = new URL(src.url).pathname; } catch (e) { return null; }
  const seg = p.split('/').pop();
  try { return decodeURIComponent(seg); } catch (e) { return seg; }
}

function nameToRegex(name) {
  const esc = reEscape(name).replace(/(?<=[-_v.])\d+(?:\\\.\d+)+/g, '[\\d.]+');
  return '^' + esc + '$';
}

function inboxFor(src) {
  const t = src.type || 'url';
  let r = null;
  if (t === 'manual') r = src.inbox || null;
  else if (t === 'github') r = src.asset || null;
  else if (t === 'sfrss') r = src.regex || null;
  else if (t === 'scrape') r = (src.regex || '').replace(/^https\?:\/\/\[\^[^\]]*\]\*/, '') || null;
  else if (t === 'url') { const n = urlFileName(src); r = n ? nameToRegex(n) : null; }
  if (r && !r.endsWith('$')) r += '$';
  return r;
}

function mirrorRungs(src) {
  const file = (src.type || 'url') === 'url' ? urlFileName(src) : null;
  return [
    { rung: 'B', type: 'mirror', mirror: 'usb', file: file },
    { rung: 'C', type: 'mirror', mirror: 'ubuntu', file: file },
  ];
}

// One v1 source -> { container options, v2 sources[] }.
function convertSource(src) {
  const t = src.type || 'url';
  const opts = {};
  const rest = {};
  for (const k of Object.keys(src)) {
    if (CONTAINER_KEYS.includes(k)) opts[k] = src[k];
    else if (k !== 'type') rest[k] = src[k];
  }
  const sources = [];
  if (t === 'manual') {
    sources.push(...mirrorRungs(src));
    sources.push(Object.assign({ rung: 'D', type: 'inbox' }, rest));
  } else {
    sources.push(Object.assign({ rung: 'A', type: TYPE_MAP[t] || t }, rest));
    sources.push(...mirrorRungs(src));
    sources.push({ rung: 'D', type: 'inbox', inbox: inboxFor(src) });
  }
  return { opts, sources };
}

function convertBuild(pkg, srcAll, format, id, minOs, maxOs) {
  const list = Array.isArray(srcAll) ? srcAll : [srcAll];
  const kind = format || 'zip';
  let arch = 'any';
  let version = null;
  for (const s of list) {
    if (arch === 'any') arch = archOf(hintText(s), kind);
    if (version === null) version = urlVersion(s);
  }
  const elevate = (pkg.apps || []).some(a => a && a.admin === true);
  const b = {
    id, version, arch, minOs, maxOs, editions: null, kind,
    sha256: null, size: null, signer: null,
    license: { spdx: null, redistributable: 'unknown', eulaUrl: null },
  };
  if (Array.isArray(srcAll)) {
    b.parts = list.map((s, i) => { const c = convertSource(s); return Object.assign({ n: i + 1 }, c.opts, { sources: c.sources }); });
  } else {
    const c = convertSource(srcAll);
    Object.assign(b, c.opts);
    b.sources = c.sources;
  }
  b.install = { mode: kind === 'installer' ? 'installer' : 'portable', args: null, elevate, successCodes: [0] };
  b.uninstall = { match: null, quiet: null, msiProductCode: null, userData: [], purgeDefault: false };
  return b;
}

function convertPackage(p) {
  const builds = [];
  const hasLegacy = p.legacy && typeof p.legacy === 'object' && p.legacy.source;
  if (hasLegacy) {
    builds.push(convertBuild(p, p.source, p.format, 'main', OS_WIN10, null));
    builds.push(convertBuild(p, p.legacy.source, p.legacy.format || p.format, 'legacy', OS_WIN7, OS_LEGACY_MAX));
  } else {
    builds.push(convertBuild(p, p.source, p.format, 'main', p.win7 === 'no' ? OS_WIN10 : OS_WIN7, null));
  }
  // Every v1 field stays (source/format/win7/legacy are the compatibility summary the dashboard reads).
  return Object.assign({}, p, { builds });
}

function migrate(v1) {
  const out = { format: FORMAT, version: VERSION, release: RELEASE, migratedFrom: String(v1.version) };
  for (const k of Object.keys(v1)) {
    if (k === 'version' || k === 'format') continue;
    out[k] = k === 'packages' ? v1.packages.map(convertPackage) : v1[k];
  }
  return out;
}

// ------------------------------------------------------------------ reading / validation
function detect(cat) {
  if (!cat || typeof cat !== 'object' || Array.isArray(cat)) throw new Error('not a JSON object');
  if ('format' in cat) {
    if (cat.format !== FORMAT) throw new Error('unknown format "' + cat.format + '" (expected ' + FORMAT + ')');
    if (cat.version !== VERSION) throw new Error('unsupported ' + FORMAT + ' version ' + cat.version + ' (this tool knows ' + VERSION + ')');
    return 2;
  }
  if (typeof cat.version === 'string' && /^1\./.test(cat.version)) return 1;
  throw new Error('not a ServiceKit catalogue (no format, version "' + cat.version + '")');
}

function validate(cat) {
  const errs = [];
  if (!Array.isArray(cat.packages)) errs.push('packages[] missing');
  const ids = new Set();
  for (const p of cat.packages || []) {
    const at = 'package ' + p.id;
    if (!p.id) errs.push('package without id');
    if (ids.has(p.id)) errs.push(at + ': duplicate id');
    ids.add(p.id);
    if (!Array.isArray(p.builds) || !p.builds.length) { errs.push(at + ': builds[] missing'); continue; }
    for (const b of p.builds) {
      const bt = at + ' build ' + b.id;
      if (!ARCHES.includes(b.arch)) errs.push(bt + ': bad arch ' + b.arch);
      if (!KINDS.includes(b.kind)) errs.push(bt + ': bad kind ' + b.kind);
      for (const k of ['minOs', 'maxOs']) {
        if (b[k] !== null && b[k] !== undefined && !/^\d+\.\d+(\.\d+)?$/.test(b[k])) errs.push(bt + ': bad ' + k + ' ' + b[k]);
      }
      const groups = Array.isArray(b.parts) ? b.parts.map(x => x.sources) : [b.sources];
      if (Array.isArray(b.parts) && Array.isArray(b.sources)) errs.push(bt + ': both parts[] and sources[]');
      for (const g of groups) {
        if (!Array.isArray(g) || !g.length) { errs.push(bt + ': empty sources[]'); continue; }
        for (const s of g) {
          if (!RUNGS.includes(s.rung)) errs.push(bt + ': bad rung ' + s.rung);
          if (!SOURCE_TYPES.includes(s.type)) errs.push(bt + ': bad source type ' + s.type);
          if (s.type === 'mirror' && !s.mirror) errs.push(bt + ': mirror source without mirror id');
        }
        if (g[g.length - 1].type !== 'inbox') errs.push(bt + ': last source is not the inbox');
      }
    }
  }
  return errs;
}

function writeJson(file, obj) { fs.writeFileSync(file, JSON.stringify(obj, null, 1), 'utf8'); }

// ------------------------------------------------------------------ CLI
function main(argv) {
  const args = { in: null, out: null, check: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--in') args.in = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--check') args.check = true;
    else { console.error('Unknown argument: ' + a); return 2; }
  }
  const def = path.join(__dirname, 'catalog.json');
  const inFile = args.in || def;
  const inPlace = !args.in && !args.out;
  let cat;
  try { cat = JSON.parse(fs.readFileSync(inFile, 'utf8').replace(/^﻿/, '')); }
  catch (e) { console.error('FAIL read ' + inFile + ': ' + e.message); return 1; }
  let kind;
  try { kind = detect(cat); } catch (e) { console.error('FAIL ' + inFile + ': ' + e.message); return 1; }
  const v2 = kind === 1 ? migrate(cat) : cat;
  const errs = validate(v2);
  if (errs.length) { errs.forEach(e => console.error('FAIL ' + e)); return 1; }
  const nb = v2.packages.reduce((n, p) => n + p.builds.length, 0);
  if (args.check) { console.log('OK ' + inFile + ': v' + kind + ', ' + v2.packages.length + ' packages, ' + nb + ' builds'); return 0; }

  const outFile = args.out || inFile;
  if (inPlace && kind === 1) {
    const bak = path.join(__dirname, 'catalog.v1.json');
    if (!fs.existsSync(bak)) fs.copyFileSync(inFile, bak);
    else console.log('Backup already exists, kept: ' + bak);
  }
  writeJson(outFile, v2);
  if (inPlace) {
    const js = path.join(__dirname, '..', 'launcher', 'data', 'catalog.js');
    if (fs.existsSync(js)) {
      // Keep the install state Setup wrote there (file:// dashboard mode); only the catalogue line changes.
      // Everything from the KIT_INSTALLED line on is kept as it is (KIT_INSTALLED, KIT_RESULTS and any later state).
      const old = fs.readFileSync(js, 'utf8');
      const at = old.indexOf('\nwindow.KIT_INSTALLED = ');
      let rest = 'window.KIT_INSTALLED = {};\n';
      if (at >= 0) { rest = old.slice(at + 1); if (!/\n$/.test(rest)) rest += '\n'; }
      fs.writeFileSync(js, 'window.KIT_CATALOG = ' + JSON.stringify(v2) + ';\n' + rest, 'utf8');
    }
  }
  console.log((kind === 1 ? 'Migrated v1 -> v2: ' : 'Already v2, rewritten: ') + outFile + ' (' + v2.packages.length + ' packages, ' + nb + ' builds)');
  return 0;
}

module.exports = { migrate, validate, detect, convertPackage, archOf, inboxFor, urlVersion, nameToRegex, FORMAT, VERSION };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
