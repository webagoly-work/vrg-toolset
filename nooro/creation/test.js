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

// ---- offline: no network, no libraries ---------------------------------------------------------------------------------------
{
  const NET = /\bfetch\s*\(|XMLHttpRequest|WebSocket|require\(\s*['"](?:https?|net|dgram|tls)['"]\s*\)|navigator\.sendBeacon|import\s*\(/;
  const mods = fs.readdirSync(__dirname).filter(f => /\.js$/.test(f) && f !== 'test.js');
  const bad = mods.filter(f => NET.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
  check('the modules make no network requests', bad.length === 0, bad.length ? bad : mods);
  const deps = mods.filter(f => /require\(\s*['"](?!\.\/|fs['"]|path['"])/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
  check('the modules load no libraries (only their own files, fs and path in the tools)', deps.length === 0, deps);
}

console.log(fails ? fails + ' check(s) failed' : 'all checks passed');
process.exit(fails ? 1 : 0);
