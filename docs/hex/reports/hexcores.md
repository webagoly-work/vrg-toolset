# HexCores: report

2026-12-22 · branch `claude/hex-cores-8ef3a6`, cut from `worktree-hextower` at `e85614f9`. The four axes are now four complete
design systems that mix. Described in [`docs/hex/DESIGN.md`](../DESIGN.md). Nothing was pushed, merged or published.

**Read "Merge" first:** HexSuit committed new work on the same files while this was being made.

## The audit: what the first version really had

| | Own to each axis | Shared by all four |
|---|---|---|
| Colour, type, numbers | yes, complete | |
| Shape | hex and tech cut corners | west and machine were the same plain box |
| Ground | hex lattice, tech grid | west and machine had none |
| Icons | | one set, in the shell only, and hexagon letter holders everywhere |
| Status marks | | one set, hexagonal, even in west |
| Buttons, fields, lists, tabs, panels, dialogs | | one structure; only colour, face and size changed |
| Empty state, data marks | | none existed |
| Movement | duration and easing | no movement of any core's own |

- **Lost in a mix:** a smaller core left only a shade of colour and, from 15 %, a faint detail. In the default mix west could hardly be seen.
- **Lost on the way to the shell:** it used the colours and faces but none of the brackets, traces, corner cuts of panels, line heights or
  sizes. Four pure looks were one layout in four colours. It also set running text in the data face.
- **Fixed in the engine:** core names were written into its rules (cuts, ground, details), so a fifth core meant changing it.

## What was built

- **Four cores**, each a folder with the same files: values, dressings of eleven parts, 25 icons, 6 status marks, a chart point, an
  empty-state drawing, a ground, three movements. All drawings are new for Hex, as SVG and CSS. The values are HexSuit's, unchanged,
  with their origin marks.
- **Mixing by part.** What can be averaged still is. What cannot comes whole from one core, and each core has something it is best at, so
  all four show in the default mix. Any of 16 parts can be taken from a chosen core. A fifth core is a folder and a word in a list.
- **`hex-mix` version 2** for chosen parts. Version 1 is still read, and still written whenever it is enough.
- **The shell wears it:** each core's icons, tabs, rows, buttons, fields, dialogs, brackets, corners, empty state and movement.
  Features that load `/_hex/base.css` get the dressed controls with no change; the session view was not touched.
- **The specimen**: four cores side by side with each part level, and a mixer with a choice for every part.

| Files | |
|---|---|
| New | `Hex/design/cores/`, `cores.js`, `motion.css`, `tools/build.js` |
| Rewritten | `Hex/design/hex-mix.js`, `hex.css`, `specimen.html`, `specimen.js`, `tokens.css`, `test/hex-mix.test.js`, `Hex/desktop/ui/shell.css`, `ui/client/base.css`, `docs/hex/DESIGN.md` |
| Small change | `Hex/desktop/core/look.mjs`, `test/core.test.mjs`, `test/main.test.mjs` |
| Removed | `Hex/design/axes.js` (now `cores/<core>/core.js`), `tools/build-tokens.js` (now `tools/build.js`) |

## Settings: what the controls need

Not built here. Today `core/mix.mjs` and `core/settings.mjs` accept only an exact version 1 record, so a chosen part cannot be saved.

1. **Saving:** accept a record if `HexMix.parse(record).ok`. It covers both versions. Keep the four-weight sliders as they are.
2. **Moving a slider** must keep the chosen parts: use `HexMix.shift(record, core, value)`. `setAxis` would drop them.
3. **Choosing a part:** 16 rows (`HexMix.PARTS`), each with "keverék" and the cores in `HexMix.ORDER` (Hungarian name:
   `HexMix.CORES[id].name`). Call `HexMix.take(record, part, core)`, or `null` for "keverék".
4. **Show who gives it now:** beside "keverék", `HexMix.mix(record).cast[part]`. For color, type, shape and space it is only the heaviest.
5. **Hungarian names of the parts** are in `Hex/design/specimen.js`, which is also a working example. Suggestion: four sliders first, the 16 rows
   folded under "Egy rész egy magból", and a button that clears all choices.
6. The list of cores should come from `HexMix.ORDER`, not from a second list in the shell.

## Checked

- **82 tests pass:** 32 of the design, 50 of the desktop. They cover contrast and meaning colours in 1,771 mixes, contrast with chosen parts,
  equal completeness of the cores, version 1 and 2, a made-up fifth core, reduced motion, and no network.
