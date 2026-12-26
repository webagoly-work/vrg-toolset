// node Kodkamra/test/browser.js : opens the built page in a headless browser (Playwright, when it is installed) and fails
// on any page error. It holds the page's glue to the stage's facts: something is drawn, the cloud's centre stays fixed
// under orbit, pick returns the point drawn under the pointer; and it walks a change of scene, an opened file, a phone.
// KK_SHOTS=<folder> keeps pictures. The frame times it prints are from software rendering: they compare counts, not machines.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { build } from '../build.js';
import { shapeCloud, writePly } from '../src/modules/sources.js';
let chromium;
try {
  chromium = createRequire(import.meta.url)('playwright').chromium;
} catch (e) {
  console.log('skipped: playwright is not installed');
  process.exit(0);
}
const HTML = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'kodkamra.html'),
  PAGE = 'file://' + HTML,
  SHOTS = process.env.KK_SHOTS || '';
let bad = 0,
  n = 0;
const ok = (c, m) => {
  n++;
  if (!c) bad++;
  console.log((c ? 'ok   ' : 'FAIL ') + m);
};
ok(fs.readFileSync(HTML, 'utf8') === build(), 'kodkamra.html is what the sources build');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }),
  errs = [];
const open = async (vp, hash) => {
  const c = await b.newContext({ viewport: vp }),
    p = await c.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(PAGE + '#' + hash);
  await p.waitForFunction(() => window.KK && window.KK.stage.cloud);
  return p;
};
const shot = async (p, name) => SHOTS && p.screenshot({ path: path.join(SHOTS, name + '.png') });
// the lit pixels of the cloud alone, drawn now: how many, and their middle, in canvas pixels
const lit = (p, cam) =>
  p.evaluate((cam) => {
    const { stage, gl } = window.KK;
    if (cam) stage.setCamera(cam);
    stage.draw(0);
    const w = stage.w, h = stage.h, px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let count = 0, sx = 0, sy = 0;
    for (let i = 0; i < w * h; i++)
      if (px[i * 4] > 110) { count++; sx += i % w; sy += h - 1 - Math.floor(i / w); } // the glass's lines are dimmer than this
    return { count, x: sx / count, y: sy / count, w, h };
  }, cam);

// ---- a desktop window, the ball: drawn, centred, and still centred from every side
let p = await open({ width: 1000, height: 700 }, 'scene=ball&n=20000&turn=0');
ok((await p.evaluate(() => window.KK.checkStage(window.KK.stage))) === '', 'the page\'s stage keeps the stage contract');
let L = await lit(p);
ok(L.count > 2000, 'the cloud is drawn: ' + L.count + ' lit pixels');
let worst = 0;
for (const cam of [{ yaw: 0, pitch: 0 }, { yaw: 2, pitch: 0.9 }, { yaw: -1.3, pitch: -1.2 }, { yaw: 4, pitch: 1.4 }]) {
  L = await lit(p, cam);
  worst = Math.max(worst, Math.hypot(L.x - L.w / 2, L.y - L.h / 2));
}
ok(worst < 4, 'the cloud\'s centre stays in the middle under orbit (off by at most ' + worst.toFixed(1) + ' px)');
const near = await lit(p, { yaw: 0, pitch: 0, dist: 3 }),
  far = await lit(p, { yaw: 0, pitch: 0, dist: 9 });
ok(near.count > far.count * 3, 'closer is larger: ' + near.count + ' against ' + far.count + ' lit pixels');
await p.evaluate(() => window.KK.stage.setCamera({ yaw: 0.6, pitch: 0.25, dist: 6 }));
// pick: a point on the near side, found by the page's own arithmetic, is what a real click there reads
const hit = await p.evaluate(() => {
  const { stage, projectPoint } = window.KK, env = stage.envOf(0), P = stage.cloud.columns.P.data, k = stage.w / document.getElementById('stage').clientWidth;
  let best = 0, bw = Infinity;
  for (let i = 0; i < stage.cloud.n; i++) { const q = projectPoint(env.vp, [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], stage.w, stage.h); if (q[2] < bw) { bw = q[2]; best = i; } }
  const q = projectPoint(env.vp, [P[best * 3], P[best * 3 + 1], P[best * 3 + 2]], stage.w, stage.h);
  return { i: best, x: q[0] / k, y: q[1] / k };
});
await p.mouse.click(hit.x, hit.y);
ok((await p.evaluate(() => window.KK.ST.picked)) === hit.i, 'a click on the nearest point reads that point');
await p.waitForFunction(() => document.getElementById('say').textContent.includes('point '));
await p.mouse.click(8, 300);
ok((await p.evaluate(() => window.KK.ST.picked)) === -1, 'a click on empty space reads none');
// a drag turns it; a click that moved is not a pick
const yaw0 = await p.evaluate(() => window.KK.stage.cam.yaw);
await p.mouse.move(500, 300);
await p.mouse.down();
await p.mouse.move(620, 330, { steps: 5 });
await p.mouse.up();
ok((await p.evaluate(() => window.KK.stage.cam.yaw)) < yaw0 - 0.5, 'a drag turns the camera');
await p.mouse.wheel(0, -600);
ok((await p.evaluate(() => window.KK.stage.cam.dist)) < 5, 'the wheel comes closer');

