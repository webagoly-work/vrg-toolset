// MindSpace: the layers of one category (a tag, tags.json) laid over each other on two axes. The connector (connectors/hex-stack) reads the graph;
// this page places it, draws it and remembers the setup. It changes nothing in the source.
import { connect } from '/_hex/client.mjs';
import { attachDivider } from '/_hex/divider.mjs';
import { $, el } from './dom.mjs';
import { T } from './text.mjs';
import { readTags, layersOf, outward } from './tags.mjs';
import { createModel, focusOf, dayNo, localDay, grainsIn } from './model.mjs';
import { APART, createAxis, layered } from './axes.mjs';
import { layOut, inOrder, clampCam, flowsOf, hit, nextCell, follow, powers } from './layout.mjs';
import { createPainter, dateText } from './draw.mjs';
import { MANY, drawLeft, drawRight, cellTitle, cellFacts, layerName, dayOf, grains } from './panels.mjs';
import { readView, holdDay, createHistory } from './view.mjs';

const hex = await connect();
const canvas = $('#picture'), paint = createPainter(canvas), phone = hex.device === 'phone', narrow = matchMedia('(max-width: 640px)');
const call = (action, args = null) => hex.connector('hex-stack', action, args);
const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const s = {                                                         // everything the panels and the painter look at
  model: null, got: '', tags: [], layers: [], rings: [], on: new Set(), shapes: new Map(), view: null, items: [], ax: null, ay: null, lay: null, area: null, timed: false,
  focus: null, focusKind: '', found: [], finding: false, chosen: -1, cell: null, active: null, hover: null, info: null, lines: [], flows: null, fields: {}, more: new Map(), phone: false, stamp: 0, tried: 0, unread: '', unsaved: '', folder: '', usual: true,
};
let deskCam = { k: 1, x: 0, y: 0 }, tagFile = null, history = null, saveTimer = 0, maySave = true, frame = 0, noteTimer = 0, size = [0, 0], took = { ms: 0, place: 0, drawn: 0 };

function note(text, ms = 8000) { $('#note').textContent = text; clearTimeout(noteTimer); noteTimer = setTimeout(() => { $('#note').textContent = ''; }, ms); }
const say = text => { $('#say').textContent = text; };

// ---- what is remembered. The phone view shares the setup; only the desktop copy keeps the place of the camera.
function save() { saw(); clearTimeout(saveTimer); saveTimer = setTimeout(write, 400); }
// every change of the setup can be taken back, also one that came from the phone
function saw() { if (history && s.view) history.saw(s.view); const b = $('[data-act="undo"]'); if (b) b.disabled = !history || !history.size; }
function undo() {
  const was = s.model && history ? history.back() : null;
  if (!was) return;
  Object.assign(s.view, was); s.focusKind = was.focus ? was.focus.kind : ''; clearCell();
  if (s.got !== was.tag) load(); else refocus();
  save(); say(T.undone);
}
addEventListener('keydown', e => {
  if (!e.ctrlKey || e.shiftKey || e.altKey || e.metaKey || e.key.toLowerCase() !== 'z' || e.target.matches?.('input:not([type="checkbox"]), textarea')) return;
  e.preventDefault(); undo();
});
async function write() {
  clearTimeout(saveTimer); saveTimer = 0;
  if (!maySave || !s.view) return;
  try { await hex.write('view', phone ? { ...s.view, cam: deskCam } : s.view); } catch (e) { return stay(Object.hasOwn(T.unsaved, e.code) ? e.code : 'other'); }
  stay('');
}
// The setup is not being saved: one line in the top row says so for as long as it is true. why: '' = it is saved. A file that a newer HEX or
// another program wrote is not written over, so nothing is tried until it is out of the way (look()).
function stay(why) {
  if (why === 'newer' || why === 'foreign') maySave = false;
  if (why === s.unsaved) return;
  s.unsaved = why; if (why) say(T.unsaved[why]); topNow();
}
async function mayAgain() { try { await hex.read('view'); } catch (e) { if (Object.hasOwn(T.unsaved, e.code)) return; } maySave = true; stay(''); }
hex.onDocument('view', ({ data }) => { if (saveTimer || !s.view) return; const cam = s.view.cam; s.view = readView(data, tagFile); deskCam = s.view.cam; s.view.cam = cam; s.focusKind = s.view.focus ? s.view.focus.kind : ''; saw(); if (s.model && s.got !== s.view.tag) load(); else refocus(); });
hex.onFlush(() => (saveTimer ? write() : undefined));
// at the start the values are already on the page; onLook only tells of a change
paint.look(Object.fromEntries([...document.documentElement.style].filter(k => k.startsWith('--hx-')).map(k => [k, document.documentElement.style.getPropertyValue(k)])));
hex.onLook(t => { paint.look(t); ask(); });

