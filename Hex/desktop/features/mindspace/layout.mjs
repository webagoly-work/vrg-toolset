// layout.mjs: from two axes to places on the screen. Every item falls into a cell (a slot of each axis). A cell with room shows its items one
// by one, or as lines of text when it is large; a full one shows a single mark with the count. Pure: numbers in, numbers out.
import { APART } from './axes.mjs';

export const PITCH = { least: 9, most: 24, row: 21, rowWide: 170 };
const STRIP = 15;                                                   // px on top of a cell for the signals on its items

// view: { x, y, w, h } the drawing area; cam: { k, x, y } zoom (1 = everything) and the corner in 0…1
export function stretch(ax, start, len, apartPx, z, o) {
  const pin = ax.apart ? Math.min(apartPx, len * .25) : 0, from = start + pin, size = len - pin;
  return { from, size, pin, start, full: size * z, at: u => from + (u - o) * size * z, back: px => (px - from) / (size * z) + o };
}
// how much each axis takes of one zoom step: time takes all, the bands beside it less, so they stay readable as bands
export const powers = (x, y) => (x === 'time' ? [1, .4] : y === 'time' ? [.4, 1] : [.7, .7]);
export function clampCam(cam, x, y) {
  const k = Math.max(1, Math.min(60, cam.k)), [px, py] = powers(x, y), hold = (v, z) => Math.max(0, Math.min(1 - 1 / z, v));
  return { k, x: hold(cam.x, k ** px), y: hold(cam.y, k ** py) };
}

// The order inside a cell: what belongs to the focus first, then by date. Sorted once, so panning and zooming never sort again.
export const inOrder = (items, focus) => [...items].sort((p, q) => (focus ? focus.step.has(q.i) - focus.step.has(p.i) : 0) || (p.day ?? 0) - (q.day ?? 0) || (p.layer < q.layer ? -1 : p.layer > q.layer ? 1 : p.i - q.i));

// items: already in order (inOrder)
export function layOut({ model, items, ax, ay, view, cam, apart = { x: 74, y: 56 }, focus = null }) {
  const [px, py] = powers(ax.kind, ay.kind);
  const X = stretch(ax, view.x, view.w, apart.x, cam.k ** px, cam.x), Y = stretch(ay, view.y, view.h, apart.y, cam.k ** py, cam.y);
  const xs = ax.slots(X.full), ys = ay.slots(Y.full), cells = new Map();
  // a cell is named after its slots, not after their places in the list: when a zoom cuts the time anew, a name never moves to other days
  const name = (slots, i) => (i === APART ? 'apart' : slots[i].id);
  const edge = (S, slots, i) => (i === APART ? [S.start, S.from - 6] : [S.at(slots[i].lo), S.at(slots[i].hi)]);
  const across = xs.length + 1, grid = new Array(across * (ys.length + 1));   // cells by place: this runs for every item in every frame
  for (const n of items) {
    const a = ax.slotOf(n), b = ay.slotOf(n), at = (b + 1) * across + a + 1;
    let c = grid[at];
    if (!c) {
      const [x0, x1] = edge(X, xs, a), [y0, y1] = edge(Y, ys, b), key = name(xs, a) + ':' + name(ys, b);
      cells.set(key, c = grid[at] = { key, a, b, x: x0, y: y0, w: x1 - x0, h: y1 - y0, items: [], signals: [], near: 0, open: 0, openNear: 0, borrowed: 0 });
    }
    (n.layer === 'J' ? c.signals : c.items).push(n.i);
  }
  const px_ = new Float32Array(model.items.length).fill(NaN), py_ = new Float32Array(model.items.length).fill(NaN);
  let most = 1;
  for (const c of cells.values()) {
    if (!c.items.length) { c.items = c.signals; c.signals = []; }   // signals with nothing under them are ordinary items here
    for (const i of c.items) { const n = model.items[i]; const near = focus && focus.step.has(i); if (near) c.near++; if (n.is === 'open' || n.is === 'trouble') { c.open++; if (near) c.openNear++; } if (n.via) c.borrowed++; }
    if (c.near) c.open = c.openNear;
    settle(c, px_, py_);
    if (c.mode === 'group') most = Math.max(most, focus ? c.near : c.items.length);
  }
  for (const c of cells.values()) if (c.mode === 'group') c.r = Math.max(10, Math.min(c.w * .46, c.h * .4, 34) * Math.sqrt((focus ? c.near : c.items.length) / most));
  return { X, Y, xs, ys, cells, px: px_, py: py_, cam };
}

