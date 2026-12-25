// probe.mjs: does the rig work at all? Starts HEX inactive, says what it sees, takes one picture, closes it.
//   node docs/hex/reviews/tools/cores/probe.mjs <home folder> <picture.png>
import fs from 'node:fs';
import path from 'node:path';
import { start, wait } from './rig.mjs';

const home = path.resolve(process.argv[2]), file = path.resolve(process.argv[3]);
const hex = await start({ home });
try {
  console.log('pid', hex.pid);
  console.log('targets', (await hex.targets()).map(t => t.type + ' ' + t.url));
  console.log('state', JSON.stringify(await hex.js(`({ focus: document.hasFocus(), vis: document.visibilityState, w: innerWidth, h: innerHeight, dpr: devicePixelRatio,
    ua: navigator.userAgent, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, specks: HexSpecks.stats(), features: [...document.querySelectorAll('#nav button')].map(b => b.textContent) })`)));
  await wait(600);
  await hex.shot(file);
  console.log('files', fs.readdirSync(home));
} finally {
  const end = await hex.stop();
  console.log('closed cleanly:', end.clean, 'code', end.code);
  console.log(end.out.trim());
  console.log('page errors', hex.errors);
}
