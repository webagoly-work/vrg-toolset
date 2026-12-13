// chronicle.test.js - the devline chronicle (chronicle.js): the registry, log.md batches and git become lanes, forks,
// nodes and joins; the drawing puts them where they belong; the automaton under it wakes where a node lands.
//   node --test tools/living/chronicle.test.js   (living.test.js runs it too)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const C = require('./chronicle.js');

const hasGit = (() => { try { cp.execFileSync('git', ['--version'], { stdio: 'ignore' }); return true; } catch (e) { return false; } })();
function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); }
const T = (hm) => { const d = new Date('2026-12-13T00:00:00'); const [h, m] = hm.split(':').map(Number); d.setHours(h, m, 0, 0); return d.getTime(); };

// a throwaway repo: main, dn/amber merged, dn/birch open, dn/cedar merged and deleted
function makeRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-chron-'));
  const g = (args, at) => cp.execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main'].concat(args),
    { cwd: dir, stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8', env: Object.assign({}, process.env, at ? { GIT_AUTHOR_DATE: new Date(at).toISOString(), GIT_COMMITTER_DATE: new Date(at).toISOString() } : {}) });
  let n = 0;
  const commit = (msg, at) => { fs.writeFileSync(path.join(dir, 'f' + (n++) + '.txt'), msg); g(['add', '-A']); g(['commit', '-q', '-m', msg], at); };
  g(['init', '-q']);
  g(['checkout', '-q', '-b', 'main']);
  commit('base 1', T('04:00'));
  commit('base 2', T('04:50'));
  g(['branch', 'dn/amber']); g(['branch', 'dn/birch']); g(['branch', 'dn/cedar']);
  g(['checkout', '-q', 'dn/amber']); commit('amber 1', T('05:30')); commit('amber 2', T('06:10'));
  g(['checkout', '-q', 'dn/birch']); commit('birch 1', T('05:40'));
  g(['checkout', '-q', 'dn/cedar']); commit('cedar 1', T('05:20'));
  g(['checkout', '-q', 'main']);
  g(['merge', '-q', '--no-ff', '-m', "Merge branch 'dn/cedar'", 'dn/cedar'], T('05:50'));
  g(['merge', '-q', '--no-ff', '-m', "Merge branch 'dn/amber'", 'dn/amber'], T('06:30'));
  g(['branch', '-q', '-D', 'dn/cedar']);
  return dir;
}
const reg = (dir) => [
  { code: 'Amber', repo: 'planner', repoPath: dir, base: 'main', branch: 'dn/amber', created: T('05:15'), status: 'closed' },
  { code: 'Birch', repo: 'planner', repoPath: dir, base: 'main', branch: 'dn/birch', created: T('05:16'), status: 'active' },
  { code: 'Cedar', repo: 'planner', repoPath: dir, base: 'main', branch: 'dn/cedar', created: T('05:10'), status: 'active' },
];

test('chronicle: log.md batches - a bare time lands after the devline started, across midnight; a dated line keeps its date', () => {
  const ref = T('23:30');
  const e = C.parseLog('﻿# Birch log\n\n- 23:50 batch 1: chronicle\n- 00:40 · batch 2 · commits ab12\nno time here\n- 2026-12-14 06:05 batch 3\n', ref);
  assert.strictEqual(e.length, 3);
  assert.strictEqual(e[0].t, T('23:50'));
  assert.strictEqual(e[1].t, T('00:40') + 86400e3, 'past midnight: the next day');
  assert.ok(e[1].text.startsWith('batch 2'));
  assert.strictEqual(e[2].t, T('06:05') + 86400e3);
  assert.deepStrictEqual(C.parseLog(null, ref), []);
});

