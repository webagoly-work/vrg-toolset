# Sand pet: the lineage behind its evolution (2026-12-23)

Asked by the Founder: map the scientific fields whose milestones reached software, from the oldest game AI to the fruit fly
brain, so the digital entity can grow by switching on historically later techniques. This folder holds the map.
Earlier note: `../2026-12-22_sand-pet-parts.md` (parts and licences).

## Result

- **Four lineages, 318 dated rows:** game AI and movement (`A-game-ai.md`, 97), artificial life (`B-alife.md`, 107),
  neuroscience up to the fly connectome (`C-neuro.md`, 41), bodies, limbs, pets and lore (`D-bodies.md`, 73).
- **One ladder of 25 rungs** joins them in historical order (`ladder.json`, table below). The entity climbs it as it
  grows: seed, sigil, servitor, egregore.
- **Nearly every brain rung is cheap**, because it runs once per creature. The cost is in the grains: anything where each
  grain looks at its neighbours needs a shared grid field, never all pairs.
- **The fly brain fits a browser as a subset.** The best 10% is chosen by activity: run the full model offline for a
  behaviour and keep the neurons that fire.
- **The glass cube is found and a first environment is built.** See "The cube" below.

## How sure this is

Most rows rest on search excerpts, not full papers; each notes file marks every claim by how it was checked, and lists
what could not be verified. The technique descriptions are condensations. No cost was measured. Treat the ladder as a
design proposal.

## The entity, as the Founder described it (2026-12-23)

- **Home:** the glass cube with sand that turns to fluid, used as aquarium and terrarium.
- **Birth:** an ideoform, a small shining thought-form, is put in the cube; slow swirling or shaking brings it into being.
- **Base form:** the ideoform as focal point with grains gathered round it. With complexity the cluster sections into
  inner swarms, then organised inner parts.
- **Limbs:** always 3 to 9, multi-purpose, changing between hair-like filaments, feelers, sensory stalks, soft
  half-autonomous arms, walking limbs, flappers, silk-like strands and weightless trails.
- **Shape-shifting:** it becomes working versions of creatures (fish to swim, medusa to kick upward, bat to fly, spider to
  hang and lower itself). Between forms it bursts into a flock of its grains, pulses to a heartbeat and snaps together.
- **Fading, not death:** unattended, its forms grow less rational, then incorporeal (a white aurora-like drifting form),
  then its inner pull weakens and it falls apart into grains that join the sand.
- **Tiers:** ideoform or sigil, then servitor, then egregore: a tended collection of linked files, code and documents
  that can be sent to a work session.
- **Two versions:** a standalone pet, and one living inside Hex Mobile and Desktop, fed from the MindSpace: its
  complexity is the number of MindSpace things linked to it.

## The ladder

