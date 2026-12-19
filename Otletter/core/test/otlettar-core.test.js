// node --test Otletter/core/test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const O = require('../otlettar-core.js');

const ROOT = path.join(__dirname, '..', '..');
// The real timeline is VRG content and stays in the Planner repo (HARNESS §6, §9). Where it is missing (the Ötlettér
// home in tech-service) the tests run on a small neutral fixture, and the three that compare with the real MindMap
// output are skipped.
const HAS_TL = fs.existsSync(path.join(ROOT, 'timeline', 'data.js'));
const NO_TL = !HAS_TL && 'Otletter/timeline/ is not here (VRG content, it stays in the Planner repo)';
const DATA = HAS_TL ? require(path.join(ROOT, 'timeline', 'data.js')) : require('./fixtures/garden-timeline.js');
const HEIGHTS = HAS_TL ? JSON.parse(fs.readFileSync(path.join(ROOT, 'timeline', 'heights.json'), 'utf8')) : {};
const MAP = HAS_TL ? JSON.parse(fs.readFileSync(path.join(ROOT, 'timeline', 'out', 'VRG_idea_timeline.mindmap.json'), 'utf8')) : null;
const LEGACY = fs.readFileSync(path.join(ROOT, 'legacy', 'otletter.html'), 'utf8');

// The prototype's own offline body code, cut out of the legacy page and run as it is.
function prototypeHelyiTest() {
  const a = LEGACY.indexOf('const FORMAK='), b = LEGACY.indexOf('/* ---------- állapot');
  assert.ok(a > 0 && b > a, 'the body code is found in Otletter/legacy/otletter.html');
  const ctx = {};
  vm.runInNewContext(LEGACY.slice(a, b) + '\nthis.helyiTest = helyiTest; this.hely = hely;', ctx);
  return ctx;
}
const plain = v => JSON.parse(JSON.stringify(v));

// ------------------------------------------------------------------ reader
test('reader: refuses an unknown format and an unknown version', () => {
  assert.throws(() => O.readStore({ format: 'vrg-mindmap', version: 1, ideas: [], links: [] }), /unknown format/);
  assert.throws(() => O.readStore({ version: 1, ideas: [], links: [] }), /unknown format/);
  assert.throws(() => O.readStore({ format: 'vrg-otlettar', version: 2, ideas: [], links: [] }), /unknown vrg-otlettar version/);
  assert.throws(() => O.readStore('[1,2]'), /not an object/);
  assert.throws(() => O.readAny({ kind: 'something', v: 1 }), /unknown input/);
  assert.throws(() => O.readAny({ tipus: 'masik', v: 1, otletek: [] }), /unknown capsule tipus/);
  assert.throws(() => O.readAny({ tipus: 'otletter', v: 2, otletek: [] }), /unknown capsule version/);
});

test('reader: checks ids, stages, link ends and kinds', () => {
  const base = { format: 'vrg-otlettar', version: 1, lanes: [] };
  const idea = { id: 'a', stage: 'idea', evidence: [] };
  assert.throws(() => O.readStore({ ...base, ideas: [idea, idea], links: [] }), /duplicate/);
  assert.throws(() => O.readStore({ ...base, ideas: [{ id: 'a', stage: 'nope', evidence: [] }], links: [] }), /unknown stage/);
  assert.throws(() => O.readStore({ ...base, ideas: [idea], links: [{ from: 'a', to: 'b', kind: 'dev' }] }), /unknown id/);
  assert.throws(() => O.readStore({ ...base, ideas: [idea, { ...idea, id: 'b' }], links: [{ from: 'a', to: 'b', kind: 'x' }] }), /unknown kind/);
  const s = O.readStore(JSON.stringify({ ...base, ideas: [idea], links: [] }));
  assert.equal(s.ideas[0].body.locked, false);
  assert.deepEqual(O.readStore(s), s);
});

