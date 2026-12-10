# Part 04/7: creation-grammar (attempt 1)

Branch `wt/nooro-night-builder`, 2026-12-10, night run. Stage 1 of `nooro/CREATION-ENGINE.md` is built in
`nooro/creation/` as plain modules with no page yet: a stroke recogniser, a word input and the seeded generator,
with 64 checks. The part does not depend on an earlier part.

## What was built

| Commit | What |
|--------|------|
| `54e7f0ba` | **Strokes.** `gesture.js` is a $P point-cloud recogniser written from Vatavu, Anthony, Wobbrock (2012), with $1's resampling (Wobbrock et al. 2007); no code copied. The seven base strokes live in `gestures.json` (`nooro-gestures` v1) as point lists. Each variant asks for its rotated copies (`rotate`) and its mirror (`mirror`), because $P does not rotate or mirror clouds. It also names the measured features it needs (`requires`: net turns, closure, corners, bend, one-way turning): these separate what point clouds blur (ring vs. loose spiral, flat wave vs. line, arc vs. wave), and a miss costs a fifth of the score. The point is a rule (`maxExtent`). Quality: length, speed, curvature, net turns, wobble (jitter against a smoothed copy), bend, closure, corners, direction (8-way, screen compass), turning sense, pace, folded into cohesion and then firm / even / loose. Each stroke is **clean**, a **close miss** or **unformed**, and becomes a small token. `make-gestures.js` shows how the first templates were drawn; the JSON is the source from now on. |
| `69ed103c` | **Words.** `words.js` plus `lexicon.json` (`nooro-lexicon` v1): 422 hand-tagged English words over 65 meaning tags in four groups (motion, form, feel, realm). `thing` marks a concrete noun and weighs 0.3. Plain English endings come off (rivers, drifting, glowed, softly, spinning, cried). An unknown word gets two tags from an FNV hash of its letters, at a third of a known word's weight: always the same faint something. Stop words are dropped and accented letters kept. There is no network and no model. |
| `eb430d39` | **The generator.** `generator.js` plus `results.json` (`nooro-results` v1). A cast is a sequence of strokes, words or pre-read tokens. It becomes a **key** (strokes in order; words as a sorted bag of lemmas) and **one feature vector**: three stroke positions × (gesture one-hot, direction from a table, sense, firmness, pace), plus the words' summed meaning. SimHash (Charikar 2002), with ±1 hyperplanes as in Achlioptas (2003), turns the vector into a 64-bit **seed**. Each grammar slot reads its own band of seed bits: form (16 shapes), accent (12 patterns), arrangement (10), scale (4), forming order (8, each keeping the scene canon *big movement, soft shapes, moulds, strands*, with steps left out, never reordered), motion (16) and tint (8). The quality goes straight in: cohesion from firmness, tempo from pace (or from the words' fast/slow), direction from the last open stroke. A per-key `variant` lets synonyms share the seed but not the fine detail. The **cache** keeps every find, frozen, by key, and exports as `nooro-creations` v1. A **close miss** is not a find: the hint names the meant gesture, form and motion, and how far the sand gets through the meant forming order (`formsTo`) before it falls. The hash uses only `+ - * /` and `sqrt` in a fixed order, so the Unreal port can get the same seed from the same tokens. (The commit message says 65/65; there are 64 checks. My miscount; the message was not rewritten.) |
| `9eb6dc95` | **Docs.** `CREATION-ENGINE.md` gains *What exists now (stage 1)*. The three questions that were "open before any building" are marked still open, with six new open points from building it. Also `nooro/creation/README.md` (files, how to use, the rules and the checks that prove them). |

Every commit carries the rebuilt Akashic Records (`node nooro/records/build.js`, then `--check`: 38 → 43 files, all
current). No key was added: there is no page in this part, so `nooro/index.html` changed only by its records block.

## How it was tested

**Baseline** before any change: `node nooro/creation/test.js` did not exist (the part creates it), and
`node nooro/records/build.js --check` gave `records current: 34 files` (exit 0).

After each step: test.js went 26/26 (strokes), then 33/33 (+ words), then 64/64 (+ generator). The records were
rebuilt and checked each time. Final run (abridged; every line is PASS):

