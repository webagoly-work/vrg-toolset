#!/usr/bin/env node
// VRG Facility (Létesítmény) build: the catalog stacked as an isometric sci-fi facility, every unit a clickable room.
//   node Facility/build.js            write Facility/dist/vrg-facility.html (the map), vrg-facility-side.html (the section, from Facility/side)
//                                    and vrg-facility-phone.html (the section on the phone: side/'s picture, phone/'s page)
//   node Facility/build.js --check    exit 1 when a written page is behind its sources (catalog, registry, template, side/)
// What exists comes from launcher/vrg-catalog.json and launcher/vrg-menu.json, read through the Desktop's own collect()
// (Dashboard/build.js) and catalog.resolve() (Dashboard/shell/lib/catalog.js), so a room opens exactly what the Asztal opens.
// Facility/levels.json is only the floor plan. The page carries no absolute path: a fallback link is repo-relative or http.
'use strict';
const fs = require('fs'), path = require('path');

const REPO = path.resolve(__dirname, '..');
const SRC = path.join(__dirname, 'src', 'facility.html');
const OUT = path.join(__dirname, 'dist', 'vrg-facility.html');
const LEVELS = path.join(__dirname, 'levels.json');
const MARK = '/*__FACILITY_DATA__*/null';
const PARTS = { '/*__LIVE_CSS__*/': 'live.css', '/*__LIVE_JS__*/': 'live.js' };   // the live view, inlined: the page stays one file

const SIDE = path.join(__dirname, 'side'), SIDE_OUT = path.join(__dirname, 'dist', 'vrg-facility-side.html');
// the section's scripts, in the order they need each other; the room kinds are every rooms-*.js, by name
const SIDE_JS = () => ['path', 'services', 'plan', 'assign', 'kit', 'people', 'rooms', ...fs.readdirSync(SIDE).filter(f => /^rooms-[a-z]+\.js$/.test(f)).sort().map(f => f.slice(0, -3)), 'world', 'scene', 'triggers', 'flows', 'view', 'demo', 'builder', 'ui'].filter(n => fs.existsSync(path.join(SIDE, n + '.js')));
const PHONE = path.join(__dirname, 'phone'), PHONE_OUT = path.join(__dirname, 'dist', 'vrg-facility-phone.html');
// the phone draws with the same files; what reads names, invents sessions, edits the building or is the PC's page stays out
const PHONE_JS = () => [...SIDE_JS().filter(n => !['assign', 'demo', 'builder', 'ui'].includes(n)).map(n => ['side', n]), ...['link', 'words', 'labels', 'ui'].map(n => ['phone', n])].flatMap(p => (p[1] === 'scene' ? [['phone', 'seats'], p] : [p]));

function readLevels(file = LEVELS) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (j.format !== 'vrg-facility-levels') throw new Error('levels.json: unknown format ' + j.format);
  if (j.version !== 1) throw new Error('levels.json: unknown version ' + j.version);
  return j;
}

// repo file → a link relative to Facility/dist; anything outside the repo → null (no absolute path is baked in)
function relLink(abs) {
  if (!abs || !fs.existsSync(abs)) return null;
  const r = path.relative(REPO, abs);
  if (!r || r.startsWith('..') || path.isAbsolute(r)) return null;
  return path.relative(path.dirname(OUT), abs).split(path.sep).map(encodeURIComponent).join('/');
}

