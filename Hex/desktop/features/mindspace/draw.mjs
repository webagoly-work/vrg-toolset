// draw.mjs: puts a layout on the canvas. Colours and fonts come only from the --hx-* values of the look. What each sign means:
//   shape = layer · filled = its own date, hollow = a borrowed one · a dot, a cross, a line under or through it = open, trouble, moving, parked
import { SHAPES } from './shapes.mjs';
import { APART, layered } from './axes.mjs';
import { dayText } from './model.mjs';
import { T } from './text.mjs';

export const dateText = n => { const [y, m, d] = dayText(n).split('-').map(Number); return `${y}. ${T.months[m - 1]} ${d}.`; };
const shortDate = n => { const [, m, d] = dayText(n).split('-').map(Number); return `${T.months[m - 1]} ${d}.`; };
// the first days of the months between two days
function monthsIn(from, to) {
  const out = [], t = new Date(from * 86_400_000);
  if (t.getUTCDate() > 1) { t.setUTCDate(1); t.setUTCMonth(t.getUTCMonth() + 1); }
  for (; t.getTime() / 86_400_000 <= to; t.setUTCMonth(t.getUTCMonth() + 1)) out.push(t.getTime() / 86_400_000);
  return out;
}
// Which ticks of the time axis get a date, and how. The year stands at each January and at the first tick in sight; then come the other firsts
// of a month, then the rest, each where it still has room. ticks: [{ p, day, strong }], p in px, rising; length: (text, year) → how much of the axis it
// takes; from, end: where dates may stand. lead: year → its own length, when it may stand before its tick, so that the date itself keeps its
// place and the next one its room; 0 = it may not. → [{ p, text, year, strong, before }]
export function axisDates(ticks, length, from, end, lead = () => 0) {
  const taken = [], out = [], january = t => t.strong && dayText(t.day).slice(5) === '01-01', first = ticks.find(t => t.strong) || ticks[0];
  const put = (t, year) => {
    const text = shortDate(t.day), y = year ? dayText(t.day).slice(0, 4) + '.' : '', w = y ? lead(y) : 0;
    for (const before of w ? [w, 0] : [0]) {
      const a = t.p - before, z = a + length(text, y);
      if (a < from || z > end || taken.some(([p, q]) => a < q && z > p)) continue;
      taken.push([a, z]); out.push({ p: t.p, text, year: y, strong: t.strong, before }); return true;
    }
    return false;
  };
  const done = new Set();
  for (const t of ticks) if (january(t) && put(t, true)) done.add(t);
  if (first && !done.has(first) && (put(first, true) || put(first, false))) done.add(first);
  for (const strong of [true, false]) for (const t of ticks) if (t.strong === strong && !done.has(t) && put(t, false)) done.add(t);
  // no room for the year at the first tick, and no January: the next one that has room says it
  if (out.length && !out.some(o => o.year)) for (const o of out.sort((a, b) => a.p - b.p)) { const y = dayText(ticks.find(t => t.p === o.p).day).slice(0, 4) + '.', z = o.p + length(o.text, y); if (z <= end && !out.some(x => x !== o && x.p < z && x.p > o.p)) { o.year = y; break; } }
  return out;
}
export const slotText = s => (s.days === 1 ? dateText(s.day) : s.unit === 'early' || s.unit === 'late' ? `${dateText(s.day)} – ${dateText(s.day + s.days - 1)}` : `${dateText(s.day)} – ${shortDate(s.day + s.days - 1)}`);
const TONE = { trouble: '--hx-stop', open: '--hx-ask', moving: '--hx-run', parked: '--hx-faint', done: '--hx-pass', none: '--hx-dim' };
export const bandText = (kind, id, m, short) => (layered(kind) ? (short && T.short[id]) || T.layers[id] || m.layerNames[id] || id : kind === 'state' ? T.states[id] : kind === 'step' ? T.step[id] : T.pillar[id] ?? m.pillarNames[id] ?? id);

