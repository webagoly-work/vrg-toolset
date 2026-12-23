// Started by crash.test.mjs, which kills it: two tasks do two steps each, then hang inside the third.
import { open } from '../core/index.mjs';
import { host } from '../host/node.mjs';
let hanging = 0;
const kind = repeatable => ({ repeatable, async step({ step }) { if (step === 2) { if (++hanging === 2) process.stdout.write('now\n'); await new Promise(r => setTimeout(r, 60000)); } return { next: step + 1 }; } });
const e = await open(host(process.argv[2]), { count: kind(true), once: kind(false) }, { memory: 0 });
await e.add({ kind: 'count', input: { n: 5 } }); await e.add({ kind: 'once', input: { n: 5 } });
await e.wake(); await e.idle();
