// node --test Helper/test — the Segéd: the knowledge base builder, the engine (questions, commands, language), the server's
// guards, the drawing overlay's crop, and the real repo as a smoke test. Fixtures only for the exact answers (a fixed clock).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');

const KB = require('../kb/build.js');
const H = require('../engine/helper.js');
const AN = require('../page/annotate.js');
const REPO = path.resolve(__dirname, '..', '..');
const voice = JSON.parse(fs.readFileSync(path.join(REPO, 'Voice', 'command', 'commands.json'), 'utf8'));
const helperCmds = JSON.parse(fs.readFileSync(path.join(REPO, 'Helper', 'engine', 'commands.json'), 'utf8'));

/* ------------------------------------------------------------------ a small world with a fixed clock */
const NOW = new Date(2026, 11, 7, 12, 0, 0);                  // 2026-12-07 12:00 local
const at = (d, h = 10) => new Date(2026, 11, d, h, 0, 0).toISOString();
const subjectsDoc = { format: 'vrg-helper-subjects', version: 1, subjects: [
  { id: 'planner', hu: 'Varler Planner', en: 'Varler Planner', aliases: ['planner', 'tervező'], paths: ['Planner/'], go: 'GO-PLANNER.md', catalog: ['planner'] },
  { id: 'mobile', hu: 'VRG Mobile', en: 'VRG Mobile', aliases: ['mobile', 'mobil', 'telefon'], paths: ['Mobile/'], decisions: ['docs/mobile/DECISIONS.md'], mobile: ['planner'] },
  { id: 'city', hu: 'VRG Kódváros', en: 'VRG Code City', aliases: ['kódváros', 'code city'], paths: ['CodeCity/'] },
  { id: 'technician', hu: 'Technician Pack', en: 'Technician Pack', aliases: ['technician pack', 'servicekit'], paths: ['ServiceKit/'], branch: 'wt/technician-pack' },
] };
const catalog = { items: [
  { id: 'planner', title: { hu: 'Varler Planner', en: 'Varler Planner' }, type: 'application', status: 'live', from: ['dir:Planner'] },
  { id: 'codecity', title: { hu: 'VRG Kódváros', en: 'VRG Code City' }, type: 'application', qualifier: 'the code as a 3D city', status: 'beta', from: ['dir:CodeCity'] },
  { id: 'map', title: { hu: 'VRG Térkép', en: 'VRG Map' }, type: 'application', qualifier: 'offline map', status: 'beta', from: ['dir:Map'] },
  { id: 'notes-view', title: { hu: 'Fejlesztői jegyzet', en: 'Dev notes' }, type: 'view', status: 'dev', from: [] },
] };
const featureText = `
  val PLANNER = FeatureInfo(
        "planner", "Varler Planner", "A Planner a telefonon.", "▦", Group.WORK, Stage.BETA, "M39", setOf(Need.RELAY),
  )
  val AIRDECK = FeatureInfo(
        "airdeck", "Légegér", "Giroszkópos egér és billentyűzet.", "🖱", Group.CONTROL, Stage.LIVE, "M0", setOf(Need.BLUETOOTH),
  )`;
