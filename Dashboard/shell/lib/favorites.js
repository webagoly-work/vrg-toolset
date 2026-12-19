// favorites.js — the Kedvencek (WP-70, docs/desktop/FAVORITES.md): one ordered list of starred things in <userDir>/favorites.json,
// { format: 'vrg-favorites', version: 1, items: [{ ref, label, at }] }. A ref names what is starred:
//   cat:<catalog id> · pane:<kind> · prog:<program id> · url:<http(s) URL> · word:<powerword>
//   const fav = createFavorites({ file, kinds, now, fs });
//   fav.list() · has(ref) · toggle(ref, label) → { on } · add(ref, label) · remove(ref) · rename(ref, label) · move(ref, to)
//   fav.words() (the starred powerwords) · exportDoc() · importDoc(doc) → { added, skipped }
// A first run (no file) seeds the Rövidkódok box (cat:powerwords). Every write is atomic (.tmp, rename). Pure: no Electron.
'use strict';
const nodeFs = require('fs'), nodePath = require('path');

const FORMAT = 'vrg-favorites', VERSION = 1;
const MAX_ITEMS = 200, MAX_LABEL = 60;
const SEED = [{ ref: 'cat:powerwords', label: 'Rövidkódok' }];
const CAT_RE = /^[a-z0-9][a-z0-9.:-]{0,59}$/;                        // = catalog.js ID_RE
const PROG_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;                          // = main.js progId
const WORD_RE = /^[^\u0000-\u001f\u007f]{1,80}$/;

const bad = hu => ({ ok: false, err: 'bad-request', hu });
const cleanLabel = s => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_LABEL);

// is this a ref we keep? kinds = the pane kinds (layout.KINDS); without it any short lowercase kind passes
function okRef(ref, kinds) {
  if (typeof ref !== 'string' || ref.length > 4100) return false;
  const i = ref.indexOf(':');
  if (i < 1) return false;
  const k = ref.slice(0, i), v = ref.slice(i + 1);
  if (k === 'cat') return CAT_RE.test(v);
  if (k === 'pane') return /^[a-z]{1,12}$/.test(v) && (!kinds || kinds.includes(v));
  if (k === 'prog') return PROG_RE.test(v);
  if (k === 'word') return WORD_RE.test(v) && v.trim() === v;
  if (k === 'url') { try { const p = new URL(v).protocol; return (p === 'http:' || p === 'https:') && v.length <= 4096; } catch (e) { return false; } }
  return false;
}
const kindOf = ref => String(ref).slice(0, String(ref).indexOf(':'));
// the name a ref has before anyone renames it (the page passes the real name when it stars; this is the fallback)
function defaultLabel(ref) {
  const v = String(ref).slice(String(ref).indexOf(':') + 1);
  if (kindOf(ref) === 'url') { try { return cleanLabel(new URL(v).host + new URL(v).pathname.replace(/\/$/, '')); } catch (e) { return cleanLabel(v); } }
  return cleanLabel(v);
}

// a document → its valid rows, or an error (unknown format / version is refused, a bad row is skipped)
function parse(doc, kinds) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { ok: false, err: 'bad-format', hu: 'Ez nem kedvencek-fájl.' };
  if (doc.format !== FORMAT) return { ok: false, err: 'bad-format', hu: 'Ismeretlen formátum: ' + String(doc.format).slice(0, 40) };
  if (doc.version !== VERSION) return { ok: false, err: 'bad-version', hu: 'Ismeretlen verzió: ' + String(doc.version).slice(0, 10) };
  if (!Array.isArray(doc.items)) return { ok: false, err: 'bad-format', hu: 'Hiányzik az items lista.' };
  const seen = new Set(), items = [];
  let skipped = 0;
  for (const it of doc.items) {
    if (!it || !okRef(it.ref, kinds) || seen.has(it.ref) || items.length >= MAX_ITEMS) { skipped++; continue; }
    seen.add(it.ref);
    items.push({ ref: it.ref, label: cleanLabel(it.label) || defaultLabel(it.ref), at: Number.isFinite(it.at) ? it.at : 0 });
  }
  return { ok: true, items, skipped };
}

