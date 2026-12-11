// Probe: does the realm go dark, and after what? Samples brightness, the world clock and the dream state
// while idle, after D, after D again, and after opening and closing the Akashic Records.
//   node docs/night-review/nooro/tools/realm-probe.js
'use strict';
const path = require('path');
const { open } = require('../../../../nooro/records/verify.js');
(async () => {
  const p = await open({ shots: path.join(__dirname, '..', 'shots', 'probe') });
  try {
    await p.c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await p.goto();
    const t0 = Date.now();
    const sample = async label => {
      const s = await p.ev(`({mv:document.getElementById('mv').textContent,dv:document.getElementById('dv').textContent,
        dream:typeof dream!=='undefined'?{on:dream.on,D:+dream.D.toFixed(2),strain:+dream.strain.toFixed(2)}:null,
        T:typeof T!=='undefined'?+T.toFixed(1):null,lost:document.getElementById('c').getContext('webgl2').isContextLost(),
        off:document.getElementById('ui').classList.contains('off'),ui:getComputedStyle(document.getElementById('ui')).opacity})`);
      const b = await p.brightness();
      console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(5) + 's ' + label.padEnd(14) + ' bright ' + String(b).padStart(3) + ' ' + JSON.stringify(s));
    };
    for (let i = 0; i < 6; i++) { await sample('idle'); await p.sleep(1000); }
    await p.key('d'); for (let i = 0; i < 4; i++) { await sample('after D'); await p.sleep(1000); }
    await p.key('d'); for (let i = 0; i < 4; i++) { await sample('after D D'); await p.sleep(1000); }
    await p.key('h'); await p.sleep(1500); await sample('after H'); await p.key('h'); await p.sleep(1500); await sample('after H H');
    await p.key('k'); await p.sleep(1500); await sample('records open'); await p.key('Escape');
    for (let i = 0; i < 4; i++) { await sample('records shut'); await p.sleep(1000); }
    await p.shot('probe-end');
    console.log('errors:', p.errors);
  } finally { p.stop(); setTimeout(() => process.exit(), 1200); }
})();
