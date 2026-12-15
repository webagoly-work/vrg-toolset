// VRG Tablet — widgets: dot-matrix numerals, dot ring, dotted spark line, wave, knob, toggle, segmented control, glyphs.
const GLYPH5x7 = {
  '0': '01110100011001110101110011000101110', '1': '00100011000010000100001000010001110', '2': '01110100010000100010001000100011111',
  '3': '11111000100010000010000011000101110', '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110',
  '6': '00110010001000011110100011000101110', '7': '11111000010001000100010000100001000', '8': '01110100011000101110100011000101110',
  '9': '01110100011000101111000010001001100', ':': '00000011000110000000011000110000000', '%': '11001110100001000100010000101110011',
  '.': '00000000000000000000000000110001100', '-': '00000000000000011111000000000000000', '/': '00001000100001000100010000100010000',
  'K': '10001100101010011000101001001010001', ' ': '00000000000000000000000000000000000',
};
// a string as an SVG dot matrix (5×7 per glyph); unknown glyphs are blanks
function dotMatrix(text, { dot = 2.2, gap = 1.6, hot = false, off = true } = {}) {
  const s = String(text).toUpperCase(), cw = 5 * (dot * 2 + gap) + dot * 2, ch = 7 * (dot * 2 + gap);
  let out = '';
  [...s].forEach((g, i) => {
    const bits = GLYPH5x7[g] || GLYPH5x7[' '];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      const lit = bits[r * 5 + c] === '1'; if (!lit && !off) continue;
      out += `<circle class="${lit ? 'on' : 'off'}" cx="${i * cw + c * (dot * 2 + gap) + dot}" cy="${r * (dot * 2 + gap) + dot}" r="${dot}"/>`;
    }
  });
  return `<svg class="fk-dm${hot ? ' hot' : ''}" width="${s.length * cw - dot * 2}" height="${ch}" viewBox="0 0 ${s.length * cw - dot * 2} ${ch}">${out}</svg>`;
}
// a ring of dots, the first share lit (ref 5: device overview)
function ring(frac, big, small, { n = 48, r = 44, size = 112 } = {}) {
  const c = size / 2; let dots = '';
  const lit = Math.round(Math.max(0, Math.min(1, frac)) * n);
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i / n * Math.PI * 2;
    dots += `<circle class="${i < lit ? 'on' : 'off'}" cx="${(c + Math.cos(a) * r).toFixed(1)}" cy="${(c + Math.sin(a) * r).toFixed(1)}" r="${i % 4 ? 1.3 : 1.9}"/>`; }
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${dots}<text x="${c}" y="${c + 6}">${esc(big)}</text><text class="s" x="${c}" y="${c + 20}">${esc(small)}</text></svg>`;
}
// a dotted line through values (ref 5: retail analytics); the last point hot
function spark(vals, { w = 180, hgt = 44 } = {}) {
  if (!vals.length) return '';
  const max = Math.max(...vals, 1), min = Math.min(...vals, 0); let out = '';
  vals.forEach((v, i) => { const x = 4 + i / Math.max(1, vals.length - 1) * (w - 8), y = hgt - 4 - (v - min) / Math.max(1e-6, max - min) * (hgt - 8);
    out += `<circle class="${i === vals.length - 1 ? 'hot' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === vals.length - 1 ? 3 : 1.5}"/>`; });
  return `<svg class="spark" width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}">${out}</svg>`;
}
function wave(n = 26, hotFrom = 9, hotTo = 15) {
  let s = ''; for (let i = 0; i < n; i++) s += `<i class="${i >= hotFrom && i < hotTo ? 'h' : ''}" style="height:${6 + Math.round(Math.abs(Math.sin(i * 1.7)) * 22)}px;animation-delay:${(i % 7) * -0.17}s"></i>`;
  return `<div class="wave">${s}</div>`;
}
function toggle(on, onChange, label) {
  const b = h('button', { class: 'tgl' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(!!on), 'aria-label': label || '' });
  b.onclick = e => { e.stopPropagation(); const v = !b.classList.contains('on'); b.classList.toggle('on', v); b.setAttribute('aria-checked', String(v)); onChange(v); };
  return b;
}
function seg(options, value, onChange) {
  const wrap = h('div', { class: 'seg', role: 'radiogroup' });
  for (const [v, label] of options) {
    const b = h('button', { class: v === value ? 'on' : '', role: 'radio', 'aria-checked': String(v === value) }, label);
    b.onclick = () => { wrap.querySelectorAll('button').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-checked', 'false'); }); b.classList.add('on'); b.setAttribute('aria-checked', 'true'); onChange(v); };
    wrap.append(b);
  }
  return wrap;
}
// a rotary knob: drag up/down or wheel; value 0..1 maps to −135°…+135°
function knob(value, onChange, label) {
  const k = h('div', { class: 'knob', role: 'slider', tabindex: '0', 'aria-label': label || '', 'aria-valuemin': '0', 'aria-valuemax': '100' });
  let v = value;
  const set = nv => { v = Math.max(0, Math.min(1, nv)); k.style.setProperty('--a', (-135 + v * 270) + 'deg'); k.setAttribute('aria-valuenow', String(Math.round(v * 100))); onChange && onChange(v); };
  k.addEventListener('pointerdown', e => { k.setPointerCapture(e.pointerId); const y0 = e.clientY, v0 = v;
    const mv = ev => set(v0 + (y0 - ev.clientY) / 160); const up = () => { k.removeEventListener('pointermove', mv); k.removeEventListener('pointerup', up); };
    k.addEventListener('pointermove', mv); k.addEventListener('pointerup', up); });
  k.addEventListener('wheel', e => { e.preventDefault(); set(v - Math.sign(e.deltaY) * 0.04); }, { passive: false });
  k.addEventListener('keydown', e => { if (e.key === 'ArrowUp' || e.key === 'ArrowRight') set(v + .05); if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') set(v - .05); });
  set(v); return k;
}
// line glyphs per building archetype (the same kinds the campus draws)
const GLYPHS = {
  tower: '<rect x="18" y="6" width="18" height="42"/><path d="M27 6V1M22 14h10M22 22h10M22 30h10M22 38h10"/>',
  gatehouse: '<rect x="6" y="26" width="18" height="18"/><path d="M24 34h26M4 26h22l-4-6H8z"/>',
  kiosk: '<ellipse cx="27" cy="14" rx="16" ry="5"/><path d="M15 16v26h24V16"/>',
  hall: '<path d="M4 46V22l10-8v8l10-8v8l10-8v8l10-8v32z"/><path d="M10 38h34"/>',
  shed: '<rect x="10" y="22" width="32" height="24"/><rect x="18" y="14" width="12" height="8"/><path d="M22 46V36h8v10"/>',
  warehouse: '<path d="M6 46V24l21-12 21 12v22z"/><path d="M18 46V32h18v14"/>',
  silo: '<path d="M12 46V16a6 6 0 0 1 12 0v30M30 46V12a6 6 0 0 1 12 0v34"/><path d="M8 46h38"/>',
  pavilion: '<path d="M4 20h46M8 20v22h38V20"/><path d="M8 30h38"/>',
  glasshouse: '<path d="M8 46V24l19-14 19 14v22z"/><path d="M27 10v36M8 32h38"/>',
  workshop: '<rect x="6" y="28" width="26" height="18"/><path d="M42 46V6M36 46l6-16 6 16M38 18h8"/><circle cx="42" cy="5" r="1.5"/>',
  cooling: '<path d="M14 46c4-12 4-22 0-34h26c-4 12-4 22 0 34z"/><path d="M20 8c2-4 6-4 8 0s6 4 8 0"/>',
  provider: '<rect x="4" y="18" width="46" height="22"/><path d="M12 18v22M20 18v22M28 18v22M36 18v22M44 18v22"/>',
  dock: '<rect x="4" y="30" width="20" height="12"/><rect x="26" y="30" width="20" height="12"/><rect x="14" y="16" width="20" height="12"/>',
  substation: '<rect x="8" y="22" width="14" height="20"/><rect x="30" y="22" width="14" height="20"/><path d="M15 22V10M37 22V10M10 10h32"/>',
  chimney: '<rect x="6" y="30" width="22" height="16"/><path d="M34 46V6h8v40"/><path d="M36 4c2-3 6-3 8 0"/>',
  bunker: '<path d="M4 46c0-14 10-22 23-22s23 8 23 22z"/><path d="M20 46v-8h14v8"/>',
  watertower: '<ellipse cx="27" cy="12" rx="14" ry="5"/><path d="M13 12v12h28V12M17 24l-6 22M37 24l6 22M27 24v22"/>',
  meta: '<path d="M21 4h12v42H21z"/><path d="M14 46h26"/>',
};
const glyph = a => `<svg class="glyph" viewBox="0 0 54 50">${GLYPHS[a] || GLYPHS.shed}</svg>`;
