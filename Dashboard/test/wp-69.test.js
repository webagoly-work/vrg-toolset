// WP-69: the Rövidkódok (powerwords) box. The card's pure half (docs/research/powerwords/powerwords-lib.js) on the real
// powerwords.json, the file:// data copy kept in step with the JSON, the START entry (C → S) and the catalog item
// `powerwords` that opens it as an in-shell app window, served from its own folder (+ shared/), and the box on by default:
// a 1 × 1 window in the Dev/Code and Claude munka Lap presets (Dashboard/config/sheets.json).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..');
const PW = path.join(REPO, 'docs', 'research', 'powerwords');
const L = require(path.join(PW, 'powerwords-lib.js'));
const doc = () => JSON.parse(fs.readFileSync(path.join(PW, 'powerwords.json'), 'utf8'));

test('read: vrg-powerwords v1 only; the real list has 86 words in both sets', () => {
  assert.equal(L.read({ format: 'x', version: 1, words: [] }).ok, false);
  assert.equal(L.read({ format: 'vrg-powerwords', version: 2, words: [] }).ok, false);
  assert.equal(L.read(null).ok, false);
  const r = L.read(doc());
  assert.ok(r.ok);
  assert.equal(r.words.length, 86);
  const c = L.counts(r.words);
  assert.equal(c.all, 86);
  assert.equal(c.keep + c.fix + c.proposed + c.web, 86, 'every word falls under exactly one chip');
  assert.ok(c.keep > 0 && c.fix > 0 && c.proposed > 0 && c.web > 0, JSON.stringify(c));
  assert.deepEqual(L.FILTERS, ['all', 'keep', 'fix', 'proposed', 'web']);
  for (const f of L.FILTERS) assert.ok(L.FILTER_HU[f], 'Hungarian chip for ' + f);
});

test('view: our own words first (keep, fix, proposed by request count), then the web set by recommendation', () => {
  const { words } = L.read(doc());
  const all = L.view(words, { filter: 'all' });
  const rank = w => ['B:keep', 'B:fix', 'B:proposed', 'A:adopt', 'A:useful', 'A:know'].indexOf(w.set + ':' + w.status);
  for (let i = 1; i < all.length; i++) assert.ok(rank(all[i - 1]) <= rank(all[i]), all[i - 1].word + ' before ' + all[i].word);
  const prop = L.view(words, { filter: 'proposed' });
  for (let i = 1; i < prop.length; i++) assert.ok((prop[i - 1].count || 0) >= (prop[i].count || 0), 'proposed by count');
  assert.equal(prop[0].word, 'LINE', 'LINE is the most asked-for new word (13 requests)');
  assert.ok(L.view(words, { filter: 'web' }).every(w => w.set === 'A'));
  assert.ok(L.view(words, { filter: 'keep' }).every(w => w.set === 'B' && w.status === 'keep'));
  assert.ok(L.view(words, { filter: 'bogus' }).length === words.length, 'an unknown filter shows all');
});

test('search: every term must match, accents folded, a word that starts with the query leads', () => {
  const { words } = L.read(doc());
  const land = L.view(words, { q: 'land' });
  assert.equal(land[0].word, 'LAND');
  assert.ok(L.view(words, { q: 'premortem' }).some(w => w.word === 'PREMORTEM'));
  assert.ok(L.view(words, { q: 'kihivas' }).length > 0, 'the Hungarian group name, without accents');
  assert.equal(L.view(words, { q: 'land zzzz' }).length, 0);
  assert.equal(L.view(words, { q: 'steelman', filter: 'keep' }).length, 0, 'search stays inside the chip');
});

test('badge: status in Hungarian, the group for a web word, the request count for a proposed one', () => {
  assert.equal(L.badge({ set: 'A', status: 'adopt', group: 'challenge' }), 'átvehető · kihívás');
  assert.equal(L.badge({ set: 'B', status: 'proposed', count: 13 }), 'javasolt · 13×');
  assert.equal(L.badge({ set: 'B', status: 'keep', count: null }), 'működik');
});

test('the file:// data copy is the JSON (build-data.js --check)', () => {
  const out = execFileSync(process.execPath, [path.join(PW, 'build-data.js'), '--check'], { encoding: 'utf8' });
  assert.match(out, /current/);
  const { render } = require(path.join(PW, 'build-data.js'));
  assert.throws(() => render('{"format":"x","version":1}'), /vrg-powerwords v1/);
});

