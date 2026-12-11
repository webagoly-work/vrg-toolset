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
whether creation costs something (dream strain already exists).