// ---- from the view to the picture. rebuild: what is shown changed; ask: only the camera or the marks did
function rebuild() {
  if (!s.model) return;
  s.layers = layersOf(tagFile, s.view.tag); s.shapes = new Map(tagFile.layers.map(l => [l.code, l.shape]));
  s.on = new Set(s.layers.map(l => l.code).filter(c => !s.view.off.includes(c))); s.rings = outward(tagFile, s.layers, s.view.flip);
  const items = s.model.items.filter(n => s.on.has(n.layer) && (!s.view.only || !s.focus || s.focus.step.has(n.i)));
  s.items = inOrder(items, s.focus);
  // while the focus is still being looked up its axis would have nothing to say
  const kind = v => (v === 'step' && !s.focus ? (s.view.x === 'path' || s.view.y === 'path' ? 'state' : 'path') : v), ctx = { model: s.model, layers: s.layers, on: s.on, focus: s.focus, rings: s.rings };
  s.ax = createAxis(kind(s.view.x), s.items, ctx); s.ay = createAxis(kind(s.view.y), s.items, ctx);
  s.timed = s.ax.kind === 'time' || s.ay.kind === 'time';
  if (s.chosen >= 0 && !s.on.has(s.model.items[s.chosen].layer)) s.chosen = -1;
  place(); lines(); empty();
  drawLeft($('#left'), s, act); details();
  ask();
}
function empty() {                                                  // a picture with nothing in it says why
  const box = $('#empty'), why = s.items.length ? '' : !s.model.items.length ? T.noItems : !s.on.size ? T.allOff : T.noneHere;
  if (why && why !== box.dataset.why) box.replaceChildren(el('p', {}, why), ...(why === T.allOff ? [el('button', { type: 'button', class: 'main', onclick: () => { act.layer(null, true); canvas.focus(); } }, T.allOn)] : []));
  box.dataset.why = why; box.hidden = !why;
}
function place() {
  const [w, h] = size, small = narrow.matches, left = s.ay.kind === 'time' ? 84 : small ? 86 : 148, foot = layered(s.ax.kind) ? 38 : 24;
  const over = small ? 64 : 8;                                        // on a phone the zoom buttons lie above the picture
  s.area = { x: left, y: over, w: Math.max(40, w - left - 10), h: Math.max(40, h - foot - over - 4) };
  s.view.cam = clampCam(s.view.cam, s.ax.kind, s.ay.kind);
  const t = performance.now(), was = s.lay;
  s.lay = layOut({ model: s.model, items: s.items, ax: s.ax, ay: s.ay, view: s.area, cam: s.view.cam, focus: s.focus, apart: small ? { x: 44, y: 40 } : { x: 72, y: 56 } });
  took.place = performance.now() - t;
  if (s.active) s.active = was && follow(was, s.lay, s.active);      // the cursor of the arrow keys stays where it was in time
  if (s.cell && !s.lay.cells.has(s.cell)) { s.cell = null; details(); }   // the chosen group was cut into smaller ones: its list closes
}
function lines() {                                                  // which links are drawn
  const shown = i => !Number.isNaN(s.lay.px[i]), { links } = s.view;
  s.lines = s.chosen >= 0 && links !== 'off' ? s.model.near[s.chosen].filter(l => shown(l.a) && shown(l.b)) : [];
  s.flows = links === 'off' || s.chosen >= 0 || (links === 'chosen' && !s.cell) ? null
    : flowsOf(s.model, s.lay, shown, { only: s.cell, keep: s.focus ? l => s.focus.step.has(l.a) && s.focus.step.has(l.b) : undefined });
  const p = $('#flow-count');
  if (p) p.textContent = s.flows ? T.flows(s.flows.list.length, s.flows.total) : '';
}
function ask() { if (!frame) frame = requestAnimationFrame(draw); }
function draw() {
  frame = 0;
  if (!s.model || !s.lay || $('#cols').hidden) return;
  const r = paint.paint({ ...s, view: s.area, active: document.activeElement === canvas ? s.active : null });
  took = { ...took, ...r };
}
function moveCam(cam) {
  s.view.cam = cam; place(); lines(); hideTip(); ask(); save();
}
// The buttons and the keys zoom on what is chosen: the item, its group, or the place of the arrow keys; it stays in sight, also when the zoom
// cuts its group into smaller ones. With nothing chosen, on the middle.
function closer(by) {
  const at = placeOf(s.chosen, s.cell || s.active), a = s.area;
  if (!at) return zoomAt(by);
  zoomAt(by, at.pinned[0] ? a.x + a.w / 2 : at.x, at.pinned[1] ? a.y + a.h / 2 : at.y);
  show(placeOf(s.chosen, s.cell || s.active));
}
function zoomAt(by, x = s.area.x + s.area.w / 2, y = s.area.y + s.area.h / 2) {
  const c = s.view.cam, k = Math.max(1, Math.min(60, c.k * by)), [px, py] = powers(s.ax.kind, s.ay.kind), { X, Y } = s.lay;
  moveCam({ k, x: X.back(x) - (x - X.from) / (X.size * k ** px), y: Y.back(y) - (y - Y.from) / (Y.size * k ** py) });
}
function panBy(dx, dy) { const c = s.view.cam; moveCam({ k: c.k, x: c.x - dx / s.lay.X.full, y: c.y - dy / s.lay.Y.full }); }
const whole = () => moveCam({ k: 1, x: 0, y: 0 });
// Where something is: an item, or the place of a cell. pinned: it lies in the strip of what has no place on that axis, which never scrolls.
function placeOf(i, key) {
  const { px, py, cells } = s.lay, c = i >= 0 ? [...cells.values()].find(x => x.items.includes(i) || x.signals.includes(i)) : cells.get(key);
  return c ? { x: i >= 0 ? px[i] : c.cx, y: i >= 0 ? py[i] : c.cy, pinned: [c.a === APART, c.b === APART] } : null;
}
// brings it into the middle when it is out of sight; what is scrolled under a strip is out of sight too
function show(p) {
  if (!p) return;
  const a = s.area, { X, Y } = s.lay, [px, py] = p.pinned;
  if ((px || (p.x > X.from && p.x < a.x + a.w)) && (py || (p.y > Y.from && p.y < a.y + a.h))) return;
  panBy(px ? 0 : (X.from + a.x + a.w) / 2 - p.x, py ? 0 : (Y.from + a.y + a.h) / 2 - p.y);
}

