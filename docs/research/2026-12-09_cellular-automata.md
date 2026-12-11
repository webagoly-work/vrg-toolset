# Cellular automata: applications and codebases, research note, 2026-12-09

Asked by the Founder after the Nooro media-sources round (`nooro/MEDIA-SOURCES.md`, source 10, influence 8/10):
"a deeper research about cellular automata applications, and add multiple applicable codebases into Data Vault, as we
will need them for other things as well". First use: Nooro, including the **simpler representation of the whole land**
the Founder plans beside the Unreal build. Later uses: see section 4.

The codebase tables in section 5 are harvested into the Data Vault as collected `scout.ca-*` cells (`genome/features.json`
→ `tables`). Licences were read from each repository's own licence file on 2026-12-09; "no licence file" means all rights
reserved by default: read, never copy.

## 1. What a cellular automaton is, and why it fits Nooro

A grid of cells, each holding a small state; every step, each cell's next state is computed from its own state and its
neighbours' by one fixed local rule. Nothing is global, nothing is scripted, yet large-scale structure appears: dunes,
creatures, cities, circuits. Three properties make it Nooro's natural engine:

- **Local rules, emergent forms.** Nooro's laws are already written as local behaviours (a wisp drifts, a pillar wears
  away, sand flows downwind). A CA turns each Codex law into a rule a cell applies.
- **Cheap and parallel.** Every cell updates independently, so a GPU fragment shader (WebGL) or a compute shader / Niagara
  Grid2D (Unreal) runs millions of cells per frame. A 512 × 512 map of the whole land costs little even on the GTX 1050 Ti.
- **A map is a picture.** The state grid *is* the simpler representation of the land: draw it as pixels, tiles or a
  heightfield and you have a view of all of Nooro that runs anywhere, independent of Unreal's heavy graphics.

## 2. The families, and what each gives Nooro

### 2.1 Discrete sand: the falling-sand rule

Each cell is empty, sand, water, glass, …; sand moves down if it can, else down-left or down-right. The GPU problem is
that two grains may claim the same empty cell; the standard fix is the **Margolus neighbourhood** (Toffoli and Margolus,
1987): the grid is cut into 2 × 2 blocks, each block is updated as a unit by a lookup table, and the block grid shifts by
one cell every other step. Mass is conserved by construction. *Noita* (GDC 2019, Petri Purho) instead updates on the CPU
in chunks, in a checkerboard order so neighbouring chunks never run at once.
**For Nooro:** side views and close-ups: a dune face cut open (the Strata), the Sandfall, a fulgurite bursting.

### 2.2 Heightfield sand: sandpiles and dunes

Here a cell holds a *height* (how much sand), and the land seen from above is the grid.

- **Angle of repose / sandpile toppling.** If the slope to a neighbour is steeper than the angle of repose (about
  30–34° for dry sand), sand moves to that neighbour. One rule, and every heap, slip face and avalanche follows.
- **Self-organised criticality (Bak, Tang and Wiesenfeld, 1987).** Drop grains one by one on a sandpile and avalanches
  of every size occur, with a power-law size distribution; the pile organises itself to the edge of collapse.
  *For Nooro:* the law under **Drift** and "an idea catching on": most new wisps cause nothing, a rare one sets off a
  cascade. It also gives a principled timing for events instead of random intervals.
- **Werner's slab model (Geology 23, 1995, pp. 1107–1110).** Sand is a stack of slabs on a grid. Repeatedly: pick a
  random slab, move it downwind a fixed distance, deposit it with a probability that is higher on sand than on bare
  ground; cells in the lee "shadow" of a crest (about 15° below it) always catch it; then avalanche to the angle of
  repose. With only these rules the model grows barchan, transverse, linear and star dunes, depending on sand supply and
  wind variability. *For Nooro:* replace the hand-written `dunes0` formula of `nooro/unreal/make-heightmap.js` with a
  grown dune field, and let the wind field be meaning (sand drifts toward what is attended to).
