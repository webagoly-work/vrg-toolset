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
import { panelOf } from '../src/modules/director.js';
import { SCENES } from '../src/modules/scenes.js';
import { newLook } from '../src/modules/look.js';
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
const mid = await p.evaluate(() => ({ morph: !!window.KK.ST.morph, card: !!window.KK.stage.card, u: window.KK.stage.u, said: document.getElementById('say').textContent }));
ok(mid.card && mid.u > 0 && mid.u < 1, 'the change is worked out on the graphics card (it is ' + Math.round(mid.u * 100) + '% of the way)');
ok(mid.morph && mid.said.includes('Ball → House'), 'half way it says where it is going: ' + mid.said.split(' · ')[0]);
await shot(p, 'morph');
await p.waitForFunction(() => !window.KK.ST.morph, null, { timeout: 15000 });
const end = await p.evaluate(() => ({ scene: window.KK.ST.scene, same: window.KK.stage.cloud === window.KK.sceneCloud('house') && !window.KK.stage.card, pressed: document.querySelector('#scenes button[aria-pressed="true"]').textContent }));
ok(end.scene === 'house' && end.same && end.pressed === 'House', 'after two beats it is the house, and the button says so');
await shot(p, 'house');
await p.click('#glow');
await p.click('#shimmer');
L = await lit(p);
ok(L.count > 2000 && (await p.getAttribute('#glow', 'aria-pressed')) === 'true', 'as light, shimmering, it still draws');
await shot(p, 'house-light');
await p.click('#glow');

// ---- the card against the processor: the same change, the same moment, the same picture
const same = await p.evaluate(() => {
  const { stage, sceneCloud, plan, gl } = window.KK,
    M = plan(sceneCloud('house'), sceneCloud('ring'), { seed: 5, noise: 0.4, stagger: 1 }),
    card = M.card(),
    w = stage.w, h = stage.h,
    grab = () => { stage.draw(0); const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; },
    out = [];
  for (const u of [0, 0.2, 0.5, 0.8, 1]) {
    stage.setCloud(M.at(u, ['Cd', 'size']));
    const a = grab();
    stage.setMorph(card);
    stage.setMorphU(u);
    const b = grab();
    let lit = 0, off = 0;
    for (let i = 0; i < w * h * 4; i += 4) {
      if (a[i] > 110 || b[i] > 110) lit++;
      if (Math.abs(a[i] - b[i]) > 24 || Math.abs(a[i + 1] - b[i + 1]) > 24 || Math.abs(a[i + 2] - b[i + 2]) > 24) off++;
    }
    out.push({ u, lit, off });
  }
  // and the two ends are the two scenes
  stage.setCloud(sceneCloud('house'));
  return out;
});
const worstOff = Math.max(...same.map((x) => x.off / x.lit));
ok(same.every((x) => x.lit > 2000) && worstOff < 0.02, 'at five moments the card draws what the processor works out (' + (worstOff * 100).toFixed(2) + '% of the lit pixels differ at most)');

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

// ---- the reference way: the same page with the change worked out on the processor every frame
p = await open({ width: 800, height: 600 }, 'scene=ball&n=20000&turn=0&morph=cpu');
await p.evaluate(() => { window.KK.ST.beats = 2; window.KK.become('slab'); });
await p.waitForTimeout(400);
const ref = await p.evaluate(() => ({ card: !!window.KK.stage.card, moving: window.KK.stage.cloud !== window.KK.sceneCloud('ball') && !!window.KK.ST.morph }));
await p.waitForFunction(() => !window.KK.ST.morph, null, { timeout: 15000 });
ok(!ref.card && ref.moving && (await p.evaluate(() => window.KK.ST.scene === 'slab' && window.KK.stage.cloud === window.KK.sceneCloud('slab'))), 'with #morph=cpu the processor works the change out, and it ends as the slab');
// a change begun half way through another starts from where the points are
p = await open({ width: 800, height: 600 }, 'scene=ball&n=20000&turn=0');
const turnBack = await p.evaluate(async () => {
  const { ST, become, cloudNow, stage } = window.KK;
  ST.beats = 4;
  become('house');
  await new Promise((r) => setTimeout(r, 900));
  const t = performance.now(), real = performance.now;
  performance.now = () => t; // the clock held still, so "now" is one moment for both
  const before = cloudNow(['Cd', 'size']).columns.P.data.slice(0, 3000);
  become('ring');
  performance.now = real;
  const after = stage.card.a.columns.P.data, M = ST.morph.M;
  // every point the new change starts from is a point of the old change at that moment
  const have = new Set();
  for (let i = 0; i < before.length; i += 3) have.add(before[i] + ',' + before[i + 1] + ',' + before[i + 2]);
  let found = 0;
  for (let i = 0; i < after.length && have.size; i += 3) if (have.delete(after[i] + ',' + after[i + 1] + ',' + after[i + 2])) found++;
  return { found, to: ST.morph.to, n: M.n };
});
ok(turnBack.to === 'ring' && turnBack.found === 1000, 'a change begun half way through another starts from exactly where the points are (' + turnBack.found + ' of 1000 found)');
await p.context().close();

