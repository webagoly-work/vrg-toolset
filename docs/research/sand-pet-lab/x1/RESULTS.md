# X1: update order (2026-12-23)

**Result: Gray-Scott spots survive every update order and can be built on. The cyclic automaton keeps its waves but
loses its clockwork. Life's glider is an artefact of the synchronous tick, as expected.**

## What was run

Three rules on a 64-by-64 grid, five seeds each, under three update orders:

- **sync:** every cell reads the old state and all change at once
- **order:** cells are visited one by one in a fresh random order each step
- **half:** each cell changes with probability 0.5; two such passes count as one step

Every order gives each cell one update per step on average, and every order starts from the same state.

## Gray-Scott spots: no difference

Measured with the X0 instruments, unchanged. "Holds" means the dividing signature from X0.

| Order | Holds | Lasting bodies | Copies | Depth | Order above shadow |
|---|---|---|---|---|---|
| sync | 5 of 5 | 22.4 | 20.4 | 4.0 | 1.53 |
| order | 5 of 5 | 22.6 | 20.6 | 3.4 | 1.54 |
| half | 5 of 5 | 22.0 | 20.0 | 3.6 | 1.53 |

## Cyclic automaton: the waves stay, the clockwork goes

Eight states in a ring; a cell steps on when a neighbour is already one ahead.

| Order | Patterned and turning | All in step | Cells changing per step | Order above shadow | Back in place after 4 turns | Grain (unlike neighbours) |
|---|---|---|---|---|---|---|
| sync | 5 of 5 | 5 of 5 | 1.00 | 0.40 | 1.00 | 0.67 |
| order | 5 of 5 | 0 of 5 | 0.83 | 1.63 | 0.01 | 0.34 |
| half | 5 of 5 | 0 of 5 | 0.48 | 0.85 | 0.09 | 0.52 |

- Under sync every cell steps every tick and the picture repeats exactly every eight steps.
- Under the other two the pattern keeps turning but never repeats, turns at a different speed, and has broader bands.
- So the waves are real; the exact period and the fine grain are artefacts of the tick.

## Life: the control

| Order | Glider holds after 80 steps | Live cells left (per seed) | Settled soup: density | Settled soup: cells changing |
|---|---|---|---|---|
| sync | 5 of 5 | 5, 5, 5, 5, 5 | 0.03 | 0.014 |
| order | 0 of 5 | 0, 6, 4, 4, 0 | 0.43 | 0.178 |
| half | 0 of 5 | 4, 113, 5, 0, 0 | 0.38 | 0.201 |

The experiment can see an artefact when there is one: the glider falls apart, and a soup that settles to sparse still
objects under sync stays a dense, restless mass otherwise.

## By the stop rule

| Structure | Verdict |
|---|---|
| Gray-Scott dividing spots | build on it |
| Cyclic waves | build on the waves; never on their period, phase or grain |
| Life gliders, sparse Life ash | artefact; do not build on it |

## How far to trust it

- One grid size (64) and five seeds. X0 showed the spot signature holds at 96 and 128 under sync; the other orders were not run there.
- "Half" is one kind of partial update. Other probabilities were not tried. From memory, not checked: published work reports that Life changes character only close to full synchrony.
- The wave measures (changed, order, grain) were chosen after seeing the sync run and before seeing the other two. The pass levels are mine.
- The cyclic automaton is the discrete cousin of the pet's planned cyclic-competition field, not that field itself.
- Swift-Hohenberg and Keller-Segel, the pet's other planned fields, were not run.

## Run it

```bash
node docs/research/sand-pet-lab/x1/test.mjs    # the checks (about two minutes)
node docs/research/sand-pet-lab/x1/run.mjs     # the tables, and results.json
```
