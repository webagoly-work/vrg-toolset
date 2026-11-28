// SessionWatch (Munkamenet-figyelő, WP-63): the transcript tracker, the permission-prompt reader, the scanner and the standalone server.
//   node --test SessionWatch/test
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { createTracker, priceOf } = require('../stats.js');
const { permPrompt, keyFor } = require('../perm.js');
const { createWatch, place } = require('../watch.js');
const fmt = require('../cards.js');

const PRICES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'prices.json'), 'utf8'));
const SID = '11111111-2222-4333-8444-555555555555';
const line = o => JSON.stringify(o) + '\n';
const user = (text, extra = {}) => line({ type: 'user', timestamp: '2026-11-28T10:00:00Z', cwd: 'C:\\w\\Repo\\.claude\\worktrees\\wt-a', gitBranch: 'claude/x',
  version: '2.1.330', entrypoint: 'cli', permissionMode: 'default', message: { role: 'user', content: text }, ...extra });
const asst = (id, blocks, usage, ts = '2026-11-28T10:30:00Z') => line({ type: 'assistant', timestamp: ts, message: { id, model: 'claude-opus-5-5', role: 'assistant', content: blocks, usage } });
const U = { input_tokens: 10, output_tokens: 100, cache_creation_input_tokens: 1000, cache_read_input_tokens: 20000 };

function transcript() {
  return user('<system-reminder>harness</system-reminder>Csinálj egy kártyát') +
    asst('m1', [{ type: 'text', text: 'Rendben, nézem.' }], U) +
    asst('m1', [{ type: 'tool_use', id: 'tu1', name: 'Bash', input: { command: 'ls -la' } }], U) +      // same message: usage counted once
    user([{ type: 'tool_result', tool_use_id: 'tu1', content: 'a\nb' }]) +
    asst('m2', [{ type: 'text', text: 'Kész az első.' }, { type: 'tool_use', id: 'tu2', name: 'Edit', input: { file_path: 'x.js' } }], U);
}

test('tracker: usage once per message, cost, context fill, last texts, pending tool, title, turns, place', () => {
  const t = createTracker();
  const text = transcript();
  t.feed(text.slice(0, 50)); t.feed(text.slice(50));                     // split mid-line: the half line waits
  const s = t.snapshot(PRICES, { effort: 'high' });
  assert.equal(s.model, 'opus-5-5');
  assert.equal(s.tokens.output, 200);
  assert.equal(s.tokens.total, 2 * (10 + 100 + 1000 + 20000));
  const usd = 2 * (10 * 4 + 100 * 20 + 1000 * 5 + 20000 * 0.2) / 1e6;
  assert.equal(s.cost.usd, Math.round(usd * 10000) / 10000);
  assert.equal(s.cost.huf, Math.round(usd * PRICES.usdHuf));
  assert.equal(s.context.used, 21110); assert.equal(s.context.window, 1000000);
  assert.deepEqual(s.last, ['Rendben, nézem.', 'Kész az első.']);
  assert.deepEqual(s.pending, { tool: 'Edit', what: 'x.js' });
  assert.equal(s.turns, 1); assert.equal(s.title, 'Csinálj egy kártyát');
  assert.equal(s.effort, 'high'); assert.equal(s.branch, 'claude/x'); assert.equal(s.permissionMode, 'default');
  assert.equal(s.composition.reduce((a, c) => a + c.tokens, 0), s.context.used);
  assert.deepEqual(place('C:\\w\\Repo\\.claude\\worktrees\\wt-a'), { project: 'Repo', worktree: 'wt-a' });
  assert.equal(priceOf(PRICES, 'claude-haiku-4-5').window, 200000);
  assert.equal(priceOf(PRICES, 'claude-sonnet-5-5').id, 'sonnet-5-5');
});

test('perm: the numbered choices under a question on the last screen; keys only from the offered ones', () => {
  const screen = '\x1b[2J some output\r\n╭──────╮\r\n│ Bash command\r\n│   rm -rf build\r\n│ Do you want to proceed?\r\n│ \x1b[36m❯\x1b[0m 1. Yes\r\n│   2. Yes, and don\'t ask again for rm commands\r\n│   3. No, and tell Claude what to do differently (esc)\r\n╰──────╯\r\n';
  const p = permPrompt(screen);
  assert.ok(p);
  assert.equal(p.question, 'Do you want to proceed?');
  assert.deepEqual(p.options.map(o => o.key), ['1', '2', '3']);
  assert.equal(p.options[0].text, 'Yes');
  assert.equal(keyFor(p, '2'), '2'); assert.equal(keyFor(p, '7'), ''); assert.equal(keyFor(p, 'esc'), '\x1b');
  assert.equal(permPrompt('just text\n1. a list\n2. not a question'), null);
  // answered and scrolled away: too many lines after it
  assert.equal(permPrompt(screen + Array.from({ length: 30 }, (_, i) => 'line ' + i).join('\n')), null);
});