// ---- the panel: drawn from the schemas; every control is a patch; an invalid one changes nothing; all can be undone
p = await open({ width: 1200, height: 760 }, 'scene=house&n=20000&turn=0');
await p.click('#settings');
const drawn = await p.evaluate(() => ({ sections: document.querySelectorAll('#sections details').length, rows: document.querySelectorAll('#sections .row').length, title: document.getElementById('panelTitle').textContent,
  nodes: window.KK.sceneRecipe('house').nodes.length, undo: document.getElementById('undo').disabled }));
const want = panelOf({ recipe: SCENES.house(20000), look: newLook('sprites') });
ok(drawn.title === 'Settings · House' && drawn.sections === want.length && drawn.rows === want.reduce((n, x) => n + x.controls.length, 0) && drawn.rows > 40 && drawn.undo, 'the panel lists the look and every node that has settings: ' + drawn.sections + ' sections, ' + drawn.rows + ' controls');
const P0 = await p.evaluate(() => Array.from(window.KK.stage.cloud.columns.P.data.slice(0, 600)));
const drag = (id, places) => p.evaluate(([id, places]) => {
  const x = document.getElementById(id);
  for (const v of places) { x.value = v; x.dispatchEvent(new Event('input', { bubbles: true })); }
  x.dispatchEvent(new Event('change', { bubbles: true }));
}, [id, places]);
const before = await lit(p);
await drag('c-look-size', [600, 650, 700, 750]);
const big = await lit(p),
  look = await p.evaluate(() => ({ size: window.KK.stage.look.params.size, steps: window.KK.ST.hist.done.length, out: document.querySelector('#c-look-size + output').textContent }));
