# X3: bodies and the density they are given (2026-12-23)

**Result: keep the turning-law particles and the Gray-Scott spots. The turning law is the only particle body that
gathers, grows and divides on the pet's grain budget, and more of it does so the more matter it is given.**
None of the five arms passed the strict test set beforehand; the verdict rests on the table.

## What was run

A square world of side 160 with wrapped edges, 1,536 to 3,072 particles (supply 0.06 to 0.12 per unit of area), three
seeds, 100 samples. Particles are seen as a field (80 by 80 cells); a body is a patch at least three times as dense as
the reference supply, three cells or more. Bodies are followed with the X0 tracker and shadow bar.

- **turning:** every particle moves at a fixed speed and turns toward the side with more neighbours (published numbers)
- **matrix:** four kinds of particle with a random table of attraction between kinds; one table per seed
- **slope:** particles moving down an energy slope (published numbers), scattered over the world
- **gathered:** the same, started in one dense patch (one seed only; it is slow)
- **spots:** Gray-Scott spots as the field baseline; its supply is the feed rate

## What came out

Means over the seeds.

| Arm | Supply | Bodies | Divisions | Deepest line | Cells per body | Share of matter in bodies | ms per step |
|---|---|---|---|---|---|---|---|
| turning | 0.06 | 2.7 | 7.3 | 1.7 | 9 | 0.09 | 0.7 |
| turning | 0.08 | 13.3 | 37.7 | 3.0 | 15 | 0.32 | 1.1 |
| turning | 0.10 | 29.0 | 81.3 | 7.0 | 24 | 0.59 | 1.9 |
| turning | 0.12 | 26.3 | 71.3 | 5.0 | 25 | 0.66 | 2.5 |
| matrix | 0.06 | 7.7 | 2.7 | 0.7 | 21 | 0.76 | 7.4 |
| matrix | 0.08 | 8.3 | 8.7 | 2.7 | 20 | 0.78 | 16.2 |
| matrix | 0.10 | 12.0 | 9.7 | 1.7 | 17 | 0.79 | 22.1 |
| matrix | 0.12 | 7.3 | 10.3 | 1.3 | 22 | 0.80 | 30.4 |
| slope | 0.06 | 0 | 0 | 0 | 0 | 0.00 | 1.4 |
| slope | 0.08 | 1.7 | 0 | 0 | 2 | 0.00 | 2.9 |
| slope | 0.10 | 11.3 | 0 | 0 | 4 | 0.02 | 4.0 |
| slope | 0.12 | 28.0 | 0.3 | 0.3 | 5 | 0.06 | 6.0 |
| gathered | 0.06 to 0.12 | 1 | 0 | 0 | 407 to 741 | 0.99 | 16 to 46 |
| spots | feed 0.030 | 0 | 0 | 0 | 0 | 0.00 | 0.05 |
| spots | feed 0.035 | 22.3 | 20.3 | 4.0 | 45 | 0.74 | 0.06 |
| spots | feed 0.040 | 25.3 | 23.3 | 4.0 | 44 | 0.75 | 0.05 |
| spots | feed 0.045 | 17.7 | 15.7 | 3.7 | 83 | 0.78 | 0.05 |

## Arm by arm

- **Turning law: a graded answer.** Nothing below a threshold, then more bodies, more divisions and a larger share of
  the matter in bodies as supply rises: the share goes 0.09, 0.32, 0.59, 0.66, rising in every seed. The count levels
  off at the top (29, then 26) as the world fills. The threshold moves from seed to seed (bodies first appear at 0.06,
  0.08 or 0.10), so near it the outcome is a matter of chance within this run length.
- **Spots: a switch.** Nothing at feed 0.030, a full set of dividing bodies at 0.035 and 0.040, and at 0.045 fewer,
  larger bodies (spots joining into worms). By far the cheapest arm.
- **Attraction matrix: no answer.** It always forms bodies (three quarters of the matter, at every supply), but the
  count does not follow supply and few divide. It is also the costliest per step, 4 to 12 times the turning law.
- **Energy slope: it cannot gather.** From a scatter the particles barely feel each other; at the top supply it makes
  many specks holding 6% of the matter, and nothing divides. Started gathered, it stays one sheet that grows with the
  matter and never divides.

## By the stop rule

Kept: **turning law** (graded answer, divides, cheap) and **spots** (switch, divides, cheapest). Dropped for bodies:
the attraction matrix and the energy slope.

The strict test written before the run (bodies never fall as supply rises, in every seed) failed for every arm,
the two kept ones included: both lose a few bodies at the top supply, where bodies crowd or join. The test was too
strict about saturation. It is left in `run.mjs` as written; the verdict above is a reading of the table, not a pass.

## From the games detour

- **The split of the total** (share of matter in bodies against the free pool) is the number that showed the answer
  most clearly. It is cheap and worth showing in the pet.
- **Cost per step is part of the verdict.** The matrix arm would not fit a phone at these counts.
- **Nothing here costs anything to exist.** Every particle arm moves for nothing, so by the fourth instrument these
  bodies are "free". The turning-law bodies do feed on free particles round them, which is the nearest thing to a diet;
  a tax on existence is still to be added.

## How far to trust it

- Three seeds, one world size, one run length (12,000 steps for the turning law). The published work on the turning
  law runs ten times longer; slow growth near the threshold would be missed here.
- **Tuning budget:** one parameter set per arm (the published numbers), except the matrix arm (three random tables)
  and the slope arm (two starts). No arm was tuned after seeing results.
- The turning law is written from the published formula as I recall it; the earlier research confirmed it only from a
  secondary page. My first version turned the wrong way and made no bodies; the direction was corrected before the run.
- The matrix rule is written from memory of the common open implementations, not from a source.
- The slope rule's sparse supply is far below the density its published example starts at (about 1.4), so this is a
  test of it on the pet's budget, not of the rule at its best.
- "Division" is a body splitting in the tracker. A body that breaks up and one that reproduces look the same to it.
- Timings are node on this machine, with other runs going at the same time; not a phone, not a browser.

## Run it

```bash
node docs/research/sand-pet-lab/x3/test.mjs               # checks on the parts (seconds)
node docs/research/sand-pet-lab/x3/run.mjs                # everything (about twenty minutes), saved as it goes
node docs/research/sand-pet-lab/x3/run.mjs turning,spots  # only some arms
```
