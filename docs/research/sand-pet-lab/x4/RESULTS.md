# X4: healing (2026-12-24)

**Result: the two kept bodies heal very differently. Gray-Scott spots refill a wound completely by themselves. The
turning-law particles do not refill the wounded place at all, and with the cost of existing added, taking away a
quarter of the matter makes the whole world lose its bodies.** The trained arm of the protocol was not run.

## What was run

Each world is grown, then split into an untouched twin and wounded copies. The wound is the middle quarter of the
world. The measure is the matter in bodies inside the wound, against the twin at the same moment. Five seeds.

- **wiped** (fields): the body is removed in the wound and the ground left bare
- **scattered** (particles, agents): everything in the wound is thrown to random places; nothing is lost
- **removed** (particles, agents): everything in the wound is taken out of the world
- **none (sham):** a copy with no wound, to show how far two untouched copies drift apart by themselves
- **frozen:** one held frame with the same wound; the control that must not heal

## What came out

| Arm | Wound | In the wound after one sample | In the wound at the end (lowest to highest seed) | Bodies in the whole world, against the twin | Back to 0.8 of the twin in |
|---|---|---|---|---|---|
| frozen (control) | wiped | 0 | 0 (0 to 0) | 0.84 | never |
| spots | none (sham) | 1 | 1 (1 to 1) | 1 | at once |
| spots | wiped | 0.17 | 1.00 (0.88 to 1.14) | 0.96 | 1,280 steps, 5 of 5 |
| trail network | none (sham) | 1 | 1 (1 to 1) | 1 | at once |
| trail network | scattered | 0.26 | 0.92 (0.82 to 1.01) | one network | 255 steps, 4 of 4 |
| trail network | removed | 0.21 | 0.70 (0.46 to 0.91) | one network | 20 steps, 3 of 4 |
| turning law, no cost | none (sham) | 1 | 1 (1 to 1) | 1 | at once |
| turning law, no cost | scattered | 0.02 | 0.36 (0.30 to 0.47) | 0.93 | never |
| turning law, no cost | removed | 0.02 | 0.11 (0.03 to 0.23) | 0.70 | never |
| turning law, with cost | none (sham) | 1.01 | 1.41 (1.07 to 1.91) | 1.06 | at once |
| turning law, with cost | scattered | 0.01 | 0.61 (0.41 to 1.20) | 1.13 | 6,900 steps, 2 of 5 |
| turning law, with cost | removed | 0.03 | 0.02 (0 to 0.11) | 0.03 | never |

One trail run had no network in the wound to begin with and is left out (4 of 5 runs).

## Arm by arm

- **The control holds.** A frozen pattern with the same wound never heals, so the measure does not hand out recovery for nothing.
- **Spots heal completely**, in every seed, by dividing back into the bare ground: full again after about 1,300 steps.
- **The trail network heals when its matter is kept** (0.92), within a few hundred steps. With a quarter of its agents
  removed it bridges the wound within 20 steps, then thins to 0.70 as the smaller network settles.
- **Turning law, no cost: the place stays wounded.** After 12,000 steps the wound holds about a third of the twin's
  matter when scattered and a tenth when removed. The world as a whole does recover its number of bodies when matter
  is kept (0.93): the scattered particles form new bodies where they land. With matter removed, bodies are lost for
  good (0.70).
- **Turning law, with cost: removal empties the world.** Taking out the middle quarter leaves 0.03 of the twin's
  bodies, everywhere, not only in the wound. Followed step by step on one seed: 24 bodies before, then 16, 7, 3, 2, 1
  at each 1,200 steps, while the energy per particle went up, not down, and nobody was left limp. So it is not
  starvation.

## Why, as far as this run shows

- **The turning law has no transport.** A particle with no neighbours turns right round each step and stays where it
  is. Nothing carries matter back into an emptied place. (Read from the rule; not separately measured.)
- **The cost gives the world a tipping point.** Under the cost, bodies are worn down all the time (crowded particles
  run dry and drift off) and are rebuilt from the particles round them. With a quarter of the matter gone, rebuilding
  no longer keeps up, and the bodies go one after another. This is my reading of the step-by-step run; the erosion and
  rebuilding rates were not measured separately.
- **Spots and the trail network both have transport** (food that diffuses, agents that walk), and both heal.

## By the stop rule

The rule: ship trained weights only if the trained arm recovers more than the structural ones.

- **Spots:** structural healing is complete. A trained healer has nothing to add here.
- **Turning-law bodies:** structural healing fails. This is where a trained or designed repair would have to earn
  its place. Before training anything, the cheaper fix to try is transport: let free grains drift, so matter can
  flow back into a wound.
- **The trained arm (a small neural automaton trained offline with damage) was not run.** It needs gradient code
  written from scratch and hours of compute. It is a decision for the Founder.
- **The obstacle-and-noise selection arm was not run.** It needs a search over many candidate rules.

## What this means for the pet

- A body made of spots can be damaged and will mend without any extra rule.
- A body made of turning-law grains will not mend where it was hit. It needs grains that travel, or a keeper that
  returns lost matter.
- **With a cost of existing, never let the matter drop sharply.** A quarter lost at once ended every body in five of
  five worlds. Matter that is lost must come back (the games' rule: a guaranteed way back to the free pool), or the
  cost must ease when bodies are few.

## How far to trust it

- **The wound measure is noisy for the taxed world.** Its sham reads 1.07 to 1.91, because limp particles drift at
  random and two copies soon differ in what lies in the middle quarter. So "0.61 scattered" there is inside the
  sham's own spread and proves nothing either way. The whole-world body count is steadier (sham 0.97 to 1.14), and
  the collapse after removal (0.03) is far outside it.
- Five seeds, one world size, one wound size and place, one supply level (0.10), one set of tax numbers.
- Recovery was followed for 12,000 steps for particles. Slower refilling would be missed.
- "Removed" lowers the supply, so full recovery in the wound was never possible there; the whole-world column is the
  fair one for that wound.
- The trail network is written from memory of the published rule and leaves out its one-agent-per-cell rule.
- Timings are node on this machine with other runs going.

## Run it

```bash
node docs/research/sand-pet-lab/x4/test.mjs            # checks on the parts (seconds)
node docs/research/sand-pet-lab/x4/check-results.mjs   # the saved results against this page (instant)
node docs/research/sand-pet-lab/x4/run.mjs             # everything (about twenty minutes), saved as it goes
node docs/research/sand-pet-lab/x4/run.mjs spots,trail # only some arms
```
