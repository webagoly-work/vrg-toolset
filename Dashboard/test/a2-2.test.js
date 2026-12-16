// A2-2 the tile catalogue (`vrg-tile` v1): shell/lib/tiles.js — the validator, the reader that refuses another format, the face filter,
// a window → its tile, a tile → a Lapok 2 preset window.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../shell/lib/tiles.js');
const { KINDS } = require('../shell/lib/layout.js');
const S = require('../shell/lib/sheets.js');

const base = () => ({ id: 'changes', hu: 'Változások', en: 'Changes', scope: 'session', group: 'munka', open: 'pane:git', feed: ['session.files', 'git.status'], size: { w: 1, h: 2 }, level: 'user', when: 'session.cwd' });
const file = tiles => ({ format: 'vrg-tile', version: 1, tiles });

test('validTile: the ARCHITECTURE-2 §4 example is valid; each field is checked', () => {
  assert.equal(T.validTile(base(), { kinds: KINDS }), '');
  const bad = (patch, err, o) => assert.equal(T.validTile(Object.assign(base(), patch), o || { kinds: KINDS }), err, JSON.stringify(patch));
  bad({ id: 'Changes' }, 'id');
  bad({ hu: '' }, 'title');
  bad({ en: 'x'.repeat(61) }, 'title');
  bad({ scope: 'desk' }, 'scope');
  bad({ scope: [] }, 'scope');
  bad({ scope: ['session', 'session'] }, 'scope');
  bad({ scope: ['both'] }, 'scope', null);
  bad({ group: 'Munka!' }, 'group');
  bad({ open: 'git' }, 'open');
  bad({ open: 'pane:nothing' }, 'kind');
  bad({ state: [] }, 'state');
  bad({ feed: 'session.files' }, 'feed');
  bad({ feed: ['session.files', 'session.files'] }, 'feed');
  bad({ feed: ['Session Files'] }, 'feed');
  bad({ size: { w: 0, h: 2 } }, 'size');
  bad({ size: { w: 1, h: 13 } }, 'size');
  bad({ size: { w: 1, h: 1, d: 1 } }, 'size');
  bad({ level: 'boss' }, 'level');
  bad({ when: 'a b' }, 'when');
  bad({ own: 'mine' }, 'own');
  bad({ extra: 1 }, 'keys');
  const noScope = base(); delete noScope.scope;
  assert.equal(T.validTile(noScope), 'keys', 'scope is required');
  assert.equal(T.validTile(Object.assign(base(), { open: 'pane:nothing' })), '', 'without kinds the pane kind is not checked');
});

test('validTile: a cat: tile must be a catalogue item that opens as a window (Map or lookup function)', () => {
  const cat = new Map([['munkavaszon', { id: 'munkavaszon', win: true }], ['devnight-kronika', { id: 'devnight-kronika', win: false }]]);
  const t = id => Object.assign(base(), { id: 'x', open: 'cat:' + id });
  assert.equal(T.validTile(t('munkavaszon'), { catalog: cat }), '');
  assert.equal(T.validTile(t('devnight-kronika'), { catalog: cat }), 'cat-not-window');
  assert.equal(T.validTile(t('nincs'), { catalog: cat }), 'cat-missing');
  assert.equal(T.validTile(t('munkavaszon'), { catalog: id => cat.get(id) || null }), '');
  assert.equal(T.validTile(t('nincs')), '', 'without a catalogue the id is not checked');
});

test('readTiles: another format or version is refused whole; a bad or duplicate tile is listed, the rest read; scope becomes faces', () => {
  assert.deepEqual(T.readTiles({ format: 'vrg-sheet-presets', version: 1, tiles: [] }), { ok: false, err: 'format' });
  assert.deepEqual(T.readTiles({ format: 'vrg-tile', version: 2, tiles: [] }), { ok: false, err: 'version' });
  assert.deepEqual(T.readTiles({ format: 'vrg-tile', version: 1 }), { ok: false, err: 'tiles' });
  assert.deepEqual(T.readTiles('x'), { ok: false, err: 'not-an-object' });
  const r = T.readTiles(file([
    base(),
    Object.assign(base(), { id: 'browser', hu: 'Böngésző', scope: 'both', open: 'pane:web', feed: undefined }),
    Object.assign(base(), { id: 'programs', hu: 'Programok', scope: ['overview', 'tablet'], feed: ['programs.list'] }),
    base(),
    Object.assign(base(), { id: 'bad', level: 'x' }),
  ].map(t => JSON.parse(JSON.stringify(t)))), { kinds: KINDS });
  assert.equal(r.ok, true);
  assert.deepEqual(r.tiles.map(t => [t.id, t.faces]), [['changes', ['session']], ['browser', ['session', 'overview']], ['programs', ['overview', 'tablet']]]);
  assert.deepEqual(r.bad, [{ id: 'changes', err: 'duplicate-id' }, { id: 'bad', err: 'level' }]);
  assert.deepEqual(r.tiles[1].feed, [], 'feed defaults to none');
  assert.deepEqual(r.tiles[1].state, {}, 'state defaults to {}');
  assert.deepEqual(r.warn, [{ id: 'programs', msg: 'unknown channel programs.list' }], 'an unknown channel is a warning');
});