test('chronicle: the registry and git become lanes - forks, commits, joins; a deleted branch is found by its merge', { skip: !hasGit && 'no git here' }, () => {
  const dir = makeRepo();
  const logs = { Birch: '# Birch log\n- 05:45 batch 1: chronicle drawn\n' };
  const m = C.buildModel(reg(dir), { now: T('07:00'), readLog: (d) => logs[d.code] || null });
  assert.strictEqual(m.format, 'vrg-chronicle');
  assert.strictEqual(m.bases.length, 1, 'one repo, one base');
  const lane = (c) => m.lanes.find((l) => l.code === c);
  assert.deepStrictEqual(lane('Amber').nodes.map((n) => n.s), ['amber 1', 'amber 2']);
  assert.strictEqual(lane('Amber').joins.length, 1);
  assert.strictEqual(lane('Amber').end, T('06:30'), 'a closed, merged lane ends at its merge');
  assert.strictEqual(lane('Amber').fork.t, T('05:15'), 'the fork is when the worktree was made');
  assert.deepStrictEqual(lane('Birch').nodes.map((n) => n.kind), ['commit', 'batch']);
  assert.strictEqual(lane('Birch').joins.length, 0);
  assert.strictEqual(lane('Birch').end, T('07:00'), 'an open lane runs to now');
  assert.deepStrictEqual(lane('Cedar').nodes.map((n) => n.s), ['cedar 1'], 'deleted branch: its commits come through the merge');
  assert.strictEqual(lane('Cedar').joins[0].t, T('05:50'));
  const merges = m.bases[0].nodes.filter((n) => n.kind === 'merge');
  assert.deepStrictEqual(merges.map((n) => n.from), ['Cedar', 'Amber']);
  assert.ok(!m.bases[0].nodes.some((n) => /^base/.test(n.s)), 'base history from before the night stays out of the window');
  assert.ok(m.t0 < T('05:10') && m.t1 === T('07:00'));
});

test('chronicle: the drawing - one track per lane, names, nodes at their time; a replay cursor hides what has not happened yet', { skip: !hasGit && 'no git here' }, () => {
  const dir = makeRepo();
  const m = C.buildModel(reg(dir), { now: T('07:00'), readLog: (d) => d.code === 'Birch' ? '- 05:45 batch 1\n' : null });
  const cols = 90, rows = 18;
  const ch = C.createChronicle(cols, rows * 2, { rnd: rng(3) });
  ch.setModel(m); ch.feed(m.t1); ch.draw(m.t1);
  const lines = C.renderAscii(ch, cols, rows);
  const L = ch.layout();
  const row = (code) => lines[L.tracks.find((t) => t.kind === 'lane' && t.ref.code === code).y >> 1];
  assert.ok(lines[L.tracks[0].y >> 1].startsWith('planner main'), 'the base has its name');
  assert.match(row('Amber'), /^ Amber ✓/, 'a merged lane is ticked');
  assert.match(row('Birch'), /^ Birch\s/);
  assert.ok(lines.join('').includes('*'), 'merges are drawn on the base');
  assert.ok(lines.join('').includes('|'), 'the batch is drawn');
  const xBirch = L.X(T('05:40'));
  assert.strictEqual(row('Birch')[xBirch], 'o', 'birch 1 sits at its time on its lane');
  // the same night at 05:35: Birch has forked but not committed, Amber has not merged yet
  const ch2 = C.createChronicle(cols, rows * 2, { rnd: rng(3) });
  ch2.setModel(m); ch2.feed(T('05:35')); ch2.draw(T('05:35'));
  const l2 = C.renderAscii(ch2, cols, rows);
  assert.notStrictEqual(l2[L.tracks.find((t) => t.ref.code === 'Birch').y >> 1][xBirch], 'o');
  assert.ok(!l2.join('').includes('|'), 'the 05:45 batch has not happened yet');
  // switches: batches off hides the batch, names off drops the names
  ch.setSwitch('batches', false); ch.setSwitch('labels', false); ch.draw(m.t1);
  const l3 = C.renderAscii(ch, cols, rows);
  assert.ok(!l3.join('').includes('|'));
  assert.ok(!l3.join('\n').includes('Amber'));
  assert.deepStrictEqual(C.TOGGLES.map((t) => t[0]), ['w', 'b', 'n', 'x']);
});