// ------------------------------------------------------------------ bodies
test('bodyOf equals the prototype\'s offline helyiTest for the same text (and its re-roll)', () => {
  const P = prototypeHelyiTest();
  const texts = DATA.NODES.map(r => r[5]).concat([
    'Egy tüskés ferrofolyadék, ami a hangra rezeg', 'Álom egy kristályvárosról', 'Robot, ami fát ültet',
    'x', '   szóközök   között   ', 'Galaxis a szívben — közös utazás!', '🚀 emoji ötlet',
  ]);
  for (const t of texts) {
    assert.deepEqual(plain(O.bodyOf(t, null)), plain(P.helyiTest(t)), t);
    assert.deepEqual(plain(O.bodyOf(t, 1734600000000)), plain(P.helyiTest(t + '·' + 1734600000000)), t);
  }
  assert.deepEqual(plain(O.hely(O.hash('abcd1'))), plain(P.hely(O.hash('abcd1'))));
  assert.deepEqual(O.bodyOf('ugyanaz', 7), O.bodyOf('ugyanaz', 7), 'deterministic');
  assert.ok(O.FORMAK[O.bodyOf('valami új', null).forma]);
});

// ------------------------------------------------------------------ lifecycle + links
test('lifecycle: stages move only along the rules; anchored and built need evidence', () => {
  const s = O.newStore();
  const a = O.addIdea(s, 'Egy új ötlet a Tér számára', { now: 1, id: 'aaaa' });
  assert.equal(a.stage, 'seed');
  assert.throws(() => O.setStage(s, 'aaaa', 'built'), /not a lifecycle step/);
  O.setStage(s, 'aaaa', 'idea');
  assert.throws(() => O.setStage(s, 'aaaa', 'anchored'), /needs evidence/);
  O.addEvidence(s, 'aaaa', 'commit', 'abc1234');
  O.setStage(s, 'aaaa', 'anchored');
  O.setStage(s, 'aaaa', 'built', { fate: 'shipped' });
  assert.equal(a.fate, 'shipped');
  assert.throws(() => O.setStage(s, 'aaaa', 'seed'), /not a lifecycle step/);
  O.setStage(s, 'aaaa', 'dormant'); O.setStage(s, 'aaaa', 'idea');   // revival
  assert.throws(() => O.addEvidence(s, 'aaaa', 'rumour', 'x'), /unknown evidence kind/);
  assert.throws(() => O.updateIdea(s, 'aaaa', { stage: 'built' }), /cannot update stage/);
});

test('links: typed kinds, rel is always inferred, fusion makes fuse links; bodies re-roll and lock', () => {
  const s = O.newStore();
  O.addIdea(s, 'első ötlet', { now: 1, id: 'aaaa' }); O.addIdea(s, 'második ötlet', { now: 2, id: 'bbbb' });
  assert.equal(O.link(s, 'aaaa', 'bbbb', 'rel', false).inferred, true);
  assert.equal(O.link(s, 'aaaa', 'bbbb', 'rel'), null, 'no duplicate');
  assert.throws(() => O.link(s, 'aaaa', 'bbbb', 'loves'), /unknown link kind/);
  assert.throws(() => O.link(s, 'aaaa', 'zzzz', 'dev'), /no idea/);
  const c = O.fuse(s, 'aaaa', 'bbbb', { now: 3, id: 'cccc' });
  assert.deepEqual(c.parents, ['aaaa', 'bbbb']);
  assert.equal(s.links.filter(l => l.kind === 'fuse' && l.to === 'cccc').length, 2);
  O.rerollBody(s, 'cccc', 99);
  assert.equal(c.body.form, O.bodyOf(c.text, 99).forma);
  c.body.locked = true;
  assert.throws(() => O.rerollBody(s, 'cccc', 100), /locked/);
  assert.deepEqual(O.readStore(JSON.parse(O.serialize(s))), O.readStore(s));
});

