// s8: a date typed by hand, in the order the field itself asks for: as the engine starts here, and with Hungarian as its language (--lang=hu).
import path from 'node:path';
import { scenario, freshHome } from './drive.mjs';
import { SCRATCH, writeStack, small } from './stacks.mjs';

const say = (what, v) => console.log('  ' + what + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));
// In the Hungarian form the year comes first and takes up to six digits, so a person moves on with a dot (or Tab), as written here.
for (const [name, args, keys] of [['as started here', [], '20112026'], ['Hungarian', ['--lang=hu'], '2026.11.20'], ['Hungarian, a day below ten', ['--lang=hu'], '2026.11.05']]) {
  const home = freshHome(path.join(SCRATCH, 'home-s8'), { on: true });
  writeStack(path.join(home, 'stack'), small());
  await scenario('s8 ' + name, home, async hex => {
    await hex.open(); await hex.wait(1000);
    say('the engine\'s language', await hex.ms('navigator.language'));
    await hex.set('#focus-kind', 'day'); await hex.click('#focus-day'); await hex.focusOn('#focus-day'); await hex.wait(400);
    const seen = [];
    for (const c of keys) { await hex.type(c); seen.push(`${c} → ${(await hex.value('#focus-day')) || 'not yet a date'}, focus: ${(await hex.state()).view.focus?.day ?? 'none'}, cursor in ${await hex.active()}`); }
    say('typed ' + keys, seen);
    await hex.click('[data-act="clear-focus"]').catch(() => {}); await hex.wait(600); await hex.close();
  }, { args });
}
