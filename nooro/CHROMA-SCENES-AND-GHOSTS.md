# Nooro: chroma sand, strands, scenes and ghosts

Direction set by the Founder on 2026-12-09. Bundle 1 is built; bundles 2 and 3 are built in Unreal (P3c, 2026-12-11,
data in `nooro/data/`, see `unreal/DUNES-BUILD.md`), not yet on the page; the memory upload is a separate fork.

## The two techniques (built in v9)

- **Chroma sand.** One GPU grain layer (`vsChroma` / `fsChroma` in `index.html`) that every sand event draws
  through. A grain at rest is silver; in motion it runs through its colours like oil on water, the way the moving
  sand murals of *Foundation* (Apple TV+) shift and hold a picture. Each event is a list of target shapes; grains
  flow between them with a per-grain stagger, arcing and swirling in transit. 14 000 grains per event (5 000 with
  reduced motion), depth-tested against the raymarched scene.
- **Strands.** `strand()` in the same shader: a procedural bundle of strands twisted round one axis, thinning to the
  tip, with a whip that travels outward and grows as it goes. After the tentacle bundles Sony Pictures Imageworks
  built for the Mimics in *Edge of Tomorrow* (SIGGRAPH 2014, "Procedural Tentacle Bundles"): animated by a few
  high-level controls (root, tip, growth, whip), not by hand. Used for the ascension's roots, the lightning, and the
  sandfall streams; the same function will drive anything that moves through the sand or the air.

## Bundle 1: the lives of a thought (built, v9)

| Idea | Key | What happens |
|------|-----|--------------|
| Drift | R | a wisp's grains circle, settle into ripples, heap into a ridge, stand up as a young soft pillar |
| Ascension | T | a real pillar comes apart into grains, its roots tear free as whipping strands, the column lifts and becomes a whale calf; a ring of grains stays |
| Fulgurite | B | a branching bolt, a flash, the pillar's sand bursts outward and falls, a tube of glass grows, glowing orange and cooling to clear |
| Sandfall | S | a low-cohesion pillar wears down to a stump; its sand streams downwind in strands and settles into new ripples |

The raymarched pillar is changed through `uPa` / `uPb` (cell id, height scale, centre, seed, cohesion), so the
grains and the solid pillar stay in step even if the JavaScript copy of the hash drifts from the GPU's.

## Bundle 2: chroma scenes (built in Unreal, P3c; not on the page yet)

Chroma sand forms small 3D scenes that play out and fall apart: imagination building something in a head, or a
memory being relived.

- **Scene grammar.** A scene is a few primitives (box, cylinder, sphere, plane, a humanoid of capsules) placed in a
  small space, each sampled as a target shape for grains. Grains rise from the sand, form the set piece by piece
  (imagined: built in the order you would think of it; remembered: whole at once, then details fade first).
- **Two modes, two feels.** *Imagining*: pieces appear, get moved, are replaced; colours run strong. *Reliving*: the
  scene replays the same short motion a few times, each loop a little less exact, then sifts back into the dunes.
- **A small library to start:** a kitchen table with two chairs; a doorway and a figure in it; a swing; a boat on
  the dune-sea; a bed and a window. Each is data (a JSON of primitives and keyframes), so the memory fork can add more.
- **Where they happen:** near hearths and grief hollows (remembered), around the dream and wisps (imagined).

## Bundle 3: ghosts (built in Unreal, P3c; not on the page yet)

After the phantoms of *Dark Souls*: vague human shapes walking and searching the land, solid for a moment, fading
the next. No words, no sound: everything is in movement and gesture.

- **Bodies.** Chroma-sand humanoids: a skeleton of about 15 joints, grains on capsules round the bones, a faint
  strand trail as they move. Corporeal (dense, silver) ↔ faded (sparse, chroma-tinted), on a slow cycle.
- **Motion.** Procedural gait plus short gesture clips as data (search, kneel, reach, embrace, turn back, wave,
  sit and wait, dance a few steps). Clips are joint-angle keyframes, so they can be authored by hand or later
  captured.
- **Snippets.** A ghost plays one: a personal memory (kneeling at a hollow, writing in the sand), a memorable moment
  (arms thrown up), or a crossing: two ghosts meet, share one gesture (a nod, an embrace, a dance), and part.
- **Rules.** Silent; they never look at you directly; they walk through pillars; a crossing that ends in an
  embrace leaves a hearth's spark.

## An example: two ghosts at a lake (Founder, 2026-12-09)

**Only an example.** The Founder's word (2026-12-09): do not build the engine around this one scene. What carries over
is the *order of forming* (steps 2–5) and the two rules below; the lake, the ghosts and the meeting are one
illustration of them. The engine that matters is the creation engine: `nooro/CREATION-ENGINE.md`.

1. **Approach.** Two ghosts appear some way apart and walk toward each other.
2. **The big movement.** As the distance closes, the sand between them starts to swirl like chroma. First the
   largest shape: the lake's hollow sinks and deepens.
3. **Soft surroundings.** Soft environmental shapes rise around it: the banks, low mounds, a shore line.
4. **Casting moulds (kiöntőformák).** A wind moves sand into invisible moulds and slowly fills them, so each detail
   appears by filling up its own form. This is how any visual detail takes shape in any scene.
5. **The moving things.** Near the end, worm- or tentacle-like strands (the Edge of Tomorrow bundles) dig quickly
   across the sand to where the scene's moving parts belong, and morph into them: ripples on the water, reeds, a
   bird.
6. **The meeting.** When they meet, the two stand at the lake that formed while they were closing the distance.

### Rule: colour follows focus

Only the few main parts get their true colour, and only briefly, while they are in focus. Everything else stays
moderate to pale.

### Rule: amorphous, incomplete, uneven

A scene is amorphous and never complete. Integrity, cohesion and resolution vary chaotically and at random from
part to part. For every aspect measured as a ratio (grains, parts, time, screen area, distance, colour), quality
and detail concentrate in 25 per cent of it. The rest falls through varying levels of decay: lower resolution
(fewer, coarser grains), looser cohesion (jitter, gaps, drift), paler colour.

Implementation sketch: each part of a scene gets an importance score; per aspect, the top quarter is full quality,
and the rest gets a random decay level (0.2–0.9) drawn per part and changed slowly over time, so the decay itself
wanders.

## Fork: uploading memories into Nooro (open, separate session)

The Founder wants a way for people to upload memories of any kind (a photo, a voice note, a text, a place) into
Nooro, where each is kept and expressed in some form: a chroma scene, a ghost's gesture, an underfoot find.
That is developed in its own session; its design lands in `nooro/MEMORY-UPLOAD.md`.