function settle(c, X, Y) {
  const pad = Math.min(4, c.w * .08), top = c.signals.length ? Math.min(STRIP, c.h * .3) : 0;
  const x = c.x + pad, y = c.y + 4 + top, w = Math.max(1, c.w - 2 * pad), h = Math.max(1, c.h - 8 - top), n = c.items.length;
  c.cx = c.x + c.w / 2; c.cy = y + h / 2;
  // the signals: one by one while they fit in the strip, else one mark with their number
  c.each = c.signals.length * 13 <= w;
  c.signals.forEach((i, k) => { X[i] = c.each ? c.cx + (k - (c.signals.length - 1) / 2) * 13 : c.cx; Y[i] = c.y + 3 + top / 2; });
  if (w >= PITCH.rowWide && n * PITCH.row <= h) {
    c.mode = 'rows'; c.pitch = 18;
    c.items.forEach((i, k) => { X[i] = x + 10; Y[i] = y + (k + .5) * PITCH.row; });
    return;
  }
  // the widest even spacing at which n items still fit
  let p = Math.min(PITCH.most, Math.sqrt(w * h / n));
  while (p >= PITCH.least && Math.floor(w / p) * Math.floor(h / p) < n) p -= .5;
  if (p < PITCH.least) { c.mode = 'group'; for (const i of c.items) { X[i] = c.cx; Y[i] = c.cy; } return; }
  c.mode = 'items'; c.pitch = p;
  const rows = Math.min(n, Math.floor(h / p)), cols = Math.ceil(n / rows);         // filled downwards, so left to right is still time
  c.items.forEach((i, k) => { X[i] = c.cx + (Math.floor(k / rows) - (cols - 1) / 2) * p; Y[i] = c.cy + (k % rows - (rows - 1) / 2) * p; });
}

// Links between cells, added up. The strongest ones are drawn, the rest is only counted: 4800 single lines would show nothing.
export function flowsOf(model, lay, shown, { most = 40, only = null, keep = () => true } = {}) {
  const list = [...lay.cells.values()], cellOf = new Int32Array(model.items.length).fill(-1), sum = new Map(), one = only ? list.findIndex(c => c.key === only) : -1;
  list.forEach((c, nr) => { for (const i of c.items) cellOf[i] = nr; for (const i of c.signals) cellOf[i] = nr; });
  for (const l of model.flowing) {
    const p = cellOf[l.a], q = cellOf[l.b];
    if (p === q || p < 0 || q < 0 || (only && p !== one && q !== one) || !shown(l.a) || !shown(l.b) || !keep(l)) continue;
    const back = l.dir < 0, a = list[back ? q : p], b = list[back ? p : q];
    const key = back ? q * list.length + p : p * list.length + q, f = sum.get(key);
    if (f) f.n++; else sum.set(key, { a, b, n: 1 });
  }
  const all = [...sum.values()].sort((p, q) => q.n - p.n);
  return { list: all.slice(0, most), total: all.length };
}

// what is under the pointer: { item } | { cell } | null
export function hit(lay, model, x, y, view) {
  if (x < view.x || y < view.y || x > view.x + view.w || y > view.y + view.h) return null;
  for (const c of lay.cells.values()) {
    if (x < c.x || y < c.y || x >= c.x + c.w || y >= c.y + c.h || !inPin(lay, c, x, y)) continue;
    if (c.signals.length && c.each) for (const i of c.signals) if (Math.abs(x - lay.px[i]) < 7 && Math.abs(y - lay.py[i]) < 9) return { item: i, cell: c };
    if (c.mode === 'group') return { cell: c };
    let best = -1, far = c.mode === 'rows' ? PITCH.row / 2 : Math.max(10, c.pitch * .75);
    for (const i of c.items) { const d = c.mode === 'rows' ? Math.abs(y - lay.py[i]) : Math.hypot(x - lay.px[i], y - lay.py[i]); if (d < far) { far = d; best = i; } }
    return best >= 0 ? { item: best, cell: c } : { cell: c };
  }
  return null;
}
// a cell that was moved under the strip of the undated ones cannot be touched there
const inPin = (lay, c, x, y) => (c.a === APART) === (x < lay.X.from) && (c.b === APART) === (y < lay.Y.from);

// where a cell of the layout before (`was`) is now: itself, or the one nearest to it in time that shares some of its days; null when it is gone
export function follow(was, lay, key) {
  if (lay.cells.has(key)) return key;
  const from = was.cells.get(key), middle = s => s.day + s.days / 2;
  if (!from) return null;
  // how far apart two slots of one axis are; Infinity: nothing in common
  const far = (p, q) => (!p || !q ? (p === q ? 0 : Infinity) : p.day === undefined ? (p.id === q.id ? 0 : Infinity) : q.day < p.day + p.days && p.day < q.day + q.days ? Math.abs(middle(p) - middle(q)) : Infinity);
  let best = null, least = Infinity;
  for (const c of lay.cells.values()) { const d = far(was.xs[from.a], lay.xs[c.a]) + far(was.ys[from.b], lay.ys[c.b]); if (d < least) { least = d; best = c.key; } }
  return best;
}

// the next cell in a direction, for the arrow keys: near in that direction first, sideways distance counts double
export function nextCell(lay, key, dx, dy) {
  const from = lay.cells.get(key), all = [...lay.cells.values()];
  if (!from) return all.sort((p, q) => p.cy - q.cy || p.cx - q.cx)[0] || null;
  let best = null, least = Infinity;
  for (const c of all) {
    const ax = c.cx - from.cx, ay = c.cy - from.cy, along = ax * dx + ay * dy, across = Math.abs(ax * dy) + Math.abs(ay * dx);
    if (c === from || along < 1) continue;
    const far = along + 2 * across;
    if (far < least) { least = far; best = c; }
  }
  return best;
}
