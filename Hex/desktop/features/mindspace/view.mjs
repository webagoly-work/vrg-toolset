// view.mjs: the setup of the view, saved as the HEX document "view" (data version 1). Whatever is missing or wrong falls back by itself.
import { AXES } from './axes.mjs';
import { LINKS } from './tags.mjs';
import { dayNo, dayText, limitsOf } from './model.mjs';

const num = (v, a, b, or) => (typeof v === 'number' && v >= a && v <= b ? v : or);
const day = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && dayText(dayNo(v)) === v;   // 30 February would roll over
const FOCUS = {
  item: f => typeof f.id === 'string' && f.id.length <= 200 && { kind: 'item', id: f.id }, line: f => typeof f.id === 'string' && f.id.length <= 200 && { kind: 'line', id: f.id },
  word: f => typeof f.text === 'string' && f.text.trim().length > 0 && f.text.length <= 100 && { kind: 'word', text: f.text }, day: f => day(f.day) && { kind: 'day', day: f.day },
};
export const readFocus = f => (f && typeof f === 'object' && Object.hasOwn(FOCUS, f.kind) && FOCUS[f.kind](f)) || null;

// A date far from the data would leave the picture empty: it is held at the edge. range: model.range, null while nothing is known.
export function holdDay(focus, range) {
  if (!focus || focus.kind !== 'day' || !range) return focus;
  const { from, to } = limitsOf(range), n = dayNo(focus.day), held = Math.max(from, Math.min(to, n));
  return held === n ? focus : { kind: 'day', day: dayText(held) };
}

// what of the view is a setup; the rest is where the dividers are
export const setupOf = ({ left, right, dividers, ...v }) => structuredClone(v);
// The setups before this one, for taking a step back. It is told after every change (saw); a run of camera moves without a pause is one step.
export function createHistory(first, { most = 50, pause = 900 } = {}) {
  const text = v => JSON.stringify(v), still = v => text({ ...v, cam: 0 }), past = [];
  let last = setupOf(first), moved = -Infinity;
  return {
    get size() { return past.length; },
    saw(view, now = Date.now()) {
      const next = setupOf(view), camera = still(next) === still(last);
      if (text(next) === text(last)) return;
      if (!camera || now - moved > pause) { past.push(last); if (past.length > most) past.shift(); }
      moved = camera ? now : -Infinity; last = next;
    },
    back() { moved = -Infinity; const v = past.pop(); return v ? structuredClone(last = v) : null; },
  };
}

export function readView(d, { tags }) {
  const o = d && typeof d === 'object' ? d : {}, tag = tags.find(t => t.id === o.tag) || tags[0], focus = readFocus(o.focus);
  const axis = (v, or) => (AXES.includes(v) && (v !== 'step' || focus) ? v : or);
  let x = axis(o.x, tag.view.x), y = axis(o.y, tag.view.y);
  if (x === y) ({ x, y } = tag.view);
  const c = o.cam && typeof o.cam === 'object' ? o.cam : {};
  return {
    tag: tag.id, off: Array.isArray(o.off) ? o.off.filter(l => typeof l === 'string' && /^[A-Z]$/.test(l)) : [], x, y, flip: o.flip === true, focus, only: o.only === true,
    links: LINKS.includes(o.links) ? o.links : tag.view.links, cam: { k: num(c.k, 1, 60, 1), x: num(c.x, 0, 1, 0), y: num(c.y, 0, 1, 0) },
    left: num(o.left, 100, 900, 240), right: num(o.right, 100, 900, 300), dividers: o.dividers !== false,
  };
}