- **Against the first version** in the same 1,771 mixes: 66 of its 71 values are identical everywhere. The five that differ do so on purpose:
  the ground pattern and its size (new drawings), and the three values of an "on" button (they now follow the core that gives the buttons).
- **Electron self-test: PASS**, all five phases, with pictures. Each pure core and the default mix were looked at in the real shell, and the
  session view (list, question, form, closing question) in each pure core. Pictures: `hexcores-shots/` in the shared notes folder.
- **Fixed after looking:**
  - Hex and tech opened a dialog with a moving `clip-path`, which does not take clicks. In the self-test the closing question lost its
    click. It is a mask now, and a test forbids `clip-path` there.
  - A finished movement kept clipping focus rings; the panel head covered its cut corner; wide tracking on sentence-case labels.
- **Not checked:** MindSpace (its worktree could not be read from here; no name it could rely on was removed from the engine's values),
  Android, a screen reader, Windows high-contrast mode, reduced motion in the real window (only by test of the rules).

**Seen, not caused here:**

- The self-test's `use` phase failed once before any change ("waited in vain for: the example's pane") and passed in every later run.
- With four windows at once the session form sometimes loses the first typed letter in the self-test. The code before this change does the same.

**Limit:** cut corners use `corner-shape`, Chromium 139 or newer. HEX's Electron has it; other browsers show rounded corners.

## Verify

From the repo root, in PowerShell:

```powershell
$node = "C:\VRG-rescue\VRG\Full\tools\node\node.exe"
& $node --test "Hex/design/test/*.test.js" "Hex/desktop/test/*.test.mjs"
& $node Hex/design/tools/build.js --check
& $node Hex/desktop/tools/selftest.mjs --shots <folder>
& $node Hex/design/serve.js
```

Then open http://127.0.0.1:8141/specimen.html. The first view compares the four cores; "Keverő" is the mixer.
In HEX itself: `& $node Hex/desktop/tools/start.mjs`, then Ctrl+, and the sliders.

## Merge

- **With `claude/hex-suit-372b26` (`6dcc2b75`, 17:37 the same day): will conflict** in `hex-mix.js`, `hex.css`, `specimen.*`, `tokens.css`, the
  test and `DESIGN.md`. It adds two scales, `detail` and `motion`, and `hex-specks.js`, on top of the engine that is replaced here. It is not
  in `worktree-hextower` yet. Suggested: merge this branch first, then carry the scales over by hand:
  - The record: `detail` and `motion` beside `weights`, read in both versions. In version 1 this engine ignores them without a word, so
    a saved scale would be lost until then. `motion` is also the name of a part; as they sit at different levels they do not clash.
  - `detail` belongs in the loop over each core's `details` and in the outline colours; its thresholds could move into the cores.
  - `motion` belongs beside `--hx-dur`. HexSuit's `--hx-work` says running or paused; the movement itself is called `--hx-moving` here,
    so the two names do not meet. `hex-specks.js` needs `r.specks` from `mix()`.
- **With `worktree-hextower`:** only documents changed there since; no conflict expected.
- **MindSpace or any other page that loads `design/axes.js`** must load `design/cores.js` instead, and `design/motion.css` for the movements.
  `HexMix.AXES` is now `HexMix.CORES`. A page that loads `/_hex/base.css` changes nothing.
- `docs/hex/ARCHITECTURE.md` is not this session's file: §6 says "pure axis" and could name `cores.js`; the rest is still true.

## For the owners of other files

- **Session view:** its status dots are one hexagon in different colours, with words beside them. `--hx-mark-ask`, `-run`, `-pass`, `-stop` and `-idle`
  are ready as masks. Its pressed quiet button draws its own underline, which bends at hex's 60° ends; without that rule the shared look applies.
- **Shell page:** the maximise button could switch to `--hx-icon-restore` when the window is maximised; the page has no sign of that state yet.

## To confirm

1. **Who gives what in the default mix:** hex the ground, icons, buttons, fields, tabs, panels and movement; west dialogs and the empty hanger; tech lists
   and data; machine the status marks. Is this the right share?
2. **Capitals in the shell:** the bar, tabs, headings and shell buttons are in capitals now, as every source does it. Feature names stay as written.
3. **The machine's icons** are broken corners and the least readable at a glance. Keep them, or draw them more plainly?
4. **HexSuit's two scales:** should they be carried over as suggested, and by whom?
