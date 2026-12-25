// page.mjs: what the rig asks the page, as text to evaluate there. Read-only: none of it changes the page.

// every piece of text that can be seen: its words, colour, face and box
export const TEXTS = `(() => {
  const out = [], seen = new Set();
  const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\\s+/).join('.') : '');
  const path = e => { const p = []; for (let x = e; x && x !== document.body && p.length < 4; x = x.parentElement) p.unshift(name(x)); return p.join(' > '); };
  const top = [...document.querySelectorAll('dialog[open]')].pop();
  const walk = document.createTreeWalker(top || document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = n.textContent.trim(), e = n.parentElement;
    if (!text || !e || seen.has(e)) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const r = range.getBoundingClientRect(), s = getComputedStyle(e);
    if (!r.width || !r.height || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth || s.visibility === 'hidden' || parseFloat(s.fontSize) === 0) continue;
    const hit = document.elementFromPoint(Math.min(innerWidth - 1, r.x + r.width / 2), Math.min(innerHeight - 1, r.y + r.height / 2));
    if (!hit || !(hit === e || e.contains(hit) || hit.contains(e))) continue;            // something lies over it
    seen.add(e);
    let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
    const box = e.getBoundingClientRect();
    out.push({ text: text.slice(0, 40), path: path(e), color: s.color, size: parseFloat(s.fontSize), weight: Number(s.fontWeight), face: s.fontFamily.split(',')[0].replace(/"/g, ''),
      track: s.letterSpacing, caps: s.textTransform === 'uppercase', opacity: op, x: r.x, y: r.y, w: r.width, h: r.height,
      cut: e.scrollWidth > e.clientWidth + 1 && s.overflow !== 'visible', ellipsis: s.textOverflow === 'ellipsis', boxW: box.width });
  }
  return out;
})()`;

// which font really drew a text: the faces the page has loaded and used
export const FONTS = `(async () => { await document.fonts.ready; return [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '') + ' ' + f.weight + ' ' + (f.unicodeRange.includes('0100') ? 'ext' : 'latin')); })()`;

export const VARS = names => `(() => { const s = getComputedStyle(document.documentElement); return Object.fromEntries(${JSON.stringify(names)}.map(n => [n, s.getPropertyValue('--hx-' + n).trim()])); })()`;

// where the keyboard focus is, and how it shows
export const FOCUS = `(() => {
  const e = document.activeElement; if (!e || e === document.body) return { at: 'body' };
  const s = getComputedStyle(e), r = e.getBoundingClientRect();
  return { at: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).join('.') : '') + (e.dataset.axis ? '[' + e.dataset.axis + ']' : '') + (e.dataset.win ? '[' + e.dataset.win + ']' : ''),
    label: (e.getAttribute('aria-label') || e.title || e.textContent || '').trim().slice(0, 30), visible: e.matches(':focus-visible'),
    outline: s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineColor + ' offset ' + s.outlineOffset, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
})()`;

export const SLIDERS = `Object.fromEntries([...document.querySelectorAll('#settings input[data-axis]')].map(i => [i.dataset.axis, { value: Number(i.value), shown: i.closest('label').querySelector('output').textContent }]))`;
export const NOTES = `[...document.querySelectorAll('#settings .step')].map(p => p.textContent)`;
