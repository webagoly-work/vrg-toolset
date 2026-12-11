// Probe 2: the realm's frame rate and world time while the Akashic Records stay open and are browsed, and after.
//   node docs/night-review/nooro/tools/realm-probe2.js [plain]   (plain: no clicking inside the records)
'use strict';
const path = require('path');
const { open } = require('../../../../nooro/records/verify.js');
const plain = process.argv.includes('plain');
(async () => {
  const p = await open({ shots: path.join(__dirname, '..', 'shots', 'probe') });
  try {
    await p.c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await p.goto();
    await p.ev(`window.__f=0;(function f(){window.__f++;requestAnimationFrame(f);})();1`);
    const t0 = Date.now();
    let lastF = 0, lastAt = Date.now();
    const sample = async label => {
      const s = await p.ev(`({f:window.__f,T:typeof T!=='undefined'?+T.toFixed(2):'?',mv:document.getElementById('mv').textContent,
        ak:!document.getElementById('ak').hidden,dv:document.getElementById('dv').textContent,uf:document.getElementById('ufv').textContent,
        filt:getComputedStyle(document.getElementById('c')).filter})`);
      const now = Date.now(), fps = ((s.f - lastF) * 1000 / (now - lastAt)).toFixed(1); lastF = s.f; lastAt = now;
      const b = await p.brightness();
      console.log(((now - t0) / 1000).toFixed(1).padStart(5) + 's ' + label.padEnd(12) + ' fps ' + fps.padStart(5) + ' bright ' + String(b).padStart(3) +
        ' T ' + s.T + ' | ' + s.mv + ' | ' + s.dv + ' | ' + s.uf + ' | ' + s.filt);
    };
    for (let i = 0; i < 3; i++) { await p.sleep(1000); await sample('idle'); }
    await p.key('k');
    const tabs = ['chron', 'ideas', 'write', 'code', 'data', 'write', 'code'];
    for (let i = 0; i < 12; i++) {
      if (!plain) await p.click(`#akTabs [data-t="${tabs[i % tabs.length]}"]`);
      await p.sleep(800); await sample('open');
    }
    await p.key('Escape');
    for (let i = 0; i < 12; i++) { await p.sleep(1000); await sample('closed'); }
    await p.shot('probe2-end' + (plain ? '-plain' : ''));
    console.log('errors:', p.errors);
  } finally { p.stop(); setTimeout(() => process.exit(), 1200); }
})();
