# MindSpace in HEX

The Founder's brief of 2026-12-22, kept by HexTower. MindSpace is a main feature of HEX, desktop and mobile: over time a **view mode
of everything in every form**. It starts as a screen that shows layers of information, like the VRG Stack's, overlapped and
reorganised as a configurable 2D dashboard.

## The idea

- **Everything from one place.** Later every feature, file, text, metric or other thing is reached from this central view.
- **It reorganises itself** by the chosen axes, around a chosen focal point: an item, several items, a section, a dev line, a
  worktree, a word, a date.
- **Categories.** Layers carry tags; one layer can have several, and overlaps are allowed. Each category is a template, a
  "view angle" the person can switch to.
- **Spark to torch.** The middle holds the core batch: ideas and the past. The axes lead outward to finished things (programs,
  features, files) on the outer regions. The view **flips** to the opposite: finished, established software in the core, with
  ideas gathering around it.

## Rounds

| Round | What | State |
|---|---|---|
| **1** | The core batch: seven Stack layers on two axes, any combination shown, linked with each other and tagged as one category | HexMind, started 2026-12-22 |
| **2** | Every other layer checked and tagged; the categories become templates; the grand view of all layers, core in the middle and the rest outside, with the flip | Vesper, built 2026-12-22 on `dn/vesper`; the assignment below waits for the Founder |

## The core batch (checked against the Stack built 2026-12-11)

| Layer | Items | Own date | Date only through a link | No date | Linked to another core layer |
|---|---|---|---|---|---|
| **S** Founder's asks | 2443 | 2443 | | | 824 |
| **I** Ideas | 129 | 129 | | | 77 |
| **T** Open work | 199 | 0 | 182 | 17 | 181 |
| **Q** Decisions | 212 | 0 | 181 | 31 | 69 |
| **L** Dev lines and sessions | 188 | 187 | 1 | | 160 |
| **R** Commits | 1087 | 1087 | | | 496 |
| **J** Signals | 289 | 0 | 219 | 70 | 199 |

The Founder named these letters from memory and asked for a check. They fit: together they are the path of the work, from an ask or
an idea through decisions and open work to dev lines and commits, with signals on top. U (runs) is the nearest one left out; it is
fully dated and densely linked, and is looked at first in round 2.

## Round 2: every layer, the categories, the view of everything

All of it is data in `Hex/desktop/features/mindspace/tags.json`: to move a layer to another category, change its `tags`; to give a
category other axes, change its `view`. The rows below are a proposal, not yet confirmed by the Founder.

| Category (`id`) | Ring | Layers | Axes: across, down |
|---|---|---|---|
| A munka útja (`core`) | 0 | S I Q T L R J, as confirmed in round 1 | time, way of the work |
| Hogyan készül (`work`) | 1 | L U R P A J | time, way of the work |
| Háttér és tudás (`known`) | 2 | Q G K O W E | way of the work, pillar |
| Ami elkészült (`made`) | 3 | C V P D N F M J | state, way of the work |
| Minden réteg (`all`) | | all 21 | time, from the middle outwards |

- **The first screen** is still the core view. A category brings its layers, axes and links; what is changed after that is saved as before.
- **From the middle outwards** is an axis of its own: the core in the middle, each further ring half above and half below it. A layer
  in several categories lies on its innermost ring. **Megfordítás** (the flip) reads the rings the other way: finished things in the
  middle, the core at the two ends.
- **Z** (the codec) has no items in the graph, so it has no row.
- **Dates.** An outer layer without a date of its own borrows the **last** trace: of a commit, a run or a dev line, else of anything
  linked to it, else within its own layer. This is done after the core has its dates, so the core view is the same as before. People
  (W) and pillars (E) have no day.
- **States** come only from the source's own words (`model.mjs`, `OUTER`); an unknown word is no state.
- **Limits.** One picture holds up to 60,000 items; a category above that is refused with a reason and the picture before it stays.
- **Speed**, all 21 layers, 12,223 made-up items: about 5.5 ms for a frame (13 ms before the layout was changed).
- **Checked on made-up data only.** How the outer layers look on the real Hex Stack has not been seen yet.

Tests: `node --test "Hex/desktop/test/mindspace*.test.mjs"` and `node Hex/desktop/tools/selftest.mjs mindspace-views` (also
`mindspace`, `mindspace-full`, `mindspace-faults`).

## Its data: the Hex Stack

Decided by the Founder on 2026-12-22: MindSpace reads the **Hex Stack** (`Hex/stack/`), an independent creation rebuilt from the
sources. The VRG Stack stays as it is and is not read. Built anew with `node Hex/stack/build.js`; the graph is at
`%APPDATA%\HexFields\stack\out\stack.json`. The table above counts the old one. In the new one asks, runs, commits and code reach the
day of the build, and ideas 2026-12-19. Dev lines are kept by hand and end on 2026-11-04 (`kept` in the file says so).

## Ötlettér

Left behind for now, as an inspirational contributor to MindSpace. It is picked up again when the Founder signals. Nothing in
`Otletter/` is changed for HEX.
