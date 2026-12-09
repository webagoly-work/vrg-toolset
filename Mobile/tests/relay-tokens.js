#!/usr/bin/env node
// Mobile/tests/relay-tokens.js — Tokenek (WP M76): today's Claude Code token use and the running sessions for tokens.list
// (relay-tokens.js). Fixture transcripts in a throwaway folder: today's and yesterday's messages, a message written twice
// (counted once), a subagent transcript, an append between two asks (read incrementally), the day rolling over at
// midnight, and that nothing in the answer is an absolute path or a prompt.
//
//   node Mobile/tests/relay-tokens.js
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const REPO = path.resolve(__dirname, '..', '..');
const T = require(path.join(REPO, 'Planner/projects/varler-planner/tools/relay-tokens.js'));

let fails = 0, count = 0;
const ok = (c, m) => { count++; console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };

const PRICES = { format: 'vrg-session-prices', version: 1, usdHuf: 400, fallback: 'sonnet', models: [
  { id: 'opus', match: 'opus', input: 5, output: 25, cacheWrite: 6.25, cacheRead: 0.5, window: 1000000 },
  { id: 'sonnet', match: 'sonnet', input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.2, window: 1000000 },
] };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-tokens-'));
const rootA = path.join(tmp, 'A'), rootB = path.join(tmp, 'B');
const S1 = '11111111-2222-3333-4444-555555555555';
const S2 = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const proj = path.join(rootA, 'projects', '-secret-home-folder-myrepo');
fs.mkdirSync(proj, { recursive: true });
fs.mkdirSync(path.join(rootB, 'projects'), { recursive: true });

// "now" is 2026-12-09 15:30 local; yesterday 23:50 does not count, today 09:10 and 15:20 do
const NOW = new Date(2026, 11, 9, 15, 30, 0).getTime();
const at = (h, m, d = 9) => new Date(2026, 11, d, h, m, 0).toISOString();
const asst = (id, ts, model, u) => JSON.stringify({ type: 'assistant', timestamp: ts, cwd: '/secret/home/folder/myrepo',
  message: { id, model, role: 'assistant', content: [{ type: 'text', text: 'válasz' }], usage: u } });
const user = (ts, text) => JSON.stringify({ type: 'user', timestamp: ts, cwd: '/secret/home/folder/myrepo', message: { role: 'user', content: text } });

const f1 = path.join(proj, S1 + '.jsonl');
fs.writeFileSync(f1, [
  user(at(23, 40, 8), 'tegnapi kérdés'),
  asst('msg_y', at(23, 50, 8), 'claude-opus-5-5', { input_tokens: 999, output_tokens: 999 }),
  user(at(9, 0), 'Titkos első prompt a mai napra'),
  asst('msg_a', at(9, 10), 'claude-opus-5-5', { input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 1000, cache_read_input_tokens: 4000 }),
  asst('msg_a', at(9, 10), 'claude-opus-5-5', { input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 1000, cache_read_input_tokens: 4000 }),
  asst('msg_b', at(15, 20), 'claude-opus-5-5', { input_tokens: 10, output_tokens: 200, cache_read_input_tokens: 5000 }),
].join('\n') + '\n');
// a subagent of the same session
const sub = path.join(proj, S1, 'subagents');
fs.mkdirSync(sub, { recursive: true });
fs.writeFileSync(path.join(sub, 'agent-x.jsonl'), asst('msg_s', at(10, 5), 'claude-sonnet-5-5', { input_tokens: 1000, output_tokens: 1000 }) + '\n');
const now = () => NOW;
// the files must look changed today (mtime ≥ today's midnight) and within SessionWatch's 15 minutes
const touch = (f, ms) => fs.utimesSync(f, ms / 1000, ms / 1000);
touch(f1, NOW - 60000); touch(path.join(sub, 'agent-x.jsonl'), NOW - 3600000);