test('tilesFor: a face offers its scope at a level; when needs its context key once a context is given', () => {
  const { tiles } = T.readTiles(file([
    base(),
    Object.assign(base(), { id: 'browser', hu: 'Böngésző', scope: 'both', open: 'pane:web', when: undefined }),
    Object.assign(base(), { id: 'stack', hu: 'Rétegverem', scope: 'overview', open: 'pane:stack', level: 'dev', when: undefined }),
    Object.assign(base(), { id: 'apps', hu: 'Alkalmazások', scope: 'tablet', open: 'pane:home', when: undefined }),
  ].map(t => JSON.parse(JSON.stringify(t)))));
  const ids = l => l.map(t => t.id);
  assert.deepEqual(ids(T.tilesFor(tiles, 'session', 'user')), ['changes', 'browser']);
  assert.deepEqual(ids(T.tilesFor(tiles, 'overview', 'user')), ['browser']);
  assert.deepEqual(ids(T.tilesFor(tiles, 'overview', 'dev')), ['browser', 'stack']);
  assert.deepEqual(ids(T.tilesFor(tiles, 'tablet', 'all')), ['apps']);
  assert.deepEqual(ids(T.tilesFor(tiles, 'session', 'user', [])), ['browser'], 'no session.cwd yet: Changes waits');
  assert.deepEqual(ids(T.tilesFor(tiles, 'session', 'user', new Set(['session.cwd']))), ['changes', 'browser']);
  assert.equal(T.byId(tiles, 'stack').hu, 'Rétegverem');
  assert.equal(T.byId(tiles, 'nincs'), null);
});

test('tileOfWin: the most specific tile wins (pane:empty + { tile: env } is Environment, pane:empty alone the blank tile)', () => {
  const { tiles } = T.readTiles(file([
    { id: 'blank', hu: 'Üres', scope: 'both', group: 'alap', open: 'pane:empty', size: { w: 1, h: 1 }, level: 'user' },
    { id: 'env', hu: 'Környezet', scope: 'session', group: 'munka', open: 'pane:empty', state: { tile: 'env' }, size: { w: 2, h: 1 }, level: 'user' },
    base(),
  ]));
  assert.equal(T.tileOfWin(tiles, { open: 'pane:empty', state: { tile: 'env', x: 1 } }).id, 'env');
  assert.equal(T.tileOfWin(tiles, { open: 'pane:empty', state: {} }).id, 'blank');
  assert.equal(T.tileOfWin(tiles, { open: 'pane:git', state: { repo: 'planner' } }).id, 'changes');
  assert.equal(T.tileOfWin(tiles, { open: 'pane:web', state: {} }), null);
  assert.equal(T.tileOfWin(tiles, null), null);
});

test('presetWin: a tile as a Lapok 2 preset window, valid in a preset', () => {
  const env = { id: 'env', hu: 'Környezet', scope: 'session', group: 'munka', open: 'pane:empty', state: { tile: 'env' }, size: { w: 2, h: 1 }, level: 'user' };
  const term = { id: 'terminal', hu: 'Terminál', scope: 'session', group: 'munka', open: 'pane:term', state: { prof: 'claude-a' }, size: { w: 2, h: 2 }, level: 'user', own: 'run' };
  const wins = [T.presetWin(term, 1, 1), T.presetWin(env, 1, 3), T.presetWin(T.readTiles(file([base()])).tiles[0], 0, 0, { w: 1, h: 4 })];
  assert.deepEqual(wins[0], { open: 'pane:term', state: { prof: 'claude-a' }, c: 1, r: 1, w: 2, h: 2, own: 'run' });
  assert.deepEqual(wins[1], { open: 'pane:empty', state: { tile: 'env' }, c: 1, r: 3, w: 2, h: 1 });
  assert.equal(S.validPreset({ id: 'from-tiles', name: 'Csempékből', face: 'session', wins }), '');
});