const commits = [
  { sha: 'a000001', date: at(7, 9), title: 'Mobile M76: the Segéd page', branch: '', files: ['Mobile/android/feature-helper/A.kt'] },
  { sha: 'a000002', date: at(6), title: 'Planner: wall snapping', branch: '', files: ['Planner/src/03-geometry.js', 'Planner/tests/x.js'] },
  { sha: 'a000003', date: at(6, 8), title: 'Kódváros: night lights', branch: '', files: ['CodeCity/city.js'] },
  { sha: 'a000004', date: at(2), title: 'Légegér: gyro filter', branch: '', files: ['Mobile/android/feature-airdeck/Deck.kt'] },
  { sha: 'a000005', date: at(1), title: 'ServiceKit SK-4: reversible install', branch: 'wt/technician-pack', files: ['ServiceKit/core/kit.ps1'] },
  { sha: 'a000006', date: new Date(2026, 10, 1, 12).toISOString(), title: 'Planner: the first plan', branch: '', files: ['Planner/README.md'] },
];
const decisions = [
  { id: 'D-200', title: 'Where does the Segéd live on the phone?', file: 'docs/mobile/DECISIONS.md', line: 12, state: 'open' },
  { id: 'D-201', title: 'Its glyph', file: 'docs/mobile/DECISIONS.md', line: 14, state: 'default' },
];
const lines = [{ id: 'city', name: 'Kódváros live mode', brief: 'The code as a city', status: 'active', hu: 'aktív', open: true, next: 'tune the night lights', remaining: ['parked tuning'], last: at(6), quiet: 1, kind: undefined }];
const fixture = () => KB.build({ repo: REPO, now: NOW, head: 'abc1234', subjectsDoc, catalog, featureText, commits: commits.map(c => Object.assign({}, c)), decisions: decisions.map(d => Object.assign({}, d)),
  wpLog: '## WP-68 The Kokpit\'s Path view (Útvonal) (2026-11-29, cloud session)\n## WP-67 The 1×1 window face (2026-11-29, local session)\n', lines: lines.map(l => Object.assign({}, l)), goPurpose: () => 'the open Planner work' });
const engine = (kb = fixture()) => H.create({ kb, voice, helper: helperCmds });
const ask = (q, o = {}) => engine().ask(q, Object.assign({ now: NOW.getTime() }, o));

/* ------------------------------------------------------------------ the builder */
test('build: format, version and sources', () => {
  const kb = fixture();
  assert.equal(kb.format, 'vrg-helper-kb'); assert.equal(kb.version, 1); assert.equal(kb.head, 'abc1234');
  assert.deepEqual(kb.sources, { git: true, catalog: true, mobile: true, decisions: true, desktopLog: true, devlog: true });
  assert.equal(kb.historyFrom, '2026-11-01');
});
test('build: commits land on every subject whose path holds a file; counts over 7 and 30 days', () => {
  const kb = fixture(), s = id => kb.subjects.find(x => x.id === id);
  assert.equal(s('planner').last.sha, 'a000002'); assert.equal(s('planner').n7, 1); assert.equal(s('planner').nAll, 2);
  assert.equal(s('mobile').last.sha, 'a000001'); assert.equal(s('mobile').nAll, 2);
  assert.deepEqual(kb.commits[0].subjects, ['mobile']);
  assert.equal(s('technician').last.branch, 'wt/technician-pack');
  assert.equal(s('technician').branch, 'wt/technician-pack');
});
test('build: catalog units join their line (by id, or by the same folder); others become their own subject', () => {
  const kb = fixture(), s = id => kb.subjects.find(x => x.id === id);
  assert.equal(s('planner').status, 'live');
  assert.equal(s('city').unit, 'codecity', 'joined by its folder');
  assert.ok(s('city').aliases.includes('VRG Code City'));
  assert.ok(s('u:map'), 'a unit with a folder of its own');
  assert.equal(kb.units.find(u => u.id === 'notes-view').subject, '', 'no folder, no subject: still answerable as a unit');
});
test('build: Mobile features join their line or become m:<id>; decisions land on the subject of their file', () => {
  const kb = fixture(), s = id => kb.subjects.find(x => x.id === id);
  assert.deepEqual(s('mobile').mobile.map(m => m.id), ['planner']);
  assert.equal(s('m:airdeck').mobile[0].stage, 'live');
  assert.deepEqual(s('mobile').open.map(d => d.id), ['D-200', 'D-201']);
  assert.equal(kb.decisions[0].subject, 'mobile');
});
test('gitLog: records, the branch of side-line commits, newest first', () => {
  const out = '\x1ea000002\x1f2026-12-06T10:00:00+01:00\x1forigin/main\x1fPlanner: x\nPlanner/a.js\n\n' +
    '\x1eb000009\x1f2026-12-06T11:00:00+01:00\x1forigin/wt/technician-pack\x1fSK: y\nServiceKit/k.ps1\n';
  const run = args => args[0] === 'rev-list' ? 'a000002\n' : out;
  const c = KB.gitLog('/x', { run });
  assert.deepEqual(c.map(x => [x.sha, x.branch]), [['b000009', 'wt/technician-pack'], ['a000002', '']]);
  assert.deepEqual(c[1].files, ['Planner/a.js']);
  assert.equal(KB.gitLog('/x', { run: () => { throw new Error('no git'); } }), null);
});
test('parsers: the Mobile catalogue, the Desktop WP log, the DevLog lines', () => {
  assert.deepEqual(KB.mobileFeatures(featureText).map(f => [f.id, f.stage, f.wp]), [['planner', 'beta', 'M39'], ['airdeck', 'live', 'M0']]);
  assert.deepEqual(KB.desktopWps('## WP-67 Face (2026-11-29, local)\n## WP-68 Path (2026-11-29, cloud)\n').map(w => w.id), ['WP-68', 'WP-67']);
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hlp-')), 'metro-data.js');
  fs.writeFileSync(f, 'window.METRO = ' + JSON.stringify({ lines: [{ id: 'p', name: 'Planner', status: 'active', hu: 'aktív', next: 'x', remaining: [], last: '2026-12-01' }, { id: 'unsorted', pseudo: true }] }) + ';');
  assert.deepEqual(KB.devlogLines(f).map(l => l.id), ['p']);
  fs.writeFileSync(f, 'while(true){}');
  assert.equal(KB.devlogLines(f), null, 'a runaway file times out instead of hanging the build');
  assert.equal(KB.devlogLines(f + '.none'), null);
});

