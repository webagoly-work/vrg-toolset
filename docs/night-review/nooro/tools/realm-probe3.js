// Probe 3: some launches start with a black realm. Launch a fresh browser N times and record the start.
//   node docs/night-review/nooro/tools/realm-probe3.js [N]
'use strict';
const path = require('path');
const { open } = require('../../../../nooro/records/verify.js');
const N = +process.argv[2] || 6;
(async () => {
  for (let run = 1; run <= N; run++) {
    const p = await open({ shots: path.join(__dirname, '..', 'shots', 'probe') });
    try {
      await p.c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
      await p.goto();
      await p.ev(`window.__f=0;(function f(){window.__f++;requestAnimationFrame(f);})();1`);
      await p.sleep(3000);
      const s = await p.ev(`(()=>{const c=document.getElementById('c'),g=c.getContext('webgl2');
        return {f:window.__f,mv:document.getElementById('mv').textContent,gv:document.getElementById('gv').textContent,tv:document.getElementById('tv').textContent,
        cw:c.width,ch:c.height,css:c.clientWidth+'x'+c.clientHeight,dbw:g.drawingBufferWidth,dbh:g.drawingBufferHeight,lost:g.isContextLost(),
        renderer:(()=>{const e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'?'})(),
        err:document.getElementById('err').textContent,dpr:devicePixelRatio,vis:document.visibilityState,hasFocus:document.hasFocus()}})()`);
      const b = await p.brightness();
      console.log('run ' + run + ': bright ' + b + ' ' + JSON.stringify(s) + (p.errors.length ? ' errors ' + p.errors : '') + ' ' + p.events.join('; '));
      if (b < 30) await p.shot('probe3-black-' + run);
    } finally { p.stop(); }
    await p.sleep(1500);
  }
  setTimeout(() => process.exit(), 500);
})();
