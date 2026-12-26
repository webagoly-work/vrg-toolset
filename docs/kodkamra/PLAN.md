# Ködkamra: the point-cloud stage. Forked development plan

*2026-12-26. Working name **Ködkamra** (cloud chamber: the instrument that makes particles visible); the name is
question Q1. **State:** the Founder said to proceed on the proposals of §8 (2026-12-26); P0 and KK-01 to KK-05 are
built in `Kodkamra/` (its README; the seams as they stand: `CONTRACTS.md`), and so is KK-06, the stage page
`Kodkamra/kodkamra.html`. The paired morph also runs on the graphics card, and KK-07, the generated panel with its undo list, is built.
Next: KK-08 (the registry, on H:), KK-09 (frame rates on the home desktop), then the P2 forks. Written from the Founder's brief on the holographic game interface in
Westworld season 4 (volumetric actor capture, LiDAR sets, a painterly cloud of points that morphs on a spoken prompt,
seen with true parallax inside a glass workstation, next to a map and a spiral story interface). The facts about the
show's production are taken from that brief and were not checked here.*

## 1. Verdict

**One primitive, eight seams, forks behind every seam.**

- The **point** is the only thing the system stores. A scan, a filmed person, a photo lifted to depth, a CAD model,
  a pile of sand and a procedural shape all become the same object: a **cloud**, a table of points with named columns
  (place, colour, size, velocity, temperature, element, whatever a tool adds). That is what let the show's artists morph
  anything into anything: nothing had a surface to tear.
- The system is cut at **eight seams** (§3). Each seam is a written contract plus a set of facts every implementation
  must pass, the way `SandPet/src/modules/engine.js` and `test/engine.test.js` already work for the bed's four engines.
- At every seam **two to four solutions are developed in parallel** (§4). They are interchangeable because they pass
  the same facts, and they are chosen between by a measured bake-off, not by argument. A losing fork is not deleted:
  it stays selectable in the settings, as the Sand pet's engines do.
- We do not start from zero. Six existing pieces already sit on these seams (§2). The plan's first act is a thin
  vertical slice through all eight seams with the simplest fork of each (§5, phase P1 "First light").

What this is in the Látótér's terms (`docs/visual/README.md` §2): the workshop's **Szimuláció** engine first, and
the missing **Digitális iker** later, when a client's house is a cloud fed by the Planner model and BRIDGE sensors.

## 2. What we already have

