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
| **2** | Every other layer checked and tagged; the categories become templates; the grand view of all layers, core in the middle and the rest outside, with the flip | after round 1 |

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

## Its data: the Hex Stack

Decided by the Founder on 2026-12-22: MindSpace reads the **Hex Stack** (`Hex/stack/`), an independent creation rebuilt from the
sources. The VRG Stack stays as it is and is not read. Built anew with `node Hex/stack/build.js`; the graph is at
`%APPDATA%\HexFields\stack\out\stack.json`. The table above counts the old one. In the new one asks, runs, commits and code reach the
day of the build, and ideas 2026-12-19. Dev lines are kept by hand and end on 2026-11-04 (`kept` in the file says so).

## Ötlettér

Left behind for now, as an inspirational contributor to MindSpace. It is picked up again when the Founder signals. Nothing in
`Otletter/` is changed for HEX.
