# HexMind: MindSpace, round 1 (2026-12-22)

Branch `claude/hex-mind-c7145a`, cut from `worktree-hextower`. The core layers of the Hex Stack (S, I, Q, T, L, R, J) on one picture with two
axes, and the connector that reads it. It first read the VRG Stack; on the Founder's word it reads the Hex Stack (`Hex/stack/` on
`worktree-hextower`) since the second commit. It was run on both real files, read-only, and the faults those runs showed are fixed.

## What it does

- **The picture:** 6,238 items. From afar a crowded cell is one hexagon with its count; closer it is one sign per item, then rows with titles.
- **Layers** can be switched one by one. **Each axis** can mean time, way of the work, state, pillar, or steps from the focus.
- **Focus** on an item, a dev line, a word or a day. Its day moves to the middle of the time axis, what it is linked to (up to 3 steps up and
  down) stays bright, the rest fades or can be hidden.
- **Links:** by default the 40 strongest bundles between cells, and the page says how many there are. Or only the chosen item's, or none.
- **Details:** state, date and where the date is from, description, what it came from, what came of it. Each link can be followed.
- **Phone page, keyboard** (arrows, Enter, `+` `-` `0`, Escape), draggable dividers with a remembered switch, setup saved as a Hex document.
- Shape says the layer, a small mark says the state, so colour is never alone.

## The two axes

**Time across, the way of the work down**: ask → idea → decision → open work → dev line → commit, with signals on what they warn about.
Every core item has a place on both, most have a date, and the links mostly run between neighbouring rows. So a line down the picture reads
as "this ask became that commit". State or pillar as the default was weaker: 40–70% of the items fall into "not known" there in the invented
data (the pictures of the real file were not counted). Both are one choice away.

**Dates that are not the item's own** (T, Q, J). The Stack gives them none, so they borrow from a linked item:

| Layer | From | Which one |
|---|---|---|
| T open work | the commit that looks like it did it, else its dev line | the last |
| Q decision | asks, sessions and commits that led to it or mention it, else its file | the first |
| J signal | what it warns about | the last |

A borrowed date is drawn **hollow**, written with `≈`, and the details name the item it came from. What finds none stands in a strip of its
own, "Nincs dátum", left of the axis. A few borrowed dates long before everything else share a slot "Korábbi" (at most 3% of the items).
On the VRG Stack's file five signals had stretched the axis back to spring and left half the picture empty.

**Layers kept by hand** (`kept` in the file). A rebuild does not make dev lines and open work newer: their sources last changed on 2026-11-04 and
2026-11-09. From the day after, their row is **hatched**, with "nincs frissítve" where there is room. The day stands beside the layer's name, and the
legend says that empty there does not mean nothing happened. Dev-line sessions are in the same hand-kept file, so they stop there too. The
few items of open work inside the hatching have their date from a later commit. The hatching shows when one axis is time and the other the way
of the work; with other axes only the day beside the layer's name does.

On the real file (the Hex Stack built 2026-12-22):

| | S | I | Q | T | L | R | J |
|---|---|---|---|---|---|---|---|
| items | 3295 | 232 | 226 | 199 | 188 | 1754 | 344 |
| borrowed date | 0 | 0 | 209 | 182 | 1 | 0 | 275 |
| no date | 0 | 0 | 17 | 17 | 0 | 0 | 69 |

## The connector ("Hex Stack", `connectors/hex-stack/`)

Off until switched on. It looks where the Hex Stack is built: `HEX_STACK_HOME`, else `stack` in HEX's home (`%APPDATA%\HexFields\stack`), and there
`out\stack.json`. The person can choose another folder and go back to the usual one; only that choice is remembered. A repo's `Stack/out` is no
longer looked for. Network and relative paths are refused. It never writes to the Stack or rebuilds it. The page gets id, title, layer, kind, state, dates, pillars and links; the description
only for the one item opened. Titles do contain the Founder's words, so the page has them in memory while open, and nothing is written from
them. The build date is always shown; from 3 days it turns into a warning, and every 3 days add a grain.

## Tags (`features/mindspace/tags.json`, `hex-mindspace-tags` v1)

A layer has any number of tags, a shape and a stage; a tag has an id, a ring and a view template (two axes, links). One tag ships: `core`, ring 0.
**Room for round 2, not built:** other layers are new lines in this file, and `ring` is the place for inside / outside, so "ideas in the core,
finished outside" and its flipped version are an order of rings. A layer needs a shape from `shapes.mjs` and a name in `text.mjs`.

## Taken from elsewhere

- Walking up and down a lineage: `Otletter/mindspace/gizmos/sik.js` (`lineage`), here for many layers. Named in `model.mjs`.
- The Hungarian words of the links: `Stack/schema/links.js` (the same in `Hex/stack/schema/links.js`), shortened. Named in `text.mjs`.

