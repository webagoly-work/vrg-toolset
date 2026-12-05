#!/usr/bin/env node
// Mobile/catalogue/desk-gen.js — the VRG Desktop's User-level catalog for the phone's Asztal (WP M19).
//
// The source is the Desktop's catalog, launcher/vrg-catalog.json (CLAUDE.md: the catalog says what exists). Every
// item with level "user" becomes one DeskUnit in kit-core/.../DeskCatalog.kt, with how it reaches the phone (REACH,
// the same table as docs/mobile/PARITY.md). It also writes the Kommand fixture: queries run through the Desktop
// palette's own search() (Dashboard/shell/lib/palette.js), which KommandTest replays against the Kotlin port.
//
//   node Mobile/catalogue/desk-gen.js            (writes DeskCatalog.kt, DeskSheets.kt + Mobile/tests/fixtures/kommand.json)
//   node Mobile/catalogue/desk-gen.js --check    (exit 1 when either is out of date; mobile.cmd test runs it)
//
// It also writes DeskSheets.kt: the Desktop's User-level Lapok presets (Dashboard/config/sheets.json, WP M20) as they are, on
// the Desktop's 4 x 4 grid; the phone fits them onto its own grid (Sheets.fitPreset, D-16).
//
// A user unit missing from REACH fails the run: a new Desktop unit needs a line here and in PARITY.md.
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..', '..');
const CATALOG = path.join(REPO, 'launcher', 'vrg-catalog.json');
const OUT = path.join(REPO, 'Mobile', 'android', 'kit-core', 'src', 'main', 'kotlin', 'hu', 'vrg', 'mobile', 'core', 'DeskCatalog.kt');
const FIXTURE = path.join(REPO, 'Mobile', 'tests', 'fixtures', 'kommand.json');
const SHEETS = path.join(REPO, 'Dashboard', 'config', 'sheets.json');
const OUT_SHEETS = path.join(path.dirname(OUT), 'DeskSheets.kt');
const OUT_APPS = path.join(path.dirname(OUT), 'DeskApps.kt');
const palette = require(path.join(REPO, 'Dashboard', 'shell', 'lib', 'palette.js'));

// unit id -> [reach, target]. reach: native (a feature id, or the frame: kompakt / kommand / browser),
// webapp (an M21 app id), pc (a feature id that goes through the relay, or port:<n> through M8), none (with why).
const REACH = {
  'desktop': ['native', 'desk'],
  'facility': ['webapp', 'facility'],          // VRG Létesítmény (Facility/): the isometric map; on the phone a room shows its consoles, opening one is the Asztal's (PARITY #44)
  'view-dashboard': ['native', 'kompakt'],
  'view-desktop': ['native', 'desk'],
  'palette': ['native', 'kommand'],
  'quick': ['native', 'kommand'],
  'workspaces': ['native', 'sheets'],
  'notifications': ['native', 'inbox'],
  'settings': ['native', 'settings'],
  'phone': ['native', 'pair'],                 // WP-49: the Desktop's Telefon panel <-> the phone's QR scanner (home button)
  'planner': ['webapp', 'planner'],
  'client-preview': ['webapp', 'planner'],
  'workflow-kit': ['pc', 'pcwin'],
  'calc-panel': ['webapp', 'calc-panel'],
  'calc-general': ['webapp', 'calc-general'],
  'calc-led': ['webapp', 'calc-led'],
  'inventory': ['webapp', 'inventory'],
  'valena': ['webapp', 'valena'],
  'buildtree': ['webapp', 'buildtree'],
  'bridge': ['pc', 'pcwin'],
  'jobs': ['pc', 'pcwin'],
  'files': ['pc', 'pcwin'],
  'archive': ['native', 'archive'],
  'sketcher': ['native', 'sketch'],               // VRG Sketcher: the phone is where it captures (WP M24-M31)
  'sketcher.house3d': ['native', 'sketch'],       // Ház 3D (M63): the phone's part is the Sketcher's walk-round capture; COLMAP runs on the PC
  'mindmap': ['webapp', 'mindmap'],
  'web': ['native', 'web'],                    // the Asztal's Böngésző pane = the phone's Böngésző (WP M68)
  'browser': ['webapp', 'browser'],            // VRG Böngésző (Browser/): the same app as on the Desktop; its pages open in the phone's Böngésző (M68)
  'mail': ['none', 'a PC levelezése a PC saját Gmail-belépésén fut; a telefonon a saját levelezője nyílik'],
  'search': ['none', 'a belső keresés a PC Asztalának indexén fut; egy későbbi munkacsomag'],
  'feed': ['none', 'a hírfolyam az Asztalban fut a PC-n, gyorsítótárral; a telefonon nem (D-18)'],
  'map': ['pc', 'port:8802'],
  'weather': ['native', 'weather'],               // VRG Időjárás (M44): the phone's own small version of the hub, with the same field rules
  'console': ['pc', 'port:8133'],
  'mobile': ['none', 'ez maga a telefon'],
  'servicekit': ['none', 'eszköz a padon, egy későbbi munkacsomag'],
  'rajztar': ['none', 'a Rajztár Stúdió a PC-n fut (tervcsomag, rajzlap, rajzjel); a telefonon egy későbbi munkacsomag'],
  'stack.search': ['native', 'stack'],
  'layer.i': ['native', 'stack'],
  'layer.f': ['native', 'kompakt'],
  'layer.q': ['native', 'stack'],
  'layer.k': ['native', 'stack'],              // K · Kisokos 3D, the same Stack page as 'kisokos' (START R → S)
  'konnektom-labor': ['native', 'stack'],
  'kisokos': ['native', 'stack'],               // VRG Kisokos: its 3D page is a Stack page (K layer, START R → S); on the phone through M17 Rétegverem
};

