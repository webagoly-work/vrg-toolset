# X2: conservation (2026-12-23)

**Result: conserving matter turns lasting, bounded bodies from rare into the normal outcome. By the stop rule,
conservation is adopted.** 5 of 50 random starts gave a body without it, 49 of 50 with it, 50 of 50 with a fixed
number of particles. Frame time on a phone was not measured.

## What was run

Fifty random starts, three ways of holding matter:

- **lenia:** a kernel rule that makes and removes matter freely (the arm without conservation)
- **flow:** the same kernel, the same two growth numbers and the same starting patch, but matter is only moved
- **particles:** 200 particles moving down an energy slope, numbers drawn round the published ones

A run has a **body** when, through the whole last third of the run, one and the same body is there and the cells
above the level never pass a quarter of the grid. Bodies are followed with the X0 tracker.

## What came out

| Arm | Body | Few separate bodies (10 or fewer) | Of those, still changing at the end | Died out | Filled the grid |
|---|---|---|---|---|---|
| lenia (no conservation) | 5 of 50 | 0 | 0 | 13 | 32 |
| flow (matter only moved) | 49 of 50 | 46 | 36 | 0 | 0 |
| particles (fixed count) | 50 of 50 | 50 | 22 | 0 | 0 |

- **Without conservation** a random start dies out or fills the grid in 45 of 50 runs. The five that pass are a speckle
  of 82 to 249 dots over the whole grid, just under the quarter limit. None is a separate body.
- **With matter only moved** the typical run ends as two bodies covering 8% of the grid, and in 36 runs they are still
  moving or reshaping. The one failure had bodies that kept merging and splitting. Total matter stayed within 0.1%.
- **With a fixed count** every run stays together, but more of them come to rest: 22 of 50 are still changing.

## What it costs

Measured in node on this machine, one step at 64 by 64 (not a phone, not a browser):

| Arm | Time per step |
|---|---|
| lenia | about 1.0 ms |
| flow | about 1.7 ms |
| particles (200, every pair) | about 0.5 ms |

## What this means for the pet

- Give the planned fields grid a matter-conserving update from the start. It costs under twice the plain rule here.
- The real-grains engine already has a fixed count, which is the strongest arm for "stays together".
- A fixed count alone does not keep things lively: more than half of the particle runs went still. Liveliness needs
  something besides conservation.

## How far to trust it

- **The ranges decide the shares.** The two growth numbers were drawn from the wide ranges I recall from the Flow-Lenia
  paper (0.05 to 0.5 and 0.001 to 0.2); with narrower ranges the arm without conservation would do better. The
  comparison is fair in that both field arms get the same draw.
- **The test favours conservation in one way:** matter that cannot vanish cannot fail by dying out. It can still fail
  by spreading thin or filling the grid, and did not.
- **The particle arm passes almost by construction.** Its forces are short-ranged, so nothing can fly apart.
- **Sources:** the flow rule follows equations 5 to 7 of the Flow-Lenia paper as returned in search excerpts of its
  own text, with the published dt 0.2, s 0.65 and n 2. The critical mass (2) comes from a third-party port, not the
  paper. The particle rule follows the code on the Particle Lenia project page, read there. The Lenia kernel and
  growth curve are from memory.
- One kernel only (one ring, radius 7); one grid size; one starting patch shape. The published systems use several kernels.
- "Still changing" is one number at the end of the run. It does not tell moving from merely settling.
- The phone half of the measure is open: the protocol asks for frame time on the target phone.

## Run it

```bash
node docs/research/sand-pet-lab/x2/test.mjs    # the checks (under a minute)
node docs/research/sand-pet-lab/x2/run.mjs     # the table, and results.json (about three and a half minutes)
```
