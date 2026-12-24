// labels.js: where the names go on a small screen. Pure: rectangles in screen pixels in, boxes out.
//   place({ people, rooms, W, H, measure }) → { chips: [{ id, x, y, w, h, side, text }], names: [{ id, x, y, w, text }] }
//   people [{ id, rank, text, room: { x, y, w, h } }]   rooms [{ id, text, x, y, w, h }]   measure(text, 'chip' | 'room') → px
// Rules: every session's mark is always there (SIZE px, at its room); its name joins it, right or left, when it covers no other mark or
// name, the ones that need you first. Room names take what is left. No text is ever smaller than its one size: it is there or it is not.
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else (root.VF = root.VF || {}).labels = m; })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SIZE = 18, GAP = 2, MOST = 190, ROOM_H = 16;
  const hit = (a, b, g = 0) => a.x < b.x + b.w + g && b.x < a.x + a.w + g && a.y < b.y + b.h + g && b.y < a.y + a.h + g;
  function shorten(text, max, width) { if (width(text) <= max) return text; let a = 0, b = text.length; while (a < b) { const m = (a + b + 1) >> 1; if (width(text.slice(0, m).trimEnd() + '…') <= max) a = m; else b = m - 1; } return a > 2 ? text.slice(0, a).trimEnd() + '…' : ''; }

  function place({ people, rooms, W, H, measure }) {
    const chips = [], names = [], count = new Map(), on = r => r.x + r.w > 0 && r.x < W && r.y + r.h > 0 && r.y < H;
    for (const p of people.slice().sort((a, b) => a.rank - b.rank)) {
      const r = p.room; if (!on(r)) continue; const n = count.get(r) || 0; count.set(r, n + 1); const roomy = r.w > 60 && r.h > 40;
      const x0 = roomy ? r.x + 4 : r.x + r.w / 2 - SIZE / 2 + n * (SIZE + 1), y0 = roomy ? r.y + 4 + n * (SIZE + 2) : r.y + r.h / 2 - SIZE / 2, box = { x: x0, y: y0, w: SIZE, h: SIZE };
      if (roomy) { box.x = Math.max(2, Math.min(box.x, r.x + r.w - SIZE - 2)); box.y = Math.max(2, Math.min(box.y, r.y + r.h - SIZE)); }          // a big room half outside keeps its mark in sight
      for (const d of [0, -(SIZE + 1), SIZE + 1]) { const b = { ...box, y: y0 + d }; if (!roomy && !chips.some(c => hit(b, c))) { box.y = b.y; break; } }
      chips.push({ id: p.id, ...box, side: '', text: '', p, max: roomy ? Math.max(MOST, r.w - 12) : MOST });
    }
    for (const c of chips) {
      const others = chips.filter(o => o !== c), width = t => measure(t, 'chip') + 8, full = shorten(c.p.text, Math.min(c.max, W - 8) - SIZE, width); if (!full) continue;
      for (const text of [full, shorten(c.p.text, 74, width)]) {
        if (!text) continue; const w = SIZE + width(text), right = { x: c.x, y: c.y, w, h: SIZE }, left = { ...right, x: c.x + SIZE - w }, ok = b => b.x >= 1 && b.x + b.w <= W - 1 && !others.some(o => hit(b, o, GAP));
        const side = ok(right) ? 'right' : ok(left) ? 'left' : ''; if (side) { Object.assign(c, side === 'right' ? right : left, { side, text }); break; }
      }
    }
    for (const r of rooms) {
      if (!on(r) || r.w < 58) continue; const text = shorten(r.text, r.w - 14, t => measure(t, 'room')); if (!text || (text !== r.text && r.w < 84)) continue; const w = measure(text, 'room') + 8;
      const x = Math.max(r.x + 3, Math.min(3, r.x + r.w - w - 3)), spot = [r.y + 3, r.y + r.h - ROOM_H - 3, r.y + 3 + SIZE + 4].map(y => ({ x, y, w, h: ROOM_H })).find(b => b.y >= r.y && b.y + b.h <= r.y + r.h && b.y > 0 && b.y + b.h < H && !chips.some(c => hit(b, c, 1)) && !names.some(o => hit(b, o, 1)));
      if (spot) names.push({ id: r.id, ...spot, text });
    }
    return { chips: chips.map(({ p, max, ...c }) => c), names };
  }
  return { place, SIZE, ROOM_H };
});