| # | Years | Field | Milestone | What it switches on | Cost |
|---|---|---|---|---|---|
| 1 | 1948 | cybernetics | Grey Walter's tortoises; Ashby's homeostat | The mote drifts to light and touch, backs off from walls; inner needs that re-wire it when out of bounds | negligible |
| 2 | 1952 | morphogenesis | Turing's reaction-diffusion | A skin pattern on the grains around the mote | low (grid field) |
| 3 | 1970 | cellular automata | Conway's Life, excitable media | Pulses and flicker travel through the cluster | very low |
| 4 | 1978-80 | game AI | Space Invaders patterns; Pac-Man's four ghost rules and mode clock | Idle dances; moods on a clock: sulk, pester, ambush, flee | negligible |
| 5 | 1984 | robotics | Braitenberg vehicles | Two crossed wires give 'fear' and 'love' of a stimulus | negligible |
| 6 | 1986 | robotics | Brooks' subsumption layers | Priorities: avoid beats seek, idle grooming | negligible |
| 7 | 1987 | artificial life | Reynolds' boids | The body becomes a flock: separate, align, cohere | medium: needs a grid field, not all pairs |
| 8 | 1911-2007 | neuroscience | Half-centre and coupled-oscillator pattern generators (Brown; Ijspeert's salamander) | A gait: limbs beat in rhythm, speed and turning are smooth | negligible |
| 9 | 1993-98 | game AI | State machines (Doom, Half-Life); senses with an awareness meter (Thief) | Named states; sees, hears, grows suspicious and calms | negligible |
| 10 | 1994 | graphics and artificial life | Tu and Terzopoulos' artificial fishes; Sims' evolved creatures | Swimming by muscle waves; bodies and controllers that can be bred | low for one body |
| 11 | 1996 | artificial life | Creatures: biochemistry, drives, genome | Hunger and reward chemicals; learning from a stroke or a scold | negligible |
| 12 | 1999 | game AI | Reynolds' steering behaviours | Seek, flee, arrive, wander, pursue, follow a path | negligible |
| 13 | 2000-05 | game AI | The Sims' needs and smart objects; Halo 2 behaviour trees | Chooses by need; composes all earlier skills | negligible |
| 14 | 2001-11 | animation | Verlet chains (Jakobsen), FABRIK reach (Aristidou) | The 3 to 9 limbs: one chain model, ten modes from hair to wing | low: only the limb skeletons are simulated |
| 15 | 2005-06 | physics animation | Shape matching and position-based dynamics (Mueller) | A body that holds a form, gives when poked, recovers; snap into the next form | medium |
| 16 | 2005-06 | game AI | Planning (F.E.A.R.), flow fields (continuum crowds) | Chains actions; all grains pour round obstacles | low, on replan only |
| 17 | 2008 | collective motion | Starling murmuration studies (Ballerini) | Dissolve into a flock between two forms, flash outward, re-form | medium |
| 18 | 2010-16 | artificial life | Physarum trails (Jones); Particle Life and primordial particles | Inner swarms: clusters, membranes and organelle-like regions inside the body | medium to high |
| 19 | 1995-2003 | neuroscience | Small recurrent nets (Beer); dopamine as prediction error (Schultz); Izhikevich spiking neurons | Short memory, habits, bursty and variable reactions | 0.5 to 2 ms |
| 20 | 2018-22 | physics and artificial life | MLS-MPM sand and water; Lenia, Flow Lenia, Particle Lenia | True sand and water physics; living sub-organisms that keep their mass | high |
| 21 | 2020 | artificial life | Neural cellular automata (Mordvintsev) | A learned shape that grows back after damage | medium; trained offline |
| 22 | 1986-2023 | connectomics | C. elegans (302 neurons), fly larva (3 016 neurons) | A complete small brain as a first whole-wiring rung | low |
| 23 | 2024 | connectomics | FlyWire adult brain; Shiu's whole-brain spiking model | 10% of the fly brain chosen by which neurons fire for feeding and grooming | 1 to 8 ms, estimate |
| 24 | 2024-26 | connectomics | Central complex, mushroom body, visual model; male CNS and BANC with the nerve cord | 25%, 50%, then 100%: heading, odour learning, sight, wiring-driven leg rhythm | WebGPU; full brain likely slower than real time |
| 25 | 2023- | language models | Generative agents | Speaks about and reflects on the things linked to it | not offline within a frame; templates stand in |

Tiers: rungs 1-2 seed, 3-7 sigil, 8-18 servitor, 19-25 egregore. Order follows history, not cost; a later rung may be
cheap and can be moved earlier where the story wants it.

## Findings that shape the build

- **Limbs:** one verlet chain per limb covers all ten modes; only the 3 to 9 skeleton chains are simulated and the grains
  follow them (`D-bodies.md`, "Limb modes").
- **Shape change:** every body is sampled to the same number of targets and paired in advance; a spring pulls each grain to
  its target. Lower the spring and raise the noise to dissolve; raise it with a stagger to snap (`D-bodies.md`).
- **Fading:** the same two dials run backwards over days. Research on pet neglect supports this: a declining pet reads as an
  accusation, so neglect should change state and never destroy.
- **Fly brain data:** FlyWire's data is reported as CC BY-NC 4.0 (terms not read at source). That allows a non-commercial app
  with attribution, not a paid one. The male CNS and BANC sets are reported as CC BY 4.0 and include the nerve cord.
  The existing `../konnektom-labor/` page uses FlyWire data and names no data licence: worth checking.
- **Walking needs more than the brain:** FlyWire has no nerve cord, so leg rhythm comes from the oscillator rung until
  nerve-cord wiring is added.
- **Do not copy:** the Nemesis system is patented (US 10926179); openc2e is LGPL; several particle demos have no licence.

## Lore, checked

- **Ideatic space (qntm, "Tombstone", SCP wiki, read 2026-12-23):** a person's idea appears there as "a complex of brilliant
  lights in the shape of a man", among a swarm of similar ones; the story ends with a single outbound photon. This is the
  visual base for the ideoform. The word "ideoform" itself was not found in the text read.
- **Not found:** small creatures that sit over people's eyes as proxies. The original chapters are no longer on qntm.org,
  and the 2025 book renames characters, so the book may differ from the wiki.
- **Chaos magic:** sigil (Spare, 1913), servitor (popularised by Carroll and Hine), egregore (older; Hugo 1859, Levi). That
  attention feeds a servitor and neglect lets it fade is in Hine's "Condensed Chaos" as read from a copy; the four-step tier
  list is community lore.
- The SCP wiki text is CC BY-SA 3.0; Harry Potter imagery is a visual reference only. Nothing is copied from either.

## The cube

- **Found:** the Founder's cube is **Homokkocka**, built by the Echo devline on 2026-12-19 in the `living-space3d`
  repository on the PC: branch `dn/echo`, four commits, no remote, never pushed. 32 768 grains on the GPU, real grain physics.
- **Not reachable from the cloud.** The request to the Tower for a copy of its files could not be sent from this session.
- **Built meanwhile:** a first environment, `Archive/files/homokkocka.html`
  (https://claude.ai/artifact/PdBZkHNQTw6buqFkkPnECN). One file, no library, WebGL2.
  - Sand to fluid and back, with the room each state takes set by two sliders. "Half and half": sand and fluid both take
    half the cube. "Aqua-Terra": fluid fills the cube, sand a third of it.
  - Tilt, stir, swirl, shake. Sand holds a slope; fluid sloshes.
  - An ideoform can be dropped in: swirling or shaking brings it into being and a tenth of the grains gather round it; left
    alone it fades and they fall back. The grain count never changes.
- **How it differs from Echo's:** the bed is a height map (one height per cell) with grains drawn inside it, not free
  grains. It cannot turn upside down (tilt stops at 55 degrees) and has no ball, cube or paddle. Echo's solver should
  replace the bed when its files arrive.
- **Checked:** headless Chromium, wide and phone widths, no page errors; the fill reads 50% and 33% as sand and 100% as
  fluid in Aqua-Terra. Frame rate on a real phone or GPU was not measured.
