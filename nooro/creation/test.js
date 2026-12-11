#!/usr/bin/env node
// Nooro creation engine, stage 1: the recogniser, the words and the seeded generator, tested in plain Node.
//   node nooro/creation/test.js        exit 1 when a check fails
'use strict';
const fs = require('fs'), path = require('path');
const G = require('./gesture.js');
const GESTURES = require('./gestures.json');
const W = require('./words.js');
const LEXICON = require('./lexicon.json');

let fails = 0;
function check(name, ok, detail) {
  if (!ok) fails++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  [' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) + ']' : ''));
}
const throws = f => { try { f(); return false; } catch (e) { return true; } };

// ---- synthetic strokes (seeded): the base shapes with a random size, place, rotation, mirror, direction, hand jitter
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0; let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SHAPES = {
  line: () => t => [t, 0],
  arc: k => t => { const a = Math.PI + t * Math.PI * (0.7 + 0.6 * k); return [Math.cos(a), Math.sin(a)]; },
  ring: k => t => { const a = t * 2 * Math.PI * 1.02; return [Math.cos(a), (0.8 + 0.2 * k) * Math.sin(a)]; },
  spiral: k => t => { const a = t * (1.6 + k) * 2 * Math.PI, r = 1 - 0.85 * t; return [r * Math.cos(a), r * Math.sin(a)]; },
  zigzag: k => { const s = 4 + Math.floor(k * 3); return t => { const u = t * s, i = Math.min(s - 1, Math.floor(u)), fr = u - i, y0 = i % 2 ? 1 : 0; return [t * 2.5, (y0 + (1 - 2 * y0) * fr) * 0.9]; }; },
  wave: k => t => [t * 2.5, 0.3 * Math.sin(t * (1.5 + k) * 2 * Math.PI)]
};
// o: noise (jitter as a share of the size), ms (duration), rot, mirror, reverse, size
function synth(name, seed, o = {}) {
  const r = rng(seed), k = r();
  if (name === 'point') return Array.from({ length: 4 }, (_, i) => [200 + r() * 4, 200 + r() * 4, i * 16]);
  const f = SHAPES[name](k);
  let p = Array.from({ length: 60 }, (_, i) => f(i / 59));
  const rot = o.rot !== undefined ? o.rot : r() * 2 * Math.PI, mir = o.mirror !== undefined ? o.mirror : r() < 0.5;
  const rev = o.reverse !== undefined ? o.reverse : r() < 0.5, sc = o.size || 80 + r() * 200, noise = o.noise !== undefined ? o.noise : 0.01;
  if (mir) p = p.map(q => [-q[0], q[1]]);
  const c = Math.cos(rot), s = Math.sin(rot);
  p = p.map(q => [(q[0] * c - q[1] * s) * sc + 300 + (r() - 0.5) * 2 * noise * sc, (q[0] * s + q[1] * c) * sc + 300 + (r() - 0.5) * 2 * noise * sc]);
  if (rev) p.reverse();
  const ms = o.ms || 800;
  return p.map((q, i) => [q[0], q[1], i * ms / (p.length - 1)]);
}
const BASE = ['line', 'arc', 'ring', 'spiral', 'zigzag', 'wave', 'point'];

// ---- the gesture data -----------------------------------------------------------------------------------------------
const set = G.loadTemplates(GESTURES);
{
  check('gestures.json is { format: nooro-gestures, version: 1 }', GESTURES.format === 'nooro-gestures' && GESTURES.version === 1);
  check('the seven base gestures are there', BASE.every(n => set.names.includes(n)) && set.names.length === 7, set.names);
  check('an unknown format or version is refused', throws(() => G.loadTemplates({ format: 'x', version: 1, gestures: [] })) &&
    throws(() => G.loadTemplates({ format: 'nooro-gestures', version: 2, gestures: [] })));
  const want = GESTURES.gestures.reduce((n, g) => n + (g.variants || []).reduce((m, v) => m + Math.max(1, v.rotate | 0) * (v.mirror ? 2 : 1), 0), 0);
  check('rotated and mirrored copies come from the data (rotate x mirror per variant)', set.clouds.length === want, [set.clouds.length, want]);
}

