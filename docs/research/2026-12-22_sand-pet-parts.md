# Sand pet: parts for an offline Tamagotchi-like creation (2026-12-22)

Research for the sideline that joins the particle gizmo (**Raj**, MindSpace) with the transforming sand of **Living Space 3D**.
It lists what can be put together, under which licence, and where each part plugs in. The same list as data:
`2026-12-22_sand-pet-parts.json`. Nothing is built yet.

## Result

- **We own most of the hard parts:** the sand that turns to water and back, the swarm behaviours, the creature
  parts, the save capsule, gestures and three mini-games.
- **Two gaps need outside help:** a pet core (needs, time away, memories) and sound. Best fits are
  `ClemPera/tamagochi` and ZzFX, both MIT.
- **Of 57 outside parts, 43 may be used** with their notice, 7 are read-only, and 7 have no clear licence.
- **Recommendation:** WebGL2, one offline HTML file, about 14 000 grains. WebGPU sand and a language model stay optional.

## The idea: the pet is the sand

At rest it lies as dunes in the cube. Its mood is a swarm behaviour from Raj (duck, fish, bee, orbit, fog and so on).
When it changes mood or grows, it melts to water and forms again. Body and mood stay separate modules, so either can be swapped.

## How it stays configurable

"Future Vaults Notetaking application" was read as two of our own things: the module and profile catalogue of VRG Jegyzetek
(`Notes/catalog/noteskit.json`) and the "stable seams, swappable organs" rule of Vault Futures. So there are twelve
slots, each with one seam, and a profile only says which slots are on.

| Profile | Slots on | For |
|---|---|---|
| Simple | body, box, mood, life, touch, save, look | A cube on the desk: three moods, three needs |
| Alive (suggested default) | Simple + mind, sound, words, games | The full pet |
| Lab | all | Open sliders and experimental organs |

## The slots and their parts

"Use" = the licence allows copying with its notice. "Study" = copyleft or non-commercial, read only. "Ask" = no clear
licence, so ideas only or ask the author.

### Body: grains and target shapes

- **Seam:** shape(i) -> position; phase 0..1; mass kept
- **Ours:** Living Space 3D src/creator/sandsea.js (Homoktenger)
- **Light default:** Homoktenger shader, 14 000 grains