export function createPainter(canvas) {
  const g = canvas.getContext('2d');
  let look = {}, W = 0, H = 0, fits = new Map();
  const c = name => look[name] || '';
  const font = (px, face = '--hx-font-data', weight = '') => `${weight} ${px}px ${c(face)}`.trim();
  const trace = (name, x, y, r) => { const p = SHAPES[name]; g.beginPath(); g.moveTo(x + p[0][0] * r, y + p[0][1] * r); for (let i = 1; i < p.length; i++) g.lineTo(x + p[i][0] * r, y + p[i][1] * r); g.closePath(); };
  function fit(text, max) {
    const key = g.font + max + text;
    let t = fits.get(key);
    if (t === undefined) {
      t = text;
      if (g.measureText(t).width > max) { let a = 0, b = text.length; while (a < b) { const m = (a + b + 1) >> 1; if (g.measureText(text.slice(0, m) + '…').width <= max) a = m; else b = m - 1; } t = a > 1 ? text.slice(0, a).trimEnd() + '…' : ''; }
      if (fits.size > 6000) fits.clear();
      fits.set(key, t);
    }
    return t;
  }

  // a number over lines and marks: with a rim in the ground's colour
  const number = (t, x, y) => { g.save(); g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = c('--hx-bg'); g.strokeText(t, x, y); g.restore(); g.fillText(t, x, y); };

  function glyph(n, shape, x, y, r, hollow) {
    const tone = c(TONE[n.is]);
    trace(shape, x, y, hollow ? r - .5 : r);
    if (hollow) { g.fillStyle = c('--hx-bg'); g.fill(); g.lineWidth = 1.4; g.strokeStyle = tone; g.stroke(); } else { g.fillStyle = tone; g.fill(); }
    if (r < 3.5 || n.is === 'done' || n.is === 'none') return;
    g.fillStyle = g.strokeStyle = tone; g.lineWidth = 1.4;
    const q = r + 1.5;
    g.beginPath();
    if (n.is === 'open') { g.arc(x + q, y - q + .5, 1.6, 0, 7); g.fill(); }
    else if (n.is === 'trouble') { g.moveTo(x + q - 2, y - q - 2); g.lineTo(x + q + 2, y - q + 2); g.moveTo(x + q + 2, y - q - 2); g.lineTo(x + q - 2, y - q + 2); g.stroke(); }
    else if (n.is === 'moving') { g.moveTo(x - r, y + q + 1); g.lineTo(x + r, y + q + 1); g.stroke(); }
    else { g.moveTo(x - r, y + r); g.lineTo(x + r, y - r); g.stroke(); }
  }

  function bands(ax, S, slots, across, view, other, model) {
    g.lineWidth = 1; g.textBaseline = 'middle';
    const end = across ? view.x + view.w : view.y + view.h;
    if (ax.kind === 'time') {
      const ticks = [], stop = Math.min(end, S.at(1 - ax.tail) + (ax.tail ? 0 : 1e9));
      const units = S.full / (ax.max - ax.min), step = units > 26 ? 1 : units > 6 ? 7 : 0;
      const tick = (d, strong) => {
        const p = Math.round(S.at(ax.u(d))) + .5;
        if (p < S.from || p > end) return;
        g.strokeStyle = c(strong ? '--hx-line' : '--hx-hair'); g.beginPath();
        if (across) { g.moveTo(p, view.y); g.lineTo(p, view.y + view.h); } else { g.moveTo(view.x, p); g.lineTo(view.x + view.w, p); }
        g.stroke();
        ticks.push({ p, day: d, strong });
      };
      const firsts = monthsIn(ax.min - 6, ax.max + 6), first = new Set(firsts);
      for (const d of firsts) if (d >= ax.min && d <= ax.max) tick(d, true);
      if (step) for (let d = step === 1 ? ax.min : ax.min + ((4 - ax.min) % 7 + 7) % 7; d <= ax.max; d += step) if (!first.has(d) && !(step === 7 && [1, 2, 3, 4, 5, 6].some(k => first.has(d + k) || first.has(d - k)))) tick(d, false);
      // across, the year stands before the date; downwards it has a line of its own above it
      g.font = font(11); ticks.sort((a, b) => a.p - b.p);
      const wide = t => g.measureText(t).width;
      for (const t of axisDates(ticks, across ? (text, year) => wide(year ? `${year} ${text}` : text) + 14 : (text, year) => (year ? 31 : 18), S.from, stop + (across ? 16 : 10), across ? year => wide(year + ' ') : undefined)) {
        g.fillStyle = c(t.strong ? '--hx-ink' : '--hx-dim');
        if (across) { g.textAlign = 'left'; g.fillText(t.year ? `${t.year} ${t.text}` : t.text, t.p + 3 - t.before, view.y + view.h + 13); }
        else { g.textAlign = 'right'; if (t.year) g.fillText(t.year, view.x - 8, t.p + 9); g.fillText(t.text, view.x - 8, t.p + (t.year ? 22 : 9)); }
      }
      // what is older than the axis, and what is later: a word with their number, and a dashed line where the axis begins or ends
      for (const [word, n, lo, hi, edge] of [[T.early, ax.lead && ax.early, 0, ax.lead, ax.lead], [T.late, ax.tail && ax.late, 1 - ax.tail, 1, 1 - ax.tail]]) {
        if (!n) continue;
        const a = Math.max(S.from, S.at(lo)), z = Math.min(end, S.at(hi)), p = S.at(edge), room = across ? z - a : view.x - 12;
        if (z - a > 16) { g.fillStyle = c('--hx-dim'); g.font = font(12, '--hx-font-label'); g.textAlign = across ? 'center' : 'right'; const all = `${word} (${n})`, t = fit(all, room) === all ? all : fit(word, room); if (across) g.fillText(t, (a + z) / 2, view.y + view.h + 13); else g.fillText(t, view.x - 8, (a + z) / 2); }
        if (p > S.from && p < end) { g.save(); g.strokeStyle = c('--hx-line'); g.setLineDash([3, 4]); g.beginPath(); if (across) { g.moveTo(p, view.y); g.lineTo(p, view.y + view.h); } else { g.moveTo(view.x, p); g.lineTo(view.x + view.w, p); } g.stroke(); g.restore(); }
      }
      if (S.pin) {
        g.save(); g.fillStyle = c('--hx-dim'); g.font = font(11); g.strokeStyle = c('--hx-line'); g.setLineDash([3, 4]); g.beginPath();
        if (across) { g.moveTo(S.from - 3, view.y); g.lineTo(S.from - 3, view.y + view.h); g.textAlign = 'center'; g.font = font(12, '--hx-font-label'); g.fillText(fit(T.undated, S.pin), S.start + S.pin / 2 - 3, view.y + view.h + 13); }
        else { g.moveTo(view.x, S.from - 3); g.lineTo(view.x + view.w, S.from - 3); g.textAlign = 'right'; g.fillText(fit(T.undated, view.x - 12), view.x - 8, S.start + S.pin / 2); }
        g.stroke(); g.restore();
      }
      return;
    }
    for (const [i, b] of slots.entries()) {
      const lo = S.at(b.lo), hi = S.at(b.hi), a = Math.max(lo, S.from), z = Math.min(hi, end);
      if (z <= S.from || a >= end) continue;
      g.strokeStyle = c(i + 1 < slots.length && slots[i + 1].ring !== b.ring ? '--hx-edge' : '--hx-line'); g.beginPath();   // a stronger line where one ring ends
      const p = Math.round(hi) + .5;
      if (p < end - 1) { if (across) { g.moveTo(p, view.y); g.lineTo(p, view.y + view.h + 6); } else { g.moveTo(view.x - 10, p); g.lineTo(view.x + view.w, p); } g.stroke(); }
      const mid = (a + z) / 2;
      if (z - a < 16) continue;
      g.fillStyle = c('--hx-ink'); g.font = font(14, '--hx-font-label', 500);
      const shape = layered(ax.kind) && other.shapes.get(b.id), count = b.part ? T.alone(b.n) : String(b.n);
      if (across) {
        g.textAlign = 'center'; const room = z - a - 6;
        if (shape) { g.fillStyle = c('--hx-dim'); trace(shape, mid, view.y + view.h + 11, 5); g.fill(); g.fillStyle = c('--hx-ink'); g.fillText(fit(bandText(ax.kind, b.id, model, true), room), mid, view.y + view.h + 25); } else g.fillText(fit(bandText(ax.kind, b.id, model, true), room), mid, view.y + view.h + 13);
      } else {
        g.textAlign = 'right'; const two = z - a > 34, room = view.x - (shape ? 34 : 14);
        if (shape) { g.fillStyle = c('--hx-dim'); trace(shape, view.x - 15, mid - (two ? 7 : 0), 5.5); g.fill(); g.fillStyle = c('--hx-ink'); }
        g.fillText(fit(bandText(ax.kind, b.id, model, view.x < 110), room), view.x - (shape ? 27 : 10), mid - (two ? 7 : 0));
        if (two) { g.fillStyle = c('--hx-dim'); g.font = font(11); g.fillText(count, view.x - (shape ? 27 : 10), mid + 9); }
      }
    }
  }

  // a line that leaves and arrives along the main direction, with an arrow head towards what came later
  // bow: how far it swings out sideways, so that long links go around what lies between instead of through it
  function curve(x0, y0, x1, y1, head, bow = 0) {
    const dx = x1 - x0, dy = y1 - y0, flat = Math.abs(dy) < 24;
    const [ax, ay, bx, by] = flat ? [x0 + dx * .25, y0 - Math.min(40, Math.abs(dx) * .3), x1 - dx * .25, y1 - Math.min(40, Math.abs(dx) * .3)] : [x0 + bow, y0 + dy * (bow ? .3 : .5), x1 + bow, y1 - dy * (bow ? .3 : .5)];
    g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(ax, ay, bx, by, x1, y1); g.stroke();
    if (!head) return;
    const a = Math.atan2(y1 - by, x1 - bx), s = head;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - s * Math.cos(a - .42), y1 - s * Math.sin(a - .42)); g.lineTo(x1 - s * Math.cos(a + .42), y1 - s * Math.sin(a + .42)); g.closePath(); g.fill();
  }

  // Where a layer written by hand was no longer kept up: from the day after its last change to the end of the axis, its row is hatched.
  function stale({ model, lay, ax, ay, view }) {
    const across = ax.kind === 'time' && layered(ay.kind), down = ay.kind === 'time' && layered(ax.kind);
    if (!across && !down) return;
    const time = across ? ax : ay, S = across ? lay.X : lay.Y, B = across ? lay.Y : lay.X;
    g.save(); g.beginPath(); g.rect(lay.X.from, lay.Y.from, view.w, view.h); g.clip();
    for (const b of across ? lay.ys : lay.xs) {
      const k = model.kept.get(b.id);
      if (!k || k.day + 1 >= time.max) continue;
      const edge = S.at(time.u(Math.max(time.min, k.day + 1))), a = Math.max(S.from, edge), z = Math.min(across ? view.x + view.w : view.y + view.h, S.at(1 - time.tail)), p = Math.max(across ? view.y : view.x, B.at(b.lo)), q = Math.min(across ? view.y + view.h : view.x + view.w, B.at(b.hi));
      if (z - a < 2 || q - p < 2) continue;
      const [x, y, w, h] = across ? [a, p, z - a, q - p] : [p, a, q - p, z - a];
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.strokeStyle = c('--hx-line'); g.lineWidth = 1; g.beginPath();
      for (let i = Math.floor((x - y - h) / 9) * 9; i < x + w - y; i += 9) { g.moveTo(y + i, y); g.lineTo(y + h + i, y + h); }
      g.stroke();
      if (edge >= S.from) { g.strokeStyle = c('--hx-dim'); g.setLineDash([2, 3]); g.beginPath(); if (across) { g.moveTo(a + .5, y); g.lineTo(a + .5, y + h); } else { g.moveTo(x, a + .5); g.lineTo(x + w, a + .5); } g.stroke(); g.setLineDash([]); }
      g.font = font(12, '--hx-font-label'); g.textAlign = 'right'; g.fillStyle = c('--hx-dim');
      const t = fit(T.keptArea, w - 8), tw = g.measureText(t).width + 12, taken = [...lay.cells.values()].some(o => o.x + o.w > x + w - tw && o.x < x + w && o.y + o.h > y + h - 18 && o.y < y + h);
      if (t && h > 26 && !taken) number(t, x + w - 5, y + h - 9);
      g.restore();
    }
    g.restore();
  }

  // the ring in the middle of the picture has a ground of its own
  function middle(slots, S, across, view) {
    const mid = slots.filter(b => b.middle);
    if (!mid.length || mid.length === slots.length) return;
    const [a, z] = [Math.max(S.from, S.at(mid[0].lo)), Math.min(across ? view.x + view.w : view.y + view.h, S.at(mid.at(-1).hi))];
    if (z <= a) return;
    g.fillStyle = c('--hx-panel'); if (across) g.fillRect(a, view.y, z - a, view.h); else g.fillRect(view.x, a, view.w, z - a);
  }

  // s: { model, lay, ax, ay, view, shapes, focus, chosen (item or −1), cell (key), hover, lines, flows, active }
  function paint(s) {
    const t0 = performance.now(), { model, lay, view, focus } = s, dpr = devicePixelRatio || 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = c('--hx-bg'); g.fillRect(0, 0, W, H);
    middle(lay.xs, lay.X, true, view); middle(lay.ys, lay.Y, false, view);
    bands(s.ax, lay.X, lay.xs, true, view, s, model);
    bands(s.ay, lay.Y, lay.ys, false, view, s, model);
    if (focus && focus.day !== null) {                              // the middle of the picture
      const time = s.ax.kind === 'time' ? lay.X : s.ay.kind === 'time' ? lay.Y : null, ax = time === lay.X ? s.ax : s.ay;
      if (time) { const p = time.at(ax.u(focus.day + .5)); g.strokeStyle = c('--hx-live'); g.lineWidth = 1; g.beginPath(); if (time === lay.X) { if (p > lay.X.from) { g.moveTo(p, view.y); g.lineTo(p, view.y + view.h); } } else if (p > lay.Y.from) { g.moveTo(view.x, p); g.lineTo(view.x + view.w, p); } g.stroke(); }
    }
    g.save(); g.beginPath(); g.rect(view.x, view.y, view.w, view.h); g.clip();

    stale(s);
    // the pinned strip of the undated must not be crossed by what is scrolled under it
    const visible = cell => cell.x + cell.w > (cell.a === APART ? 0 : lay.X.from) && cell.x < view.x + view.w && cell.y + cell.h > (cell.b === APART ? 0 : lay.Y.from) && cell.y < view.y + view.h;
    const free = () => { g.beginPath(); g.rect(lay.X.from, lay.Y.from, view.w, view.h); g.clip(); };
    const chosen = s.chosen, linked = new Set();
    for (const l of s.lines) { linked.add(l.a); linked.add(l.b); }
    const quiet = chosen >= 0 && linked.size > 1;

    // links between groups: width is their number
    if (s.flows) {
      const most = s.flows.list.length ? s.flows.list[0].n : 1;
      g.globalAlpha = s.cell ? .85 : .42; g.strokeStyle = g.fillStyle = c('--hx-live');
      for (const f of s.flows.list) { g.lineWidth = 1 + 4 * Math.sqrt(f.n / most); g.globalAlpha = (s.cell ? .5 : .22) + .4 * f.n / most; const steep = Math.abs(f.b.cy - f.a.cy) / view.h; curve(f.a.cx, f.a.cy, f.b.cx, f.b.cy, 6 + g.lineWidth, Math.abs(f.b.cx - f.a.cx) < f.a.w * .5 ? Math.min(f.a.w * .75, 260 * Math.max(0, steep - .1)) : 0); }
      g.globalAlpha = 1;
    }
    let drawn = 0;
    for (const pinned of [false, true]) {
      g.save(); if (!pinned) free();
      for (const cell of lay.cells.values()) {
        if ((cell.a === APART || cell.b === APART) !== pinned || !visible(cell)) continue;
        if (cell.key === s.cell || (s.hover && s.hover.cell === cell && s.hover.item === undefined)) { g.fillStyle = c(cell.key === s.cell ? '--hx-select' : '--hx-hover'); g.fillRect(cell.x + 1, cell.y + 1, cell.w - 2, cell.h - 2); }
        const hot = !quiet || cell.items.some(i => linked.has(i));
        if (cell.mode === 'group') {
          const n = cell.items.length, near = focus ? cell.near : n, dim = (focus && !near) || !hot;
          g.globalAlpha = dim ? .35 : 1;
          const own = 1 - cell.borrowed / n;
          trace('hexagon', cell.cx, cell.cy, cell.r);
          g.fillStyle = c('--hx-raised'); g.fill();
          if (own > 0) { g.save(); g.globalAlpha *= .75; trace('hexagon', cell.cx, cell.cy, cell.r * Math.sqrt(own)); g.fillStyle = c('--hx-line'); g.fill(); g.restore(); }
          trace('hexagon', cell.cx, cell.cy, cell.r); g.lineWidth = focus && near ? 2 : 1.2; g.strokeStyle = c(focus && near ? '--hx-live' : '--hx-edge'); g.stroke();
          g.fillStyle = c('--hx-ink'); g.textAlign = 'center'; g.font = font(11); g.fillText(String(focus && near ? near : n), cell.cx, cell.cy + .5);
          if (cell.open && cell.h > 58 && cell.w > 38) { const y = cell.cy + cell.r + 9, t = String(cell.open), w = g.measureText(t).width; g.fillStyle = c('--hx-ask'); g.beginPath(); g.arc(cell.cx - w / 2 - 2, y, 2, 0, 7); g.fill(); number(t, cell.cx + 4, y + .5); }
          drawn++;
        } else {
          const r = Math.min(7.5, cell.pitch * .34);
          for (const i of cell.items) {
            const x = lay.px[i], y = lay.py[i], n = model.items[i];
            if (x < view.x - 9 || x > view.x + view.w + 9 || y < view.y - 9 || y > view.y + view.h + 9) continue;
            const far = (focus && !focus.step.has(i)) || (quiet && !linked.has(i));
            g.globalAlpha = far ? .25 : 1;
            glyph(n, s.shapes.get(n.layer), x, y, far ? r * .8 : r, !!n.via && s.timed);
            if (cell.mode === 'rows') { g.font = font(13, '--hx-font-text'); g.textAlign = 'left'; g.fillStyle = c('--hx-ink'); g.fillText(fit(n.title, Math.min(cell.x + cell.w - x - 18, 460)), x + 14, y + .5); }
            drawn++;
          }
        }
        if (cell.signals.length) {
          g.globalAlpha = (quiet && !cell.signals.some(i => linked.has(i))) || (focus && !cell.signals.some(i => focus.step.has(i))) ? .35 : 1;
          if (cell.each) for (const i of cell.signals) { g.globalAlpha = (focus && !focus.step.has(i)) || (quiet && !linked.has(i)) ? .25 : 1; glyph(model.items[i], s.shapes.get('J'), lay.px[i], lay.py[i], 4.2, !!model.items[i].via && s.timed); }
          else { const y = lay.py[cell.signals[0]], t = String(cell.signals.length); g.font = font(11); g.textAlign = 'left'; const w = g.measureText(t).width; g.strokeStyle = g.fillStyle = c('--hx-ask'); g.lineWidth = 1.4; trace(s.shapes.get('J'), cell.cx - w / 2 - 3, y, 4.2); g.stroke(); number(t, cell.cx - w / 2 + 5, y + .5); }
          drawn++;
        }
        g.globalAlpha = 1;
      }
      g.restore();
    }
    // the chosen item's own links, from what came first to what came of it
    for (const l of s.lines) {
      const back = l.dir < 0, a = back ? l.b : l.a, b = back ? l.a : l.b;
      if (Number.isNaN(lay.px[a]) || Number.isNaN(lay.px[b])) continue;
      g.strokeStyle = g.fillStyle = c('--hx-live'); g.lineWidth = 1.5; g.globalAlpha = .9; g.setLineDash(l.dir ? [] : [4, 4]);
      const dx = lay.px[b] - lay.px[a], dy = lay.py[b] - lay.py[a], d = Math.hypot(dx, dy) || 1, cut = Math.min(9, d / 3);
      curve(lay.px[a] + dx / d * cut, lay.py[a] + dy / d * cut, lay.px[b] - dx / d * cut, lay.py[b] - dy / d * cut, l.dir ? 7 : 0);
    }
    g.setLineDash([]); g.globalAlpha = 1;
    const ring = (i, tone, r) => { if (i >= 0 && !Number.isNaN(lay.px[i])) { g.strokeStyle = c(tone); g.lineWidth = 2; g.beginPath(); g.arc(lay.px[i], lay.py[i], r, 0, 7); g.stroke(); } };
    if (focus && focus.seeds.size < 60) for (const i of focus.seeds) if (lay.cells.size) ring(i, '--hx-live', 11);
    ring(chosen, '--hx-ink', 13);
    if (s.hover && s.hover.item !== undefined) ring(s.hover.item, '--hx-dim', 10);
    const cur = s.active && lay.cells.get(s.active);                 // the place of the arrow keys
    if (cur) { g.strokeStyle = c('--hx-live'); g.lineWidth = 2; g.strokeRect(cur.x + 2, cur.y + 2, cur.w - 4, cur.h - 4); }
    g.restore();
    return { ms: performance.now() - t0, drawn };
  }
  return {
    paint,
    look(t) { look = t; fits.clear(); },
    size(w, h) { const d = devicePixelRatio || 1; W = w; H = h; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); },
  };
}
