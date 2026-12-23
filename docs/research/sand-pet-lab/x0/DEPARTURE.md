# The fourth instrument: departure from rest, and what it costs (2026-12-23)

**Result: it reads all 40 runs as expected, and it tells apart two things no earlier instrument could: a pattern that
is held for nothing and a pattern that is paid for.** It is kept.

The idea came from the "life as a bug in the universe" passage of Peter Watts' Echopraxia: a world has a default it
falls back to, and life is whatever stays away from that default. Here the default is the world's rest state, and
staying away has a price.

## What it measures

| Number | Meaning |
|---|---|
| held | how far the world is from its default arrangement: order above its shuffled shadow, bits per cell |
| upkeep | supply flowing in per cell per sample while that is held |
| price | upkeep divided by held: supply per bit per sample |
| kept | the share of the departure still there 40 samples after the supply is cut |

Reading: **none** (nothing held), **free** (held without supply; cutting changes nothing), **paid for** (held with
supply; gone without it), **mixed** (anything else).

## On the X0 worlds

Means over five seeds at size 96 (`departure.json` has every run; size 64 agrees).

| World | Held | Upkeep | Price | Kept after the cut | Reading |
|---|---|---|---|---|---|
| noise | 0.00 | 0 | - | - | none, 5 of 5 |
| frozen | 1.04 | 0 | 0 | 1.00 | free, 5 of 5 |
| dividing, while it divides | 1.33 | 0.41 | 0.31 | 0.00 | paid for, 5 of 5 |
| dividing, after it filled the grid and went flat | 1.86 | 0.90 | 0.48 | 0.00 | paid for, 5 of 5 |

- **Held alone cannot tell frozen from dividing** (1.04 against 1.33). Upkeep and the cut can: one costs nothing and
  survives the cut, the other costs supply and is gone without it.
- **The filled, flat world is still paid for.** Activity says it has stopped inventing; this says it is still being
  kept up. The two instruments answer different questions: "still inventing" and "still alive".
- The flat world costs more per bit than the dividing one (0.48 against 0.31): a full grid of bodies eats more.

## What it says about X2, by construction (not measured)

In the matter-only-moved rule of X2 nothing flows in and nothing is used up, so its bodies have upkeep 0 and no supply
to cut: by this instrument they are **free**, like the frozen pattern, even while they move. The same holds for the
fixed-count particles. Conservation gave bodies; it did not give them a cost. A world in which staying together and
moving are free has no reason for one body to do better than another. That matches the games' lesson "tax existence".

## Limits

- "Supply" must be defined per world. Here it is the food flowing into Gray-Scott; a world with no inflow reads free whatever it does.
- The cut is total and the wait is fixed (40 samples). A body that lives off stores for longer would read "mixed".
- Price is in the world's own units and cannot be compared between different rules.
- It says nothing about invention. A world can be paid for and flat, as the table shows.
- The third reading of the idea, a real breaking of the world's laws, is not in this instrument. That belongs in a
  ledger of invariants used as an alarm.

## Added after the cost run (2026-12-23)

Two faults showed when the instrument met particles: it needs a rest state of its own for them (now a parameter,
`restOf`), and whole-picture order misses bodies that cover little of the world. Both are described in
`../x3-cost/RESULTS.md`. The measured claim about X2 above remains by construction; the untaxed turning-law world was
measured and does read free.

## Run it

```bash
node docs/research/sand-pet-lab/x0/departure.test.mjs    # the checks (about a minute and a half)
node docs/research/sand-pet-lab/x0/departure.mjs         # the table, and departure.json
```
