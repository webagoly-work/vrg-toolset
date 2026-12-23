# The fourth instrument: departure from rest, and what it costs

First version 2026-12-23; "held" replaced the same day after the cost run showed two faults (see the end).

**What it is for:** telling a pattern that is held for nothing from one that is paid for. The other three instruments
ask whether a world is still inventing; this one asks whether what is there is being kept up.

The idea came from the "life as a bug in the universe" passage of Peter Watts' Echopraxia: a world has a default it
falls back to, and life is whatever stays away from that default. Here the default is the world's rest state, and
staying away has a price.

## What it measures

| Number | Meaning |
|---|---|
| held | the share of the world's matter gathered into bodies, less the share the same matter shows at rest |
| upkeep | supply flowing per cell per sample while that is held |
| price | upkeep divided by held |
| kept | the share of "held" still there 40 samples after the supply is cut |
| order | the first version's number (order of the whole picture above rest, bits per cell), kept beside it for comparison |

A body is a patch above the world's level, three cells or more. Every number is an average over a window of 20 frames.

**Rest state:** the same matter with no arrangement. For a field, its cells shuffled. For particles seen through a
blurred count, the same number of particles thrown down at random and seen the same way (`restOf`).

**Reading:** none (held under the floor), free (held, no upkeep, and the cut changes nothing), paid for (held with
upkeep, gone after the cut), mixed (anything else).

## Calibration: what it can and cannot see

`calibrate.mjs` makes frames where the truth is known: particles with a set share packed into discs and the rest a
gas, and fields of bumps over a thin haze. Ten windows of 20 frames each.

| Made-up world | Planted share in bodies | Held | Lowest to highest window |
|---|---|---|---|
| particles, 2,560, plain gas | 0 | 0.000 | -0.003 to 0.002 |
| particles, 2,560 | 0.056 | 0.059 | 0.057 to 0.060 |
| particles, 2,560 | 0.094 | 0.097 | 0.095 to 0.099 |
| particles, 2,560 | 0.206 | 0.209 | 0.206 to 0.211 |
| particles, 2,560 | 0.394 | 0.380 | 0.378 to 0.384 |
| particles, 2,560 | 0.694 | 0.613 | 0.612 to 0.616 |
| field, bare haze | 0 | 0.000 | 0 to 0 |
| field, 1 bump | 0.143 | 0.099 | 0.098 to 0.100 |
| field, 4 bumps | 0.401 | 0.278 | 0.275 to 0.281 |
| field, 16 bumps | 0.728 | 0.415 | 0.410 to 0.423 |

(1,536 and 3,072 particles agree; the test prints all of it.)

- **The floor is 0.02.** Across all three densities, gas and haze never left 0.003 of zero, and bodies holding about a
  twentieth of the matter never read under 0.042. So the instrument sees bodies from about **5% of the matter** up.
- **For particles, held is the planted share** to within a tenth, up to 0.4 of the matter. Above that it reads low.
- **For fields it rises with the planted share but reads low** (0.28 for 0.40), because the soft flanks of a bump are
  under the level and do not count. Compare field readings with field readings only.
- **One frame is not enough.** A single frame of gas reached 0.03; the window average is what makes the floor safe.
- **A crowded world reads low.** When a quarter of the cells are above the level, the shuffled rest state forms
  bodies by chance, and held shrinks (the filled Gray-Scott world reads lower than the half-filled one below).

## On the X0 worlds

Means over five seeds at size 96 (`departure.json` has every run; size 64 gives the same readings).

| World | Held | Upkeep | Kept after the cut | Reading |
|---|---|---|---|---|
| noise | 0.00 | 0 | - | none, 5 of 5 |
| frozen | 0.69 | 0 | 1.00 | free, 5 of 5 |
| dividing, while it divides | 0.62 | 0.41 | 0.00 | paid for, 5 of 5 |
| dividing, after it filled the grid and went flat | 0.39 | 0.90 | 0.00 | paid for, 5 of 5 |

- **Held alone cannot tell frozen from dividing** (0.69 against 0.62). Upkeep and the cut can.
- **The filled, flat world is still paid for.** Activity says it has stopped inventing; this says it is still being
  kept up. "Still inventing" and "still alive" are separate readings.

## What it says about worlds with no cost

In the matter-only-moved rule of X2 nothing flows in and nothing is used up, so its bodies have no upkeep and no
supply to cut: free by construction (not measured). The untaxed turning-law world of X3 was measured and reads free.
Conservation gives bodies; it does not give them a cost. `../x3-cost/RESULTS.md` adds one.

## Limits

- **Supply and level are given per world.** The instrument refuses to run without a level.
- The cut is total and the wait is fixed (40 samples). A body living off stores for longer would read "mixed".
- Price is in the world's own units and cannot be compared between different rules.
- It says nothing about invention. A world can be paid for and flat.
- A real breaking of the world's laws is not in this instrument. That belongs in a ledger of invariants used as an alarm.
- The calibration's bodies are compact discs and round bumps. Thin or ring-shaped bodies were not calibrated.

## The two faults that led to the rewrite

1. **The wrong rest state for particles.** The first version shuffled the cells of the blurred picture. Against that,
   a plain gas reads as ordered, so dissolved bodies read "mixed". The rest state is now a parameter.
2. **Whole-picture order missed sparse bodies.** In the cost run, 11 to 16 real bodies holding a fifth to a quarter of
   the matter read about zero, and the number came from five frames. It is now reported as `order` only.

## Run it

```bash
node docs/research/sand-pet-lab/x0/calibrate.mjs         # the calibration table (seconds)
node docs/research/sand-pet-lab/x0/departure.test.mjs    # every check: parts, calibration, the X0 worlds (about a minute and a half)
node docs/research/sand-pet-lab/x0/departure.mjs         # the X0 table, and departure.json
```

`departure.json` is `{ "format": "vrg-sandpet-lab-run", "version": 2 }`: version 2 has `held` as the share in bodies
and adds `order` and `floor`.