/* ------------------------------------------------------------------ the engine: questions */
test('engine: refuses what it cannot read', () => {
  assert.throws(() => H.create({ kb: { format: 'other' } }), /vrg-helper-kb/);
  assert.throws(() => H.create({ kb: Object.assign(fixture(), { version: 2 }) }), /newer/);
});
test('ask: when did we last work on X (Hungarian, inflected names)', () => {
  const r = ask('Mikor dolgoztunk utoljára a Plannerén?');
  assert.equal(r.kind, 'answer'); assert.equal(r.intent, 'lastWork'); assert.equal(r.subject.id, 'planner'); assert.equal(r.lang, 'hu');
  assert.match(r.text, /tegnap \(2026-12-06\)/); assert.match(r.text, /wall snapping/);
  assert.equal(ask('mikor volt utoljára fejlesztés a kódvárosban').subject.id, 'city');
});
test('ask: when did we last work on X (English); work on a side branch says so', () => {
  const r = ask('when did we last work on the technician pack');
  assert.equal(r.lang, 'en'); assert.equal(r.subject.id, 'technician');
  assert.match(r.text, /6 days ago \(2026-12-01, on branch wt\/technician-pack\)/);
});
test('ask: the latest development, overall', () => {
  for (const q of ['Mi volt az utolsó fejlesztés?', 'what was our last development']) {
    const r = ask(q);
    assert.equal(r.intent, 'lastDev', q); assert.match(r.text, /Segéd page/); assert.ok(r.items.length >= 5);
  }
});
test('ask: the state of a line joins status, phone stage, last work, open decisions, codephrase', () => {
  const r = ask('Mi a helyzet a Plannerrel?');
  assert.equal(r.intent, 'state'); assert.match(r.text, /Varler Planner — kész/); assert.match(r.text, /GO PLANNER/);
  const m = ask('hogy áll a mobil');
  assert.equal(m.subject.id, 'mobile'); assert.match(m.text, /1 nyitott döntés/);
  assert.match(m.facts.map(f => f.k + f.v).join(), /Telefon/);
});
test('ask: the state of a line with a DevLog line says its next step', () => {
  const r = ask('mi a helyzet a kódvárossal');
  assert.match(r.text, /DevLog/); assert.match(r.text, /tune the night lights/);
});
test('ask: open decisions, of one subject and overall', () => {
  const r = ask('Mi van nyitva a Mobile-on?');
  assert.equal(r.intent, 'open'); assert.deepEqual(r.items.map(i => i.title.split(' ')[0]), ['D-200', 'D-201']);
  assert.match(r.text, /1 kérdés válaszra vár; .*A érvényes/);
  assert.match(ask('what is open').text, /1 open decision/);
});
test('ask: a period (yesterday, this week), overall and per subject', () => {
  const y = ask('Mit csináltunk tegnap?');
  assert.equal(y.intent, 'period'); assert.match(y.text, /^Tegnap: 2 commit/);
  assert.match(ask('what did we do this week').text, /5 commits/);   // Dec 1 – Dec 7
  assert.match(ask('mit csináltunk ezen a héten a mobilon').text, /VRG Mobile\): 2 commit/);
  assert.match(ask('mi történt az elmúlt 3 napban').text, /3 napban: 3 commit/);
});
test('ask: where is, what is (a line, a phone feature, a catalog unit)', () => {
  assert.match(ask('Hol van a Technician Pack?').text, /ServiceKit\/.*wt\/technician-pack ágon/);
  const a = ask('mi az a Légegér');
  assert.equal(a.intent, 'what'); assert.match(a.text, /Giroszkópos/); assert.match(a.text, /kész/);
  assert.match(ask('what is the code city').text, /3D city|Code City/);
  assert.match(ask('mi az a térkép').text, /offline map/);
});
test('ask: a bare name is a question about its state; help; nonsense', () => {
  assert.equal(ask('Planner').intent, 'state');
  assert.equal(ask('mit tudsz').intent, 'help');
  const u = ask('xyzzy plugh');
  assert.equal(u.kind, 'unknown'); assert.ok(u.follow.length);
  assert.equal(ask('').kind, 'unknown');
});
test('ask: the language follows the question, or the one asked for', () => {
  assert.equal(ask('state of the planner').lang, 'en');
  assert.equal(ask('state of the planner', { lang: 'hu' }).lang, 'hu');
});
test('ask: a stale knowledge base says so', () => {
  const r = ask('Planner', { now: NOW.getTime() + 5 * 864e5 });
  assert.match(r.note, /5 napos/);
});

