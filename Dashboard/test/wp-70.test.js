// WP-70: the Kedvencek (Favorites), docs/desktop/FAVORITES.md. The store (shell/lib/favorites.js) on a temp file: the first-run
// seed (the Rövidkódok box first), toggle / rename / move / remove, the vrg-favorites v1 file, export and a merging import that
// refuses other formats; the Rövidkódok door (shell/lib/favdoor.js): words only, its own origin only. The wiring: IPC fav.* in main,
// the door in the vrg-app handler, page/favorites.js on the frame page, the section first in the catalog.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const F = require('../shell/lib/favorites.js');
const { createFavDoor, isFavRequest } = require('../shell/lib/favdoor.js');
const { KINDS } = require('../shell/lib/layout.js');

const DASH = path.resolve(__dirname, '..');
const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'wp70-')), 'founder', 'favorites.json');
let clock = 1000;
const make = file => F.createFavorites({ file, kinds: KINDS, now: () => ++clock });

test('refs: the five kinds, each checked; anything else refused', () => {
  for (const r of ['cat:powerwords', 'cat:layer.l', 'pane:files', 'prog:vlc', 'url:https://example.org/a', 'word:LAND', "word:DEVIL'S ADVOCATE", 'word:GO <X>'])
    assert.ok(F.okRef(r, KINDS), r);
  for (const r of ['cat:../x', 'pane:nope', 'prog:Bad Id', 'url:file:///c:/x', 'url:javascript:alert(1)', 'word:', 'word: LAND', 'word:a\nb', 'x:y', 'cat', '', null, 42])
    assert.ok(!F.okRef(r, KINDS), String(r));
  assert.equal(F.defaultLabel('url:https://example.org/docs/'), 'example.org/docs');
  assert.equal(F.cleanLabel('  a\tb  '), 'a b');
  assert.equal(F.cleanLabel('x'.repeat(99)).length, F.MAX_LABEL);
});

test('first run: the Rövidkódok box is the first favourite; an emptied list stays empty', () => {
  const file = tmp();
  const fav = make(file);
  assert.deepEqual(fav.list().map(x => [x.ref, x.label]), [['cat:powerwords', 'Rövidkódok']]);
  assert.ok(!fs.existsSync(file), 'the seed is not written until something changes');
  fav.remove('cat:powerwords');
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(doc, { format: 'vrg-favorites', version: 1, items: [] });
  assert.deepEqual(make(file).list(), [], 'no re-seed once the file exists');
});

test('toggle, rename, move, remove; the file is vrg-favorites v1 after every change', () => {
  const file = tmp();
  const fav = make(file);
  assert.deepEqual(fav.toggle('pane:files', 'Fájlok'), { ok: true, on: true });
  fav.toggle('word:LAND', 'LAND');
  fav.toggle('url:https://example.org/', '');
  assert.deepEqual(fav.list().map(x => x.ref), ['cat:powerwords', 'pane:files', 'word:LAND', 'url:https://example.org/']);
  assert.equal(fav.list()[3].label, 'example.org', 'an empty label falls back to the thing\'s own name');
  assert.equal(fav.toggle('pane:files').on, false, 'a second star removes it');
  assert.equal(fav.add('word:LAND', 'x').already, true, 'one ref, one row');
  assert.deepEqual(fav.rename('word:LAND', '  Leszállás  '), { ok: true, label: 'Leszállás' });
  assert.equal(fav.rename('word:LAND', '').label, 'LAND');
  assert.equal(fav.rename('word:NOPE', 'x').ok, false);
  assert.deepEqual(fav.move('url:https://example.org/', 0), { ok: true, index: 0 });
  assert.equal(fav.move('cat:powerwords', 99).index, 2, 'clamped to the end');
  assert.deepEqual(fav.list().map(x => x.ref), ['url:https://example.org/', 'word:LAND', 'cat:powerwords']);
  assert.equal(fav.move('word:LAND', 1.5).ok, false);
  assert.equal(fav.add('pane:nope', 'x').ok, false);
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(doc.format, 'vrg-favorites');
  assert.equal(doc.version, 1);
  assert.deepEqual(doc.items.map(x => x.ref), ['url:https://example.org/', 'word:LAND', 'cat:powerwords']);
  assert.ok(!fs.existsSync(file + '.tmp'), 'atomic write leaves no .tmp');
  assert.deepEqual(make(file).list(), fav.list(), 'read back the same');
  assert.deepEqual(fav.words(), ['LAND']);
});

test('limits: 200 favourites; a broken file reads as empty and the next write repairs it', () => {
  const file = tmp();
  const fav = make(file);
  for (let i = 0; fav.list().length < F.MAX_ITEMS; i++) fav.add('word:W' + i, '');
  assert.equal(fav.add('word:ONE-MORE', '').err, 'limit');
  const f2 = tmp();
  fs.mkdirSync(path.dirname(f2), { recursive: true });
  fs.writeFileSync(f2, '{ nope');
  const b = make(f2);
  assert.deepEqual(b.list(), []);
  b.add('pane:git', 'Git');
  assert.equal(JSON.parse(fs.readFileSync(f2, 'utf8')).items.length, 1);
});

