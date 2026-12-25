# Nooro: chroma sand, strands, scenes and ghosts

Direction set by the Founder on 2026-12-09. Bundle 1 is built; bundles 2 and 3 are planned; the memory upload is a
separate fork.

## The two techniques (built in v9)

- **Chroma sand.** One GPU grain layer (`vsChroma` / `fsChroma` in `index.html`) that every sand event draws
  through. A grain at rest is silver; in motion it runs through its colours like oil on water, the way the moving
  sand murals of *Foundation* (Apple TV+) shift and hold a picture. Each event is a list of target shapes; grains
  flow between them with a per-grain stagger, arcing and swirling in transit. 14 000 grains per event (5 000 with
  reduced motion), depth-tested against the raymarched scene. While it changes it turns water-like, then settles
  back into grains (see *Chroma water* below).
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

## Chroma water: the sand's water-like phase (built, 2026-12-10)

The Founder's direction (`MEDIA-SOURCES.md`, *Solaris*, 8/10): chroma sand is malleable, on the edge between dunes of
sand and a slowly waving ocean. When it changes it often becomes water-like to form, re-form or reset, then settles
back into grains.

**The rule.**

1. **Water only while changing.** Sand is grains at rest and once a form holds. It turns water-like while a form
   appears, re-forms or resets, and settles back into grains afterwards.
2. **Each event has a liquid level** from 0 (grain) to 1 (water) over its life. It is written as four marks, as
   fractions of the event's life: it starts to melt, it is fully liquid, it starts to settle, it is grain again
   (`LIQ` in `index.html`):

   | Event | Key | Marks | Where it is water |
   |-------|-----|-------|-------------------|
   | Drift | R | .10 .22 .70 .88 | the wisp melts into ripples, flows up into the ridge, stands up as a pillar and settles |
   | Ascension | T | .10 .24 .74 .90 | the pillar comes apart as water, rises as a column, forms the calf and settles before it flies |
   | Fulgurite | B | .06 .16 .42 .62 | the burst sand lands as a wash, flows out and settles (bolt and glass stay as they are) |
   | Sandfall | S | .15 .35 .75 .95 | the worn sand streams off like water and settles into the new ripples |
   | The sand sea | O | .04 .16 .80 .94 | the mode on its own: a patch of dunes melts, swells into a dome, re-forms as a ring, lies flat, is sand again |

3. **A front, not a switch.** The liquid reaches a form from upwind first: a grain's own level is the event's level
   pushed back by how far downwind of the centre it lies, so the change sweeps across like a wave reaching the shore.
4. **Liquid grains move as one sheet.** One field moves every grain, so neighbours move together: three travelling
   waves of the Gerstner form running downwind (Tessendorf, "Simulating Ocean Water", 2001) and a curl-noise swirl (Bridson,
   Hourihan and Nordenstam, "Curl-Noise for Procedural Fluid Flow", SIGGRAPH 2007). The swirl is divergence-free, so
   the sheet neither bunches nor tears. Each grain's own jitter fades to 15% while it is water.
5. **Colour flows like oil on water.** In the liquid phase a grain's colour is no longer its own: it follows a
   slowly drifting thin-film thickness field, so bands of colour run across the sheet. Back in grain phase each
   grain has its own colour again (silver at rest).