// ------------------------------------------------------------------ timeline
test('timeline: data.js → store → rows loses nothing (type, evidence, fate, ~date, links)', () => {
  const s = O.importTimeline(DATA);
  assert.equal(s.ideas.length, DATA.NODES.length);
  assert.equal(s.links.length, DATA.LINKS.length);
  const back = O.toTimeline(s);
  assert.deepEqual(back.LANES, DATA.LANES);
  assert.deepEqual(back.NODES, DATA.NODES.map(r => r.slice()));
  assert.deepEqual(back.LINKS, DATA.LINKS.map(l => l.slice()));
  const kinds = new Set(s.ideas.flatMap(i => i.evidence.map(e => e.kind)));
  for (const k of ['commit', 'doc', 'mem', 'note', 'devline']) assert.ok(kinds.has(k), 'evidence kind ' + k);
  assert.ok(s.ideas.find(i => i.id === 'o1').dateInferred);
  assert.deepEqual(O.readStore(s), s);
});

test('timeline: data.js source text reads the same as require()', { skip: NO_TL }, () => {
  const src = fs.readFileSync(path.join(ROOT, 'timeline', 'data.js'), 'utf8');
  assert.deepEqual(plain(O.timelineFromSource(src)), plain(DATA));
});

test('timeline → store → MindMap map equals build.js output (nodes, links, lanes, layout)', { skip: NO_TL }, () => {
  const { doc, skipped } = O.toMindMap(O.importTimeline(DATA), { measured: HEIGHTS });
  assert.deepEqual(skipped, []);
  assert.equal(doc.nodes.length, MAP.nodes.length);
  assert.equal(doc.edges.length, MAP.edges.length);
  assert.deepEqual(doc.nodes.filter(n => n.id.startsWith('F_')).map(n => n.title), MAP.nodes.filter(n => n.id.startsWith('F_')).map(n => n.title));
  assert.deepEqual(doc, MAP);
});

test('MindMap map → store: a timeline map gives back its ideas, lanes, stages and links, and lays out the same', { skip: NO_TL }, () => {
  const s = O.importMindMap(MAP);
  assert.equal(s.ideas.length, DATA.NODES.length);
  assert.equal(s.links.length, DATA.LINKS.length);
  assert.deepEqual(s.lanes.map(l => l[0]), DATA.LANES.map(l => l[0]));
  const count = st => s.ideas.filter(i => i.stage === st).length;
  for (const [t, st] of Object.entries(O.TYPE_TO_STAGE)) assert.equal(count(st), DATA.NODES.filter(r => r[3] === t).length, st);
  const r = DATA.NODES.find(x => x[0] === 'i8'), i = s.ideas.find(x => x.id === 'i8');
  assert.equal(i.fate, r[7]); assert.equal(O.evidenceText(i.evidence), r[6]); assert.equal(i.text, r[5]);
  const measured = Object.fromEntries(MAP.nodes.map(n => [n.id, n.h]));
  assert.deepEqual(O.toMindMap(s, { measured }).doc, MAP);
});

test('MindMap map → store: an ordinary hand-made map gives bubbles and edges', () => {
  const map = { v: 1, nodes: [
    { id: 'F1', x: 0, y: 0, w: 500, h: 300, title: 'Keret', body: '' },
    { id: 'n1', x: 10, y: 50, w: 200, h: 80, title: 'Első', body: 'Valami szöveg', in: 'F1', tags: [] },
    { id: 'n2', x: 300, y: 50, w: 200, h: 80, title: 'Második', body: 'Más', tags: ['built'] },
  ], edges: [{ id: 'e1', a: 'n1', b: 'n2', label: '' }, { id: 'e2', a: 'n1', b: 'n2', layer: 'L_feed', label: '' }],
  layers: [{ id: 'L_feed', name: 'feed' }] };
  const s = O.importMindMap(map);
  assert.deepEqual(s.ideas.map(i => [i.id, i.lane, i.stage]), [['n1', 'F1', 'idea'], ['n2', null, 'built']]);
  assert.deepEqual(s.links.map(l => [l.kind, l.inferred]), [['rel', true], ['feed', false]]);
  assert.deepEqual(s.lanes, [['F1', 'Keret', '']]);
});

