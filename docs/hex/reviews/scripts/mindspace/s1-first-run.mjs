// s1: a newcomer's first minutes. An empty home, no Hex Stack anywhere; then the folder question with the paths a person would paste.
import fs from 'node:fs';
import path from 'node:path';
import { scenario, freshHome } from './drive.mjs';
import { SCRATCH, writeStack, small } from './stacks.mjs';

const home = freshHome(path.join(SCRATCH, 'home-s1'));
const accents = writeStack(path.join(SCRATCH, 'Árvíztűrő tükörfúrógép'), small());
const file = path.join(accents, 'out', 'stack.json');

await scenario('s1 first run', home, async hex => {
  await hex.shot('01-empty-window');
  await hex.palette('mindspace'); await hex.ready();
  console.log('  off: ' + JSON.stringify(await hex.text('#setup')));
  await hex.shot('02-connector-off');
  await hex.switchOn(); await hex.shot('03-settings-switch');
  await hex.key('Escape');
  await hex.until('the folder question', () => hex.has('#folder'));
  console.log('  no stack: ' + JSON.stringify(await hex.text('#setup')) + ' | field: ' + await hex.ms(`document.querySelector('#folder').value`));
  await hex.shot('04-no-stack');
  console.log('  top line with nothing loaded: ' + JSON.stringify(await hex.text('#top')));

  // what a person pastes into the field
  const tries = [['in quotes, as "Copy as path" gives it', `"${accents}"`], ['the file itself', file], ['the out folder', path.join(accents, 'out')], ['forward slashes', accents.replaceAll('\\', '/')],
    ['a relative path', 'stack'], ['a network path', '\\\\server\\share\\stack'], ['empty', ''], ['spaces only', '   '], ['with a trailing backslash', accents + '\\'], ['a folder that is not there', 'C:\\nincs-ilyen']];
  for (const [what, value] of tries) {
    await hex.ms(`(() => { const i = document.querySelector('#folder'); i.focus(); i.select(); })()`);
    await hex.key('a', { ctrl: true }); await hex.key('Delete');
    if (value) await hex.type(value);
    const typed = await hex.ms(`document.querySelector('#folder')?.value`);
    await hex.key('Enter'); await hex.wait(700);
    const shown = !(await hex.ms(`document.querySelector('#cols').hidden`));
    console.log(`  ${what}: typed ${JSON.stringify(typed)} → ${shown ? 'THE PICTURE' : JSON.stringify(await hex.text('#setup .warn'))}`);
    if (what.startsWith('in quotes')) await hex.shot('05-quoted-path-refused');
    if (shown) { await hex.click('[data-act="change"]'); await hex.until('the folder question again', () => hex.has('#folder')); }
  }
  await hex.ms(`(() => { const i = document.querySelector('#folder'); i.focus(); i.select(); })()`);
  await hex.key('a', { ctrl: true }); await hex.type(accents); await hex.key('Enter'); await hex.drawn();
  console.log('  with accents in the path: the picture, ' + JSON.stringify(await hex.state()));
  console.log('  top: ' + JSON.stringify(await hex.text('#top')));
  await hex.shot('06-first-picture');
  console.log('  place.json: ' + fs.readFileSync(path.join(home, 'data', 'connectors', 'hex-stack', 'place.json'), 'utf8').replace(/\s+/g, ' '));
  const code = await hex.close();
  console.log('  closed by the X, exit code ' + code + '; saved view: ' + JSON.stringify(hex.saved().data ?? hex.saved()));
});
