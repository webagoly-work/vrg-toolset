// layout.mjs: the work area as data. A pane shows one feature or nothing; a split holds two nodes and the ratio between them.
//   { format: 'hex-layout', version: 1, nav, navOpen, active, root }
//   node = { type: 'pane', id, feature } | { type: 'split', id, dir: 'row' | 'col', ratio, a, b }
// Every function returns a new layout; none changes the one it is given.
import { is, isPlain } from './check.mjs';

export const NAV = { min: 120, max: 420, start: 200 };
export const RATIO = { min: 0.1, max: 0.9 };
export const MAX_PANES = 12;

const PANE_ID = /^p[1-9]\d{0,5}$/, SPLIT_ID = /^s[1-9]\d{0,5}$/;
export const emptyLayout = () => ({
  format: 'hex-layout', version: 1, nav: NAV.start, navOpen: true, active: 'p1', root: { type: 'pane', id: 'p1', feature: null },
});

const walk = (n, f) => { f(n); if (n.type === 'split') { walk(n.a, f); walk(n.b, f); } };
export const panes = l => { const out = []; walk(l.root, n => { if (n.type === 'pane') out.push(n); }); return out; };
export const paneOf = (l, feature) => panes(l).find(p => p.feature === feature) || null;

function nodeOk(n, seen, depth) {
  if (!isPlain(n) || depth > MAX_PANES || seen.has(n.id)) return false;
  seen.add(n.id);
  if (n.type === 'pane') {
    if (!is.shape({ type: is.oneOf('pane'), id: v => PANE_ID.test(v), feature: is.nullOr(is.id) })(n)) return false;
    if (n.feature === null) return true;
    if (seen.has('feature ' + n.feature)) return false;             // a feature is open once, so two copies never overwrite each other
    seen.add('feature ' + n.feature);
    return true;
  }
  return is.shape({ type: is.oneOf('split'), id: v => SPLIT_ID.test(v), dir: is.oneOf('row', 'col'), ratio: is.num(RATIO.min, RATIO.max), a: isPlain, b: isPlain })(n)
    && nodeOk(n.a, seen, depth + 1) && nodeOk(n.b, seen, depth + 1);
}
const outer = is.shape({
  format: is.oneOf('hex-layout'), version: is.oneOf(1), nav: is.int(NAV.min, NAV.max), navOpen: is.bool, active: v => PANE_ID.test(v), root: isPlain,
});
export const validLayout = l => outer(l) && nodeOk(l.root, new Set(), 1) && panes(l).length <= MAX_PANES && panes(l).some(p => p.id === l.active);

const map = (n, f) => f(n.type === 'split' ? { ...n, a: map(n.a, f), b: map(n.b, f) } : n);
const nextId = (l, letter) => {
  let max = 0;
  walk(l.root, n => { if (n.id[0] === letter) max = Math.max(max, Number(n.id.slice(1))); });
  return letter + (max + 1);
};

export const setFeature = (l, paneId, feature) => ({ ...l, root: map(l.root, n => (n.id === paneId ? { ...n, feature } : n)) });
export const setActive = (l, id) => (panes(l).some(p => p.id === id) ? { ...l, active: id } : l);
export const setNav = (l, px) => ({ ...l, nav: Math.round(Math.min(NAV.max, Math.max(NAV.min, px))) });
export const setRatio = (l, splitId, r) => {
  const ratio = Math.round(Math.min(RATIO.max, Math.max(RATIO.min, r)) * 10000) / 10000;
  return { ...l, root: map(l.root, n => (n.id === splitId ? { ...n, ratio } : n)) };
};

// The new, empty pane becomes the active one. Unchanged when the work area is full.
export function split(l, paneId, dir) {
  if (panes(l).length >= MAX_PANES || !panes(l).some(p => p.id === paneId)) return l;
  const p = nextId(l, 'p'), s = nextId(l, 's');
  return { ...l, active: p, root: map(l.root, n => (n.id === paneId ? { type: 'split', id: s, dir, ratio: 0.5, a: n, b: { type: 'pane', id: p, feature: null } } : n)) };
}

// Closing gives the room to the neighbour. The last pane stays and is only emptied.
export function close(l, paneId) {
  if (l.root.type === 'pane') return setFeature(l, paneId, null);
  const isIt = n => n.type === 'pane' && n.id === paneId;
  const root = map(l.root, n => (n.type !== 'split' ? n : isIt(n.a) ? n.b : isIt(n.b) ? n.a : n));
  const next = { ...l, root };
  return panes(next).some(p => p.id === l.active) ? next : { ...next, active: panes(next)[0].id };
}

// Where a feature opens: where it already is, else the active pane if empty, else the first empty pane, else in place of the active one.
export function openTarget(l, feature) {
  const there = paneOf(l, feature);
  if (there) return there.id;
  const all = panes(l), active = all.find(p => p.id === l.active);
  return (active.feature === null ? active : all.find(p => p.feature === null) || active).id;
}
export const open = (l, feature) => { const id = openTarget(l, feature); return setActive(setFeature(l, id, feature), id); };

// Pixel rectangles for a work area of w × h, with `gap` pixels for each divider. The page places its panes from this list and
// never moves a pane in the DOM, because moving an iframe reloads it.
export function place(l, w, h, gap) {
  const out = { panes: [], dividers: [] };
  const go = (n, x, y, w0, h0) => {
    if (n.type === 'pane') { out.panes.push({ id: n.id, x, y, w: w0, h: h0 }); return; }
    const row = n.dir === 'row', room = Math.max(0, (row ? w0 : h0) - gap), first = Math.round(room * n.ratio);
    out.dividers.push(row
      ? { id: n.id, dir: 'row', ratio: n.ratio, x: x + first, y, w: gap, h: h0, from: x, room }
      : { id: n.id, dir: 'col', ratio: n.ratio, x, y: y + first, w: w0, h: gap, from: y, room });
    if (row) { go(n.a, x, y, first, h0); go(n.b, x + first + gap, y, room - first, h0); }
    else { go(n.a, x, y, w0, first); go(n.b, x, y + first + gap, w0, room - first); }
  };
  go(l.root, 0, 0, w, h);
  return out;
}
