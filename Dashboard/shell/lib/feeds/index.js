// feeds/index.js — the session model assembled (A2-4): one store + its three feeds, for main to start once (S's wiring).
//   const hub = createSessionHub({ sessions?, machine?, linkUrl?, canvasUrl?, statuslineDir?, http?, fs?, now?, log?, feeds? })
//     sessions: lib/sessions.js createSessions(...) — its running(id) (the <config>/sessions/<pid>.json markers) tells ended from idle
//     feeds: { link: false } etc. switches one off (tests, or a host without the board)
//   hub.model                     the store (createSessionModel): ingest / view / list / subscribe / claim / release
//   hub.link, hub.canvas, hub.statusline   the feeds (each null when switched off)
//   hub.start() / hub.stop()      every feed + the model's 1 s tick; stop() leaves nothing running (no timer, no socket)
//   hub.status() → { link, canvas, statusline }   each feed's status()
//   hub.describe(view) → { running, state, stateHu, type, typeHu, sign, step, agent }   the three G6 facts, ready to draw
// Nothing here starts a server: the board (8820) and the SessionCanvas (8810) are other programs; a feed whose server is down retries.
'use strict';
const os = require('os');
const { createSessionModel } = require('../sessions.js');
const { createLinkFeed } = require('./link.js');
const { createCanvasFeed } = require('./canvas.js');
const { createStatusLineFeed, defaultDir } = require('./statusline.js');

// G6 in words and signs (the living line's legend: tools/living/core.js KIND_HU / SIGN, Hungarian as there)
const STATE_HU = { running: 'fut', waiting: 'rád vár', idle: 'tétlen', ended: 'véget ért' };
const WHY_HU = { 'permission?': 'engedélyre vár?', permission: 'engedélyre vár', question: 'kérdez', plan: 'tervet mutat', turn: 'dolgozik', tool: 'eszközt futtat',
  recent: 'most írt', 'turn-end': 'kész a kör', quiet: 'csendes', stale: 'rég nem írt', end: 'kilépett', gone: 'a folyamat nincs meg', old: 'régi', new: 'új' };
const TYPE_HU = { edit: 'szerkesztés', read: 'olvasás', cmd: 'parancs', test: 'teszt', build: 'build', git: 'git', commit: 'commit', spawn: 'segéd indul',
  web: 'web', ask: 'kérdés', think: 'gondolkodik', text: 'válaszol', tool: 'eszköz', error: 'hiba', wait: 'vár' };
const TYPE_SIGN = { edit: '+', read: 'o', cmd: '>', test: '▪', build: '▪', git: '~', commit: '⬡', spawn: 'o', web: '>', ask: '?', think: '·', text: '·',
  tool: '·', error: 'x', wait: 'o' };

function describe(v) {
  if (!v) return null;
  const a = v.activity || {};
  return { running: v.state === 'running', state: v.state, stateHu: STATE_HU[v.state] || v.state, why: v.why, whyHu: WHY_HU[v.why] || v.why || '',
    type: a.type || '', typeHu: TYPE_HU[a.type] || a.type || '', sign: TYPE_SIGN[a.type] || '', step: a.step || '', agent: a.agent || '' };
}

function createSessionHub({ sessions = null, machine = os.hostname(), linkUrl, canvasUrl, statuslineDir = defaultDir(), http, fs, now = () => Date.now(),
  log = () => {}, feeds = {} } = {}) {
  const alive = id => (sessions && typeof sessions.running === 'function' ? sessions.running(id) : null);
  const model = createSessionModel({ now, machine, alive });
  const on = k => feeds[k] !== false;
  const link = on('link') ? createLinkFeed({ model, http, now, log, ...(linkUrl ? { url: linkUrl } : {}) }) : null;
  const canvas = on('canvas') ? createCanvasFeed({ model, http, now, log, ...(canvasUrl ? { url: canvasUrl } : {}) }) : null;
  const statusline = on('statusline') ? createStatusLineFeed({ model, dir: statuslineDir, now, ...(fs ? { fs } : {}) }) : null;
  const all = [link, canvas, statusline].filter(Boolean);
  return {
    model, link, canvas, statusline, describe,
    start() { model.start(1000); for (const f of all) f.start(); },
    stop() { for (const f of all) f.stop(); model.stop(); },
    status: () => ({ link: link ? link.status() : null, canvas: canvas ? canvas.status() : null, statusline: statusline ? statusline.status() : null }),
  };
}

module.exports = { createSessionHub, describe, STATE_HU, WHY_HU, TYPE_HU, TYPE_SIGN };