// ---- recognition ($P) -------------------------------------------------------------------------------------------------
{
  for (const noise of [0.01, 0.03]) {
    const per = {}; let ok = 0, all = 0;
    for (const n of BASE) {
      let hit = 0;
      for (let i = 0; i < 30; i++) if (G.recognise(set, synth(n, 1000 + i, { noise })).gesture === n) hit++;
      per[n] = hit; ok += hit; all += 30;
    }
    check(`recognises the base strokes at ${noise * 100}% jitter: >= 95% overall, >= 80% each (random size, place, rotation, mirror, direction)`,
      ok / all >= 0.95 && Object.values(per).every(h => h >= 24), { overall: (ok / all).toFixed(3), per });
  }
  const fw = G.recognise(set, synth('spiral', 7, { reverse: false })), bw = G.recognise(set, synth('spiral', 7, { reverse: true }));
  check('a stroke drawn backwards is the same gesture, its turning sense flips', fw.gesture === 'spiral' && bw.gesture === 'spiral' &&
    fw.features.sense !== bw.features.sense && fw.features.sense !== '-', [fw.features.sense, bw.features.sense]);
  check('a tap is a point', G.recognise(set, [[10, 10, 0], [12, 11, 40]]).gesture === 'point' && G.recognise(set, [[5, 5]]).gesture === 'point');
  check('the size of a point is a rule in the data, the caller may override it',
    G.recognise(set, [[0, 0], [20, 0]]).gesture !== 'point' && G.recognise(set, [[0, 0], [20, 0]], { pointExtent: 30 }).gesture === 'point');
  const sc = G.recognise(set, synth('ring', 3, { noise: 0.005 }));
  check('a clean stroke is clean (score >= accept) and has a runner-up', sc.status === 'clean' && sc.runnerUp && sc.runnerUpScore < sc.score,
    { s: sc.score.toFixed(2), runnerUp: sc.runnerUp });
  const scribble = Array.from({ length: 40 }, (_, i) => { const r = rng(99 + i); return [r() * 300, r() * 300, i * 10]; });
  const u = G.recognise(set, scribble);
  check('a scribble is unformed, but still answered (nearest gesture named, firmness loose)', u.status === 'unformed' && BASE.includes(u.gesture) && u.firm === 'loose',
    { g: u.gesture, s: u.score.toFixed(2) });
}

// ---- new gestures are data, not code --------------------------------------------------------------------------------------
{
  const s2 = G.loadTemplates(GESTURES);
  G.addGesture(s2, { name: 'triangle', requires: { closure: [0.7, null] }, variants: [{ id: 'up', rotate: 8, points: [[0, 100], [50, 0], [100, 100], [0, 100]] }] });
  const tri = Array.from({ length: 31 }, (_, i) => {
    const P = [[0, 87], [50, 0], [100, 87], [0, 87]], seg = Math.min(2, Math.floor(i / 10)), t = (i - seg * 10) / 10;
    const a = P[seg], b = P[seg + 1], q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return [q[0] * 1.5 + 40, q[1] * 1.5 + 40, i * 20];
  });
  const r = G.recognise(s2, tri);
  check('a gesture added as data (a triangle) is recognised with no code change', r.gesture === 'triangle', { g: r.gesture, s: r.score.toFixed(2) });
  check('adding it leaves the base set alone', G.recognise(set, tri).gesture !== 'triangle');
}

