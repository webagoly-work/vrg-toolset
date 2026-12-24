// node SandPet/test/browser.js : opens the built page in a headless browser (Playwright, when it is installed) and fails on any page error.
// It walks growth steps, every form the step knows, every limb use, each care act, each mood, the time-away message, and a phone width.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
let chromium;
try {
  chromium = createRequire(import.meta.url)('playwright').chromium;
} catch (e) {
  console.log('skipped: playwright is not installed');
  process.exit(0);
}
const PAGE = 'file://' + path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'sand-pet.html'),
  SHOTS = process.env.SANDPET_SHOTS || '';
let bad = 0,
  n = 0;
const ok = (c, m) => {
  n++;
  if (!c) {
    bad++;
    console.log('FAIL ' + m);
  } else console.log('ok   ' + m);
};
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }),
  errs = [];
const open = async (vp, init, hash) => {
  const c = await b.newContext({ viewport: vp }),
    p = await c.newPage();
  if (init) await p.addInitScript(init);
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && !/GPU stall/.test(m.text())) errs.push(m.text().slice(0, 200));
  });
  // the processor's grains unless a check asks otherwise: the test browser has no graphics card, and draws Echo's passes in software
  await p.goto(PAGE + (hash || '#engine=grains'));
  await p.waitForTimeout(2000);
  // the test browser draws in software: each ball as itself, or the fine grains (14 points a ball) slow every check
  await p.evaluate(() => {
    __cube.S.fine = 1;
  });
  return p;
};
const set = (p, id, v) =>
  p.evaluate(
    ([id, v]) => {
      const e = document.getElementById(id);
      e.value = v;
      e.dispatchEvent(new Event('input'));
    },
    [id, v],
  );
const read = (p) => p.evaluate(() => document.getElementById('read').textContent);
// wait for something to become true (the test browser draws slowly, so a fixed wait is not enough)
const setIn = (pg, id, v) =>
  pg.evaluate(
    ([id, v]) => {
      const e = document.getElementById(id);
      e.value = v;
      e.dispatchEvent(new Event('input', { bubbles: true }));
    },
    [id, v],
  );
const until = async (f, ms = 9000) => {
  const t0 = Date.now();
  for (;;) {
    if (await f()) return true;
    if (Date.now() - t0 > ms) return false;
    await new Promise((r) => setTimeout(r, 250));
  }
};
const shot = async (p, name) => {
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') });
};

