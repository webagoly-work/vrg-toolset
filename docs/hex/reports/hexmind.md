# HexMind: MindSpace, round 1 (2026-12-22)

Branch `claude/hex-mind-c7145a`, cut from `worktree-hextower`. The core layers of the VRG Stack (S, I, Q, T, L, R, J) on one picture with two
axes, and the connector that reads the Stack. It was run once on the real `stack.json`, read-only; that run found one fault, now fixed.

## What it does

- **The picture:** 4,547 items. From afar a crowded cell is one hexagon with its count; closer it is one sign per item, then rows with titles.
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
On the real file five signals had stretched the axis back to spring and left half the picture empty.

On the real file:

| | S | I | Q | T | L | R | J |
|---|---|---|---|---|---|---|---|
| items | 2443 | 129 | 212 | 199 | 188 | 1087 | 289 |
| borrowed date | 0 | 0 | 195 | 182 | 1 | 0 | 223 |
| no date | 0 | 0 | 17 | 17 | 0 | 0 | 66 |

## The connector ("VRG Stack", `connectors/vrg-stack/`)

Off until switched on. The person gives the folder; the repo folder is enough. It remembers only that folder. Network and relative paths are
refused. It never writes to the Stack or rebuilds it. The page gets id, title, layer, kind, state, dates, pillars and links; the description
only for the one item opened. Titles do contain the Founder's words, so the page has them in memory while open, and nothing is written from
them. The build date is always shown; from 3 days it turns into a warning. The real file is 11 days old and shows it.

## Tags (`features/mindspace/tags.json`, `hex-mindspace-tags` v1)

A layer has any number of tags, a shape and a stage; a tag has an id, a ring and a view template (two axes, links). One tag ships: `core`, ring 0.
**Room for round 2, not built:** other layers are new lines in this file, and `ring` is the place for inside / outside, so "ideas in the core,
finished outside" and its flipped version are an order of rings. A layer needs a shape from `shapes.mjs` and a name in `text.mjs`.

## Taken from elsewhere

- Walking up and down a lineage: `Otletter/mindspace/gizmos/sik.js` (`lineage`), here for many layers. Named in `model.mjs`.
- The Hungarian words of the links: `Stack/schema/links.js`, shortened. Named in `text.mjs`.

`Stack/`, `Otletter/` and `Hex/design/` were not changed.

## Existing files changed

No change to the shell (`ui/`, `core/`, `main/main.mjs`). Only:

| File | Change |
|---|---|
| `connectors/index.mjs` | the connector's line |
| `main/selftest.mjs`, `tools/selftest.mjs` | three more phases, five runs side by side, `--stack <folder>` for a run on a real file |
| `test/main.test.mjs` | the expected connector list now has `vrg-stack` too |

## Speed

At 4,547 items, all layers on, on this PC, in the self-test's window (1280 × 800):

| | median | 95% | worst |
|---|---|---|---|
| layout and drawing, invented data, alone or two runs at once | 2.9–4.1 ms | 4.5–10.3 ms | 21 ms |
| the same, with four or five windows at once | 4.4–7.2 ms | 8.6–15 ms | 51 ms |
| layout and drawing, real file | 3.0 ms | 5.4 ms | 20 ms |
| time between frames while zooming, real file | 16.7 ms | 16.8 ms | 16.9 ms |

In many runs on the invented data one single frame took 100–570 ms, mostly with several windows at once. The cause was not found; the runs
on the real file did not show it.

## Not checked, limits

- Not tried: a real phone or touch (the phone view was used with a mouse), high DPI, a screen reader, a look mix other than the default.
- The description and the links of single real items were not read one by one; whether a borrowed date is the right one is the Founder's to judge.
- A day can hold 144 asks; at the greatest zoom such a day may still need its list in the details.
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

Results: 63 of 63 unit tests, self-test PASS. The third line makes ten pictures from invented data. With `--stack <repo folder>` they show
private content: use a folder outside the repo. The last line opens the real window: settings (Ctrl+,), switch on "VRG Stack", open MindSpace,
give the repo folder.

## Merge

- Conflicts are possible in `connectors/index.mjs`, `test/main.test.mjs` (the connector list) and the two `selftest.mjs`, if another branch
  adds a connector or a phase. Keep both sides.
- The styles use only `--hx-*` roles that exist today. If HexCores renames one, the "look" unit test names the file. `draw.mjs` reads roles
  too, and the test does not look there: search it for `--hx-`.
- Not this session's files: `ARCHITECTURE.md` needs `vrg-stack` in its connector list, `FEATURES.md` the state of MindSpace.

## To confirm

1. Time across and the way of the work down, as the default.
2. A borrowed date for open work is its **last** trace, for a decision its **first**. The rules are one short table in `connectors/vrg-stack/read.mjs`.
3. "Old" starts at 3 days.
4. The names of the rows and states in `text.mjs` (for example "Mozgásban", "Félretéve", "Nincs állapota").
