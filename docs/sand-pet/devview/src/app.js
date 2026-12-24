// The developer view: the lock, the vault, the panels, the live window.
// Nothing readable is on the page until the six-digit code has opened the vault. While it is open the code and the key
// live in memory only; locking (by hand, by idleness, or by leaving) drops them and everything they opened.

const $ = (s, el = document) => el.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k);
  return n;
};
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const text = (bytes) => new TextDecoder().decode(bytes);

// ---- settings ----
const IDLE = 300; // seconds with no hand on the page before it locks itself
const POLL = 60; // seconds between looks for a newer build
const CHECK = 'vrg-devview: the code is right';
const params = new URLSearchParams(location.search);
// ?idle=20 can only shorten the wait, never lengthen it
const idle = Math.max(3, Math.min(IDLE, Number(params.get('idle')) || IDLE));
const poll = Math.max(2, Math.min(POLL, Number(params.get('poll')) || POLL));

// ---- state: all of it goes when the page locks ----
let secret = null; // { code, key }
let vault = null;
let data = null;
let urls = []; // object URLs handed out, to be revoked
let stopLive = null;
let lastHand = Date.now();
let hiddenAt = null;
let pollTimer = null;
let fresh = new Set(); // ids of features that became active since this reader's last visit

// ================= the lock =================
const lock = $('#lock');
const codeBox = $('#code');
const say = $('#say');
const cells = [];
{
  // six points on the hex's corners, filled clockwise from the upper left
  const g = $('#cells');
  for (const a of [240, 300, 0, 60, 120, 180]) {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    const cx = 80 * Math.cos((a * Math.PI) / 180);
    const cy = 80 * Math.sin((a * Math.PI) / 180);
    c.setAttribute('points', [0, 60, 120, 180, 240, 300].map((t) => (cx + 7 * Math.cos((t * Math.PI) / 180)).toFixed(2) + ',' + (cy + 7 * Math.sin((t * Math.PI) / 180)).toFixed(2)).join(' '));
    c.setAttribute('class', 'cell');
    g.append(c);
    cells.push(c);
  }
}
let wrong = 0;
let waitUntil = 0;
const showDigits = (n) => cells.forEach((c, i) => c.classList.toggle('on', i < n));
const focusCode = () => {
  if (document.body.classList.contains('locked')) codeBox.focus({ preventScroll: true });
};
lock.addEventListener('pointerdown', () => setTimeout(focusCode, 0));
window.addEventListener('focus', focusCode);
codeBox.addEventListener('input', async () => {
  codeBox.value = codeBox.value.replace(/\D/g, '').slice(0, 6);
  if (Date.now() < waitUntil || lock.classList.contains('work')) {
    codeBox.value = '';
    showDigits(0);
    return;
  }
  lock.classList.remove('no');
  showDigits(codeBox.value.length);
  if (codeBox.value.length === 6) await tryCode(codeBox.value);
});

async function loadVault() {
  const r = await fetch('vault.json?' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('no vault');
  const v = await r.json();
  if (v.format !== 'vrg-devview-vault' || v.version !== 1) throw new Error('unknown vault');
  return v;
}
async function keyFor(code, v) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: v.kdf.hash, salt: b64(v.kdf.salt), iterations: v.kdf.iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
}
const unseal = (key, iv, body) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(iv) }, key, body).then((b) => new Uint8Array(b));
async function opens(code, v) {
  const key = await keyFor(code, v);
  try {
    return text(await unseal(key, v.check.iv, b64(v.check.body))) === CHECK ? key : null;
  } catch {
    return null; // a wrong code cannot decrypt
  }
}
// One file out of the vault, decrypted.
async function take(name) {
  const f = vault.files[name];
  if (!f || !secret) throw new Error('not open');
  const r = await fetch(f.path + '?' + vault.kdf.salt.slice(0, 8), { cache: 'no-store' });
  return unseal(secret.key, f.iv, await r.arrayBuffer());
}

