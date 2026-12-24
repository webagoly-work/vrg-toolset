# Sand pet: development outline

Written 2026-12-23. A sideline: an offline, Tamagotchi-like entity made of grains, joining Raj (the particle gizmo) and
Living Space 3D's transforming sand. This outline says what exists, what comes next and in what order.

Sources: the parts catalogue `docs/research/2026-12-22_sand-pet-parts.md`, the lineage and ladder
`docs/research/2026-12-23_sand-pet-lineage/` (`README.md`, `ladder.json`), the working page `Archive/files/sand-pet.html`.

## 1. What it is

- **The entity:** an ideoform (a small shining thought-form) with grains gathered round it. It has 3 to 9 limbs, takes
  working creature forms, and changes between them by bursting into a flock and snapping together.
- **It never dies.** Unattended it fades: irrational forms, then a white vapour, then grains in the sand. A swirl wakes it.
- **It grows in four tiers:** seed, sigil, servitor, egregore, over 25 steps that follow the history of simulated life.
- **The container is optional.** The glass cube of sand and fluid is its home when present; the pet works without it.
- **Two versions:** a standalone pet, and one living inside Hex Mobile and Desktop, fed from the MindSpace.

## 2. State today

| Part | State | Where |
|---|---|---|
| Parts catalogue (57 outside parts, licences) | done | `docs/research/2026-12-22_sand-pet-parts.*` |
| Lineage research and the 25-step ladder | done | `docs/research/2026-12-23_sand-pet-lineage/` |
| Cube: sand and fluid, adjustable room, tilt, stir, swirl, shake | built, simplified bed | `Archive/files/homokkocka.html` |
| Body: seven forms, flock and snap between them | built | `Archive/files/sand-pet.html` |
| Limbs: one chain model, ten uses, every form | built | same |
| Life loop per home (water, sand, no cube) | built, scripted | same |
| Fading and waking | built; 14-day scale is a guess | same |
| Growth: 25 steps, four tiers, unlocks | built, first version | same |
| Inner swarms: clusters, membrane, firing net | built, first version | same |
| Echo's real grain solver (Homokkocka on the PC) | waiting on Tower | not reachable from the cloud |
| Body as a weighted invisible skeleton with free grains gathering round it (the Founder's direction, 2026-12-23) | built, first version | `SandPet/src/modules/skeleton.js`, `field.js` |
| Thought before action, idle gestures and reveries | built, first round | `SandPet/src/modules/mind.js` |
| Incorporeal forms (orb, amoeba, vapour, veil, twin, murmuration, obscurus) and the light-form of a creature | built, first version | `SandPet/src/modules/forms.js`, `skeleton.js` |
| Limb weight: joints with inertia, follow-through to the tip (from the Founder's traced reference strand) | built, first version; the reference video itself not seen | `SandPet/src/modules/chain.js`, `SandPet/reference/` |
| Head and spine as the moving core, body bends along it, banking and barrel roll | built, first version | `SandPet/src/modules/skeleton.js` |
| The bed's matter as a record of qualities; 18 consistencies | built, first version; map in `MATTER.md` | `SandPet/src/modules/matter.js` |
| The bed as real grains that roll on each other (position-based dynamics), the default; the flowing bed stays as the light choice | built, first version | `SandPet/src/modules/grains.js` |
| Skin over the environment's grains (smudge, blur, threshold, light; six settings) | built, first version | `SandPet/src/parts/40-gl.js` |
| Its heart drives the change of form (four beats, each stronger, then the snap); ideoform limbs take the use that fits the action | built, first version | `SandPet/src/modules/morph.js`, `limbs.js` `useFor` |
| Sources reformatted (Prettier, width 150) | done 2026-12-23 | |
| Page parts restructured into testable modules: `creature` (the whole entity, run headless), `bed`, `view`, `settings`, `say` | done 2026-12-23 | Parts hold only WebGL, DOM, input and storage; 22 new node tests |
| `creature` split: `day` (its plan and what overrides it), `move`, `manners` | done 2026-12-23 | 16 more node tests |
| The rest of `creature` split: `tend`, `develop`, `aware`, `body`; `creature` keeps the state and the order of a frame | done 2026-12-23 | 15 more node tests |
| A true fluid: in the fluid state the grains weigh how crowded they are and press or draw on each other (double density relaxation), with a switch | built, first version | `SandPet/src/modules/grains.js` `fluid` |
| The creature's shell: patches on some bones, more with growth from step 8; a set share of grains left free | built, first version | `SandPet/src/modules/plates.js` |
| Arms with a will of their own in the blob forms (octopus-like) | built, first version | `SandPet/src/modules/arms.js` |
| The manners of a jumping spider: looks in jerks, cocks its head, bobs, lifts and waves its front pair, watches a hand, starts back, crouches and pounces; every form has its own version (`MANNERS`: a fish darts and nips, a medusa drifts and reaches, a bat spreads its wings and swoops, a platelet ripples, the ideoform flickers and flits) | built, first version | `SandPet/src/modules/spider.js` |
| The anatomy page: Look (the hidden skeleton, side view), Draw (free-hand marks become nodes and lines; drawing style becomes its feel), Edit (move, grow, shrink, join, add, remove), the form "Mine" | built, first version | `SandPet/src/modules/anatomy.js`, `src/parts/75-anatomy.js` |
| Project split: modules, build, node tests, browser test | done | `SandPet/` |
| Needs (attention, rest, curiosity), care, mood, time away | built, first version | `SandPet/src/modules/needs.js`, `life.js` |
| Ladder behaviours (steps 1 to 25 as real code) | not started | |
| Memory beyond a short diary, sound, save as text | not started | |
| Plugin for Data Vault, Hex embedding, MindSpace feeding | not started | |
| Fly brain steps | not started | |

Everything so far was checked in a headless browser with software rendering only. Nothing has run on a real phone.

## 3. Shape of the code

Today the pet is one HTML file. Before it grows further it is split into modules with stable seams, in the manner of the
Jegyzetek module catalogue: a core, swappable parts, and profiles that pick parts.

| Module | Holds | Depends on |
|---|---|---|
| `core` | clock, life record, growth level, fade, event bus | nothing |
| `grains` | grain state, spring-to-target solver, shed and wake | core |
| `forms` | body shapes, the registry of forms | grains |
| `limbs` | the chain model, the ten uses, per-form limb roles | grains |
| `swarms` | inner clusters, membrane, firing net | grains |
| `mind` | the behaviour ladder: one file per step | core |
| `home` | none, the cube, later Echo's solver | core |
| `render` | WebGL2 drawing; a 2D canvas fallback | grains, home |
| `senses` | touch, tilt, shake, time away; later camera or sound if asked | core |
| `voice` | sound (ZzFX) | core |
| `save` | life file `{format, version}`, text capsule | core |
| `feed` | MindSpace links (embedded version only) | core |

Profiles: **Simple** (core, grains, forms, limbs, render), **Alive** (adds swarms, mind, home, voice, save), **Lab**
(adds every ladder step, the fly brain, debug views).

Rules kept from the repositories: plain ES modules, no dependencies, a build that makes one offline file, tests with plain
`node`, every file format opening with `{ format, version }`, copied third-party code carrying its notice.

## 4. Phases

Each phase ends with something that runs and can be judged by looking at it.

### Phase 0: foundations (done)
Research, the cube, the body, limbs, first growth and swarms.

### Phase 1: make it a project
1. Give it a home folder in vrg-toolset (proposal: `SandPet/`), split the page into the modules above, add the build.
2. Tests in plain node: growth table, unlocks, limb easing, life file round trip, fade clock.
3. A browser test that opens every form at every tier and fails on a page error.
4. Registry entries (`launcher/vrg-menu.json`, `launcher/vrg-catalog.json`) once the Founder agrees it is a tool.
5. Run on a real phone; set grain counts per device from a measured frame time.

### Phase 2: the body, finished
1. **Forms:** better tail fan, platelet floats, a ground walker distinct from the spider, a second flyer. A form becomes
   a data record (body volumes plus limb roles) so new ones need no code.
2. **Transitions with intent:** the run-up before a change (charge, dash, jump), chosen by where it is going.
3. **Limb uses as behaviour:** a limb picks its use from what it is doing (reach, sense, push, hang), limb by limb.
4. **Incorporeal look:** the vapour as a drifting ribbon with a soft trail; the obscurial-like unstable form for distress.
5. **Membrane:** an actual border that holds grains in, weakens with fading and lets them leak.
6. **Collision with the home:** the body pushes sand and fluid aside and leaves a wake.

### Phase 3: a life
1. **Needs** (three to start: attention, rest, curiosity) with slow drift; they pick what it does next.
2. **Care:** stroke, feed (drop a grain cluster), play (swirl games), rest. Care moves needs and growth.
3. **Time away:** on return it works out what happened while closed (slept, faded, grew), without guilt messages.
4. **Memory:** a short diary of events that shapes preferences (a favourite corner, a favourite form).
5. **Fade tuning:** the real scale, what is kept after dissolving, how it is called back.
6. **Sound:** small synthesised voices per form and mood.
7. **Save:** the life file and a text capsule that can be shared.

### Phase 4: the ladder as real behaviour
The growth step stops being only a look. Each step switches on its technique from `ladder.json`.

| Tier | Steps | Built as |
|---|---|---|
| Seed | 1 to 2 | light and touch seeking, a homeostat for needs, a reaction-diffusion skin |
| Sigil | 3 to 7 | cellular-automaton pulses, pattern dances, a mood clock, crossed-wire fear and love, layered priorities, flocking |
| Servitor | 8 to 18 | gait oscillators, state machine, senses with an awareness meter, muscle-wave swimming, biochemistry, steering, needs with smart objects, behaviour tree, limb chains (done), shape matching, planning, flow fields, murmuration, inner swarms by Particle Life or Physarum |
| Egregore | 19 to 25 | small recurrent net, reward learning, spiking neurons, Lenia-like organs, regrowth, a whole small brain, then the fly brain in portions |

Order inside the tier follows what the pet needs, not strict history: steering and the state machine first, since every
later step builds on them. Each step is a module with a test and can be switched off in a profile.

### Phase 5: the inside

Field models for the inside and the home (the Founder's picks from VisualPDE, 2026-12-23) are mapped to slots in
`docs/sand-pet/FIELDS.md`: first a small reaction-diffusion grid (`fields` module) for the shell's pattern and the inner
swarms' signals, then chemotaxis for how grains gather, then a stream-function fluid for the cube. The first is built (2026-12-23): the shell's patches follow a
pattern of spots or stripes that each creature grows for itself.
1. **Swarms with real rules:** attraction and repulsion between cluster types (Particle Life) on a shared grid, so
   organelle-like structure forms by itself.
2. **Metabolism:** a small chemistry that turns care into energy and energy into growth; visible as flow between swarms.
3. **Circuits:** the firing net becomes the same network that drives behaviour, so what lights up inside is what it is doing.
4. **Living code snippets:** at egregore level, small glyph fragments appear inside organs, drawn from its linked items.

### Phase 6: the home

More grains (2026-12-23): `docs/sand-pet/PARTICLES.md` has the measurements, what was done (grains at rest sleep; each
ball drawn as many fine grains) and the order from here: one engine contract, then Echo's GPU solver as an engine (its
files are now on branch `dn/echo-homokkocka`, under `SandPet/ref/homokkocka/`), then a cell rule shared with the ESP plan.
The hardware plan for a first physical pet is on branch `claude/grain-sand-pet-hardware-2fwpg1`,
`docs/sand-pet/hardware/PLAN.md` (written by the planning session Tower started).
Done 2026-12-24: the cube and the creature are two worlds with one exchange, shown three ways (together, the cube alone, the
creature alone); one engine contract; Echo's solver on the graphics card is the engine `gpu` (`SandPet/README.md`,
"Two worlds, one exchange, three views").
Also done 2026-12-24: one pool. The creature's grains are the bed's grains (`SandPet/README.md`, "One pool").
1. ~~Swap in Echo's grain solver when its files arrive~~ done; the processor's grains and the height-map bed stay as the lighter engines.
2. Objects in the cube (ball, cube, paddle) as toys; the entity uses them.
3. Other homes as modules: open air, a jar, the desktop itself.

### Phase 7: embedded in Hex, fed by the MindSpace
1. **Feeding:** the ideoform starts from one MindSpace item; each linked item adds to its complexity. Growth step =
   a function of the count and variety of linked items.
2. **Inner swarms map to the links:** one swarm per group of linked items; its size is the group's size.
3. **Live presence:** it lives in the running app (a corner, a panel, the MindSpace canvas) and reacts to work events
   through the hook bus.
4. **Egregore hand-over:** a tended collection can be packed (the linked files, code and notes with a brief) and sent to
   a work session. This needs a written contract and the Founder's decision on what may leave the device.
5. **Data Vault:** the standalone pet as a reviewed `widget@1` plugin with `storage: own`.

### Phase 8: the fly brain
1. Offline: run the full model per behaviour and keep the neurons that fire (the 10% subset); pack it small.
2. In the pet: 10%, then 25%, 50%, 100% as egregore steps; WebGPU where present.
3. Leg rhythm stays with the oscillators until nerve-cord wiring (male CNS or BANC) is added.
4. Settle the data licence first: FlyWire is reported as non-commercial only.

## 5. Open decisions for the Founder

1. Fade length (suggested 14 days) and what survives dissolving (suggested: level and memories).
2. How growth is earned in the standalone pet: time attended, care actions, or both (now: a step a day plus strokes).
3. Whether the Growth step slider stays in the final pet or only in the Lab profile.
4. The project's folder and name in vrg-toolset; whether it enters the START registry.
5. Phone first (suggested) or desktop first.
6. Whether non-commercial fly brain data is acceptable.
7. What an egregore hand-over may contain.

## 6. Risks

- **Speed on phones:** unmeasured. Mitigation: grain count by device, the solver moved to the GPU if needed.
- **Echo's solver may not arrive or may not fit:** the height-map bed stays as a working fallback.
- **Scope:** the ladder is 25 modules. Mitigation: profiles; each step ships alone.
- **Licences:** seven outside parts have no clear licence; openc2e is LGPL; the Nemesis system is patented. Read, do not copy.
- **Lore:** the "over the eyes" creatures were not found in any text reached; the Founder's description is the source.

## 7. Suggested next three steps

Done on 2026-12-23: Phase 1 items 1 to 3 (`SandPet/`), and Phase 3 items 1 to 3 in a first version.

1. Phase 4, seed and sigil steps (1 to 7) as real behaviour.
2. Phase 1, item 5: a real phone, and grain counts from a measured frame time.
3. Phase 3, items 4 to 7: memory that shapes preferences, fade tuning, sound, the text capsule.