// ---- the stroke's quality -----------------------------------------------------------------------------------------------
{
  const ring = G.quality(synth('ring', 4, { noise: 0 })), line = G.quality(synth('line', 4, { noise: 0 }));
  check('closure: a ring is closed, a line is open', ring.closure > 0.9 && line.closure < 0.1, [ring.closure.toFixed(2), line.closure.toFixed(2)]);
  const east = G.quality([[0, 0, 0], [100, 0, 200]]), down = G.quality([[0, 0, 0], [0, 100, 200]]), ne = G.quality([[0, 0], [70, -70]]);
  check('direction: right is e, down the screen is s, up-right is ne', east.dir === 'e' && down.dir === 's' && ne.dir === 'ne', [east.dir, down.dir, ne.dir]);
  const cw = G.quality(Array.from({ length: 40 }, (_, i) => { const a = i / 39 * 2 * Math.PI; return [100 * Math.cos(a), 100 * Math.sin(a)]; }));
  check('sense: a circle drawn clockwise on screen (y down) is cw', cw.sense === 'cw', cw.sense);
  const sp = G.quality(synth('spiral', 4, { noise: 0 }));
  check('curvature and turns: a spiral turns more than a ring, a ring more than a line', Math.abs(sp.turning) > Math.abs(ring.turning) &&
    ring.curvature > line.curvature && Math.abs(ring.turning) > 0.9, [sp.turning.toFixed(2), ring.turning.toFixed(2), line.curvature.toFixed(2)]);
  const z = G.quality(synth('zigzag', 4, { noise: 0 })), w = G.quality(synth('wave', 4, { noise: 0 }));
  check('corners: a zigzag has them, a wave has at most a soft one', z.corners >= 3 && w.corners <= 1, [z.corners, w.corners]);
  const calm = G.quality(synth('line', 5, { noise: 0 })), shaky = G.quality(synth('line', 5, { noise: 0.05 }));
  check('wobble grows with hand jitter', shaky.wobble > calm.wobble + 0.01, [calm.wobble.toFixed(4), shaky.wobble.toFixed(4)]);
  check('length and speed: units and units per second', Math.abs(east.length - 100) < 1e-9 && Math.abs(east.speed - 500) < 1e-9 && east.pace === 'slow');
  check('no timestamps: no speed, pace counts as even', G.quality([[0, 0], [100, 0]]).speed === null && G.quality([[0, 0], [100, 0]]).pace === 'even');
  const slowClean = G.recognise(set, synth('spiral', 8, { noise: 0.003, ms: 1600, size: 200 }));
  const fastShaky = G.recognise(set, synth('spiral', 8, { noise: 0.04, ms: 120, size: 200 }));
  check('cohesion: a slow, clean stroke is firm; a fast, shaky one is loose', slowClean.firm === 'firm' && fastShaky.firm === 'loose' &&
    slowClean.cohesion > fastShaky.cohesion + 0.3, [slowClean.cohesion.toFixed(2), fastShaky.cohesion.toFixed(2), fastShaky.features.pace]);
  const t = slowClean.token;
  check('the token is the small quantised description: gesture, status, dir, sense, firm, pace',
    ['gesture', 'status', 'dir', 'sense', 'firm', 'pace'].every(k => typeof t[k] === 'string'), t);
}