async function tryCode(code) {
  lock.classList.add('work');
  say.textContent = 'Checking';
  try {
    const v = await loadVault();
    const key = await opens(code, v);
    if (!key) throw new Error('wrong');
    vault = v;
    secret = { code, key };
    data = JSON.parse(text(await take('data.json')));
    if (data.format !== 'vrg-devview-data' || data.version !== 1) throw new Error('unknown data');
    wrong = 0;
    await unlock();
  } catch (e) {
    secret = null;
    vault = null;
    data = null;
    wrong++;
    // each miss makes the next try wait longer: 1, 2, 4 ... 30 seconds
    const wait = Math.min(30, 2 ** (wrong - 1));
    waitUntil = Date.now() + wait * 1000;
    lock.classList.add('no', 'wait');
    say.textContent = 'Not opened. Wait ' + wait + ' seconds.';
    setTimeout(() => {
      lock.classList.remove('no', 'wait');
      showDigits(0);
      say.textContent = '';
    }, wait * 1000);
  } finally {
    lock.classList.remove('work');
    codeBox.value = '';
    if (!secret) setTimeout(() => showDigits(0), 450);
  }
}

// What this reader has already seen is remembered between visits as fingerprints only (the first 12 hex digits of a
// SHA-256), so a locked page's storage names nothing.
async function mark(id) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('devview-seen:' + id));
  return [...new Uint8Array(d).slice(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function remember() {
  const active = data.features.filter((f) => f.state === 'active');
  const marks = await Promise.all(active.map((f) => mark(f.id)));
  const seen = JSON.parse(localStorage.getItem('devview-seen') || 'null');
  localStorage.setItem('devview-seen', JSON.stringify(marks));
  return seen ? active.filter((f, i) => !seen.includes(marks[i])).map((f) => f.id) : [];
}

async function unlock() {
  showDigits(0);
  say.textContent = '';
  fresh = new Set(await remember());
  document.body.classList.remove('locked');
  document.title = 'Sand pet · dev view';
  lastHand = Date.now();
  render();
  pollTimer = setInterval(lookForNewer, poll * 1000);
}

function lockNow() {
  if (!secret && document.body.classList.contains('locked')) return;
  clearInterval(pollTimer);
  if (view3d) view3d.close();
  view3d = null;
  delete window.__view3d;
  if (stopLive) stopLive();
  stopLive = null;
  for (const u of urls) URL.revokeObjectURL(u);
  urls = [];
  secret = null;
  vault = null;
  data = null;
  labModules = null;
  $('#view').replaceChildren();
  $('#view').hidden = true;
  $('#toasts').replaceChildren();
  const pv = $('#petview');
  if (pv) pv.remove();
  document.title = '\u2B21';
  document.body.classList.add('locked');
  codeBox.value = '';
  showDigits(0);
  focusCode();
}

// idleness: no hand on the page for `idle` seconds, or the page out of sight that long, or the page being left
for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll']) window.addEventListener(ev, () => (lastHand = Date.now()), { passive: true, capture: true });
setInterval(() => {
  if (secret && Date.now() - lastHand > idle * 1000) lockNow();
}, 1000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && secret && Date.now() - hiddenAt > idle * 1000) lockNow();
});
window.addEventListener('pagehide', lockNow);

// ================= live: a newer build =================
async function lookForNewer() {
  if (!secret) return;
  try {
    const r = await fetch('version.json?' + Date.now(), { cache: 'no-store' });
    const ver = await r.json();
    if (ver.sha === data.built.sha) return;
    const v = await loadVault();
    const key = await opens(secret.code, v);
    if (!key) return lockNow(); // the code was changed: ask again
    const before = new Map(data.features.map((f) => [f.id, f.state]));
    vault = v;
    secret.key = key;
    data = JSON.parse(text(await take('data.json')));
    const now = data.features.filter((f) => f.state === 'active' && before.get(f.id) !== 'active');
    for (const f of now) fresh.add(f.id);
    await remember();
    render();
    toast('Build ' + data.built.v);
    for (const f of now) toast('New: ' + f.label);
  } catch {
    /* offline or mid-deploy: try again at the next look */
  }
}
function toast(msg) {
  const t = el('div', { class: 'toast' }, msg);
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 9000);
}

