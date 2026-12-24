// The Movement Patterns learning mode of the 3D view: a glass panel where short hand movements are recorded or added
// from a file, kept, looked through, played on the pet ("move like this") and downloaded as one pack.
// What is kept stays in this browser (IndexedDB), sealed with a key made from the page's code: a locked page, or anyone
// else with this device, reads only ciphertext. The pack file is how the library leaves the browser, for the Data Vault.
import { recorder, refuse, pattern, learn, pack, unpack, LIMITS } from './patterns.js';

const DB = 'sandpet-devview', STORE = 'moves';
const NS = 'http://www.w3.org/2000/svg';
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const k in attrs) k === 'text' ? (e.textContent = attrs[k]) : k.startsWith('on') ? e.addEventListener(k.slice(2), attrs[k]) : e.setAttribute(k, attrs[k]);
  e.append(...kids.filter(Boolean));
  return e;
};

// ---- the sealed store ----
function db() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error || new Error('this browser keeps nothing for pages'));
  });
}
const run = async (mode, fn) => {
  const d = await db();
  try {
    return await new Promise((ok, no) => {
      const tx = d.transaction(STORE, mode), out = fn(tx.objectStore(STORE));
      tx.oncomplete = () => ok(out && 'result' in out ? out.result : undefined);
      tx.onerror = tx.onabort = () => no(tx.error || new Error('the store refused'));
    });
  } finally { d.close(); }
};
async function seal(key, move) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { id: move.id, iv, body: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(move))) };
}
const unseal = async (key, row) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: row.iv }, key, row.body)));

// One thing kept under a name of its own in the same sealed store (the hand scan uses this). get: null when it is not
// there or cannot be opened with this key.
export const sealed = {
  async put(key, id, value) { const row = await seal(key, { id, value }); await run('readwrite', (s) => s.put(row)); },
  async get(key, id) { try { const row = await run('readonly', (s) => s.get(id)); return row ? (await unseal(key, row)).value : null; } catch (e) { return null; } },
  async drop(id) { try { await run('readwrite', (s) => s.delete(id)); } catch (e) { /* it was not there */ } },
};

// a pattern's path as a small drawing: where it starts is the dot
function glyph(p) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-1.3 -1.3 2.6 2.6');
  svg.setAttribute('class', 'mv-glyph');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(NS, 'polyline');
  line.setAttribute('points', p.path.map((q) => `${q[0]},${-q[1]}`).join(' '));
  const dot = document.createElementNS(NS, 'circle');
  dot.setAttribute('cx', p.path[0][0]);
  dot.setAttribute('cy', -p.path[0][1]);
  dot.setAttribute('r', 0.14);
  svg.append(line, dot);
  return svg;
}
const words = (p) => `${p.kind} · ${p.seconds.toFixed(1)} s${p.tempo ? ` · beat ${p.tempo.toFixed(1)} s` : ''}`;

