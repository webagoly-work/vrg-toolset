# Nooro night, 2026-12-10: the morning briefing

Branch `wt/nooro-night-builder` (worktree `.claude/worktrees/nooro-night-builder`), started from `remote/2026-12`.
33 commits from the builder session. Every part was done.

## The night in five lines

1. **Akashic Records** ran in a real browser for the first time: 36 checks, 4 bugs fixed. The worst one: the realm could start black, with time running backwards.
2. **Land CA** (`nooro/land/`): Werner's dunes as a 512 × 512 WebGL2 automaton. GPU = CPU cell for cell, and mass is conserved exactly.
3. **Chroma water**: chroma sand turns water-like while it changes and settles back into grains, in all four events. **O** calls the sand sea on its own.
4. **Creation engine, stage 1**: stroke recogniser, words and a seeded generator (66 checks). In the realm it is **Cast (G)**: draw on the sand, say a word, a find forms and goes into the Journal.
5. **Ghost vocabulary** (design and a data stub) and the **Unreal port plan** (SETUP.md part E, plus fixtures that let a port prove the same seeds).

## Per part

| # | Part | State | Commits |
|---|------|-------|---------|
| 01 | akashic-verify | **done** | `08a45e5c` `23c14705` `d9a79812` `73951544` `0fa05d52` `595c2039` `cfe11cac` `156e3971` |
| 02 | land-ca | **done** (stage 1; five layers are named stubs) | `a1ac2fa9` `8f6ef2b9` `fce6d49b` `ecedad75` |
| 03 | chroma-water | **done** (Fulgurite and Sandfall not seen close up) | `a739861e` `a74a9889` `21e1815a` `5521b815` |
| 04 | creation-grammar | **done** (modules only) | `54e7f0ba` `69ed103c` `eb430d39` `9eb6dc95` `4bbb462d` |
| 05 | creation-page | **done** (looks are first drafts) | `5e74acd7` `ffc9737f` `e5121dad` `43e49428` |
| 06 | ghost-vocabulary | **done** (design and a stub; no page reads it yet) | `15736885` `204a5201` `bf67e624` |
| 07 | unreal-plan | **done** (plan only; the editor was not opened) | `c2b4ee74` `23dc3183` `a2a80757` |
| 00 | summary | this file | (this commit) |

Details are in `01-…md` to `07-…md` beside this file.

## Test results (this morning's run, on `a2a80757`)

| Check | Result |
|---|---|
| `node nooro/creation/test.js` | **66/66 PASS**, exit 0 |
| `node nooro/land/test.js` | **42/42 PASS**, exit 0 |
| `node nooro/creation/verify.js` (headless Edge, Cast with mouse, keys and touch) | **24/24 PASS**, exit 0 |
| `node nooro/land/verify.js` (headless, GPU = CPU) | **16/16 PASS**, exit 0 |
| `node nooro/records/verify.js` (the realm and the records, screenshots to %TEMP%) | **40/40 PASS**, exit 0 |
| `node nooro/records/build.js --check` | **records current: 48 files**, exit 0 (no rebuild was needed) |
| `node nooro/land/build.js --check` / `node nooro/creation/inline.js --check` / `node nooro/unreal/make-fixtures.js --check` | all current, exit 0 |

The two browser checks overwrite the committed screenshots when they run, so after this run those were restored with
`git restore`. The tree is clean apart from this file.

## Open first (serve it: `localStorage` needs an origin)