const p = await open({ width: 1280, height: 760 });
ok(await p.evaluate(() => !document.getElementById('nogl') || document.getElementById('nogl').hidden), 'WebGL2 starts');
ok(/Servitor, step 8/.test(await read(p)), 'a new life starts at step 8: ' + (await read(p)).slice(0, 60));
for (const lv of [1, 4, 8, 12, 16, 19, 25]) {
  await set(p, 'grow', lv);
  await p.waitForTimeout(250);
  const st = await p.evaluate(() => ({
    lv: __cube.GW.lv,
    K: __cube.GW.K,
    active: __cube.GW.active,
    limbs: __cube.S.limbs,
    forms: [...document.querySelectorAll('#forms button:not(:disabled),#formsI button:not(:disabled)')].map((x) => x.dataset.f),
  }));
  ok(
    st.lv === lv && st.active > 0 && st.limbs >= 3 && st.limbs <= 9,
    'step ' + lv + ': ' + st.active + ' grains, ' + st.limbs + ' limbs, ' + st.K + ' swarms, ' + st.forms.length + ' forms',
  );
  for (const f of st.forms) {
    await p.click('button[data-f=' + f + ']');
    await p.waitForTimeout(350);
  }
}
await shot(p, 'step25');
for (let i = 1; i <= 10; i++) {
  await p.click('#lmodes button:nth-child(' + i + ')');
  await p.waitForTimeout(200);
}
ok(/Ideoform/.test(await read(p)), 'every limb use, on the ideoform');
// care and moods
await p.click('#life');
ok(await p.evaluate(() => __cube.S.life), 'it lives by itself again');
const need = () => p.evaluate(() => ({ ...__cube.life.needs, mood: __cube.E.mood, xp: __cube.life.xp }));
await set(p, 'nAttention', 10);
await set(p, 'nRest', 90);
await set(p, 'nCuriosity', 90);
await p.waitForTimeout(1500);
ok(
  await until(async () => (await need()).mood === 'lonely' && /waiting near you/.test(await read(p))),
  'low attention: lonely, it waits near the viewer',
);
await shot(p, 'lonely');
const a0 = await need();
await p.click('#attend');
await p.waitForTimeout(300);
const a1 = await need();
ok(a1.attention > a0.attention + 0.2 && a1.mood !== 'lonely', 'a stroke fills attention and ends it');
await set(p, 'nCuriosity', 10);
await p.waitForTimeout(2600);
ok((await need()).mood === 'bored', 'low curiosity: restless');
await p.click('#play');
await p.waitForTimeout(900);
const pl = await need();
ok(pl.curiosity > 0.5 && /playing/.test(await read(p)), 'play fills curiosity and it tumbles');
await shot(p, 'play');
await p.waitForTimeout(1500);
const x0 = (await need()).xp;
await p.click('#feed');
await p.waitForTimeout(300);
ok((await need()).xp > x0, 'feeding gives a little growth');
await set(p, 'nRest', 5);
await p.waitForTimeout(3000);
ok((await need()).mood === 'tired' && /resting/.test(await read(p)), 'no rest left: it rests by itself');
await shot(p, 'tired');
const r0 = (await need()).rest;
await p.waitForTimeout(2500);
ok((await need()).rest > r0, 'resting restores rest');
await set(p, 'nRest', 95);
await p.waitForTimeout(600);
ok((await need()).mood !== 'tired', 'rested: it gets up');
await p.click('#rest');
ok(await until(async () => /resting/.test(await read(p))), '"Let it rest" sends it to rest');
await p.click('#rest');
// fading and waking
await set(p, 'skip', 14);
await until(async () => /Asleep/.test(await read(p)), 20000);
ok(/Asleep/.test(await read(p)), 'fourteen days unattended: asleep in the sand');
ok(await p.evaluate(() => document.getElementById('feed').disabled), 'care that needs it awake is off while it sleeps');
for (let i = 0; i < 3; i++) await p.click('#attend');
await p.waitForTimeout(1500);
ok(!/Asleep/.test(await read(p)), 'three touches wake it');
await p.click('[data-view=pet]');
await p.waitForTimeout(1500);
ok(!/Cube:/.test(await read(p)), 'it carries on with no cube');
await shot(p, 'nocube');
// the body and the mind: grains gather round the skeleton and stay with it while it flies; it thinks before it moves and has small gestures
{
  const q = await open({ width: 1280, height: 760 });
  await q.evaluate(() => {
    const e = document.getElementById('grow');
    e.value = 16;
    e.dispatchEvent(new Event('input'));
  });
  await q.click('#forms button[data-f=bat]');
  await q.waitForTimeout(9000);
  // how many are in flight at one moment depends on how fast this browser draws: give it time to gather
  await until(
    () => q.evaluate(() => __cube.field.bound > 2600 && __cube.field.st.reduce((n, x) => n + (x === 1 ? 1 : 0), 0) < __cube.field.bound * 0.12),
    12000,
  );
  const r = await q.evaluate(() => ({
    falling: __cube.field.st.reduce((n, x) => n + (x === 1 ? 1 : 0), 0),
    bound: __cube.field.bound,
    target: __cube.GW.active,
    bones: __cube.bones.n,
    c: __cube.MD.count,
  }));
  ok(
    r.bound > 2600 && r.falling < r.bound * 0.12,
    'the body keeps its grains in flight and goes on gathering: ' + r.bound + ' of ' + r.target + ', ' + r.falling + ' falling',
  );
  ok(r.bones > 40, 'an inner skeleton: ' + r.bones + ' bones');
  ok(r.c.thought >= 1, 'it thinks before it moves: ' + JSON.stringify(r.c));
  await q.click('button[data-f=aurora]');
  await q.waitForTimeout(5000);
  const a = await q.evaluate(() => {
    const K = __cube.bones;
    return Math.hypot(K.a[0] - K.b[24], K.a[1] - K.b[25], K.a[2] - K.b[26]);
  });
  ok(a > 0.25, 'the vapour streaks out behind it: ' + a.toFixed(2));
  await q.close();
}
// the incorporeal forms: before it can hold a creature its day is blob forms; the storm is smoke; a creature can be kept as a blob of light
{
  const q = await open({ width: 1280, height: 760 });
  await q.evaluate(() => {
    const e = document.getElementById('grow');
    e.value = 7;
    e.dispatchEvent(new Event('input'));
  });
  await q.waitForTimeout(1500);
  const pl = await q.evaluate(() => __cube.E.plan.map((x) => x.f));
  ok(pl.length === 8 && pl.includes('storm') && !pl.includes('fish'), 'at the sigil steps its day is its blob forms: ' + pl.join(' '));
  ok(await q.evaluate(() => document.getElementById('light').disabled), 'no light-form before it can hold a creature');
  await q.click('button[data-f=storm]');
  await q.waitForTimeout(3500);
  ok(await q.evaluate(() => __cube.EN.dark > 0.5), 'the obscurus is smoke');
  ok(/Incorporeal/.test(await read(q)), 'and it is called incorporeal');
  await q.evaluate(() => {
    const e = document.getElementById('grow');
    e.value = 12;
    e.dispatchEvent(new Event('input'));
  });
  await q.click('button[data-f=fish]');
  await q.click('#light');
  await q.waitForTimeout(3500);
  ok(
    await until(() => q.evaluate(() => __cube.E.ghost > 0.8 && __cube.EN.white > 0.6 && __cube.EN.dark < 0.2)),
    'a creature kept as a blob of light',
  );
  ok(await until(async () => /as a blob of light/.test(await read(q))), 'and the status says so');
  await q.close();
}
// time away: a saved life from two days ago
const two = await open({ width: 1280, height: 760 }, () => {
  const t = Date.now() - 2 * 864e5;
  localStorage.setItem(
    'sandpet.life.v1',
    JSON.stringify({
      format: 'vrg-sandpet-life',
      version: 2,
      born: t,
      attended: t,
      alive: true,
      xp: 5.2,
      needs: { attention: 0.9, rest: 0.1, curiosity: 0.9 },
      diary: [],
      seen: t,
    }),
  );
});
const aw = await two.evaluate(() => document.getElementById('away').textContent);
ok(/You were away 2 days/.test(aw) && /grew to step/.test(aw), 'time away is told: ' + aw);
ok(await two.evaluate(() => __cube.life.needs.rest > 0.95 && __cube.life.xp > 6.5), 'and it rested and grew meanwhile');
const bad2 = await open({ width: 1280, height: 760 }, () => localStorage.setItem('sandpet.life.v1', '{"format":"other","version":9}'));
ok(await until(async () => /step 8/.test(await read(bad2))), 'an unknown saved format is refused: a new life starts');
const ph = await open({ width: 390, height: 800 });
ok((await ph.evaluate(() => document.documentElement.scrollWidth)) <= 390, 'no sideways scroll on a phone');
await shot(ph, 'phone');
// its shell
{
  const q = await open({ width: 1280, height: 760 }),
    setv = (id, v) =>
      q.evaluate(
        ([id, v]) => {
          const i = document.getElementById(id);
          i.value = v;
          i.dispatchEvent(new Event('input', { bubbles: true }));
        },
        [id, v],
      );
  await setv('grow', 6);
  await q.waitForTimeout(2500);
  ok(
    await q.evaluate(() => __cube.PL.n === 0 && /No shell yet/.test(document.getElementById('shellSays').textContent)),
    'no shell before its first creature form',
  );
  await setv('grow', 20);
  await q.click('button[data-f=fish]');
  await q.waitForTimeout(12000);
  const a = await q.evaluate(() => ({ n: __cube.PL.n, of: __cube.PL.of }));
  ok(a.n > 20 && a.n < a.of, 'grown, patches of shell cover part of it: ' + a.n + ' of ' + a.of);
  await shot(q, 'shell');
  // where the patches form follows a pattern that grew by itself, and the panel shows it
  const pt = await q.evaluate(() => {
    const c = document.getElementById('shCv').getBoundingClientRect(),
      st = document.getElementById('c').getBoundingClientRect(),
      F = __cube.PF;
    let on = 0;
    for (let i = 0; i < F.n; i++) if (F.v[i] > 0.16) on++;
    return {
      pat: __cube.PL.pat,
      kind: F.kind,
      share: on / F.n,
      w: c.width,
      h: c.height,
      inPanel: c.left >= st.right - 1 || c.top >= st.bottom - 1,
      says: document.getElementById('shellSays').textContent,
    };
  });
  ok(
    pt.pat && pt.kind === 'spots' && pt.share > 0.08 && pt.share < 0.6 && /spots/.test(pt.says),
    'the shell follows its own pattern of spots: ' + JSON.stringify(pt),
  );
  ok(pt.w > 40 && pt.w <= 241 && pt.h > 20 && pt.inPanel, 'and the pattern is shown small, in the panel');
  await q.click('button[data-pat=stripes]');
  await until(() => q.evaluate(() => __cube.PF.kind === 'stripes' && __cube.PF.age > 2000 && __cube.PL.n > 3));
  ok(
    await q.evaluate(() => __cube.PL.pat && __cube.PL.n > 3 && /stripes/.test(document.getElementById('shellSays').textContent)),
    'it can be given stripes',
  );
  await q.click('button[data-pat=none]');
  await until(() => q.evaluate(() => !__cube.PL.pat && __cube.PL.n > 3));
  ok(await q.evaluate(() => !__cube.PL.pat && document.getElementById('shCv').hidden), 'or none, and the shell is scattered');
  await q.click('button[data-pat=spots]');
  await q.click('button[data-f=amoeba]');
  await q.waitForTimeout(3500);
  ok(await q.evaluate(() => __cube.PL.n === 0), 'a blob form carries none');
  await q.click('button[data-f=fish]');
  await setv('sh_cover', 0);
  await q.waitForTimeout(4000);
  ok(await q.evaluate(() => __cube.PL.n === 0 && __cube.S.shell.cover === 0), 'and the shell can be turned down to nothing');
  await q.close();
}
// the bed as real grains, and what it is made of
{
  const g = await open({ width: 1280, height: 760 });
  await g.evaluate(() => {
    __cube.E.alive = false;
    __cube.S.life = false;
  });
  await g.click('#pHalf');
  await g.waitForTimeout(2500);
  const st = () =>
    g.evaluate(() => {
      const G = __cube.grains || { n: 0, p: [], moving: 0 }, // the light bed has no grains of its own
        h = __cube.h;
      let out = 0,
        sum = 0;
      for (let i = 0; i < G.n * 3; i++) if (!(Math.abs(G.p[i]) <= 1)) out++;
      for (const y of h) sum += y;
      return { n: G.n, out, mean: sum / h.length, moving: G.moving, eng: __cube.S.engine };
    });
  await until(async () => (await st()).mean < 1.3, 20000); // the pour settles; how long that takes depends on how fast this browser draws
  let a = await st();
  ok(a.eng === 'grains' && a.n >= 1000 && a.out === 0, 'the bed is real grains, all inside the glass: ' + a.n);
  ok(a.mean > 0.7 && a.mean < 1.3, 'half a cube of them stands about half high: ' + a.mean.toFixed(2));
  // left alone as sand, the bed falls asleep; each ball is drawn as many fine grains
  await until(() => g.evaluate(() => __cube.grains.awake < __cube.grains.n * 0.5), 120000);
  const rest = await g.evaluate(() => ({ awake: __cube.grains.awake, n: __cube.grains.n }));
  ok(rest.awake < rest.n * 0.5, 'at rest most of its grains are asleep: ' + rest.awake + ' of ' + rest.n + ' awake');
  await setIn(g, 'fine', 20);
  ok(
    await g.evaluate(() => __cube.S.fine === 20 && /each drawn as 20 fine grains/.test(document.getElementById('engSays').textContent)),
    'each ball is drawn as fine grains',
  );
  await setIn(g, 'fine', 1);
  ok(await g.evaluate(() => !/fine grains/.test(document.getElementById('engSays').textContent)), 'or as the balls themselves');
  await g.selectOption('#matter', 'gravel');
  await g.waitForTimeout(1500);
  const b2 = await st();
  ok(b2.n < a.n * 0.6, 'coarser matter is fewer, larger grains: ' + b2.n);
  ok(/coarse/.test(await g.evaluate(() => document.getElementById('matterSays').textContent)), 'and it is described');
  await g.evaluate(() => {
    const i = document.getElementById('mq_viscosity');
    i.value = 80;
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  ok(
    await g.evaluate(() => document.getElementById('matter').value === '' && __cube.MAT.name === 'Mine' && __cube.MQ.drag > 0.6),
    'a moved quality makes it a consistency of your own',
  );
  // the skin over the grains
  const lum = () =>
    g.evaluate(
      () =>
        new Promise((res) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const c = document.querySelector('canvas'),
                x = c.getContext('webgl2'),
                w = c.width,
                h = c.height,
                W = Math.floor(w * 0.3),
                H = Math.floor(h * 0.25),
                d = new Uint8Array(W * H * 4);
              x.readPixels(Math.floor(w * 0.35), Math.floor(h * 0.3), W, H, x.RGBA, x.UNSIGNED_BYTE, d);
              let v = 0,
                n = 0;
              for (let i = 0; i < d.length - 4; i += 4) {
                v += Math.abs(d[i] + d[i + 1] + d[i + 2] - d[i + 4] - d[i + 5] - d[i + 6]);
                n++;
              }
              res(v / n);
            }),
          ),
        ),
    );
  const set = (id, v) =>
    g.evaluate(
      ([id, v]) => {
        const i = document.getElementById(id);
        i.value = v;
        i.dispatchEvent(new Event('input', { bubbles: true }));
      },
      [id, v],
    );
  const rough0 = await lum();
  await set('sk_amt', 100);
  await set('sk_smooth', 80);
  await g.waitForTimeout(500);
  const rough1 = await lum();
  ok(await g.evaluate(() => __cube.SKN.w > 0 && __cube.S.skin.amt === 1), 'the skin is drawn');
  ok(rough1 < rough0 * 0.75, 'under the skin the bed is smoother to the eye: ' + rough1.toFixed(1) + ' against ' + rough0.toFixed(1));
  ok(!(await g.evaluate(() => document.getElementById('sk_hide').disabled)), 'loose grains can then be hidden');
  await shot(g, 'skin');
  await set('sk_amt', 0);
  ok(/Off/.test(await g.evaluate(() => document.getElementById('skinSays').textContent)), 'and it can be turned off');
  await g.click('[data-eng=bed]');
  await g.waitForTimeout(600);
  ok(
    (await st()).eng === 'bed' && /One surface/.test(await g.evaluate(() => document.getElementById('engSays').textContent)),
    'the light flowing bed can be chosen instead',
  );
  await g.waitForTimeout(700);
  const bedOk = await g.evaluate(() => {
    let lo = 9,
      hi = -9,
      sum = 0;
    for (const x of __cube.h) ((lo = Math.min(lo, x)), (hi = Math.max(hi, x)), (sum += x));
    return { ok: Number.isFinite(sum) && lo >= 0 && hi <= 2 && sum > 0, read: document.getElementById('read').textContent };
  });
  ok(bedOk.ok && /\d+% full/.test(bedOk.read), 'and it flows: every height is a number in the cube (' + bedOk.read.slice(-30) + ')');
  await g.close();
}
// ---- the manners of a jumping spider
{
  const j = await open({ width: 1100, height: 800 });
  await j.evaluate(() => {
    const i = document.getElementById('grow');
    i.value = 14;
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await j.click('button[data-f=spider]');
  await j.waitForTimeout(4000);
  const at = () =>
      j.evaluate(() => {
        const r = document.querySelector('canvas').getBoundingClientRect();
        return [r.left + __cube.EN.sx, r.top + __cube.EN.sy];
      }),
    said = new Set();
  let lift = 0;
  // a hand held still beside it
  for (let k = 0; k < 70 && !said.has('pouncing'); k++) {
    const e = await at();
    await j.mouse.move(e[0] + 140 + (k < 5 ? k * 3 : 0), e[1] - 50);
    await j.waitForTimeout(140);
    const s = await j.evaluate(() => ({ d: __cube.JS.doing, lift: Math.max(...__cube.JS.lift) }));
    if (s.d) said.add(s.d);
    lift = Math.max(lift, s.lift);
  }
  ok(said.has('watching your hand'), 'it watches a hand that comes near');
  ok(said.has('waving at your hand') && lift > 0.5, 'it lifts and waves its front pair at a hand that stays');
  ok(said.has('about to pounce') && said.has('pouncing'), 'then it crouches, wiggles and pounces at it: ' + [...said].join(', '));
  const c = await j.evaluate(() => __cube.JS.count);
  ok(c.saccade >= 3 && c.tilt > 0, 'it looks in jerks and cocks its head: ' + JSON.stringify(c));
  await shot(j, 'spider-manners');
  // another body, another version: a fish eyes the hand, flares its fins and nips
  await j.click('button[data-f=fish]');
  await j.waitForTimeout(3500);
  const fsaid = new Set();
  for (let k = 0; k < 70 && !fsaid.has('nipping at your hand'); k++) {
    const e = await at();
    await j.mouse.move(e[0] + 140 + (k < 5 ? k * 3 : 0), e[1] - 50);
    await j.waitForTimeout(140);
    const d = await j.evaluate(() => __cube.JS.doing);
    if (d) fsaid.add(d);
  }
  ok(
    fsaid.has('eyeing your hand') && fsaid.has('nipping at your hand') && !fsaid.has('pouncing'),
    'a fish has its own manners: ' + [...fsaid].join(', '),
  );
  await shot(j, 'fish-manners');
  await j.click('#manners');
  await j.waitForTimeout(800);
  ok(
    await j.evaluate(() => Math.abs(__cube.JS.tilt) < 0.02 && Math.max(...__cube.JS.lift) < 0.02 && __cube.JS.ph === 0),
    'and the manners can be switched off',
  );
  await j.click('button[data-f=amoeba]');
  await j.click('#manners');
  await j.waitForTimeout(2500);
  ok(await j.evaluate(() => __cube.JS.watch === 0 && __cube.JS.count.saccade >= 0 && Math.abs(__cube.JS.gy) < 0.02), 'a blob form has none of them');
  await j.close();
}
// ---- the anatomy page
{
  const a = await open({ width: 1280, height: 800 });
  const ev = (f, x) => a.evaluate(f, x),
    txt = (id) => ev((id) => document.getElementById(id).textContent, id);
  await ev(() => document.getElementById('anatOpen').click());
  await a.waitForTimeout(400);
  ok(/bones inside it/.test(await txt('anatSays')), 'the anatomy page shows the skeleton of the form it has');
  await a.click('[data-am=draw]');
  const r = await ev(() => {
      const b = document.getElementById('anatCv').getBoundingClientRect();
      return [b.left + b.width / 2, b.top + b.height / 2];
    }),
    mark = async (f, steps, ms) => {
      const q = f(0);
      await a.mouse.move(r[0] + q[0], r[1] + q[1]);
      await a.mouse.down();
      for (let i = 1; i <= steps; i++) {
        const q = f(i / steps);
        await a.mouse.move(r[0] + q[0], r[1] + q[1]);
        if (ms) await a.waitForTimeout(ms);
      }
      await a.mouse.up();
    };
  await mark((u) => [170 - 340 * u, -40 * Math.sin(u * 5)], 40, 4);
  await a.click('[data-tool=wet]');
  await mark((u) => [-60 - 30 * u, 10 + 150 * u], 20, 4);
  const said = await txt('anatSays'),
    nodes = +(/(\d+) nodes/.exec(said) || [0, 0])[1];
  ok(
    nodes >= 4 && nodes < 30 && /Drawn /.test(said),
    'two marks become a few nodes and lines, and the way they were drawn is read: ' + said.slice(0, 70),
  );
  await a.click('[data-am=edit]');
  // where its first node is on the screen now (the table is a little larger in Edit: the bar is shorter)
  const at = await ev(() => {
    const b = document.getElementById('anatCv').getBoundingClientRect(),
      k = Math.min(b.width, b.height) / 1.7,
      n = __cube.AN.A.nodes[0];
    return [b.left + b.width / 2 + n.x * k, b.top + b.height / 2 - n.y * k];
  });
  const v0 = await ev(() => __cube.AN.A.nodes[0].v);
  await a.mouse.dblclick(at[0], at[1]);
  await a.waitForTimeout(600);
  const v1 = await ev(() => __cube.AN.A.nodes[0].v);
  ok(v1 > v0 * 1.2, 'two taps on a node grow it');
  await a.mouse.click(at[0], at[1], { clickCount: 3, delay: 40 });
  await a.waitForTimeout(600);
  ok((await ev(() => __cube.AN.A.nodes[0].v)) < v1, 'three taps shrink it');
  await shot(a, 'anatomy');
  await a.click('#anUse');
  await a.waitForTimeout(2500);
  const got = await ev(() => ({
    form: __cube.E.form,
    hidden: document.getElementById('anat').hidden,
    mine: !document.getElementById('mineB').hidden,
    bones: __cube.bones.n,
  }));
  ok(got.form === 'mine' && got.hidden && got.mine && got.bones > nodes, 'it is given the drawn body, and "Mine" joins its forms');
  // its limbs grow from the loose ends of what was drawn: every limb's root lies on a node that has one line
  const rootedNow = () =>
    ev(() => {
      const A = __cube.AN.A,
        deg = A.nodes.map(() => 0);
      for (const l of A.lines) (deg[l[0]]++, deg[l[1]]++);
      const ends = A.nodes.filter((n, i) => deg[i] === 1),
        LA = __cube.limbRootsNow();
      return { limbs: LA.length, ends: ends.length, on: LA.filter((r) => ends.some((n) => Math.hypot(n.x - r[0], n.y - r[1]) < 0.03)).length };
    });
  await until(async () => {
    const r = await rootedNow();
    return r.on >= Math.min(r.limbs, r.ends - 1);
  });
  const rooted = await rootedNow();
  ok(
    rooted.on >= Math.min(rooted.limbs, rooted.ends - 1) && rooted.on > 0,
    'its limbs are rooted at the loose ends of the drawing: ' + JSON.stringify(rooted),
  );
  await a.reload();
  await a.waitForTimeout(1500);
  ok(await ev(() => !document.getElementById('mineB').hidden), 'the body is kept for the next visit');
  await a.close();
}
// the engine contract in the page: Echo's solver on the graphics card, and the three views
{
  const g = await open(
    { width: 1100, height: 760 },
    () => {
      try {
        localStorage.setItem('sandpet.env.v1', JSON.stringify({ format: 'vrg-sandpet-settings', version: 1, grains: 4096, vs: 0.5 }));
      } catch (e) {}
    },
    '#view=cube&engine=gpu',
  );
  const st = () =>
    g.evaluate(() => {
      const E = __cube.ENG,
        h = __cube.h;
      let s = 0,
        lo = 9,
        hi = 0;
      for (const y of h) ((s += y), (lo = Math.min(lo, y)), (hi = Math.max(hi, y)));
      return {
        kind: E.kind,
        n: E.n,
        view: __cube.S.view,
        mean: s / h.length,
        lo,
        hi,
        lq: __cube.lqMean,
        read: document.getElementById('read').textContent,
        x: __cube.E.x,
        t: __cube.E.age,
      };
    });
  await g.click('#pHalf');
  await until(async () => (await st()).mean < 1.15 && (await st()).mean > 0.85, 20000);
  let a = await st();
  ok(a.kind === 'gpu' && a.n === 4096, "Echo's solver runs on the graphics card: " + a.kind + ', ' + a.n + ' grains');
  ok(
    a.mean > 0.85 && a.mean < 1.15 && a.lo > 0.6 && a.hi <= 2,
    'half a cube of its sand stands half high, read back as the height map: ' + a.mean.toFixed(2),
  );
  ok(a.view === 'cube' && /^The cube alone/.test(a.read), 'the cube alone can be asked for in the address');
  await g.waitForTimeout(1200);
  const a2 = await st();
  ok(a2.x === a.x && a2.t === a.t, 'and then the creature is not worked out');
  await shot(g, 'gpu-cube');
  await g.evaluate(() => {
    const e = document.getElementById('level');
    e.value = 100;
    e.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await until(async () => (await st()).lq > 0.9, 30000);
  a = await st();
  ok(a.lq > 0.9 && Number.isFinite(a.mean) && a.hi <= 2, 'its grains turn to fluid, each by itself: ' + a.lq.toFixed(2));
  await g.click('[data-view=both]');
  await until(async () => (await st()).t !== a2.t, 8000);
  a = await st();
  ok(a.view === 'both' && !/^The cube alone/.test(a.read) && a.t !== a2.t, 'together: the creature lives in it again');
  // one pool: what the creature's body holds is out of the bed
  await g.waitForTimeout(2500);
  const pl = await g.evaluate(() => ({ ...__cube.pool, says: document.getElementById('poolSays').textContent }));
  ok(pl.held > 0 && Math.abs(pl.bed + pl.held - pl.n) <= 48, 'one pool: the bed and the creature share its grains: ' + JSON.stringify(pl));
  ok(/^One mass of 4,096 grains/.test(pl.says), 'and the page says how they are shared');
  await shot(g, 'gpu-both');
  await g.click('[data-view=pet]');
  await g.waitForTimeout(800);
  const h0 = await g.evaluate(() => Array.from(__cube.h).reduce((x, y) => x + y, 0));
  await g.waitForTimeout(1200);
  const h1 = await g.evaluate(() => Array.from(__cube.h).reduce((x, y) => x + y, 0));
  a = await st();
  ok(a.view === 'pet' && h0 === h1 && !/Cube:/.test(a.read), 'the creature alone: the cube is not worked out');
  ok(/Only the creature/.test(await g.evaluate(() => document.getElementById('viewSays').textContent)), 'and the page says which view it is');
  await g.click('[data-eng=grains]');
  await g.click('[data-view=both]');
  await g.waitForTimeout(1500);
  a = await st();
  ok(a.kind === 'grains' && a.n > 300, 'another engine takes the same place: ' + a.kind);
  await g.close();
}
ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await b.close();
console.log('\n' + (n - bad) + '/' + n + ' passed');
process.exit(bad ? 1 : 0);