function model({ C, levels }) {
  const { createCatalog, typeLabel } = require(path.join(REPO, 'Dashboard', 'shell', 'lib', 'catalog.js'));
  const cat = createCatalog({ file: path.join(REPO, 'launcher', 'vrg-catalog.json'), collect: () => C, kinds: [] });
  cat.load();
  const raw = cat.raw();
  const byId = new Map(raw.items.map(i => [i.id, i]));
  const isCat = it => it.type === 'category';
  const rootOf = it => { let x = it, n = 0; while (x.parent && byId.has(x.parent) && n++ < 20) { const p = byId.get(x.parent); if (isCat(p)) return p.id; x = p; } return x.id; };
  const floors = levels.floors;
  const taken = new Map(); floors.forEach((f, i) => (f.take || []).forEach(id => taken.set(id, i)));
  const floorOf = it => {
    if (taken.has(it.id)) return taken.get(it.id);
    const root = rootOf(it);
    if (taken.has(root)) return taken.get(root);
    let i = floors.findIndex(f => (f.roots || []).includes(root)); if (i >= 0) return i;
    i = floors.findIndex(f => (f.groups || []).includes(it.group)); if (i >= 0) return i;
    return floors.length - 1;
  };
  // a room: a taken item, a parentless item, or one whose parent is a dev:* category; everything else is a console in its owner's room
  const isRoom = it => !isCat(it) && (taken.has(it.id) || !it.parent || (byId.has(it.parent) && isCat(byId.get(it.parent))));
  const ownerOf = it => { let x = it, n = 0; while (!isRoom(x) && x.parent && byId.has(x.parent) && n++ < 20) x = byId.get(x.parent); return x; };

  const startChain = act => { const m = /^s:([^/]+)(?:\/(.+))?$/.exec(act || ''); return m ? 'START → ' + m[1] + (m[2] ? ' → ' + m[2] : '') : ''; };
  const featLink = fid => { const f = (C.data.features || []).find(x => x.id === fid); const l = f && (f.links || []).find(x => x && x.act); return l || null; };
  function fallback(id) {            // what a plain browser (no Desktop) can do with the unit
    const it = byId.get(id), L = (it && it.launch) || {};
    const r = cat.resolve(id);
    if (!r) return { href: null, note: L.view || L.frame || L.pane ? 'csak az Asztalban' : 'nincs mit megnyitni' };
    if (r.do === 'web') return { href: r.url, note: 'szerver :' + new URL(r.url).port };
    if (r.do === 'act') {
      const t = C.startActs[r.act] || {};
      if (t.path) { const h = relLink(C.expand(t.path)); if (h) return { href: h, note: startChain(r.act) }; }
      if (t.server) { const s = C.menu.servers.find(x => x.id === t.server); if (s) return { href: 'http://127.0.0.1:' + s.port + (s.open || '/'), note: startChain(r.act) }; }
      if (/^srv:/.test(r.act)) { const s = C.menu.servers.find(x => x.id === r.act.slice(4)); if (s) return { href: 'http://127.0.0.1:' + s.port + (s.open || '/'), note: 'szerver :' + s.port }; }
      if (L.feature) { const l = featLink(L.feature); const h = l && l.path && relLink(l.path); return { href: h || null, note: h ? 'mappa / dokumentum' : 'a START-ból vagy az Asztalból' }; }
      return { href: null, note: startChain(r.act) || 'az Asztalból' };
    }
    if (r.do === 'start') return { href: null, note: 'START → ' + r.key };
    return { href: null, note: 'csak az Asztalban' };
  }
  const feature = it => { const L = it.launch || {}; const f = L.feature && (C.data.features || []).find(x => x.id === L.feature); return f ? { title: f.title, brief: f.brief, tier: f.tier } : null; };
  const unit = it => {
    const fb = fallback(it.id);
    return { id: it.id, hu: it.title.hu, en: it.title.en, type: it.type, label: typeLabel(raw.types, it), level: it.level, status: it.status,
      group: it.group, icon: it.icon || '', app: !!(it.launch && it.launch.app), opens: !!cat.resolve(it.id), href: fb.href, note: fb.note, feature: feature(it) };
  };

  const out = floors.map(f => ({ id: f.id, code: f.code, hu: f.hu, en: f.en, brief: f.brief || '', rooms: [] }));
  const rooms = new Map();
  for (const it of raw.items) if (isRoom(it)) { const r = { ...unit(it), consoles: [] }; rooms.set(it.id, r); out[floorOf(it)].rooms.push(r); }
  for (const it of raw.items) if (!isCat(it) && !isRoom(it)) { const o = rooms.get(ownerOf(it).id); if (o) o.consoles.push(unit(it)); }
  // the registry's own lists that have no catalog id each: the local servers and the programs
  const srvRoom = rooms.get('servers'), progRoom = rooms.get('programs');
  if (srvRoom) for (const s of C.menu.servers) srvRoom.consoles.push({ id: 'srv:' + s.id, hu: s.name, en: s.name, type: 'service', label: 'szerver :' + s.port,
    level: 'dev', status: 'live', icon: String(s.key), opens: true, via: 'srv', href: 'http://127.0.0.1:' + s.port + (s.open || '/'), note: 'START → O → ' + s.key });
  if (progRoom) for (const p of C.menu.programs) { const act = 's:A/' + p.key; if (!C.startActs[act]) continue;
    progRoom.consoles.push({ id: 'act:' + act, hu: p.name, en: p.name, type: 'third-party application', label: 'program', level: 'all',
      status: p.optional ? 'beta' : 'live', icon: String(p.key), opens: true, via: 'act', href: null, note: 'START → A → ' + p.key }); }
  // a unit that opens nothing and has no consoles stays visible but dim; rooms are drawn biggest first per floor
  for (const f of out) f.rooms.sort((a, b) => (b.consoles.length - a.consoles.length) || a.hu.localeCompare(b.hu, 'hu'));
  const count = out.reduce((n, f) => n + f.rooms.reduce((m, r) => m + 1 + r.consoles.length, 0), 0);
  return { format: 'vrg-facility', version: 1, catalogVersion: raw.version, menuVersion: C.menu.version, units: count, floors: out,
    levels: raw.levels, groups: Object.fromEntries(Object.entries(raw.groups || {}).map(([k, g]) => [k, { hu: g.hu, en: g.en }])) };
}