| Piece | Where | What it gives the Ködkamra |
|---|---|---|
| Engine contract and its shared facts | `SandPet/src/modules/engine.js`, `test/engine.test.js` | The pattern for every seam: `kind`, `fresh`, `step`, `stir`, `dispose`, one `checkEngine`, one set of facts for all |
| Four solvers | `bed`, `grains` (position-based), `echo` (processor), `gpu` (Echo's solver in WebGL2, up to 65 536 grains) | Ready solver forks; a processor reference and a graphics-card twin of the same rules |
| "Two worlds, one exchange", one pool | SandPet README, `pool.js` | How two simulations meet through a narrow table; shed and condense as a way to move mass between shapes |
| Matter as data | `matter.js`; the Limbo engine being built now (elements, heat, change of state, a transmutation table) | "The inner code of the environment" as a record, not as code |
| Morph on beats, forms, skeleton | `morph.js`, `forms.js`, `skeleton.js`, `field.js` | Grains that have no fixed place and re-gather round a new shape |
| Photos to 3D | `Sketcher/lib/house3d.js`, `Sketcher/tools/house3d.js` (COLMAP) | A working capture source: a house's photos already come out as points |
| three.js, pinned | `Vendor/three` via `vendor-manifest.json`; Kódváros | A scene host with cameras, picking and labels |
| Research already filed | `docs/research/2026-10-23_flip-fluid-simulation.md`, `2026-12-09_cellular-automata.md`, `2026-11-20_room-capture-and-measurement.md`, `2026-10-23_chase-sweep-cut-3d.md` | Fluid, automata, room capture and cutting volumes are scouted |
| Repo habits | single-file offline pages, pure modules with plain-node tests, `{ format, version }` on every file format, the MCP core `shared/mcp-stdio.js` | The build and test shape; a ready way to let a Claude session drive the stage |

The Sand pet is the first tenant of the Ködkamra, not its base. It is not touched by this plan while the Limbo work is
open; its contract is copied and widened, and the pet moves over only at phase P3.

## 3. The eight seams

```
            S8 DIRECTOR   panel · score · prompt · MCP · map and spiral
                 |  writes
            S3 RECIPE     a graph of operators, as data  ───────────────┐
                 |  evaluates over                                       |
 S2 SOURCES ──> S1 CLOUD <──> S4 SOLVERS (the environment's rules)       |
 scan, film,     columns of       |                                      |
 photo, model,   points      S5 COMPUTE  processor · WebGL2 · WebGPU     |
 procedure           |                                                   |
                 S7 MORPH   cloud A -> cloud B                           |
                     |                                                   |
                 S6 LOOK    how points become a picture  <───────────────┘
                     |
                 S7' STAGE  the glass volume, the camera, the host page
```

| Seam | Contract in one line | Its facts (the shared test) |
|---|---|---|
| **S1 Cloud** | `{ n, columns: { P, Cd, size, ... }, frames? }`; read a column, write a column, take a subset | round trip through the file format is exact; a subset keeps every column in step; a missing column has a stated default |
| **S2 Source** | `load(input, opts) -> cloud`, with units and an up axis declared | a known test object comes back at its known size and place within a stated error |
| **S3 Recipe** | a record `vrg-recipe` v1: nodes (operator + parameters) and wires; `evaluate(recipe, t) -> cloud` | the same recipe and seed give the same cloud; changing one node recomputes only what is downstream |
| **S4 Solver** | the engine contract, widened: `fresh(world)`, `step(dt, world)`, `stir`, `dispose`, reads and writes cloud columns | SandPet's facts (half a cube stands half high, a fluid lies level, nothing leaves the glass) plus conservation of count and of heat |
| **S5 Compute** | `run(kernel, columns, uniforms)`: one kernel text per backend, same numbers out | each backend against the processor reference, within a tolerance, on fixed seeds |
| **S6 Look** | `draw(cloud, camera, look)`; a look is a record `vrg-look` v1 | every uniform declared (as `shaders.js` is checked today); a reference frame matches within a tolerance; a frame budget at a stated count |
| **S7 Morph** | `plan(A, B, opts) -> M`, `M.at(u) -> cloud` for `u` in 0..1 | `at(0)` is A, `at(1)` is B; count is kept or the difference is declared; no point leaves the stage |
| **S7' Stage** | `mount(el, opts)`, `setCamera`, `pick(x, y) -> point id`; hosts the look | the cloud's centre stays fixed under orbit; pick returns the point drawn under the pointer |
| **S8 Director** | every control is a **patch to a recipe or a look**, checked against the schema before it is applied | an invalid patch changes nothing and says why; every patch can be undone |

Two rules hold the seams apart:

1. **Data crosses seams, code does not.** A source hands over a cloud, a director hands over a patch, a look is a
   record. No part reads another part's internals: the Sand pet's creature "never reads a grain of the bed", and the
   same holds here.
2. **The processor reference is the truth.** Every operator, solver and morph exists first as a plain module tested
   with node. A graphics-card version is a second implementation that must agree with it. This is how `echo` and `gpu`
   already stand.

## 4. The forks

For each seam: the parallel solutions, what each is good for, the recommended starting fork (**start**), and the
measurement that settles it. Forks marked *scout* need a research note before any code.

### S1 Cloud: how points are held

| Fork | What | For | Against |
|---|---|---|---|
| **A. Columns** (**start**) | one typed array per attribute, in memory | simplest; the reference; what tests use; up to about a million points | whole cloud in memory |
| **B. Card-resident** | columns live in textures or buffers on the graphics card, read back only on demand | solvers and looks never copy; needed for live simulation | picking and saving need a read-back path |
| **C. Tiled tree** | an octree of chunks with levels of detail, loaded by what the camera sees (the Potree method) | street-sized LiDAR scans, tens of millions of points | operators must work chunk by chunk; *scout* |
| **D. Frame sequence** | a cloud per frame with shared columns and deltas | volumetric film at 30 frames a second | size; needs its own compression; *scout* |

Settled by: load time, memory and frame time at 100 thousand, 1 million and 10 million points on the home desktop and
on one phone. File format `vrg-cloud` v1 (a JSON header with `format`, `version`, units, axis, column list, then the
binary columns), plus readers for PLY, XYZ, LAS/LAZ, E57 and COLMAP's `points3D`.

### S2 Sources: where clouds come from

| Fork | What | State |
|---|---|---|
| **A. Photos** (**start**) | COLMAP through Ház 3D: sparse now, dense as the next step | works today for houses |
| **B. Models** | sample the surface of a mesh, a Planner building, a CAD part, text or a logo into points | small; makes test objects with known sizes |
| **C. Procedures** | points from a formula: a distance field, noise, growth, the Sand pet's forms | exists inside SandPet |
| **D. One picture to depth** ("2D to 3D") | a depth-estimation network run in the page on one image or a video; each pixel becomes a point | *scout*: model choice, licence, size, speed offline |
| **E. Depth sensors** | a phone's LiDAR or depth API through VRG Mobile; one fixed depth camera | *scout*; needs hardware (Q4) |
| **F. Capture ring** | several depth cameras round a subject, calibrated and fused into one moving cloud: the show's rig | the furthest; only after E works with one camera |
| **G. Splats in** | read a Gaussian-splat file as a cloud with extra columns (scale, rotation, opacity) | cheap once S1 has free columns; *scout* |

Settled by: the known-object fact (§3) and the hours of handwork per capture.

### S3 Recipe: how a scene is described and changed

| Fork | What | For | Against |
|---|---|---|---|
| **A. Stack** (**start**) | an ordered list of operators over one cloud | a day's work; enough for First light | no branching, no merging two clouds |
| **B. Graph** | nodes and wires, evaluated lazily, with a cache per node (the Houdini method) | merging, instancing, reuse; partial recompute | needs an editor view sooner or later |
| **C. Snippets** | a small expression language per point ("set colour from height"), compiled to both the processor and the card | the "malleable inner code": new behaviour with no new operator | a language to design and keep safe; *scout* |

A and B share one file format: a stack is a graph with one path. So A is not thrown away. Starter operators:
transform, crop, thin, merge, scatter, jitter, colour by column, attract to shape, advect through a field, freeze.

### S4 Solvers: the environment's rules

| Fork | What | State |
|---|---|---|
| **A. Height bed** | one height per cell | exists (`bed`) |
| **B. Position-based grains** | balls with friction, cling, sleep | exists (`grains`) |
| **C. Echo on the card** (**start**) | grid-sorted grains in WebGL2 | exists (`gpu`, `echo`) |
| **D. Elements and heat** | Limbo: earth, ice, water, molten, gas, fire; a transmutation table | being built in the main session |
| **E. Grid-and-particle fluid** | FLIP or the material point method, for water, snow, mud in one solver | researched; *scout* for the card version |
| **F. Fields** | reaction-diffusion and flow fields that points follow | exists small (`fields.js`) |
| **G. Rigid shapes** | solid objects as distance fields that points collide with and that push back | new; needed for "object interactions" |

These are not rivals in the end: a scene runs several, each owning some points, meeting through exchange tables as
the cube and the creature do. The environment's rules (gravity, bounds, matter, transmutation) are one record,
`vrg-world` v1, so a scene's physics can be edited, saved and sent like any other file.

### S5 Compute: where the arithmetic runs

| Fork | What | For | Against |
|---|---|---|---|
| **A. Processor** (always) | plain modules; workers later | truth, tests, any device | tens of thousands of live points |
| **B. WebGL2** (**start**) | float textures and transform feedback, as `45-gpu.js` does | runs in every current browser and in the phone's WebView; single file, offline | no real compute stage; sorting is awkward |
| **C. WebGPU** | compute shaders | millions of live points; the right tool for E above | not on every device; the cloud container cannot test it (needs the H: session) |
| **D. Offline bake** | a node script computes frames to disk, the page only plays them | any cost per frame; film-quality morphs | not interactive |

Settled by: a device survey (which of our machines and phones offer WebGPU) and one kernel (neighbour search) written
for B and C and timed.

### S6 Look: how points become a picture

| Fork | What | Gives |
|---|---|---|
| **A. Sprites** (**start**) | each point a soft disc with size, colour, jitter in time | the baseline; already the Sand pet's method |
| **B. Brush stamps** | each point a small oriented stroke from a brush sheet, turned along the surface or the velocity | the painterly look the show chose over wireframes and glow |
| **C. Splats** | Gaussian splats, sorted and blended | soft, filled surfaces from captures; *scout* |
| **D. Paint pass** | a screen filter over any of the above (stroke or Kuwahara-type smoothing, grain, depth of field) | cheap unifying style |
| **E. Light volume** | additive points with depth fade and scan flicker inside the glass | the "projection in a tank" reading |

A look is a record, so one cloud can be shown three ways side by side, and a morph can cross from one look to another.

### S7 Morph: how one cloud becomes another

| Fork | What | For | Against |
|---|---|---|---|
| **A. Paired** (**start**) | pair points by order along a space-filling curve, move each to its partner with noise | fast, any two clouds of similar count | paths can cross through the middle |
| **B. Transport** | pair points to minimise total travel (sliced optimal transport) | the smoothest, most "liquid" change | cost at high counts; plan offline (S5 D) |
| **C. Field-driven** | release the points into a flow that pulls them to the target shape's distance field | organic, never the same twice; counts need not match | arrival time is not exact |
| **D. Shed and condense** | the old shape drops its grains into the environment, the new one gathers them (the pool) | physical; ties morph to the simulation | slow by nature |

All run on beats, as `morph.js` does, so a director can say "over four beats". Changing only a column (age, clothing
colour, material) is the trivial case of the same contract.

### S7' Stage: where it is seen

| Fork | What |
|---|---|
| **A. Own page** (**start**) | a single-file offline page with a glass volume and an orbit camera, as the Sand pet has |
| **B. three.js host** | a component other tools mount: Kódváros, the Planner's client preview, a Látótér lens |
| **C. Head-coupled window** | the camera follows the viewer's head (webcam) with an off-axis projection, so a flat screen shows parallax; *scout* |
| **D. Physical glass** | a Pepper's-ghost box or a curved screen driven by fork A in a kiosk window; a WebXR variant |

### S8 Director: how it is steered

| Fork | What |
|---|---|
| **A. Panel** (**start**) | generated from the recipe's and the look's schema: every parameter gets its control, nothing is hand-built |
| **B. Score** | a timeline of patches on beats: the scene as a piece that can be replayed and scrubbed |
| **C. Prompt** | a sentence becomes a recipe patch: Claude writes the patch, the schema checks it, the stage plays it. Needs the network (Q6); offline, a phrase book of named patches does the same for known phrases |
| **D. MCP server** | `kodkamra` on `shared/mcp-stdio.js`: a session can load, patch, morph and take a frame |
| **E. Map and spiral** | the show's two side instruments: a technical map of the scene, and a spiral on which the branches of a story or of a design's variants are laid out and picked |
| **F. Voice** | through the existing Voice line, into C |

Because every control is a patch (§3), all six can be live at once and are all recorded by the same undo list.

## 5. Phases and gates

| Phase | Goal | Leaves behind | Gate to the next |
|---|---|---|---|
| **P0 Ground** | The Founder's answers (§8); the eight contracts written as `checkX` functions and empty fact tests | `Kodkamra/` skeleton, `docs/kodkamra/CONTRACTS.md` | every contract has at least one failing fact test |
| **P1 First light** | One thin slice through all seams, start forks only: two clouds (a Ház 3D house and a sampled model), a stack recipe, the paired morph between them, sprites, the glass page, a generated panel | one offline page; `vrg-cloud`, `vrg-recipe`, `vrg-look` v1 | the Founder watches a house turn into another shape in the glass and orbits it; 200 thousand points at a steady frame rate on the home desktop |
| **P2 Bake-offs** | The forks of §4 run in parallel, one branch each, against the facts | a note per bake-off with numbers; the chosen default per seam | each seam has a measured default and at least one working alternative |
| **P3 Matter** | Solvers move in: the engine contract widened, the Sand pet's engines and Limbo as the first solvers, rigid shapes, the `vrg-world` record | the Sand pet runs as a Ködkamra scene | two solvers share one scene through an exchange table |
| **P4 Capture** | One picture to depth; phone depth; dense photo clouds; film sequences | a capture guide; the tiled tree if scans need it | a filmed person plays back in the glass |
| **P5 Direction** | Score, prompt, MCP, map and spiral, voice | the "speak and it changes" loop | a spoken sentence changes the scene and can be undone |
| **P6 Twin** | A client's house as a living cloud: the Planner model, the wiring, BRIDGE sensor values as columns | the Látótér's Digitális iker | decided then |

P2's forks are independent of each other and of P3 to P5's scouting, so they can run at the same time.

### Work packages for P0 and P1

| WP | What | Depends on | State |
|---|---|---|---|
| KK-01 | `cloud.js`: columns, subset, defaults; `vrg-cloud` v1 write and read; facts | Q2 | built |
| KK-02 | readers: PLY, XYZ, COLMAP `points3D`; a sampled-model source with known sizes | KK-01 | built |
| KK-03 | `recipe.js`: the stack evaluator, six starter operators, seeded | KK-01 | built |
| KK-04 | `morph-paired.js` with the morph facts, on beats | KK-01 | built |
| KK-05 | `look-sprites`: shader text as data, the uniform check, the `vrg-look` record | KK-01 | built |
| KK-06 | the stage page: glass volume, orbit, pick; build script in the SandPet manner | KK-05 | built |
| KK-07 | the generated panel and the patch-and-undo list | KK-03, KK-05 | built |
| KK-08 | registry: `launcher/vrg-menu.json`, `launcher/vrg-catalog.json`, the checks, the Kapu rebuild (needs H:) | KK-06 | open |
| KK-09 | browser test of the built page; the frame-rate measurement at three counts | KK-06 | open |

## 6. How the forks are run

- **Trunk and forks.** The trunk holds only contracts, the processor references and the fact tests. A fork is one
  implementation behind one seam, on its own branch `kodkamra/<seam>-<fork>` (for example `kodkamra/look-brush`), and
  it may touch only its own files plus one line in the seam's registry. That is what makes them mergeable in any order.
- **Done means:** the seam's `check` passes, the shared facts pass, the bake-off numbers are written down.
- **Every fork is registered, none is hard-wired.** Each seam has a table (`LOOKS`, `MORPHS`, `SOLVERS`, as `ENGINES`
  is today) and the settings record names the choice, so two forks can be compared live in one page.
- **Unique top-level names.** The single-file build joins modules into one scope, so each fork prefixes its names
  with its own (`brushDraw`, `pairedPlan`), as the SandPet build already requires.
- **Who.** Scouting notes are bounded questions for a research contractor; a prepared fork with its facts already
  written is a clean work package for a builder; the Dev Night Tower can run several P2 forks unattended, one worktree
  each.

## 7. What I would need

| Need | For | Without it |
|---|---|---|
| The home desktop (H: session) with its graphics card | WebGPU forks, real frame rates, COLMAP dense runs, the START and Kapu checks | the cloud session can build and test everything on the processor and WebGL2 in software only |
| Network access for `tools/fetch-vendor.js` to pin a LAZ reader, a depth-estimation model and a runtime for it | S1 readers, S2 D | LAS/LAZ and one-picture-to-depth wait |
| A phone with a depth sensor; later one or more depth cameras | S2 E and F | capture stays photo-only |
| Sample scans that are free to use, kept outside the repo | S1 C bake-off | tested only on our own house clouds |
| An API key held in the environment's secrets, never in the repo | S8 C, the prompt fork | the offline phrase book only |
| A decision on a physical display | S7' D | screen only |

Client houses are private: a captured cloud of a real house stays out of the repo and out of any published page, as
the Archive rule for client pages already says.

## 8. Questions for the Founder

| # | Question | My proposal |
|---|---|---|
| Q1 | The name | Ködkamra (folder `Kodkamra/`, WP prefix `KK-`) |
| Q2 | Where it lives | Its own top-level project, a new dev line; the Sand pet stays a sideline and becomes its first tenant at P3 |
| Q3 | What First light shows | A house from Ház 3D photos turning into a sampled model and back |
| Q4 | Capture hardware | Start with what the phones already have; decide on depth cameras after P1 |
| Q5 | May a fork require WebGPU | Yes as a fork, never as the only path: WebGL2 stays the floor |
| Q6 | May the prompt fork use the network | Yes, as an optional fork behind the offline phrase book |
| Q7 | A physical glass display | Decide after P1, when there is something worth putting in it |
| Q8 | Start now or after Limbo lands | P0 and KK-01 to KK-05 touch no SandPet file, so they can start now |