(async () => {
  // ---- helpers
  ok(T.dayOf(NOW) === '2026-12-09', 'dayOf gives the local date');
  ok(T.dayStart(NOW) === new Date(2026, 11, 9).getTime(), 'dayStart is local midnight');
  const r0 = T.roots({ VRG_SESSIONS_ROOTS: `A=${rootA};B=${rootB}` });
  ok(r0.length === 2 && r0[0].dir === rootA && r0[1].account === 'B', 'roots: VRG_SESSIONS_ROOTS replaces the defaults');
  ok(T.roots({}).length === 2 && T.roots({}).every(r => path.isAbsolute(r.dir)), 'roots: account A and B by default');

  // ---- the first ask
  const tk = T.createTokens({ roots: [{ account: 'A', dir: rootA }, { account: 'B', dir: rootB }], now, prices: PRICES });
  const a = tk.list();
  ok(a.ok && a.on && a.day === '2026-12-09' && a.rate === 400, 'answer: ok, on, the day, the rate');
  const t = a.today.tokens;
  // msg_a once (100+50+1000+4000) + msg_b (10+200+5000) + msg_s (1000+1000); not msg_y (yesterday)
  ok(t.input === 1110 && t.output === 1250 && t.cacheWrite === 1000 && t.cacheRead === 9000, 'today: yesterday left out, a repeated message id counted once, the subagent counted');
  ok(t.total === 12360, 'today: total = all four kinds');
  // opus: in 110*5 + out 250*25 + cw 1000*6.25 + cr 9000*0.5 = 550+6250+6250+4500 = 17550 /1e6 = 0.01755; sonnet: 1000*2+1000*10 = 0.012
  ok(a.today.usd === 0.0296, 'today: priced per model (opus $0.01755 + sonnet $0.012), 4 decimals = $0.0296, got ' + a.today.usd);
  ok(a.today.huf === Math.round(0.02955 * 400), 'today: HUF at the price table rate');
  ok(a.today.sessions === 1, 'today: one session (the subagent belongs to it)');
  ok(a.today.hours.length === 24 && a.today.hours[9] === 5150 && a.today.hours[10] === 2000 && a.today.hours[15] === 5210, 'today: hourly buckets');
  ok(a.sessions.length === 1, 'sessions: the running one from SessionWatch');
  const s = a.sessions[0];
  ok(s.id === 'A:11111111' && s.account === 'A' && s.project === 'myrepo', 'session: short id, account, folder name only');
  ok(s.live === true && s.tokens.total > 0 && s.context.used > 0, 'session: live, tokens, context fill');
  const raw = JSON.stringify(a);
  ok(!raw.includes('/secret') && !raw.includes(tmp) && !raw.includes(S1), 'no absolute path and no full session id in the answer');
  ok(!raw.includes('válasz') && !raw.includes('Titkos'), 'no reply text, and no prompt but the title (here the first prompt, yesterday\'s)');
  ok(s.title.length <= 90, 'title at most 90 characters');

  // ---- an append is read incrementally; the same message again is not counted again
  fs.appendFileSync(f1, asst('msg_c', at(15, 25), 'claude-opus-5-5', { input_tokens: 5, output_tokens: 5 }) + '\n'
    + asst('msg_b', at(15, 20), 'claude-opus-5-5', { input_tokens: 10, output_tokens: 200, cache_read_input_tokens: 5000 }) + '\n');
  touch(f1, NOW - 1000);
  const b = tk.list();
  ok(b.today.tokens.total === 12370, 'append: only the new message (10 tokens) is added');

  // ---- a half-written last line waits for the rest
  fs.appendFileSync(f1, asst('msg_d', at(15, 26), 'claude-opus-5-5', { input_tokens: 7, output_tokens: 3 }).slice(0, 40));
  touch(f1, NOW - 500);
  ok(tk.list().today.tokens.total === 12370, 'a half-written line is not counted yet');
  fs.appendFileSync(f1, asst('msg_d', at(15, 26), 'claude-opus-5-5', { input_tokens: 7, output_tokens: 3 }).slice(40) + '\n');
  touch(f1, NOW - 400);
  ok(tk.list().today.tokens.total === 12380, '…and counted once it is complete');

  // ---- the day rolls over at midnight
  let clock = NOW;
  const d = T.createDay({ now: () => clock });
  d.feedLines([asst('m1', at(12, 0), 'claude-opus-5-5', { input_tokens: 10 })], 'A:x');
  ok(d.snapshot(PRICES).tokens.total === 10, 'createDay counts a message of today');
  clock = new Date(2026, 11, 10, 0, 5).getTime();
  const nd = d.snapshot(PRICES);
  ok(nd.day === '2026-12-10' && nd.tokens.total === 0 && nd.sessions === 0, 'after midnight a new day starts from zero');
  d.feedLines([asst('m1', at(12, 0), 'claude-opus-5-5', { input_tokens: 10 })], 'A:x');
  ok(d.snapshot(PRICES).tokens.total === 0, 'yesterday\'s message does not count on the new day');
  d.feedLines(['not json', '', JSON.stringify({ type: 'assistant', message: { usage: {} } })], 'A:x');
  ok(d.snapshot(PRICES).tokens.total === 0, 'broken lines and entries without a time are skipped');

  // ---- no transcripts at all
  const empty = T.createTokens({ roots: [{ account: 'A', dir: path.join(tmp, 'none') }], now, prices: PRICES }).list();
  ok(empty.ok && empty.today.tokens.total === 0 && empty.sessions.length === 0, 'no transcripts: ok, zero, no sessions');

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\n${count - fails}/${count} ok`);
  process.exit(fails ? 1 : 0);
})();
