// s7: where does the first click go? s2, s3 and s6 lost a click sent in the first second after the page appeared. Here the page itself
// notes which pointer events reach it, so it shows whether the click never arrived or arrived and was lost inside.
import path from 'node:path';
import { scenario, freshHome } from './drive.mjs';
import { SCRATCH, writeStack, small } from './stacks.mjs';

const home = freshHome(path.join(SCRATCH, 'home-s7'), { on: true });
writeStack(path.join(home, 'stack'), small());
const say = (what, v) => console.log('  ' + what + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));
const listen = `(() => { globalThis.seen = []; const t0 = performance.now(); for (const k of ['pointerdown', 'pointerup', 'click', 'change']) addEventListener(k, e => seen.push(k + '@' + Math.round(performance.now() - t0) + ':' + (e.target.dataset?.layer ? 'box ' + e.target.dataset.layer : e.target.tagName) + (e.target.isConnected ? '' : ' (no longer on the page)')), true);
  new MutationObserver(() => seen.push('left panel redrawn@' + Math.round(performance.now() - t0))).observe(document.querySelector('#left'), { childList: true }); })()`;

for (const pause of [0, 300, 1000]) await scenario(`s7 click ${pause} ms after the picture appeared`, home, async hex => {
  if (!(await hex.shell(`!!document.querySelector('iframe[data-feature="mindspace"]')`))) await hex.palette('mindspace');
  await hex.ready(); await hex.drawn(); await hex.ms(listen); await hex.wait(pause);
  await hex.click('[data-layer="S"]'); await hex.wait(300);
  say('the page saw', await hex.ms('seen')); say('taken', (await hex.state()).view.off);
  await hex.wait(1500); await hex.ms('seen.length = 0'); await hex.click('[data-layer="I"]'); await hex.wait(300);
  say('a later click: the page saw', await hex.ms('seen')); say('taken', (await hex.state()).view.off);
  await hex.click('[data-act="all"]'); await hex.wait(700); await hex.close();
});