// ---- words: a hand-made meaning table, no network, no model -----------------------------------------------------------------
const lex = W.load(LEXICON);
{
  check('lexicon.json is { format: nooro-lexicon, version: 1 }, an unknown one is refused', LEXICON.format === 'nooro-lexicon' && LEXICON.version === 1 &&
    throws(() => W.load({ format: 'x', version: 1 })) && throws(() => W.load({ format: 'nooro-lexicon', version: 9 })));
  const raw = fs.readFileSync(path.join(__dirname, 'lexicon.json'), 'utf8').split('"words": {')[1].match(/^\s{4}"[^"]+":/gm).map(k => k.trim());
  check('a few hundred words, every one listed once, every tag known (load checks the tags)', lex.words.size >= 250 && new Set(raw).size === raw.length,
    { words: lex.words.size, tags: lex.tags.length });
  check('a word with an unknown tag is refused', throws(() => W.load({ format: 'nooro-lexicon', version: 1, tags: { flow: 'motion' }, words: { x: 'flow nope' } })));
  const ALIKE = [['river', 'stream', 'stone'], ['ocean', 'sea', 'fire'], ['flame', 'fire', 'ice'], ['sad', 'sorrow', 'joy'], ['spin', 'swirl', 'still'],
    ['whisper', 'quiet', 'shout'], ['mountain', 'hill', 'river'], ['dawn', 'sun', 'night'], ['tiny', 'small', 'huge'], ['embrace', 'hug', 'break'],
    ['fly', 'rise', 'sink'], ['mist', 'fog', 'stone'], ['grief', 'sorrow', 'laugh'], ['tornado', 'whirlpool', 'table']];
  const wrong = ALIKE.filter(([a, b, c]) => !(W.similarity(lex, a, b) > W.similarity(lex, a, c)));
  const mA = ALIKE.reduce((m, [a, b]) => m + W.similarity(lex, a, b), 0) / ALIKE.length;
  const mU = ALIKE.reduce((m, [a, , c]) => m + W.similarity(lex, a, c), 0) / ALIKE.length;
  check('words that mean alike land close: each pair closer than its odd one out, alike >= 0.5, unlike <= 0.2 on average',
    !wrong.length && mA >= 0.5 && mU <= 0.2, { alike: mA.toFixed(2), unlike: mU.toFixed(2), wrong });
  const ST = { rivers: 'river', drifting: 'drift', glowed: 'glow', softly: 'soft', spinning: 'spin', cried: 'cry', stones: 'stone', tears: 'tear' };
  const bad = Object.entries(ST).filter(([w, l]) => W.lookup(lex, w).lemma !== l);
  check('plain English endings come off: rivers, drifting, glowed, softly, spinning, cried, stones, tears', !bad.length, bad);
  const u1 = W.lookup(lex, 'quixotic'), u2 = W.lookup(lex, 'quixotic'), norm = Math.hypot(...u1.vec);
  check('an unknown word still counts, faintly and always the same', !u1.known && u1.tags.length === 2 && u1.tags.join() === u2.tags.join() &&
    Math.abs(norm - W.FAINT) < 1e-9, { tags: u1.tags, norm: norm.toFixed(3) });
  const ph = W.phrase(lex, 'The river, and a víz of the SEA!');
  check('a phrase: stop words dropped, case folded, accented letters kept', ph.map(w => w.word).join() === 'river,víz,sea' && ph[0].known && !ph[1].known && ph[2].known,
    ph.map(w => w.word));
  const m1 = W.meaning(lex, W.phrase(lex, 'stone river')), m2 = W.meaning(lex, W.phrase(lex, 'river stone'));
  check('a bag of words: order does not change the meaning', m1.every((v, i) => v === m2[i]));
}

// ---- the seeded generator and the result grammar ------------------------------------------------------------------------------
const Gen = require('./generator.js');
const RESULTS = require('./results.json');
const SLOTS = Object.keys(RESULTS.slots);
const mk = (o = {}) => Gen.create(Object.assign({ results: RESULTS, gestures: GESTURES, lexicon: LEXICON }, o));
const strip = r => { const c = Object.assign({}, r); delete c.first; return c; };
const agree = (a, b) => SLOTS.filter(k => JSON.stringify(a[k]) === JSON.stringify(b[k])).length / SLOTS.length;
const DIRS8 = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
const pickr = (r, a) => a[Math.floor(r() * a.length)];
const tok = r => ({ gesture: pickr(r, BASE), dir: pickr(r, DIRS8), sense: pickr(r, ['cw', 'ccw', '-']), firm: pickr(r, ['loose', 'even', 'firm']), pace: pickr(r, ['slow', 'even', 'fast']) });
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
{
  check('results.json is { format: nooro-results, version: 1 }, an unknown one is refused', RESULTS.format === 'nooro-results' && RESULTS.version === 1 &&
    throws(() => mk({ results: Object.assign({}, RESULTS, { format: 'x' }) })) && throws(() => mk({ results: Object.assign({}, RESULTS, { version: 3 }) })));
  const used = new Set(); let overlap = false;
  for (const s of Object.values(RESULTS.slots)) for (let b = s.bits[0]; b < s.bits[0] + s.bits[1]; b++) { if (used.has(b)) overlap = true; used.add(b); }
  check('every slot reads its own band of seed bits, inside the 64', !overlap && Math.max(...used) < 64, [...used].length + ' bits');
  const KINDS = ['shape', 'pattern', 'order', 'motion'];
  check('every slot is a shape, a pattern, an order or a motion', Object.values(RESULTS.slots).every(s => KINDS.includes(s.kind)));
  const orders = RESULTS.slots.order.options, canon = RESULTS.canon;
  const kept = orders.every(o => o.stages.every(st => st in RESULTS.stages && canon.includes(st)) &&
    o.stages.every((st, i) => i === 0 || canon.indexOf(st) > canon.indexOf(o.stages[i - 1])));
  check('every forming order keeps the canon (big movement, soft shapes, moulds, strands): steps left out, never reordered', kept, orders.map(o => o.id));
}

