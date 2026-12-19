// Ötlettér · the draw kit every body draws with (HARNESS.md §2.2). Ported from Otletter/legacy/otletter.html.
// The renderer sets D.g (the 2D context) and D.A (this body's alpha) before each draw.
'use strict';
(function (App) {
  const D = { g: null, A: 1 };
  const rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const SP = new Map();
  function sprite(c) { let s = SP.get(c); if (s) return s; s = document.createElement('canvas'); s.width = s.height = 96; const x = s.getContext('2d'), [r, gg, b] = rgb(c), gr = x.createRadialGradient(48, 48, 0, 48, 48, 48); [[0, 1], [.1, .85], [.28, .38], [.55, .1], [1, 0]].forEach(([p, a]) => gr.addColorStop(p, `rgba(${r},${gg},${b},${a})`)); x.fillStyle = gr; x.fillRect(0, 0, 96, 96); SP.set(c, s); return s; }
  // a lit disc (the prototype's korong)
  function korong(x, y, r, c, a) { const g = D.g; if (!(r > .3) || a <= 0) return; if (r > 1400) r = 1400; g.globalAlpha = Math.min(1, a * D.A); g.drawImage(sprite(c), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
  const LV = (() => { const v = [-.5, -.6, .62], l = Math.hypot(...v); return v.map(x => x / l); })();
  const HV = (() => { const v = [LV[0], LV[1], LV[2] + 1], l = Math.hypot(...v); return v.map(x => x / l); })();
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function R3(p, ax, ay) { let [x, y, z] = p; const c = Math.cos(ay), s = Math.sin(ay); [x, z] = [x * c + z * s, -x * s + z * c]; const c2 = Math.cos(ax), s2 = Math.sin(ax); [y, z] = [y * c2 - z * s2, y * s2 + z * c2]; return [x, y, z]; }
  function golyo(x, y, rad, col) { const g = D.g; const gr = g.createRadialGradient(x - rad * .35, y - rad * .4, 0, x, y, rad); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.25, col); gr.addColorStop(1, mix(col, '#000000', .8)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 6.283); g.fill(); }
  function fib(n) { const o = []; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996; o.push([Math.cos(a) * q, y, Math.sin(a) * q]); } return o; }
  function rnd(seed) { let s = seed || 1; return () => (s = Math.imul(s ^ s >>> 15, 2246822507) ^ Math.imul(s ^ s >>> 13, 3266489909), ((s ^= s >>> 16) >>> 0) / 4294967296); }
  const SO = () => { D.g.globalCompositeOperation = 'source-over'; };
  const LI = () => { D.g.globalCompositeOperation = 'lighter'; };
  Object.assign(D, { rgb, mix, sprite, korong, golyo, LV, HV, dot, nrm, cross, R3, fib, rnd, SO, LI });
  App.draw = D;
})(globalThis.OtletterApp);