1. **`nooro/index.html`**, the realm. Press **G** and draw a ring on the sand, then draw it again (it says *known*).
   Type `slow river` and press Enter. **J** opens the Journal with the recipes. **O** calls the sand sea. **K** opens the
   Akashic Records and **/** searches them.
2. **`nooro/land/index.html`**, the dunes. **Space** pauses, **S** takes one step, the arrow keys turn the wind, **R** resets.
3. On the phone: the screenshots in `docs/night-review/nooro/shots-creation/` (03 to 09 show a forming order stage by
   stage) and `docs/night-review/nooro/shots/14-sand-sea-water.jpg`.

## Doubtful spots (seen on a last read of the diff; nothing fixed in this run)

- **The finds have no cap.** `nooro.creations` in `localStorage` grows with every new cast, while the Journal is capped
  at 200. Not urgent, but a long-lived traveller will fill it slowly.
- **O and G ignore modifier keys unevenly.** G skips Ctrl/Alt/Meta. O does not, so Ctrl+O starts the sand sea and the
  browser's open dialog together. The older keys (C, D, …) behave like O, so this is not new to tonight.
- **The stroke buttons stop at 3 without a word.** A 4th button press is dropped silently, while drawn strokes fold
  into the third position. This is small, but the two paths are inconsistent.
- **The recogniser is tuned on synthetic strokes only.** Wave against zigzag is the weak pair (48/100 under heavy noise).
  A real hand, pen or phone has to retune it.
- **`ghost-gestures.json` has no test.** Its checks were run ad hoc (part 06); `test.js` should gain them when a page
  reads the file.
- **The Fulgurite and Sandfall water was never looked at closely.** It runs through the same code and its envelopes are
  checked, but its look is unjudged.
- **The screenshots are churned.** About 5.8 MB of JPEGs under `docs/night-review/nooro`, rewritten by several commits
  tonight. Each rewrite adds to the history.
- **The git identity.** The laptop has no git identity, so the commits are authored *nooro-night builder* with the
  Founder's e-mail, set per command. No config was written.
- **Two permission refusals**, neither retried: a `git stash` in part 02 and a read of `core.autocrlf` in part 07.
  `make-fixtures.js` normalises CRLF itself instead.

## Decisions only the Founder can make

1. **Merge into `remote/2026-12`?** Recommended: **yes** (see below).
2. **Werner or `dunes0` for the Unreal heightmap (E2).** Werner grows 6 to 77 m relief at 8 m cells, measured on the CPU.
   `dunes0` is −10 to 35 m and already in the project. Recommended: write `make-heightmap.js --werner` next and compare
   the two in the editor before choosing.
3. **How the Unreal Landscape reads the CA (E1).** The options are a bake, a live surface beside the Landscape, or live
   Landscape edits. Recommended: start with the bake (the cheapest, and it proves the data path), and keep the other
   two open.
4. **The tunings that need a human eye.** The 0.9 s pause before a cast is read, the `LIQ` water timings, and whether a
   find stays in the world. Recommended: one session with a real pen or phone in Cast, then retune the recogniser and
   these timings together.
5. **Questions 1 to 8** (below). Every one was answered with its default. Overrule any of them in the morning.

## Fit to merge into `remote/2026-12`?

**Yes, with one step after the merge.**

- The night touched only `nooro/`, `docs/nooro-night/`, `docs/night-review/nooro/` and the CA research note.
- `remote/2026-12` gained 11 commits meanwhile (the Living console and a driver fix). None of them touches those paths,
  so no conflict is expected. This was not tried, because merging is not allowed in this run.
- All the tests above pass, and the records are current.
- **After the merge**, run `node nooro/records/build.js` and then `--check`. The records carry a Chronicle of commits,
  so the merge may make them stale. Commit the rebuild if it changed.

## Every question asked tonight (`questions.json`, all taken at their default)

1. **The records' focus on opening.** **A (taken):** the current tab (K closes again, / goes to the search). B: the
   search box, as before.
2. **The Unwatched Field under the records** (it wakes after about 15 s in the records). **A (taken):** leave it, the
   realm runs on. B: the veil counts as not watching.
3. **What drives the land's wind next.** **A (taken):** one steady wind until the attention layer wakes, then
   attention steers it. B: a wind-variability control now, for star and linear dunes.
4. **The sand sea.** **A (taken):** only on O. B: also by itself, rarely.
5. **Should a gesture or word lean toward its look-alike result?** **A (taken):** no lean, results are found, not
   chosen. B: a light lean, with the seed still deciding.
6. **The names.** **A (taken):** Cast (G) for gestures and words, Create (C) for knots. B: the new mode becomes
   Create, and the knots get another name.
7. **The traveller's first strokes.** **A (taken):** all seven base strokes, and ghosts teach only new shapes. B: only
   line, arc, ring and point, and ghosts teach the rest.
8. **C++ in the Unreal project.** **A (taken):** not yet; Blueprint, Niagara and editor Python first. B: install Visual
   Studio 2022 and add a C++ module next session.