// ================= the panels =================
const AREA = { pet: 'Pet', lab: 'Lab', notes: 'Notes', view: 'View' };
let featureFilter = 'all';
let termFilter = '';

function render() {
  const view = $('#view');
  const keepScroll = window.scrollY;
  if (stopLive) stopLive();
  stopLive = null;
  view.hidden = false;
  view.replaceChildren(
    el('header', { class: 'top' },
      el('h1', {}, 'Sand pet', el('small', {}, 'Developer view')),
      el('div', { class: 'meta' },
        el('span', { class: 'live', title: 'Looks for a newer build every ' + poll + ' seconds' }, el('i'), 'Live'),
        el('span', { class: 'data', id: 'build' }, data.built.v + ' · ' + data.built.at + ' · ' + data.built.sha),
        el('button', { id: 'go3d', class: 'go', onclick: enter3d }, '3D view'),
        el('button', { id: 'face', onclick: nextFace, title: 'Suit, graphite, CRT' }, 'Face'),
        el('button', { id: 'lockbtn', onclick: lockNow }, 'Lock'))),
    el('div', { class: 'grid' }, panelNow(), panelCreations(), panelWindow(), panelExperiments(), panelHistory(), panelTerms()),
    el('footer', {}, 'Locks itself after ' + (idle >= 60 ? Math.round(idle / 60) + ' minutes' : idle + ' seconds') + ' without a hand on it.'),
  );
  window.scrollTo(0, keepScroll);
}

// the 3D mode: the whole project as one scene
let view3d = null;
async function enter3d(e) {
  if (view3d) return;
  const b = e && e.currentTarget;
  if (b) b.disabled = true;
  try {
    const [{ open3d }, lab] = await Promise.all([import('./view3d.js'), linkLab()]);
    if (!secret) return;
    // a key for what the 3D view keeps in this browser (recorded movements): made from the code, like the vault's key,
    // but with a salt of its own that no build changes, so that what was kept stays readable from build to build
    const mine = secret;
    const keep = () => mine.keep || (mine.keep = (async () => {
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(mine.code), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('sand pet developer view: kept movements, v1'), iterations: 600000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    })());
    view3d = await open3d({ data, lab, keep, quality: params.get('q'), scene: params.get('scene'), onClose: () => (view3d = null) });
    window.__view3d = view3d; // for the browser test and for a curious console
  } catch (err) {
    toast('3D: ' + err.message);
  } finally {
    if (b) b.disabled = false;
  }
}

const FACES = ['suit', 'graphite', 'crt'];
function nextFace() {
  const h = document.documentElement;
  h.dataset.face = FACES[(FACES.indexOf(h.dataset.face) + 1) % FACES.length];
}

