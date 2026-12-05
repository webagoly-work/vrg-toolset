// VM-10: the Vezérlőmező in the Asztal. The Vezérlő's section 2 has a button that asks main (desktop.server) to start the
// registry server `vezerlomezo` if it is not up and open its page; the page itself is the one START O → Z serves.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');

const DASH = path.resolve(__dirname, '..'), REPO = path.join(DASH, '..');
const read = f => fs.readFileSync(path.join(DASH, f), 'utf8');

test('wiring: the section-2 button, desktop.server("vezerlomezo"), the registry server it names', () => {
  const src = read('page/panes/controller.js'), pre = read('shell/preload.js'), main = read('shell/main.js');
  assert.match(src, /btn\('mezo', 'Vezérlőmező ›'/);
  assert.match(src, /d\.server\('vezerlomezo'\)/);
  assert.match(pre, /server: id => call\('desktop', 'server', \{ id \}\)/);
  assert.match(main, /ipc\.register\('desktop', 'server', \{ id: types\.id \}/);
  const menu = JSON.parse(fs.readFileSync(path.join(REPO, 'launcher', 'vrg-menu.json'), 'utf8'));
  const servers = [].concat(...Object.values(menu).filter(v => v && typeof v === 'object').map(v => (Array.isArray(v.servers) ? v.servers : [])), Array.isArray(menu.servers) ? menu.servers : []);
  const s = JSON.stringify(menu).includes('"id": "vezerlomezo"') || JSON.stringify(menu).includes('"id":"vezerlomezo"') || servers.some(x => x.id === 'vezerlomezo');
  assert.ok(s, 'vrg-menu.json has the vezerlomezo server');
  assert.ok(fs.existsSync(path.join(REPO, 'Vezerlomezo', 'serve.js')));
});

test('openMezo: a refusal from main and a page without the shell are both told in the pane (source check: the pane class is not exported)', () => {
  const src = read('page/panes/controller.js');
  const body = src.slice(src.indexOf('openMezo() {'), src.indexOf('kokpitEnv() {'));
  assert.match(body, /if \(!d \|\| !d\.server\) return this\.say\('A Vezérlőmező az Asztalban nyílik \(vagy START O → Z\)\.'\)/);
  assert.match(body, /r && r\.ok === false\) this\.say\(r\.hu \|\| 'A Vezérlőmező nem indult el\.', true\)/);
});
