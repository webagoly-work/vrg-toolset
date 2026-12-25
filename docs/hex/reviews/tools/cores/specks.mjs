// specks.mjs: what the particles cost. Frame times of the shell page with motion at 0 and at 100 %, at full speed and with the page's
// processor slowed 4 and 6 times (Chromium's own throttle), and whether the thinning comes back once the machine is fast again.
//   node docs/hex/reviews/tools/cores/specks.mjs <home folder> <pictures folder> [--disable-gpu]
import path from 'node:path';
import { start, wait } from './rig.mjs';
import { clickText, openSettings, twoPanes } from './measure.mjs';

const [home, shots] = process.argv.slice(2, 4).map(p => path.resolve(p)), extra = process.argv.slice(4);
const h = await start({ home, extra });
const say = (...a) => console.log(...a);
const FRAMES = ms => `new Promise(done => { const t = [], t0 = performance.now(); let last = t0; const f = now => { t.push(now - last); last = now; if (now - t0 < ${ms}) requestAnimationFrame(f); else { t.shift(); t.sort((a, b) => a - b);
  done({ frames: t.length, mean: +(t.reduce((a, b) => a + b, 0) / t.length).toFixed(1), median: +t[t.length >> 1].toFixed(1), p95: +t[Math.floor(t.length * .95)].toFixed(1), worst: +t[t.length - 1].toFixed(1), over33: t.filter(x => x > 33.4).length }); } }; requestAnimationFrame(f); })`;
const stats = () => h.js('HexSpecks.stats()');
const throttle = rate => h.cdp.send('Emulation.setCPUThrottlingRate', { rate });
const motion = async v => { await openSettings(h); await h.slide('motion', v); await h.key('Escape'); await wait(700); await h.move(980, 300); };
const row = async label => { const f = await h.js(FRAMES(4000)), s = await stats(); say(`${label.padEnd(34)} ${String(f.frames).padStart(4)} frames · mean ${f.mean} · median ${f.median} · p95 ${f.p95} · worst ${f.worst} ms · over 33 ms: ${f.over33} | specks ${s.specks}, own cost ${s.cost} ms, quality ${s.quality}, running ${s.running}`); };

try {
  say('gpu:', extra.includes('--disable-gpu') ? 'off (software drawing)' : 'on');
  await twoPanes(h);
  await h.click('.pane.active .acts button:nth-child(2)'); await wait(500);       // a third pane, below: two empty ones and the example
  say('lives on:', JSON.stringify(await h.js(`({ panes: document.querySelectorAll('.pane').length, picks: document.querySelectorAll('.empty .picks button').length })`)));

  for (const rate of [1, 4, 6]) {
    await throttle(1); await motion(0); await throttle(rate); await wait(300);
    await row(`motion 0 %, processor / ${rate}`);
    await throttle(1); await motion(.5); await throttle(rate); await wait(300);
    await row(`motion 50 %, processor / ${rate}`);
    await throttle(1); await motion(1); await throttle(rate); await wait(1500);
    await row(`motion 100 %, processor / ${rate}`);
    await row(`  the same, 4 s later`);
  }
  await throttle(1); await wait(4000);
  await row('motion 100 %, fast again');
  // far slower than any PC HEX can run on: only to see the thinning start, and whether it is ever taken back
  await throttle(20); await wait(3000);
  await row('motion 100 %, processor / 20');
  await row('  the same, 4 s later');
  await throttle(1); await wait(4000);
  await row('fast again after / 20');
  await wait(6000);
  await row('  10 s after the slow spell');
  await h.shot(path.join(shots, extra.length ? 'default-motion1-after-slow-nogpu.png' : 'default-motion1-after-slow.png'));

  if (!extra.length) {
    say('\n-- the pointer over the swarm, and a press');
    for (let i = 0; i < 30; i++) { await h.move(760 + i * 14, 300 + (i % 5) * 20); await wait(30); }
    await row('pointer moving, then still');
    await clickText(h, '.empty .picks button', 'MindSpace'); await wait(120);
    say('just after a press on a pick:', JSON.stringify(await stats()));
    await wait(2500);
    say('2.5 s later (MindSpace open, its connector off):', JSON.stringify(await stats()));

    say('\n-- each pure core\'s specks at 100 % motion');
    for (const core of ['west', 'hex', 'tech', 'machine']) {
      await openSettings(h); await h.slide(core, 1); await h.key('Escape'); await wait(2200); await h.move(980, 560);
      await h.shot(path.join(shots, `${core}-motion1-shell.png`));
      say(core, JSON.stringify(await stats()));
    }
  }
  say('errors', JSON.stringify(h.errors));
} finally {
  await h.cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => {});
  const end = await h.stop();
  say('closed cleanly:', end.clean);
}
