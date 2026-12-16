// Catalogue entries that come from a material list, not from an order document.
//
//   node tools/catalogue-add.js [<inventory root>]          (default: this folder's parent)
//
// Source: data/vrg-catalogue-additions.json ({ format: "vrg-catalogue-additions", version: 1 }).
// Each entry names a manufacturer and a manufacturer part number; it has no price,
// no vendor block, was never ordered and is not on hand. The vrg_id comes from the
// append-only registry through tools/ids.js under the key CAT-<MAKER>-<PART NO>,
// so a re-run reuses every id it handed out before.
//
// The script folds the entries into data/vrg-inventory.json, data/vrg-inventory.csv
// and EXPORT_vrg-inventory.txt. It is idempotent: rows it wrote before are replaced,
// nothing else is touched. `npm run data` runs it last, so a rebuild from the raw
// vendor documents keeps these entries.
const fs = require('fs'), path = require('path');
const { assign } = require('./ids.js');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const DATA = path.join(ROOT, 'data');
const SRC = path.join(DATA, 'vrg-catalogue-additions.json');
const KEY_PREFIX = 'CAT-';

// ------------------------------------------------------------------ read + check
function readAdditions(file) {
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (doc.format !== 'vrg-catalogue-additions') throw new Error('not a vrg-catalogue-additions file: ' + file);
  if (doc.version !== 1) throw new Error('unknown vrg-catalogue-additions version: ' + doc.version);
  const seen = new Set();
  for (const a of doc.items) {
    const where = a.key || JSON.stringify(a.megnevezes);
    if (!a.key || !a.key.startsWith(KEY_PREFIX)) throw new Error(where + ': key must start with ' + KEY_PREFIX);
    if (seen.has(a.key)) throw new Error(where + ': duplicate key');
    seen.add(a.key);
    for (const f of ['megnevezes', 'marka_gyarto', 'gyartoi_cikkszam', 'egyseg', 'forras']) {
      if (typeof a[f] !== 'string' || !a[f].trim()) throw new Error(where + ': ' + f + ' is required');
    }
    if (!['db', 'fm', 'pár'].includes(a.egyseg)) throw new Error(where + ': egyseg must be db | fm | pár');
  }
  return doc.items;
}

// ------------------------------------------------------------------ item record
function record(a, vrgId) {
  return {
    vrg_id: vrgId,
    legacy_id: a.key,
    megnevezes: a.megnevezes,
    marka_gyarto: a.marka_gyarto,
    gyartoi_cikkszam: a.gyartoi_cikkszam,
    gtin: null,
    kategoria: { fo: null, al: null, ut: null, forras: null },
    kategoria_javaslat: {
      fo: (a.kategoria_javaslat && a.kategoria_javaslat.fo) || null,
      al: (a.kategoria_javaslat && a.kategoria_javaslat.al) || null,
      forras: 'AI-javaslat'
    },
    tomeg_kg: null,
    egyseg: a.egyseg,
    becsult_ar: { netto_huf: null, brutto_huf: null, datum: null, forras: null },
    gyartoi_termek_link: null,
    felhasznalas: { rendelesek_szama: 0, osszes_rendelt_mennyiseg: 0, elso_rendeles: null, utolso_rendeles: null },
    vendors: {},
    nev_valtozatok: [a.megnevezes],
    forras: a.forras
  };
}

