# Nooro: the land as one cellular automaton (stage 1)

The simple whole-land view of section 3 of `docs/research/2026-12-09_cellular-automata.md`: one 512 × 512 grid, one
cell ≈ one metre of the dune sea, seen from above. Stage 1 runs two layers, **bedrock** and **sand**; the other five
are named and asleep. Built on the night of 2026-12-10 (nooro-night, part land-ca). Nothing links to it yet.

Open `nooro/land/index.html` in a browser with WebGL2 (it works from `file://`: it stores nothing). One offline file,
no libraries; like the realm it only fetches its two fonts.

## What you see and touch

Bedrock is the dark ground with faint strata bands; sand is starlight silver; the faces turned to the low sun in the
upper left take the ember; slabs in flight glint as faint ember sparks (not with reduced motion). With the default
start (seed 1, supply 12) transverse and crescent dunes grow out of a patchy sand sheet in a few seconds.

| Control | Key | Does |
|---|---|---|
| wind | ← → (15°) | the direction the wind blows toward, degrees clockwise from east; the arrow shows it |
| strength | ↑ ↓ | the hop: cells a lifted slab travels per step (1–10) |
| sand supply | | mean slabs of sand per cell at the start (0–40); changing it starts the land again |
| pace | | steps per frame (1–16) |
| seed, new | N | the seed of the starting land and of every random choice after it |
| run / pause | Space | |
| step | S | one step (pauses) |
| reset | R | the same seed from step 0 |

K is left alone: it belongs to the Akashic Records in the realm. With `prefers-reduced-motion` the land starts paused
and draws no sparks. URL parameters set the controls: `?seed=7&wind=137&hop=7&supply=25&pace=8&paused`.

The status line counts the steps, the sand (lying + in flight, in slabs; it never changes while the wind blows), the
share in flight and the bare share of the land.

## The rules (`rules.js`)

One cell is four integers, the same in the GPU texture (RGBA32I) and in the CPU array: `[bedrock, sand, carry,
reserved]`, heights in slabs of 0.1 cell. Every step:

1. **Wind** (Werner 1995, restated as a parallel gather). All slabs in flight (`carry`) move one hop downwind, a
   translation of the torus, so every cell receives the carry of exactly one upwind cell and no two senders collide.
   A cell in the **lee shadow** (some upwind cell within 12 cells stands higher than a 15° line from it) catches all
   that arrives; elsewhere one slab drops with probability 0.6 on sand, 0.4 on bare bedrock (Werner's values), the
   rest flies on. A sand cell outside the shadow lifts one slab with probability 0.2 (this only sets the pace).
2. **Avalanche** to the angle of repose (33°: a drop of at most 6 slabs to an edge neighbour, 9 to a corner one).
   The grid is cut into disjoint pairs of neighbours (the Margolus idea, with pairs instead of 2 × 2 blocks); in each
   of 8 sub-passes (4 directions × 2 phases) a too-steep pair moves just enough sand from the high cell to the low
   one. Each move lowers the sum of squared heights, so settling always ends. Two cycles per step; bedrock never moves,
   so a bare rock cliff may stay steep.

Sand + carry is conserved exactly; bedrock is fixed in stage 1. All randomness is one integer hash of
`(seed, step, cell, purpose)` (Wellons's lowbias32 mixer), and every threshold is an integer computed once in JS, so
**the GPU and the CPU give the same field, cell for cell** for the same seed, controls and step count.

The page cannot load a second file, so `build.js` copies `rules.js` into `index.html` between the `<land-rules>`
markers. Edit `rules.js`, then:

```
node nooro/land/build.js            # copy the rules into the page
node nooro/land/test.js             # the rules on the CPU, and the page's copy, network use, keys (exit 1 on a failure)
node nooro/land/verify.js           # the page in headless Chrome/Edge: GPU = CPU, runs, keys, 390 px (needs the GPU;
                                    # NOORO_GL=soft for SwiftShader); --shots <dir> for its screenshots
node nooro/records/build.js         # then the Akashic Records, as after any change under nooro/
```

`test.js` checks: mass conserved over 300 steps for five winds; no negative cells, bedrock untouched; after settling no
sand slope steeper than the repose angle (a spiky field, and a column that becomes a cone); the same seed gives the
same 512 × 512 field and another seed another; the wind moves a heap downwind and not across; the lee shadow catches
everything and is not eroded; the five stubs exist and change nothing.

## The layers

| Layer | State | Holds | Rule (planned) | Nooro ideas it carries |
|---|---|---|---|---|
| bedrock | **live** (fixed) | height of old, settled ideas | slow wind abrasion (Desertscapes) | the Strata |
| sand | **live** | height of current ideas + slabs in flight | Werner slabs + angle of repose | dunes, Drift, Sandfall |
| chroma | stub | colour state, cohesion of grains | mass-conserving flow (Flow-Lenia); the water-like phase | chroma sand, focus colour |
| moisture | stub | the forgotten-but-running layer | slow upward diffusion | Water Table, oases, the Shore |
| attention | stub | where the traveller has looked, decaying | diffusion + decay; later it steers the wind | Attended Garden, Unwatched Field |
| ash | stub | burned ground and its recovery | forest-fire CA: burn, regrow richer | Ashfields, Fulgurite |
| life | stub | wisps, keepers, creatures as patterns | Lenia / particle life | wisps, the Keepers, Burrs |

A stub is an entry in `LAYERS` and a step in `STUBS` that returns its state unchanged; none has GPU state yet. The
`reserved` int of the cell is free for the first of them; the rest will want a second texture.

## Open (kept open, not decided)

- Whether the wind should vary (Werner's star and linear dunes need a changing wind) and whether it becomes the
  meaning field ("sand drifts toward what is attended to") once the attention layer wakes.
- How the Unreal landscape and the WebGL raymarcher read these layers (section 3: "one simulation, three renderers").
- Barchans need sparse sand and a long run; at supply 4–6 the sheet gathers into heaps only slowly. A faster pace or
  a smaller "zoom" grid may serve them better.

## Sources

Werner, B. T. (1995), *Geology* 23, 1107–1110 · Paris, A. et al. (2019), Desertscape Simulation, *CGF* 38(7) ·
Toffoli, T., Margolus, N. (1987), *Cellular Automata Machines* · Bak, Tang, Wiesenfeld (1987), *PRL* 59, 381 ·
Wellons, C. (2018), "Prospecting for hash functions", nullprogram.com · gpu-io (A. Ghassaei, MIT) for the shape of a
WebGL GPGPU loop. No code was copied from any of them.