function panelNow() {
  const fs = data.features;
  const count = (s) => fs.filter((f) => f.state === s).length;
  const list = el('ul', { class: 'list', id: 'features' });
  const fill = () => {
    const order = { active: 0, work: 1, planned: 2 };
    const rows = fs
      .filter((f) => featureFilter === 'all' || f.creation === featureFilter)
      .sort((a, b) => Number(fresh.has(b.id)) - Number(fresh.has(a.id)) || order[a.state] - order[b.state] || (b.since || '').localeCompare(a.since || ''));
    list.replaceChildren(...rows.map((f) =>
      el('li', { class: f.state + (fresh.has(f.id) ? ' new' : ''), 'data-id': f.id },
        el('i'),
        el('span', {}, el('b', {}, f.label), el('span', { class: 'tag' }, AREA[f.creation]), fresh.has(f.id) && el('span', { class: 'tag new' }, 'New')),
        el('span', { class: 'data' }, f.since || (f.state === 'work' ? 'in work' : 'planned')),
        el('p', {}, f.text))));
  };
  const tabs = el('div', { class: 'row', role: 'group', 'aria-label': 'Show' },
    ['all', 'pet', 'lab', 'notes', 'view'].map((k) => el('button', { 'aria-pressed': String(featureFilter === k), onclick: (e) => {
      featureFilter = k;
      for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
      fill();
    } }, k === 'all' ? 'All' : AREA[k])));
  fill();
  return el('section', { class: 'panel wide', id: 'now' },
    el('h2', {}, 'Now', el('span', { class: 'data' }, fresh.size ? fresh.size + ' new' : '')),
    el('div', { class: 'figures' },
      el('div', { class: 'figure' }, el('b', {}, String(count('active'))), el('span', {}, 'Active')),
      el('div', { class: 'figure' }, el('b', {}, String(count('work'))), el('span', {}, 'In work')),
      el('div', { class: 'figure' }, el('b', {}, String(count('planned'))), el('span', {}, 'Planned'))),
    tabs,
    el('div', { class: 'scroll' }, list));
}

async function download(name, type) {
  const blob = new Blob([await take(name)], { type });
  const u = URL.createObjectURL(blob);
  urls.push(u);
  const a = el('a', { href: u, download: name });
  document.body.append(a);
  a.click();
  a.remove();
}
async function openPet() {
  const u = URL.createObjectURL(new Blob([await take('sand-pet.html')], { type: 'text/html' }));
  urls.push(u);
  const close = () => $('#petview')?.remove();
  document.body.append(el('div', { id: 'petview' },
    el('div', { class: 'bar' }, el('span', { class: 'label' }, 'Sand pet'), el('span', { class: 'data' }, data.built.sha), el('span', { style: 'flex:1' }), el('button', { onclick: close }, 'Close')),
    el('iframe', { src: u, title: 'Sand pet', allow: 'accelerometer; gyroscope' })));
}
function panelCreations() {
  const s = data.stats;
  const busy = (fn) => async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      await fn();
    } finally {
      b.disabled = false;
    }
  };
  return el('section', { class: 'panel narrow', id: 'creations' },
    el('h2', {}, 'Creations'),
    el('div', { class: 'cards' },
      el('div', { class: 'card', id: 'card-pet' },
        el('h3', {}, 'Sand pet'),
        el('p', {}, 'One page, no library, no network. ' + s.petModules + ' tested modules, ' + Math.round(s.petBytes / 1024) + ' KB.'),
        el('div', { class: 'row' }, el('button', { class: 'go', id: 'open-pet', onclick: busy(openPet) }, 'Open'), el('button', { id: 'get-pet', onclick: busy(() => download('sand-pet.html', 'text/html')) }, 'Get'))),
      el('div', { class: 'card', id: 'card-lab' },
        el('h3', {}, 'The lab'),
        el('p', {}, s.labExperiments + ' experiments done, ' + s.labChecks + ' check files, ' + s.labFiles + ' files. Plain node, no dependency.'),
        el('div', { class: 'row' }, el('button', { id: 'get-lab', onclick: busy(() => download('sand-pet-lab.zip', 'application/zip')) }, 'Get'))),
      el('div', { class: 'card', id: 'card-duo' },
        el('h3', {}, 'Both'),
        el('p', {}, 'The pet and the lab in one archive.'),
        el('div', { class: 'row' }, el('button', { id: 'get-duo', onclick: busy(() => download('sand-pet-duo.zip', 'application/zip')) }, 'Get duo')))));
}

