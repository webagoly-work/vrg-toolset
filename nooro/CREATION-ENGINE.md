# Nooro: the creation engine (direction, 2026-12-09)

The core feature: shaping the environment to the traveller's **will**. "Will" itself gets a creative session of its
own before anything here is fixed. This file holds the direction and the feasibility, not a design.

## What it should be

- **Derived from the Room of Requirement** (*Hogwarts Legacy*): a space that answers what you need, where you conjure,
  alter and vanish things. In Nooro, unlike there, creation is **random, intuitive and partly unknown**: no catalogue
  to pick from, the result is found, not chosen.
- **Combinatory, like *Doodle God*:** a small set of base elements (patterns, shapes, motions) combine into new ones,
  and those combine further. Combinations are discovered, then remembered (the Journal keeps the recipes you have
  found). It applies to everything: scene elements, terrain, creatures, weather.
- **Patterns, shapes and motions** are the vocabulary, not nouns. A spiral, a rising line, a closing ring, a slow
  push, a shake: each means something to the sand, and together they mean more.

## Control: casting by gesture

Starting point: the Founder remembers a game (seen in short web videos) where a spell is cast by mouse movements of
varying difficulty, the difficulty expressing the spell's complexity, intuitive enough to experiment with, so players
guess and map out the combinations themselves. (Which game it was is not known yet; it is not needed to build this.)

In Nooro's style:
- **The stroke is the spell.** You draw on the screen (mouse, touch, later a pen or a controller stick). Each stroke
  is recognised as a base gesture: line, arc, spiral, ring, zig-zag, wave, point, and their direction and speed.
- **Combination = sequence + overlap.** Two or three strokes in a row (or drawn over each other) combine, Doodle God
  style; the order matters.
- **Quality of the stroke is part of the result.** A clean, slow, confident stroke gives a cohesive, detailed form;
  a shaky or fast one gives a looser, more random one (this ties to the 25% rule and to dream strain).
- **Unknown on purpose.** The panel lists no recipes; the sand answers every stroke with *something*, and close
  misses give hints (the sand almost forms, then falls).
- **Recognition:** a template recogniser of the *$1 / $P* family (Wobbrock et al.: small, public algorithms, a few
  hundred lines of JavaScript, no training data needed) for the base strokes, plus measured features (length,
  speed, curvature, wobble, closure) for quality. Templates live in a data file, so new gestures are data, not code.
- **The chroma sand is the feedback.** While you draw, grains follow the stroke in the world; on release they flow
  into the result through the same forming order as every scene (big movement, soft shapes, moulds filled, strands
  for moving things).

## Feasibility

Yes, in both places, in stages:
1. **WebGL page (sketchbook):** the stroke recogniser and a first combination table with ~6 base gestures and
   ~12 results, built on the v9 chroma engine. A few sessions.
2. **Grammar of results:** results as data (primitives + forming order + motion), the same data scenes use, so the
   Unreal port reads the same files.
3. **Unreal:** the same recogniser (C++ or Blueprint; the algorithm is small), results through Niagara and PCG.

Open before any building: the "will" session (what the traveller wants, how intention shows); the base gesture set;
whether creation costs something (dream strain already exists). *(Still open. Stage 1 below was built as a module
anyway, at a part's request, 2026-12-10: the gesture set is data and a starting set, so none of these is settled.)*

## What exists now (stage 1, 2026-12-10)

`nooro/creation/` (see its README): the recogniser, the words and the seeded generator, as plain modules with
66 checks (`node nooro/creation/test.js`), and **in the realm** as Cast mode (key **G**; see *In the page* below).

- **Strokes.** `gesture.js` is a $P point-cloud recogniser (Vatavu, Anthony, Wobbrock 2012), written from the paper.
  It reads the seven base strokes from `gestures.json` (line, arc, ring, spiral, zigzag, wave, point), including
  each variant's rotated and mirrored copies and the measured features it needs (net turns, closure, corners, bend,
  one-way turning). On seeded synthetic strokes of any size, place, rotation and direction it names about 98% right;
  the weak pair is wave and zigzag. It also measures quality: length, speed, curvature, wobble, closure and more,
  folded into cohesion (firm / even / loose). A stroke is **clean**, a **close miss** or **unformed**.
