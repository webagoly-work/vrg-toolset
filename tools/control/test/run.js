#!/usr/bin/env node
// tools/control/test/run.js - the review loop's PC side (MULTI-LEVEL-CONTROL VZ-02, VZ-04, VZ-07; WP M74 Átnézés).
//   formats: each format validates, unknown format / newer version refused, the shared fixtures (Mobile/tests/fixtures) pass;
//   push.js: an item per .md, dedupe by sha, decision rows read by the Stack's parser with their A/B/C, client held, secrets refused;
//   relay-review.js (the module): list/body/answer/seen/browse/request and every refusal of §3.7;
//   apply.js: against a throwaway git repo in the temp folder: writes one line, one-file commit, idempotent, refuses a changed row.
//
//   node tools/control/test/run.js
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..', '..');
const F = require('../formats');
const push = require('../../review/push');
const apply = require('../../review/apply');
const RR = require(path.join(REPO, 'Planner/projects/varler-planner/tools/relay-review.js'));
const FX = path.join(REPO, 'Mobile', 'tests', 'fixtures');

let fails = 0, count = 0;
const ok = (c, m) => { count++; console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-review-'));
const nonce = () => crypto.randomBytes(12).toString('hex');
const git = (repo, args) => execFileSync('git', ['-C', repo].concat(args), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

// ---- formats ----
console.log('formats');
const fxItem = JSON.parse(fs.readFileSync(path.join(FX, 'review-item-v1.json'), 'utf8'));
const fxAnswer = JSON.parse(fs.readFileSync(path.join(FX, 'review-answer-v1.json'), 'utf8'));
const fxList = JSON.parse(fs.readFileSync(path.join(FX, 'review-list-v1.json'), 'utf8'));
ok(F.validate(fxItem).ok, 'fixture review-item-v1 is a valid vrg-review-item');
ok(F.validate(fxAnswer).ok, 'fixture review-answer-v1 is a valid vrg-review-answer');
ok(fxList.type === 'review' && fxList.payload.ok && fxList.payload.items.length >= 2, 'fixture review-list-v1 is a relay review message');
ok(fxList.payload.items[0].sha256 === fxItem.body.sha256 && fxList.payload.items[0].id === fxItem.id, 'the list fixture names the item fixture');
ok(!F.validate(Object.assign({}, fxItem, { format: 'vrg-review-thing' })).ok, 'an unknown format is refused');
const newer = F.validate(Object.assign({}, fxItem, { version: 2 }));
ok(!newer.ok && /newer/.test(newer.errors[0]), 'a newer version is refused: ' + newer.errors[0]);
ok(!F.validate(fxItem, 'vrg-review-answer').ok, 'the wanted format is enforced');
ok(!F.validate(Object.assign({}, fxItem, { kind: 'memo' })).ok, 'a kind outside the list is refused');
ok(!F.validate(Object.assign({}, fxItem, { body: Object.assign({}, fxItem.body, { file: '../x.md' }) })).ok, 'body.file must be items/<id>.md');
const twoDefaults = JSON.parse(JSON.stringify(fxItem)); twoDefaults.decisions[0].options.forEach(o => { o.default = true; });
ok(!F.validate(twoDefaults).ok, 'two defaults in one decision are refused');
ok(!F.validate(Object.assign({}, fxAnswer, { option: 'G' })).ok && !F.validate(Object.assign({}, fxAnswer, { note: 'x'.repeat(201) })).ok, 'answer: option A-F, note ≤ 200');
ok(F.validate({ format: 'vrg-push-manifest', version: 1, target: 'review', at: fxItem.at, items: [{ id: fxItem.id, sha256: fxItem.body.sha256 }] }).ok, 'a push manifest validates');
ok(F.validate({ format: 'vrg-review-applied', version: 1, answers: { 'ri-x-1': { state: 'applied' } } }).ok, 'an applied record validates');

// ---- push.js ----
console.log('push.js');
const DIR = path.join(TMP, 'review');
const src = path.join(TMP, 'src'); fs.mkdirSync(src, { recursive: true });
fs.writeFileSync(path.join(src, '99-MORNING.md'), '# Reggeli összefoglaló\n\nMinden rendben.\n');
fs.writeFileSync(path.join(src, 'notes.md'), 'nincs címsor\n');
fs.mkdirSync(path.join(src, 'jobs', 'kiss'), { recursive: true });
fs.writeFileSync(path.join(src, 'jobs', 'kiss', 'ajanlat.md'), '# Kiss ház\n');
fs.writeFileSync(path.join(src, 'marked.md'), '<!-- privacy: client -->\n# Ügyfél\n');
fs.writeFileSync(path.join(src, 'secret-token.md'), '# x\n');
const r1 = push.pushAll([path.join(src, '99-MORNING.md'), path.join(src, 'notes.md'), path.join(REPO, 'docs/control/DECISIONS.md')], { dir: DIR });
ok(r1.ok && r1.results.every(r => r.ok && !r.skipped), 'three files pushed');
const morning = JSON.parse(fs.readFileSync(path.join(DIR, 'items', r1.results[0].id + '.json'), 'utf8'));
ok(F.validate(morning).ok && morning.kind === 'brief' && morning.title === 'Reggeli összefoglaló' && morning.privacy === 'internal', 'a morning brief: kind brief, title from # heading, internal');
ok(fs.readFileSync(path.join(DIR, morning.body.file), 'utf8').startsWith('# Reggeli'), 'the .md copy sits at body.file');
ok(r1.manifest && F.validate(r1.manifest).ok && r1.manifest.items.length === 3, 'one manifest lists the three');
const dec = JSON.parse(fs.readFileSync(path.join(DIR, 'items', r1.results[2].id + '.json'), 'utf8'));
ok(dec.kind === 'decision' && dec.decisions.length === 9 && dec.decisions[0].id === 'CTL-Q1', 'DECISIONS.md: kind decision, the nine CTL rows');
ok(dec.decisions[0].question === 'Is an answer given on the phone final?' && dec.decisions[0].options.map(o => o.key).join('') === 'ABC', 'a table row: the question cell and the A/B/C columns');
ok(dec.decisions[0].options[0].default && dec.decisions[2].options[1].default && !dec.decisions[2].options[0].default, 'default = "recommended" (CTL-Q3 B), else the bold column (A)');
ok(dec.decisions[0].file === 'docs/control/DECISIONS.md' && dec.decisions[0].line === 18, 'each decision keeps its file and line');
const r2 = push.pushAll([path.join(src, '99-MORNING.md')], { dir: DIR });
ok(r2.ok && r2.results[0].skipped && !r2.manifest, 'the same sha again is skipped, no manifest');
const rc = push.pushAll([path.join(src, 'jobs', 'kiss', 'ajanlat.md'), path.join(src, 'marked.md')], { dir: DIR });
ok(rc.results.every(r => r.ok && r.privacy === 'client'), 'a jobs\\ file and a "privacy: client" file become client items');
const rs = push.pushFile(path.join(src, 'secret-token.md'), { dir: DIR });
ok(!rs.ok && /titok/.test(rs.reason), 'a secret-looking name is refused');
ok(!push.pushFile(path.join(src, 'x.txt'), { dir: DIR }).ok, 'only .md');
ok(push.optionsOf(['A) első B) második'], { line: 1, id: 'X-Q1', title: 'X-Q1 · Melyik?', block: 'X-Q1 Melyik? A) első B) második (ajánlott)' }).options[1].default, 'a prose row: "A) … B) …", the recommended one is default');

// ---- relay-review.js ----
console.log('relay-review.js');
const roots = RR.loadRoots(path.join(REPO, 'Mobile/catalogue/review-roots.json'), { repo: REPO, full: TMP });
ok(roots.map(r => r.id).join(',') === 'go,docs,night', 'the roots file: go, docs, night');
const rv = RR.createReview({ dir: DIR, roots });
const L = rv.list();
ok(L.ok && L.items.length === 3 && L.items.every(i => !('md' in i)), 'list: the three internal items, no bodies');
ok(!L.items.some(i => /kiss|ugyfel/.test(i.id)), 'client items are not listed');
ok(L.roots.length === 3 && !('abs' in L.roots[0]), 'roots go out without their paths');
const decH = L.items.find(i => i.id === dec.id);
ok(decH.decisions.length === 9 && decH.answers.length === 0 && decH.seen === false, 'the decision item header: 9 decisions, no answers, unseen');
const B = rv.body(dec.id);
ok(B.ok && B.sha256 === dec.body.sha256 && B.md.includes('CTL-Q1'), 'body: the .md, with its sha');
ok(!rv.body(rc.results[0].id).ok, 'a client item has no body');
ok(!rv.body('ri-../../etc').ok && !rv.body('../x').ok, 'a bad id never reaches a path');
fs.appendFileSync(path.join(DIR, 'items', morning.id + '.md'), 'tampered\n');
ok(rv.body(morning.id).code === 409, 'a body changed on disk is refused (sha)');
const base = { item: dec.id, itemSha: dec.body.sha256, decision: 'CTL-Q6', option: 'A', note: 'jó így', nonce: nonce() };
ok(rv.answer(Object.assign({}, base, { itemSha: 'f'.repeat(64) })).code === 409, 'answer: sha mismatch refused');
ok(rv.answer(Object.assign({}, base, { decision: 'CTL-Q99' })).code === 404, 'answer: a decision not in the item refused');
ok(rv.answer(Object.assign({}, base, { option: 'D' })).code === 400, 'answer: an option not among the keys refused');
ok(rv.answer(Object.assign({}, base, { nonce: 'x' })).code === 400, 'answer: a bad nonce refused');
ok(rv.answer(Object.assign({}, base, { item: rc.results[0].id })).code === 404, 'answer: a client item refused');
const a1 = rv.answer(base, 'Teszt telefon');
ok(a1.ok && a1.state === 'held' && a1.key === dec.id + '-1', 'answer: written, held for the PC');
ok(rv.answer(base).code === 409, 'answer: the same nonce again refused');
const saved = JSON.parse(fs.readFileSync(path.join(DIR, 'answers', a1.key + '.json'), 'utf8'));
ok(F.validate(saved).ok && saved.device === 'Teszt telefon' && saved.note === 'jó így', 'the answer file is a vrg-review-answer with device and note');
ok(rv.answer(Object.assign({}, base, { note: 'a\u0007b' + 'x'.repeat(300), nonce: nonce(), decision: 'CTL-Q7' })).ok &&
  JSON.parse(fs.readFileSync(path.join(DIR, 'answers', dec.id + '-2.json'), 'utf8')).note.length === 200, 'the note: control characters out, cut to 200');
ok(rv.list().items.find(i => i.id === dec.id).answers.find(a => a.decision === 'CTL-Q6').state === 'held', 'list shows the answer as held');
ok(rv.seen(dec.id).ok && rv.list().items.find(i => i.id === dec.id).seen, 'seen marks the item');
fs.mkdirSync(path.join(TMP, 'night', 'runs'), { recursive: true });
fs.writeFileSync(path.join(TMP, 'night', 'runs', 'report.md'), '# Éjjeli jelentés\n');
fs.writeFileSync(path.join(TMP, 'night', '.env.md'), 'x');
const br = rv.browse({ root: 'night', rel: '' });
ok(br.ok && br.dirs.includes('runs') && !br.files.some(f => f.name.startsWith('.')), 'browse: folders and .md files, no dot files');
ok(rv.browse({ root: 'night', rel: 'runs' }).files[0].name === 'report.md', 'browse a sub-folder');
ok(rv.browse({ root: 'go', rel: '' }).files.every(f => /^GO-/.test(f.name)) && rv.browse({ root: 'go', rel: '' }).dirs.length === 0, 'go: only GO-*.md, no folders');
for (const [root, rel] of [['night', '../src'], ['night', '/etc/passwd'], ['docs', '..'], ['nope', 'x.md'], ['go', 'docs/README.md'], ['night', 'runs/../../src/99-MORNING.md']])
  ok(!rv.request({ root, rel }).ok, `request refused: ${root} ${rel}`);
fs.symlinkSync(src, path.join(TMP, 'night', 'out'));
ok(!rv.request({ root: 'night', rel: 'out/99-MORNING.md' }).ok, 'request refused: a symlink out of the root');
ok(!rv.request({ root: 'go', rel: 'README.md' }).ok, 'request refused: a root-level file that is not GO-*.md');
const rq = rv.request({ root: 'night', rel: 'runs/report.md' });
ok(rq.ok && !rq.skipped && rv.list().items.some(i => i.id === rq.id), 'request: the .md becomes a listed item');
ok(rv.request({ root: 'night', rel: 'runs/report.md' }).skipped, 'request again: skipped (same sha)');
const sc = RR.createReview({ dir: DIR, roots });
ok(sc.scan().length === 0, 'scan: the first look only learns');
push.pushFile(path.join(src, 'notes.md'), { dir: DIR, kind: 'log', prefix: 'Új · ' }); // same sha: skipped
fs.writeFileSync(path.join(src, 'new.md'), '# Friss\n');
const pn = push.pushFile(path.join(src, 'new.md'), { dir: DIR });
const s2 = sc.scan();
ok(s2.length === 1 && s2[0].id === pn.id && s2[0].title === 'Friss', 'scan: one new item, with kind and title');

// ---- apply.js, against a throwaway repo ----
console.log('apply.js');
const TR = path.join(TMP, 'repo');
fs.mkdirSync(path.join(TR, 'docs', 'control'), { recursive: true });
fs.copyFileSync(path.join(REPO, 'docs/control/DECISIONS.md'), path.join(TR, 'docs/control/DECISIONS.md'));
fs.writeFileSync(path.join(TR, 'other.txt'), 'untouched\n');
git(TR, ['init', '-q', '-b', 'main']); git(TR, ['config', 'user.email', 't@t']); git(TR, ['config', 'user.name', 'T']);
git(TR, ['add', '-A']); git(TR, ['commit', '-qm', 'init']);
fs.writeFileSync(path.join(TR, 'other.txt'), 'changed but not ours\n');
let P = apply.pending(DIR);
const held = P.filter(x => x.state === 'held');
ok(held.length === 2 && held.every(x => x.item.id === dec.id), 'pending: two held answers (CTL-Q6, CTL-Q7)');
const res = apply.confirm({ dir: DIR, repo: TR, keys: [a1.key], ledger: null });
ok(res.ok && res.results[0].state === 'applied' && res.results[0].commit, 'confirm one: applied and committed');
const after = fs.readFileSync(path.join(TR, 'docs/control/DECISIONS.md'), 'utf8');
ok(/> \*\*CTL-Q6\*\* answered \d{4}-\d\d-\d\d: \*\*A\*\*/.test(after) && /telefonról/.test(after), 'the answer line is under the row, in the gateway\'s style');
ok(git(TR, ['log', '-1', '--format=%s']) === 'decision(CTL-Q6): A (telefonról)', 'commit message: decision(<id>): <option> (telefonról)');
ok(git(TR, ['show', '--name-only', '--format=', 'HEAD']) === 'docs/control/DECISIONS.md', 'the commit holds that one file');
ok(git(TR, ['status', '--porcelain']).includes('other.txt'), 'other changes stay uncommitted');
const Ls = require(path.join(REPO, 'Stack/lib/layers'));
ok(Ls.parseDecisionFile(after, 'docs/control/DECISIONS.md').items.get('CTL-Q6').answered, 'the Stack now reads CTL-Q6 as answered');
const again = apply.confirm({ dir: DIR, repo: TR, keys: [a1.key], ledger: null });
ok(again.results[0].skipped && git(TR, ['rev-list', '--count', 'HEAD']) === '2', 'idempotent: the same answer again changes nothing');
ok(rv.list().items.find(i => i.id === dec.id).answers.find(a => a.decision === 'CTL-Q6').state === 'applied', 'the relay now tells the phone "applied"');
ok(rv.answer(Object.assign({}, base, { option: 'B', nonce: nonce() })).code === 409, 'a new answer to an applied decision is refused');
// a row answered on the PC meanwhile: the gateway refuses, the record says why
fs.writeFileSync(path.join(TR, 'docs/control/DECISIONS.md'), after.replace('| CTL-Q7 | What may', '| CTL-Q7 | (answered on the PC) What may'));
const r7 = apply.confirm({ dir: DIR, repo: TR, all: true, ledger: null });
ok(!r7.ok && r7.results[0].state === 'refused' && /already answered/.test(r7.results[0].reason), 'a row answered meanwhile: refused, nothing written');
ok(apply.pending(DIR).find(x => x.key === dec.id + '-2').state === 'refused', 'pending shows it refused');
// a newer answer supersedes a held one
rv.answer(Object.assign({}, base, { decision: 'CTL-Q8', option: 'B', nonce: nonce() }));
rv.answer(Object.assign({}, base, { decision: 'CTL-Q8', option: 'C', nonce: nonce() }));
P = apply.pending(DIR).filter(x => x.answer.decision === 'CTL-Q8');
ok(P.map(x => x.state).sort().join(',') === 'held,superseded' && P.find(x => x.state === 'held').answer.option === 'C', 'two answers to one decision: the newer is held, the older superseded');
const r8 = apply.confirm({ dir: DIR, repo: TR, all: true, commit: false, ledger: null });
ok(r8.ok && r8.results.length === 1 && !r8.results[0].commit && /CTL-Q8\*\* answered .*\*\*C\*\*/.test(fs.readFileSync(path.join(TR, 'docs/control/DECISIONS.md'), 'utf8')), '--no-commit writes the line only');
ok(F.validate(JSON.parse(fs.readFileSync(path.join(DIR, 'applied.json'), 'utf8'))).ok, 'applied.json is a valid vrg-review-applied');

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${count - fails}/${count} ok` + (fails ? `, ${fails} FAILED` : ''));
process.exit(fails ? 1 : 0);