// ------------------------------------------------------------------ prototype + capsule
function prototypeList() {
  const P = prototypeHelyiTest();
  const texts = ['Fényfa a kertben', 'Hangra rezgő víz', 'Közös álom', 'Kristályrács a falon', 'Robotkert', 'Galaxis a zsebben'];
  return plain(texts.map((t, k) => {
    const id = 'mx' + (1000 + k).toString(36) + 'q';
    return { id, szoveg: t, test: P.helyiTest(t), hely: P.hely(O.hash(id)), ido: 1734000000000 + k * 60000,
      szulok: k === 4 ? ['mx' + (1000).toString(36) + 'q', 'mx' + (1001).toString(36) + 'q'] : [],
      magok: k === 0 ? [{ id: 'm1', cim: 'Kezdd kicsiben', szoveg: 'Egy cserép, egy fény.' }] : [] };
  }));   // plain(): the objects were made in the vm's realm
}

test('prototype localStorage list → store: bodies kept and locked, parents become fuse links', () => {
  const list = prototypeList();
  const s = O.readAny(list);
  assert.equal(s.ideas.length, 6);
  assert.equal(s.links.filter(l => l.kind === 'fuse').length, 2);
  assert.ok(s.ideas.every(i => i.body.locked && i.body.legacy));
  assert.equal(s.ideas[0].seeds[0].title, 'Kezdd kicsiben');
  assert.equal(O.importPrototype([{ id: 'x' }, null, { id: 'y', szoveg: '  ' }]).ideas.length, 0, 'empty ideas skipped');
});

test('capsule → store → capsule keeps every idea (packed as base64url + zlib, like the prototype)', async () => {
  const caps = { tipus: 'otletter', v: 1, ido: 1734600000000, otletek: prototypeList() };
  const text = await O.packCapsule(caps);
  assert.match(text, /^[A-Za-z0-9_-]+$/);
  const opened = await O.unpackCapsule(text);
  assert.deepEqual(opened, caps);
  const s = O.readAny(opened);
  const again = O.toCapsule(s, { now: caps.ido });
  assert.deepEqual(again, caps);
  // the same capsule as the prototype's own deflate would make (zlib, not raw)
  const zlib = require('zlib');
  assert.deepEqual(JSON.parse(zlib.inflateSync(Buffer.from(text, 'base64url')).toString('utf8')), caps);
});

test('timeline → capsule: every idea goes in with an id the prototype accepts', () => {
  const s = O.importTimeline(DATA);
  const c = O.toCapsule(s, { now: 0 });
  assert.equal(c.otletek.length, DATA.NODES.length);
  assert.ok(c.otletek.every(o => /^[a-z0-9]{4,24}$/i.test(o.id)));
  assert.equal(new Set(c.otletek.map(o => o.id)).size, c.otletek.length);
  const back = O.importCapsule(c);
  assert.equal(back.ideas.length, DATA.NODES.length);
});

// ------------------------------------------------------------------ private ideas (OT-5)
async function privateStore() {
  const s = O.importTimeline(DATA);
  const secret = O.addIdea(s, 'TITKOS-SZÖVEG egy saját ötlet a fióknak', { now: Date.UTC(2026, 11, 19), id: 'priv1', title: 'TITKOS-CÍM', lane: 'r' });
  secret.seeds = [{ id: 's1', title: 'TITKOS-MAG', text: 'TITKOS-MAGSZÖVEG' }];
  O.link(s, 'r18', 'priv1', 'dev');
  const key = await O.setPin(s, '4821');
  await O.sealIdea(s, 'priv1', key);
  return { s, key };
}
const leaks = str => /TITKOS/.test(str);

test('private: PIN rules, salt per store, at least 200 000 PBKDF2 iterations', async () => {
  assert.ok(O.ITERATIONS >= 200000);
  const a = O.newStore(), b = O.newStore();
  await assert.rejects(O.setPin(a, '12345'), /4 or 6 digits/);
  await assert.rejects(O.setPin(a, 'abcd'), /4 or 6 digits/);
  await O.setPin(a, '123456'); await O.setPin(b, '123456');
  assert.notEqual(a.privacy.salt, b.privacy.salt);
  assert.equal(a.privacy.iterations, O.ITERATIONS);
  await assert.rejects(O.setPin(a, '1111'), /already has a PIN/);
  assert.equal(await O.verifyPin(a, '123456'), true);
  assert.equal(await O.verifyPin(a, '123457'), false);
});

