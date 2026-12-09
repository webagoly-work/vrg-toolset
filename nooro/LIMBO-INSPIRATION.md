# Nooro: what to take from Limbo (investigation, 2026-12-09)

The Founder asked for a study of Limbo, the chaos plane of Dungeons & Dragons, and of which of its aspects Nooro
could take on. The lore is gathered, with sources, in the compendium page
https://claude.ai/artifact/GBtbowh4dKXVxvk6A1Ks3L (archived in `Archive/`).
This file is the second half: **ideas, not borrowings.** Nooro takes no names, creatures, peoples, places or rules
from D&D (no gith, no slaadi, no anarchs, no Spawning Stone). What carries over is the *physics of the idea*:
matter that holds a shape only while a mind holds it. That is very close to what Nooro already is, a world of
thought made of sand, and to the creation engine's core word, **will** (`CREATION-ENGINE.md`).

## Why Limbo fits

Limbo answers a question the creation engine leaves open: *what does the sand do when nobody wills it?* Limbo's
answer is that it churns and forgets. Nooro's sand today simply lies still. If unattended sand slowly loses form,
then attention, will and agreement become things the traveller can feel, spend and earn.

## Candidate mechanics

Each is original to Nooro. Scored for fit (with the existing ideas and laws) and cost (WebGL sketch, then Unreal).

| # | Mechanic | The Limbo seed | In Nooro | Ties to | Fit | Cost |
|---|----------|----------------|----------|---------|-----|------|
| 1 | **The held circle** | a sphere of order around a thinking creature, its size set by the mind | A soft circle around the traveller where the sand is calm and answers gestures; outside it the sand drifts. Its radius grows with steady attention (slow walk, a held gaze, a clean stroke) and shrinks with haste or distraction | creation engine (stroke quality), Attended Garden, dream strain | high | low: one radius uniform, a drift field outside it |
| 2 | **What no one holds, sifts back** | matter made outside a safe zone lasts hours; work holds only while attended | Things the traveller makes fade unless something keeps them: a hearth nearby, others' belief (pillars), or being revisited. Forgotten creations sift back into dunes through the sandfall stream | Sandfall, Hearths, 25% rule (decay wanders) | high | low: a per-creation "held" value that decays |
| 3 | **Held without thinking** | trained shapers keep their work with no effort, which is how cities stand | A gesture repeated often becomes *habit*: what it makes no longer fades. The Journal marks a recipe as settled. Practice, not power, makes things last | Journal recipes, the Keepers | high | low |
| 4 | **Ground many agree on** | few gods build there; near a god's tower only the god may change the ground | Where many minds agree (old, believed pillars), the traveller's will has no grip: the sand there is fixed, and gestures slide off it. Consensus is terrain you cannot reshape alone | Access Point pillars, Ascension | high | medium: per-region "consensus" mask |
| 5 | **Materials that turn into one another** | a soup of fire, water, earth and air in which each turns into the next | Nooro's own materials as the creation engine's elements: sand, wet sand (the Shore), glass (Fulgurite), salt (grief), ash (burnt thought). Combining a gesture with a material transmutes it: ash + a rising line = new growth, salt + a ring = a preserved memory | Doodle-God combination table, Strata, Ashfields, Salt | high | medium: data table of materials × gestures |
| 6 | **Currents from a source** | currents flow away from the creatures' birthplace; follow them upstream to find it | Fresh ideas drift away from where they were born as faint chroma currents. Following a current upstream leads to its origin: a question well that was just answered, or the Shore | Question wells, the Shore, chroma sand | medium | medium: flow field + grain trails |
| 7 | **Order breeds its own opposite** | an engine built to order the chaos spawned its wildest creatures, as an immune response | Over-shaping one region (too many held circles, too much control) makes the sand push back: loose, restless forms rise there, shifting what was fixed. Total control is not possible; the 25% rule becomes a law of the world | the Fifth (as a cousin, not a cause), the 25% rule | medium | medium |
| 8 | **Down is where you decide** | gravity chosen by each creature; walking up walls | In free flight (F), the traveller can choose a new *down* and stand on a pillar's face or a whale's back. A dreamlike move, cheap to try | traveller, free flight | medium | low in WebGL, medium in UE |
| 9 | **An unheld arrival** | arriving unprepared: an air pocket, or buried, or burned | Entering the dream (or a time eddy) drops the traveller somewhere unheld; the first seconds are churn until the held circle forms | the dream, time eddies | low | low |

## Recommendation

Take **1, 2 and 3 together** as one law, the next Codex entry: *sand keeps a shape only while something holds it:
attention, habit, or agreement.* It gives the creation engine its missing counterweight (creation costs attention,
and lasts only if earned), it explains Sandfall and the Keepers from one rule, and it is cheap to sketch in the v9
page: a held-circle radius, a per-creation hold value, and a settled flag per Journal recipe.

Then **4** (consensus ground) when the Access Point pillars are built (Unreal phase P2), and **5** (materials as
elements) when the creation engine's combination table is drafted. **7** waits for the "will" session: it decides
how much the world may resist the traveller.

## Open questions for the Founder

- Should unattended sand *drift* (Limbo-like churn, a visible effect) or only *forget* (slow loss of form)?
  Churn is more striking; forgetting is calmer and closer to Nooro's mood so far.
- Does the held circle show (a faint ring, grains stilling at its edge) or is it only felt?
- Is consensus ground (4) a limit on the traveller, or a reward: places that hold whatever you make there?

## Not taken

The peoples and creatures (gith, slaadi and their colour ranks and lords), the named places (Spawning Stone,
Shra'kt'lor, Xaos), the gods, the planes and their names, and the game rules (checks and DCs). None of these
appear in Nooro; anything that could read as one of them is redesigned.
