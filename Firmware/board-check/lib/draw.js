// draw.js — the block diagram (SVG) and the pin table (Markdown), both drawn from the netlist, so the
// picture and the table cannot disagree. No dependencies.
'use strict';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true });
const two = p => p.type && ['resistor', 'capacitor', 'diode', 'switch', 'button', 'nmos'].includes(p.type);

function model(b) {
  const mcu = [...b.parts.values()].find(p => p.def.kind === 'mcu');
  if (!mcu) throw new Error('the board has no microcontroller to draw around');
  const supply = new Set([...b.nets.values()].filter(n => n.kind === 'supply' || n.kind === 'ground').map(n => n.id));
  const rows = Object.keys(mcu.def.pins).filter(k => b.pinNet.has(`${mcu.id}.${k}`) && !supply.has(b.pinNet.get(`${mcu.id}.${k}`))).map(k => {
    const net = b.nets.get(b.pinNet.get(`${mcu.id}.${k}`)), s = b.setup[`${mcu.id}.${k}`] || {};
    const far = net.pins.filter(p => p !== `${mcu.id}.${k}`).map(p => { const [a, c] = b.splitPin(p); return { p: b.parts.get(a), pin: c }; });
    return { k, net: net.id, s, chips: far.filter(x => !two(x.p)), small: far.filter(x => two(x.p)) };
  });
  return { mcu, supply, rows };
}
const otherNet = (b, x) => { const m = x.p.def.model, pins = ['a', 'b', 'g', 'd', 's'].map(k => m[k]).filter(Boolean).filter(k => k !== x.pin); return [...new Set(pins.map(k => b.pinNet.get(`${x.p.id}.${k}`)).filter(Boolean))].join('/'); };
const smallText = (b, x) => `${x.p.id}${x.p.value ? ' ' + x.p.raw_value : ''} → ${otherNet(b, x) || '–'}`;