function render(data, tpl = fs.readFileSync(SRC, 'utf8')) {
  if (!tpl.includes(MARK)) throw new Error('facility.html: the data mark is missing');
  for (const [mark, file] of Object.entries(PARTS)) {
    if (!tpl.includes(mark)) throw new Error("facility.html: the mark for " + file + " is missing");
    const text = fs.readFileSync(path.join(__dirname, "src", file), "utf8").replace(/\r\n/g, "\n");
    tpl = tpl.replace(mark, () => text);
  }
  return tpl.replace(MARK, () => JSON.stringify(data).replace(/</g, '\\u003c'));
}

function readSideLayout(file = path.join(SIDE, 'layout.json')) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (j.format !== 'vrg-facility-side') throw new Error('layout.json: unknown format ' + j.format);
  if (j.version !== 1) throw new Error('layout.json: unknown version ' + j.version);
  return j;
}
function buildSide() {
  const text = f => fs.readFileSync(path.join(SIDE, f), 'utf8').replace(/\r\n/g, '\n');
  const put = { '/*__SIDE_CSS__*/': text('side.css'), '/*__SIDE_LAYOUT__*/null': JSON.stringify(readSideLayout()).replace(/</g, '\\u003c'), '/*__SIDE_JS__*/': SIDE_JS().map(n => '// ---- side/' + n + '.js\n' + text(n + '.js')).join('\n').replace(/<\/script/g, '<\\/script') };
  let html = text('side.html');
  for (const [mark, body] of Object.entries(put)) { if (!html.includes(mark)) throw new Error('side.html: the mark ' + mark + ' is missing'); html = html.replace(mark, () => body); }
  return html;
}
function buildPhone() {
  const text = f => fs.readFileSync(path.join(PHONE, f), 'utf8').replace(/\r\n/g, '\n'), js = ([dir, n]) => '// ---- ' + dir + '/' + n + '.js\n' + fs.readFileSync(path.join(__dirname, dir, n + '.js'), 'utf8').replace(/\r\n/g, '\n');
  const put = { '/*__PHONE_CSS__*/': text('phone.css'), '/*__SIDE_LAYOUT__*/null': JSON.stringify(readSideLayout()).replace(/</g, '\\u003c'), '/*__PHONE_JS__*/': PHONE_JS().map(js).join('\n').replace(/<\/script/g, '<\\/script') };
  let html = text('phone.html');
  for (const [mark, body] of Object.entries(put)) { if (!html.includes(mark)) throw new Error('phone.html: the mark ' + mark + ' is missing'); html = html.replace(mark, () => body); }
  return html;
}

function build() {
  const { collect } = require(path.join(REPO, 'Dashboard', 'build.js'));
  const C = collect({ localOptional: true });
  return render(model({ C, levels: readLevels() }));
}

if (require.main === module) {
  const html = build(), side = buildSide(), phone = buildPhone();
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    const curSide = fs.existsSync(SIDE_OUT) ? fs.readFileSync(SIDE_OUT, 'utf8') : '';
    const curPhone = fs.existsSync(PHONE_OUT) ? fs.readFileSync(PHONE_OUT, 'utf8') : '';
    if (cur !== html || curSide !== side || curPhone !== phone) { console.log('Facility: dist is behind, run node Facility/build.js'); process.exit(1); }
    console.log('Facility: dist is current'); process.exit(0);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html); fs.writeFileSync(SIDE_OUT, side); fs.writeFileSync(PHONE_OUT, phone);
  const d = JSON.parse(html.match(/<script id="facility-data" type="application\/json">([\s\S]*?)<\/script>/)?.[1] || 'null') || {};
  console.log('Facility: ' + path.relative(REPO, OUT) + ' · ' + (d.units || '?') + ' units on ' + ((d.floors || []).length) + ' floors');
  console.log('Facility: ' + path.relative(REPO, SIDE_OUT) + ' · ' + readSideLayout().rooms.length + ' rooms, ' + Math.round(side.length / 1024) + ' KB');
  console.log('Facility: ' + path.relative(REPO, PHONE_OUT) + ' · ' + Math.round(phone.length / 1024) + ' KB');
}

module.exports = { model, render, readLevels, build, OUT, SRC, readSideLayout, buildSide, SIDE_OUT, buildPhone, PHONE_OUT };