ok(look.size > 0.05 && big.count > before.count * 1.5 && look.out === String(look.size), 'dragging the look\'s size slider makes the points larger as it goes (' + before.count + ' to ' + big.count + ' lit pixels)');
ok(look.steps === 1, 'one drag is one step to undo');
await p.click('#sections details[data-key="roofT"] summary');
await p.fill('#c-roofT-move', '2');
await p.press('#c-roofT-move', 'Tab');
const moved = await p.evaluate(() => ({ move: window.KK.sceneRecipe('house').nodes.find((n) => n.id === 'roofT').params.move, ran: window.KK.ST.caches.house.ran, n: window.KK.stage.cloud.n }));
ok(moved.move[0] === 2 && !moved.ran.includes('walls') && !moved.ran.includes('roof') && moved.ran.includes('roofT') && moved.ran.includes('fit'), 'a number typed for the roof\'s move works out again only what is downstream of it: ' + moved.ran.join(' '));
await p.click('#sections details[data-key="wallsC"] summary');
await p.fill('#c-wallsC-by', 'warmth');
await p.press('#c-wallsC-by', 'Tab');
const refused = await p.evaluate(() => ({ by: window.KK.sceneRecipe('house').nodes.find((n) => n.id === 'wallsC').params.by, box: document.getElementById('c-wallsC-by').value, said: document.getElementById('say').textContent, steps: window.KK.ST.hist.done.length }));
ok(refused.by === 'P' && refused.box === 'P' && refused.said.includes('Not applied') && refused.steps === 2, 'a setting the scene cannot be worked out with is refused in words, and nothing changes');
await p.selectOption('#c-walls-shape', 'sphere').catch(async () => { await p.click('#sections details[data-key="walls"] summary'); await p.selectOption('#c-walls-shape', 'sphere'); });
ok((await p.evaluate(() => window.KK.sceneRecipe('house').nodes[0].params.shape)) === 'sphere', 'a choice is a patch too');
await p.click('#undo');
await p.click('#undo');
await p.keyboard.press('Control+z');
const undone = await p.evaluate((P0) => {
  const P = window.KK.stage.cloud.columns.P.data;
  return { same: P0.every((v, i) => v === P[i]), size: window.KK.stage.look.params.size, undo: document.getElementById('undo').disabled, redo: document.getElementById('redo').disabled, out: document.querySelector('#c-look-size + output').textContent };
}, P0);
ok(undone.same && undone.size === undefined && undone.undo && !undone.redo && undone.out === '0.01', 'three undos (two buttons, one Ctrl+Z) bring back the very same cloud and look, and the panel shows it');
await p.keyboard.press('Control+Shift+z');
ok((await p.evaluate(() => window.KK.stage.look.params.size)) === look.size, 'Ctrl+Shift+Z redoes');
const room = await p.evaluate(() => { const r = document.getElementById('panel').getBoundingClientRect(); return [...document.querySelectorAll('#bar button'), document.getElementById('stage')].every((x) => x.getBoundingClientRect().right <= r.left + 1); });
ok(room, 'with the panel open the stage and every button of the bar keep clear of it');
await shot(p, 'panel');
// the look's buttons go the same way, so they can be undone too
await p.click('#glow');
await p.keyboard.press('Control+z');
ok((await p.getAttribute('#glow', 'aria-pressed')) === 'false', 'the Light button is a patch: Ctrl+Z takes it back');
// a setting that makes the scene move: the slab's jitter given a speed
await p.click('#scenes button[data-scene="slab"]');
await p.waitForFunction(() => !window.KK.ST.morph, null, { timeout: 15000 });
ok((await p.textContent('#panelTitle')) === 'Settings · Slab', 'the panel follows the scene');
await p.evaluate(() => { window.KK.doPatch({ target: 'recipe', node: 'j', param: 'amount', value: 0.2 }); window.KK.doPatch({ target: 'recipe', node: 'j', param: 'speed', value: 4 }); });
const f1 = await p.evaluate(() => Array.from(window.KK.stage.cloud.columns.P.data.slice(0, 30)));
await p.waitForTimeout(300);
const f2 = await p.evaluate(() => Array.from(window.KK.stage.cloud.columns.P.data.slice(0, 30)));
ok(f1.some((v, i) => v !== f2[i]), 'given a speed, the slab\'s jitter moves it from frame to frame');
await p.context().close();

// ---- a phone
p = await open({ width: 390, height: 844 }, 'scene=ring&n=20000');
L = await lit(p);
const fits = await p.evaluate(() => [...document.querySelectorAll('#bar button')].every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 36; }));
ok(L.count > 500 && fits, 'on a phone the ring is drawn and every button is on the screen, 36 px high or more');
await p.click('#settings');
L = await lit(p);
const sheet = await p.evaluate(() => { const r = document.getElementById('panel').getBoundingClientRect(), cv = document.getElementById('stage').getBoundingClientRect(), c = [...document.querySelectorAll('#panel .row input, #panel header button')].filter((x) => x.getBoundingClientRect().width > 0); return { in: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.top > 100 && cv.bottom <= r.top + 1, wide: c.every((x) => x.getBoundingClientRect().right <= innerWidth), n: c.length }; });
ok(sheet.in && sheet.wide && sheet.n > 5 && L.count > 300, 'on a phone the panel is a sheet at the bottom, inside the screen, and the stage with the whole cloud is above it');
await shot(p, 'phone-panel');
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
    t0 = performance.now();
    stage.setMorph(M.card());
    const hand = performance.now() - t0;
    let card = 0;
    for (let f = 1; f <= 10; f++) {
      t0 = performance.now();
      stage.setMorphU(f / 11);
      stage.draw(0);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      card += performance.now() - t0;
    }
    return { n: stage.count(), plan, calc: calc / 10, draw: draw / 10, hand, card: card / 10 };
  });
  console.log('     ' + t.n + ' points: plan ' + t.plan.toFixed(0) + ' ms once. A frame on the processor: arithmetic ' + t.calc.toFixed(1) + ' ms + upload and draw ' + t.draw.toFixed(1) + ' ms. On the card: hand over ' + t.hand.toFixed(0) + ' ms once, then ' + t.card.toFixed(1) + ' ms a frame (software rendering)');
  ok(t.n > count * 0.8, 'a change runs at ' + count + ' points');
  await p.context().close();
}
ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
console.log(bad ? bad + ' of ' + n + ' FAILED' : 'ALL PASS (' + n + ')');
process.exit(bad ? 1 : 0);