test('chronicle: the weather - a node pours energy where it lands; the long past stays quiet; weather off is black', { skip: !hasGit && 'no git here' }, () => {
  const dir = makeRepo();
  const m = C.buildModel(reg(dir), { now: T('07:00'), readLog: () => null });
  const ch = C.createChronicle(80, 40, { rnd: rng(5) });
  ch.setModel(m);
  const lit = () => { let n = 0; for (let i = 0; i < 80 * 40; i++) { const c = ch.field.colorAt(i); if (c[0] + c[1] + c[2] > 60) n++; } return n; };
  ch.feed(m.t1, m.t1 + 1);                                    // everything is history: nothing pours in
  for (let k = 0; k < 10; k++) ch.step();
  assert.strictEqual(lit(), 0, 'history alone does not light the field');
  const ch2 = C.createChronicle(80, 40, { rnd: rng(5) });
  ch2.setModel(m); ch2.feed(m.t1);
  for (let k = 0; k < 10; k++) ch2.step();
  let near = 0; const L = ch2.layout(), y = L.tracks.find((t) => t.ref.code === 'Amber').y, x = L.X(T('06:10'));
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const c = ch2.field.colorAt((y + dy) * 80 + x + dx); if (c[0] + c[1] + c[2] > 60) near++; }
  assert.ok(near > 5, 'amber 2 lit its spot: ' + near);
  ch2.setSwitch('weather', false); ch2.draw(m.t1);
  for (let i = 0; i < 80 * 40; i++) if (!ch2.glyphAt(i)) assert.deepStrictEqual(ch2.colorAt(i), [0, 0, 0]);
});

test('chronicle: the CLI reads a night folder and prints a frame', { skip: !hasGit && 'no git here' }, () => {
  const dir = makeRepo();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-chron-state-'));
  const night = path.join(root, '2026-12-12'); fs.mkdirSync(path.join(night, 'Birch'), { recursive: true });
  fs.writeFileSync(path.join(night, 'devlines.json'), '﻿' + JSON.stringify(reg(dir).map((d) => Object.assign({}, d, { created: new Date(d.created).toISOString() }))));
  fs.writeFileSync(path.join(night, 'Birch', 'log.md'), '# Birch log\n- 05:45 batch 1\n');
  const out = cp.execFileSync(process.execPath, [path.join(__dirname, 'chronicle.js'), '--state', root, '--frames', '5', '--ascii', '--now', new Date(T('07:00')).toISOString(), '--replay', '1'], { encoding: 'utf8' });
  assert.match(out, /planner main/);
  assert.match(out, / Birch/);
  assert.match(out, /köteg/, 'the legend is Hungarian');
  const js = JSON.parse(cp.execFileSync(process.execPath, [path.join(__dirname, 'chronicle.js'), '--state', root, '--json', '--now', new Date(T('07:00')).toISOString()], { encoding: 'utf8' }));
  assert.strictEqual(js.lanes.find((l) => l.code === 'Birch').nodes.filter((n) => n.kind === 'batch').length, 1, 'the log is read from the state folder');
});

// ---- the page view (Cedar, Dev Night 2026-12-12 batch 3): /chronicle and /chronicle.json on the living server ----
test('chronicle: loadNight reads the newest night, stripText leaves no text', { skip: !hasGit && 'no git here' }, () => {
  const dir = makeRepo();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-chron-state-'));
  const night = path.join(root, '2026-12-12'); fs.mkdirSync(path.join(night, 'Birch'), { recursive: true });
  fs.writeFileSync(path.join(night, 'devlines.json'), JSON.stringify(reg(dir).map((d) => Object.assign({}, d, { created: new Date(d.created).toISOString() }))));
  fs.writeFileSync(path.join(night, 'Birch', 'log.md'), '- 05:45 batch 1 secret words\n');
  const m = C.loadNight({ state: root, now: T('07:00') });
  assert.strictEqual(m.night, '2026-12-12');
  assert.deepStrictEqual(m.lanes.map((l) => l.code), ['Amber', 'Birch', 'Cedar']);
  assert.strictEqual(C.loadNight({ state: path.join(root, 'nothing') }), null, 'no registry: null');
  const s = JSON.stringify(C.stripText(m));
  assert.ok(!/secret words|amber 1|Merge branch/.test(s), 'no subjects, log lines or merge messages');
  assert.ok(JSON.stringify(m).includes('secret words'), 'the full model has them');
});

