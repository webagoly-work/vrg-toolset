// The developer view in a real browser (headless Chromium through Playwright; skipped when Playwright is not there).
//   node browser.test.mjs [folder-for-screenshots]     (about a minute; exit 1 when a check fails)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, REPO } from './build.mjs';
import { serve } from './serve.mjs';
import { unzip } from './test-zip.mjs';
import { relay } from './test-relay.mjs';

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.log('skipped: Playwright is not installed here');
  process.exit(0);
}

let failed = 0;
const check = async (name, fn) => {
  try {
    await fn();
    console.log('ok    ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n').slice(0, 6).join('\n      '));
  }
};
const CODE = '314159';
const shots = process.argv[2];
const out = mkdtempSync(join(tmpdir(), 'devview-site-'));
const features = JSON.parse(readFileSync(new URL('./features.json', import.meta.url), 'utf8')).features;
const standIn = await relay(); // a relay with the Worker's rules, on this machine
build(out, CODE, { features, relay: standIn.url, ver: { v: 'dev-1', at: '2026-12-24', sha: 'aaaaaaa' } });
const site = await serve(out);
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: shots ? 2 : 1, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(e.message));
const outside = [];
page.on('request', (r) => !r.url().startsWith(site.url) && !r.url().startsWith('blob:') && !r.url().startsWith('data:') && outside.push(r.url()));
const type = async (digits) => {
  await page.click('#lock');
  await page.keyboard.type(digits, { delay: 20 });
};
const locked = () => page.evaluate(() => document.body.classList.contains('locked'));
// waits for something in the page while keeping a hand on it, so the idle lock (20 seconds in this test) stays away
const withHand = async (fn, arg, ms = 90000) => {
  const until = Date.now() + ms;
  for (let i = 0; Date.now() < until; i++) {
    await page.mouse.move(20 + (i % 9), 20);
    if (await page.evaluate(fn, arg)) return;
    await page.waitForTimeout(400);
  }
  const state = await page.evaluate(() => ({ locked: document.body.classList.contains('locked'), view3d: !!window.__view3d, frames: window.__view3d && window.__view3d.stats.frames, form: window.__view3d && window.__view3d.form })).catch((e) => String(e.message).slice(0, 80));
  throw new Error('waited too long for: ' + String(fn).slice(0, 80) + ' (the page: ' + JSON.stringify(state) + ', asked with ' + JSON.stringify(arg) + ')');
};
// the share of a part of the screen that is not black: the screenshot is read back, pixel by pixel, in the page
const brightShare = async (clip) => {
  const png = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (png) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + png;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 24) n += 1;
    return n / (d.length / 4);
  }, png);
};
const localStorage_seen = (kept) => JSON.parse(kept.slice(0, kept.indexOf('}{') + 1))['devview-seen'];