// ---- the focus: found first, then the picture is laid out around it
async function refocus() {
  const f = holdDay(s.view.focus, s.model && s.model.range);
  if (f !== s.view.focus) { s.view.focus = f; note(T.dayHeld(dateText(dayNo(f.day)))); save(); }
  s.finding = false;
  if (f && f.kind === 'word') {
    s.finding = true; s.focus = null;
    let ids = [];
    try { ids = await call('find', { words: f.text, layers: s.layers.map(l => l.code) }); } catch { /* said by the panel: nothing found */ }
    if (s.view.focus !== f) return;
    s.finding = false; s.found = ids;
  }
  s.focus = s.model ? focusOf(s.model, f, s.found) : null;
  rebuild();
}

// a category's own setup: every layer of it on, its two axes, its links
function template(id) { const t = tagFile.tags.find(x => x.id === id); Object.assign(s.view, { tag: id, ...t.view, off: [], flip: false, cam: { k: 1, x: 0, y: 0 } }); }

// ---- what the panels can do
const act = {
  layer(code, on) { s.view.off = code === null ? [] : on ? s.view.off.filter(c => c !== code) : [...s.view.off, code]; clearCell(); rebuild(); save(); },
  tag(id) { template(id); clearCell(); load(); save(); },
  flip() { s.view.flip = !s.view.flip; act.turned(); },
  axis(which, kind) { const o = which === 'x' ? 'y' : 'x', v = s.view; if (v[o] === kind) v[o] = v[which]; v[which] = kind; act.turned(); },
  swap() { const v = s.view; [v.x, v.y] = [v.y, v.x]; act.turned(); },
  turned() { s.view.cam = { k: 1, x: 0, y: 0 }; clearCell(); rebuild(); save(); },
  links(mode) { s.view.links = mode; lines(); ask(); save(); },
  focusKind(k) { s.focusKind = k; if (!k) act.focus(null); else drawLeft($('#left'), s, act); },
  focus(f) {
    s.view.focus = f; if (f) s.focusKind = f.kind; else { s.focusKind = ''; s.fields = {}; s.view.only = false; for (const k of ['x', 'y']) if (s.view[k] === 'step') { const t = tagFile.tags.find(x => x.id === s.view.tag).view, o = k === 'x' ? 'y' : 'x'; s.view[k] = t[k] === s.view[o] ? t[o] : t[k]; } }
    s.view.cam = { k: 1, x: 0, y: 0 }; clearCell(); act.setting(false); refocus(); save();
    if (f) say(T.focus + ': ' + T.focusKinds[f.kind]);
  },
  only(v) { s.view.only = v; clearCell(); rebuild(); save(); },
  // the first dozen items with all of these words in the title, then those with the text in their id; total: how many there are
  search(text) {
    const whole = fold(text).trim(), w = whole.split(/\s+/), { items } = s.model, first = [], then = [];
    if (!whole) return { found: [], total: 0 };
    const all = s.model.folded || (s.model.folded = items.map(n => [fold(n.title), fold(n.id)]));
    all.forEach(([title, id], i) => { if (w.every(x => title.includes(x))) first.push(i); else if (id.includes(whole)) then.push(i); });
    return { found: [...first, ...then].slice(0, 12), total: first.length + then.length };
  },
  // the next rows of a long list; the keyboard goes to the first new one
  more(list) { const n = s.more.get(list) || MANY; s.more.set(list, n + MANY); details(); const b = $('#right').querySelectorAll(`[data-list="${list}"] button[data-item]`)[n]; if (b) b.focus(); },
  choose(i, cell = s.cell) {
    s.chosen = i; s.cell = cell; lines(); details(); ask();
    if (i >= 0) { show(placeOf(i)); inform(i); }
  },
  zoomTo(c) { const { X, Y } = s.lay, [px, py] = powers(s.ax.kind, s.ay.kind), by = Math.min((s.area.w * .6 / c.w) ** (1 / px), (s.area.h * .95 / c.h) ** (1 / py)), x = c.cx, y = c.cy; const k = Math.max(s.view.cam.k * 1.6, Math.min(60, s.view.cam.k * by)); const u = X.back(x), v = Y.back(y); moveCam({ k, x: u - .5 / k ** px, y: v - .5 / k ** py }); details(); if (document.activeElement === document.body) canvas.focus(); },
  setting(on) { document.body.classList.toggle('setting', on); },
};
function clearCell() { s.cell = null; s.active = null; s.hover = null; hideTip(); }
function details() { document.body.classList.toggle('reading', s.chosen >= 0 || !!s.cell); drawRight($('#right'), s, act); }
async function inform(i) {
  const id = s.model.items[i].id;
  try { const r = await call('item', { id, layers: s.layers.map(l => l.code) }); if (r && s.chosen >= 0 && s.model.items[s.chosen].id === id) { s.info = r; details(); } } catch { /* the title and the links are there already */ }
}