// No nouns as results (Borges's Tlön)
{
  const g = mk(), r = rng(11), seen = new Set();
  const THINGS = [...g.read([{ words: Object.keys(LEXICON.words).join(' ') }]).words].filter(w => w.tags.includes('thing')).map(w => w.lemma);
  const terms = new Set(); for (const s of Object.values(RESULTS.slots)) for (const o of s.options) terms.add(typeof o === 'string' ? o : o.id);
  const nounTerms = [...terms].filter(t => THINGS.includes(t));
  check('no grammar term is a thing: none of the lexicon\'s ' + THINGS.length + ' thing-words is a shape, pattern, order or motion', nounTerms.length === 0, nounTerms);
  const allowed = new Set([...terms, ...Object.keys(RESULTS.stages), 'slow', 'even', 'quick', ...DIRS8, '-']);
  const strays = [];
  for (let i = 0; i < 200; i++) {
    const steps = Array.from({ length: 1 + Math.floor(r() * 3) }, () => tok(r));
    if (i % 2) steps.push({ word: pickr(r, THINGS) });
    const res = g.cast(steps);
    for (const k of [...SLOTS, 'tempo', 'dir']) {
      const v = res[k]; if (v === null) continue;
      const vals = k === 'order' ? [v.id, ...v.stages] : [v];
      for (const x of vals) { seen.add(x); if (!allowed.has(x)) strays.push(x); }
    }
  }
  check('200 casts, half of them naming a thing (tree, boat, sword ...): every result is made only of grammar terms', strays.length === 0, strays.slice(0, 5));
  const tree = g.cast([{ word: 'tree' }]);
  check('a word for a thing gives a shape and a motion, never the thing', tree.form !== 'tree' && terms.has(tree.form) && terms.has(tree.motion), [tree.form, tree.motion, tree.arrangement]);
}

// Same input, same result
{
  const steps = [{ gesture: 'spiral', dir: '-', sense: 'cw', firm: 'firm', pace: 'slow' }, { gesture: 'line', dir: 'n' }, { word: 'river' }];
  const a = mk().cast(steps), b = mk().cast(steps);
  check('same input, same result: two separate generators with empty caches agree field for field', JSON.stringify(strip(a)) === JSON.stringify(strip(b)), a.key);
  const g = mk(), s1 = synth('ring', 21, { noise: 0.004, ms: 900 }), s2 = s1.map(p => [p[0] + 0.6, p[1] - 0.4, p[2]]);
  const t1 = g.read([{ stroke: s1 }]).strokes[0], t2 = g.read([{ stroke: s2 }]).strokes[0];
  const sameTok = ['gesture', 'status', 'dir', 'sense', 'firm', 'pace'].every(k => t1[k] === t2[k]);
  const r1 = g.cast([{ stroke: s1 }, { word: 'Rivers' }]), r2 = g.cast([{ stroke: s2 }, { word: 'river' }]);
  check('a stroke drawn again a little apart, and a word in another form, read the same: same key, same result', sameTok && r1.key === r2.key &&
    JSON.stringify(strip(r1)) === JSON.stringify(strip(r2)), r1.key);
  const fixed = mk().cast([{ gesture: 'spiral', dir: '-', sense: 'cw' }, { word: 'river' }]);
  check('the seed hash is pinned: a fixed cast keeps its recorded seed (a change here re-deals every result not yet found)', fixed.seed === 'c46448a2531a1427', fixed.seed);
}