test('private: sealed text, title and seeds; form and date stay clear; the right PIN opens, a wrong one fails', async () => {
  const { s } = await privateStore();
  const i = s.ideas.find(x => x.id === 'priv1');
  assert.equal(i.private, true);
  assert.equal(i.date, '2026-12-19');
  assert.equal(i.body.form, O.bodyOf('TITKOS-SZÖVEG egy saját ötlet a fióknak', null).forma);
  assert.ok(!leaks(JSON.stringify(i)));
  assert.ok(!leaks(O.serialize(s)), 'the saved store holds only ciphertext');
  await assert.rejects(O.openIdea(s, 'priv1', '0000'), /wrong PIN/);
  const open = await O.openIdea(s, 'priv1', '4821');
  assert.equal(open.text, 'TITKOS-SZÖVEG egy saját ötlet a fióknak');
  assert.equal(open.title, 'TITKOS-CÍM');
  assert.equal(open.seeds[0].text, 'TITKOS-MAGSZÖVEG');
  assert.ok(s.ideas.find(x => x.id === 'priv1').private, 'opening does not change the store');
  assert.throws(() => O.updateIdea(s, 'priv1', { text: 'x' }), /private/);
  // the saved store reads back and still opens
  const re = O.readStore(JSON.parse(O.serialize(s)));
  assert.equal((await O.openIdea(re, 'priv1', '4821')).title, 'TITKOS-CÍM');
  // tampering is caught
  const t = O.readStore(re); const box = t.ideas.find(x => x.id === 'priv1').sealed;
  box.ct = box.ct.slice(0, -4) + (box.ct.slice(-4) === 'AAAA' ? 'BBBB' : 'AAAA');
  await assert.rejects(O.openIdea(t, 'priv1', '4821'), /wrong PIN|changed/);
  // unseal makes it public again
  await O.unsealIdea(re, 'priv1', '4821');
  assert.equal(re.ideas.find(x => x.id === 'priv1').text, 'TITKOS-SZÖVEG egy saját ötlet a fióknak');
});

test('private: never in a capsule, an export, a public feed, a MindMap map or timeline rows', async () => {
  const { s } = await privateStore();
  const caps = O.toCapsule(s, { now: 0 });
  assert.ok(!caps.otletek.some(o => o.id === 'priv1' || o.id === 'vrgpriv1'));
  assert.ok(!leaks(await O.unpackCapsule(await O.packCapsule(caps)).then(JSON.stringify)));
  const ex = O.exportStore(s);
  assert.ok(!ex.ideas.some(i => i.id === 'priv1'));
  assert.ok(!ex.links.some(l => l.to === 'priv1'));
  assert.equal(ex.privacy, null);
  assert.ok(!JSON.stringify(ex).includes('priv1'));
  const feed = O.publicFeed(s);
  assert.ok(!feed.some(f => f.id === 'priv1'));
  const { doc, skipped } = O.toMindMap(s, { measured: HEIGHTS });
  assert.ok(!doc.nodes.some(n => n.id === 'priv1')); assert.deepEqual(skipped, ['priv1']);
  assert.ok(!doc.edges.some(e => e.b === 'priv1'));
  assert.ok(!O.toTimeline(s).NODES.some(r => r[0] === 'priv1'));
  assert.ok(!O.toTimeline(s).LINKS.some(l => l[1] === 'priv1'));
  assert.throws(() => O.fuse(s, 'priv1', 'r18'), /private/);
});

