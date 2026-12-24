// words.js: what the phone says about the sessions. Pure.
//   headline(list) → { mark, title, sub }   the one line to read at arm's length: whoever needs you comes first, then trouble, then work
//   list = [{ name, mark, since, room }], mark as in side/scene.js markOf(); room = the room's Hungarian name
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else (root.VF = root.VF || {}).words = m; })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const WORD = { ask: 'rád vár', fail: 'hiba', stall: 'elakadt', work: 'dolgozik', think: 'gondolkodik', done: 'kész', rest: 'pihen', unknown: 'nem tudni' };
  const ORDER = ['ask', 'fail', 'stall', 'work', 'think', 'done', 'unknown', 'rest'];
  const DOES = { read: 'olvas', desk: 'ír', run: 'futtat', comm: 'egyeztet' };
  const SAY = { say: 'írt valamit', prompt: 'új kérést kapott', ask: 'kérdez', error: 'egy hívása hibát adott', read: 'olvas', desk: 'ír', run: 'futtat', comm: 'egyeztet', test: 'tesztet futtatott', commit: 'commitolt', publish: 'artifactot tett közzé', msg: 'üzenetet kapott', compact: 'tömörítette a kontextusát' };
  const GROUPS = [['ask', 'rád vár', ['ask']], ['fail', 'hiba', ['fail', 'stall']], ['work', 'dolgozik', ['work', 'think']], ['done', 'kész', ['done']], ['rest', 'pihen', ['rest', 'unknown']]];
  const rank = m => { const i = ORDER.indexOf(m); return i < 0 ? ORDER.length : i; };
  const sort = list => list.slice().sort((a, b) => rank(a.mark) - rank(b.mark) || String(a.name).localeCompare(String(b.name), 'hu'));
  // coarse on purpose: a second hand would redraw the list for nothing
  const span = ms => { const m = Math.floor(Math.max(0, ms) / 60e3); return m < 1 ? 'most' : m < 60 ? m + ' perce' : Math.floor(m / 60) + ' ó ' + (m % 60 ? m % 60 + ' p ' : '') + 'óta'; };
  const age = ms => { const s = Math.round(Math.max(0, ms) / 1000); return s < 60 ? s + ' mp' : s < 3600 ? Math.floor(s / 60) + ' perc' : Math.floor(s / 3600) + ' óra ' + Math.floor(s % 3600 / 60) + ' perc'; };
  const names = l => l.slice(0, 3).map(s => s.name).join(', ') + (l.length > 3 ? ' és még ' + (l.length - 3) : '');
  function headline(list, now = 0) {
    const by = (...m) => sort(list.filter(s => m.includes(s.mark))), one = s => (s.room ? s.room + ' · ' : '') + span(now - s.since);
    const ask = by('ask'), bad = by('fail', 'stall'), busy = by('work', 'think'), done = by('done'), odd = by('unknown');
    if (ask.length) return { mark: 'ask', title: ask.length === 1 ? 'Rád vár: ' + ask[0].name : 'Rád vár ' + ask.length + ' munkamenet', sub: ask.length === 1 ? one(ask[0]) : names(ask) };
    if (bad.length) return { mark: bad[0].mark, title: bad.length === 1 ? (bad[0].mark === 'fail' ? 'Hiba: ' : 'Elakadt: ') + bad[0].name : 'Hiba vagy elakadás: ' + bad.length, sub: bad.length === 1 ? one(bad[0]) : names(bad) };
    if (busy.length) return { mark: 'work', title: busy.length === 1 ? 'Dolgozik: ' + busy[0].name : 'Dolgozik ' + busy.length + ' munkamenet', sub: busy.length === 1 ? one(busy[0]) : names(busy) };
    if (done.length) return { mark: 'done', title: done.length === 1 ? 'Kész: ' + done[0].name : 'Kész, mind ' + (/^5/.test(done.length) ? 'az ' : 'a ') + done.length, sub: done.length === 1 ? one(done[0]) : names(done) };
    if (odd.length) return { mark: 'unknown', title: 'Nem tudni', sub: names(odd) };
    if (list.length) return { mark: 'rest', title: 'Mindenki pihen', sub: 'egy munkamenet sem dolgozik' };
    return { mark: 'rest', title: 'Üres az épület', sub: 'az elmúlt 45 percben senki sem dolgozott' };
  }
  return { WORD, DOES, SAY, GROUPS, rank, sort, span, age, headline };
});