test('export / import: the same document; import merges, keeps order and labels, refuses other formats', () => {
  const a = make(tmp());
  a.add('word:SITREP', 'Helyzetjelentés'); a.add('prog:vlc', 'VLC');
  const doc = a.exportDoc();
  assert.deepEqual(Object.keys(doc), ['format', 'version', 'items']);
  const b = make(tmp());
  b.remove('cat:powerwords'); b.add('prog:vlc', 'Saját VLC');
  const r = b.importDoc(JSON.parse(JSON.stringify(doc)));
  assert.deepEqual(r, { ok: true, added: 2, skipped: 1 });
  assert.deepEqual(b.list().map(x => x.ref + '=' + x.label), ['prog:vlc=Saját VLC', 'cat:powerwords=Rövidkódok', 'word:SITREP=Helyzetjelentés']);
  assert.equal(b.importDoc({ format: 'vrg.web-links', v: 1 }).ok, false);
  assert.equal(b.importDoc({ format: 'vrg-favorites', version: 2, items: [] }).err, 'bad-version');
  assert.equal(b.importDoc({ format: 'vrg-favorites', version: 1, items: [{ ref: 'url:javascript:x' }, { ref: 'pane:git' }] }).added, 1, 'bad rows skipped');
});

test('the Rövidkódok door: words only, its own origin (or none: a same-origin fetch on vrg-app:// sends none), JSON writes only', () => {
  const fav = make(tmp());
  let changed = 0;
  const door = createFavDoor({ favorites: fav, onChange: () => changed++ });
  const U = 'vrg-app://powerwords/__vrg/fav', O = 'vrg-app://powerwords', J = 'application/json';
  assert.ok(isFavRequest(U));
  assert.ok(!isFavRequest('vrg-app://browser/__vrg/fav'));
  assert.ok(!isFavRequest('vrg-app://powerwords/__vrg/links'));
  assert.deepEqual(door.handle({ method: 'GET', url: U, origin: '' }), { status: 200, json: { ok: true, words: [] } });
  let r = door.handle({ method: 'POST', url: U, origin: O, ctype: J, body: JSON.stringify({ word: 'LAND', on: true }) });
  assert.deepEqual(r, { status: 200, json: { ok: true, on: true, words: ['LAND'] } });
  assert.ok(fav.has('word:LAND'));
  assert.equal(changed, 1);
  assert.equal(door.handle({ method: 'POST', url: U, origin: 'vrg-app://browser', ctype: J, body: JSON.stringify({ word: 'X', on: true }) }).status, 403);
  assert.equal(door.handle({ method: 'POST', url: U, origin: '', ctype: J, body: JSON.stringify({ word: 'X', on: true }) }).status, 200, 'no Origin header = the card itself (same-origin)');
  assert.equal(door.handle({ method: 'POST', url: U, origin: '', ctype: 'application/x-www-form-urlencoded', body: 'word=Y' }).status, 415, 'a form post cannot write');
  assert.ok(fav.remove('word:X').ok);
  assert.equal(door.handle({ method: 'GET', url: U, origin: 'vrg-app://planner' }).status, 403);
  assert.equal(door.handle({ method: 'POST', url: U, origin: O, ctype: J, body: '{' }).status, 400);
  assert.equal(door.handle({ method: 'POST', url: U, origin: O, ctype: J, body: JSON.stringify({ word: 'a\nb', on: true }) }).status, 400);
  assert.equal(door.handle({ method: 'POST', url: U, origin: O, ctype: J, body: JSON.stringify({ ref: 'cat:x', on: true }) }).status, 400, 'no other kind through the door');
  assert.equal(door.handle({ method: 'DELETE', url: U, origin: O }).status, 405);
  r = door.handle({ method: 'POST', url: U, origin: O, ctype: J, body: JSON.stringify({ word: 'LAND', on: false }) });
  assert.deepEqual(r.json.words, []);
  assert.equal(changed, 3, 'LAND on, X on, LAND off');
  assert.ok(fav.has('cat:powerwords'), 'the door touches word: refs only');
});

test('wiring: fav.* in main, the door in the vrg-app handler, favorites.js before desk.js, the section first, the stars in desk.js', () => {
  const main = fs.readFileSync(path.join(DASH, 'shell', 'main.js'), 'utf8'), html = fs.readFileSync(path.join(DASH, 'page', 'vrg-desktop.html'), 'utf8');
  for (const fn of ['list', 'toggle', 'remove', 'rename', 'move', 'export', 'import']) assert.ok(main.includes("ipc.register('fav', '" + fn + "'"), 'fav.' + fn);
  assert.ok(main.includes('isFavRequest(req.url)') && main.indexOf('isFavRequest(req.url)') < main.indexOf('appScheme.decide(req.url)'), 'the door is answered before the file scheme');
  assert.ok(/SELFTEST[\s\S]{0,40}showSaveDialog|if \(!SELFTEST\)/.test(main), 'no dialog in a selftest');
  const i = s => html.indexOf(s);
  assert.ok(i('powerwords.data.js') > 0 && i('powerwords.data.js') < i('src="favorites.js"') && i('src="favorites.js"') < i('src="desk.js"'));
  const desk = fs.readFileSync(path.join(DASH, 'page', 'desk.js'), 'utf8');
  assert.ok(desk.includes("VRGFav.star('cat:' + it.id") && desk.includes("VRGFav.star('prog:' + p.id") && desk.includes("VRGFav.star('cat:' + i.id"), 'stars on tiles, programs, catalog rows');
  assert.ok(desk.includes('kedvencek: () =>') && desk.includes('VRGFav.button()'));
  const cat = JSON.parse(fs.readFileSync(path.join(DASH, '..', 'launcher', 'vrg-catalog.json'), 'utf8'));
  assert.equal(Object.keys(cat.sections)[0], 'kedvencek', 'the Kedvencek section comes first');
  assert.equal(cat.sections.kedvencek.level, 'user');
  const page = fs.readFileSync(path.join(DASH, 'page', 'favorites.js'), 'utf8');
  assert.ok(!/[A-Za-z]:\\\\|file:\/\//.test(page), 'the page names no path');
  assert.ok(page.includes('Még nincs kedvenc'), 'the empty state has a hint');
});