// ---- the picture by hand
function hideTip() { $('#tip').hidden = true; }
function tipFor(h, x, y) {
  const tip = $('#tip');
  if (!h) { tip.hidden = true; return; }
  if (h.item !== undefined) { const n = s.model.items[h.item]; tip.replaceChildren(n.title || n.id, el('small', {}, [layerName(s.model, n.layer), T.states[n.is], dayOf(n)].join(' · '))); }
  else tip.replaceChildren(cellTitle(s, h.cell), el('small', {}, cellFacts(s, h.cell).join(' · ')));
  tip.hidden = false;
  tip.style.left = Math.max(4, Math.min(x + 14, size[0] - tip.offsetWidth - 4)) + 'px';
  tip.style.top = (y + 18 + tip.offsetHeight > size[1] ? Math.max(4, y - tip.offsetHeight - 10) : y + 18) + 'px';
}
const spot = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.x, e.clientY - r.y]; };
const fingers = new Map();
let moved = 0, gap = 0;
canvas.addEventListener('pointerdown', e => { if (e.button) return; canvas.focus(); canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, spot(e)); if (fingers.size === 1) moved = 0; gap = 0; hideTip(); });
canvas.addEventListener('pointermove', e => {
  if (!s.lay) return;
  const p = spot(e), was = fingers.get(e.pointerId);
  if (!was) {
    if (e.pointerType === 'touch') return;
    const h = hit(s.lay, s.model, ...p, s.area), key = x => (x ? (x.item ?? '') + x.cell.key : '');
    if (key(h) !== key(s.hover)) { s.hover = h; canvas.classList.toggle('item', !!h); ask(); }
    tipFor(h, ...p);
    return;
  }
  if (fingers.size === 1) {
    const dx = p[0] - was[0], dy = p[1] - was[1];
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 5) { canvas.classList.add('pan'); panBy(dx, dy); fingers.set(e.pointerId, p); }
  } else {
    fingers.set(e.pointerId, p); moved = 99;
    const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (gap) zoomAt(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    gap = d;
  }
});
const lift = e => {
  if (!fingers.delete(e.pointerId)) return;
  canvas.classList.remove('pan'); gap = 0;
  if (e.type !== 'pointerup' || moved > 5 || fingers.size || !s.lay) return;
  const h = hit(s.lay, s.model, ...spot(e), s.area);
  s.active = h ? h.cell.key : null;
  if (!h) act.choose(-1, null); else if (h.item !== undefined) act.choose(h.item, null); else act.choose(-1, h.cell.key);
};
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('pointerleave', () => { s.hover = null; hideTip(); ask(); });
canvas.addEventListener('dblclick', e => { if (s.lay) zoomAt(2.5, ...spot(e)); });
canvas.addEventListener('wheel', e => { e.preventDefault(); if (!s.lay) return; if (e.shiftKey) panBy(-(e.deltaX || e.deltaY), 0); else zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016)), ...spot(e)); }, { passive: false });
canvas.addEventListener('focus', ask); canvas.addEventListener('blur', ask);
canvas.addEventListener('keydown', e => {
  if (!s.lay || e.ctrlKey || e.altKey || e.metaKey) return;
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (way && e.shiftKey) panBy(-way[0] * 120, -way[1] * 80);
  else if (way) { const c = nextCell(s.lay, s.active, ...way); if (c) { s.active = c.key; show(placeOf(-1, c.key)); say([cellTitle(s, c), ...cellFacts(s, c)].join(', ')); ask(); } }
  else if (e.key === 'Enter' && s.active) { act.choose(-1, s.active); const b = $('#right .rows button'); if (b) b.focus(); }
  else if (e.key === '+' || e.key === '=') closer(1.5); else if (e.key === '-') closer(1 / 1.5); else if (e.key === '0') whole();
  else if (e.key === 'Escape') { if (s.chosen >= 0 || s.cell) act.choose(-1, s.chosen >= 0 ? s.cell : null); }   // it closes what is open and no more: the focus is set up by hand, its own button clears it
  else return;
  e.preventDefault();
});
$('#right').addEventListener('keydown', e => {
  if (e.key === 'Escape') { canvas.focus(); act.choose(-1, s.chosen >= 0 ? s.cell : null); e.preventDefault(); return; }
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], all = [...$('#right').querySelectorAll('.rows button')], i = all.indexOf(document.activeElement);
  if (step && i >= 0 && all[i + step]) { all[i + step].focus(); e.preventDefault(); }
});
canvas.setAttribute('aria-label', T.picture);
$('#zoom').append(...[['−', T.further, () => closer(1 / 1.6)], ['+', T.closer, () => closer(1.6)], [T.whole, T.whole, whole]].map(([text, title, f], i) => el('button', { type: 'button', title, 'aria-label': title, 'data-zoom': ['out', 'in', 'whole'][i], onclick: () => { if (s.lay) f(); } }, text)),
  el('button', { type: 'button', title: T.undoLong, 'data-act': 'undo', disabled: true, onclick: undo }, T.undo));

