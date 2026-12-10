#!/usr/bin/env node
// Nooro land: see the land CA run in a real browser (headless Chrome or Edge over the DevTools protocol, the driver of
// nooro/records/verify.js). Checks: the page starts without errors; the GPU field equals the CPU rules cell for cell
// after a run of steps (two seeds, two winds); it runs, keeps its mass and draws; the keys work; it fits 390 px.
//   node nooro/land/verify.js [--shots <dir>]   exit 1 when a check fails; screenshots land-*.jpg in <dir>
//                                                (default docs/night-review/nooro/shots)
// NOORO_GL=soft renders with SwiftShader instead of the GPU (slower, still fine for the land).
'use strict';
const { open } = require('../records/verify.js');

let fails = 0;
function check(name, ok, detail) {
  if (!ok) fails++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  [' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) + ']' : ''));
}

(async () => {
  const p = await open(), { c, ev, shot, errors, sleep } = p;
  const base = p.url.replace(/index\.html$/, 'land/index.html');
  const go = async qs => {
    await c.send('Page.navigate', { url: base + qs });
    for (let i = 0; i < 80 && (await ev('document.readyState + !!self.__land').catch(() => '')) !== 'completetrue'; i++) await sleep(100);
  };
  try {
    await go('?paused&seed=7');
    check('the page starts: WebGL2 and the integer textures work', await ev('!!self.__land && document.getElementById("msg").hidden'),
      await ev('document.getElementById("msg").textContent'));
    check('the rules are inlined and name the five sleeping layers', await ev('LandRules.LAYERS.filter(l=>l.status==="stub").length===5'));

    for (const [qs, n, s] of [['?paused&seed=7', 40, 7], ['?paused&seed=123&wind=137&hop=7&supply=25', 30, 123]]) {
      await go(qs);
      const r = await ev(`__land.parity(${n}, ${s})`);
      check(`GPU = CPU after ${n} steps, cell for cell (${qs.slice(8)})`, r.diff === 0 && r.gpu.mass === r.cpu.mass,
        { diff: r.diff, first: r.first, gpuMass: r.gpu.mass, cpuMass: r.cpu.mass, inFlight: r.gpu.carry });
    }

    await go('?seed=7&pace=8');
    const m0 = await ev('__land.census().mass');
    await sleep(4000);
    const s1 = await ev('__land.step'), m1 = await ev('__land.census().mass');
    check('it runs on its own (steps advance)', s1 > 40, { steps: s1 });
    check('mass is kept while it runs', m0 === m1, { start: m0, now: m1 });
    const rr = await ev('(()=>{const l=__land.rect(),p=document.getElementById("panel").getBoundingClientRect();return [Math.round(l.x),Math.round(p.right),Math.round(l.s)]})()');
    check('1280 px: the land sits beside the panel, not under it', rr[0] >= rr[1] && rr[2] > 600, rr);
    await shot('land-1-running');
    const b = await p.brightness();
    check('it draws a lit land, not a black screen', b > 12 && b < 200, { brightness: b });

    // keys: Space pauses, S steps one, R resets to step 0, arrows turn the wind; K does nothing here
    const key = async (k, code, vk) => {
      await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, text: k.length === 1 ? k : undefined });
      await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
      await sleep(150);
    };
    await key(' ', 'Space', 32);
    const a = await ev('__land.step'); await sleep(500); const a2 = await ev('__land.step');
    check('Space pauses', a === a2, [a, a2]);
    await key('s', 'KeyS', 83);
    check('S takes one step', (await ev('__land.step')) === a + 1);
    await key('ArrowRight', 'ArrowRight', 39);
    check('Right turns the wind 15 degrees', (await ev('document.getElementById("wind").value')) === '15');
    await key('k', 'KeyK', 75);
    check('K is left alone (it belongs to the Akashic Records)', (await ev('__land.step')) === a + 1);
    await key('r', 'KeyR', 82);
    check('R resets to step 0', (await ev('__land.step')) === 0);

    await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await go('?seed=7&pace=8'); await sleep(2500);
    const fit = await ev(`(()=>{const r=document.getElementById('panel').getBoundingClientRect(),h=document.querySelector('h1').getBoundingClientRect();
      const l=__land.rect();return {panel:[Math.round(r.left),Math.round(r.right),Math.round(r.top),Math.round(r.bottom)],title:Math.round(h.bottom),land:[Math.round(l.y),Math.round(l.y+l.s),Math.round(l.s)],w:innerWidth,h:innerHeight}})()`);
    check('390 px: the panel fits the window and clears the title', fit.panel[0] >= 0 && fit.panel[1] <= fit.w && fit.panel[3] <= fit.h && fit.panel[2] > fit.title, fit);
    check('390 px: the land sits between the title and the panel, at least 300 px wide', fit.land[0] >= fit.title && fit.land[1] <= fit.panel[2] && fit.land[2] >= 300, fit.land);
    await shot('land-2-390px');
    await c.send('Emulation.clearDeviceMetricsOverride');

    check('no console errors or exceptions', errors.length === 0, errors.slice(0, 3));
  } catch (e) { check('the run finished', false, e.message); }
  p.stop();
  console.log(fails ? '\n' + fails + ' check(s) failed' : '\nall checks pass');
  setTimeout(() => process.exit(fails ? 1 : 0), 900);
})();