// ---- a change of scene, on beats
await p.click('#beats'); // 4 -> 8
await p.click('#beats'); // 8 -> 16
await p.click('#beats'); // 16 -> 2
ok((await p.textContent('#beats')) === '2 beats', 'the beats button goes round');
await p.click('#scenes button[data-scene="house"]');
await p.waitForTimeout(450);
const mid = await p.evaluate(() => ({ morph: !!window.KK.ST.morph, n: window.KK.stage.cloud.n, said: document.getElementById('say').textContent }));
ok(mid.morph && mid.said.includes('Ball → House'), 'half way it says where it is going: ' + mid.said.split(' · ')[0]);
await shot(p, 'morph');
await p.waitForFunction(() => !window.KK.ST.morph, null, { timeout: 15000 });
const end = await p.evaluate(() => ({ scene: window.KK.ST.scene, same: window.KK.stage.cloud === window.KK.sceneCloud('house'), pressed: document.querySelector('#scenes button[aria-pressed="true"]').textContent }));
ok(end.scene === 'house' && end.same && end.pressed === 'House', 'after two beats it is the house, and the button says so');
await shot(p, 'house');
await p.click('#glow');
await p.click('#shimmer');
L = await lit(p);
ok(L.count > 2000 && (await p.getAttribute('#glow', 'aria-pressed')) === 'true', 'as light, shimmering, it still draws');
await shot(p, 'house-light');
await p.click('#glow');

// ---- a file: opened, fitted to the glass, become; a file that is no cloud is refused in words
ok(await p.isDisabled('#scenes button[data-scene="loaded"]'), 'with no file, "Loaded file" cannot be chosen');
await p.setInputFiles('#file', { name: 'tube.ply', mimeType: 'application/octet-stream', buffer: Buffer.from(writePly({ ...shapeCloud({ shape: 'torus', n: 5000, size: [40, 12, 0] }), up: 'z' })) });
await p.waitForFunction(() => window.KK.ST.scene === 'loaded' && !window.KK.ST.morph, null, { timeout: 15000 });
const file = await p.evaluate(() => {
  const c = window.KK.stage.cloud, P = c.columns.P.data;
  let hi = 0;
  for (let i = 0; i < P.length; i++) hi = Math.max(hi, Math.abs(P[i]));
  return { n: c.n, units: c.units, hi, said: document.getElementById('say').textContent };
});
ok(file.n === 5000 && file.units === 'stage' && Math.abs(file.hi - 1) < 1e-3 && file.said.includes('tube.ply'), 'an opened PLY of 5 000 points is on the stage, fitted to the glass');
await p.setInputFiles('#file', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello there\n') });
await p.waitForFunction(() => document.getElementById('say').textContent.includes('Not opened'));
ok((await p.evaluate(() => window.KK.ST.scene)) === 'loaded', 'a file that is no cloud is refused and the stage keeps what it had');
await p.context().close();

// ---- a phone
p = await open({ width: 390, height: 844 }, 'scene=ring&n=20000');
L = await lit(p);
const fits = await p.evaluate(() => [...document.querySelectorAll('#bar button')].every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 36; }));
ok(L.count > 500 && fits, 'on a phone the ring is drawn and every button is on the screen, 36 px high or more');
await shot(p, 'phone');
await p.context().close();

// ---- the cost of a frame of a change (plan once; then per frame: the morph's arithmetic, the upload, the draw)
for (const count of [20000, 60000, 200000]) {
  p = await open({ width: 1000, height: 700 }, 'scene=house&turn=0&n=' + count);
  const t = await p.evaluate(() => {
    const { stage, sceneCloud, gl } = window.KK, px = new Uint8Array(4);
    let t0 = performance.now();
    const M = window.KK.plan(stage.cloud, sceneCloud('ring'));
    const plan = performance.now() - t0;
    let calc = 0, draw = 0;
    for (let f = 1; f <= 10; f++) {
      t0 = performance.now();
      const c = M.at(f / 11, ['Cd', 'size']);
      calc += performance.now() - t0;
      t0 = performance.now();
      stage.setCloud(c);
      stage.draw(0);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // waits for the drawing to be done
      draw += performance.now() - t0;
    }
    return { n: stage.cloud.n, plan, calc: calc / 10, draw: draw / 10 };
  });
  console.log('     ' + t.n + ' points: plan ' + t.plan.toFixed(0) + ' ms once; a frame: arithmetic ' + t.calc.toFixed(1) + ' ms, upload and draw ' + t.draw.toFixed(1) + ' ms (software rendering)');
  ok(t.n > count * 0.8, 'a change runs at ' + count + ' points');
  await p.context().close();
}
ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
console.log(bad ? bad + ' of ' + n + ' FAILED' : 'ALL PASS (' + n + ')');
process.exit(bad ? 1 : 0);
