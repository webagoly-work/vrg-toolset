// Probe 4: is the first requestAnimationFrame timestamp older than a performance.now() taken before the request?
// (the realm's frame() takes dt = now - last, with last = performance.now() when the script ran)
//   node docs/night-review/nooro/tools/raf-probe.js
'use strict';
const path = require('path');
const { open } = require('../../../../nooro/records/verify.js');
(async () => {
  const p = await open({ shots: path.join(__dirname, '..', 'shots', 'probe') });
  try {
    await p.c.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__raf=[];const R=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=cb=>{const asked=performance.now();return R(ts=>{if(window.__raf.length<4)window.__raf.push({asked:+asked.toFixed(1),ts:+ts.toFixed(1),ran:+performance.now().toFixed(1)});cb(ts);});};` });
    await p.c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await p.goto(); await p.sleep(2500);
    console.log(JSON.stringify(await p.ev('window.__raf')), '| bright', await p.brightness(), '|', await p.ev(`document.getElementById('mv').textContent+' · '+document.getElementById('gv').textContent`));
  } finally { p.stop(); setTimeout(() => process.exit(), 1200); }
})();