// queries for the fixture: prefixes, accents, two words, misses, English
const QUERIES = ['', 'pla', 'kalk', 'kalkulator', 'led', 'arkalk', 'pan anyag', 'keszlet', 'inv', 'asztal', 'ertesites',
  'fajl', 'files', 'rete', 'map', 'terkep', 'vrg', 'vrg m', 'beall', 'set', 'zzz', 'q dont', 'archiv', 'valena valaszto', 'munka'];

const kt = s => JSON.stringify(String(s)).replace(/\$/g, '\\$');

function units() {
  const c = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
  const out = [];
  for (const it of c.items) {
    if (it.level !== 'user') continue;
    const r = REACH[it.id];
    if (!r) throw new Error(`desk-gen: user unit "${it.id}" has no REACH line (and no row in docs/mobile/PARITY.md)`);
    out.push({ id: it.id, hu: it.title.hu, en: it.title.en || '', group: it.group, icon: it.icon || '', reach: r[0], target: r[1] });
  }
  for (const id of Object.keys(REACH)) if (!out.some(u => u.id === id)) throw new Error(`desk-gen: REACH names "${id}", which is not a user unit any more`);
  const groups = Object.entries(c.groups).filter(([g]) => out.some(u => u.group === g)).map(([g, v]) => ({ id: g, hu: v.hu }));
  return { out, groups };
}

function kotlin({ out, groups }) {
  const L = [];
  L.push('package hu.vrg.mobile.core', '');
  L.push('// GENERATED by Mobile/catalogue/desk-gen.js from launcher/vrg-catalog.json — do not edit by hand.');
  L.push('// The VRG Desktop\'s User-level units and how each reaches the phone (docs/mobile/PARITY.md, WP M19).', '');
  L.push('object DeskCatalog {');
  L.push('    /** The Desktop\'s groups, in its order, that hold a User-level unit. */');
  L.push('    val GROUPS: List<Pair<String, String>> = listOf(');
  for (const g of groups) L.push(`        ${kt(g.id)} to ${kt(g.hu)},`);
  L.push('    )', '');
  L.push('    val UNITS: List<DeskUnit> = listOf(');
  for (const u of out) L.push(`        DeskUnit(${kt(u.id)}, ${kt(u.hu)}, ${kt(u.en)}, ${kt(u.group)}, ${kt(u.icon)}, Reach.${u.reach.toUpperCase()}, ${kt(u.target)}),`);
  L.push('    )');
  L.push('}', '');
  return L.join('\n');
}

function fixture({ out }) {
  // the same item shape the palette searches: { id, hu, en }; recent use reorders ties
  const items = out.map(u => ({ id: 'cat:' + u.id, hu: u.hu, en: u.en }));
  const recent = ['cat:calc-led', 'cat:inventory'];
  const cases = QUERIES.map(q => ({ q, ids: palette.search(items, q, recent).map(x => x.id) }));
  const folds = ['Általános Villanyszerelő', 'ŐRSÉG zár', 'Ügyfélnézet', 'Kódváros · ONLINE'].map(s => ({ s, fold: palette.fold(s), words: palette.words(s) }));
  return JSON.stringify({ about: 'GENERATED by Mobile/catalogue/desk-gen.js: Dashboard/shell/lib/palette.js search() on the Desk catalog', items, recent, cases, folds }, null, 1) + '\n';
}