/* ------------------------------------------------------------------ the engine: commands */
test('commands: open goes to the line\'s own catalog unit, under its title', () => {
  const r = ask('nyisd meg a Kódvárost');
  assert.equal(r.kind, 'command'); assert.equal(r.act, 'open'); assert.equal(r.slots.target.value, 'codecity');
  assert.equal(r.text, 'Megnyitás: VRG Kódváros.');
  assert.equal(ask('open the planner').slots.target.value, 'planner');
});
test('commands: save and copy ask first; screenshot and circle do not', () => {
  assert.deepEqual([ask('mentsd el').act, ask('mentsd el').confirm], ['helper.save', true]);
  assert.deepEqual([ask('készíts másolatot').act, ask('készíts másolatot').confirm], ['helper.copy', true]);
  assert.deepEqual([ask('screenshot').act, ask('screenshot').confirm], ['helper.shot', false]);
  assert.equal(ask('karikázd be').act, 'helper.circle');
});
test('commands: search is answered here, from the knowledge base', () => {
  const r = ask('keresd meg gyro');
  assert.equal(r.kind, 'answer'); assert.equal(r.intent, 'search'); assert.match(r.items.map(i => i.title).join(), /gyro filter/);
});
test('commands vs questions: a question word or a cue phrase keeps it a question', () => {
  assert.equal(ask('what is open').kind, 'answer');
  assert.equal(ask('open decisions').intent, 'open');
  assert.equal(ask('mi volt az utolsó fejlesztés').kind, 'answer');
});
test('engine works without any command registry (answers only)', () => {
  const h = H.create({ kb: fixture() });
  assert.equal(h.ask('Planner', { now: NOW.getTime() }).intent, 'state');
  assert.notEqual(h.ask('nyisd meg a plannert', { now: NOW.getTime() }).kind, 'command');
});

