// VRG Tablet — core: data, settings, the running set, launching, sessions.
// One module scope: later files (10-…, 20-…) use these names directly.
const D = JSON.parse(document.getElementById('tablet-data').textContent || 'null') || { districts: [], pages: [], servers: [] };
const SHELL = location.protocol === 'vrg-app:';          // inside the VRG Desktop shell: launches go through vrg-item:
const $ = id => document.getElementById(id);
const ROOT = document.documentElement;

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const pad2 = n => String(n).padStart(2, '0');

// ---------------------------------------------------------------- storage (null under file:// in some browsers: then memory only)
const store = (() => { try { const s = window.localStorage; s.setItem('_t', '1'); s.removeItem('_t'); return s; } catch (e) { return null; } })();
const LS = {
  get(k, d) { try { const v = store && store.getItem('vrg-tablet.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { store && store.setItem('vrg-tablet.' + k, JSON.stringify(v)); } catch (e) { /* full or blocked */ } },
};

// ---------------------------------------------------------------- the unit index
const UNITS = new Map();   // id → { u, b (building), d (district), console: bool }
for (const d of D.districts) for (const b of d.buildings) {
  UNITS.set(b.id, { u: b, b, d, console: false });
  for (const c of b.consoles) UNITS.set(c.id, { u: c, b, d, console: true });
}
const RANK = { user: 0, dev: 1, all: 2 };

// ---------------------------------------------------------------- settings: three look axes + handedness + layout + behaviour
const DEFAULTS = { skin: 'suit', theme: 'dark', color: 'narrow', corner: 'left', layout: 'scroll', level: 'all', motion: true,
  view: '3d', labels: true, canvasMode: 'session', probe: true, autosave: true, shadows: true };
const SET = Object.assign({}, DEFAULTS, LS.get('settings', {}));
const bus = new EventTarget();
const emit = (type, detail) => bus.dispatchEvent(new CustomEvent(type, { detail }));
const on = (type, fn) => bus.addEventListener(type, e => fn(e.detail));

function applySettings() {
  ROOT.dataset.skin = SET.skin; ROOT.dataset.theme = SET.theme; ROOT.dataset.color = SET.color;
  ROOT.dataset.corner = SET.corner; ROOT.dataset.layout = SET.layout; ROOT.dataset.motion = SET.motion ? 'on' : 'off';
}
function setSetting(k, v) { SET[k] = v; LS.set('settings', SET); applySettings(); emit('settings', { k, v }); }
const visible = u => (RANK[u.level] ?? 2) <= RANK[SET.level];

// ---------------------------------------------------------------- toast + clock
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }

// ---------------------------------------------------------------- running set
const RUN = new Set();
function setRunning(id, yes) {
  if (yes ? RUN.has(id) : !RUN.has(id)) return;
  yes ? RUN.add(id) : RUN.delete(id);
  emit('run', { id, yes });
}

// ---------------------------------------------------------------- launching
// A unit launched from the Tablet: marked running, and a 1×1 window opens on the Desktop face (desk.open, 40-desk.js).
// Inside the VRG Desktop shell the unit also goes to the shell exactly as a Facility room does (window.open('vrg-item:<id>')).
// Meta buildings (the Tablet's own spaces) go to a page or flip the card instead.
function launch(id, opts = {}) {
  const x = UNITS.get(id); if (!x) return;
  const u = x.u;
  if (u.kind === 'meta') { if (u.does === 'flip') flip(true); else goPage(u.arg); return; }
  if (SHELL && u.opens) { try { window.open('vrg-item:' + encodeURIComponent(u.id)); } catch (e) { /* the shell refused */ } }
  setRunning(u.id, true);
  emit('launch', { id: u.id, from: opts.from || 'tablet' });
  if (!opts.quiet) toast('▶ ' + u.hu + (opts.from === 'flow' ? '' : ' · Asztal'));
  recents.unshift(u.id); recents = [...new Set(recents)].slice(0, 12); LS.set('recents', recents);
}
let recents = LS.get('recents', []).filter(id => UNITS.has(id));
let pins = LS.get('pins', []).filter(id => UNITS.has(id));
function togglePin(id) { pins = pins.includes(id) ? pins.filter(x => x !== id) : [...pins, id]; LS.set('pins', pins); emit('pins'); }

// ---------------------------------------------------------------- sessions: both faces' state and the settings, as one file
// { format: 'vrg-tablet-session', version: 1 } — the reader refuses any other format (CLAUDE.md: file formats carry {format, version}).
const SESSION_FORMAT = 'vrg-tablet-session';
const hooks = { snapshotDesk: () => null, restoreDesk: () => {}, page: () => 'hq', goPage: () => {} };
let workflows = LS.get('workflows', []);
function snapshot(name) {
  return { format: SESSION_FORMAT, version: 1, name: name || '', savedAt: new Date().toISOString(),
    settings: { ...SET }, tablet: { page: hooks.page(), flipped: isFlipped(), pins, recents },
    desktop: hooks.snapshotDesk(), running: [...RUN], workflows };
}
function restore(s) {
  if (!s || s.format !== SESSION_FORMAT) throw new Error('nem VRG Tablet munkamenet (format: ' + (s && s.format) + ')');
  if (s.version !== 1) throw new Error('ismeretlen munkamenet-verzió: ' + s.version);
  Object.assign(SET, DEFAULTS, s.settings || {}); LS.set('settings', SET); applySettings(); emit('settings', { k: '*' });
  pins = (s.tablet?.pins || []).filter(id => UNITS.has(id)); LS.set('pins', pins);
  recents = (s.tablet?.recents || []).filter(id => UNITS.has(id)); LS.set('recents', recents);
  workflows = Array.isArray(s.workflows) ? s.workflows : workflows; LS.set('workflows', workflows);
  for (const id of [...RUN]) setRunning(id, false);
  hooks.restoreDesk(s.desktop);
  for (const id of s.running || []) if (UNITS.has(id)) setRunning(id, true);
  emit('pins'); emit('workflows');
  if (s.tablet?.page) hooks.goPage(s.tablet.page, { instant: true, keepFace: true });
  flip(!!s.tablet?.flipped);
}
const slots = { list: () => LS.get('slots', []), save(list) { LS.set('slots', list); emit('slots'); } };
function saveSlot(name) {
  const list = slots.list().filter(x => x.name !== name);
  list.unshift(snapshot(name)); slots.save(list.slice(0, 24)); toast('Mentve · ' + name);
}
function download(obj, file) {
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })), download: file });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function importFile() {
  const inp = $('file-in');
  inp.onchange = async () => {
    const f = inp.files[0]; inp.value = ''; if (!f) return;
    try { const s = JSON.parse(await f.text()); restore(s); saveSlot(s.name || f.name.replace(/\.json$/, '')); }
    catch (e) { toast('Betöltés sikertelen: ' + e.message); }
  };
  inp.click();
}
let autosaveT = 0;
function autosave() { if (!SET.autosave) return; clearTimeout(autosaveT); autosaveT = setTimeout(() => LS.set('autosave', snapshot('autosave')), 600); }

// ---------------------------------------------------------------- the flip (both faces share the one window, so size and place match)
function isFlipped() { return $('card').classList.contains('flipped'); }
function flip(toDesk) {
  const card = $('card'), want = toDesk == null ? !isFlipped() : !!toDesk;
  if (want === isFlipped()) return;
  $('face-tablet').classList.remove('asleep'); $('face-desk').classList.remove('asleep');
  card.classList.toggle('flipped', want);
  clearTimeout(flip.t);
  flip.t = setTimeout(() => { $(want ? 'face-tablet' : 'face-desk').classList.add('asleep'); emit('flip', want); autosave(); }, SET.motion ? 780 : 0);
}
function goPage(id, o) { hooks.goPage(id, o); }