function createFavorites({ file, kinds = null, now = Date.now, fs = nodeFs } = {}) {
  if (typeof file !== 'function' && typeof file !== 'string') throw new Error('favorites: file missing');
  const where = () => (typeof file === 'function' ? file() : file);
  let items = null;

  function load() {
    if (items) return items;
    let text = null;
    try { text = fs.readFileSync(where(), 'utf8'); } catch (e) { /* no file yet */ }
    if (text === null) { items = SEED.map(s => ({ ...s, at: now() })); return items; }
    try { const p = parse(JSON.parse(text.replace(/^\uFEFF/, '')), kinds); items = p.ok ? p.items : []; }
    catch (e) { items = []; }                                         // unreadable: start empty, the next write repairs it
    return items;
  }
  function write() {
    const f = where(), tmp = f + '.tmp';
    fs.mkdirSync(nodePath.dirname(f), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(exportDoc(), null, 1));
    fs.renameSync(tmp, f);
  }
  const find = ref => load().findIndex(x => x.ref === ref);
  const list = () => load().map(x => ({ ...x }));
  const has = ref => find(ref) >= 0;
  const exportDoc = () => ({ format: FORMAT, version: VERSION, items: load().map(x => ({ ...x })) });

  function add(ref, label) {
    if (!okRef(ref, kinds)) return bad('Ez nem tehető a kedvencek közé.');
    if (has(ref)) return { ok: true, on: true, already: true };
    if (load().length >= MAX_ITEMS) return { ok: false, err: 'limit', hu: 'Legfeljebb ' + MAX_ITEMS + ' kedvenc lehet.' };
    load().push({ ref, label: cleanLabel(label) || defaultLabel(ref), at: now() });
    write();
    return { ok: true, on: true };
  }
  function remove(ref) {
    const i = find(ref);
    if (i < 0) return { ok: true, on: false, already: true };
    load().splice(i, 1);
    write();
    return { ok: true, on: false };
  }
  const toggle = (ref, label) => (has(ref) ? remove(ref) : add(ref, label));
  function rename(ref, label) {
    const i = find(ref);
    if (i < 0) return { ok: false, err: 'not-found', hu: 'Nincs ilyen kedvenc.' };
    load()[i].label = cleanLabel(label) || defaultLabel(ref);
    write();
    return { ok: true, label: load()[i].label };
  }
  // to = the new index (clamped); moving by one is move(ref, index ± 1)
  function move(ref, to) {
    const i = find(ref);
    if (i < 0) return { ok: false, err: 'not-found', hu: 'Nincs ilyen kedvenc.' };
    if (!Number.isInteger(to)) return bad('Érvénytelen hely.');
    const L = load(), j = Math.max(0, Math.min(L.length - 1, to));
    if (j !== i) { const [x] = L.splice(i, 1); L.splice(j, 0, x); write(); }
    return { ok: true, index: j };
  }
  const words = () => load().filter(x => kindOf(x.ref) === 'word').map(x => x.ref.slice(5));
  // merge: refs not here yet are appended in the file's order; the ones already here keep their place and label
  function importDoc(doc) {
    const p = parse(doc, kinds);
    if (!p.ok) return p;
    let added = 0, skipped = p.skipped;
    for (const it of p.items) {
      if (has(it.ref)) { skipped++; continue; }
      if (load().length >= MAX_ITEMS) { skipped++; continue; }
      load().push({ ref: it.ref, label: it.label, at: it.at || now() });
      added++;
    }
    if (added) write();
    return { ok: true, added, skipped };
  }
  return { list, has, add, remove, toggle, rename, move, words, exportDoc, importDoc, reload: () => { items = null; return list(); } };
}

module.exports = { createFavorites, parse, okRef, kindOf, defaultLabel, cleanLabel, FORMAT, VERSION, MAX_ITEMS, MAX_LABEL, SEED };
