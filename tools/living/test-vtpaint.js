// test-vtpaint.js - a small VT painter for the tests (prompt effects): CUP, SGR 0/38;2/48;2, EL 0/2, DECSC/DECRC (ESC 7/8)
function screen(cols, rows) {
  const g = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ ch: ' ', fg: null, bg: null })));
  const st = { x: 0, y: 0, fg: null, bg: null, saved: null };
  function write(t) {
    const rx = /\x1b\[(\??[\d;]*)([A-Za-z])|\x1b([78])|([\s\S])/g; let m;
    while ((m = rx.exec(t))) {
      if (m[4] !== undefined) { if (m[4] === '\n') { st.y++; st.x = 0; continue; } if (st.y < rows && st.x < cols) g[st.y][st.x] = { ch: m[4], fg: st.fg, bg: st.bg }; st.x++; continue; }
      if (m[3] === '7') { st.saved = { x: st.x, y: st.y }; continue; }
      if (m[3] === '8') { if (st.saved) { st.x = st.saved.x; st.y = st.saved.y; } continue; }
      const p = m[1], c = m[2];
      if (p.startsWith('?')) continue;
      if (c === 'H') { const [r1, c1] = p.split(';').map(Number); st.y = (r1 || 1) - 1; st.x = (c1 || 1) - 1; }
      else if (c === 'K') { const from = p === '2' ? 0 : st.x; if (st.y < rows) for (let k = from; k < cols; k++) g[st.y][k] = { ch: ' ', fg: null, bg: null }; }
      else if (c === 'm') {
        const a = p === '' ? [0] : p.split(';').map(Number);
        for (let i = 0; i < a.length; i++) {
          if (a[i] === 38 && a[i + 1] === 2) { st.fg = a.slice(i + 2, i + 5); i += 4; }
          else if (a[i] === 48 && a[i + 1] === 2) { st.bg = a.slice(i + 2, i + 5); i += 4; }
          else if (a[i] === 0) { st.fg = null; st.bg = null; }
        }
      }
    }
  }
  const text = (y) => g[y].map((c) => c.ch).join('');
  const html = () => g.map((row) => row.map((c) => `<span style="color:${c.fg ? 'rgb(' + c.fg + ')' : '#ccc'};background:${c.bg ? 'rgb(' + c.bg + ')' : '#0c0c0c'}">${c.ch.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`).join('')).join('\n');
  return { g, st, write, text, html };
}
module.exports = { screen };
if (require.main === module) {
  const [json, out, ...at] = process.argv.slice(2);
  const r = JSON.parse(require('fs').readFileSync(json, 'utf8'));
  let h = '<!DOCTYPE html><meta charset="utf-8"><body style="margin:8px;background:#222;color:#aaa;font:13px sans-serif">';
  for (const k of at.map(Number)) {
    const s = screen(80, 5); r.frames.slice(0, k).forEach((f) => s.write(f));
    h += `<div>after frame ${k}</div><pre style="margin:2px 0 10px;font:16px/18px Cascadia Mono,Consolas,'Segoe UI Symbol',monospace">${s.html()}</pre>`;
  }
  require('fs').writeFileSync(out, h);
}