// Near inputs give related results
{
  const g = mk(), r = rng(5), near = { firm: [], dir: [], pace: [], word: [] }, far = [];
  const SYN = [['river', 'stream'], ['ocean', 'sea'], ['sad', 'sorrow'], ['spin', 'swirl'], ['mist', 'fog'], ['hug', 'embrace'], ['tiny', 'small'], ['flame', 'fire']];
  for (let i = 0; i < 200; i++) {
    const n = 1 + Math.floor(r() * 3), a = Array.from({ length: n }, () => tok(r)), base = g.cast(a);
    const b = a.map(t => Object.assign({}, t)); b[0].firm = b[0].firm === 'even' ? 'firm' : 'even'; near.firm.push(agree(base, g.cast(b)));
    const c = a.map(t => Object.assign({}, t)); c[n - 1].dir = DIRS8[(DIRS8.indexOf(c[n - 1].dir) + 1) % 8]; near.dir.push(agree(base, g.cast(c)));
    const d = a.map(t => Object.assign({}, t)); d[0].pace = d[0].pace === 'even' ? 'slow' : 'even'; near.pace.push(agree(base, g.cast(d)));
    const [w1, w2] = SYN[i % SYN.length]; near.word.push(agree(g.cast([...a, { word: w1 }]), g.cast([...a, { word: w2 }])));
    far.push(agree(base, g.cast(Array.from({ length: n }, () => tok(r)))));
  }
  const m = { firm: mean(near.firm), dir: mean(near.dir), pace: mean(near.pace), synonym: mean(near.word), unrelated: mean(far) };
  check('near inputs give related results: one step of firmness, direction or pace, or a synonym, keeps >= 60% of the slots; unrelated casts share <= 35%',
    m.firm >= 0.6 && m.dir >= 0.6 && m.pace >= 0.6 && m.synonym >= 0.6 && m.unrelated <= 0.35, Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.toFixed(2)])));
  const ws = SYN.map(([a, b]) => agree(g.cast([{ word: a }]), g.cast([{ word: b }])));
  const wu = SYN.map(([a], i) => agree(g.cast([{ word: a }]), g.cast([{ word: SYN[(i + 3) % SYN.length][1] }])));
  check('words alone: synonyms share more of the result than unrelated words', mean(ws) > mean(wu) + 0.2, [mean(ws).toFixed(2), mean(wu).toFixed(2)]);
  const hug = g.cast([{ word: 'hug' }]), emb = g.cast([{ word: 'embrace' }]);
  check('two words with the same meaning share the seed but not the key or the fine detail', hug.seed === emb.seed && hug.key !== emb.key && hug.variant !== emb.variant,
    [hug.variant, emb.variant]);
  const r2 = rng(17); let differ = 0;
  for (let i = 0; i < 40; i++) { const a = tok(r2), b = tok(r2); if (a.gesture === b.gesture) continue; if (agree(g.cast([a, b]), g.cast([b, a])) < 1) differ++; }
  const ab = g.cast([{ gesture: 'spiral' }, { gesture: 'line', dir: 'e' }]), ba = g.cast([{ gesture: 'line', dir: 'e' }, { gesture: 'spiral' }]);
  check('order matters: spiral then line is another cast than line then spiral', ab.key !== ba.key && ab.seed !== ba.seed && differ >= 25, { differ });
}

// Invent once, then fixed
{
  const g = mk(), steps = [{ gesture: 'wave', dir: 'e', firm: 'firm' }, { word: 'tide' }];
  const one = g.cast(steps), two = g.cast(steps);
  check('the first cast of a key is a find (first), the next ones are not, and they are the same result', one.first && !two.first &&
    JSON.stringify(strip(one)) === JSON.stringify(strip(two)) && g.cache.size === 1);
  const saved = g.exportCache();
  check('the cache exports as { format: nooro-creations, version: 1 }', saved.format === 'nooro-creations' && saved.version === 1 && saved.entries.length === 1);
  const changed = JSON.parse(JSON.stringify(RESULTS)); changed.hashSeed = 777; changed.slots.form.options.reverse(); changed.slots.motion.options.reverse();
  const later = mk({ results: changed, cache: JSON.parse(JSON.stringify(saved)) }).cast(steps), fresh = mk({ results: changed }).cast(steps);
  check('once found it stays: after the grammar changes, the kept result comes back; without the cache the same cast would now be another',
    JSON.stringify(strip(later)) === JSON.stringify(strip(one)) && !later.first && agree(fresh, one) < 1, [one.form, later.form, fresh.form]);
  check('a cache of an unknown format is refused', throws(() => mk({ cache: { format: 'x', version: 1, entries: [] } })) &&
    throws(() => mk({ cache: { format: 'nooro-creations', version: 2, entries: [] } })));
  const kept = g.cache.get(one.key);
  check('a kept result cannot be changed by whoever got it', Object.isFrozen(kept) && Object.isFrozen(kept.order) && (() => { one.form = 'x'; return g.cast(steps).form !== 'x'; })());
}