await page.goto(site.url + '?idle=20&poll=2&q=low');
await check('it opens as a void: black, no words, only the hex and six empty points', async () => {
  assert.equal(await locked(), true);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#lock')).backgroundColor), 'rgb(0, 0, 0)');
  assert.equal((await page.evaluate(() => document.body.innerText)).trim(), '');
  assert.equal(await page.locator('#mark .cell').count(), 6);
  assert.equal(await page.locator('#mark .cell.on').count(), 0);
  assert.equal(await page.evaluate(() => document.querySelector('#view').children.length), 0);
  // the picture itself: every corner pixel black
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 40, height: 40 } });
  assert.ok(png.length < 400, 'the corner of the lock screen is not plain');
});
await check('each digit lights one point and shows no number', async () => {
  await type('123');
  assert.equal(await page.locator('#mark .cell.on').count(), 3);
  assert.equal((await page.evaluate(() => document.body.innerText)).trim(), '');
  if (shots) await page.screenshot({ path: join(shots, 'devview-lock.png') });
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  assert.equal(await page.locator('#mark .cell.on').count(), 0);
});
await check('a wrong code opens nothing, turns the points red and makes the next try wait', async () => {
  await type('000000');
  await page.waitForSelector('#lock.no', { timeout: 20000 });
  assert.equal(await locked(), true);
  assert.equal(await page.evaluate(() => document.querySelector('#view').children.length), 0);
  await type(CODE); // too soon: inside the wait
  await page.waitForTimeout(300);
  assert.equal(await locked(), true);
  await page.waitForSelector('#lock:not(.wait)', { timeout: 5000 });
});
await check('the right code opens the view, with all six panels', async () => {
  await type(CODE);
  await page.waitForSelector('#view:not([hidden])', { timeout: 20000 });
  assert.equal(await locked(), false);
  assert.deepEqual(await page.$$eval('.panel', (p) => p.map((x) => x.id)), ['now', 'creations', 'window', 'experiments', 'history', 'terms']);
  assert.equal(await page.textContent('#build'), 'dev-1 · 2026-12-24 · aaaaaaa');
});
await check('every panel wears the Hex suit: the tokens, the chamfer, the capsule, the caps, the one live colour', async () => {
  await page.evaluate(() => document.fonts.ready);
  const s = await page.evaluate(() => {
    const cs = (sel) => getComputedStyle(document.querySelector(sel));
    return {
      bg: cs('body').backgroundColor,
      panels: [...document.querySelectorAll('.panel')].map((p) => [getComputedStyle(p).backgroundColor, getComputedStyle(p).clipPath.startsWith('polygon'), getComputedStyle(p).borderRadius]),
      button: [cs('#lockbtn').clipPath.startsWith('polygon'), cs('#lockbtn').textTransform, cs('#lockbtn').fontFamily],
      go: cs('#open-pet').backgroundColor,
      title: [cs('h1').textTransform, cs('h1').fontFamily],
      heads: [...document.querySelectorAll('.panel > h2')].map((h) => getComputedStyle(h).textTransform),
      data: cs('#build').fontFamily,
      live: cs('.live').color,
    };
  });
  // the vendored fonts must be there to load (a machine that has the real ones installed never asks for them)
  s.fontsLoaded = await page.evaluate(async () => {
    const got = [];
    for (const f of ['VK Barlow Condensed', 'VK JetBrains Mono', 'VK Inter']) if ((await document.fonts.load((f === 'VK Barlow Condensed' ? '600 ' : '') + '14px "' + f + '"', 'Aő')).length === 2) got.push(f);
    return got;
  });
  assert.equal(s.bg, 'rgb(4, 4, 5)');
  for (const p of s.panels) assert.deepEqual(p, ['rgb(11, 11, 13)', true, '0px']);
  assert.deepEqual(s.button.slice(0, 2), [true, 'uppercase']);
  assert.match(s.button[2], /Barlow Condensed/);
  assert.equal(s.go, 'rgb(126, 211, 223)');
  assert.equal(s.title[0], 'uppercase');
  assert.ok(s.heads.every((t) => t === 'uppercase'));
  assert.match(s.data, /JetBrains Mono/);
  assert.equal(s.live, 'rgb(126, 211, 223)');
  assert.deepEqual(s.fontsLoaded, ['VK Barlow Condensed', 'VK JetBrains Mono', 'VK Inter'], 'a vendored font did not load');
});
await check('Now lists every feature; the filter narrows it', async () => {
  assert.equal(await page.locator('#features > li').count(), features.length);
  await page.click('#now button:has-text("Lab")');
  assert.equal(await page.locator('#features > li').count(), features.filter((f) => f.creation === 'lab').length);
  await page.click('#now button:has-text("All")');
});
await check('Terms shows the whole list and finds by word', async () => {
  const all = await page.locator('#termlist > div').count();
  assert.ok(all >= 90);
  await page.fill('#terms input', 'lenia');
  assert.equal(await page.locator('#termlist > div').count(), 3);
  await page.fill('#terms input', '');
  assert.equal(await page.locator('#termlist > div').count(), all);
});
await check('the lab window runs the lab’s own modules: every world steps and draws; wound and cut answer', async () => {
  for (const world of ['spots', 'turning', 'taxed', 'trail']) {
    await page.click(`#window button[data-world="${world}"]`);
    await page.waitForFunction(() => Number(document.querySelector('#r-step').textContent) > 60, null, { timeout: 20000 });
    const lit = await page.evaluate(() => {
      const c = document.querySelector('#stage');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 60) n++;
      return n;
    });
    assert.ok(lit > 50, world + ' drew nothing');
    await page.click('#wound');
    assert.equal(await page.locator('#cut').isDisabled(), world === 'turning' || world === 'trail', world);
  }
  await page.click('#window button[data-world="taxed"]');
  await page.waitForFunction(() => Number(document.querySelector('#r-step').textContent) > 30);
  await page.click('#cut');
  assert.equal(await page.locator('#cut').isDisabled(), true);
  if (shots) {
    await page.click('#window button[data-world="spots"]');
    await page.waitForFunction(() => Number(document.querySelector('#r-step').textContent) > 2500, null, { timeout: 30000 });
    await page.mouse.move(5, 5);
    await page.screenshot({ path: join(shots, 'devview-open.png') });
  }
});
await check('the three downloads arrive whole: the pet, the lab, the duo', async () => {
  const get = async (id) => {
    await page.mouse.move(3, 3);
    const [d] = await Promise.all([page.waitForEvent('download'), page.click(id)]);
    return { name: d.suggestedFilename(), data: readFileSync(await d.path()) };
  };
  const pet = await get('#get-pet');
  assert.equal(pet.name, 'sand-pet.html');
  assert.deepEqual(pet.data, readFileSync(join(REPO, 'SandPet/sand-pet.html')));
  const lab = await get('#get-lab');
  assert.equal(lab.name, 'sand-pet-lab.zip');
  assert.ok(unzip(lab.data).some((e) => e.name === 'sand-pet-lab/x4/RESULTS.md'));
  const duo = await get('#get-duo');
  assert.equal(duo.name, 'sand-pet-duo.zip');
  const names = unzip(duo.data).map((e) => e.name);
  assert.ok(names.includes('sand-pet/sand-pet.html') && names.includes('sand-pet-lab/check.mjs'));
});
await check('Open shows the pet itself, running, and Close puts it away', async () => {
  await page.click('#open-pet');
  const frame = page.frameLocator('#petview iframe');
  await frame.locator('canvas').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  await page.mouse.move(8, 8);
  await page.click('#petview button');
  assert.equal(await page.locator('#petview').count(), 0);
});
await check('3D view: the grains whirl in and become the arctic fox; it draws the room alone in a black void, and closes with Escape', async () => {
  await page.mouse.move(9, 9);
  await page.click('#go3d');
  await withHand(() => window.__view3d && window.__view3d.stats.frames > 3);
  // it opens on the last of its own forms whirling in, and within seconds is the fox
  await withHand(() => window.__view3d && window.__view3d.form === 'Arctic fox');
  const v = await page.evaluate(() => ({ form: window.__view3d.form, q: window.__view3d.quality, live: window.__view3d.liveBed, plain: window.__view3d.plain, labels: getComputedStyle(document.querySelector('#view3d .labels')).display, read: document.querySelector('#v3-read').textContent }));
  assert.equal(v.form, 'Arctic fox');
  assert.equal(v.q, 'low');
  // the plain scene: the room alone. Nothing is drawn beyond the plexi, and the tiles' names are not shown
  assert.equal(v.plain, true);
  assert.equal(v.labels, 'none');
  const lit = await brightShare({ x: 200, y: 110, width: 480, height: 80 }); // left of the buttons, which wrap into rows at the top right
  assert.ok(lit < 0.002, 'above the room it is not a black void: ' + (lit * 100).toFixed(2) + '% of it is lit');
  assert.ok((await brightShare({ x: 340, y: 300, width: 600, height: 400 })) > 0.05, 'the room itself is not drawn');
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#view3d')).backgroundColor), 'rgb(0, 0, 0)');
  // the picture is not empty: the middle of the screen holds far more than a flat colour would
  const mid = await page.screenshot({ clip: { x: 440, y: 250, width: 400, height: 400 } });
  assert.ok(mid.length > 25000, 'the middle of the 3D view looks empty (' + mid.length + ' bytes)');
  if (shots) await page.screenshot({ path: join(shots, 'devview-3d.png') });
  const before = await page.evaluate(() => window.__view3d.stats.frames);
  await page.mouse.move(700, 450);
  await page.mouse.down();
  await page.mouse.move(820, 430, { steps: 4 });
  await page.mouse.up();
  await page.click('#v3-q');
  assert.equal(await page.evaluate(() => window.__view3d.quality), 'mid');
  await page.evaluate(() => window.__view3d.setQuality('low')); // the solid fox is too slow for a software renderer to go on with
  await withHand((b) => window.__view3d && window.__view3d.stats.frames > b + 2, before);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#view3d').count(), 0);
  assert.equal(await page.evaluate(() => 'view3d' in window && window.__view3d !== undefined && document.querySelector('#view3d') !== null), false);
});
await check('3D view, the office: the fox walks its round inside the room, and comes to a stand', async () => {
  await page.mouse.move(9, 9);
  await page.click('#go3d');
  await withHand(() => window.__view3d && window.__view3d.stats.frames > 2);
  const walked = await page.evaluate(() => {
    const v = window.__view3d;
    v.hold(12); // its animal form, held
    v.setHost(false); // the plain animal: its round, without moods
    const seen = [];
    for (let i = 0; i < 40; i++) (v.stroll(2, false), seen.push(v.fox.pos));
    v.stroll(40, true); // with its rests
    return { seen, rested: v.fox };
  });
  const xs = walked.seen.map((p) => p[0]), zs = walked.seen.map((p) => p[2]);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 2.5 && Math.max(...zs) - Math.min(...zs) > 1.2, 'it does not go round the room');
  assert.ok(walked.seen.every((p) => Math.abs(p[0]) < 2.45 && Math.abs(p[2]) < 1.5 && p[1] === -0.8), 'it left the room or the floor');
  assert.ok(Math.min(...xs.map((x) => 2.45 - Math.abs(x))) < 0.75, 'it never comes near the glass, so the plexi would never show');
});
await check('3D view, the tablet: T or a swipe up brings two wheels; dragging a wheel changes the animal; Escape puts the tablet down first', async () => {
  const v = () => page.evaluate(() => ({ open: window.__view3d.tablet, traits: window.__view3d.traits, y: document.querySelector('#v3-tab').getBoundingClientRect().top, h: innerHeight }));
  let st = await v();
  assert.equal(st.open, false);
  assert.ok(st.h - st.y < 40, 'the tablet is not tucked away under the edge');
  assert.equal(Object.keys(st.traits).length, 12);
  assert.ok(Object.values(st.traits).every((x) => x === 10));
  // the swipe: take the grip and move it up
  const grip = await page.locator('#v3-grip').boundingBox();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2, grip.y - 160, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(700);
  st = await v();
  assert.equal(st.open, true);
  assert.ok(st.h - st.y > 300, 'the tablet did not come up');
  assert.equal(await page.locator('#v3-pane svg').count(), 2);
  assert.equal(await page.locator('#v3-pane .wh-dot').count(), 12);
  const glass = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('#v3-pane')); return c.backdropFilter || c.webkitBackdropFilter; });
  assert.match(glass, /blur/);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.wh-shape')).stroke), 'rgb(126, 211, 223)');
  // drag the Pace point (the movement wheel's top axis) out to the rim: the fox then covers more floor in the same time
  const far = async () => page.evaluate(() => { const w = window.__view3d; w.hold(12); const a = w.fox.pos; w.stroll(4, false); const b = w.fox.pos; return Math.hypot(b[0] - a[0], b[2] - a[2]); });
  const slow = await far();
  const dot = await page.locator('#v3-w2 .wh-dot[data-key="pace"]').boundingBox();
  await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
  await page.mouse.down();
  await page.mouse.move(dot.x + dot.width / 2, dot.y - 200, { steps: 4 });
  await page.mouse.up();
  st = await v();
  assert.equal(st.traits.pace, 20);
  assert.match(await page.textContent('#v3-trait'), /Pace/);
  assert.ok((await far()) > slow * 1.4, 'a faster pace did not make it faster');
  // the keys: a focused point moves with the arrows
  await page.focus('#v3-w1 .wh-dot[data-key="calm"]');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  assert.equal((await v()).traits.calm, 8);
  await page.click('#v3-made');
  assert.ok(Object.values((await v()).traits).every((x) => x === 10));
  if (shots) await page.screenshot({ path: join(shots, 'devview-3d-tablet.png') });
  await page.keyboard.press('Escape');
  st = await v();
  assert.equal(st.open, false);
  assert.equal(await page.locator('#view3d').count(), 1, 'Escape closed the whole view, not only the tablet');
});
await check('3D view, the hand: an open hand calls the fox over, a grip takes it up, letting go sets it down, a circling finger turns it; the away view puts the hand before the eye', async () => {
  const S = createRequire(import.meta.url)('../../../Mobile/gesture/synth.js'); // our own synthetic hands (Kézjel)
  const at = (o, x, y) => {
    const h = S.hand(o), c = [0, 5, 9, 13, 17].reduce((a, i) => [a[0] + h.image[i][0] / 5, a[1] + h.image[i][1] / 5], [0, 0]);
    return { pts: h.image.map((q) => [q[0] - c[0] + x, q[1] - c[1] + y, q[2]]), world: h.world, aspect: 4 / 3, mirrored: true };
  };
  const fist = { curl: [85, 85, 85, 85], thumb: 'tucked', pitch: 60 };
  await page.evaluate(() => window.__view3d.setHost(false)); // first the plain animal: what a hand does to it, without moods
  const run = (h, sec) => page.evaluate(([h, sec]) => { const v = window.__view3d; v.hold(12); v.setHand(h); v.stroll(sec, false); return { fox: v.fox, hand: v.hand }; }, [h, sec]);
  let st = await run(at({ pitch: 60 }, 0.72, 0.62), 16);
  assert.ok(st.hand.on > 0.9 && st.hand.open && !st.hand.hold);
  const gap = Math.hypot(st.fox.pos[0] - st.hand.palm[0], st.fox.pos[2] - st.hand.palm[2]);
  assert.ok(gap < 0.8, 'the fox did not come to the open hand (it stands ' + gap.toFixed(2) + ' away)');
  assert.ok(st.fox.move < 0.1 && !st.fox.held, 'it does not stand by the hand');
  st = await run(at(fist, 0.72, 0.62), 1.5);
  assert.ok(st.hand.hold && st.fox.held, 'a grip beside it did not take it up');
  st = await run(at(fist, 0.5, 0.25), 2);
  assert.ok(st.fox.lift > 0.4, 'held, it did not rise with the hand');
  assert.ok(Math.hypot(st.fox.pos[0] - st.hand.palm[0], st.fox.pos[2] - st.hand.palm[2]) < 0.1, 'held, it did not go where the hand went');
  if (shots) (await withHand((b) => window.__view3d.stats.frames > b + 1, await page.evaluate(() => window.__view3d.stats.frames)), await page.screenshot({ path: join(shots, 'devview-3d-hand.png') }));
  st = await run(null, 5);
  assert.ok(!st.fox.held && st.fox.lift === 0 && st.hand.on < 0.05, 'let go, it did not come down');
  // a far grip does not take it
  st = await run(at(fist, 0.1, 0.2), 1.5);
  assert.ok(!st.fox.held, 'a grip at the other end of the room took it up');
  await run(null, 5);
  // one finger out, going round: it turns the same way round, and the other way for the other way
  const turned = (dir) => page.evaluate(([c, dir]) => {
    const v = window.__view3d, h0 = v.fox.heading;
    v.stroll(4, false, (t) => v.setHand({ ...c, pts: c.pts.map((q) => [q[0] + 0.07 * Math.cos(dir * t * 6), q[1] + 0.07 * Math.sin(dir * t * 6), q[2]]) }, t));
    const out = v.fox.heading - h0;
    v.setHand(null); v.stroll(5, false);
    return out;
  }, [at({ ...S.POSES.pistol, pitch: 60 }, 0.5, 0.6), dir]);
  const one = await turned(1), other = await turned(-1);
  assert.ok(Math.abs(one) > 2 && Math.abs(other) > 2 && Math.sign(one) !== Math.sign(other), `a circling finger did not turn it both ways (${one.toFixed(2)}, ${other.toFixed(2)})`);
  // the away view: first person. The eye comes down to the animal's height just outside the glass, and the hand
  // stands in front of the eye, where it is in the picture; pushed toward its camera, it goes deeper into the room
  const raised = (z) => { const h = S.hand({ pitch: 55, pos: [0, 0.05, z] }), c = [0, 5, 9, 13, 17].reduce((a, i) => [a[0] + h.image[i][0] / 5, a[1] + h.image[i][1] / 5], [0, 0]);
    return { pts: h.image.map((q) => [c[0] - q[0] + 0.5, c[1] - q[1] + 0.55, q[2]]), world: h.world, aspect: 4 / 3, mirrored: true }; }; // turned half round: fingers up
  const high = await page.evaluate(() => window.__view3d.eye);
  await page.keyboard.press('f');
  assert.equal(await page.evaluate(() => window.__view3d.away), true);
  assert.equal(await page.getAttribute('#v3-away', 'aria-pressed'), 'true');
  await withHand((y) => window.__view3d.eye[1] < y - 1 && window.__view3d.eye[1] < 0.2, high[1], 60000);
  await withHand((b) => window.__view3d.stats.frames > b + 30, await page.evaluate(() => window.__view3d.stats.frames), 60000); // the camera settles
  const reach = (h) => page.evaluate((h) => {
    const v = window.__view3d; v.setHand(null); v.setHand(h);
    const e = v.eye, p = v.hand.palm, pts = v.hand.pts, to = [-e[0], 0, -e[2]], n = Math.hypot(to[0], to[2]);
    return { ahead: ((p[0] - e[0]) * to[0] + (p[2] - e[2]) * to[2]) / n, tipUp: pts[12 * 3 + 1] - pts[1], below: e[1] - p[1] };
  }, h);
  const shallow = await reach(raised(0.6)), deep = await reach(raised(0.28));
  assert.ok(shallow.ahead > 0.6 && shallow.ahead < 2.6, 'the hand is not in front of the eye (' + shallow.ahead.toFixed(2) + ')');
  assert.ok(deep.ahead > shallow.ahead + 1, 'a hand pushed toward its camera did not go deeper in');
  assert.ok(shallow.tipUp > 0.2, 'a raised hand does not stand fingers up');
  if (shots) (await page.evaluate((h) => window.__view3d.setHand(h), raised(0.4)), await withHand((b) => window.__view3d.stats.frames > b + 2, await page.evaluate(() => window.__view3d.stats.frames)), await page.screenshot({ path: join(shots, 'devview-3d-away.png') }));
  await page.evaluate(() => window.__view3d.setHand(null));
  await page.click('#v3-away');
  assert.equal(await page.evaluate(() => window.__view3d.away), false);
  await withHand((y) => window.__view3d.eye[1] > y - 0.6, high[1], 60000);
  // the learning mode: a recorded movement is kept (sealed), shown, played on the fox, and teaches its timing
  const P = await import('./src/patterns.js');
  const take = (fn, sec) => { const r = P.recorder(), h0 = S.hand({ pitch: 55 }); for (let i = 0; i <= sec * 30; i++) { const [dx, dy] = fn(i / 30, sec); r.add((i * 1000) / 30, { pts: h0.image.map((q) => [q[0] + dx, q[1] + dy, q[2]]), world: h0.world }); } return r.finish('2026-12-24T10:00:00Z'); };
  const ease = (u) => u * u * (3 - 2 * u);
  await page.keyboard.press('l');
  assert.equal(await page.isVisible('#v3-moves'), true);
  await page.click('#mv-rec'); // no camera: it says what to do, and records nothing
  assert.match(await page.textContent('#v3-moves .mv-said'), /Hand on first/);
  const kept = await page.evaluate(async ([circle, stroke]) => {
    const L = window.__view3d.learning;
    await L.clear();
    await L.add(circle); await L.add(stroke);
    let bad = ''; try { await L.add({ format: 'something-else', version: 1, frames: [] }); } catch (e) { bad = e.message; }
    return { moves: L.moves().map((m) => [m.name, m.pattern.kind]), bad };
  }, [take((t) => [0.1 * Math.cos(4 * t), 0.1 * Math.sin(4 * t)], 3), take((t, s) => [-0.15 + 0.3 * ease(t / s), 0], 1.6)]);
  assert.deepEqual(kept.moves, [['Circle 1', 'circle'], ['Stroke 1', 'stroke']]);
  assert.match(kept.bad, /not a vrg-hand-recording/);
  assert.equal(await page.locator('#v3-moves .mv-list li').count(), 2);
  assert.match(await page.textContent('#v3-moves .mv-taught'), /2 kept.*A start takes/);
  // in the browser's store it is ciphertext: no word of the recording can be read there
  const stored = await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('sandpet-devview', 1); r.onsuccess = () => { const q = r.result.transaction('moves').objectStore('moves').getAll(); q.onsuccess = () => ok(q.result.map((row) => ({ keys: Object.keys(row).sort().join(), plain: new TextDecoder().decode(row.body).includes('vrg-hand'), size: row.body.byteLength }))); }; }));
  assert.equal(stored.length, 2);
  assert.ok(stored.every((r) => r.keys === 'body,id,iv' && !r.plain && r.size > 2000), 'a kept movement can be read in the store');
  // "Move like this": the fox walks the circle, round the place it stood
  const walked = await page.evaluate(() => {
    const v = window.__view3d; v.hold(12); v.setHand(null); v.stroll(3, false);
    document.querySelector('#v3-moves .mv-list li .mv-like').click();
    const like = v.like, seen = [];
    for (let i = 0; i < 60; i++) (v.stroll(0.25, false), seen.push([v.fox.pos[0], v.fox.pos[2], !!v.like]));
    return { like, seen };
  });
  assert.ok(walked.like && walked.like.floor.length === 48, 'the pattern was not laid on the floor');
  const cx = walked.like.floor.reduce((a, q) => a + q[0], 0) / 48, cz = walked.like.floor.reduce((a, q) => a + q[1], 0) / 48;
  let swept = 0;
  const during = walked.seen.filter((q) => q[2]);
  for (let i = 1; i < during.length; i++) { let d = Math.atan2(during[i][1] - cz, during[i][0] - cx) - Math.atan2(during[i - 1][1] - cz, during[i - 1][0] - cx); d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; swept += d; }
  // it follows a little behind the point it is led by, so it is asked for most of a round, not all of one
  assert.ok(Math.abs(swept) > 2 * Math.PI * 0.7, 'told to move like the circle, it did not go round (' + swept.toFixed(2) + ')');
  assert.ok(during.every((q) => Math.hypot(q[0] - cx, q[1] - cz) < 1.4), 'it left the circle');
  assert.equal(walked.seen[walked.seen.length - 1][2], false, 'the movement never ended');
  // what the kept movements teach is used only when asked for
  assert.equal(await page.evaluate(() => window.__view3d.learned), null);
  await page.check('#mv-use');
  const taught = await page.evaluate(() => window.__view3d.learned);
  assert.ok(taught && taught.count === 2 && taught.rise > 0.05 && taught.rise < 1.5);
  await page.uncheck('#mv-use');
  // the pack: one file with both, which the page takes back in
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#mv-get')]);
  const packed = JSON.parse(readFileSync(await dl.path(), 'utf8'));
  assert.equal(packed.format, 'vrg-movement-patterns');
  assert.equal(packed.version, 1);
  assert.equal(packed.moves.length, 2);
  assert.equal(packed.moves[0].recording.format, 'vrg-hand-recording');
  await page.setInputFiles('#mv-file', { name: 'pack.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(packed)) });
  await withHand(() => document.querySelectorAll('#v3-moves .mv-list li').length === 4, null, 30000);
  await page.setInputFiles('#mv-file', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"vrg-devview-data","version":1}') });
  await withHand(() => /Not taken: neither/.test(document.querySelector('#v3-moves .mv-said').textContent), null, 30000);
  await page.click('#v3-moves .mv-list li:last-child .mv-drop');
  await page.click('#v3-moves .mv-list li:last-child .mv-drop');
  assert.equal(await page.locator('#v3-moves .mv-list li').count(), 2);
  if (shots) await page.screenshot({ path: join(shots, 'devview-3d-learn.png') });
  await page.keyboard.press('l');
  assert.equal(await page.isVisible('#v3-moves'), false);
  // palm away: the hand in the room turned as its owner sees it. Pushed toward its camera it goes away from the viewer,
  // where without it it comes nearer
  const side = (palmAway) => page.evaluate(([h, palmAway]) => {
    const v = window.__view3d; v.setPalmAway(palmAway); v.setHand(null); v.setHand(h);
    const e = v.eye, p = v.hand.palm, n = Math.hypot(e[0], e[2]);
    return (p[0] * e[0] + p[2] * e[2]) / n; // how far toward the viewer's side of the room the palm stands
  }, [raised(0.28), palmAway]);
  const mirrorSide = await side(false), ownSide = await side(true);
  assert.ok(mirrorSide > 0.5 && ownSide < -0.5, `palm away did not turn the hand's depth round (${mirrorSide.toFixed(2)}, ${ownSide.toFixed(2)})`);
  assert.equal(await page.getAttribute('#v3-palm', 'aria-pressed'), 'true');
  await page.click('#v3-palm');
  assert.equal(await page.evaluate(() => window.__view3d.palmAway), false);
  // Kéz: the hand's own view. Its map stands in the middle of the screen wherever the hand is in the picture,
  // the room stops drawing meanwhile, and effects can be added
  await page.click('#v3-kez');
  assert.equal(await page.getAttribute('#v3-kez', 'aria-pressed'), 'true');
  assert.equal(await page.isVisible('#view3d .kez canvas'), true);
  const map = async (x, y) => { await page.evaluate(([h]) => window.__view3d.setHand(h), [{ ...raised(0.4), pts: raised(0.4).pts.map((q) => [q[0] + x, q[1] + y, q[2]]) }]); await page.waitForTimeout(250); return page.evaluate(() => window.__view3d.kez.state); };
  const left = await map(-0.25, -0.1), right = await map(0.2, 0.15);
  assert.ok(left.pts && right.pts && left.pts.length === 21);
  const palmMid = (st) => [0, 5, 9, 13, 17].reduce((a, i) => [a[0] + st.pts[i][0] / 5, a[1] + st.pts[i][1] / 5], [0, 0]);
  for (const st of [left, right]) assert.ok(Math.abs(palmMid(st)[0] - st.size[0] / 2) < 1 && Math.abs(palmMid(st)[1] - st.size[1] / 2) < 1, 'the hand’s map is not in the middle of the screen');
  assert.ok(Math.abs(left.pts[8][0] - right.pts[8][0]) < 1 && Math.abs(left.pts[8][1] - right.pts[8][1]) < 1, 'the map moved when the hand moved in the picture');
  assert.match(left.said, /open|half closed|pointing|grip|pinch/);
  const drawn = await page.screenshot({ clip: { x: left.size[0] / 2 - 150, y: left.size[1] / 2 - 150, width: 300, height: 300 } });
  assert.ok(drawn.length > 6000, 'nothing is drawn in the middle of the Kéz view (' + drawn.length + ' bytes)');
  const stood = await page.evaluate(() => window.__view3d.stats.frames);
  await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => window.__view3d.stats.frames), stood, 'the room went on drawing under the Kéz view');
  const fx = await page.evaluate(() => { const k = window.__view3d.kez; window.__kezFx = 0; const n = k.addEffect((g, s) => { window.__kezFx += 1; g.strokeRect(s.lay.pts[0][0] - 20, s.lay.pts[0][1] - 20, 40, 40); }); return [k.state.effects, n]; });
  assert.deepEqual(fx, [5, 5]);
  await map(0, 0);
  assert.ok(await page.evaluate(() => window.__kezFx) > 2, 'an added effect was not drawn');
  // the scan: without a camera the button says what it needs; a picture of a hand measured gives the second level
  assert.equal(await page.isDisabled('#kez-skin'), true);
  await page.click('#kez-scan');
  assert.match(await page.textContent('#view3d .kez-note'), /Turn Hand on first/);
  const { picture } = await import('./test-hand.mjs');
  const flat = S.hand({ pitch: 88, curl: [4, 4, 4, 4] });
  const scanned = await page.evaluate(([px, hand]) => {
    const k = window.__view3d.kez;
    let fistWhy = '';
    try { k.measure(new ImageData(new Uint8ClampedArray(px), 320, 240), { pts: hand.fist, world: hand.fistWorld, mirrored: true }); } catch (e) { fistWhy = e.message; }
    const doc = k.measure(new ImageData(new Uint8ClampedArray(px), 320, 240), { pts: hand.pts, world: hand.world, mirrored: true });
    const ok = k.setScan(doc);
    return { ok, fistWhy, format: doc.format, bones: Object.keys(doc.girth).length, border: doc.border.length, mid: Object.values(doc.girth).sort((a, b) => a - b)[7], skin: k.skin, scanned: k.state.scanned };
  }, [Array.from(picture(flat.image, 320, 240, 0.1, { noise: 5 })), { pts: flat.image, world: flat.world, fist: S.hand({ pitch: 88, curl: [85, 85, 85, 85], thumb: 'tucked' }).image, fistWorld: S.hand({ pitch: 88, curl: [85, 85, 85, 85], thumb: 'tucked' }).world }]);
  assert.match(scanned.fistWhy, /open/);
  assert.deepEqual([scanned.ok, scanned.format, scanned.bones, scanned.skin, scanned.scanned], [true, 'vrg-hand-scan', 15, true, true]);
  assert.ok(Math.abs(scanned.mid - 0.1) < 0.02 && scanned.border >= 24, 'the scan measured ' + scanned.mid);
  assert.equal(await page.getAttribute('#kez-skin', 'aria-pressed'), 'true');
  // with the skin on, more of the middle of the screen is drawn than with the nodes alone
  const mid = { x: left.size[0] / 2 - 170, y: left.size[1] / 2 - 220, width: 340, height: 400 };
  await map(0, 0);
  const withSkin = await brightShare(mid);
  await page.click('#kez-skin');
  await map(0, 0);
  const nodesOnly = await brightShare(mid);
  assert.ok(withSkin > nodesOnly * 1.3, `the skin adds nothing to the picture (${withSkin.toFixed(4)} against ${nodesOnly.toFixed(4)})`);
  await page.click('#kez-skin');
  // saved as a file; kept sealed in the browser; a broken file is refused
  const [got] = await Promise.all([page.waitForEvent('download'), page.click('#kez-save')]);
  const scanFile = JSON.parse(readFileSync(await got.path(), 'utf8'));
  assert.deepEqual([scanFile.format, scanFile.version, Object.keys(scanFile.girth).length], ['vrg-hand-scan', 1, 15]);
  await withHand(() => new Promise((ok) => { const r = indexedDB.open('sandpet-devview', 1); r.onsuccess = () => { const q = r.result.transaction('moves').objectStore('moves').get('scan-hand'); q.onsuccess = () => ok(!!q.result && !new TextDecoder().decode(q.result.body).includes('vrg-hand-scan')); }; }), null, 20000);
  await page.setInputFiles('#kez-file', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"vrg-hand-recording","version":1}') });
  await withHand(() => /Not taken: not a vrg-hand-scan/.test(document.querySelector('#view3d .kez-note').textContent), null, 20000);
  assert.equal(await page.evaluate(() => window.__view3d.kez.state.scanned), true, 'a refused file threw the scan away');
  // the scan from three sides: pressed, it waits for each side to be shown open and still, takes it, and merges them.
  // (No camera here: the camera's picture is stood in for by a made-up one of the side being shown.)
  const sides = [0, 180, 90].map((roll, n) => { const h = S.hand({ pitch: 88, curl: [4, 4, 4, 4], roll }); return { hand: { pts: h.image, world: h.world, aspect: 4 / 3, mirrored: true }, px: Array.from(picture(h.image, 320, 240, n === 2 ? 0.07 : 0.1, { noise: 5 })) }; });
  await page.evaluate((sides) => { window.__sides = sides.map((s) => ({ hand: s.hand, img: new ImageData(new Uint8ClampedArray(s.px), 320, 240) })); window.__side = 0; window.__view3d.kez.grab = () => window.__sides[window.__side].img; }, sides);
  await page.click('#kez-scan');
  assert.match(await page.textContent('#view3d .kez-note'), /Step 1 of 3/);
  assert.equal(await page.textContent('#kez-scan'), 'Finish scan');
  for (let n = 0; n < 3; n++) {
    // the wrong side shown does nothing; the right one, held still for a moment, is taken
    await page.evaluate((n) => { window.__side = n; }, n);
    await withHand((n) => { const v = window.__view3d, k = v.kez; window.__t = (window.__t || 5000) + 0.05; v.setHand(window.__sides[n].hand, window.__t); return !k.scanning || k.scanning.views.length > n; }, n, 30000);
    if (n < 2) assert.match(await page.textContent('#view3d .kez-note'), new RegExp('Step ' + (n + 2) + ' of 3'));
  }
  const multi = await page.evaluate(() => { const k = window.__view3d.kez, d = k.scan; return { scanning: k.scanning, version: d.version, sides: k.state.sides.sort().join(), width: d.girth[5], thick: d.thick[5], measured: d.measured, agree: d.agree, note: k.state.note, skin: k.skin }; });
  assert.equal(multi.scanning, null);
  assert.deepEqual([multi.version, multi.sides, multi.measured.width, multi.measured.thickness, multi.skin], [2, 'a,b,edge', true, true, true]);
  assert.ok(Math.abs(multi.width - 0.1) < 0.02 && Math.abs(multi.thick - 0.07) < 0.02 && multi.agree < 0.03, `three sides gave width ${multi.width}, thickness ${multi.thick}`);
  assert.match(multi.note, /Scanned from 3 sides/);
  assert.equal(await page.textContent('#kez-scan'), 'Scan hand');
  // the skin is an oval tube: the same hand turned edge-on is drawn thinner
  const drawnAt = async (n) => { for (let i = 0; i < 6; i++) { await page.evaluate((n) => { window.__t += 0.05; window.__view3d.setHand(window.__sides[n].hand, window.__t); }, n); await page.waitForTimeout(60); } return brightShare({ x: left.size[0] / 2 - 200, y: left.size[1] / 2 - 260, width: 400, height: 480 }); };
  const flatDrawn = await drawnAt(0), edgeDrawn = await drawnAt(2);
  assert.ok(edgeDrawn < flatDrawn * 0.8, `edge-on it is not drawn thinner (${edgeDrawn.toFixed(4)} against ${flatDrawn.toFixed(4)})`);
  if (shots) await page.screenshot({ path: join(shots, 'devview-3d-kez.png') });
  await page.evaluate(() => window.__view3d.setHand(null));
  await page.waitForTimeout(900);
  assert.match(await page.evaluate(() => window.__view3d.kez.state.said), /No hand/);
  await page.keyboard.press('k');
  assert.equal(await page.evaluate(() => window.__view3d.kez.on), false);
  await withHand((b) => window.__view3d.stats.frames > b + 2, stood, 60000); // the room draws again
  // the Hand button with no camera to be had: it says so, stays off, and nothing breaks
  await page.click('#v3-hand');
  await withHand(() => document.querySelector('#v3-hand').getAttribute('aria-pressed') === 'false' && document.querySelector('#v3-camsaid').textContent.length > 5, null, 30000);
  assert.match(await page.textContent('#v3-camsaid'), /camera|hand tracking/i);
  assert.equal(await page.evaluate(() => window.__view3d.hand.camera), false);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#view3d').count(), 0);
});
await check('3D view, the host: the fox runs on its compiled model: tired it sleeps and wakes, wary it keeps away, trusting it comes; the tablet shows it', async () => {
  const S = createRequire(import.meta.url)('../../../Mobile/gesture/synth.js');
  const h0 = S.hand({ pitch: 60 }), c = [0, 5, 9, 13, 17].reduce((a, i) => [a[0] + h0.image[i][0] / 5, a[1] + h0.image[i][1] / 5], [0, 0]);
  const open = { pts: h0.image.map((q) => [q[0] - c[0] + 0.72, q[1] - c[1] + 0.62, q[2]]), world: h0.world, aspect: 4 / 3, mirrored: true };
  await page.mouse.move(9, 9);
  await page.click('#go3d');
  await withHand(() => window.__view3d && window.__view3d.stats.frames > 2);
  const go = (drives, hand, sec) => page.evaluate(([drives, hand, sec]) => {
    const v = window.__view3d; v.hold(12); v.setHost(true); v.setHand(null); v.stroll(1.2, false);
    if (drives) v.setDrives(drives);
    const from = v.fox.pos; v.setHand(hand); v.stroll(sec, true);
    return { host: v.host, fox: v.fox, hand: v.hand, went: Math.hypot(v.fox.pos[0] - from[0], v.fox.pos[2] - from[2]) };
  }, [drives, hand, sec]);
  let st = await go(null, null, 6);
  assert.equal(st.host.on, true);
  assert.equal(st.host.behaviour, 'patrol');
  assert.equal(st.host.model.format, 'vrg-host-model');
  assert.ok(st.went > 0.5, 'on patrol it did not walk');
  // worn out: it sleeps where it stands, eyes shut, slower and calmer than its wheels say; then it wakes and walks
  st = await go({ energy: 0.05 }, null, 3);
  assert.equal(st.host.behaviour, 'sleep');
  assert.ok(st.fox.move < 0.1 && st.host.traits.pace < 6 && st.host.traits.calm > 14);
  st = await go(null, null, 40);
  assert.notEqual(st.host.behaviour, 'sleep');
  assert.ok(st.host.drives.energy > 0.6);
  // the same open hand: a wary fox goes to the far side of the room from it, a trusting one comes up to it
  st = await go({ trust: 0.08, energy: 0.85 }, open, 9);
  assert.equal(st.host.behaviour, 'away');
  const far = Math.hypot(st.fox.pos[0] - st.hand.palm[0], st.fox.pos[2] - st.hand.palm[2]);
  assert.ok(far > 2.2, 'wary, it stayed ' + far.toFixed(2) + ' from the hand');
  st = await go({ trust: 0.95, energy: 0.85, arousal: 0.1 }, open, 16);
  assert.equal(st.host.behaviour, 'come');
  const near = Math.hypot(st.fox.pos[0] - st.hand.palm[0], st.fox.pos[2] - st.hand.palm[2]);
  assert.ok(near < 0.85, 'trusting, it stands ' + near.toFixed(2) + ' from the hand');
  await page.evaluate(() => window.__view3d.setHand(null));
  // the tablet says what it is doing and shows its drives; the host file is the compiled model with the wheels' values
  await page.keyboard.press('t');
  await withHand(() => /:/.test(document.querySelector('#v3-does').textContent), null, 30000);
  assert.equal(await page.locator('#v3-drives .drive').count(), 6);
  await page.waitForTimeout(600);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#v3-hostfile')]);
  assert.equal(dl.suggestedFilename(), 'arctic-fox-p1.host.json');
  const file = JSON.parse(readFileSync(await dl.path(), 'utf8'));
  assert.deepEqual([file.format, file.version, Object.keys(file.drives).length, file.behaviours.length], ['vrg-host-model', 1, 6, 9]);
  if (shots) await page.screenshot({ path: join(shots, 'devview-3d-host.png') });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#view3d').count(), 0);
});
await check('Live: one page shares its hand with a pairing code, a second page that types the code sees it; a wrong code sees nothing; the relay carries only sealed bytes', async () => {
  const S = createRequire(import.meta.url)('../../../Mobile/gesture/synth.js');
  const h0 = S.hand({ pitch: 60 }), c = [0, 5, 9, 13, 17].reduce((a, i) => [a[0] + h0.image[i][0] / 5, a[1] + h0.image[i][1] / 5], [0, 0]);
  const handAt = (x, y) => ({ pts: h0.image.map((q) => [q[0] - c[0] + x, q[1] - c[1] + y, q[2]]), world: h0.world, aspect: 4 / 3, mirrored: true });
  const enter = async (pg) => { await pg.goto(site.url + '?idle=999&q=low'); await pg.click('#lock'); await pg.keyboard.type(CODE, { delay: 20 }); await pg.waitForSelector('#view:not([hidden])', { timeout: 20000 }); await pg.click('#go3d'); await pg.waitForFunction(() => window.__view3d && window.__view3d.stats.frames > 2, null, { timeout: 60000 }); };
  const second = await (await browser.newContext({ viewport: { width: 1000, height: 800 } })).newPage(), third = await (await browser.newContext({ viewport: { width: 800, height: 700 } })).newPage();
  const errs = [];
  for (const pg of [second, third]) pg.on('pageerror', (e) => errs.push(e.message));
  await page.mouse.move(9, 9);
  await page.click('#go3d');
  await withHand(() => window.__view3d && window.__view3d.stats.frames > 2);
  await Promise.all([enter(second), enter(third)]);
  // the first page shares: a code appears, and a chip says so for as long as it lasts
  await page.click('#v3-live');
  await page.click('#lv-share');
  await withHand(() => /^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(document.querySelector('#lv-code').textContent) && window.__view3d.live.state.link && window.__view3d.live.state.link.open, null, 30000);
  const code = await page.textContent('#lv-code');
  assert.match(await page.textContent('#v3-livechip'), /sharing this hand/);
  // the second types the code; the third a wrong one
  await second.click('#v3-live');
  await second.fill('#lv-in', code.toLowerCase().replace('-', ''));
  assert.equal(await second.inputValue('#lv-in'), code, 'the code is not set out as it is typed');
  await second.click('#lv-watch');
  await third.evaluate(() => window.__view3d.live.watch('ZZZZ-2222'));
  await second.waitForFunction(() => { const s = window.__view3d.live.state; return s.link && s.link.open && s.link.sender; }, null, { timeout: 30000 });
  await withHand(() => window.__view3d.live.state.link.watchers === 1, null, 30000);
  assert.match(await page.textContent('#v3-livechip'), /1 watching/);
  // hands go across: where the first page's hand is, the second page's hand goes
  const sendAt = async (x, y) => { for (let i = 0; i < 8; i++) { await page.evaluate((h) => { window.__view3d.setHand(h); return window.__view3d.live.send(h); }, handAt(x, y)); await page.waitForTimeout(70); } await second.waitForTimeout(250); return second.evaluate(() => ({ on: window.__view3d.hand.on, palm: window.__view3d.hand.palm, open: window.__view3d.hand.open })); };
  const leftSide = await sendAt(0.25, 0.5), rightSide = await sendAt(0.75, 0.5);
  assert.ok(leftSide.open && rightSide.open, 'the watched hand has lost its shape');
  assert.ok(Math.hypot(leftSide.palm[0] - rightSide.palm[0], leftSide.palm[2] - rightSide.palm[2]) > 1.5, 'the watched hand did not move when the shown hand did');
  await second.waitForFunction(() => window.__view3d.hand.on > 0.8, null, { timeout: 20000 });
  // the wrong code is in another room: it hears nothing, and says it is waiting
  const lost = await third.evaluate(() => ({ on: window.__view3d.hand.on, s: window.__view3d.live.state }));
  assert.ok(lost.on < 0.05 && lost.s.link.open && !lost.s.link.sender, 'a page with the wrong code saw the hand');
  // what went through the relay: sealed, the same size every time, never the numbers themselves
  assert.ok(standIn.log.passed >= 8, 'nothing went through the relay');
  assert.ok(standIn.log.bytes.every((b) => b.length === 12 + 128 * 4 + 16));
  const plain = Buffer.from(new Float32Array([0.25, 0.5]).buffer);
  assert.ok(standIn.log.bytes.every((b) => !b.includes(plain)), 'a hand went through the relay unsealed');
  // remembered devices: both sides keep the pairing; the watcher learns the sender's name through the sealed channel
  await page.evaluate(() => { const n = document.querySelector('#lv-name'); n.value = 'Test phone'; n.dispatchEvent(new Event('change')); });
  await withHand(() => window.__view3d.live.state.canRemember, null, 20000);
  await second.waitForFunction(() => window.__view3d.live.state.canRemember && window.__view3d.live.state.peer === 'Test phone', null, { timeout: 20000 });
  await page.click('#lv-remember');
  await second.click('#lv-remember');
  const kept = [await page.evaluate(() => window.__view3d.live.known), await second.evaluate(() => window.__view3d.live.known)];
  assert.equal(kept[0].length, 1);
  assert.deepEqual(kept[1].map((d) => d.name), ['Test phone']);
  assert.equal(await second.locator('#lv-known li').count(), 1);
  assert.equal(await third.evaluate(() => window.__view3d.live.known.length), 0, 'a page that was never paired knows a device');
  // what is kept is sealed in the browser's store, like the rest
  await second.waitForFunction(() => new Promise((ok) => { const r = indexedDB.open('sandpet-devview', 1); r.onsuccess = () => { const q = r.result.transaction('moves').objectStore('moves').get('live-known'); q.onsuccess = () => ok(!!q.result && !new TextDecoder().decode(q.result.body).includes('Test phone')); }; }), null, { timeout: 20000 });
  // pairing again by one press, the other way round: the second shows its hand, the first watches. No code is typed.
  await page.evaluate(() => window.__view3d.live.stop());
  await second.evaluate(() => window.__view3d.live.stop());
  await second.click('#lv-known li button:nth-of-type(1)'); // Share to
  await page.click('#lv-known li button:nth-of-type(2)');   // Watch
  await second.waitForFunction(() => { const st = window.__view3d.live.state; return st.role === 'send' && st.link && st.link.open && st.link.watchers === 1 && st.code === ''; }, null, { timeout: 30000 });
  assert.equal(await second.evaluate(() => window.__view3d.live.state.canRemember), false, 'a remembered pairing offers to be remembered again');
  for (let i = 0; i < 8; i++) { await second.evaluate((h) => { window.__view3d.setHand(h); return window.__view3d.live.send(h); }, handAt(0.3, 0.5)); await second.waitForTimeout(70); }
  await withHand(() => window.__view3d.hand.on > 0.8 && window.__view3d.live.state.role === 'watch', null, 20000);
  // back to the pairing by code for what follows
  await second.evaluate(() => window.__view3d.live.stop());
  await page.evaluate((code) => window.__view3d.live.share(code), code);
  await second.evaluate((code) => window.__view3d.live.watch(code), code);
  await second.waitForFunction(() => { const st = window.__view3d.live.state; return st.link && st.link.open && st.link.sender; }, null, { timeout: 30000 });
  // a second sender in the same room is refused, and the first is not disturbed
  const refusedBefore = standIn.log.refused;
  await third.evaluate((code) => window.__view3d.live.share(code), code);
  await third.waitForFunction(() => /cannot be reached|taken/.test(window.__view3d.live.state.said + (window.__view3d.live.state.link ? window.__view3d.live.state.link.error : '')), null, { timeout: 40000 });
  assert.ok(standIn.log.refused > refusedBefore);
  if (shots) await second.screenshot({ path: join(shots, 'devview-3d-live.png') });
  // sharing stopped: the chip goes, the watcher is told, and its hand fades
  await page.click('#lv-share');
  assert.equal(await page.isVisible('#v3-livechip'), false);
  await second.waitForFunction(() => !window.__view3d.live.state.link.sender && window.__view3d.hand.on < 0.2, null, { timeout: 20000 });
  assert.deepEqual(errs, []);
  await second.context().close();
  await third.context().close();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#view3d').count(), 0);
});
await check('3D view: locking the page takes it away too', async () => {
  const keptBefore = 2;
  await page.mouse.move(9, 9);
  await page.click('#go3d');
  await withHand(() => document.querySelector('#view3d canvas') && window.__view3d && window.__view3d.stats.frames > 1);
  // what the learning mode kept is opened again with the code
  await withHand((n) => window.__view3d.learning.moves().length === n, keptBefore, 30000);
  await page.evaluate(() => document.querySelector('#lockbtn').click());
  assert.equal(await locked(), true);
  assert.equal(await page.locator('#view3d').count(), 0);
  assert.equal(await page.evaluate(() => window.__view3d), undefined);
  await type(CODE);
  await page.waitForSelector('#view:not([hidden])', { timeout: 20000 });
});
await check('live: a newer build arrives by itself, and a feature that became active is marked new', async () => {
  const next = features.map((f) => (f.id === 'lab-transport' ? { ...f, state: 'active', since: '2026-12-25' } : f));
  build(out, CODE, { features: next, ver: { v: 'dev-2', at: '2026-12-25', sha: 'bbbbbbb' } });
  // keep a hand on the page while it waits, so the idle lock does not fire first
  for (let i = 0; i < 12 && (await page.textContent('#build')) !== 'dev-2 · 2026-12-25 · bbbbbbb'; i++) {
    await page.mouse.move(10 + i, 10);
    await page.waitForTimeout(500);
  }
  assert.equal(await page.textContent('#build'), 'dev-2 · 2026-12-25 · bbbbbbb');
  assert.equal(await page.locator('#features > li.new').count(), 1);
  assert.equal(await page.getAttribute('#features > li.new', 'data-id'), 'lab-transport');
  assert.ok((await page.locator('.toast').allTextContents()).some((t) => /new: transport/i.test(t)));
});
await check('the Lock button empties the page at once', async () => {
  await page.mouse.move(6, 6);
  await page.click('#lockbtn');
  assert.equal(await locked(), true);
  assert.equal(await page.evaluate(() => document.querySelector('#view').children.length + document.querySelector('#toasts').children.length), 0);
  assert.equal((await page.evaluate(() => document.body.innerText)).trim(), '');
});
await check('left alone, it locks itself: open, hands off for longer than the idle time, and it is a void again', async () => {
  await type(CODE);
  await page.waitForSelector('#view:not([hidden])', { timeout: 20000 });
  await page.waitForTimeout(3000);
  assert.equal(await locked(), false, 'it locked before the idle time was up');
  await page.waitForFunction(() => document.body.classList.contains('locked'), null, { timeout: 24000 });
  assert.equal(await page.evaluate(() => document.querySelector('#view').children.length), 0);
  assert.equal((await page.evaluate(() => document.body.innerText)).trim(), '');
  assert.equal(await page.title(), '\u2B21');
});
await check('a page that was locked keeps nothing: reload, and the code is asked again', async () => {
  await page.reload();
  assert.equal(await locked(), true);
  const kept = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
  assert.ok(!kept.includes('314159') && !/skeleton|Gray-Scott|pet-|lab-/i.test(kept), 'the page stored something it should not: ' + kept.slice(0, 80));
  assert.match(JSON.parse(localStorage_seen(kept))[0], /^[0-9a-f]{12}$/);
});
await check('no page error, and no request to any other site', () => {
  assert.deepEqual(errors, []);
  assert.deepEqual(outside, []);
});

await browser.close();
site.close();
standIn.close();
rmSync(out, { recursive: true, force: true });
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