// ---- the frame: top line, dividers, sizes
const zoomer = $('#zoom');
function top(built = '', days = 0) {
  const old = grainsIn(days) > 0, { unread } = s;
  const day = built ? T.built(...built) : '';
  $('#top').replaceChildren(...[
    s.model ? el('p', { class: old || unread ? 'old' : '' }, day || T.noBuilt, grains(days), old ? ' ' + T.old : '', unread ? ' ' + unread : '') : el('p', { class: 'title' }, 'MindSpace'),
    s.unsaved ? el('p', { class: 'old unsaved', title: T.setup[s.unsaved] || '' }, T.unsaved[s.unsaved]) : null, el('span', { class: 'gap' }),
    s.model && !narrow.matches ? zoomer : null,
    narrow.matches && s.model ? el('button', { type: 'button', 'data-act': 'setting', onclick: () => act.setting(!document.body.classList.contains('setting')) }, T.controls) : null,
    s.folder && !narrow.matches ? el('button', { type: 'button', class: 'quiet', 'data-act': 'change', title: s.folder, onclick: () => setup('') }, T.change) : null,
    s.model && !narrow.matches ? el('button', { type: 'button', class: 'quiet', 'data-act': 'dividers', title: T.dividersLong, 'aria-pressed': String(s.view.dividers), onclick: () => { s.view.dividers = !s.view.dividers; arrange(); topNow(); save(); } }, T.dividers) : null,
  ].filter(Boolean));
  if (narrow.matches) $('#stage').append(zoomer);
}
function topNow() {
  if (!s.model || !s.model.builtAt) return top();
  const day = localDay(s.model.builtAt), ago = localDay(Date.now()) - day;
  top([dateText(day), T.ago(ago)], ago);
}
const LEAST = 440;                                                  // px the side panels leave to the picture, where the window has them
function arrange() {
  if (!s.view) return;
  const w = document.body.clientWidth, on = s.view.dividers, gapW = on ? 7 : 1, most = Math.max(200, (w - 2 * gapW - LEAST) / 2);
  const left = Math.min(most, Math.max(180, s.view.left)), right = Math.min(most, Math.max(200, s.view.right));
  document.body.classList.toggle('locked', !on);
  $('#left').style.width = narrow.matches ? '' : left + 'px'; $('#right').style.width = narrow.matches ? '' : right + 'px';
  leftDivider.set({ on, value: left, min: 180, max: most }); rightDivider.set({ on, value: w - right - gapW, min: w - most - gapW, max: w - 200 - gapW });
}
const leftDivider = attachDivider($('#left-divider'), { label: T.controls, onMove: px => { s.view.left = Math.max(180, Math.round(px)); arrange(); }, onDone: save });
const rightDivider = attachDivider($('#right-divider'), { label: T.details, onMove: px => { s.view.right = Math.max(200, Math.round(document.body.clientWidth - 7 - px)); arrange(); }, onDone: save });
new ResizeObserver(() => {
  const w = $('#stage').clientWidth, h = $('#stage').clientHeight;
  if (!w || !h || (w === size[0] && h === size[1])) return;
  size = [w, h]; paint.size(w, h);
  if (s.lay) { place(); lines(); draw(); }                           // at once, or a resized canvas would be empty for a frame
}).observe($('#stage'));
addEventListener('resize', arrange);
narrow.addEventListener('change', () => { s.phone = narrow.matches; arrange(); topNow(); if (s.model) rebuild(); });

