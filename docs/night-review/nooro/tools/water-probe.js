// Chroma water probe: start each chroma event, hold it at a phase, screenshot it, read the liquid level.
//   node docs/night-review/nooro/tools/water-probe.js [phase ...]   (default .05 .4)
'use strict';
const path = require('path');
const { open } = require('../../../../nooro/records/verify.js');
const phases = process.argv.slice(2).map(Number); if (!phases.length) phases.push(.05, .4);
(async () => {
  const p = await open({ shots: path.join(__dirname, '..', 'shots', 'probe') });
  try {
    await p.c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await p.goto(); await p.sleep(2500);
    await p.key('h');
    for (const [key, k] of [['r', 'drift'], ['t', 'asc'], ['b', 'fulg'], ['s', 'sfall'], ['o', 'tide']]) {
      await p.key(key); await p.sleep(300);
      const has = await p.ev(`!!window.__nooro.CH.ev.find(e=>e.k==='${k}')`);
      if (!has) { console.log(k + ': not started'); continue; }
      // face the event: turn the view toward it
      await p.ev(`(()=>{const N=window.__nooro,e=N.CH.ev.find(e=>e.k==='${k}');window.__hold=e;return 1})()`);
      for (const ph of phases) {
        await p.ev(`(()=>{const e=window.__hold;e.age=e.dur*${ph};return 1})()`);
        await p.sleep(1200);
        const r = await p.ev(`(()=>{const N=window.__nooro,e=window.__hold;return {lq:+N.liqEnv(e).toFixed(3),age:+e.age.toFixed(1),err:document.getElementById('err').textContent,n:N.NCH,c:e.c.map(v=>Math.round(v))}})()`);
        await p.shot('water-' + k + '-' + ph);
        console.log(k + ' @' + ph + ' ' + JSON.stringify(r));
      }
      await p.ev(`window.__nooro.CH.ev.length=0;1`);
    }
    console.log('errors: ' + (p.errors.length ? p.errors.join(' | ') : 'none'));
  } finally { p.stop(); }
  setTimeout(() => process.exit(), 800);
})();