6. **What stays grain.** Strands (the ascension's roots, the lightning), the glass tube and the ring an ascension
   leaves never turn to water.
7. **Mass is conserved** (in the spirit of Pullman's Dust and Flow-Lenia): the liquid phase only moves the grains an
   event already has. It never adds, drops or hides one. `nooro/records/verify.js` checks that the liquid block of
   `vsChroma` leaves the visibility untouched and that the grain count stays the same through the sand sea.
8. **Reduced motion.** 5 000 grains instead of 14 000; the waves run at 30% strength and 40% speed. The change of
   phase and the colour stay.

The sand sea is an idea with its own switch and opacity (Ideas panel). It comes only when called (O), so the realm
stays quiet.

**Later, not here.** The real thing is a material that slides from a sand law to a fluid law: MLS-MPM in Unreal
(see the cellular-automata note, 2.6). This WebGL version is a look, not a simulation: the forms are still
scripted target shapes, and the water is a field laid over them.

**Open (kept, not decided).** Whether the liquid level should follow something in the world (a pillar's cohesion,
dream strain, how close the traveller is); whether the sand sea should also come by itself now and then; how chroma
water carries over to bundle 2's scenes (a scene that "resets" between loops is the obvious place).

## Bundle 2: chroma scenes (planned)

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

## Bundle 3: ghosts (planned)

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

## Ghosts teach gestures: how the vocabulary grows (design, 2026-12-10)

The Founder's weight (`MEDIA-SOURCES.md`): *Sky: Children of the Light*, 6/10, **on vocabulary**. In *Sky* you relive a
spirit's memory and it teaches you a gesture. Here the gesture is a **stroke**: meeting ghosts is how the creation
engine's vocabulary grows (`CREATION-ENGINE.md`). *Journey*, 5/10, comes in only abstractly: the other walker's tracks,
with no figure. This is design and data only. Nothing in the page reads it yet, and the data is a stub:
`nooro/creation/ghost-gestures.json` (`nooro-ghost-gestures` v1).

**The loop, in one line.** A ghost plays a snippet. The snippet ends in a gesture that leaves a trace. The traveller
follows the trace with a stroke. The gesture becomes a new stroke template, and from then on it is in the recogniser's
set, so a cast can use it.

1. **A snippet ends in a gesture.** Every snippet above (memory, moment, crossing) can close on one movement that
   draws a shape: a hand writing in the sand, arms thrown up, a reach drawn back into a curl, feet dancing a few
   steps. In the clip, this is the **teach window**. During it, one joint (`traces`: a hand or a foot) follows the
   taught points by inverse kinematics, so the points are the gesture and the joint angles only pose the rest of the
   body. The traced joint leaves the strand trail described above, laid on the ground or on the upright plane in front
   of the ghost (`on`).
2. **The trace stays a while.** The ghost fades as it always does, never looking at the traveller. Its trace stays
   faintly in chroma for a time (`follow.traceLasts`, 14 s in the stub), then sifts back. The ghost teaches without
   addressing anyone: the gesture is overheard, not given.
3. **Following is a stroke over the trace.** In Cast mode (G) or a quiet follow of its own (a key is not chosen
   here), the traveller draws over the trace. The stroke is scored against **the clip's own template alone**, not
   the whole set, so a stroke that is nearly a wave cannot be stolen by the wave. It must also lie over the trace
   (`overTrace`: centre and size). The same `accept` and `floor` as a cast apply:
   - **Learnt** at `accept`. The trace brightens whole and the gesture joins the set.
   - A **close follow** between `floor` and `accept`. The trace brightens as far as the stroke reached and stays,
     like a close miss in a cast.
   - Below `floor`, nothing happens. After `tries` follows (3), or once its time is up, the trace sifts back. The ghost
     comes again another time, somewhere else.
4. **A new stroke template.** A clip's `teaches` has exactly the shape of a `gestures.json` entry (name, `requires`,
   variants with `rotate` / `mirror`). Learning it is `addGesture(set, clip.teaches)` in `gesture.js`: no new code, and
   the existing names and their order do not move. In `generator.js` a new name takes the next one-hot slot. The first
   twelve names have their own slots (7 base + the 5 in the stub); a thirteenth would share a hashed slot.
5. **Kept and remembered.** What the traveller has learnt is kept with them (a store beside `nooro.creations`, its own
   `{ format, version }`, not built), and the Journal gets an entry in the catalogue tone. For example: *learnt: the
   eight, from two who danced where they met*. The panel still lists no recipes, and it does not list the gestures
   that are left to learn.

**Before and after.** A ghost's shape drawn before it is learnt is a close miss or unformed. That is the hint: the
sand almost answers, and somewhere a ghost knows the rest. Measured tonight with the real recogniser on the stub
templates (drawn at three angles):

| Taught | From | Before learning it reads as | After |
|--------|------|------------------------------|-------|
| loop | *write-in-the-sand* (memory, kneeling at a hollow) | arc, a close miss (0.62) or unformed | loop, clean (0.81–1.00) |
| vee | *throw-arms-up* (moment) | unformed (0.49–0.53) | vee, clean (0.81–1.00) |
| hook | *reach-and-draw-back* (memory) | unformed, nearest line (0.47–0.54) | hook, clean (0.80–1.00) |
| eight | *dance-a-few-steps* (crossing; the second ghost dances the mirror image) | wave, a close miss (0.57–0.65) | eight, clean (0.83–1.00) |
| hairpin | *tracks-that-turn-back* (no figure) | unformed, nearest arc (0.57–0.58) | hairpin, clean (0.82–1.00) |

The base strokes' own templates read as before after all five are learnt (90 of 90). On noisy strokes (jitter,
mirror, reversal, any angle, 20 per shape) each learnt shape is read right 20/20. **The cost:** a larger set crowds
the old one a little. Arc went from 59 to 57 of 60 and zigzag from 96 to 94 of 100, with hook taking a few. Wave stays
48 of 100 either way (the known wave / zigzag pair, at this heavy noise). Every new gesture should be checked like
this before it is added.

**The tracks (no figure).** One clip has no ghost: a line of footprints, an unseen walker's, goes out, turns, and
comes back beside itself. The footprints are the trace, and following them teaches the hairpin. There is no body,
no sound and no sign of who walked. Company is felt through what was left behind, and that is all of it.

**What a ghost teaches is a shape, not a word.** The taught names are shape names (loop, vee, hook, eight, hairpin),
in keeping with *patterns, shapes and motions are the vocabulary* (`CREATION-ENGINE.md`). A clip's id names the
movement (*dance-a-few-steps*), never what the gesture means. What the new stroke does in a cast is found the way
every result is: by the seed, not by the ghost.

**Open (kept, not decided).**
- Which strokes a traveller has **from the start**: all seven base strokes, as written here, or only a few, with
  ghosts teaching the rest (asked, night questions, 2026-12-10).
- Whether a learnt gesture **fades** when it is not used (attention as existence, after Borges's Tlön), or is kept
  for good.
- Whether a ghost can teach a **variant** of a stroke already known (a deeper ring, a tighter spiral) rather than a
  new one, and whether two ghosts can teach the same gesture.
- Whether following must keep the trace's **direction** and turning sense, or only its shape (casts keep both as
  tokens).
- A **crossing** teaches from either ghost's trace in the stub. Should it instead need the traveller to follow both,
  or to follow it together with another traveller?
- **Whose vocabulary:** each traveller's own, or shared, so that a gesture once learnt by anyone shows a mark at the
  place it was taught.
- How many gestures in all. Past twelve the generator shares slots, and every new one crowds recognition (above).
- The **follow key**: Cast mode (G) is enough for a stroke, but a quiet follow of its own is open. Read the keydown
  handler first; K belongs to the Akashic Records.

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
That is developed in its own session; its design is in `nooro/MEMORY-UPLOAD.md` (drafted 2026-12-09, awaiting approval).