async function servePage(args, root) {
  const port = 19000 + Math.floor(Math.random() * 900);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-chron-page-'));
  const file = path.join(dir, 'p.rec');
  fs.writeFileSync(file, [JSON.stringify({ format: 'vrg-living-rec', version: 1, cols: 40, rows: 12, fps: 10, braille: false, t0: 1e12, started: 'x' }),
    JSON.stringify({ t: 0, size: [40, 12] }), JSON.stringify({ t: 5000, s: 1e12 + 5000, d: 'x' })].join('\n') + '\n');
  const p = cp.spawn(process.execPath, [path.join(__dirname, 'living.js'), '--play', file, '--serve', String(port), '--headless', '--token', 'tk', '--bind', '127.0.0.1', '--chronicle-state', root].concat(args),
    { env: Object.assign({}, process.env, { VRG_LIVE_REPLAY_FILE: path.join(dir, 'replay-now.json') }) });
  let err = ''; p.stderr.on('data', (d) => { err += d; });
  for (let i = 0; i < 100 && !/chronicle page/.test(err); i++) await new Promise((r) => setTimeout(r, 50));
  const get = (u, headers) => new Promise((resolve, reject) => require('http').get({ host: '127.0.0.1', port, path: u, headers: headers || {} }, (res) => {
    let b = ''; res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ code: res.statusCode, type: res.headers['content-type'], body: b }));
  }).on('error', reject));
  return { p, err: () => err, get };
}
test('chronicle page: the living server serves /chronicle and its model; this PC without the token, a proxy only with it', { skip: !hasGit && 'no git here' }, async () => {
  const dir = makeRepo();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-chron-state-'));
  const night = path.join(root, '2026-12-12'); fs.mkdirSync(path.join(night, 'Birch'), { recursive: true });
  fs.writeFileSync(path.join(night, 'devlines.json'), JSON.stringify(reg(dir).map((d) => Object.assign({}, d, { created: new Date(d.created).toISOString() }))));
  fs.writeFileSync(path.join(night, 'Birch', 'log.md'), '- 05:45 batch 1 words\n');
  let s = await servePage([], root);
  try {
    assert.match(s.err(), /devline chronicle page: http:\/\/localhost:\d+\/chronicle/);
    const page = await s.get('/chronicle');
    assert.strictEqual(page.code, 200); assert.match(page.type, /text\/html/);
    assert.match(page.body, /Dev Night krónika/); assert.match(page.body, /chronicle\.json/);
    const j = await s.get('/chronicle.json');
    assert.strictEqual(j.code, 200);
    const m = JSON.parse(j.body);
    assert.strictEqual(m.format, 'vrg-chronicle');
    assert.deepStrictEqual(m.lanes.map((l) => l.code), ['Amber', 'Birch', 'Cedar']);
    assert.ok(m.lanes[0].joins.length && m.bases[0].nodes.some((n) => n.kind === 'merge' && n.from === 'Amber'), 'forks, joins and merges travel');
    assert.ok(m.lanes.find((l) => l.code === 'Birch').nodes.some((n) => n.kind === 'batch'), 'log.md batches travel');
    assert.strictEqual((await s.get('/chronicle.json', { 'x-forwarded-for': '10.0.0.9' })).code, 403, 'through a proxy: token needed');
    assert.strictEqual((await s.get('/chronicle.json', { 'cf-connecting-ip': '1.2.3.4' })).code, 403, 'through a tunnel: token needed');
    assert.strictEqual((await s.get('/chronicle.json?k=tk', { 'x-forwarded-for': '10.0.0.9' })).code, 200, 'with the token: fine');
    assert.strictEqual((await s.get('/')).code, 403, 'the phone page keeps its token');
  } finally { s.p.kill(); }
  s = await servePage(['--no-labels'], root);
  try {
    const m = JSON.parse((await s.get('/chronicle.json')).body);
    assert.ok(m.lanes.length === 3 && !/words|amber 1|Merge branch/.test(JSON.stringify(m)), '--no-labels: no text');
  } finally { s.p.kill(); }
});