| Part | Licence | Bucket | What it gives |
|---|---|---|---|
| [mrdoob/three.js](https://github.com/mrdoob/three.js) 0.188.0 | MIT | use | Renderer; MeshSurfaceSampler turns any mesh into grain targets; GPUComputationRenderer keeps grain state on the GPU |
| [av/safe-sand](https://github.com/av/safe-sand) e27bafa | none found | ask | Closest technically: WebGL2 sand, 100k-460k grains by its own account, tilt, grain sound, quality steps |
| [SamG-Coder/grain-cuda-sand](https://github.com/SamG-Coder/grain-cuda-sand) 8c8348b | MIT | use | 131k grains with contact physics in WebGPU |
| [morganpage/aicraft-pixel-engine](https://github.com/morganpage/aicraft-pixel-engine) 2c0bc73 | MIT | use | Deterministic 2D sand engine, 23 materials, growth and heat, no dependencies |
| [PeytonNowlin/grainfall](https://github.com/PeytonNowlin/grainfall) | MIT | use | Falling-sand reference |
| [MaxBittker/sandspiel](https://github.com/MaxBittker/sandspiel) | MIT | use | Falling-sand with many living materials (Rust/WASM) |
| [DeckardGer/Powder-Sim](https://github.com/DeckardGer/Powder-Sim) | MIT | use | GPU powder reference |
| [danielfvm/VoxelWorld](https://github.com/danielfvm/VoxelWorld) | GPL-3.0 | study | 3D falling-sand rules |
| [ericleong/sand.js](https://github.com/ericleong/sand.js) | GPL-3.0 | study | WebGL falling sand |
| [chrismaldona2/tsl-morphing-particles](https://github.com/chrismaldona2/tsl-morphing-particles) | none found | ask | Morphing between shapes in TSL |
| [niccolofanton/particles-shaders](https://github.com/niccolofanton/particles-shaders) | none found | ask | Particle shape transitions |
| [dgreenheck/webgpu-galaxy](https://github.com/dgreenheck/webgpu-galaxy) | MIT | use | WebGPU particle structure to learn from |

### Box: glass, floor, light, tilt

- **Seam:** walls, gravity vector, pointer hit
- **Ours:** Living Space 3D plugins/_arena.js (see-through walls, edge box)
- **Light default:** Fresnel faces and edges, no real transmission

| Part | Licence | Bucket | What it gives |
|---|---|---|---|
| [willwaltz/globes](https://github.com/willwaltz/globes) 93c3b81 | MIT | use | Glass globe with water, sand and fish; best visual reference; WebGPU, developed on a top-end card |
| [winchxyz/aetherflow](https://github.com/winchxyz/aetherflow) 216b89e | MIT | use | Fluid in glass, one file, WebGPU |
| [mauupa0/flow-mpm-fluid](https://github.com/mauupa0/flow-mpm-fluid) 9bbb9fd | MIT | use | Tilt-driven fluid |
| [matsuoka-601/WebGPU-Ocean](https://github.com/matsuoka-601/WebGPU-Ocean) | MIT | use | MLS-MPM fluid in a box |
| [holtsetio/flow](https://github.com/holtsetio/flow) 5bdbacc | MIT | use | MLS-MPM in three.js |
| [APS4087/spill](https://github.com/APS4087/spill) | none found | ask | Tilt fluid |

### Movement and mood

- **Seam:** rules table in -> force per grain or flock out
- **Ours:** Otletter/mindspace/gizmos/raj.js (8 behaviours, RULES table)
- **Light default:** Raj, moved from 2D to 3D

| Part | Licence | Bucket | What it gives |
|---|---|---|---|
| [hunar4321/particle-life](https://github.com/hunar4321/particle-life) | MIT | use | Attraction rules that make lifelike clusters |
| [cazala/party](https://github.com/cazala/party) | MIT | use | Particle engine with modular forces |
| [Chakazul/Lenia](https://github.com/Chakazul/Lenia) | MIT | use | Smooth artificial creatures; a possible second kind of body |
| [AtsuyaTsuchida/lenia-webgl](https://github.com/AtsuyaTsuchida/lenia-webgl) | MIT | use | Lenia in one WebGL2 file |
| [google-research/self-organising-systems](https://github.com/google-research/self-organising-systems) | Apache-2.0 | use | Shapes that grow back after damage: the pet heals when poked |
| [SakanaAI/digital-ecosystem](https://github.com/SakanaAI/digital-ecosystem) | Apache-2.0 | use | Competing neural automata |
| [cazala/automata](https://github.com/cazala/automata) | MIT | use | Neural automata playground |

### Needs, time, growth

- **Seam:** tick(minutes), events, serialize
- **Ours:** Living Space 3D sim.js (energy, age), parts.js (12 body parts)
- **Light default:** Three needs, catch-up when reopened

| Part | Licence | Bucket | What it gives |
|---|---|---|---|
| [ClemPera/tamagochi](https://github.com/ClemPera/tamagochi) 7a5e6f8 | MIT | use | Best pet core: engine.js holds needs, moods, memories and catch-up capped at 12 h; no dependencies |
| [Tech-aficionado/Tamagochi---Open-Source-Game](https://github.com/Tech-aficionado/Tamagochi---Open-Source-Game) | MIT | use | 3D pet in React; ideas for rooms and care |
| [sion-rgb/picopals-8bit](https://github.com/sion-rgb/picopals-8bit) | MIT | use | Save migration, checksum and snapshots |
| [plateaukao/tamagochi](https://github.com/plateaukao/tamagochi) 74c7a45 | MIT in README only | ask | Single-file classic clone |
| [autosam/Tamaweb](https://github.com/autosam/Tamaweb) 90ae3a7 | CC BY-NC-SA 4.0 | study | Largest open web pet; its mod packages are worth reading |
| [dammafra/dammagotchi](https://github.com/dammafra/dammagotchi) | AGPL-3.0 | study | 3D classic pet |
| [jcrona/tamalib](https://github.com/jcrona/tamalib) | GPL-2.0 | study | Emulates the original; needs Bandai's ROM |
| [Adrianotiger/desktopPet](https://github.com/Adrianotiger/desktopPet) | MIT | use | Pets described in a data file; a desktop-pet mode |
| [LorisYounger/VPet](https://github.com/LorisYounger/VPet) | not verified | ask | Desktop pet with a mod system |

### Choice and personality

- **Seam:** needs + senses -> chosen action
- **Ours:** Raj's transition table
- **Light default:** Utility scores over the table

| Part | Licence | Bucket | What it gives |
|---|---|---|---|
| [13luck/utility-ai-behavior](https://github.com/13luck/utility-ai-behavior) 0.4.2 | MIT | use | Tiny utility AI, no dependencies |
| [nikkorn/mistreevous](https://github.com/nikkorn/mistreevous) 4.3.1 | MIT | use | Behaviour trees in a readable text form |
| [behavior3/behavior3js](https://github.com/behavior3/behavior3js) | MIT | use | Behaviour trees |
| [statelyai/xstate](https://github.com/statelyai/xstate) 5.33.5 | MIT | use | State machines; heavy for this |
| [matthewp/robot](https://github.com/matthewp/robot) 1.4.0 | BSD-2-Clause | use | Very small state machine (robot3) |
| [hthetiot/norm-caos](https://github.com/hthetiot/norm-caos) ffe2843 | MIT in README only | ask | Creatures-like biochemistry in the browser |
| [openc2e/openc2e](https://github.com/openc2e/openc2e) | LGPL-2.1 | study | Creatures engine: drives, chemicals, genome |

### Touch and teaching

- **Seam:** gesture or motion -> named event
- **Ours:** nooro/creation ($P gestures, 7 strokes)
- **Light default:** Tap, stroke, shake

No outside part needed.

### Sound

- **Seam:** named event -> sound
- **Ours:** data-vault plugins/console-sound
- **Light default:** ZzFX

| Part | Licence | Bucket | What it gives |
|---|---|---|---|
| [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX) 1.4.0 | MIT | use | Tiny synthesiser |
| [chr15m/jsfxr](https://github.com/chr15m/jsfxr) | Unlicense | use | Retro sound maker |
| [@simpllyf/ditty](https://www.npmjs.com/package/@simpllyf/ditty) 0.6.0 | MIT | use | Generated background music |
| [cportka/8bit-sfx](https://github.com/cportka/8bit-sfx) 8b748cc | MIT | use | Retro effects |
| [Acedio/animalese.js](https://github.com/Acedio/animalese.js) 6f18a90 | MIT code, CC BY 4.0 voice | use | Babble voice; the voice file needs a credit |

### Words

- **Seam:** state -> short text
- **Ours:** nooro/creation lexicon and generator
- **Light default:** Tracery grammar

| Part | Licence | Bucket | What it gives |
|---|---|---|---|
| [galaxykate/tracery](https://github.com/galaxykate/tracery) | Apache-2.0 | use | Grammar-made sentences; npm tracery-grammar 2.8.4 is ISC |
| [huggingface/transformers.js](https://github.com/huggingface/transformers.js) 4.3.2 | Apache-2.0 | use | Runs a small model on the device; model weights have their own licences |
| [ngxson/wllama](https://github.com/ngxson/wllama) 4.1.0 | MIT | use | Small models on the CPU |
| [mlc-ai/web-llm](https://github.com/mlc-ai/web-llm) | Apache-2.0 | use | Small models on WebGPU |

### Mini-games

- **Seam:** start(ctx) -> result event
- **Ours:** Living Space 3D plugins (cellball, herding, timetrial)
- **Light default:** One: gather the grains

No outside part needed.

### Save and share

- **Seam:** {format, version} JSON; text capsule
- **Ours:** Living Space 3D capsule.js, data-vault plugins/capsule-codec
- **Light default:** IndexedDB plus capsule export

| Part | Licence | Bucket | What it gives |
|---|---|---|---|
| [jakearchibald/idb-keyval](https://github.com/jakearchibald/idb-keyval) 6.3.0 | Apache-2.0 | use | Small IndexedDB store |

### Look

- **Seam:** design tokens
- **Ours:** MindSpace themes, Oltony Hex
- **Light default:** One theme

| Part | Licence | Bucket | What it gives |
|---|---|---|---|
| [georgealways/lil-gui](https://github.com/georgealways/lil-gui) 0.21.0 | MIT | use | Settings panel for the lab profile |
| [cocopon/tweakpane](https://github.com/cocopon/tweakpane) 4.0.5 | MIT | use | Settings panel, richer |

### Optional organs

- **Seam:** same seams, off by default
- **Ours:** docs/research/flip-spike, CYD boards
- **Light default:** Off

| Part | Licence | Bucket | What it gives |
|---|---|---|---|
| [jwagner/simplex-noise.js](https://github.com/jwagner/simplex-noise.js) 4.0.3 | MIT | use | Noise for dunes and drift |
| [ondras/rot.js](https://github.com/ondras/rot.js) 2.2.1 | BSD-3-Clause | use | Seeded random, paths, field of view |
| [cifertech/TamaFi](https://github.com/cifertech/TamaFi) 91aab7d | MIT | use | Pet on an ESP32-S3 with a 240x240 screen |
| [Kharn27/Espgotchi](https://github.com/Kharn27/Espgotchi) | MIT over GPL TamaLIB | study | Pet on a CYD board; needs the ROM |

## What the research says about attachment

- Room for imagination helps: the Moflin robot is deliberately no known animal, and abstract looks leave more to the owner.
- Reactions should be mostly predictable, not fully. Personality should show slowly, over weeks.
- Being cared for bonds people, but too much demand turns into a chore and guilt. So: few needs, and a cap on what
  happens while the app is closed.
- Bad moods should pass quickly.

Sources: [bonding with pet robots, 2022](https://link.springer.com/article/10.1007/s12144-022-03792-7) ·
[MojiKit, CHI 2026](https://dl.acm.org/doi/full/10.1145/3772318.3790830) ·
[voxel pets](https://dl.acm.org/doi/fullHtml/10.1145/3629606.3629626) ·
[Peridot, CHI EA 2025](https://dl.acm.org/doi/full/10.1145/3706599.3719751) ·
[SnuggleBot](http://hci.cs.umanitoba.ca/assets/publication_files/2024-danika-snugglebot.pdf) ·
[Moflin interview](https://tech.axell.co.jp/interview/ai-pets_moflin) ·
[Creatures, 1996](https://sussex.ac.uk/informatics/cogslib/reports/csrp/csrp434.pdf)

## Technical traps

- **Real glass hides our sand.** three.js `transmission` re-renders only opaque objects, and our grains are transparent
  points. Use fresnel faces with bright edges, as the arena walls do
  ([source](https://paprika3d.com/docs/guides/threejs-glass-transmission.md)).
- **Raj is 2D and tied to the MindSpace page.** It must be separated from the page and given a third axis.
- **Living Space 3D loads three.js from a CDN.** Offline, it must be built into the file.
- **`file://` breaks ES modules and may lose saves.** Ship one built HTML and always offer the capsule export.
- **The creature simulation needs tuning.** In an empty default world, no creature was left after 100 simulated seconds.
- **A language model is large:** about 112 MB for SmolLM2-135M and 260 MB for the 360M version
  ([source](https://localmodel.run/browser/task/text-generation)).

## Smallest first build

Glass cube, Homoktenger grains, three Raj moods in 3D (fish, bee, fog), three needs, tap / stroke / shake, capsule save.

## What was and was not checked

- **Checked:** licences, read from the repository's licence file or npm metadata, except where the JSON's `evidence` says
  otherwise. Our own modules were run in Node: creature simulation, sand phases, and a capsule save and load.
- **Not checked:** no outside code was run, and no speed was measured on a phone or on the Founder's PC.
- **Not found:** the glass cube with transforming sand as one finished piece. The published Living Space 3D (2026-12-19),
  its archived copy and the searched branches hold the transforming sand and a see-through box, but separately.

## Open questions for the Founder

1. Where is the glass-cube version (link, file or branch)?
2. Can the pet die or leave, or does it only sleep? Suggested: it only sleeps and turns to still dunes.
3. Phone first or desktop first? Suggested: phone, as a Data Vault plugin.
