// favdoor.js — the Rövidkódok card's door to the Kedvencek (WP-70): vrg-app://powerwords/__vrg/fav. The card (catalog id
// `powerwords`) reads which words are starred and stars or unstars one; it can touch only word: favourites. Every other app origin,
// and every web page, is refused (web tabs run in persist:vrg-web, where vrg-app:// has no handler at all). The applinks.js pattern.
//   GET  → { ok, words: [starred powerwords] }
//   POST { word, on } → the word starred (on: true) or unstarred, then { ok, on, words }
// Pure: main passes { method, url, origin, body } and gets { status, json }; onChange() lets main tell the frame.
'use strict';

const APP = 'powerwords';
const PATH = '/__vrg/fav';
const MAX_BODY = 4096;

const pathOf = url => { try { const u = new URL(url); return u.protocol === 'vrg-app:' && u.host === APP ? u.pathname : ''; } catch (e) { return ''; } };
const isFavRequest = url => pathOf(url) === PATH;

function createFavDoor({ favorites, onChange = () => {} }) {
  function handle({ method, url, origin, body }) {
    if (!isFavRequest(url)) return { status: 404, json: { ok: false, hu: 'Nincs ilyen.' } };
    if (origin && origin !== 'vrg-app://' + APP) return { status: 403, json: { ok: false, hu: 'Csak a Rövidkódok kérheti.' } };
    if (method === 'GET') return { status: 200, json: { ok: true, words: favorites.words() } };
    if (method !== 'POST') return { status: 405, json: { ok: false, hu: 'GET vagy POST.' } };
    if (origin !== 'vrg-app://' + APP) return { status: 403, json: { ok: false, hu: 'Írni csak a Rövidkódok írhat.' } };
    if (typeof body !== 'string' || body.length > MAX_BODY) return { status: 413, json: { ok: false, hu: 'Túl nagy kérés.' } };
    let j;
    try { j = JSON.parse(body); } catch (e) { return { status: 400, json: { ok: false, hu: 'Nem JSON.' } }; }
    if (!j || typeof j.word !== 'string' || typeof j.on !== 'boolean') return { status: 400, json: { ok: false, hu: 'word és on kell.' } };
    const ref = 'word:' + j.word;
    const r = j.on ? favorites.add(ref, j.word) : favorites.remove(ref);
    if (!r || r.ok === false) return { status: 400, json: { ok: false, hu: (r && r.hu) || 'Nem sikerült.' } };
    if (!r.already) onChange();
    return { status: 200, json: { ok: true, on: j.on, words: favorites.words() } };
  }
  return { handle };
}

module.exports = { createFavDoor, isFavRequest, APP, PATH };