function sheetsKotlin() {
  const cfg = JSON.parse(fs.readFileSync(SHEETS, 'utf8'));
  const L = [];
  L.push('package hu.vrg.mobile.core', '');
  L.push('// GENERATED by Mobile/catalogue/desk-gen.js from Dashboard/config/sheets.json — do not edit by hand.');
  L.push('// The Desktop\'s User-level Lapok presets on its 4 × 4 grid (WP M20); the phone fits them with Sheets.fitPreset (D-16).', '');
  L.push('object DeskSheets {');
  L.push('    val PRESETS: List<SheetPreset> = listOf(');
  for (const p of cfg.presets) {
    if (p.level !== 'user') continue;
    L.push(`        SheetPreset(${kt(p.id)}, ${kt(p.hu)}, listOf(`);
    for (const w of p.wins) L.push(`            PresetWin(${kt(w.open)}, ${kt(JSON.stringify(w.state || {}))}, ${w.c}, ${w.r}, ${w.w}, ${w.h}),`);
    L.push(`        )${p.focus === undefined ? '' : ', ' + p.focus}),`);
  }
  L.push('    )');
  L.push('}', '');
  return L.join('\n');
}

// DeskApps.kt (WP M21): every webapp target of the user units, with the page and the folders the Desktop's own appTarget() gives it
// (Dashboard/shell/lib/catalog.js: the app's folder + shared/, a repo-root page alone). The phone serves exactly that set.
function appsKotlin({ out }) {
  const build = require(path.join(REPO, 'Dashboard', 'build.js'));
  const { createCatalog } = require(path.join(REPO, 'Dashboard', 'shell', 'lib', 'catalog.js'));
  const { KINDS } = require(path.join(REPO, 'Dashboard', 'shell', 'lib', 'layout.js'));
  const C = build.collect();
  const cat = createCatalog({ file: CATALOG, collect: () => C, kinds: KINDS });
  cat.load();
  const ids = [...new Set(out.filter(u => u.reach === 'webapp').map(u => u.target))];
  const L = [];
  L.push('package hu.vrg.mobile.core', '');
  L.push('// GENERATED by Mobile/catalogue/desk-gen.js from launcher/vrg-catalog.json — do not edit by hand.');
  L.push('// The Desktop\'s in-shell HTML apps a User sees, with the page and the folders the Desktop serves them (catalog.js appTarget, WP M21).', '');
  L.push('object DeskApps {');
  L.push('    val ALL: List<DeskApp> = listOf(');
  for (const id of ids) {
    const t = cat.appTarget(id, { repo: REPO, expand: s => C.expand(s) });
    if (!t || t.root) throw new Error(`desk-gen: webapp "${id}" is not an in-repo app of the Desktop catalog`);
    const unit = out.find(u => u.id === id) || out.find(u => u.target === id);
    L.push(`        DeskApp(${kt(id)}, ${kt(unit.hu)}, ${kt(t.page)}, listOf(${t.allow.map(kt).join(', ')})),`);
  }
  L.push('    )');
  L.push('}', '');
  return L.join('\n');
}

const data = units();
const files = [[OUT, kotlin(data)], [FIXTURE, fixture(data)], [OUT_SHEETS, sheetsKotlin()], [OUT_APPS, appsKotlin(data)]];
if (process.argv.includes('--check')) {
  let bad = 0;
  for (const [f, s] of files) {
    const now = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : '';
    if (now !== s) { console.log('out of date: ' + path.relative(REPO, f) + '  (run node Mobile/catalogue/desk-gen.js)'); bad++; }
  }
  if (!bad) console.log(`ok DeskCatalog.kt + kommand.json + DeskSheets.kt + DeskApps.kt match the catalog (${data.out.length} user units)`);
  process.exit(bad ? 1 : 0);
}
for (const [f, s] of files) fs.writeFileSync(f, s);
console.log(`wrote DeskCatalog.kt + kommand.json + DeskSheets.kt + DeskApps.kt (${data.out.length} user units, ${QUERIES.length} queries)`);