- **Desertscapes (Paris, Peytavie, Guérin, Argudo, Galin; Computer Graphics Forum 38(7), 2019).** Werner's idea extended
  to layered terrain: bedrock, sand and vegetation layers, wind shaped by the terrain, abrasion of the bedrock into
  yardangs and ventifacts, and nabkha dunes held by vegetation. Replicability-stamped, MIT-licensed code. *For Nooro:*
  the layer model is exactly the Strata / Water Table idea: a bedrock of old ideas, a moving sand of current ones,
  "vegetation" where hearths hold sand in place.

### 2.3 Continuous CA and artificial life

- **Lenia (Bert Wang-Chak Chan, 2019).** Game of Life made continuous in space, time and state: a ring-shaped kernel, a
  smooth growth function. It hosts hundreds of "species" of gliding, rotating, dividing creatures. *For Nooro:* wisps and
  ghosts that move like living things without animation.
- **Flow-Lenia (Plantec, Hamon, Etcheverry, Oudeyer, Moulin-Frier, Chan; arXiv 2212.07906, 2022; Artificial Life, 2025).**
  Lenia made **mass-conserving**: matter is moved, never created or destroyed, and each patch of matter carries its own
  rule parameters, so different species coexist, collide and mix. *For Nooro:* this is the chroma-sand law in
  mathematical form: a fixed amount of grains that flows into forms and carries its "genome" (colour, cohesion) with it.
  MaCE (arXiv 2507.12306) is a newer general mass-conserving scheme for any CA.
