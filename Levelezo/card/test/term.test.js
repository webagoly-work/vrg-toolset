'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { PassThrough } = require('stream');
const T = require('../term.js');
const CLI = require('../card.js');

const ex = n => path.join(__dirname, '..', 'examples', n + '.card.json');
const card = n => JSON.parse(fs.readFileSync(ex(n), 'utf8'));
const plain = s => s.replace(/\x1b\]8;;[^\x1b]*\x1b\\|\x1b\[[0-9;]*m/g, '');

// snapshots: UPDATE_SNAPSHOTS=1 node --test rewrites them
for (const columns of [60, 80, 120]) for (const side of ['front', 'back']) {
  test(`snapshot ${side} at ${columns} columns`, () => {
    const got = T.render(card('holiday'), { columns, side });
    const f = path.join(__dirname, 'snapshots', `holiday-${side}-${columns}.txt`);
    if (process.env.UPDATE_SNAPSHOTS) fs.writeFileSync(f, got);
    assert.strictEqual(got, fs.readFileSync(f, 'utf8'));
  });
}
test('every box row has the same width and fits, at any width', () => {
  for (const name of ['holiday', 'notice', 'night']) for (const columns of [20, 33, 44, 60, 80, 200]) for (const color of [false, true]) {
    const rows = plain(T.render(card(name), { columns, color })).split('\n').filter(l => /^\s*[│╭╰]/.test(l));
    assert.strictEqual(new Set(rows.map(T.width)).size, 1, `${name} ${columns}`);
    assert.ok(T.width(rows[0]) <= columns);
  }
});
test('colour: accent frame, underlined OSC 8 link, dim footer', () => {
  const s = T.render(card('holiday'), { columns: 80, color: true });
  assert.ok(s.includes('\x1b[38;2;217;119;87m╭'));
  assert.ok(s.includes('\x1b]8;;https://example.com/vrg/2026\x1b\\\x1b[4m'));
  assert.ok(s.includes('\x1b[2menter to turn back · esc to close'));
});
test('crt uses the phosphor, not the accent', () => {
  const s = T.render(card('holiday'), { columns: 80, color: true, crt: true, phosphor: 'green' });
  assert.ok(s.includes('38;2;51;255;102') && !s.includes('217;119;87'));
});
test('wrap cuts a word longer than the row', () => {
  assert.deepStrictEqual(T.wrap('abcdefgh ij', 3), ['abc', 'def', 'gh', 'ij']);
  assert.deepStrictEqual(T.wrap('', 10), ['']);
});
test('keys', () => {
  assert.strictEqual(T.keyAction('\r'), 'flip');
  for (const k of ['\x1b', 'q', '\x03']) assert.strictEqual(T.keyAction(k), 'close');
  for (const k of ['\x1b[A', 'x', ' ']) assert.strictEqual(T.keyAction(k), null);
});
test('on a terminal: Enter turns the card over and back, Esc closes and restores the screen', async () => {
  const stdin = new PassThrough(), stdout = new PassThrough();
  let out = '', raw = null;
  stdin.isTTY = stdout.isTTY = true;
  stdin.setRawMode = v => { raw = v; };
  stdout.columns = 80;
  stdout.on('data', d => { out += d; });
  const run = CLI.main(['show', ex('holiday')], stdin, stdout);
  const tick = () => new Promise(setImmediate);
  const press = async k => { out = ''; stdin.write(k); await tick(); await tick(); return plain(out); };
  await tick();
  assert.strictEqual(raw, true);
  assert.match(await press('\r'), /The back of the card/);
  assert.match(await press('\r'), /Happy holidays/);
  stdin.write('\x1b');
  assert.strictEqual(await run, 0);
  assert.strictEqual(raw, false);
  assert.match(out, /\x1b\[\?1049l/);
});
test('piped: both sides, no escapes, addresses printed', async () => {
  const stdout = new PassThrough();
  let out = '';
  stdout.on('data', d => { out += d; });
  assert.strictEqual(await CLI.main(['show', ex('holiday'), '--width', '60'], new PassThrough(), stdout), 0);
  assert.ok(!out.includes('\x1b'));
  assert.match(out, /Happy holidays[\s\S]*https:\/\/example\.com\/vrg\/2026[\s\S]*The back of the card/);
});
test('bad arguments and bad files fail with a message', async () => {
  const err = new PassThrough();
  let out = '';
  err.on('data', d => { out += d; });
  assert.strictEqual(await CLI.main(['show'], null, null, err), 2);
  assert.strictEqual(await CLI.main(['show', 'nope.json'], null, null, err), 1);
  assert.strictEqual(await CLI.main(['show', __filename], null, null, err), 1);
  assert.match(out, /usage[\s\S]*cannot read[\s\S]*not a valid card/);
});
