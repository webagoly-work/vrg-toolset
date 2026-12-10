# Part 05/7: creation-page (attempt 1)

Branch `wt/nooro-night-builder`, 2026-12-10, night run. Stage 1 of the creation engine now runs in the realm itself.
`nooro/index.html` carries the modules inline and has a **Cast** mode on key **G**: draw on the sand, say a word.
Part 04 (creation-grammar) was done and its tests passed (64/64), so this part could start.

## What was built

| Commit | What |
|--------|------|
| `5e74acd7` | **The engine inline.** `nooro/creation/inline.js` copies `gesture.js`, `words.js` and `generator.js` into `nooro/index.html` as script blocks (`crGesture`, `crWords`, `crGenerator`). Each block's first line names its source file. The three data files go in as `application/json` blocks, each after an HTML comment naming its source. Everything sits between `creation:begin` / `creation:end` markers, just before the main script, so the page stays one offline file. `--check` exits 1 when the copy is stale. `test.js` gained two checks: the page's copy matches the modules and data byte for byte, and the copy, run in a bare VM with no `require` as the browser would run it, casts exactly what the modules cast. The Akashic Records label the new blocks. |
| `ffc9737f` | **Cast mode (G).** Details below the table. |
| `e5121dad` | **Docs and one more check.** `CREATION-ENGINE.md` gains *In the page: Cast (G)*, and the heading no longer says "no page yet". Every open question stays open; four new ones from the page are added (strain, the pause, whether a find stays, the name). The creation README lists `inline.js` and `verify.js`. `verify.js` now also checks that a close miss forms part of its order, falls, and ends early. |
| (this commit) | This report and the run's screenshots. |

### What Cast mode does (`ffc9737f`)

- **Key and button.** G is free: I read the keydown handler, and K stays with the Records. Ctrl/Alt/Meta+G are left
  to the browser. There is a **Cast** button in *Shape the realm*, and the hint line says *G to cast*.
- **Turning it on** shows a small bar: a status line, a word field and seven small stroke buttons. It also pauses
  the drift, which comes back on leaving. G or Esc leaves.
- **Drawing.** A drag on the canvas is a stroke. Each screen point is marched onto the dunes; a point over the sky
  lands on a wall ahead, between 50 and 360 units away. The stroke is kept as at most 48 points.
- **Grains follow the stroke.** The chroma sand shader has a new kind (6, a cast). A quarter of the grains form a
  faint coloured ribbon along the stroke, about as wide on screen near or far. The rest stir in the sand beneath it.
  An earlier version put every grain on the ribbon and it washed out to white; the screenshots showed it, and it was
  thinned.
- **Casting.** On release the page waits 0.9 s. A further stroke in that time joins the same cast (order kept). The
  word field goes with it. Enter in the field casts the words, together with any strokes picked with the buttons,
  so the keyboard can cast without drawing.
- **A find** forms where it was drawn. Its result's forming order is laid out on its life: stages from 0.04 to 0.46,
  then its motion, then from 0.82 it sifts back into grains, details first.
  - Swirl: water-like, through the existing chroma water.
  - Lift, or sink (a funnel first).
  - Soft shapes around the form.
  - The accent filled into moulds.
  - Strands that dig from the sand to the form.

  All 16 forms, 12 accents, 10 arrangements, 4 scales, 16 motions and 8 tints have a shape in the shader. Cohesion
  loosens the form and tempo sets the speed.
- **Reduced motion.** Motion is at 30% amplitude and 40% speed, and the grain count drops to 5000, as for the other
  chroma events.
- **A close miss** forms the meant stages as far as `formsTo` reaches, then falls and ends early. The status line
  names the form it began and the gesture the stroke wanted to be.
- **The Journal.** A new find gets an entry with a recipe, for example *a vast arch, three of them: it unfolds ·
  recipe: ring ↻ firm*, or *+ "slow river"* for words. A known cast says *known* and is not logged again.
- **Kept finds.** The finds are stored in `localStorage` under `nooro.creations`, in the generator's own
  `nooro-creations` v1 export. A file the page cannot read is ignored, and the page starts afresh.
- **The text field.** While you type in it, the realm's letter keys are off, so H types an h.
- **Touch.** Touch works through pointer events, and the canvas already has `touch-action: none`. Below 860 px the
  bar sits under the title; below 600 px the readout hides while Cast is on, so the bar does not cover it.
- **The browser check.** `nooro/creation/verify.js` drives all of this in headless Edge/Chrome over CDP, with real
  mouse, keyboard and touch input. It uses `open()` from `nooro/records/verify.js` and has no dependencies.

## How it was tested

**Baseline**, before any change:
`node nooro/creation/test.js` → `all checks passed` (64/64), and `node nooro/records/build.js --check` →
`records current: 43 files`.

After each step the module tests were run, the records rebuilt and checked, and the browser checks run. Final:

```
$ node nooro/creation/test.js && node nooro/records/build.js --check
... (64 earlier checks, all PASS)
PASS the page carries the creation modules inline, and its copy matches the modules and data files byte for byte  [current]
PASS the page's copies run on their own (no require) and cast exactly what the modules cast  [s:ring.-.cw.firm.even;w:river,slow 8da459024b5a35b6]
PASS the modules make no network requests  [["generator.js","gesture.js","inline.js","make-gestures.js","verify.js","words.js"]]
PASS the modules load no libraries (only repo files, fs and path in the tools)  [[]]
all checks passed                                                        (66/66, exit 0)
records current: 45 files                                                (exit 0)

$ node nooro/creation/verify.js                                          (abridged; every line PASS)
PASS the page loads with the engine inline: no error text, the generator global is there, the chroma shader compiles
PASS G turns Cast on: the button is pressed, the bar shows, the drift pauses
PASS while drawing, grains of chroma sand follow the stroke on the dunes (a traced event, points laid down)
PASS on release the page waits a moment for a further stroke before it casts
PASS then the cast is read: a ring drawn with the mouse is a find, its result named  [s:ring.-.cw.firm.slow;w: -> arch]
PASS a find goes into the Journal as a recipe, and is kept (nooro.creations)
PASS the Journal shows it: the result and its recipe
PASS the forming order is laid out on the event's life in the canon's order
PASS a lifting order lays its five stages in sequence: swirl, lift, soft shapes, moulds, strands, all before the motion
PASS a close miss forms part of what was meant (the lift is cut short), falls, and ends early
PASS after its fall the miss is gone
PASS at the end of its life the cast is gone (grains again)
PASS the same stroke again (a third time) gives the same result, marked known, not logged twice
PASS two strokes drawn within the pause are one cast (its key has both, in order)  [s:line.e.-.firm.slow|ring.-.cw.firm.slow;w:]
PASS typing in the word field types (H does not hide the instruments)
PASS Enter in the word field casts the words alone, and the field empties  [s:;w:river,slow]
PASS keyboard only: a stroke picked with its button plus a word, Enter casts both  [s:spiral.-.-.even.even;w:rise]
PASS Cast with nothing drawn and no word says so quietly and casts nothing
PASS Esc leaves Cast: the bar hides, the button is released, the drift resumes
PASS with Cast off a drag looks around again (no stroke, no cast)
PASS 390 px: the Cast bar fits the window, below the title, above the actions
PASS touch: a finger stroke is traced and cast
PASS reduced motion: a cast still forms, at 40% of its speed and with small motion
PASS no console errors or exceptions
24/24 checks passed; screenshots in docs/night-review/nooro/shots-creation  (exit 0)

$ node nooro/records/verify.js       (the realm and the Akashic Records, unchanged checks)
40/40 checks passed; screenshots in docs/night-review/nooro/shots         (exit 0)
```

On the way, the touch check failed once because of the test, not the page: its stroke at y = 640 landed on the
action panel (top 604) at 390 px. It was moved into the open sand.

**Screenshots** are in `docs/night-review/nooro/shots-creation`:

- `01`: the ribbon while drawing.
- `02`: a *remembered* find, which stands at once.
- `03`–`09`: a lifting order, stage by stage, then spinning, then sifting back.
- `09b`/`09c`: a close miss, forming and then falling.
- `10`: a words-only cast.
- `11`: a touch cast on a 390 px phone.

The records check rewrote `docs/night-review/nooro/shots`, as in earlier parts; they are committed here as this
run's screenshots.

## What is left

- **Real strokes.** As in part 04, the recogniser's thresholds come from synthetic strokes. In the browser, mouse
  rings and lines were read right (clean, firm). A real hand, pen or phone should now retune them. The page is the
  place to do that.
- **Looks are first drafts.** Each form, accent and motion is a short parametric function in the shader, made to be
  readable, not final. Lattice, shell and the cells/scales accents are the roughest. The forming order is
  timing-faithful, but a form "arriving" is a blend from the swirl, not yet a mould filling.
- **Overlap** of strokes is still not a feature, only order is.
- **A stroke over the sky** lands on a wall 240 units ahead, clamped to 360. A sky-only cast forms on the ground
  under its centre, which reads well but was not asked for.
- **Ghosts teaching gestures.** The page exposes `castNow` and accepts gesture tokens, so a ghost could cast later.
  Not built.
- **Open, not decided** (now listed in CREATION-ENGINE.md):
  - whether a cast adds dream strain, as Create knots do;
  - the 0.9 s pause;
  - whether a find stays in the world instead of sifting back;
  - the name (asked below);
  - the lean question from part 04.

## Questions asked

6. *The realm already had a Create button (knots, key C), so the new gesture-and-word mode is called Cast (key G).
   Keep the names that way?*
   A = keep: Cast (G) for gestures and words, Create (C) for knots;
   B = rename: the new mode becomes Create, the knots get another name and key.
   **Default A, built as A.**