function panelExperiments() {
  return el('section', { class: 'panel half', id: 'experiments' },
    el('h2', {}, 'Experiments', el('span', { class: 'data' }, data.experiments.filter((e) => e.state === 'done').length + ' of ' + data.experiments.length)),
    el('div', { class: 'scroll' }, el('ul', { class: 'list' }, data.experiments.map((e) =>
      el('li', { class: e.state === 'done' ? 'done' : 'planned' }, el('i'), el('b', {}, e.name), el('span', { class: 'data' }, e.date || e.state), el('p', {}, e.result ? e.result.charAt(0).toUpperCase() + e.result.slice(1) + '.' : ''))))));
}

function panelHistory() {
  const box = el('div', { class: 'scroll' });
  let day = null;
  let ul = null;
  for (const c of data.history) {
    if (c.date !== day) {
      day = c.date;
      ul = el('ul', { class: 'log' });
      box.append(el('div', { class: 'day' }, day), ul);
    }
    ul.append(el('li', {}, el('span', { class: 'tag' }, c.areas.map((a) => AREA[a]).join(' + ')), c.subject.replace(/^(SandPet|Sand pet lab|Sand pet|Research): ?/, '')));
  }
  return el('section', { class: 'panel half', id: 'history' }, el('h2', {}, 'History', el('span', { class: 'data' }, data.history.length + ' steps')), box);
}

function panelTerms() {
  const t = data.terms;
  const box = el('div', { class: 'terms', id: 'termlist' });
  const fill = () => {
    const q = termFilter.trim().toLowerCase();
    const rows = t.list.filter((x) => !q || (x.term + ' ' + x.field + ' ' + x.meaning).toLowerCase().includes(q));
    box.replaceChildren(...rows.map((x) => el('div', {},
      el('b', {}, x.term), el('span', { class: 'tag', style: 'margin-left:8px;font:600 11px var(--caps);letter-spacing:.2em;text-transform:uppercase;color:var(--faint)' }, x.field),
      el('p', {}, x.meaning),
      el('span', { class: 'data' }, ['pet', 'lab', 'notes'].filter((a) => x[a]).map((a) => AREA[a].toLowerCase() + ' ' + x[a]).join(' · ')))));
    $('#termcount', panel).textContent = rows.length + ' of ' + t.list.length;
  };
  const panel = el('section', { class: 'panel', id: 'terms' },
    el('h2', {}, 'Terms', el('span', { class: 'data', id: 'termcount' })),
    el('div', { class: 'row' }, el('input', { class: 'find', type: 'search', placeholder: 'find a term', 'aria-label': 'Find a term', value: termFilter, oninput: (e) => {
      termFilter = e.target.value;
      fill();
    } }), el('span', { class: 'data' }, 'counted over ' + t.files + ' files of the work')),
    box);
  fill();
  return panel;
}

// ================= the live window: the lab's own modules, running =================
let labModules = null;
async function linkLab() {
  if (labModules) return labModules;
  const made = {};
  for (const name of vault.live) {
    let src = text(await take('lab/' + name));
    const dir = name.split('/').slice(0, -1);
    src = src.replace(/from\s+'(\.{1,2}\/[^']+)'/g, (all, spec) => {
      const parts = [...dir];
      for (const p of spec.split('/')) {
        if (p === '..') parts.pop();
        else if (p !== '.') parts.push(p);
      }
      const u = made[parts.join('/')];
      if (!u) throw new Error('the live window has no ' + parts.join('/'));
      return "from '" + u + "'";
    });
    made[name] = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    urls.push(made[name]);
  }
  const m = {};
  for (const name of vault.live) m[name] = await import(/* a module the vault just gave us */ made[name]);
  labModules = m;
  return m;
}