```
$ node nooro/creation/test.js
PASS recognises the base strokes at 1% jitter: >= 95% overall, >= 80% each (random size, place, rotation, mirror, direction)
     [{"overall":"0.976","per":{"line":30,"arc":30,"ring":30,"spiral":30,"zigzag":30,"wave":25,"point":30}}]
PASS recognises the base strokes at 3% jitter ...  [same counts]
PASS a stroke drawn backwards is the same gesture, its turning sense flips  [["cw","ccw"]]
PASS a gesture added as data (a triangle) is recognised with no code change  [{"g":"triangle","s":"0.84"}]
PASS cohesion: a slow, clean stroke is firm; a fast, shaky one is loose  [["0.72","0.32","fast"]]
PASS words that mean alike land close: each pair closer than its odd one out, alike >= 0.5, unlike <= 0.2 on average  [{"alike":"0.65","unlike":"0.02","wrong":[]}]
PASS every forming order keeps the canon (big movement, soft shapes, moulds, strands): steps left out, never reordered
PASS no grammar term is a thing: none of the lexicon's 53 thing-words is a shape, pattern, order or motion  [[]]
PASS 200 casts, half of them naming a thing (tree, boat, sword ...): every result is made only of grammar terms  [[]]
PASS same input, same result: two separate generators with empty caches agree field for field
PASS a stroke drawn again a little apart, and a word in another form, read the same: same key, same result
PASS the seed hash is pinned: a fixed cast keeps its recorded seed  [c46448a2531a1427]
PASS near inputs give related results: one step of firmness, direction or pace, or a synonym, keeps >= 60% of the slots; unrelated casts share <= 35%
     [{"firm":"0.78","dir":"0.77","pace":"0.79","synonym":"0.80","unrelated":"0.20"}]
PASS words alone: synonyms share more of the result than unrelated words  [["0.66","0.29"]]
PASS order matters: spiral then line is another cast than line then spiral  [{"differ":33}]
PASS once found it stays: after the grammar changes, the kept result comes back; without the cache the same cast would now be another  [["column","column","cone"]]
PASS a close miss: the sand almost forms, then falls; the hint names the meant gesture, part of its forming order and its form
PASS a miss is not a find: nothing is kept, and the same miss gives the same hint
PASS a closer miss forms further before it falls  [[0.62,0.86]]
PASS a drawn stroke that is almost a gesture becomes a close miss with a hint  [{"g":"spiral","score":"0.74","formsTo":0.85}]
PASS an unformed scribble still gets a result (loose, marked ? in its key)
PASS the modules make no network requests
PASS the modules load no libraries
all checks passed                                                    (exit 0, about 4 s)

$ node nooro/records/build.js --check
records current: 43 files                                            (exit 0)

$ node nooro/records/verify.js
40/40 checks passed; screenshots in docs/night-review/nooro/shots    (exit 0)
```

The browser check was run only to confirm that the bigger records block (page 411 → 476 KB) still opens cleanly.
Its run rewrote the screenshots in `docs/night-review/nooro/shots`. My attempt to restore them was denied, so they
are committed with this report as this run's screenshots, as part 03 did.

How the recogniser was tuned (with seeded synthetic strokes, in a probe outside the repo):

- Plain $P put a sixth of the rings down as spirals and most flat waves as lines or zigzags.
- A lightly smoothed copy of the stroke, for turning and corners, made jitter stop counting as curvature.
- The `requires` features brought it to about 98%.
- `accept` 0.75 and `floor` 0.60 were set from the score spread.

## What is left

- **Real strokes.** The thresholds and the requirement bounds were tuned on synthetic strokes, so mouse, touch and
  pen strokes should retune them. Wave is the weakest gesture (25/30; it loses to zigzag), the pitfall *Black & White*
  is known for. The 1% and 3% jitter runs gave identical counts. I did not check whether the same five waves fail at both; a
  harder jitter level in the test would show it.
- **The page.** CREATION-ENGINE.md stage 1 also names a WebGL sketchbook built on the v9 chroma engine, where you
  draw and the chroma sand answers. This part was the module only. The modules are UMD, so a page can inline them
  the way `nooro/land/build.js` inlines `rules.js`.
- **Overlap** (strokes drawn over each other) is not a feature yet; only order is.
- The open points listed in CREATION-ENGINE.md: lean toward look-alike results (asked below), whose cache it is
  (per traveller, or shared with a first-discovery mark), words in Hungarian and spoken words, what a miss costs.
  The three older questions (the "will" session, the base gesture set, the cost of creation) are untouched.

## Questions asked

5. *Should a gesture or word lean toward its look-alike result (a spiral toward swirling forms)?*
   A = no lean, results stay found, not chosen (as built; a lean can come later as data);
   B = a light lean, the seed still decides. **Default A, built as A.**