// box: the element to fill. keep(): Promise<CryptoKey> for sealing. handOn(): is a hand being tracked now.
// track(file, onHand): Promise, runs a video file through the hand tracker. onLike(pattern): play it on the pet.
// onLearned(learned | null): what the library teaches, or null when it is not to be used.
// Returns { frame(hand|null, tMs), add(recording, name), moves(), recording, clear() }.
export function learnPanel(box, { keep, handOn, track, onLike, onLearned }) {
  let moves = [], rec = null, use = false, key = null, busy = false;
  const said = h('p', { class: 'mv-said', role: 'status' });
  const list = h('ol', { class: 'mv-list' });
  const taught = h('p', { class: 'mv-taught' });
  const recBtn = h('button', { type: 'button', id: 'mv-rec', text: 'Record', onclick: () => (rec ? stop() : start()) });
  const file = h('input', { type: 'file', id: 'mv-file', accept: '.json,application/json,video/*', hidden: '' });
  const useBox = h('input', { type: 'checkbox', id: 'mv-use', onchange: (e) => ((use = e.target.checked), teach()) });
  file.addEventListener('change', async () => {
    const f = file.files[0];
    file.value = '';
    if (f) await take(f);
  });
  box.replaceChildren(
    h('h3', { text: 'Movement patterns' }),
    h('p', { class: 'mv-about', text: `Show it a movement of your hand, up to ${LIMITS.seconds} seconds. It is kept as learning material, and the fox can be told to move like it.` }),
    h('div', { class: 'mv-row' }, recBtn, h('button', { type: 'button', id: 'mv-add', text: 'Add a file', onclick: () => file.click() }), file,
      h('button', { type: 'button', id: 'mv-get', text: 'Download all', onclick: download })),
    said, list, taught,
    h('label', { class: 'mv-use' }, useBox, h('span', { text: 'Let the fox start and stop the way these do' })),
  );
  const say = (t) => (said.textContent = t);

  const sealKey = async () => key || (key = await keep());
  function teach() {
    const l = learn(moves.map((m) => m.pattern));
    taught.textContent = !l.count ? 'Nothing kept yet.'
      : `${l.count} kept (${Object.entries(l.kinds).map(([k, n]) => `${n} ${k}`).join(', ')}).` +
        (l.rise !== null ? ` A start takes ${l.rise.toFixed(2)} s, a stop ${l.fall.toFixed(2)} s.` : ' None of them starts or stops, so they teach no timing yet.') + (l.tempo ? ` Beat: ${l.tempo.toFixed(1)} s.` : '');
    useBox.disabled = l.rise === null;
    onLearned(use && l.rise !== null ? l : null);
  }
  function draw() {
    list.replaceChildren(...moves.map((m) => h('li', { 'data-id': m.id }, glyph(m.pattern),
      h('span', { class: 'mv-name' }, h('b', { text: m.name }), h('span', { text: words(m.pattern) })),
      h('button', { type: 'button', class: 'mv-like', text: 'Move like this', onclick: () => (onLike(m.pattern), say(`The fox moves like "${m.name}".`)) }),
      h('button', { type: 'button', class: 'mv-drop', 'aria-label': `Forget ${m.name}`, text: '×', onclick: () => drop(m.id) }))));
    teach();
  }
  // a recording comes in: checked, read for its pattern, sealed and kept
  async function add(recording, name = '') {
    const no = refuse(recording);
    if (no) throw new Error(no);
    const p = pattern(recording);
    if (!p) throw new Error('no movement in it: too short, or no hand in most of it');
    const id = `mv-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
    const move = { id, name: name || `${p.kind[0].toUpperCase()}${p.kind.slice(1)} ${moves.filter((m) => m.pattern.kind === p.kind).length + 1}`, at: (recording.meta && recording.meta.at) || new Date().toISOString(), pattern: p, recording };
    try {
      const row = await seal(await sealKey(), move);
      await run('readwrite', (s) => s.put(row));
    } catch (e) {
      say(`Kept for now only: this browser would not store it (${e.message || e}).`);
    }
    moves.push(move);
    draw();
    return move;
  }
  async function drop(id) {
    moves = moves.filter((m) => m.id !== id);
    draw(); // at once: the row must not stay to be pressed again while the store works
    try { await run('readwrite', (s) => s.delete(id)); } catch (e) { /* it was never stored */ }
  }
  // a file: a recording, a pack of them, or a film of a hand
  async function take(f) {
    if (busy) return;
    busy = true;
    try {
      if (/^video\//.test(f.type)) {
        say('Watching the film for a hand.');
        const r = recorder({ facing: 'environment', note: 'from a film' });
        await track(f, (hand, t) => r.add(t, hand));
        const doc = r.finish();
        if (!doc) throw new Error('no hand was seen in the film');
        const m = await add(doc);
        say(`Kept "${m.name}" from the film.`);
      } else {
        if (f.size > 20e6) throw new Error('the file is too large to be short movements');
        const got = unpack(JSON.parse(await f.text()));
        let kept = 0, why = '';
        for (const g of got) try { await add(g.recording, g.name); kept += 1; } catch (e) { why = e.message; }
        say(`${kept} of ${got.length} taken from the file.${why ? ` Left out: ${why}.` : ''}`);
      }
    } catch (e) {
      say(`Not taken: ${e instanceof SyntaxError ? 'the file is not JSON' : e.message || e}.`);
    } finally { busy = false; }
  }
  function download() {
    if (!moves.length) return say('Nothing kept yet.');
    const a = h('a', { download: `movement-patterns-${new Date().toISOString().slice(0, 10)}.json` });
    a.href = URL.createObjectURL(new Blob([JSON.stringify(pack(moves))], { type: 'application/json' }));
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    say(`${moves.length} in the pack. It is not sealed: keep it where you keep your own files.`);
  }
  function start() {
    if (!handOn()) return say('Turn Hand on first (a camera), or add a file.');
    rec = recorder({ facing: 'user' });
    recBtn.textContent = 'Stop';
    recBtn.setAttribute('aria-pressed', 'true');
    say('Recording. Move your hand.');
  }
  async function stop() {
    const r = rec;
    rec = null;
    recBtn.textContent = 'Record';
    recBtn.setAttribute('aria-pressed', 'false');
    const doc = r && r.finish();
    try {
      if (!doc) throw new Error('no hand was seen');
      const m = await add(doc);
      say(`Kept "${m.name}".`);
    } catch (e) { say(`Not kept: ${e.message || e}.`); }
  }
  // what was kept before, opened with the key
  (async () => {
    try {
      const rows = await run('readonly', (s) => s.getAll());
      const k = rows.length ? await sealKey() : null;
      let lost = 0;
      for (const row of rows) if (String(row.id).startsWith('mv-')) try { const m = await unseal(k, row); if (!refuse(m.recording) && m.pattern) moves.push(m); else lost += 1; } catch (e) { lost += 1; }
      moves.sort((a, b) => (a.at < b.at ? -1 : 1));
      if (lost) say(`${lost} kept under another code could not be opened.`);
    } catch (e) { say('This browser keeps nothing for this page; what you record lasts until it closes.'); }
    draw();
  })();
  draw();
  return {
    get recording() { return !!rec; },
    moves: () => moves.map((m) => ({ ...m })),
    add,
    // every tracked frame comes through here while a take is running
    frame(hand, t) {
      if (!rec) return;
      rec.add(t, hand);
      if (rec.full) stop();
      else say(`Recording: ${rec.seconds.toFixed(1)} s.`);
    },
    async clear() { for (const m of [...moves]) await drop(m.id); },
  };
}