- **Words** (the Founder's Infinite Craft note). `words.js` turns each word into a meaning vector over the 65 tags of
  `lexicon.json` (422 hand-tagged English words). Words that mean alike share tags and land close. An unknown word
  counts faintly. There is no network and no model.
- **The generator.** `generator.js` turns a sequence of strokes and words into a key and one feature vector (strokes
  in order, words as a bag). It hashes the vector to a 64-bit seed with SimHash (Charikar 2002), and each slot of the
  **result grammar** in `results.json` reads its own band of seed bits: form (a shape), accent (a pattern on it),
  arrangement, scale, forming order, motion and tint. The quality goes straight in: cohesion, tempo, direction.
  Every forming order keeps the scene canon (big movement, soft shapes, moulds, strands) and may only leave steps
  out.
- **The rules, each proved by a test.** No nouns as results (Tlön). Invent once, then fixed: the cache keeps a find
  even after the grammar changes (Infinite Craft); the first cast is marked `first`. Same input, same result. Near
  inputs give related results (about 78% of slots shared against about 20%). A close miss gives a hint: the sand
  forms the first stages of what was meant, then falls.

### In the page: Cast (G)

`nooro/index.html` carries the modules inline (copied by `nooro/creation/inline.js`; `test.js` checks the copy byte
for byte and that it casts what the modules cast), so the realm stays one offline file. **G** (or the Cast button)
turns Cast on and pauses the drift:

- A drag on the screen is a **stroke**. Grains of chroma sand follow it on the dunes (a faint coloured ribbon; the
  rest stir in the sand beneath it). A stroke over the sky lands on a wall ahead.
- A small field takes **words**. Strokes cast on release, after a short pause (0.9 s) in which a further stroke joins
  the same cast; Enter in the field casts the words (with any strokes picked with the seven small stroke buttons,
  the keyboard way to cast a stroke).
- A **find** forms where it was drawn, through its result's forming order laid on its life: the swirl (water-like,
  the chroma water), the lift or the sink, soft shapes around it, the accent filled into moulds, strands from the
  sand to the form. Then it moves as its motion says (at its tempo; small and slow under reduced motion) and sifts
  back into grains, details first. Form, accent, arrangement, scale and tint all show.
- A **close miss** forms as far as the miss reaches and falls; the hint names the form it began and the gesture the
  stroke wanted to be.
- A new find goes into the **Journal** as a recipe (*recipe: ring ↻ firm + "river"*); the finds are kept in
  `localStorage` (`nooro.creations`, the `nooro-creations` format), so a cast comes back the same. A known cast is
  marked known and not logged again.
- Esc or G leaves. `node nooro/creation/verify.js` drives it in a headless browser with mouse, keyboard and touch.

Open, from building it (none decided):
- Whether a gesture or word should **lean** toward its look-alike result (a spiral toward swirling forms). As built,
  results are found, not chosen; the question is with the Founder (night questions, 2026-12-10).
- The recogniser's thresholds were tuned on synthetic strokes; **real strokes** (mouse, touch, pen) should retune
  them.
- **Overlap** (strokes drawn over each other, "sequence + overlap" above) is not yet a feature, only order is.
- **Whose cache:** one per traveller, or one shared like Infinite Craft's, with a first-discovery mark in the sand.
- Words in **Hungarian** (or any language other than English), and spoken words.
- Whether a close miss **costs** anything (it ties to the open cost question above).
- From the page: whether a cast should add **dream strain** (the Create knots do); how long the pause before a cast
  should be (0.9 s now); whether a find should stay in the world rather than sift back; the **name** (Cast, since the
  realm already has a Create button for knots; asked, 2026-12-10).