test('private: the PIN scheme seals data kept outside the store (the face vault, HARNESS §2.6)', async () => {
  const vault = { format: 'otletter-face', version: 1 };            // any object: setPin puts its own salt in .privacy
  const key = await O.setPin(vault, '4821', { iterations: 1000 });
  const box = await O.encryptJSON(key, { points: [[0.1, 0.2, 0.3]] });
  assert.ok(!JSON.stringify(box).includes('0.1'));
  assert.deepEqual(await O.decryptJSON(await O.deriveKey(vault, '4821'), box), { points: [[0.1, 0.2, 0.3]] });
  await assert.rejects(async () => O.decryptJSON(await O.deriveKey(vault, '0000'), box), /wrong PIN/);
  assert.equal(await O.verifyPin(vault, '4821'), true);
});

// ------------------------------------------------------------------ removeIdea, mergeInto (Glade, the Tér on the store)
test('removeIdea: the idea and its links go; a child keeps the parent id', () => {
  const s = O.newStore();
  const a = O.addIdea(s, 'első ötlet a térben', { id: 'aaaa1', now: 1 });
  const b = O.addIdea(s, 'második ötlet a térben', { id: 'bbbb2', now: 2 });
  const c = O.fuse(s, a.id, b.id, { id: 'cccc3', now: 3 });
  assert.equal(s.links.length, 2);
  O.removeIdea(s, a.id);
  assert.deepEqual(s.ideas.map(i => i.id), ['bbbb2', 'cccc3']);
  assert.deepEqual(s.links.map(l => l.from), ['bbbb2']);
  assert.deepEqual(c.parents, ['aaaa1', 'bbbb2']);
  assert.throws(() => O.removeIdea(s, 'aaaa1'), /no idea/);
  assert.doesNotThrow(() => O.readStore(JSON.parse(O.serialize(s))));
});

test('setBody: family, form, params and locked only; checked and kept through save and read', () => {
  const s = O.newStore();
  const i = O.addIdea(s, 'mágneses folyadék tüskéi', { id: 'ffff1', now: 1 });
  O.setBody(s, i.id, { family: 'living-ferro', form: 'rosensweig', params: { k: 3 } });
  assert.deepEqual([i.body.family, i.body.form, i.body.params.k], ['living-ferro', 'rosensweig', 3]);
  assert.throws(() => O.setBody(s, i.id, { seed: 5 }), /cannot set body.seed/);
  assert.throws(() => O.setBody(s, i.id, { family: 'Rossz Család' }), /bad body family/);
  assert.throws(() => O.setBody(s, i.id, { params: { big: 'x'.repeat(2000) } }), /1 KB/);
  const back = O.readStore(JSON.parse(O.serialize(s))).ideas[0];
  assert.deepEqual([back.body.family, back.body.form, back.body.params.k], ['living-ferro', 'rosensweig', 3]);
});

test('mergeInto: adds what is missing, keeps links between known ids, skips private ideas; a capsule round trip adds nothing', async () => {
  const s = O.newStore();
  const a = O.addIdea(s, 'közös ötlet', { id: 'aaaa1', now: 1 });
  const other = O.newStore();
  O.addIdea(other, 'közös ötlet', { id: 'aaaa1', now: 1 });
  O.addIdea(other, 'új ötlet a másik térből', { id: 'dddd4', now: 4 });
  O.link(other, 'aaaa1', 'dddd4', 'feed');
  assert.deepEqual(O.mergeInto(s, other), ['dddd4']);
  assert.equal(s.links.length, 1);
  assert.deepEqual(O.mergeInto(s, other), [], 'merging twice adds nothing');
  assert.equal(s.links.length, 1);
  // the app's ids survive a capsule round trip, so re-importing a capsule adds nothing
  const back = O.importCapsule(await O.unpackCapsule(await O.packCapsule(O.toCapsule(s, { now: 0 }))));
  assert.deepEqual(back.ideas.map(i => i.id).sort(), ['aaaa1', 'dddd4']);
  assert.deepEqual(O.mergeInto(s, back), []);
  // a private idea of another store is never merged
  const { s: priv } = await privateStore();
  const t = O.newStore(); O.addIdea(t, 'x ötlet', { id: 'r18', now: 1 });
  const added = O.mergeInto(t, priv);
  assert.ok(!added.includes('priv1'));
  assert.ok(!t.links.some(l => l.to === 'priv1'));
  assert.equal(a.id, 'aaaa1');
});