- **Particle life (Jeffrey Ventrella's *Clusters*; many open versions).** Particles of a few colours, each pair of
  colours with an attraction or repulsion value; cells, membranes and creatures emerge. Not a grid CA, but the same
  spirit. *For Nooro:* the cheapest way to make the creation engine's results *alive*: a gesture sets the attraction
  matrix, and the sand finds the creature.

### 2.4 Neural cellular automata: growing a target shape

**Growing Neural Cellular Automata (Mordvintsev, Randazzo, Niklasson, Levin; Distill, 2020).** A tiny neural network is
the rule; it is trained so that from one seed cell the grid *grows* a given image and **regrows it when damaged**.
Follow-ups grow textures and 3D structures. *For Nooro:* chroma scenes (Bundle 2) as grown, not placed: the "casting
moulds" step becomes a trained rule per mould; a scene that falls apart and re-forms is the regeneration behaviour; the
25% rule maps to letting only a quarter of cells run the full rule. Training needs Python and a GPU once; running the
trained rule is a small shader.

### 2.5 Rewrite rules and grammars

- **MarkovJunior (Maxim Gumin, 2022).** A probabilistic programming language whose programs are rewrite rules on a grid
  ("replace `RBB` with `WWR`"), applied in sequences and Markov-algorithm order. It generates dungeons, mazes, rivers,
  buildings, in 2D and 3D, from a few lines. *For Nooro:* the **combination grammar** of the creation engine: base
  gestures compile to rewrite rules, and combinations are rule sequences, so new results are data, not code.
- **Wave Function Collapse (Gumin, 2016).** Fills a grid so every local neighbourhood matches an example. *For Nooro:*
  the RAM city's districts and the moulds' fill.

### 2.6 Fluids and the sand ⇄ water edge

The Founder's direction for source 2 (*Solaris*, 8/10): chroma sand on the edge between dunes and a slowly waving ocean,
turning water-like to form, re-form or reset. Three ways to get that:

- **Grid fluids (Stam's "Stable Fluids", 1999)**: an Eulerian grid stepped by advection and pressure solves; the familiar
  WebGL fluid demos. Good for colour flowing like oil on water.
- **Lattice Boltzmann**: a CA in the strict sense (particle distributions stream and collide on a lattice); fluid
  behaviour emerges from local rules.
- **MLS-MPM (Hu et al., SIGGRAPH 2018) with Drucker–Prager plasticity for sand (Klár et al., SIGGRAPH 2016).** Particles
  carry the matter, a grid does the forces. One solver simulates sand, snow, jelly and water; **changing a material
  parameter turns sand into water and back**. This is the closest match to the Founder's note: the grain keeps its
  identity while the material law slides from granular to liquid. Runs in WebGPU today (see 5.3).

### 2.7 Reaction-diffusion

Two chemicals diffusing and reacting (Turing 1952; the Gray–Scott model) give spots, stripes, labyrinths and
self-replicating blobs. *For Nooro:* ripple patterns on dune faces, the script on the false grove, the markings of
creatures; cheap in a shader.

## 3. A sketch: Nooro's land as one CA (the simple representation)

A proposal, not a decision. One grid (e.g. 512 × 512, one cell ≈ one metre of the dune sea), several layers per cell,
stepped on the GPU in WebGL first; Unreal reads the same layers as textures.

| Layer | Holds | Rule (from) | Nooro ideas it carries |
|---|---|---|---|
| bedrock | height of old, settled ideas; strata colour | abrasion by wind, very slow (Desertscapes) | the Strata |
| sand | height of current ideas | Werner slabs + angle of repose (2.2) | dunes, Drift, Sandfall |
| chroma | colour state, cohesion of grains | mass-conserving flow (Flow-Lenia) | chroma sand, focus colour |
| moisture | the forgotten-but-running layer | slow diffusion upward (reaction-diffusion) | Water Table, oases, the Shore |
| attention | where the traveller has looked, decaying | diffusion + decay | Attended Garden, Unwatched Field |
| heat / ash | burned ground and its recovery | forest-fire CA (burn, then regrow richer) | Ashfields, Fulgurite |
| life | wisps, keepers, creatures as patterns | Lenia / particle life | wisps, the Keepers, Burrs |

The view is a top-down picture of these layers (the "simple" Nooro); the Unreal landscape and the WebGL raymarcher read
the sand and bedrock layers as their heightfield. One simulation, three renderers.

## 4. Applications beyond Nooro (the "other things")

| Where in VRG | CA application | Notes |
|---|---|---|
| **Planner, wiring router (GO ROUTE)** | **Lee's maze router (1961)** is a wavefront that spreads cell by cell from the source: a CA. Its weighted variants route cables around obstacles on the PCB-style grid. | Classic, deterministic, easy to show step by step in the Topology View. |
| **Planner, safety views** | Heat spread from a cable bundle or a panel (diffusion CA); smoke and fire spread in a floor plan | Illustrative, never a certified calculation. |
| **Planner, evacuation and flow** | Floor-field CA for pedestrian movement (Burstedde et al., 2001) | Exit paths and bottlenecks on a plan. |
| **Kódváros / RAM city** | Urban-growth CA such as **SLEUTH** (Clarke, UC Santa Barbara; C source distributed by the authors, no GitHub repository found) | Growing a city from roads and slopes; Kódváros districts that grow with the code. |
| **VRG Map** | Hydraulic and thermal erosion on heightmaps; procedural cave and level maps | Same heightfield maths as the dunes. |
| **Sketcher** | Morphological CA (erode, dilate, thin) to clean scanned or photographed floor plans into walls | Image cleanup before line extraction. |
| **Lab / teaching** | **Wireworld** (Silverman, 1987): a 4-state CA where electrons run along wires and form diodes, gates and whole computers | A playful bridge between the electrical work and the lab pages. Golly (GPL, golly.sourceforge.io) runs Wireworld, Life, Lenia-like rules. |
| **Dashboards** | CA as an ambient visual (activity drives growth) | E.g. Kódváros traffic as particle life. |

## 5. Codebases

"Fit for us" says how to use each: **Use** (the licence allows taking code, with its notice), **Learn** (read, then
write our own), **Reference** (copyleft, non-commercial or no licence: read only, run separately at most).

### 5.1 Sand and terrain

| Project | What it is | Licence | Fit for us |
|---|---|---|---|
| **Sandspiel** (MaxBittker/sandspiel) | Browser falling-sand game: Rust → WebAssembly for the rules, WebGL for drawing, many elements and a gallery | MIT | **Use / learn**: the closest working model for a falling-sand layer in a single offline page |
| **The Powder Toy** (The-Powder-Toy/The-Powder-Toy) | The long-running desktop falling-sand sandbox: pressure, heat, electricity, hundreds of elements | GPL-3.0 | **Reference**: element behaviours and heat/electricity rules to learn from; never copy into our apps |
| **FallingSandEngine** (PieKing1215/FallingSandEngine) | Experimental Noita-style engine in Rust: chunked world, rigid bodies made of pixels | BSD-3-Clause | **Learn**: how chunking and pixel rigid bodies work; BSD-3 notice travels with any copied part |
| **sandbox** (JMS55/sandbox) | Rust falling-sand game with a GPU (wgpu) renderer | AGPL-3.0 | **Reference** only |
| **Sand Game JS** (Hartrik/sand-game-js) | JavaScript falling-sand game with rich materials and scenarios | all rights reserved (its licence file) | **Reference**: read only |
| **sands of rust** (wg-romank/sands-of-rust) | Rust + WebGL 1.0 falling sand using Margolus-style block rules (after "Falling Turnip") | no licence file | **Reference**: the clearest small example of the Margolus trick on a GPU; read, then write our own |
| **Desertscapes Simulation** (aparis69/Desertscapes-Simulation) | Research code for the 2019 paper: layered bedrock / sand / vegetation, wind, dunes, abrasion | MIT | **Use / learn**: the dune and Strata model for the land CA (section 3) and the heightmap generator |
| **WDUNE** (tbarchyn/WDUNE, listed by CSDMS) | GUI implementation of Werner's slab dune model; barchan, transverse, star and linear dunes | not verified (repository not reachable from here) | **Learn**: check it on the PC; the model itself is short enough to write from the 1995 paper |

### 5.2 Artificial life and growth

| Project | What it is | Licence | Fit for us |
|---|---|---|---|
| **Lenia** (Chakazul/Lenia) | Bert Chan's reference implementations of Lenia (Python, JavaScript, Matlab) and the creature catalogue | MIT | **Use / learn**: wisps and ghosts as living patterns; the JS version is small |
| **MaceLenia** (frotaur/MaceLenia) | Code for MaCE, a mass-conserving scheme applied to Lenia (compares with Flow-Lenia) | no licence file | **Reference**: read with the Flow-Lenia paper; write our own mass-conserving chroma flow |
| **particle-life** (hunar4321/particle-life) | Minimal particle life in JavaScript, C++ and Python: a colour-pair attraction matrix makes creatures | MIT | **Use**: the quickest prototype for the creation engine's living results |
| **Particle Life app** (tom-mohr/particle-life-app) | A full-featured particle-life desktop app (Java, GPU) | GPL-3.0 | **Reference**: ideas for controls and presets |
| **self-organising-systems** (google-research/self-organising-systems) | Notebooks of the Growing Neural CA line (Distill 2020 and follow-ups): growing and regenerating shapes and textures | Apache-2.0 | **Use / learn**: train a rule per chroma-scene mould, run it as a shader; the notice travels with any copy |
| **CAX** (maxencefaldor/cax) | A JAX library for cellular automata research: elementary, Life, Lenia, neural CA, on GPU | MIT | **Learn / use** on the PC for experiments and training, not in the pages |

### 5.3 Rules, grammars, fluids and toolkits

| Project | What it is | Licence | Fit for us |
|---|---|---|---|
| **MarkovJunior** (mxgmn/MarkovJunior) | Probabilistic programming language of grid rewrite rules; 2D and 3D generators from a few lines (C#) | MIT | **Use / learn**: the combination grammar of the creation engine; also maps and RAM-city districts |
| **WaveFunctionCollapse** (mxgmn/WaveFunctionCollapse) | The original WFC: fill a grid so every patch matches an example (C#) | MIT | **Use / learn**: moulds, city tiles, map tiles |
| **gpu-io** (amandaghassaei/gpu-io) | A small WebGL GPGPU library for physics, agent and cellular-automaton simulations in the browser, with a page of examples (e.g. 2D waves); quiet since 2022 | MIT | **Use**: the base for the land CA in the WebGL page and other single-file tools |
| **WebGL Fluid Simulation** (PavelDoGreat/WebGL-Fluid-Simulation) | The well-known browser fluid (Stam's stable fluids) with dye and bloom | MIT | **Use / learn**: colour flowing like oil on water; the chroma "water mode" |
| **webgpu-ocean** (matsuoka-601/webgpu-ocean) | Real-time 3D MLS-MPM fluid in WebGPU, with a screen-space fluid renderer | MIT | **Learn / use**: the sand ⇄ water edge; add a Drucker–Prager sand law to switch materials |
| **WebGPUMPM** (chetan-parthiban/WebGPUMPM) | MPM in WebGPU with three materials (fluid, jelly, snow), about 200k particles | BSD-3-Clause (WebGPU Samples) | **Learn**: a second, simpler MPM to read |
| **incremental_mpm** (nialltl/incremental_mpm) | Step-by-step MLS-MPM tutorial code (Unity, C#), from a minimal solver to fluids and elastic solids | MIT | **Learn**: the best way to understand MPM before writing ours; maps well to Unreal C++ |
| **Taichi** (taichi-dev/taichi) | Python-embedded language for parallel simulation; ships the famous 88-line MLS-MPM example (`mpm88`) | Apache-2.0 | **Learn / use** on the PC: try sand ⇄ water parameters before writing a shader |
| **CellPyLib** (lantunes/cellpylib) | Python library for 1D and 2D CA: elementary rules, Life, custom rules, plotting | Apache-2.0 | **Use** on the PC for quick rule experiments and teaching |
| **jsexp** (pmneila/jsexp) | JavaScript/WebGL experiments, including the Gray–Scott reaction-diffusion demo | BSD-3-Clause | **Learn**: a compact reaction-diffusion shader for ripples and markings |
| **Reaction-Diffusion Playground** (jasonwebb/reaction-diffusion-playground) | Interactive browser playground for Gray–Scott, with maps and presets | CC BY-NC-SA 4.0 | **Reference**: non-commercial share-alike; ideas only |

## 6. Recommended first steps (for the Founder to choose)

1. **Land CA prototype in the WebGL page:** sand + bedrock layers, Werner slabs and toppling, drawn top-down. Base:
   `gpu-io` patterns, our own rules (from the paper and Desertscapes). One session.
   *Stage 1 built 2026-12-10:* `nooro/land/` (512 × 512, bedrock + sand, Werner slabs as a parallel gather, pair-wise
   avalanche; the other five layers named stubs; GPU and CPU give the same field). See `nooro/land/README.md`.
2. **Chroma sand mass-conservation:** port the Flow-Lenia idea to the chroma layer so grains flow into forms without
   appearing or vanishing.
3. **Sand ⇄ water switch:** a Taichi experiment on the PC with MLS-MPM, then a WebGPU or Niagara version.
4. **Creation grammar:** express three base gestures as MarkovJunior-style rewrite rules and see what combinations give.

## Sources

- Werner, B. T. (1995). Eolian dunes: computer simulations and attractor interpretation. *Geology* 23, 1107–1110.
  CSDMS model page: https://csdms.colorado.edu/wiki/Model:WDUNE
- Paris, A. et al. (2019). Desertscape Simulation. *Computer Graphics Forum* 38(7), 47–55.
  https://perso.liris.cnrs.fr/aparis/public_html/projects/paris2019_Deserts.html
- Bak, P., Tang, C., Wiesenfeld, K. (1987). Self-organized criticality. *Physical Review Letters* 59, 381.
- Chan, B. W.-C. (2019). Lenia: biology of artificial life. *Complex Systems* 28(3).
- Plantec, E. et al. Flow-Lenia. arXiv 2212.07906; *Artificial Life* (2025). https://sites.google.com/view/flowlenia/
- MaCE: arXiv 2507.12306.
- Mordvintsev, A. et al. (2020). Growing Neural Cellular Automata. *Distill*. https://distill.pub/2020/growing-ca/
- Gumin, M. MarkovJunior (2022), WaveFunctionCollapse (2016).
- Hu, Y. et al. (2018). A moving least squares material point method. *ACM ToG* (SIGGRAPH).
- Klár, G. et al. (2016). Drucker–Prager elastoplasticity for sand animation. *ACM ToG* (SIGGRAPH).
- Stam, J. (1999). Stable Fluids. SIGGRAPH.
- Toffoli, T., Margolus, N. (1987). *Cellular Automata Machines*. MIT Press.
- Purho, P. (2019). Exploring the Tech and Design of Noita. GDC. https://gdcvault.com/play/1025695/Exploring-the-Tech-and-Design
- Lee, C. Y. (1961). An algorithm for path connections and its applications. *IRE Trans. Electronic Computers*.
- Burstedde, C. et al. (2001). Simulation of pedestrian dynamics using a two-dimensional cellular automaton. *Physica A* 295.
- Licences: each repository's licence file, read on 2026-12-09.
