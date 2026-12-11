// Chroma water, close up: pause the drift, put a drift (or tide) event 70 ahead of the camera, hold it at phases.
//   node docs/night-review/nooro/tools/water-near.js <r|o> [phase ...]   (+ NOORO_RM=1 for reduced motion)
'use strict';
const path = require('path');
const { open } = require('../../../../nooro/records/verify.js');
const key = process.argv[2] || 'r', k = key === 'o' ? 'tide' : 'drift';
const phases = process.argv.slice(3).map(Number); if (!phases.length) phases.push(.05, .2, .35, .5, .75, .95);
(async () => {
  const p = await open({ shots: path.join(__dirname, '..', 'shots', 'probe') });
  try {
    await p.c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    if (process.env.NOORO_RM) await p.c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await p.goto(); await p.sleep(2500);
    await p.key('h'); await p.key(' ');
    await p.key(key); await p.sleep(300);
    const ok = await p.ev(`(()=>{const N=window.__nooro,e=N.CH.ev.find(e=>e.k==='${k}');if(!e)return false;const c=N.cam;
      e.c=[c.p[0]+c.F[0]*70,c.p[2]+c.F[2]*70];window.__hold=e;return true})()`);
    if (!ok) { console.log(k + ': not started'); return; }
    for (const ph of phases) {
      await p.ev(`(()=>{const e=window.__hold;e.age=e.dur*${ph};return 1})()`);
      await p.sleep(900);
      const r = await p.ev(`(()=>{const N=window.__nooro,e=window.__hold;return {lq:+N.liqEnv(e).toFixed(3),ph:+(e.age/e.dur).toFixed(3),err:document.getElementById('err').textContent,n:N.NCH}})()`);
      await p.shot('near-' + k + (process.env.NOORO_RM ? '-rm' : '') + '-' + ph);
      console.log(k + ' @' + ph + ' ' + JSON.stringify(r));
    }
    console.log('errors: ' + (p.errors.length ? p.errors.join(' | ') : 'none'));
  } finally { p.stop(); }
  setTimeout(() => process.exit(), 800);
})();
