# Part 07/7: unreal-plan (attempt 1)

How the night's work ports to Unreal. This is a plan only: the Unreal editor was not opened or driven, and nothing in
`C:\Nooro-UE` was touched. Parts 02–06 are all done and committed (`git log --oneline remote/2026-12..HEAD`), so
nothing this part depends on is missing.

## What was built

| Commit | What |
|--------|------|
| `c2b4ee74` | `nooro/unreal/SETUP.md` gains **part E, "Porting the night of 2026-12-10 (plan only)"**. It opens with the machines: the laptop's RTX 4050 6 GB and UE 5.8.4; the missing integrated-GPU driver, which caps the editor at about 4 fps, so measure GPU ms and not shown fps; the home 1050 Ti; and the fact that the project is Blueprint-only. A table lists tonight's sources. Then one phase each: **E1**, the land CA as a Niagara Grid2D (one wind stage and 8 topple sub-passes ×2, ping-pong grids, the same `lowbias32` hash and the integer thresholds of `derive()`, proved GPU = CPU by readback, as `nooro/land/verify.js` does). How the Landscape reads it stays **open**, with three candidates: bake, a live surface beside the Landscape, and live Landscape edits. A compute shader comes later. **E2**, the heightmap from Werner's model instead of `dunes0`: one 512² grid at 8 m per cell spans the 4 km Landscape (the model has no units of its own). It is measured, with the axes, the walk, the tests, and whether the realm follows (kept open). **E3**, chroma water in Niagara: the `LIQ` marks as a curve, the upwind front, Gerstner waves and curl noise as one shared displacement, the thin-film colour, a fixed grain count, a reduced-motion switch. MLS-MPM comes later (Taichi first, then probably a C++ compute shader for the atomics). **E4**, the recogniser and the generator reading the same JSON files: a copy step with a byte check, readers that refuse unknown formats, generator → words → recogniser, and what exact seeds need (doubles, unsigned 32-bit hashes, FNV over UTF-16). Last comes an order of work. The phase table gets a P1b row and pointers from P3b and P8. Night question 8. Records rebuilt. |
| `23dc3183` | `nooro/unreal/make-fixtures.js` writes `nooro/unreal/creation-fixtures.json` (`{ format: "nooro-creation-fixtures", version: 1 }`) from the real modules: 16 casts (tokens, words, both, order and synonym pairs, an unknown word), 12 words with their meaning vectors, and the 7 gesture templates as strokes with what the recogniser and the generator answer. It also holds the SHA-256 of each source file (read as LF text, so a CRLF checkout hashes the same). `--check` exits 1 when the file is stale. This makes E4's "the port must give the same seeds" testable. SETUP.md E4.5 says so. Records rebuilt (48 files). |
| (this commit) | This report. |

Nothing under `nooro/creation/`, `nooro/land/` or the realm's code changed. The only change to `nooro/index.html` is
the rebuilt records block.

## How it was tested

The baseline before any change:

```
node nooro/records/build.js --check   ->  records current: 46 files   (exit 0)
```

**The measurement behind E2.** A scratch script outside the repo (`%TEMP%\up\m.js`) ran `nooro/land/rules.js` on the
laptop CPU in Node: 512 × 512, seed 1, supply 12, wind 0°, hop 5.

```
step  100:  3.2 s, height 9..60 slabs,  sand max 29, mass 2807172
step  500: 16.3 s, height 7..67 slabs,  sand max 36, mass 2807172
step 1000: 32.7 s, height 8..77 slabs,  sand max 45, mass 2807172
step 2000: 65.2 s, height 8..96 slabs,  sand max 72, mass 2807172
```

At 8 m per cell (slab 0.8 m) that is 6–77 m, against `dunes0`'s −10 to 35 m. Mass is constant throughout.

**After commit 1:**

```
records: 46 files (376 KB), 40 commits; page 619 KB
records current: 46 files                                (exit 0)
node nooro/creation/inline.js --check  ->  page creation modules current
```

**After commit 2:**

```
node nooro/unreal/make-fixtures.js          ->  creation-fixtures.json: 16 casts, 12 words, 7 strokes, 30 KB
node nooro/unreal/make-fixtures.js --check  ->  creation fixtures current
node nooro/creation/test.js                 ->  all checks passed (66/66, unchanged)
records: 48 files (412 KB), 41 commits; page 660 KB
records current: 48 files                                (exit 0, also re-run after committing)
```

Sanity of the fixtures:

- The first cast reproduces the seed found by hand before writing (`c46c4090730e10a7`: dome / rays / pair / vast /
  lifting / scatter / one-hue).
- Every template stroke is recognised as itself, clean, with score 1.000.
- `river` and `Rivers` give the same key; `quiet stone` and `stone quiet` give the same seed; `line, ring` and
  `ring, line` give different seeds (order matters for strokes).
- `glimmerwick` and `árnyék` are unknown words, so they count faintly.

## Notes from building it

- **The tokens' vocabulary.** The generator takes lowercase compass directions (`e`, `ne`, …), `-` for no turning
  sense, and paces `slow` / `even` / `fast`. The first fixture list used `E` / `none` / `quick` and was refused
  ("a stroke token out of range"), which is right. The README's token example is correct. A port should refuse the
  same way.
- **The point is a rule, not a template** (`{ maxExtent: 12 }`). Its fixture stroke is five points well inside it.
- **Commits needed the run's identity.** This worktree has no git identity configured. As in parts 01–06, the commits
  are authored `nooro-night builder` through environment variables for each commit; the git config was not changed.
- One shell call to read `core.autocrlf` and `.gitattributes` was denied and not retried. Instead, the fixtures
  script normalises CRLF itself.

## What is left

- **All of part E is for sessions with the editor.** First, fix the laptop's display driver and copy
  `C:\Nooro-UE\Nooro` home (no backup yet).
- **E2's `make-heightmap.js --werner`** is planned, not written. The measurement above gives its numbers. The choice
  between `dunes0` and Werner is the Founder's.
- **Facts to check in the editor before E1 and E4,** written into the plan as checks and not assumed:
  - whether Grid2D in 5.8 has integer attributes;
  - whether the Virtual Heightfield Mesh plugin still ships;
  - how Blueprint best reads a non-asset JSON file.
- **Open and kept open:**
  - how the Landscape reads the CA layers;
  - whether the realm follows a Werner field;
  - moving the `LIQ` marks into a shared JSON (a proposal);
  - the input, key and name of Cast in Unreal (the "will" session first);
  - whether to install C++ (question 8).

## Questions asked

8. *The Nooro Unreal project is Blueprint-only. Install Visual Studio 2022 and add C++?*
   - A (default, taken): not yet. Blueprint + Niagara + editor Python first; decide when MLS-MPM or the hashes need it.
   - B: yes, install Visual Studio 2022 and add a C++ module next session.
