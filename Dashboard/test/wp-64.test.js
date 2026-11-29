// WP-64: the Vezérlő's section 2 = the Kokpit (PromptHarness/, standalone first): the page loads its three scripts and style, the controller
// keeps the Kokpit's work in its pane state (file:// has no localStorage) and refuses a foreign format there, opens the board over the
// Asztal and takes the finished prompt back into its own box; main registers harness.lists (names, no paths), preload exposes it.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const ctl = require('../page/panes/controller.js');

const DASH = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(DASH, f), 'utf8');

test('controller state keeps a Kokpit workspace and drops anything else', () => {
  const ws = { format: 'vrg-harness-workspace', version: 1, prompts: [{ text: 'x' }] };
  assert.deepEqual(ctl.cleanState({ kokpit: ws }).kokpit, ws);
  assert.equal(ctl.cleanState({ kokpit: { format: 'evil', prompts: [] } }).kokpit, null);
  assert.equal(ctl.cleanState({}).kokpit, null);
});

test('wiring: scripts in order, the section-2 button, the overlay, the hand-back, harness.lists', () => {
  const html = read('page/vrg-desktop.html'), src = read('page/panes/controller.js'), main = read('shell/main.js'), pre = read('shell/preload.js'), css = read('page/panes.css');
  const i = s => html.indexOf(s);
  assert.ok(i('PromptHarness/catalog.js') > 0 && i('PromptHarness/catalog.js') < i('PromptHarness/engine.js') && i('PromptHarness/engine.js') < i('PromptHarness/cockpit.js'));
  assert.match(html, /href="\.\.\/\.\.\/PromptHarness\/cockpit\.css"/);
  assert.match(src, /btn\('kokpit', 'Kokpit megnyitása ›'/);
  assert.match(src, /W\.VRGCockpit\.mount\(host, \{/);
  assert.match(src, /store: \{ load: \(\) => this\.st\.kokpit, save: ws =>/);
  assert.match(src, /toController: \(text, flags\) =>/);
  assert.match(src, /unmount\(\) \{ this\.closeKokpit\(\);/);
  assert.match(css, /\.vrg-kokpit-overlay \{ position: fixed;/);
  assert.match(css, /\.vrg-kokpit-overlay\.kp-root \{ position: fixed; height: auto; \}/);   // cockpit.css's .kp-root must not unfix it
  assert.match(main, /ipc\.register\('harness', 'lists', \{\}/);
  assert.match(pre, /harness: \{ lists: \(\) => call\('harness', 'lists', \{\}\) \}/);
  for (const f of ['catalog.js', 'engine.js', 'cockpit.js', 'cockpit.css', 'lists.js']) assert.ok(fs.existsSync(path.join(DASH, '..', 'PromptHarness', f)), f);
});

test('the cockpit avoids what Electron and the frame page refuse: no window.prompt, no fetch, no inline handlers in HTML strings', () => {
  const src = fs.readFileSync(path.join(DASH, '..', 'PromptHarness', 'cockpit.js'), 'utf8');
  assert.ok(!/\bW\.prompt\(|window\.prompt\(/.test(src), 'window.prompt is not supported in Electron');
  assert.ok(!/\bfetch\(/.test(src), "the frame page's CSP has connect-src 'none': lists come through opts.lists");
  assert.ok(!/innerHTML\s*=\s*[^'"]*['"][^'"]+</.test(src), 'no HTML strings');
});
