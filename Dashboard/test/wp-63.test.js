// WP-63: the Vezérlő's section 3 = the Munkamenet-figyelő (SessionWatch/, standalone first). Here: the Asztal's half — claudeterm knows
// which transcript each of its terminals runs (a Vezérlő send gets --session-id, a resume its id, a fork none), writes an answer only to
// a linked terminal; the gate and the sessions module pass the id; main and preload register watch.cards / watch.answer; the page loads
// the shared card code and the controller draws section 3 next to the untouched section 2.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { createClaudeTerm } = require('../shell/lib/claudeterm.js');
const { createGate } = require('../shell/lib/gate.js');
const { createSessions } = require('../shell/lib/sessions.js');
const { createWatch } = require('../../SessionWatch/watch.js');

const DASH = path.resolve(__dirname, '..');
const SID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const read = f => fs.readFileSync(path.join(DASH, f), 'utf8');

function fakePty() {
  const on = {}, writes = [];
  let n = 0;
  return {
    writes,
    on: (ev, cb) => { on[ev] = cb; },
    open: () => ({ term: 't' + (++n) }),
    write: (term, text) => { writes.push([term, text]); return true; },
    data: (term, data) => on.data && on.data({ term, data }),
    exit: term => on.exit && on.exit({ term }),
  };
}

test('claudeterm: the link table, the screen, and writes only to a linked terminal', () => {
  const pty = fakePty();
  const ct = createClaudeTerm({ pty, repo: os.tmpdir() });
  const a = ct.open({ account: 'B', cwd: os.tmpdir(), session: SID });
  const b = ct.open({ account: 'A', cwd: os.tmpdir() });
  assert.deepEqual(ct.linked(), [{ term: a.term, account: 'B', session: SID }]);
  pty.data(a.term, 'Do you want to proceed?\n❯ 1. Yes\n  2. No');
  assert.match(ct.screen(a.term), /proceed/);
  assert.equal(ct.write(a.term, '1'), true);
  assert.equal(ct.write(b.term, '1'), false);
  assert.deepEqual(pty.writes, [[a.term, '1']]);
  ct.open({ account: 'A', cwd: os.tmpdir(), session: '../not-an-id' });
  assert.equal(ct.linked().length, 1);
  pty.exit(a.term);
  assert.deepEqual(ct.linked(), []);
});

test('the gate starts a Vezérlő session with a fresh --session-id and links it', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-wp63-'));
  const calls = [];
  const pf = {
    loadIndex: () => ({}), analyze: () => ({ verdict: 'context', score: 0.9, intent: 'build', model: 'sonnet', anchors: [], signals: [], reasons: [] }),
    dress: t => ({ prompt: '[x]\n' + t, parts: {}, length: 0 }),
  };
  const g = createGate({ prefilter: () => pf, repo: tmp, full: tmp, freeDir: path.join(tmp, 'free'), inboxDir: path.join(tmp, 'in'),
    claudeterm: { open: o => { calls.push(o); return { term: 't1' }; } }, recentStore: { get: () => [], set: () => {} } });
  const r = g.send({ text: 'GO MOBILE hol tartunk?', account: 'A' });
  assert.equal(r.term, 't1');
  const o = calls[0];
  assert.match(o.session, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const i = o.extraArgs.indexOf('--session-id');
  assert.ok(i >= 0 && o.extraArgs[i + 1] === o.session, JSON.stringify(o.extraArgs));
  assert.deepEqual(o.extraArgs.slice(i + 2), ['--model', 'sonnet']);
  g.send({ text: 'GO MOBILE megint', account: 'A' });
  assert.notEqual(calls[1].session, o.session);
});

test('sessions.resume names the resumed id; a fork (new id) names none', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-wp63s-'));
  const proj = path.join(dir, 'projects', 'p'); fs.mkdirSync(proj, { recursive: true });
  const file = path.join(proj, SID + '.jsonl');
  fs.writeFileSync(file, JSON.stringify({ type: 'user', cwd: dir, message: { content: 'hello' } }) + '\n');
  const past = Date.now() / 1000 - 3600; fs.utimesSync(file, past, past);
  const calls = [];
  const s = createSessions({ roots: [{ account: 'A', dir }], claudeterm: { open: o => { calls.push(o); return { term: 't1' }; } }, repo: dir });
  s.resume({ account: 'A', session: SID });
  s.resume({ account: 'A', session: SID, fork: true });
  assert.equal(calls[0].session, SID);
  assert.equal('session' in calls[1], false);
});

test('a linked Asztal terminal shows its prompt on the card and the card answers it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-wp63w-'));
  const proj = path.join(dir, 'projects', 'p'); fs.mkdirSync(proj, { recursive: true });
  fs.writeFileSync(path.join(proj, SID + '.jsonl'), JSON.stringify({ type: 'assistant', message: { id: 'm', model: 'claude-sonnet-5-5', content: [{ type: 'text', text: 'Futtatom.' }], usage: { input_tokens: 5, output_tokens: 5 } } }) + '\n');
  const pty = fakePty();
  const ct = createClaudeTerm({ pty, repo: dir });
  const t = ct.open({ account: 'A', cwd: dir, session: SID }).term;
  pty.data(t, '\x1b[1mDo you want to proceed?\x1b[0m\r\n❯ 1. Yes\r\n  2. Yes, and don\'t ask again\r\n  3. No\r\n');
  const w = createWatch({ roots: [{ account: 'A', dir }], terms: () => ct.linked(), screen: x => ct.screen(x), write: (x, b) => ct.write(x, b) });
  const c = w.cards().cards[0];
  assert.equal(c.canAnswer, true);
  assert.deepEqual(c.perm.options.map(o => o.key), ['1', '2', '3']);
  assert.deepEqual(w.answer({ account: 'A', session: SID, key: '3' }), { ok: true });
  assert.deepEqual(pty.writes, [[t, '3']]);
});

test('wiring: main + preload register watch.*, the page loads the card code, the controller draws section 3 and keeps section 2', () => {
  const main = read('shell/main.js'), pre = read('shell/preload.js'), html = read('page/vrg-desktop.html'), ctl = read('page/panes/controller.js');
  assert.match(main, /ipc\.register\('watch', 'cards', \{\}/);
  assert.match(main, /ipc\.register\('watch', 'answer', \{ account: sessAcc, session: sessId, key: types\.enum\('1'/);
  assert.match(pre, /watch: \{[\s\S]*?cards: \(\) => call\('watch', 'cards'/);
  assert.match(html, /<script src="\.\.\/\.\.\/SessionWatch\/cards\.js"><\/script>/);
  assert.match(html, /href="\.\.\/\.\.\/SessionWatch\/cards\.css"/);
  assert.match(ctl, /el\('section', 's3'\)/);
  assert.match(ctl, /Hamarosan: a vezérlő második része\./, 'section 2 stays the Founder\'s placeholder');
  assert.match(ctl, /root\.append\(s1, s2, s3\)/);
  assert.match(ctl, /clearTimeout\(this\.watchTimer\)/);
  assert.ok(fs.existsSync(path.join(DASH, '..', 'SessionWatch', 'cards.js')));
});