function block(b) {
  for (const p of b.parts.values()) p.raw_value = (b.raw.parts.find(q => q.id === p.id) || {}).value;
  const { mcu, supply, rows } = model(b), RH = 24, F = 'font-family="system-ui,Segoe UI,Arial,sans-serif"';
  // one box per outside part; a net that only meets small parts goes in the "loose" box
  const boxes = new Map();
  for (const r of rows) { const key = r.chips.length ? [...new Set(r.chips.map(c => c.p.id))].join('+') : r.small.some(x => x.p.type === 'button') ? 'Buttons' : 'Other'; boxes.set(key, [...(boxes.get(key) || []), r]); }
  const order = [...boxes].sort((x, y) => y[1].length - x[1].length);
  const sides = [[], []], len = [0, 0];
  for (const [k, l] of order) { const i = len[0] <= len[1] ? 0 : 1; sides[i].push([k, l.sort((p, q) => natural(p.k, q.k))]); len[i] += l.length + 2; }
  const W = 1180, cx = 470, cw = 240, top = 210, H = top + Math.max(...len) * RH + 70, o = [];
  const txt = (x, y, s, a = '') => o.push(`<text x="${x}" y="${y}" ${a}>${esc(s)}</text>`);
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${F} font-size="13" role="img" aria-label="Block diagram of ${esc(b.name)}">`,
    '<style>.bg{fill:#fff}.bx{fill:#f4f6f8;stroke:#48566a;stroke-width:1.4}.pw{fill:#fff4e0;stroke:#b26a00}.w{stroke:#2563a8;stroke-width:1.8;fill:none}.p{stroke:#b26a00;stroke-width:2.2;fill:none}text{fill:#1c2430}.t{font-weight:600;font-size:15px}.m{fill:#5a6678;font-size:11.5px}.n{fill:#1d4f86;font-size:11.5px}</style>',
    `<rect class="bg" width="${W}" height="${H}"/>`);
  txt(24, 32, `${b.name}: block diagram`, 'class="t"');
  if (b.raw.status && b.raw.status !== 'approved') txt(24, 52, `Status: ${b.raw.status}. Not a building instruction.`, 'class="m"');
  // power strip: supply nets left to right, parts between them
  const pw = [...b.parts.values()].filter(p => ['source', 'regulator', 'power-path'].includes(p.type) || (p.type === 'switch' && supply.has(b.pinNet.get(`${p.id}.${p.def.model.a}`))));
  const rank = p => ({ source: 0, 'power-path': 1, switch: 2, regulator: 3 }[p.type]);
  const col = [[], [], [], []]; pw.forEach(p => col[rank(p)].push(p)); const cols = col.filter(c => c.length), step = (W - 48) / (cols.length || 1);
  const pos = new Map();
  cols.forEach((c, i) => c.forEach((p, j) => { const h = 38, y = 74 + j * 48 + (c.length === 1 ? 24 : 0); pos.set(p.id, { x: 24 + i * step, y, w: 180, h }); }));
  const outOf = p => { const m = p.def.model; return b.pinNet.get(`${p.id}.${m.pos || m.out || m.b}`); }, into = p => { const m = p.def.model; return [m.in, m.bat, p.type === 'switch' ? m.a : null].filter(Boolean).map(k => b.pinNet.get(`${p.id}.${k}`)); };
  for (const p of pw) for (const q of pw) if (p !== q && outOf(p) && into(q).includes(outOf(p))) {
    const a = pos.get(p.id), z = pos.get(q.id); if (z.x <= a.x) continue; const mx = z.x - 24, y1 = a.y + a.h / 2, y2 = z.y + z.h / 2;
    o.push(`<path class="p" d="M${a.x + a.w} ${y1}H${mx}V${y2}H${z.x}"/>`); txt(a.x + a.w + 8, y1 - 6, outOf(p), 'class="n"');
  }
  for (const p of pw) { const a = pos.get(p.id); o.push(`<rect class="bx pw" x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" rx="5"/>`); txt(a.x + 10, a.y + 16, cut(`${p.id} ${p.label || ''}`, 26)); txt(a.x + 10, a.y + 31, cut(p.def.name || p.def.id, 25), 'class="m"'); }
  for (const p of pw.filter(p => p.type === 'regulator')) { const a = pos.get(p.id); if (outOf(p)) txt(a.x + a.w + 8, a.y + a.h / 2 + 4, '→ ' + outOf(p), 'class="n"'); }
  // the chip and its neighbours; every wire is a straight line because the rows line up
  const ch = Math.max(...len) * RH; o.push(`<rect class="bx" x="${cx}" y="${top}" width="${cw}" height="${ch}" rx="6"/>`);
  txt(cx + cw / 2, top - 22, `${mcu.id} ${mcu.label || ''}`, 'class="t" text-anchor="middle"'); txt(cx + cw / 2, top - 6, mcu.def.name || mcu.def.id, 'class="m" text-anchor="middle"');
  sides.forEach((list, side) => {
    let y = top; const bw = 230, bx = side ? W - 24 - bw : 24, x1 = side ? cx + cw : bx + bw, x2 = side ? bx : cx;
    for (const [key, l] of list) {
      const p = b.parts.get(key), h = (l.length + 1) * RH + 6;
      o.push(`<rect class="bx" x="${bx}" y="${y + 4}" width="${bw}" height="${h}" rx="6"/>`);
      txt(bx + 10, y + 22, cut(p ? `${p.id} ${p.label || p.def.name}` : key, 32), 'font-weight="600"');
      l.forEach((r, i) => {
        const ry = y + 4 + (i + 1) * RH + 14; o.push(`<path class="w" d="M${x1} ${ry - 4}H${x2}"/>`);
        txt(side ? cx + cw - 8 : cx + 8, ry, r.k, side ? 'text-anchor="end"' : '');
        const mid = r.small.map(x => smallText(b, x)).join(', ');
        const far = r.chips.length ? r.chips.map(c => key.includes('+') ? `${c.p.id}.${c.pin}` : c.pin).join(', ') : cut(mid || '(open)', 34);
        txt(side ? bx + 10 : bx + bw - 10, ry, far, side ? '' : 'text-anchor="end"');
        txt((x1 + x2) / 2, ry - 8, cut(r.net + (r.chips.length && mid ? ` (${mid})` : ''), 34), 'class="n" text-anchor="middle"');
      });
      y += (l.length + 2) * RH;
    }
  });
  txt(24, H - 22, 'Supply and ground wires of each part are in the pin table, not in this picture.', 'class="m"');
  o.push('</svg>'); return o.join('\n') + '\n';
}

function pinTable(b) {
  for (const p of b.parts.values()) p.raw_value = (b.raw.parts.find(q => q.id === p.id) || {}).value;
  const { mcu, rows } = model(b), c = s => String(s).replace(/\|/g, '\\|');
  const l = [`# Pin table: ${b.name}`, '', `${mcu.id}, ${mcu.def.name}`, '', '| Pin | Net | Goes to | Mode | Pull |', '|---|---|---|---|---|'];
  for (const r of rows.sort((x, y) => natural(x.k, y.k))) l.push(`| ${r.k} | ${c(r.net)} | ${c([...r.chips.map(x => `${x.p.id}.${x.pin}`), ...r.small.map(x => smallText(b, x))].join(', '))} | ${r.s.mode || '–'} | ${r.s.pull || '–'} |`);
  l.push('', '## All nets', '', '| Net | Pins |', '|---|---|', ...[...b.nets.values()].map(n => `| ${c(n.id)} | ${n.pins.join(', ')} |`), '', '## Parts', '', '| Part | What | Value |', '|---|---|---|', ...[...b.parts.values()].map(p => `| ${p.id} | ${c(p.label ? `${p.label} (${p.def.name})` : p.def.name)} | ${p.raw_value || ''} |`));
  return l.join('\n') + '\n';
}
module.exports = { block, pinTable };