// A close miss gives a hint
{
  const g = mk(), clean = [{ gesture: 'spiral', dir: '-', sense: 'cw', firm: 'even' }, { word: 'rise' }];
  const missing = [{ gesture: 'spiral', status: 'near', score: 0.68, dir: '-', sense: 'cw', firm: 'even' }, { word: 'rise' }];
  const miss = g.cast(missing), again = g.cast(missing);
  check('a close miss: the sand almost forms, then falls; the hint names the meant gesture, part of its forming order and its form',
    miss.miss && miss.falls && miss.hint.gestures[0] === 'spiral' && miss.hint.formsTo > 0.3 && miss.hint.formsTo < 0.9 && miss.hint.stages.length >= 1,
    miss.hint);
  check('a miss is not a find: nothing is kept, and the same miss gives the same hint', g.cache.size === 0 && JSON.stringify(miss) === JSON.stringify(again));
  const meant = g.cast(clean);
  check('the hint points at what the clean cast gives: its form, its motion, the start of its forming order', miss.hint.form === meant.form &&
    miss.hint.motion === meant.motion && meant.order.stages.slice(0, miss.hint.stages.length).join() === miss.hint.stages.join() && miss.hint.meantKey === meant.key);
  const closer = g.cast([{ gesture: 'spiral', status: 'near', score: 0.74, dir: '-', sense: 'cw', firm: 'even' }, { word: 'rise' }]);
  check('a closer miss forms further before it falls', closer.hint.formsTo > miss.hint.formsTo && g.cast(missing).hint.meantFound, [miss.hint.formsTo, closer.hint.formsTo]);
  let found = null;
  for (let i = 0; i < 400 && !found; i++) {
    const s = synth('spiral', 500 + i, { noise: 0.05 + (i % 8) * 0.01 }), t = g.read([{ stroke: s }]).strokes[0];
    if (t.status === 'near') found = { s, t };
  }
  const raw = found && g.cast([{ stroke: found.s }]);
  check('a drawn stroke that is almost a gesture becomes a close miss with a hint', !!raw && raw.miss && raw.hint.gestures[0] === found.t.gesture,
    found ? { g: found.t.gesture, score: found.t.score.toFixed(2), formsTo: raw.hint.formsTo } : 'no near stroke found');
}

