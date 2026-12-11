// Nooro, the creation engine stage 1: the seeded result generator.
//
// A cast is a sequence of strokes and words. Each stroke is read by the recogniser (gesture.js) into a small token
// (gesture, direction, turning sense, firmness, pace, and whether it was clean, a close miss or unformed); each word
// is read by words.js into a meaning vector. The whole sequence becomes
//   - a key: the canonical text of the tokens (strokes in order, words as a sorted bag), and
//   - one feature vector: a block per stroke position (order matters) plus the summed meaning of the words.
// The vector is hashed to a 64-bit seed with SimHash, and each slot of the result grammar (results.json) reads its own
// band of seed bits. SimHash keeps closeness: two vectors at angle theta differ in each bit with probability
// theta / pi, so near inputs share most bits and so most slots ("near inputs give related results"), while unrelated
// inputs share about as much as chance. Written from the papers, no code copied:
//   Charikar, M. S. (2002). Similarity estimation techniques from rounding algorithms. Proc. STOC '02, 380-388.
//     (random hyperplanes; the sign of each projection is one bit)
//   Achlioptas, D. (2003). Database-friendly random projections. J. Comput. Syst. Sci. 66(4), 671-687.
//     (+1 / -1 entries are as good as Gaussian ones; here they keep the hash free of transcendental functions)
//
// The rules of the engine (nooro/CREATION-ENGINE.md, nooro/MEDIA-SOURCES.md):
//   - No nouns as results (Borges, "Tlon, Uqbar, Orbis Tertius", 9/10): a result is made only of grammar terms, each
//     a shape, a pattern, an order or a motion.
//   - Invent once, then fixed (Infinite Craft, 9/10): the first cast of a key invents its result and the cache keeps it;
//     later casts of the key return the kept one, even after the grammar changes. The first one is marked first.
//   - Same input, same result; near inputs, related results (above); a close miss (a stroke that is almost a gesture)
//     gives a hint: the sand almost forms what was meant, a part of its forming order, then falls. A miss is not a find.
//   - Stroke quality is part of the result: firmness gives cohesion, pace gives tempo, the last stroke's direction
//     gives the motion's direction. Unknown on purpose: nothing lists recipes.
//
// Determinism across machines (and the Unreal port): the hash uses only + - * / and sqrt, which IEEE 754 rounds
// exactly, over a fixed loop order; directions come from a table, not from cos and sin.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./gesture.js'), require('./words.js'));
  else root.NooroGenerator = factory(root.NooroGesture, root.NooroWords);
})(typeof self !== 'undefined' ? self : this, function (Gesture, Words) {
  'use strict';

  const BITS = 64;
  const POSITIONS = 3;          // strokes 4, 5, ... fold into the third position (CREATION-ENGINE.md: two or three)
  const GDIM = 12;              // one-hot room for gesture names; names past the twelfth share a hashed slot
  const SDIM = GDIM + 5;        // + dir (2) + sense + firm + pace
  const STROKE_W = 1, WORD_W = 0.8, UNFORMED_W = 0.4;
  const R2 = Math.SQRT1_2;
  const DIRV = { e: [1, 0], se: [R2, R2], s: [0, 1], sw: [-R2, R2], w: [-1, 0], nw: [-R2, -R2], n: [0, -1], ne: [R2, -R2], '-': [0, 0] };
  const LEVEL = { loose: -1, even: 0, firm: 1, slow: -1, fast: 1 };
  const COHESION = { firm: 0.85, even: 0.55, loose: 0.25 };
  const MARK = { clean: '', near: '~', unformed: '?' };

  // a tiny seeded integer generator (Wellons's lowbias32 mixer over a counter) for the hyperplanes
  function mix(x) {
    x = (x ^ (x >>> 16)) >>> 0; x = Math.imul(x, 0x7feb352d) >>> 0;
    x = (x ^ (x >>> 15)) >>> 0; x = Math.imul(x, 0x846ca68b) >>> 0;
    return (x ^ (x >>> 16)) >>> 0;
  }

  function loadGrammar(data) {
    if (!data || data.format !== 'nooro-results') throw new Error('not a nooro-results file: ' + (data && data.format));
    if (data.version !== 1) throw new Error('nooro-results version ' + data.version + ' is not known');
    for (const [name, s] of Object.entries(data.slots)) {
      if (!s.options || !s.options.length) throw new Error('slot ' + name + ' has no options');
      if (s.bits[0] < 0 || s.bits[1] < 1 || s.bits[0] + s.bits[1] > BITS || s.bits[1] > 31) throw new Error('slot ' + name + ' reads bits out of range');
    }
    return data;
  }

  function create(opt) {
    const grammar = loadGrammar(opt.results);
    const set = opt.gestures ? Gesture.loadTemplates(opt.gestures) : null;
    const lex = opt.lexicon ? Words.load(opt.lexicon) : null;
    const names = set ? set.names.slice() : ['line', 'arc', 'ring', 'spiral', 'zigzag', 'wave', 'point'];
    const DIM = POSITIONS * SDIM + (lex ? lex.tags.length : 0);
    // the hyperplanes: BITS rows of +1 / -1, fixed by hashSeed
    const planes = [];
    for (let b = 0, c = 0; b < BITS; b++) {
      const row = new Int8Array(DIM);
      for (let i = 0; i < DIM; i++, c++) row[i] = mix((grammar.hashSeed >>> 0) ^ mix(c)) & 1 ? 1 : -1;
      planes.push(row);
    }
    const cache = opt.cache instanceof Map ? opt.cache : new Map(opt.cache ? importCache(opt.cache) : []);

    // ---- reading the input -----------------------------------------------------------------------------------------
    // input: an array of steps, each { stroke: points } | { word: 'river' } | { words: 'a phrase' } | a token
    function read(input) {
      const steps = Array.isArray(input) ? input : input && input.steps;
      if (!steps || !steps.length) throw new Error('nothing to cast');
      const strokes = [], words = [];
      for (const s of steps) {
        if (s.stroke) {
          if (!set) throw new Error('strokes need the gesture templates');
          const r = Gesture.recognise(set, s.stroke, opt.recognise);
          strokes.push(Object.assign({}, r.token, { cohesion: r.cohesion }));
        } else if (s.word !== undefined || s.words !== undefined) {
          if (!lex) throw new Error('words need the lexicon');
          words.push(...(s.word !== undefined ? [Words.lookup(lex, s.word)] : Words.phrase(lex, s.words)));
        } else if (s.gesture) {
          strokes.push({ gesture: s.gesture, status: s.status || 'clean', dir: s.dir || '-', sense: s.sense || '-',
            firm: s.firm || 'even', pace: s.pace || 'even', score: s.score === undefined ? 1 : s.score });
        } else throw new Error('a step is a stroke, a word or a token');
      }
      for (const t of strokes) {
        if (!(t.dir in DIRV) || !(t.firm in COHESION) || !['slow', 'even', 'fast'].includes(t.pace) || !(t.status in MARK)) {
          throw new Error('a stroke token out of range: ' + JSON.stringify(t));
        }
      }
      if (!strokes.length && !words.length) throw new Error('nothing to cast');
      return { strokes, words };
    }

    const strokeKey = t => t.gesture + MARK[t.status] + '.' + t.dir + '.' + t.sense + '.' + t.firm + '.' + t.pace;
    function keyOf(r) {
      return 's:' + r.strokes.map(strokeKey).join('|') + ';w:' + r.words.map(w => w.lemma).sort().join(',');
    }

    function gestureSlot(name) {
      const i = names.indexOf(name);
      return i >= 0 && i < GDIM - 1 ? i : GDIM - 1;   // the last slot holds every later name
    }

    function vectorOf(r) {
      const v = new Array(DIM).fill(0);
      r.strokes.forEach((t, k) => {
        const o = Math.min(k, POSITIONS - 1) * SDIM, w = STROKE_W;
        v[o + gestureSlot(t.gesture)] += (t.status === 'unformed' ? UNFORMED_W : 1) * w;
        const d = DIRV[t.dir];
        v[o + GDIM] += 0.5 * d[0] * w; v[o + GDIM + 1] += 0.5 * d[1] * w;
        v[o + GDIM + 2] += (t.sense === 'cw' ? 0.5 : t.sense === 'ccw' ? -0.5 : 0) * w;
        v[o + GDIM + 3] += 0.35 * LEVEL[t.firm] * w;
        v[o + GDIM + 4] += 0.35 * (LEVEL[t.pace] || 0) * w;
      });
      if (lex && r.words.length) {
        const m = Words.meaning(lex, r.words);
        let n = 0; for (const x of m) n += x * x; n = Math.sqrt(n);
        // a known word's meaning comes in at full weight; a bag of only faint (unknown) words keeps its faintness
        const scale = WORD_W / Math.max(n, 1);
        for (let i = 0; i < m.length; i++) v[POSITIONS * SDIM + i] = m[i] * scale;
      }
      return v;
    }

    // SimHash: bit b is the sign of the vector's projection on hyperplane b -> [hi, lo] as two uint32
    function seedOf(v) {
      let hi = 0, lo = 0;
      for (let b = 0; b < BITS; b++) {
        const row = planes[b];
        let d = 0;
        for (let i = 0; i < DIM; i++) if (v[i] !== 0) d += row[i] * v[i];
        if (d >= 0) { if (b < 32) lo = (lo | (1 << b)) >>> 0; else hi = (hi | (1 << (b - 32))) >>> 0; }
      }
      return [hi >>> 0, lo >>> 0];
    }
    function band(seed, first, count) {
      let x = 0;
      for (let i = 0; i < count; i++) {
        const b = first + i, bit = b < 32 ? (seed[1] >>> b) & 1 : (seed[0] >>> (b - 32)) & 1;
        x |= bit << i;
      }
      return x >>> 0;
    }
    // a band of bits -> an option; contiguous ranges, so a flip in a low bit often keeps the option
    function pick(seed, slot) {
      const v = band(seed, slot.bits[0], slot.bits[1]);
      return slot.options[Math.floor(v * slot.options.length / Math.pow(2, slot.bits[1]))];
    }
    const hex = s => s.map(x => x.toString(16).padStart(8, '0')).join('');

    // ---- inventing ------------------------------------------------------------------------------------------------
    function invent(r, key) {
      const seed = seedOf(vectorOf(r)), S = grammar.slots, res = { key, seed: hex(seed), grammar: grammar.version };
      res.form = pick(seed, S.form);
      res.accent = r.strokes.length + r.words.length > 1 ? pick(seed, S.accent) : null;
      res.arrangement = pick(seed, S.arrangement);
      res.scale = pick(seed, S.scale);
      const ord = pick(seed, S.order);
      res.order = { id: ord.id, stages: ord.stages.slice() };
      res.motion = pick(seed, S.motion);
      res.tint = pick(seed, S.tint);
      // the quality of the strokes, read straight into the result
      const st = r.strokes;
      res.cohesion = st.length ? Math.round(100 * st.reduce((a, t) => a + COHESION[t.firm], 0) / st.length) / 100 : COHESION.even;
      const pace = st.reduce((a, t) => a + (LEVEL[t.pace] || 0), 0);
      if (st.length) res.tempo = pace > 0 ? 'quick' : pace < 0 ? 'slow' : 'even';
      else {
        const fast = r.words.some(w => w.known && w.tags.includes('fast')), slow = r.words.some(w => w.known && w.tags.includes('slow'));
        res.tempo = fast && !slow ? 'quick' : slow && !fast ? 'slow' : 'even';
      }
      const open = st.filter(t => t.dir !== '-');
      res.dir = open.length ? open[open.length - 1].dir : '-';
      // the full key's own hash: synonyms share the seed but not their fine detail
      res.variant = Words.fnv(key) % 1000;
      return res;
    }

    const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
    const copy = o => JSON.parse(JSON.stringify(o));

    function found(r) {
      const key = keyOf(r);
      if (cache.has(key)) return Object.assign(copy(cache.get(key)), { first: false });
      const res = freeze(invent(r, key));
      cache.set(key, res);
      return Object.assign(copy(res), { first: true });
    }

    // ---- casting --------------------------------------------------------------------------------------------------
    function cast(input) {
      const r = read(input);
      const near = r.strokes.map((t, i) => t.status === 'near' ? i : -1).filter(i => i >= 0);
      if (!near.length) return Object.assign(found(r), { miss: false });
      // a close miss: what was meant is the same cast with the near strokes clean. The sand almost forms it, then
      // falls. The meant result is read from the cache when already found, else invented without being kept.
      const meant = { strokes: r.strokes.map(t => t.status === 'near' ? Object.assign({}, t, { status: 'clean' }) : t), words: r.words };
      const mk = keyOf(meant), m = cache.has(mk) ? cache.get(mk) : invent(meant, mk);
      const closeness = Math.min(1, Math.max(0, Math.min(...near.map(i => {
        const t = r.strokes[i], acc = (opt.recognise && opt.recognise.accept) || Gesture.DEFAULTS.accept;
        const flo = (opt.recognise && opt.recognise.floor) || Gesture.DEFAULTS.floor;
        return (t.score - flo) / (acc - flo);
      }))));
      const formsTo = Math.round((0.3 + 0.6 * (isFinite(closeness) ? closeness : 0.5)) * 100) / 100;
      const n = Math.max(1, Math.ceil(formsTo * m.order.stages.length));
      return {
        key: keyOf(r), miss: true, first: false, falls: true,
        hint: {
          strokes: near, gestures: near.map(i => r.strokes[i].gesture), formsTo,
          form: m.form, motion: m.motion, stages: m.order.stages.slice(0, n), meantKey: mk, meantFound: cache.has(mk)
        }
      };
    }

    function exportCache() {
      return { format: 'nooro-creations', version: 1, grammar: grammar.version, entries: [...cache.entries()].map(([k, v]) => [k, copy(v)]) };
    }

    return { read, keyOf, vectorOf, seedOf, cast, cache, exportCache, grammar, DIM };
  }

  function importCache(data) {
    if (!data || data.format !== 'nooro-creations') throw new Error('not a nooro-creations file: ' + (data && data.format));
    if (data.version !== 1) throw new Error('nooro-creations version ' + data.version + ' is not known');
    return data.entries.map(([k, v]) => [k, Object.freeze(v)]);
  }

  return { create, importCache, loadGrammar, BITS, POSITIONS };
});
