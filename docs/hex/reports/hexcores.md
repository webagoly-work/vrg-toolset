# HexCores: report

2026-12-22 · branch `claude/hex-cores-8ef3a6`, cut from `worktree-hextower` at `e85614f9`. The four axes are now four complete
design systems that mix. Described in [`docs/hex/DESIGN.md`](../DESIGN.md). Nothing was pushed, merged or published.

HexSuit's two scales, `detail` and `motion` (`6dcc2b75`), are part of it since the second round. **This branch can be merged alone;
`claude/hex-suit-372b26` is then no longer needed.**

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
- **Two scales**, Részlet and Mozgás, from 0 to 100 % outside the weights, with a part of each in every core (DESIGN §7).
- **The specimen**: four cores side by side with each part level, and a mixer with a choice for every part.

| Files | |
|---|---|
| New | `Hex/design/cores/`, `cores.js`, `motion.css`, `tools/build.js` |
| Rewritten | `Hex/design/hex-mix.js`, `hex.css`, `specimen.html`, `specimen.js`, `tokens.css`, `test/hex-mix.test.js`, `Hex/desktop/ui/shell.css`, `ui/client/base.css`, `docs/hex/DESIGN.md` |
| Small change | `Hex/desktop/core/look.mjs`, `test/core.test.mjs`, `test/main.test.mjs` |
| Removed | `Hex/design/axes.js` (now `cores/<core>/core.js`), `tools/build-tokens.js` (now `tools/build.js`) |

## HexSuit's two scales: carried over and replaced

| From `6dcc2b75` | Here |
|---|---|
| `detail`, `motion` in the saved mix, 0 to 1, optional; `HexMix.shift` for both | **Kept.** Also in version 2. A missing one now gets the start value; HexSuit's fixed .5 is the same number today. |
| The steps on both scales, the outline and spacing rules, the wording rules, `.hx-more`, `.hx-extra` | **Kept**, same numbers. The step of a core's own detail moved into that core. |
| The particles, `hex-specks.js` | **Kept**: the paths, the bands, the bursts, the cost limit. New: it names no core (each picks one of four ways), a part of a page with its own mix has its own specks, and its selectors can be set. |
| One ruler on panel heads, one pulse, one scan | **Replaced** by one per core. |
| `--hx-work`, `--hx-settle`, `--hx-sweep-play` (running or paused, a length) | **Replaced:** below its step a movement is `none`, so nothing waits paused. The brackets close in at the core's own speed, not 1.4 times slower. `--hx-pulse` and `--hx-sweep` hold a movement now, not a state or a colour. |
| Its seven tests | **Kept**, on the cores' own steps, and three added: the start value stands in one place, every core has its own part, the particle file names no core. |

- **Two faults fixed.** With a scrollbar on the page the particles were drawn a few pixels too far left at the right edge, inside the boxes. West's work line
  rested outside its box, so it was invisible when nothing moves; that was in my first round too, with reduced motion.
- **For the Founder's two open points:** the particles are only `Hex/design/hex-specks.js`; the start values are one line, `scales` in
  `Hex/design/cores/cores.json` (then run the build). The desktop's start mix reads it from there too.
- `Hex/desktop/core/mix.mjs` checks and keeps both fields; a mix without them stays valid. `setAxis(mix, 'detail', .8)` moves one. The self-test's
  check of the saved mix (`main/selftest.mjs`) had an exact list of fields; it now has the two scales as well.

## Settings: what the controls need

**The two scales:** two sliders from 0 to 1 beside the four, with `setAxis(mix, 'detail' or 'motion', value)`; saving already works. Names: Részlet and Mozgás.
Under each a line that says what is on and what comes next (`HexMix.DETAIL`, `HexMix.MOTION`; the words are in `specimen.js`). Say so there when Windows
asks for reduced motion.

**The specks in HEX's window** (`ui/shell.mjs` and `index.html` are not this session's): load `design/hex-specks.js`, set `HexSpecks.targets` to the
shell's classes (`lock: '.pane.active'` and so on), and send `hx:mix` with the result of `HexMix.mix(record)` when the look changes. Until then, high motion shows
in the shell only as longer transitions. A feature's page has no specks either.

**Chosen parts:**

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

- **92 tests pass:** 42 of the design, 50 of the desktop. They cover contrast and meaning colours in 1,771 mixes, contrast with chosen parts,
  equal completeness of the cores, version 1 and 2, a made-up fifth core, reduced motion, and no network.
- **Against the first version** in the same 1,771 mixes: 66 of its 71 values are identical everywhere. The five that differ do so on purpose:
  the ground pattern and its size (new drawings), and the three values of an "on" button (they now follow the core that gives the buttons).
- **Electron self-test: PASS**, all five phases, with pictures. Each pure core and the default mix were looked at in the real shell, and the
  session view (list, question, form, closing question) in each pure core. Pictures: `hexcores-shots/` in the shared notes folder.
- **The two scales:** in the middle of both, all 1,771 mixes give the same values as before they came, except the resting place of west's work line. Looked at
  in the specimen at 0, .5 and 1, the four cores side by side at 1, 420 px wide, and in the real shell with pure hex and pure machine at 1. Measured in the
  window: a click and a new message scatter specks, and motion 0 and reduced motion leave no animation and no loop running.
- **Fixed after looking:**
  - Hex and tech opened a dialog with a moving `clip-path`, which does not take clicks. In the self-test the closing question lost its
    click. It is a mask now, and a test forbids `clip-path` there.
  - A finished movement kept clipping focus rings; the panel head covered its cut corner; wide tracking on sentence-case labels.
- **Not checked:** MindSpace (its worktree could not be read from here; no name it could rely on was removed from the engine's values),
  Android, a screen reader, Windows high-contrast mode, reduced motion in HEX itself (in the specimen it was).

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

- **`claude/hex-suit-372b26`: do not merge it as well.** Everything in `6dcc2b75` is here, carried over or replaced (table above). Merging both would only
  conflict, in `hex-mix.js`, `hex.css`, `hex-specks.js`, `specimen.*`, `tokens.css`, the test and `DESIGN.md`. Only its addition to `reports/hexsuit.md` is not here.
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
4. **Is the swarm the particle idea that was meant?** If not, only `hex-specks.js` changes.
5. **Does motion start at 50 %?** Now yes: specks only on running work until it is raised.
6. **Mixes saved before the scales** follow the start value until the mix is next changed. Is that right, or should they stay at 50 % whatever the start is?
