// drag.mjs: does the look keep up with the hand? Frame times while the Hex slider is dragged to and fro for 2.5 s, the session view and
// the example open beside it, at full speed and with the page's processor slowed 4 and 6 times; and what one mix costs.
//   node docs/hex/reviews/tools/cores/drag.mjs <home folder>
import path from 'node:path';
import { start, wait, APP } from './rig.mjs';
import { clickText, openSettings } from './measure.mjs';

const home = path.resolve(process.argv[2]);
const { seed } = await import('file:///' + path.join(APP, 'main', 'selftest-sessions.mjs').replace(/\\/g, '/'));
seed(path.join(home, 'claude'));
const h = await start({ home });
const say = (...a) => console.log(...a);
const FRAMES = `window.__f = new Promise(done => { const t = [], t0 = performance.now(); let last = t0; const f = now => { t.push(now - last); last = now; if (now - t0 < 2500) requestAnimationFrame(f); else { t.shift(); t.sort((a, b) => a - b);
  done({ frames: t.length, mean: +(t.reduce((a, b) => a + b, 0) / t.length).toFixed(1), p95: +t[Math.floor(t.length * .95)].toFixed(1), worst: +t[t.length - 1].toFixed(1), over50: t.filter(x => x > 50).length }); } }; requestAnimationFrame(f); }); 0`;
try {
  await clickText(h, '.empty .picks button', 'Példa'); await wait(900);
  await h.click('.pane.active .acts button:nth-child(1)'); await wait(400);
  await clickText(h, '.empty .picks button', 'Munkamenetek'); await wait(1500);
  await openSettings(h);
  say('one mix, mean of 200:', await h.js(`(() => { const t = performance.now(); for (let i = 0; i < 200; i++) HexMix.mix({ format: 'hex-mix', version: 1, west: .25, hex: .4 - i / 1000, tech: .2 + i / 1000, machine: .15 }); return +((performance.now() - t) / 200).toFixed(2); })()`), 'ms; a slider step makes two in the page');
  // where a step's time goes in the shell page: writing the 177 values and letting the page restyle and lay out (painting not counted)
  say('write + restyle + layout, mean of 40 (ms):', await h.js(`(() => { const a = HexMix.mix(HexMix.pure('west')).vars, b = HexMix.mix(HexMix.pure('machine')).vars, root = document.documentElement; const t = performance.now();
    for (let i = 0; i < 40; i++) { const v = i % 2 ? a : b; for (const k in v) root.style.setProperty(k, v[k]); getComputedStyle(document.body).color; document.body.offsetHeight; }
    const dt = (performance.now() - t) / 40; const now = HexMix.mix(${JSON.stringify({ format: 'hex-mix', version: 1, west: .25, hex: .4, tech: .2, machine: .15, detail: .5, motion: .5 })}).vars; for (const k in now) root.style.setProperty(k, now[k]); return +dt.toFixed(2); })()`),
  '| elements in the shell page:', await h.js(`document.querySelectorAll('*').length`));
  const r = await h.rect('#settings input[data-axis="hex"]'), y = Math.round(r.y + r.h / 2), xOf = v => Math.round(r.x + 9 + (r.w - 18) * v);
  for (const rate of [1, 4, 6]) {
    await h.cdp.send('Emulation.setCPUThrottlingRate', { rate }); await wait(300);
    await h.js(FRAMES);
    await h.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: xOf(.4), y, button: 'left', clickCount: 1 });
    const t0 = Date.now(); let n = 0;
    while (Date.now() - t0 < 2300) { const v = .5 + .4 * Math.sin((Date.now() - t0) / 250); await h.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: xOf(v), y, button: 'left', buttons: 1 }); n++; await wait(8); }
    await h.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: xOf(.4), y, button: 'left', clickCount: 1 });
    const f = await h.js('window.__f');
    say(`processor / ${rate}: ${n} moves of the hand · ${f.frames} frames · mean ${f.mean} · p95 ${f.p95} · worst ${f.worst} ms · over 50 ms: ${f.over50}`);
  }
  await h.cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  say('errors', JSON.stringify(h.errors));
} finally {
  const end = await h.stop();
  say('closed cleanly:', end.clean);
}