test('the card page: Hungarian, Mélyvíz, its scripts in order, the Kedvencek door only by its own origin path', () => {
  const html = fs.readFileSync(path.join(PW, 'powerwords.html'), 'utf8');
  const i = s => html.indexOf(s);
  assert.ok(/<html lang="hu" class="mv">/.test(html));
  assert.ok(i('../../../shared/melyviz.css') > 0);
  assert.ok(i('powerwords-lib.js') > 0 && i('powerwords-lib.js') < i('powerwords.data.js') && i('powerwords.data.js') < i('powerwords-card.js'));
  const js = fs.readFileSync(path.join(PW, 'powerwords-card.js'), 'utf8');
  assert.ok(js.includes("fetch('/__vrg/fav'"), 'the star asks the app\'s own origin');
  assert.ok(js.includes("fetch('powerwords.json'"), 'fresh JSON first, the data copy as the fallback');
  assert.ok(!/https?:\/\//.test(js.replace(/\/\/.*$/gm, '')), 'no network from the card');
});

test('START C → S and the catalog item powerwords: an in-shell app window, served from its own folder', () => {
  const menu = JSON.parse(fs.readFileSync(path.join(REPO, 'launcher', 'vrg-menu.json'), 'utf8'));
  const C = menu.start.dev.find(d => d.key === 'C');
  const s = C.menu.items.find(m => m.key === 'S');
  assert.ok(s && /powerwords\\powerwords\.html$/.test(s.path), 'START C → S opens the card');
  const keys = C.menu.items.map(m => m.key);
  assert.equal(new Set(keys).size, keys.length, 'no key twice in START C');
  const k2 = JSON.parse(fs.readFileSync(path.join(REPO, 'launcher', 'vrg-keys2.json'), 'utf8')).screens;
  assert.ok(k2['start/C'].S && k2['start/C/S'], 'START2 pins for C → S');

  const build = require('../build.js');
  const { createCatalog } = require('../shell/lib/catalog.js');
  const { KINDS } = require('../shell/lib/layout.js');
  const reg = build.collect({ localOptional: true });
  const cat = createCatalog({ file: path.join(REPO, 'launcher', 'vrg-catalog.json'), collect: () => reg, kinds: KINDS });
  const errs = cat.load();
  assert.deepEqual(errs.filter(e => /powerwords/.test(e)), []);
  const it = cat.listFor('dev').find(x => x.id === 'powerwords');
  assert.ok(it, 'listed at the Dev level');
  assert.ok(it.win, 'opens as a window (the Lapok picker lists it)');
  assert.ok(!cat.listFor('user').some(x => x.id === 'powerwords'), 'not on the user level');
  const t = cat.appTarget('powerwords', { repo: REPO, expand: reg.expand });
  assert.deepEqual(t, { page: 'docs/research/powerwords/powerwords.html', allow: ['docs/research/powerwords/', 'shared/'] });
  const { createAppScheme } = require('../shell/lib/appscheme.js');
  const sch = createAppScheme({ catalog: cat, repo: REPO, expand: reg.expand, isFile: f => fs.existsSync(f) && fs.statSync(f).isFile() });
  assert.ok(sch.decide('vrg-app://powerwords/docs/research/powerwords/powerwords.json').ok, 'the card can fetch its JSON');
  assert.ok(sch.decide('vrg-app://powerwords/shared/melyviz.css').ok);
  assert.equal(sch.decide('vrg-app://powerwords/docs/desktop/LOG.md').ok, false, 'nothing outside its folder');
});

test('a widget shows its page at one cell (the WP-67 face is for the other windows); its own switch still wins', () => {
  const FL = require('../shell/lib/face.js');
  const W = o => ({ id: 'w1', w: 1, h: 1, max: false, ...(o || {}) });
  assert.equal(FL.shows(W(), {}, { type: 'widget' }), false);
  assert.equal(FL.shows(W(), {}, { type: 'application' }), true);
  assert.equal(FL.shows(W(), {}), true, 'no item: as before');
  assert.equal(FL.shows(W(), { w1: 'on' }, { type: 'widget' }), true, 'the window\'s own switch wins');
  const js = fs.readFileSync(path.join(__dirname, '..', 'page', 'sheets.js'), 'utf8');
  assert.ok(js.includes('FL.shows(w, S.face, catalogOf(w))'), 'the Lap passes the catalog item');
});

test('on by default: a 1 × 1 powerwords window in the Dev/Code and Claude munka presets, tiles still valid', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config', 'sheets.json'), 'utf8'));
  for (const id of ['devcode', 'claude']) {
    const p = cfg.presets.find(x => x.id === id);
    const w = p.wins.filter(x => x.open === 'cat:powerwords');
    assert.equal(w.length, 1, id + ' has one powerwords window');
    assert.equal(w[0].w + 'x' + w[0].h, '1x1', id + ': 1 × 1');
    for (let a = 0; a < p.wins.length; a++) for (let b = a + 1; b < p.wins.length; b++) {
      const A = p.wins[a], B = p.wins[b];
      assert.ok(!(A.c < B.c + B.w && B.c < A.c + A.w && A.r < B.r + B.h && B.r < A.r + A.h), id + ': tiles ' + a + ' and ' + b + ' overlap');
    }
    for (const x of p.wins) assert.ok(x.c + x.w <= 4 && x.r + x.h <= 4, id + ': inside the 4 × 4 grid');
  }
});