function tmpRoot() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-watch-'));
  const proj = path.join(dir, 'projects', 'C--w-Repo'); fs.mkdirSync(proj, { recursive: true });
  const file = path.join(proj, SID + '.jsonl'); fs.writeFileSync(file, transcript());
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ effortLevel: 'xhigh' }));
  return { dir, file };
}

test('watch: cards without paths; appended lines are read; answers only through a linked terminal with a prompt up', () => {
  const { dir, file } = tmpRoot();
  let screen = '';
  const written = [];
  const w = createWatch({ roots: [{ account: 'A', dir }], prices: PRICES, terms: () => [{ term: 't1', account: 'A', session: SID }],
    screen: () => screen, write: (t, b) => { written.push([t, b]); return true; } });
  let r = w.cards();
  assert.equal(r.cards.length, 1);
  const c = r.cards[0];
  assert.equal(c.id, 'A:' + SID); assert.equal(c.term, 't1'); assert.equal(c.effort, 'xhigh'); assert.equal(c.project, 'Repo'); assert.equal(c.worktree, 'wt-a');
  assert.ok(!JSON.stringify(r).includes(dir), 'no absolute path in a reply');
  assert.ok(!('cwd' in c));
  assert.equal(c.perm, null);
  assert.equal(w.answer({ account: 'A', session: SID, key: '1' }).err, 'stale');
  fs.appendFileSync(file, asst('m3', [{ type: 'text', text: 'Még egy.' }], U));
  screen = 'Do you want to make this edit?\n❯ 1. Yes\n  2. No';
  r = w.cards();
  assert.equal(r.cards[0].last.slice(-1)[0], 'Még egy.');
  assert.equal(r.cards[0].tokens.output, 300);
  assert.equal(r.cards[0].canAnswer, true);
  assert.deepEqual(w.answer({ account: 'A', session: SID, key: '2' }), { ok: true });
  assert.deepEqual(written, [['t1', '2']]);
  assert.equal(w.answer({ account: 'A', session: SID, key: '5' }).err, 'stale');
  assert.equal(w.answer({ account: 'A', session: 'x', key: '1' }).err, 'bad-request');
  assert.equal(w.answer({ account: 'B', session: SID, key: '1' }).err, 'not-found');
  // standalone (no write): the prompt shows, the buttons do not answer
  const ro = createWatch({ roots: [{ account: 'A', dir }], prices: PRICES, terms: () => [{ term: 't1', account: 'A', session: SID }], screen: () => screen });
  assert.equal(ro.cards().cards[0].canAnswer, false);
  assert.equal(ro.answer({ account: 'A', session: SID, key: '1' }).err, 'unavailable');
  // an old, unlinked transcript is not a running session
  const old = createWatch({ roots: [{ account: 'A', dir }], prices: PRICES, now: () => Date.now() + 60 * 60 * 1000 });
  assert.equal(old.cards().cards.length, 0);
});

test('cards fmt: the spec rows the left half shows', () => {
  const { dir } = tmpRoot();
  const c = createWatch({ roots: [{ account: 'A', dir }], prices: PRICES }).cards().cards[0];
  const rows = fmt.rows(c);
  assert.deepEqual(rows.map(r => r[0]), ['model', 'effort', 'tokens', 'cost', 'price', 'economy', 'env', 'folder', 'branch', 'context']);
  assert.match(rows.find(r => r[0] === 'context')[2], /K \/ 1\.00M · 2,1%/);
  assert.equal(fmt.tok(1530), '1.5K'); assert.equal(fmt.tok(2500000), '2.50M');
});

test('serve: the page, the cards, and nothing for a foreign Host', async () => {
  const { dir } = tmpRoot();
  process.env.VRG_SESSIONS_ROOTS = 'A=' + dir;
  const { server } = require('../serve.js');
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const get = (p, host) => new Promise((res, rej) => http.get({ host: '127.0.0.1', port, path: p, headers: { host: host || '127.0.0.1:8814' } }, r => {
    let b = ''; r.on('data', d => { b += d; }); r.on('end', () => res({ status: r.statusCode, body: b }));
  }).on('error', rej));
  try {
    // the server checks its own configured port (8814 by default), so this test sends that Host
    assert.equal((await get('/api/cards')).status, 200);
    const j = JSON.parse((await get('/api/cards')).body);
    assert.equal(j.cards.length, 1);
    assert.match((await get('/')).body, /Munkamenet-figyelő/);
    assert.equal((await get('/api/cards', 'evil.example:8814')).status, 403);
    assert.equal((await get('/../stats.js')).status, 404);
  } finally { server.close(); delete process.env.VRG_SESSIONS_ROOTS; }
});