// patches above a level (four neighbours, wrapped): how many of three cells or more, and the share of matter in them
function bodiesOf(frame, n, level) {
  const lab = new Int32Array(n * n).fill(-1);
  const stack = [];
  let bodies = 0;
  let inside = 0;
  let total = 0;
  for (let i = 0; i < frame.length; i++) total += frame[i];
  for (let s = 0; s < n * n; s++) {
    if (lab[s] !== -1 || !(frame[s] > level)) continue;
    let size = 0;
    let mass = 0;
    lab[s] = s;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop();
      size++;
      mass += frame[i];
      const x = i % n;
      const y = (i - x) / n;
      for (const j of [y * n + ((x + 1) % n), y * n + ((x + n - 1) % n), ((y + 1) % n) * n + x, ((y + n - 1) % n) * n + x])
        if (lab[j] === -1 && frame[j] > level) {
          lab[j] = s;
          stack.push(j);
        }
    }
    if (size >= 3) {
      bodies++;
      inside += mass;
    }
  }
  return { bodies, share: total > 0 ? inside / total : 0 };
}

const TAX = { perParticle: 0.6, base: 0.001, crowd: 0.0001, draw: 0.01, wake: 0.2 };
const WORLDS = {
  spots: { label: 'Spots', about: 'Gray-Scott spots: food flows in, bodies eat it, grow and divide. A wound refills by itself.', cut: true },
  turning: { label: 'Turning', about: 'Every particle turns toward the side with more neighbours. Bodies gather and divide, at no cost; a wounded place stays empty.', cut: false },
  taxed: { label: 'Taxed', about: 'The same particles with an energy tank, an upkeep and a free pool. Limp particles are drawn dim. Cut the return and every body dissolves.', cut: true },
  trail: { label: 'Trail', about: 'Agents follow and lay a trail. The network bridges a wound within moments.', cut: false },
};
function panelWindow() {
  let kind = 'spots';
  let world = null;
  let raf = 0;
  let steps = 0;
  let seed = 1;
  let wounded = false;
  let inView = true;
  const canvas = el('canvas', { id: 'stage', width: 384, height: 384 });
  const ctx = canvas.getContext('2d');
  const out = { step: el('dd', { id: 'r-step' }, '0'), bodies: el('dd', { id: 'r-bodies' }, '-'), share: el('dd', { id: 'r-share' }, '-'), extra: el('dd', { id: 'r-extra' }, '-') };
  const extraName = el('dt', {}, 'Limp');
  const about = el('p', { class: 'hint', id: 'about' });
  const cutBtn = el('button', { id: 'cut', onclick: () => {
    if (world && world.cut) (world.cut(), (cutBtn.disabled = true));
  } }, 'Cut supply');
  const middle = (side) => (x, y) => x >= side / 4 && x < (3 * side) / 4 && y >= side / 4 && y < (3 * side) / 4;
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  function make(lab) {
    const m = { ...lab['x0/worlds.mjs'], ...lab['x3/bodies.mjs'], ...lab['x3-cost/cost.mjs'], ...lab['x4/trail.mjs'] };
    steps = 0;
    wounded = false;
    cutBtn.disabled = !WORLDS[kind].cut;
    about.textContent = WORLDS[kind].about;
    extraName.textContent = kind === 'taxed' ? 'Limp' : 'Seed';
    if (kind === 'spots') {
      const n = 96;
      const g = m.grayScott(n, seed, m.SPOTS, 4);
      return { n, per: 14, step: (k) => g.step(k), frame: () => g.frame(), level: 0.15, top: 0.4, wound: () => g.wipe(middle(n)), cut: () => g.starve(), extra: () => String(seed) };
    }
    if (kind === 'trail') {
      const n = 128;
      const t = m.trailNetwork(n, 2300, seed);
      return { n: n / 2, per: 2, step: (k) => t.step(k), frame: () => t.frame(), level: 13.5, top: 60, wound: () => t.scatter(middle(n)), extra: () => String(seed) };
    }
    const L = 134;
    const w = m.taxedTurning(1800, L, seed, kind === 'taxed' ? TAX : null);
    return { n: 67, per: 3, step: (k) => w.step(k), frame: () => m.raster(w.X, w.Y, L, 67), level: 0.24, particles: w, L, wound: () => w.scatter(middle(L)), cut: kind === 'taxed' ? () => w.starve() : null, extra: () => (kind === 'taxed' ? Math.round(w.limpShare() * 100) + '%' : String(seed)) };
  }

  function draw() {
    const [br, bg, bb] = rgb(css('--bg'));
    const [ir, ig, ib] = rgb(css('--ink'));
    const W = canvas.width;
    ctx.fillStyle = css('--bg');
    ctx.fillRect(0, 0, W, W);
    const frame = world.frame();
    if (world.particles) {
      const p = world.particles;
      const st = p.state();
      const k = W / world.L;
      for (let i = 0; i < st.X.length; i++) {
        ctx.fillStyle = st.limp[i] ? css('--trace') : css('--ink');
        ctx.fillRect(st.X[i] * k - 1, st.Y[i] * k - 1, 2, 2);
      }
    } else {
      const n = world.n;
      const img = ctx.createImageData(n, n);
      for (let i = 0; i < n * n; i++) {
        const a = Math.max(0, Math.min(1, frame[i] / world.top));
        img.data[4 * i] = br + (ir - br) * a;
        img.data[4 * i + 1] = bg + (ig - bg) * a;
        img.data[4 * i + 2] = bb + (ib - bb) * a;
        img.data[4 * i + 3] = 255;
      }
      const off = new OffscreenCanvas(n, n);
      off.getContext('2d').putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, W, W);
    }
    if (wounded) {
      ctx.strokeStyle = css('--ask');
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 18]);
      ctx.strokeRect(W / 4 + 0.5, W / 4 + 0.5, W / 2, W / 2);
      ctx.setLineDash([]);
    }
    if (steps % (world.per * 10) === 0) {
      const b = bodiesOf(frame, world.n, world.level);
      out.bodies.textContent = String(b.bodies);
      out.share.textContent = Math.round(b.share * 100) + '%';
      out.extra.textContent = world.extra();
    }
    out.step.textContent = String(steps);
  }
  function tick() {
    raf = requestAnimationFrame(tick);
    if (!world || document.hidden || !inView) return;
    world.step(world.per);
    steps += world.per;
    draw();
  }
  async function start() {
    const m = await linkLab();
    if (!secret) return;
    world = make(m);
    draw();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  }
  const io = new IntersectionObserver((es) => (inView = es[0].isIntersecting));
  io.observe(canvas);
  stopLive = () => {
    cancelAnimationFrame(raf);
    io.disconnect();
    world = null;
  };
  const tabs = el('div', { class: 'row', role: 'group', 'aria-label': 'World' }, Object.entries(WORLDS).map(([k, w]) =>
    el('button', { 'aria-pressed': String(k === kind), 'data-world': k, onclick: (e) => {
      kind = k;
      for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
      start();
    } }, w.label)));
  start().catch((e) => (about.textContent = 'The live window could not start: ' + e.message));
  return el('section', { class: 'panel', id: 'window' },
    el('h2', {}, 'Lab window', el('span', { class: 'data' }, 'the lab’s own modules, running here')),
    el('div', { class: 'window' },
      canvas,
      el('div', {},
        tabs,
        el('div', { class: 'row', style: 'margin-top:8px' },
          el('button', { id: 'wound', onclick: () => {
            if (world) (world.wound(), (wounded = true));
          } }, 'Wound'),
          cutBtn,
          el('button', { id: 'again', onclick: () => {
            seed++;
            start();
          } }, 'New seed')),
        el('dl', { class: 'read' }, el('dt', {}, 'Step'), out.step, el('dt', {}, 'Bodies'), out.bodies, el('dt', {}, 'In bodies'), out.share, extraName, out.extra),
        about)));
}

focusCode();
