// table: the anatomy page's own arithmetic. The body lies on a table seen from the side; this is where a point of it falls on
// the screen and back, how a mark grows under a steadied hand, and what one, two or three taps do. anatomy.js makes and changes
// the body; this decides what the hand asked for. No page.
import { addNode, growNode, markWidth, toggleLine } from './anatomy.js';
// the table on a canvas w by h: k pixels to a body unit, (cx, cy) its middle
export const tableView = (w, h) => ({ w, h, k: Math.min(w, h) / 1.7, cx: w / 2, cy: h / 2 });
export const tablePx = (V, x, y) => [V.cx + x * V.k, V.cy - y * V.k],
  tableUnit = (V, px, py) => [(px - V.cx) / V.k, -(py - V.cy) / V.k];
// a new mark begins. o: tool, thick (in body units), pressure (a pen's, or null), t (seconds)
export const markStart = (ux, uy, o) => ({
  tool: o.tool,
  pts: [{ x: ux, y: uy, w: markWidth(o.tool, o.thick, 0, o.pressure), t: o.t }],
  sx: ux,
  sy: uy,
});
// the hand moves on: it is steadied by the smoothing, and the mark's width follows its speed and pressure. A point is added only
// once the steadied hand has moved far enough (o.min, in body units). Returns whether one was.
export function markStep(c, ux, uy, o) {
  const k = 1 - o.smooth * 0.85;
  c.sx += (ux - c.sx) * k;
  c.sy += (uy - c.sy) * k;
  const last = c.pts[c.pts.length - 1],
    d = Math.hypot(c.sx - last.x, c.sy - last.y);
  if (d < o.min) return false;
  const w = markWidth(c.tool, o.thick, d / Math.max(0.001, o.t - last.t), o.pressure);
  c.pts.push({ x: c.sx, y: c.sy, w: last.w + (w - last.w) * 0.35, t: o.t });
  return true;
}
// a node dragged stays on the table
export const onTable = (v) => Math.max(-0.9, Math.min(0.9, v));
// taps counted on node i (or -1, the bare table) at pt, with node sel selected. One tap on a node selects it, or joins it to (or
// parts it from) the selected one; two grow it; three or more shrink it. One on the table adds a node there, joined to the
// selected one. The body A is changed; the answer is which node is selected after.
export function applyTaps(A, sel, i, n, pt) {
  if (i >= 0) {
    if (n === 2) growNode(A, i, 1);
    else if (n >= 3) growNode(A, i, -1);
    else if (sel >= 0 && sel !== i) return (toggleLine(A, sel, i), i);
    else return sel === i ? -1 : i;
    return sel;
  }
  const id = addNode(A, pt[0], pt[1], sel, sel >= 0 ? A.nodes[sel].v : 0.05);
  return id >= 0 ? id : sel;
}
