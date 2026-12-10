# Nooro: the creation engine, stage 1 (modules, and Cast in the realm)

Stage 1 of `nooro/CREATION-ENGINE.md` as plain JavaScript modules that run in Node and, unchanged, in a page
(each is a UMD-style module: `require` in Node, a global `NooroGesture` / `NooroWords` / `NooroGenerator` in the
browser). No network, no libraries, no model. A cast is a sequence of strokes and words, and it always gets an answer.

| File | What it is |
|------|------------|
| `gesture.js` | The stroke recogniser, of the $P family (Vatavu, Anthony, Wobbrock 2012), written from the paper. It also measures how the stroke was drawn: length, speed, curvature, net turns, wobble, bend, closure, corners, direction, turning sense, and from them a cohesion value (firm / even / loose). |
| `gestures.json` | `{ format: "nooro-gestures", version: 1 }`. The base strokes (line, arc, ring, spiral, zigzag, wave, point) as point lists. Each variant says how many rotated copies it wants (`rotate`), whether it wants its mirror image (`mirror`), and which measured features it needs (`requires`). The point is a rule (`maxExtent`). A new gesture is a new entry, not new code. |
| `ghost-gestures.json` | `{ format: "nooro-ghost-gestures", version: 1 }`. **A stub, nothing reads it yet.** How Bundle 3 ghosts grow the vocabulary (`CHROMA-SCENES-AND-GHOSTS.md`, *Ghosts teach gestures*): five clips (four ghost snippets as rough joint-angle keys, one line of an unseen walker's tracks) that each end in a gesture, and the gesture it teaches (loop, vee, hook, eight, hairpin), written as a `gestures.json` entry so `addGesture(set, clip.teaches)` takes it unchanged. |
| `make-gestures.js` | How the first seven were drawn. The JSON is the source from now on. |
| `words.js` | Words with no model: each word becomes a meaning vector over the tags of `lexicon.json`. Plain English endings come off. An unknown word counts faintly and always the same way. |
| `lexicon.json` | `{ format: "nooro-lexicon", version: 1 }`. 422 hand-tagged words over 65 meaning tags (motion, form, feel, realm). `thing` marks a concrete noun and weighs little. |
| `generator.js` | The seeded generator. It reads the strokes into tokens and the words into meanings, builds a key and one feature vector, hashes the vector with SimHash (Charikar 2002), and picks each slot of the result from its own band of seed bits. Results are kept by key. |
| `results.json` | `{ format: "nooro-results", version: 1 }`. The result grammar: form (shape), accent (pattern), arrangement, scale, forming order, motion and tint, each with its own seed bits. It also holds the canonical forming order and what each stage means. |
| `inline.js` | Copies the three modules and three data files into `nooro/index.html` (between the `creation` markers); `--check` says whether the page's copy is current. Run it after changing a module. |
| `verify.js` | Drives Cast mode (G) in the page in headless Edge/Chrome with mouse, keyboard and touch (24 checks, screenshots in `docs/night-review/nooro/shots-creation`). |
| `test.js` | 66 checks: recognition, quality, words, every rule of the generator, and the page's inline copy. |

```
node nooro/creation/test.js          # exit 1 when a check fails (about 4 s)
node nooro/creation/inline.js        # after changing a module: copy it into the page
node nooro/creation/verify.js        # the page in a headless browser (about a minute)
```

## Using it

```js
const Gen = require('./generator.js');
const gen = Gen.create({ results: require('./results.json'), gestures: require('./gestures.json'),
                         lexicon: require('./lexicon.json'), cache: savedCacheOrNothing });
const r = gen.cast([{ stroke: [[x, y, t], ...] }, { stroke: [...] }, { words: 'slow river' }]);
// r = { key, seed, form, accent, arrangement, scale, order: { id, stages }, motion, tint,
//       cohesion, tempo, dir, variant, first, miss: false }
// or, for a close miss: { key, miss: true, falls: true, hint: { gestures, formsTo, form, motion, stages, ... } }
const saved = gen.exportCache();   // { format: "nooro-creations", version: 1, grammar, entries }
```

A step can also be a token that has already been read, `{ gesture: 'spiral', dir: '-', sense: 'cw', firm: 'firm', pace: 'slow' }`.
The tests use this, and so could a controller or a ghost that teaches a gesture.

## The rules and the checks that prove them

- **No nouns as results** (Borges's Tlön). Every result is made only of grammar terms. Each term is a shape, a
  pattern, an order or a motion, and none is one of the lexicon's 53 thing-words. 200 casts, half of them naming a
  thing, are checked term by term.
- **Invent once, then fixed** (Infinite Craft). The first cast of a key is marked `first` and kept, frozen.
  After the grammar changes, the kept result still comes back. Without the cache, the same cast would now give
  another result.
- **Same input, same result.** Two separate generators agree field for field. A stroke redrawn slightly apart, and
  a word in another form (`Rivers`, `river`), give the same key. The seed of one fixed cast is pinned in the test.
- **Near inputs, related results.** One step of firmness, direction or pace, or a synonym, keeps about 78% of the
  slots; unrelated casts share about 20%. Words that mean alike share their seed but not their key or fine detail.
- **A close miss gives a hint.** A stroke that is almost a gesture (score between `floor` and `accept`) is not
  a find. The sand forms the first stages of what was meant (`formsTo`, further for a closer miss) and falls. The
  hint names the meant gesture, form and motion.
- **Quality is part of the result.** Firmness gives cohesion, pace gives tempo, and the last open stroke gives the
  direction.

Determinism across machines: from the tokens on, the hash uses only `+ - * /` and `sqrt` over a fixed loop order, and
direction comes from a table, so a C++ port in Unreal gets the same seed for the same tokens. Recognition itself uses
`atan2` and `hypot`: a stroke right on a threshold could read differently on another engine. The key is built from
the tokens, so a find, once kept, does not depend on that.
