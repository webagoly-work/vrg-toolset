// The forms' own browser checks, run by nooro/materia/verify.js after the engine and the gallery.
// Each entry: async ({ ev, shot, sleep, go, key, click }, check) => {...}
'use strict';

// mean brightness (0-255) of the page's canvas, read by the page itself
const canvasBrightness = `(()=>{const c=document.getElementById('cv'),k=document.createElement('canvas');k.width=96;k.height=72;
  const x=k.getContext('2d');x.drawImage(c,0,0,96,72);const d=x.getImageData(0,0,96,72).data;let s=0;
  for(let j=0;j<d.length;j+=4)s+=.2126*d[j]+.7152*d[j+1]+.0722*d[j+2];return Math.round(s/(96*72));})()`;

module.exports = [
  // form 1: Hatszögmezők -> Kristályhegység
  async ({ ev, shot, sleep, go, key }, check) => {
    await go('hatszog/index.html?paused', '!!self.__hatszog && __hatszog.S && document.readyState === "complete"');
    check('hatszog: the page starts (WebGL2, its passes compile)', await ev('document.getElementById("msg").hidden'),
      await ev('document.getElementById("msg").textContent'));
    for (const kind of ['torus', 'klein', 'projective']) {
      const r = await ev(`__hatszog.parity(2500, 7, "${kind}")`);
      check(`hatszog: GPU = CPU after 2500 steps on ${kind}, nonlinear (float32, < 1e-3)`, r.maxDiff <= 1e-3 && r.maxAbs > 0.3, r);
    }
    // a run grows the hexagons and the crystal range
    await go('hatszog/index.html?paused&warm=6000&seed=3', '!!self.__hatszog && __hatszog.steps >= 6000');
    const info = await ev('__hatszog.info()');
    check('hatszog: after 6000 steps a hexagon lattice stands (many peaks, psi6 > 0.5)', info.peaks.count > 400 && info.peaks.psi6 > 0.5, info.peaks);
    check('hatszog: the lodestone drives part of the land over the Rosensweig threshold', info.census.overShare > 0.01 && info.census.max > 0.5, info.census);
    await sleep(200);
    await shot('materia-hatszog-2d');
    const b2 = await ev(canvasBrightness);
    check('hatszog: the 2D map draws (not black, not blank)', b2 > 25 && b2 < 230, b2);

    await ev('__hatszog.setView("3d")'); await sleep(300);
    const b3 = await ev(canvasBrightness);
    check('hatszog: the 3D range draws', b3 > 20 && b3 < 230, b3);
    await shot('materia-hatszog-3d');
    await key('C'); await sleep(400);
    const b4 = await ev(canvasBrightness);
    check('hatszog: the column view (instanced hexagonal prisms) draws', b4 > 15 && b4 < 230 && await ev('__hatszog.S.cols'), b4);
    await shot('materia-hatszog-oszlopok');
    await key('C'); await key('V');
    check('hatszog: keys C and V switch the columns and the view', await ev('!__hatszog.S.cols && __hatszog.S.view === "2d"'));
    await key('T');
    check('hatszog: key T moves to the next gluing (Klein)', await ev('__hatszog.S.kind === "klein"'));
    await key(' ');
    const s0 = await ev('__hatszog.steps'); await sleep(600);
    check('hatszog: Space runs it', (await ev('__hatszog.steps')) > s0);
    await key(' ');
    // fits a 390 px phone
    const fits = await ev(`(()=>{const f=document.createElement('iframe');f.style.cssText='width:390px;height:800px;position:fixed;left:0;top:0;border:0';
      f.src=location.href;document.body.appendChild(f);return new Promise(ok=>f.onload=()=>setTimeout(()=>{const d=f.contentDocument.documentElement;
      ok({scroll:d.scrollWidth,client:d.clientWidth});f.remove();},400));})()`);
    check('hatszog: fits 390 px without sideways scrolling', fits.scroll <= fits.client + 1, fits);
  }
];