// ------------------------------------------------------------------ CSV (Excel-HU, same as tools/export.js)
const hu = v => (typeof v === 'number' ? String(v).replace('.', ',') : v == null ? '' : String(v));
const cell = v => {
  const s = hu(v);
  return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
function csvValue(it, col) {
  switch (col) {
    case 'kategoria_fo': return it.kategoria.fo;
    case 'kategoria_al': return it.kategoria.al;
    case 'kategoria_ut': return it.kategoria.ut;
    case 'kategoria_forras': return it.kategoria.forras;
    case 'kategoria_javaslat_fo': return it.kategoria_javaslat.fo;
    case 'kategoria_javaslat_al': return it.kategoria_javaslat.al;
    case 'rendelesek_szama': return it.felhasznalas.rendelesek_szama;
    case 'osszes_rendelt_mennyiseg': return it.felhasznalas.osszes_rendelt_mennyiseg;
    default: return col.startsWith('daniella_') || col.startsWith('becsult_') || col === 'ar_megfigyeles_datum' ||
      col === 'elso_rendeles' || col === 'utolso_rendeles' || col === 'megjegyzes' || col === 'kedvenc'
      ? null : it[col];
  }
}
function updateCsv(file, items) {
  let text = fs.readFileSync(file, 'utf8');
  const bom = text.charCodeAt(0) === 0xfeff ? '﻿' : '';
  if (bom) text = text.slice(1);
  // tools/export.js writes CRLF, but the repo checks text out with eol=lf: keep whichever the file has.
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(eol).filter(l => l !== '');
  const header = lines[0].split(';');
  const legacyCol = header.indexOf('legacy_id');
  if (header[0] !== 'vrg_id' || legacyCol < 0) throw new Error('unexpected CSV header in ' + file);
  // A row this script wrote before carries a CAT- legacy_id as a whole cell.
  // Match the cell, not a column position: a quoted forras may itself hold ';'.
  const mineRow = new RegExp(';' + KEY_PREFIX + '[A-Z0-9-]+;');
  const keep = lines.slice(1).filter(l => !mineRow.test(l));
  const added = items.map(it => header.map(c => cell(csvValue(it, c))).join(';'));
  if (header.length > 100 || lines.length < 2) throw new Error('could not split ' + file + ' into rows');
  fs.writeFileSync(file, bom + [lines[0], ...keep, ...added].join(eol) + eol, 'utf8');
  return { kept: keep.length, added: added.length };
}

// ------------------------------------------------------------------ dual-layer text export
const BEGIN = '>>> KATALÓGUS-TÉTELEK (anyaglistából, rendelés és készlet nélkül) — tools/catalogue-add.js';
const END = '<<< KATALÓGUS-TÉTELEK VÉGE';
function updateText(file, items, total) {
  if (!fs.existsSync(file)) return false;
  let L = fs.readFileSync(file, 'utf8').split('\n');
  // drop what an earlier run wrote
  const b = L.indexOf(BEGIN), e = L.indexOf(END);
  if (b >= 0 && e > b) L.splice(b, e - b + 2);           // block + its trailing blank line
  L = L.filter(l => !l.startsWith('VRG-') || !l.split('\t')[1] || !l.split('\t')[1].startsWith(KEY_PREFIX));
  // human block, just before the machine section's rule
  const machine = L.findIndex(l => l.startsWith('AI-CONTEXT BLOCK'));
  if (machine < 2) throw new Error('machine section not found in ' + file);
  const at = machine - 1;                                   // the '=' rule above it
  const H = [BEGIN, ''];
  for (const it of items) {
    H.push('  ' + (it.vrg_id + ' ').padEnd(11) + (it.legacy_id + ' ').padEnd(28) + it.megnevezes);
    H.push('  ' + ' '.repeat(39) + ['gyártó: ' + it.marka_gyarto, 'gyártói cikkszám: ' + it.gyartoi_cikkszam,
      'egység: ' + it.egyseg].join('  |  '));
    H.push('  ' + ' '.repeat(39) + 'ár: —  |  készlet: nincs  |  ' + it.forras);
    H.push('');
  }
  H.push(END, '');
  L.splice(at, 0, ...H);
  // machine rows, before @end_data_tsv
  const endTsv = L.indexOf('@end_data_tsv');
  if (endTsv < 0) throw new Error('@end_data_tsv not found in ' + file);
  L.splice(endTsv, 0, ...items.map(it => [it.vrg_id, it.legacy_id, it.megnevezes, it.marka_gyarto, it.gyartoi_cikkszam,
    it.kategoria_javaslat.fo, it.kategoria_javaslat.al, it.egyseg, '', '', '', '', '', '', 0, 0]
    .map(v => String(v == null ? '' : v).replace(/[\t\r\n]/g, ' ')).join('\t')));
  // counts
  L = L.map(l => l.startsWith('@row_count') ? '@row_count         ' + total
    : /^Generálva: .*\|\s+\d+ tétel$/.test(l) ? l.replace(/\d+ tétel$/, total + ' tétel') : l);
  fs.writeFileSync(file, L.join('\n'), 'utf8');
  return true;
}

// ------------------------------------------------------------------ main
function main() {
  const adds = readAdditions(SRC);
  const { map, assigned, reused } = assign(path.join(DATA, 'vrg-id-registry.json'), adds.map(a => a.key));

  const jsonFile = path.join(DATA, 'vrg-inventory.json');
  const doc = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
  const items = adds.map(a => record(a, map[a.key]));
  const mine = new Set(items.map(i => i.vrg_id));
  const before = doc.items.length;
  doc.items = doc.items.filter(it => !(it.legacy_id || '').startsWith(KEY_PREFIX) && !mine.has(it.vrg_id));
  for (const it of doc.items) {
    const clash = adds.find(a => a.gyartoi_cikkszam === it.gyartoi_cikkszam && a.marka_gyarto === it.marka_gyarto);
    if (clash) throw new Error(clash.key + ' is already in the catalogue as ' + it.vrg_id);
  }
  doc.items = doc.items.concat(items).sort((a, b) => a.vrg_id.localeCompare(b.vrg_id));
  fs.writeFileSync(jsonFile, JSON.stringify(doc, null, 1), 'utf8');

  const csv = updateCsv(path.join(DATA, 'vrg-inventory.csv'), items);
  const txt = updateText(path.join(ROOT, 'EXPORT_vrg-inventory.txt'), items, doc.items.length);

  console.log('catalogue additions', items.length, '| ids assigned', assigned, 'reused', reused,
    '| items', before, '->', doc.items.length, '| csv rows', csv.kept + csv.added, '| text export', txt ? 'updated' : 'absent');
}

main();
