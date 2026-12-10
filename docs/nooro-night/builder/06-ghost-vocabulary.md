# Part 06/7: ghost-vocabulary (attempt 1)

Ghosts teach gestures: the vocabulary design, as a document and data only. The source is `MEDIA-SOURCES.md`: *Sky*,
6/10, with the weight on vocabulary. *Journey*, 5/10, comes in only abstractly, as tracks with no figure. *Coco* is
not mentioned anywhere. There is no page code.

## What was built

| Commit | What |
|--------|------|
| `15736885` | `nooro/creation/ghost-gestures.json` (`{ format: "nooro-ghost-gestures", version: 1 }`, `status: "stub"`). It has a 16-joint skeleton, follow parameters and five clips. Four are ghost snippets with rough joint-angle keys and a teach window: *write-in-the-sand* teaches loop, *throw-arms-up* teaches vee, *reach-and-draw-back* teaches hook, and *dance-a-few-steps* (a crossing) teaches eight. The fifth is one line of an unseen walker's tracks, *tracks-that-turn-back*, which teaches hairpin and has no keys and no body. Each clip's `teaches` has exactly the shape of a `gestures.json` entry, so `addGesture(set, clip.teaches)` takes it unchanged. The table in `nooro/creation/README.md` gets a row for it. Records rebuilt. |
| `204a5201` | A new section in `nooro/CHROMA-SCENES-AND-GHOSTS.md`, **Ghosts teach gestures: how the vocabulary grows**. It covers the teach window and the trace, following scored against the clip's own template only, learnt / close follow / nothing, the new template in the recogniser's set and the next generator slot (12 own slots: 7 base + 5), keeping and the Journal, a measured before/after table, the cost to the old set, the tracks with no figure, shapes rather than words, and eight open questions kept open. Records rebuilt. |
| (this commit) | This report and question 7 in `questions.json`. |

The shapes were made by a scratch script outside the repo (`%TEMP%\gv`), the same way `make-gestures.js` made the
first seven. The JSON is the source from now on. Nothing under `nooro/creation/*.js` changed.

## How it was tested

The baseline before any change: `node nooro/records/build.js --check` gave `records current: 45 files`, exit 0.

**After each commit:**

```
records: 46 files (354 KB), 38 commits; page 596 KB      (commit 1)
records current: 46 files
records: 46 files (361 KB), 39 commits; page 603 KB      (commit 2)
records current: 46 files                                 (EXIT 0, also re-run after committing)
node nooro/creation/test.js  ->  all checks passed        (66/66, unchanged)
node nooro/creation/inline.js --check  ->  page creation modules current
```

**The stub loads into the real recogniser.** Every clip's `teaches` goes through `addGesture`. Every posed joint and
traced joint is in the skeleton, and every window falls inside its clip:

```
nooro-ghost-gestures 1 5 clips
names after learning: line arc ring spiral zigzag wave point loop vee hook eight hairpin | clouds 273 -> 433
duplicate names: 0
```

**Before and after learning** (the template's own points, scaled ×3, drawn at rotations 0, 1.1 and 2.5 rad):

```
base    eight    wave:near:0.65  wave:near:0.61  wave:unformed:0.57
base    vee      ring:unformed:0.49  arc:unformed:0.53  wave:unformed:0.52
base    hook     line:unformed:0.54  line:unformed:0.47  line:unformed:0.48
base    loop     arc:near:0.62  arc:unformed:0.58  arc:unformed:0.57
base    hairpin  arc:unformed:0.58  arc:unformed:0.57  arc:unformed:0.58
learnt  eight    eight:clean:1.00  eight:clean:0.91  eight:clean:0.83
learnt  vee      vee:clean:1.00  vee:clean:0.90  vee:clean:0.81
learnt  hook     hook:clean:1.00  hook:clean:0.90  hook:clean:0.80
learnt  loop     loop:clean:1.00  loop:clean:0.93  loop:clean:0.81
learnt  hairpin  hairpin:clean:1.00  hairpin:clean:0.90  hairpin:clean:0.82
base templates unchanged after learning: 90/90 {}
```

An earlier draft of the loop read as a clean arc before learning (0.95), so it taught nothing new and took one
arc/half reading. It was redrawn as a real cursive loop before the commit.

**Noisy strokes**: 20 per variant, with jitter, any angle, half mirrored and half reversed, on a seeded LCG. The base
set alone is compared with the base set plus all five:

```
== base only                                   == with the five learnt
line     20/20                                 line     20/20
arc      59/60  wave:near 1                    arc      57/60  hook:near 2, wave:near 1
ring     40/40                                 ring     40/40
spiral   40/40                                 spiral   40/40
zigzag   96/100 zigzag:unformed 4              zigzag   94/100 zigzag:unformed 3, eight:unformed 1, hook:near 2
wave     48/100 zigzag 52                      wave     48/100 zigzag 51, hook:near 1
                                               eight/vee/hook/loop/hairpin  20/20 each
```

The cost of five more gestures is small but real (hook takes a few arcs and zigzags), and the section says so. Wave
at 48/100 is the known wave / zigzag pair at this heavy noise, and it is the same with or without the new gestures.

## What is left

- No page reads `ghost-gestures.json`. The ghosts themselves (Bundle 3) are not built, so no snippet plays, no trace
  is drawn and no follow is scored. The section is the design for when they are.
- The poses are rough, hand-written keys, and the teach window's IK is described, not written.
- The thresholds (`follow.accept`, `overTrace`, `tries`, `traceLasts`) are starting values on paper. They should be
  tuned on real strokes, together with the recogniser's (already an open point in `CREATION-ENGINE.md`).
- `test.js` has no check for the stub. The part was document and data only, so the checks above were run ad hoc. When
  a page first reads the file, `test.js` should gain the same three checks: it loads, before/after, and the base set
  unchanged.
- The store for learnt gestures (beside `nooro.creations`, with its own `{ format, version }`) and the follow key are
  named, not chosen.

## Questions asked

- **Q7** (`questions.json`). Which strokes should a traveller have from the start? **A (default, as written):** all
  seven base strokes, and ghosts teach only new shapes. **B:** only line, arc, ring and point, and ghosts teach the
  rest, spiral, zigzag and wave included. The default was used. The section keeps it open.