// ---- getting the data, and saying what is missing
function setup(code, text) {
  $('#cols').hidden = true; const box = $('#setup'); box.hidden = false;
  if (code === 'connector-off') { drop(); top(); box.replaceChildren(el('h2', {}, T.off), el('p', {}, T.offHow)); return; }
  if (code === 'loading') { box.replaceChildren(el('p', {}, T.loading)); return; }
  const input = el('input', { id: 'folder', value: s.folder, onkeydown: e => { if (e.key === 'Enter') use(); } }), bad = el('p', { class: 'warn', role: 'alert' }, code ? text || T.errors[code] || T.errors.other : '');
  const tryIt = async f => { try { const r = await f(); if (r) { s.folder = r.folder; s.usual = r.usual; await loading; await load(); } } catch (e) { bad.textContent = T.errors[e.code] || T.errors.other; } };
  const use = () => { if (!input.value.replace(/"/g, '').trim()) { bad.textContent = T.errors['no-place']; input.focus(); return; } tryIt(() => call('use', { folder: input.value })); };
  box.replaceChildren(el('h2', {}, T.place), el('p', {}, T.placeHow), el('div', { class: 'stack' }, el('label', { for: 'folder' }, T.folder), el('div', { class: 'with' }, input, el('button', { type: 'button', onclick: () => tryIt(() => call('pick')) }, T.pick))),
    el('div', { class: 'acts' }, el('button', { type: 'button', class: 'main', 'data-act': 'use', onclick: use }, T.use), s.usual ? null : el('button', { type: 'button', 'data-act': 'usual', onclick: () => tryIt(() => call('usual')) }, T.usual), s.model ? el('button', { type: 'button', class: 'quiet', onclick: () => { box.hidden = true; $('#cols').hidden = false; ask(); } }, T.close) : null), bad);
}
// the data is gone: nothing on the page may point into it any more
function drop() { s.got = ''; s.model = s.lay = s.focus = s.info = null; s.chosen = -1; s.unread = ''; clearCell(); }
// the file cannot be read now: the last good picture stays, with a line at the top
function unread(why) { if (why && !s.unread) say(why); s.unread = why; topNow(); }                    // why: the line, '' = all is well
let loading = null;
// the items and links of these layers, in as many parts as they come
async function batchOf(layers) {
  for (let tries = 0; ; tries++) {
    try {
      const b = await call('batch', { layers });
      for (let part = 1; part < b.parts; part++) { const p = await call('batch', { layers, part, stamp: b.stamp }); b.items = b.items.concat(p.items); b.links = b.links.concat(p.links); }
      return b;
    } catch (e) { if (e.code !== 'changed' || tries > 2) throw e; }  // a new build came in between: from the start
  }
}
// again: nobody asked for it, the page looked by itself
function load(again = false) {
  // a category chosen while another one was still being read is read right after it
  const all = async () => { await read(again); while (s.model && s.got !== s.view.tag) await read(false); };
  return loading || (loading = all().finally(() => { loading = null; }));
}
async function read(again) {
  const had = !!s.model, { tag } = s.view, turning = had && s.got !== tag, first = tagFile.tags[0].id;
  if (!had && !again) setup('loading');
  try {
    const st = await call('status');
    s.folder = st.folder; s.usual = st.usual; s.tried = st.stamp;
    const batch = await batchOf(layersOf(tagFile, tag).map(l => l.code));
    if (s.view.tag !== tag && had) return;                          // another category was chosen meanwhile: load() goes on with that one
    s.got = tag; s.stamp = st.stamp; s.unread = '';
    const chosen = s.chosen >= 0 ? s.model.items[s.chosen].id : null;
    s.lay = null;                                                    // the old places belong to the old items: nothing is drawn until rebuild()
    s.model = createModel(batch, tagFile.layers); s.layers = layersOf(tagFile, tag);
    s.chosen = chosen && s.model.at.has(chosen) ? s.model.at.get(chosen) : -1; clearCell();
    $('#setup').hidden = true; $('#cols').hidden = false;
    arrange(); topNow();
    size = [$('#stage').clientWidth, $('#stage').clientHeight]; paint.size(...size);
    await refocus();
    if (again && had) note(T.again);
  } catch (e) {
    if (!e.code) console.error(e.name);                             // a fault of the page itself, not of the file
    if (again && e.code !== 'connector-off') {
      if (s.model) return unread(e.code === 'too-many' ? T.unreadMany : T.unread);
      const why = $('#setup .warn'); if (why) { why.textContent = T.errors[e.code] || T.errors.other; return; }   // the question stands there already, perhaps with a half-typed folder
    }
    if (turning && e.code !== 'connector-off') {                    // the category that was asked for cannot be shown: the one before it stays
      let was = null;
      do was = history && history.back(); while (was && was.tag !== s.got);
      if (was) Object.assign(s.view, was); else template(s.got);
      s.focusKind = s.view.focus ? s.view.focus.kind : '';
      if (e.code === 'too-many') note(T.viewTooMany); else unread(T.unread);
      save(); return refocus();
    }
    if (!had && e.code === 'too-many' && tag !== first) { template(first); note(T.viewTooMany); save(); return read(again); }   // a saved category that has grown too large must not lock the page
    drop(); setup(e.code || 'other');
  }
}
// a newer build is noticed while the page is looked at; only the file's time is read for that
async function look() {
  if (document.hidden || !s.view || loading) return;
  if (!maySave) await mayAgain();
  try {
    const st = await call('status');
    if (!s.model) { if (st.found && st.stamp !== s.tried) await load(true); }   // there was nothing to show; the file is new or another by now
    else if (st.found && st.stamp !== s.stamp) await load(true); else unread(st.found ? '' : T.unread);
  } catch { /* the next look */ }
}
setInterval(look, 60_000); addEventListener('focus', look);
hex.onConnector('hex-stack', m => { if (m.kind === 'switched') { if (m.on) load(); else setup('connector-off'); } });
for (const [id, f] of [['undo', undo], ['whole', whole], ['clear-focus', () => act.focus(null)], ['swap', () => act.swap()], ['flip', () => { if (s.view.x !== 'ring' && s.view.y !== 'ring') act.axis('y', 'ring'); else act.flip(); }]]) hex.onCommand(id, () => { if (s.model) f(); });

const found = readTags(await (await fetch('tags.json')).json().catch(() => null));
if (!found.ok) { console.error('tags.json: ' + found.why); setup('bad-tags'); } else {
  tagFile = found; s.tags = found.tags; s.phone = narrow.matches;
  let saved = null;
  try { saved = await hex.read('view'); } catch (e) { if (Object.hasOwn(T.unsaved, e.code)) stay(e.code); if (Object.hasOwn(T.setup, e.code)) note(T.setup[e.code], 20_000); }
  s.view = readView(saved && saved.data, tagFile);
  if (phone) { deskCam = s.view.cam; s.view.cam = { k: 1, x: 0, y: 0 }; }
  s.focusKind = s.view.focus ? s.view.focus.kind : '';
  await load();
  history = createHistory(s.view); saw();
}
// for the self-test and for measuring: numbers and places, no content
globalThis.mindspace = { took: () => took, redraw: () => drawLeft($('#left'), s, act), state: () => ({ view: s.view, got: s.got, bands: s.ay && s.ay.kind !== 'time' && s.lay ? s.lay.ys.map(b => b.id) : [], items: s.items.length, near: s.focus ? s.focus.step.size : 0, cells: s.lay ? s.lay.cells.size : 0, chosen: s.chosen, lines: s.lines.length, flows: s.flows ? s.flows.list.length : 0 }), at: id => { const i = s.model.at.get(id); return [s.lay.px[i], s.lay.py[i]]; }, chosenAt: () => (s.chosen >= 0 ? [s.lay.px[s.chosen], s.lay.py[s.chosen]] : null), cells: () => [...s.lay.cells.values()].map(c => ({ key: c.key, x: c.cx, y: c.cy, mode: c.mode, n: c.items.length, signals: c.signals.length })), draw: () => { place(); lines(); draw(); return took; }, zoom: zoomAt, whole };
document.documentElement.dataset.mindspaceReady = '';