// The sand answers every cast with something; the stroke's quality is part of the result
{
  const g = mk();
  const scribble = Array.from({ length: 40 }, (_, i) => { const r = rng(99 + i); return [r() * 300, r() * 300, i * 10]; });
  const s = g.cast([{ stroke: scribble }]);
  check('an unformed scribble still gets a result (loose, marked ? in its key)', !s.miss && s.form && s.cohesion === 0.25 && /\?/.test(s.key), s.key);
  const u = g.cast([{ words: 'zorblat quixotic' }]);
  check('words the lexicon does not know still get a result', !u.miss && u.form && u.key === 's:;w:quixotic,zorblat', u.key);
  check('an empty cast is refused (there is nothing to answer)', throws(() => g.cast([])) && throws(() => g.cast([{ words: 'the and of' }])));
  const firm = g.cast([{ gesture: 'arc', firm: 'firm', pace: 'slow', dir: 'ne' }]), loose = g.cast([{ gesture: 'arc', firm: 'loose', pace: 'fast', dir: 'sw' }]);
  check('quality: firm strokes give a cohesive result, loose ones a loose one; pace gives tempo; the last open stroke gives the direction',
    firm.cohesion === 0.85 && loose.cohesion === 0.25 && firm.tempo === 'slow' && loose.tempo === 'quick' && firm.dir === 'ne' && loose.dir === 'sw');
  const wq = g.cast([{ words: 'quick spark' }]), ws = g.cast([{ words: 'slow drift' }]);
  check('words alone set the tempo from their meaning', wq.tempo === 'quick' && ws.tempo === 'slow', [wq.tempo, ws.tempo]);
  const solo = g.cast([{ gesture: 'point' }]), pair = g.cast([{ gesture: 'point' }, { word: 'seed' }]);
  check('one input gives one shape; two or more add a pattern on it', solo.accent === null && typeof pair.accent === 'string');
  check('a fourth stroke folds into the third position and still changes the cast',
    g.cast([{ gesture: 'line' }, { gesture: 'arc' }, { gesture: 'ring' }, { gesture: 'wave' }]).key !== g.cast([{ gesture: 'line' }, { gesture: 'arc' }, { gesture: 'ring' }]).key);
}

// ---- the page's copy: nooro/index.html carries the modules inline (nooro/creation/inline.js) ----------------------------------
{
  const IL = require('./inline.js');
  const html = fs.readFileSync(IL.PAGE, 'utf8');
  const have = IL.current(html);
  check('the page carries the creation modules inline, and its copy matches the modules and data files byte for byte',
    have !== null && have === IL.block(), have === null ? 'missing: run node nooro/creation/inline.js' : have === IL.block() ? 'current' : 'out of date: run node nooro/creation/inline.js');
  if (have) {
    // run the page's own copies, as the browser would, and cast with them
    const vm = require('vm');
    const box = { self: {} }; vm.createContext(box);
    const scripts = {}, data = {};
    for (const m of have.matchAll(/<script id="(\w+)">\n([\s\S]*?)<\/script>/g)) scripts[m[1]] = m[2];
    for (const m of have.matchAll(/<script type="application\/json" id="(\w+)">([\s\S]*?)<\/script>/g)) data[m[1]] = JSON.parse(m[2]);
    for (const id of ['crGesture', 'crWords', 'crGenerator']) vm.runInContext(scripts[id] || '', box);
    const P = box.self;
    let same = false, info = '';
    try {
      const pg = P.NooroGenerator.create({ results: data.crResults, gestures: data.crGestures, lexicon: data.crLexicon });
      const steps = [{ stroke: Array.from({ length: 40 }, (_, i) => [100 + 80 * Math.cos(i / 6), 100 + 80 * Math.sin(i / 6), i * 16]) }, { words: 'slow river' }];
      const a = pg.cast(steps), b = mk().cast(steps);
      same = JSON.stringify(a) === JSON.stringify(b); info = a.key + ' ' + a.seed;
    } catch (e) { info = String(e); }
    check('the page\'s copies run on their own (no require) and cast exactly what the modules cast', same, info);
  }
}

// ---- offline: no network, no libraries ---------------------------------------------------------------------------------------
{
  const NET = /\bfetch\s*\(|XMLHttpRequest|WebSocket|require\(\s*['"](?:https?|net|dgram|tls)['"]\s*\)|navigator\.sendBeacon|import\s*\(/;
  const mods = fs.readdirSync(__dirname).filter(f => /\.js$/.test(f) && f !== 'test.js');
  const bad = mods.filter(f => NET.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
  check('the modules make no network requests', bad.length === 0, bad.length ? bad : mods);
  // own repo files are not libraries: verify.js drives the browser through nooro/records/verify.js
  const deps = mods.filter(f => /require\(\s*['"](?!\.\.?\/|fs['"]|path['"])/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
  check('the modules load no libraries (only repo files, fs and path in the tools)', deps.length === 0, deps);
}

console.log(fails ? fails + ' check(s) failed' : 'all checks passed');
process.exit(fails ? 1 : 0);
