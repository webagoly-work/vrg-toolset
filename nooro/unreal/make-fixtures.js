#!/usr/bin/env node
/* Nooro creation engine -> reference values for the Unreal port (SETUP.md, part E4, step 5).
 *
 * The port reads the same gestures.json, lexicon.json and results.json as nooro/creation/. This script runs the real
 * modules on a fixed list of inputs and writes what they answer, so an Automation test in the Unreal project can check
 * the port against it:
 *   casts   - token and word casts -> key, seed (hex) and every result slot. Seeds must match exactly: from the tokens
 *             on, the generator uses only + - * / and sqrt and unsigned 32-bit integer hashes.
 *   words   - word -> lemma, known, tags and the meaning vector (doubles, written in JavaScript's shortest exact form).
 *   strokes - the first variant of every gesture in gestures.json, as a stroke with a timestamp every 20 ms -> what the
 *             recogniser names it, and the key and seed of casting it. Recognition uses atan2 and hypot, so the port may
 *             differ on a stroke right at a threshold; scores are compared with a tolerance (`tolerance.score`).
 * `sources` holds the SHA-256 of each file read (as UTF-8 text with LF line ends), so the port can tell when the
 * fixtures are older than its data.
 *
 * Usage: node nooro/unreal/make-fixtures.js            write nooro/unreal/creation-fixtures.json
 *        node nooro/unreal/make-fixtures.js --check    exit 1 when the file is not what the modules answer now
 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const CREATION = path.join(__dirname, '..', 'creation');
const OUT = path.join(__dirname, 'creation-fixtures.json');
const Gesture = require(path.join(CREATION, 'gesture.js'));
const Words = require(path.join(CREATION, 'words.js'));
const Gen = require(path.join(CREATION, 'generator.js'));

const FILES = ['gestures.json', 'lexicon.json', 'results.json', 'gesture.js', 'words.js', 'generator.js'];
// read as text with LF line ends, so a CRLF checkout hashes the same
const lf = s => s.replace(/\r\n/g, '\n');
const raw = {}; for (const f of FILES) raw[f] = lf(fs.readFileSync(path.join(CREATION, f), 'utf8'));
const data = { gestures: JSON.parse(raw['gestures.json']), lexicon: JSON.parse(raw['lexicon.json']),
  results: JSON.parse(raw['results.json']) };

// A fresh generator for every cast: no cache, so `first` is always true and nothing depends on the order of the list.
const castOnce = steps => Gen.create(data).cast(steps);
const SLOTS = ['key', 'seed', 'grammar', 'form', 'accent', 'arrangement', 'scale', 'order', 'motion', 'tint',
  'cohesion', 'tempo', 'dir', 'variant', 'miss'];
const pick = r => { const o = {}; for (const k of SLOTS) if (k in r) o[k] = r[k]; if (r.hint) o.hint = r.hint; return o; };

// The inputs. Kept short and fixed; add to the end so earlier entries keep their place.
const tok = (gesture, dir, sense, firm, pace) => ({ gesture, dir, sense, firm, pace });
const CASTS = [
  [tok('spiral', '-', 'cw', 'firm', 'slow'), { words: 'slow river' }],
  [tok('line', 'e', '-', 'even', 'even')],
  [tok('arc', 'n', 'ccw', 'loose', 'fast')],
  [tok('ring', '-', 'cw', 'firm', 'even')],
  [tok('ring', '-', 'ccw', 'firm', 'even')],
  [tok('zigzag', 'ne', '-', 'even', 'fast')],
  [tok('wave', 'w', '-', 'loose', 'slow')],
  [tok('point', '-', '-', 'firm', 'even')],
  [tok('line', 'e', '-', 'even', 'even'), tok('ring', '-', 'cw', 'firm', 'even')],
  [tok('ring', '-', 'cw', 'firm', 'even'), tok('line', 'e', '-', 'even', 'even')],
  [{ words: 'river' }],
  [{ words: 'Rivers' }],
  [{ words: 'quiet stone' }],
  [{ words: 'stone quiet' }],
  [{ words: 'glimmerwick' }],
  [tok('wave', 's', '-', 'even', 'slow'), { words: 'the sea remembers' }]
];
const WORDS = ['river', 'Rivers', 'stone', 'quiet', 'slowly', 'light', 'falling', 'glimmerwick', 'tree', 'whisper',
  'ocean', 'árnyék'];

function build() {
  const lex = Words.load(data.lexicon);
  const set = Gesture.loadTemplates(data.gestures);
  const strokes = data.gestures.gestures.map(g => {
    // a rule gesture (the point) has no points of its own: five points well inside its maxExtent
    const e = g.rule && g.rule.maxExtent, v = g.variants ? g.variants[0]
      : { id: 'rule', points: [[50, 50], [50 + e / 8, 50], [50 + e / 8, 50 + e / 8], [50, 50 + e / 8], [50, 50]] };
    const pts = v.points.map((p, i) => [p[0], p[1], i * 20]);
    const r = Gesture.recognise(set, pts);
    return { gesture: g.name, variant: v.id, points: pts,
      recognised: { gesture: r.gesture, status: r.status, score: r.score, firm: r.firm, token: r.token },
      cast: pick(castOnce([{ stroke: pts }])) };
  });
  return {
    format: 'nooro-creation-fixtures', version: 1,
    about: 'Reference values from nooro/creation for the Unreal port (nooro/unreal/SETUP.md, E4). Made by ' +
      'nooro/unreal/make-fixtures.js; do not edit by hand.',
    sources: Object.fromEntries(FILES.map(f => [f, crypto.createHash('sha256').update(raw[f]).digest('hex')])),
    tolerance: { score: 1e-9, note: 'seeds, keys and slots must match exactly; recognition scores within this' },
    casts: CASTS.map(steps => ({ steps, result: pick(castOnce(steps)) })),
    words: WORDS.map(w => { const l = Words.lookup(lex, w); return { input: w, lemma: l.lemma, known: l.known, tags: l.tags, vec: l.vec }; }),
    strokes
  };
}

const text = JSON.stringify(build(), null, 1) + '\n';
if (process.argv.includes('--check')) {
  const now = fs.existsSync(OUT) ? lf(fs.readFileSync(OUT, 'utf8')) : '';
  if (now !== text) { console.error('creation-fixtures.json is not current: run node nooro/unreal/make-fixtures.js'); process.exit(1); }
  console.log('creation fixtures current');
} else {
  fs.writeFileSync(OUT, text);
  const f = JSON.parse(text);
  console.log(`creation-fixtures.json: ${f.casts.length} casts, ${f.words.length} words, ${f.strokes.length} strokes, ` +
    `${Math.round(text.length / 1024)} KB`);
}