/* ------------------------------------------------------------------ the generated command file, the drawing overlay */
test('engine/commands.js is current with commands.json', () => {
  const B = require('../engine/build.js');
  assert.equal(fs.readFileSync(B.OUT, 'utf8'), B.render(JSON.parse(fs.readFileSync(B.SRC, 'utf8'))));
});
test('annotate: the crop is the last ring with a margin, clamped to the picture', () => {
  const marks = [{ tool: 'ring', pts: [[10, 10], [20, 20]] }, { tool: 'pen', pts: [[0, 0], [5, 5]] }, { tool: 'ring', pts: [[100, 50], [200, 150]] }];
  assert.deepEqual(AN.cropBox(marks, 1000, 800), { x: 88, y: 38, w: 124, h: 124 });
  assert.deepEqual(AN.cropBox([{ tool: 'ring', pts: [[0, 0], [990, 790]] }], 1000, 800), { x: 0, y: 0, w: 1000, h: 800 });
  assert.equal(AN.cropBox([{ tool: 'pen', pts: [[1, 1], [9, 9]] }], 100, 100), null);
  assert.equal(AN.cropBox([{ tool: 'ring', pts: [[5, 5], [5, 5]] }], 100, 100), null, 'a tap is no ring');
});

/* ------------------------------------------------------------------ the server's guards */
test('serve: answers on localhost only, serves only its folders', async () => {
  const S = require('../serve.js');
  const call = (method, url, host, body) => new Promise(res => {
    const req = new (require('events'))(); Object.assign(req, { method, url, headers: { host } });
    const out = { code: 0, body: '' };
    const resp = { writeHead: c => { out.code = c; }, end: b => { out.body = String(b || ''); res(out); } };
    S.handler(req, resp);
    process.nextTick(() => { if (body != null) req.emit('data', JSON.stringify(body)); req.emit('end'); });
  });
  assert.equal((await call('GET', '/api/kb', 'evil.example:8824')).code, 403);
  assert.equal((await call('GET', '/Helper/../.git/config', 'localhost:8824')).code, 404);
  assert.equal((await call('GET', '/Planner/README.md', 'localhost:8824')).code, 404);
  assert.equal((await call('GET', '/Helper/helper.html', 'localhost:8824')).code, 200);
  const a = await call('POST', '/api/ask', '127.0.0.1:8824', { text: 'mit tudsz' });
  assert.equal(a.code, 200); assert.equal(JSON.parse(a.body).intent, 'help');
  assert.equal((await call('POST', '/api/ask', 'localhost', { text: 5 })).code, 400);
});

/* ------------------------------------------------------------------ the real repo */
test('the real repo: subjects.json is sound and every line is in the knowledge base', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(REPO, 'Helper', 'kb', 'subjects.json'), 'utf8'));
  const ids = new Set(), cat = new Set(JSON.parse(fs.readFileSync(path.join(REPO, 'launcher', 'vrg-catalog.json'), 'utf8')).items.map(i => i.id));
  for (const s of doc.subjects) {
    assert.ok(!ids.has(s.id), 'duplicate id ' + s.id); ids.add(s.id);
    for (const c of s.catalog || []) assert.ok(cat.has(c), `${s.id}: catalog id ${c} is not in vrg-catalog.json`);
    if (s.branch) continue;   // built on another branch: its files are not here
    for (const p of s.paths) {
      const dir = path.join(REPO, path.dirname(p)), base = path.basename(p);
      assert.ok(fs.existsSync(path.join(REPO, p)) || (fs.existsSync(dir) && fs.readdirSync(dir).some(f => f.startsWith(base))), `${s.id}: path ${p} matches nothing`);
    }
    for (const f of [s.go, ...(s.decisions || [])].filter(Boolean)) assert.ok(fs.existsSync(path.join(REPO, f)), `${s.id}: ${f} is missing`);
  }
  const kb = KB.build({ repo: REPO });
  for (const id of ids) assert.ok(kb.subjects.some(s => s.id === id), id);
  assert.ok(kb.sources.catalog && kb.sources.mobile && kb.sources.decisions);
  assert.ok(kb.subjects.filter(s => s.kind === 'mobile').length > 10);
  const h = H.create({ kb, voice, helper: helperCmds });
  assert.equal(h.ask('Mi a helyzet a Plannerrel?').subject.id, 'planner');
  assert.equal(h.ask('nyisd meg a Kódvárost').slots.target.value, 'codecity');
});