`Stack/`, `Otletter/` and `Hex/design/` were not changed.

## Existing files changed

No change to the shell (`ui/`, `core/`, `main/main.mjs`). Only:

| File | Change |
|---|---|
| `connectors/index.mjs` | the connector's line |
| `main/selftest.mjs`, `tools/selftest.mjs` | three more phases, five runs side by side, `--stack <folder>` for a run on a real file |
| `test/main.test.mjs` | the expected connector list now has `hex-stack` too |

## Speed

At about 6,240 items, all layers on, on this PC, in the self-test's window (1280 × 800):

| | median | 95% | worst |
|---|---|---|---|
| layout and drawing, real file, one or two runs at once | 3.9 ms | 6.7 ms | 23 ms |
| the same, three windows at once | 6.3 ms | 10.9 ms | 34 ms |
| layout and drawing, invented data, five windows at once | 5.0–6.5 ms | 10.5–13 ms | 35 ms |
| time between frames while zooming, real file | 16.7 ms | 16.8 ms | 16.9 ms |

Reading the 10 MB file takes about 0.3 s, once per build. In some runs on the invented data one single frame took up to 570 ms, mostly with
several windows at once. The cause was not found; the runs on the real files did not show it.

## Not checked, limits

- Not tried: a real phone or touch (the phone view was used with a mouse), high DPI, a screen reader, a look mix other than the default.
- The description and the links of single real items were not read one by one; whether a borrowed date is the right one is the Founder's to judge.
- A day can hold 203 asks; at the greatest zoom such a day may still need its list in the details.
- Bundled links leave out "warns", "contains" and commit-to-commit links; the details of an item show them.
- The zoom position is remembered by the desktop copy only.
- The self-test was unsteady at first, for two reasons in the test itself. A click sent right after the settings closed did not reach the page. The test now waits until the page is on
  the screen. And another run lost the first typed letter, because Chromium sometimes drops a lone character with no key press before it. MindSpace's
  phases now send whole key presses. After both fixes: 20 runs of `mindspace` and 5 full self-tests in a row, all PASS. The shared `type`
  in `main/selftest.mjs` still sends lone characters, so the other phases could stumble the same way; it was left alone.
- Looking for that lost letter showed a real fault: a redraw of the left panel threw away half-typed text. Fixed and tested.
- Once, while the self-test's window was closing, Chromium logged "GPU state invalid". The run passed.

## Verify

From the repo root, in PowerShell:

```powershell
$node = "C:\VRG-rescue\VRG\Full\tools\node\node.exe"
& $node --test "Hex/desktop/test/*.test.mjs"
& $node Hex/desktop/tools/selftest.mjs
& $node Hex/desktop/tools/selftest.mjs mindspace-full --shots <folder>
& $node Hex/desktop/tools/start.mjs
```

Results: 68 of 68 unit tests, self-test PASS. The third line makes ten pictures from invented data. With `--stack "$env:APPDATA\HexFields\stack"` they show
private content: use a folder outside the repo. The last line opens the real window: settings (Ctrl+,), switch on "Hex Stack", open MindSpace;
the picture comes without asking for a folder.

## Merge

- Conflicts are possible in `connectors/index.mjs`, `test/main.test.mjs` (the connector list) and the two `selftest.mjs`, if another branch
  adds a connector or a phase. Keep both sides.
- The styles use only `--hx-*` roles that exist today. If HexCores renames one, the "look" unit test names the file. `draw.mjs` reads roles
  too, and the test does not look there: search it for `--hx-`.

## Hex/stack

Nothing has to change there. One thing to know: `kept` for L and T is the source file's time on the disk. Copying those notes without keeping
file times would make them look freshly updated, and the hatching would vanish. The newest date inside the file would be safer.

In the merged look of HexSuit the ticks of the layers could not be seen, because this page's own padding left them no room. Fixed, with a check in
the self-test.

## Confirmed by the Founder, 2026-12-22

1. Time across and the way of the work down, as the default.
2. A borrowed date for open work is its **last** trace, for a decision its **first**. The rules are one short table in `connectors/hex-stack/read.mjs`.
3. "Old" starts at 3 days, **with a correction: every further 3 days are another grain of time**, so that time can be seen. Built as a small heap
   of points, one per full 3 days: beside the build date, and beside the date of each hand-kept layer. The legend explains it. At most 120
   points (about a year) are drawn; the days stand there in words too. `GRAIN` in `model.mjs`.
4. The words "kézzel vezetett, frissítve: …" and "nincs frissítve" for the hand-kept layers.
5. The names of the rows and states in `text.mjs`.
