# A cost of existing for the two kept bodies (2026-12-23)

**Result: the turning-law particles take a cost well. With a conserved energy total, an upkeep per particle and a
free pool that what is burned returns to, they still gather and divide, the number of bodies follows the energy
given, and they vanish when the return is cut. The spots need no added cost: their ordinary tap and drain already
make them paid for, and closing their loop breaks them.**

## The cost, as built

Taken from the games research: conserve the total, make existing burn it, guarantee what is burned a way back.

- **Turning-law particles:** each has an energy tank. Existing burns a base amount per step plus a little for every
  neighbour, so a part of a big body costs more than a part alone. What is burned goes to one free pool; every
  particle draws an equal share back. An empty particle goes limp and drifts until its tank refills.
- **Spots, closed loop:** food is eaten by body, body decays to waste, waste turns back into food. Nothing flows in or out.
- **The cut** (the fourth instrument's starve test): what is burned no longer returns.

## What came out

World as in X3 at supply 0.10 (2,560 particles), three seeds. Means over the seeds.

| Case | Bodies | Divisions | Share of matter in bodies | Limp | Reading |
|---|---|---|---|---|---|
| turning, no cost | 29.0 | 81.3 | 0.59 | 0 | free |
| turning, energy 0.3 each | 11.3 | 23.0 | 0.20 | 0.15 | none (see below) |
| turning, energy 0.6 each | 16.0 | 27.3 | 0.27 | 0.15 | none (see below) |
| turning, energy 1.2 each | 29.7 | 78.3 | 0.59 | 0.00 | paid for |
| spots, tap and drain (as in X0) | 22.3 | 20.3 | 0.74 | - | paid for |
| spots, closed loop, matter 1.1 | 0 | 0 | 0 | - | none: dies out |
| spots, closed loop, matter 1.2 | 6.3 | 4.7 | 0.76 | - | paid for |
| spots, closed loop, matter 1.3 | 0 | 0 | 0.89 | - | paid for, but one mass fills the grid |

- **The total is kept.** Tanks plus pool stayed at exactly the starting total in every particle run; food plus body
  plus waste stayed within two parts in a million.
- **Energy sets how many bodies there are.** 11, 16, then 30 bodies as energy per particle goes 0.3, 0.6, 1.2. With
  plenty, the taxed world is the untaxed one again. Body size hardly changes (22 to 25 cells); the number does.
- **Bodies still divide under the cost**, at every energy level.
- **Without a cost the same bodies are free:** they hold their order with no upkeep, and the cut changes nothing.
- **Closing the loop for spots mostly breaks them.** They die out, fill the grid, or in a narrow band make a few large
  blobs that rarely divide. Three parameter sets were allowed; none gave dividing spots.

## Two faults found in the fourth instrument

1. **The wrong rest state for particles.** Particles are seen through a blurred count. Compared with its own cells
   shuffled, a plain gas already reads as ordered, so dissolved bodies read "mixed". The rest state for particles is
   now the same number thrown down at random and seen the same way. The table above is from the re-run.
2. **It misses sparse bodies.** At energy 0.3 and 0.6 there are 11 to 16 bodies holding a fifth to a quarter of the
   matter, yet "held" reads about zero: order over the whole picture is too blunt when bodies cover little of it. A
   direct check on one seed shows they are paid for all the same: after the cut the share of matter in bodies fell
   from 0.20 to 0.02 and from 0.29 to 0.01. For particles, the share of matter in bodies is the better "held".

## What this means for the pet

- A tank per grain, an upkeep that rises with crowding and one free pool is enough to make bodies cost something
  without stopping them, and it gives one dial (energy in the world) that sets how many bodies live.
- Keep the fields grid's tap and drain for spots. Conservation for fields is the X2 flow rule's job, not this one's.
- The pet's rule "needs never punish" is untouched: this cost lives inside the lab world.

## How far to trust it

- One supply (0.10), three seeds, one set of tax numbers chosen beforehand and not tuned. Other numbers were not tried.
- The equal share from the pool means location does not matter for income; a body cannot starve its neighbourhood. A
  food field would add that, and would cost more.
- The direct check of fault 2 is one seed at each of two energy levels.
- Limp particles drift at random; that choice decides how fast a starved body dissolves.
- The closed-loop spots got three parameter sets. A wider search might find dividing spots; this run did not.
- Timings were not taken; other runs were going.

## Run it

```bash
node docs/research/sand-pet-lab/x3-cost/test.mjs         # checks on the parts (seconds)
node docs/research/sand-pet-lab/x3-cost/run.mjs          # everything (about twelve minutes), saved as it goes
node docs/research/sand-pet-lab/x3-cost/run.mjs turning  # only the particle cases
```
