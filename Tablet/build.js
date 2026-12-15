#!/usr/bin/env node
// VRG Tablet (TT workline) build: the other side of the VRG Desktop, as one offline page.
//   node Tablet/build.js            write Tablet/dist/vrg-tablet.html
//   node Tablet/build.js --check    exit 1 when the written page is behind the catalog / registry / sources
// What exists comes from the Facility model (Facility/build.js → launcher/vrg-catalog.json + launcher/vrg-menu.json), so a
// building opens exactly what the Facility room and the Asztal open. Tablet/campus.json is only the campus plan.
// three.js comes from Vendor/three (node tools/fetch-vendor.js three); MIT, its licence header travels with it.
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');

const ROOT = __dirname, REPO = path.resolve(ROOT, '..');
const OUT = path.join(ROOT, 'dist', 'vrg-tablet.html');
const CAMPUS = path.join(ROOT, 'campus.json');

function readCampus(file = CAMPUS) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (j.format !== 'vrg-tablet-campus') throw new Error('campus.json: unknown format ' + j.format);
  if (j.version !== 1) throw new Error('campus.json: unknown version ' + j.version);
  return j;
}

// Vendor/ is gitignored: a worktree has none, so fall back to the main checkout's (git common dir's parent)
function vendorDir() {
  const own = path.join(REPO, 'Vendor', 'three');
  if (fs.existsSync(path.join(own, 'build', 'three.module.min.js'))) return own;
  try {
    const common = cp.execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: REPO, encoding: 'utf8' }).trim();
    const main = path.join(path.resolve(REPO, common), '..', 'Vendor', 'three');
    if (fs.existsSync(path.join(main, 'build', 'three.module.min.js'))) return main;
  } catch (e) { /* no git: fall through */ }
  throw new Error('Vendor/three is missing — run from the repo root: node tools/fetch-vendor.js three');
}
function threeAsObject(src) {
  const m = /export\s*\{([^}]*)\}\s*;?\s*$/.exec(src);
  if (!m) throw new Error('three.module.min.js: final export list not found — did the build layout change?');
  const pairs = m[1].split(',').map(s => s.trim()).filter(Boolean).map(s => { const p = s.split(/\s+as\s+/); return `${p[1] || p[0]}:${p[0]}`; });
  return `const THREE=(()=>{\n${src.slice(0, m.index)}\nreturn{${pairs.join(',')}};\n})();\n`;
}

const KIND_OF = { warehouse: 'folder', silo: 'folder', provider: 'provider', dock: 'provider' };

// Facility's links are relative to Facility/dist; rebase them onto Tablet/dist (http links stay as they are)
const FAC_DIST = path.join(REPO, 'Facility', 'dist');
function rebase(href) {
  if (!href || /^[a-z]+:/i.test(href)) return href || null;
  const abs = path.resolve(FAC_DIST, decodeURIComponent(href));
  return path.relative(path.dirname(OUT), abs).split(path.sep).map(encodeURIComponent).join('/');
}

function model({ C, facility, campus }) {
  const arche = (r, fallback) => campus.special[r.id] || campus.archetypes[r.type] || fallback || 'shed';
  const unitOut = u => ({ id: u.id, hu: u.hu, en: u.en, type: u.type, label: u.label, level: u.level, status: u.status, icon: u.icon,
    opens: !!(u.opens || u.via), href: rebase(u.href), note: u.note || '', brief: (u.feature && u.feature.brief) || '' });
  const districts = campus.districts.map(d => {
    const f = facility.floors.find(x => x.id === d.floor);
    if (!f) throw new Error('campus.json: no Facility floor ' + d.floor);
    const buildings = f.rooms.map(r => {
      const a = arche(r);
      return { ...unitOut(r), archetype: a, kind: KIND_OF[a] || (r.type === 'third-party application' ? 'provider' : 'app'),
        consoles: r.consoles.map(c => ({ ...unitOut(c), kind: c.type === 'third-party application' ? 'provider' : (c.id.startsWith('srv:') ? 'server' : 'app') })) };
    });
    for (const m of campus.meta.filter(m => m.district === d.id))
      buildings.push({ id: m.id, hu: m.hu, en: m.en, type: 'meta', label: 'meta', level: 'user', status: 'live', icon: '◇',
        opens: true, href: null, note: m.brief, brief: m.brief, archetype: 'meta', kind: 'meta', does: m.does, arg: m.arg, consoles: [] });
    return { id: d.id, floor: d.floor, code: f.code, hu: d.hu, en: d.en, plant: d.plant, floorHu: f.hu, brief: f.brief, at: d.at, cols: d.cols, page: d.page, buildings };
  });
  const units = districts.reduce((n, d) => n + d.buildings.reduce((m, b) => m + 1 + b.consoles.length, 0), 0);
  return {
    format: 'vrg-tablet', version: 1, built: facility.catalogVersion + '/' + facility.menuVersion, units,
    districts, pages: campus.pages, archetypes: campus.archetypeInfo, levels: facility.levels, groups: facility.groups,
    servers: C.menu.servers.map(s => ({ id: s.id, key: String(s.key), name: s.name, port: s.port, open: s.open || '/' })),
  };
}

function render(data) {
  const three = vendorDir();
  const pkg = JSON.parse(fs.readFileSync(path.join(three, 'package.json'), 'utf8'));
  const header = `/* three.js r${pkg.version.split('.')[1]} (npm three@${pkg.version}) — https://threejs.org\n   The MIT License — Copyright © 2010-2024 three.js authors */\n`;
  const src = path.join(ROOT, 'src');
  const mods = fs.readdirSync(src).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
  const ours = mods.map(f => `// ==== Tablet/src/${f}\n` + fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
  const script = header + threeAsObject(fs.readFileSync(path.join(three, 'build', 'three.module.min.js'), 'utf8')) + ours;
  if (/<\/script/i.test(script)) throw new Error('a literal </script inside the module would end it early');
  try { new (require('vm').Script)(script, { filename: 'tablet-module.js' }); }
  catch (e) { throw new Error('the page script does not parse:\n' + e.stack.split('\n').slice(0, 4).join('\n')); }
  const css = fs.readFileSync(path.join(REPO, 'shared', 'fekete', 'fekete.css'), 'utf8') + '\n' + fs.readFileSync(path.join(src, 'tablet.css'), 'utf8');
  return fs.readFileSync(path.join(src, 'shell.html'), 'utf8')
    .replace('/*__CSS__*/', () => css)
    .replace('/*__TABLET_DATA__*/null', () => JSON.stringify(data).replace(/</g, '\\u003c'))
    .replace('/*__SCRIPT__*/', () => script);
}

function build() {
  const { collect } = require(path.join(REPO, 'Dashboard', 'build.js'));
  const F = require(path.join(REPO, 'Facility', 'build.js'));
  const C = collect({ localOptional: true });
  const facility = F.model({ C, levels: F.readLevels() });
  return { html: render(model({ C, facility, campus: readCampus() })) };
}

if (require.main === module) {
  const { html } = build();
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (cur !== html) { console.log('Tablet: dist is behind, run node Tablet/build.js'); process.exit(1); }
    console.log('Tablet: dist is current'); process.exit(0);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html);
  const d = JSON.parse(html.match(/<script id="tablet-data" type="application\/json">([\s\S]*?)<\/script>/)?.[1] || 'null') || {};
  console.log('Tablet: ' + path.relative(REPO, OUT) + ' · ' + (d.units || '?') + ' units in ' + ((d.districts || []).length) + ' districts · ' + (html.length / 1024).toFixed(0) + ' KB');
}

module.exports = { model, render, readCampus, build, OUT };
