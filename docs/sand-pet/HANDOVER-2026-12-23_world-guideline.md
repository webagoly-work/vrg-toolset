# Hand-over to the Sand pet build session: the world guideline (2026-12-23)

From the companion session (branch `claude/sand-pet-companion`). For the Founder to pass on. Nothing under `SandPet/`
was touched; every point below is a proposal until the Founder says otherwise.

**The source:** `docs/research/reports/Digital world experiment guideline.md` (34 design forks, each with several
published solutions; an eleven-experiment protocol X0 to X10). Notes behind it:
`docs/research/research_notes/Digital world experiment guideline/`.

**How far to trust it:** no paper was read end to end, many 2026 items are unreviewed preprints, no repository licence
file was opened, and nothing was measured on a phone. The report marks how each source was read.

## Points that touch the build

| # | Where in the build | What the research says | Proposed change |
|---|---|---|---|
| 1 | Phase 8, the fly brain; outline decision 6 | No validated whole-brain-in-a-body fly exists. What has support is a small circuit taken from connectome data that reproduces one behaviour (a three-neuron walking rhythm per leg). FlyWire's page states CC BY-NC; the male CNS and BANC pages state CC BY. | Read the last rung as "a reduced circuit per behaviour, extracted offline, shipped as a small table". The licence texts were read on 2026-12-23 (`docs/sand-pet/LICENCES-fly-brain.md`): personal use is allowed for all three; shared copies need a credit line, and FlyWire-derived data must stay free of charge. Use male CNS or BANC if it could ever be sold. |
| 2 | `fields` module (planned), `grains.js`, `field.js` | Conservation built into the update rule makes lasting bodies common and removes the need for a reaper. A counter-style budget is the fallback. | Keep the grain count conserved. Check that shedding and condensing in `field.js` balance. Give the fields grid a mass-conserving option from the start. |
| 3 | `fields` module tests | Some published structures exist only under a synchronous tick and vanish when cells update in random order. | Test each field pattern under synchronous and random-order update. Build nothing on a pattern that survives only the first. |
| 4 | Phase 4, the ladder as behaviour | Deep blocks appeared only when every simpler level was itself rewarded, and when dead structure gave its space back. | Each ladder step reads and writes one shared record (the `matter` pattern). Each step has its own small reward. Each has a way to be cleared. |
| 5 | Before Phase 4 | Without instruments a stalled world looks the same as a working one. | Add a small measuring module first (experiment X0): activity against a shadow run, a compression score with a noise control, reuse counters. Tested in plain node. |
| 6 | Needs (`needs.js`, `tend.js`) | A budget is what makes combinations viable or not. | Keep the budget inside the lab world's mechanisms. The rule "needs never punish" stays as it is for the pet the user sees. (The report's inference, no source.) |
| 7 | Inner swarms (ladder step 18, Particle Life) | Three ways hold a particle body together: a force matrix, one density-dependent turning law that also grows and divides, and reinforced trails. | Start with the force matrix as planned. Try the turning law beside it (experiment X3). |
| 8 | Phase 5 item 4, living code snippets | Running recombined code safely is solved engineering: a tiny instruction set of our own, a fuel count per step, no host calls, deterministic. | Snippets run only in such a sandbox, never as real code. Fuel can double as the energy budget. |
| 9 | Phase 7, MindSpace feeding | No published system was found whose organisms feed on a real body of notes and code (a short search). Decay plus a budget is the cheap first selector. | Treat this phase as new ground. Items enter as copies, never the originals. Try decay first (experiment X9). |

## One correction to carry into the outline

The companion's first answer said designed composition has no wall. The research disagrees: designed systems also stall,
at whatever was fixed in advance (the need list, the encoding, the judge). On a phone the open need list has one
affordable source: the person tending the pet, as selector of what is interesting.
