# The matter in the cube: every quality, and the engines that could carry it

Asked by the Founder on 2026-12-23: make the sand-fluid engine modular by physical qualities that act on each other, and
map every variable that mimics a real consistency or makes a new, digital one.

**State on 2026-12-23.** `SandPet/src/modules/matter.js` holds one record of fifteen qualities, eighteen ready
consistencies, and `derive()`, which turns a record into the numbers the bed engine and the grain shader use. A new
consistency is a new record, never new engine code. The page has "What it is made of" (a list, every quality as a slider,
copy and paste as text: `{format:'vrg-sandpet-matter', version:1}`).

Licences and facts about outside projects below are from memory, not checked at the source in this round.

**Two engines read the same record** (added the same day): *Real grains* (`grains.js`, the default: 1,500 to 5,000 balls by
position-based dynamics; friction, cling, thickness, weight, mixed sizes and grain size are physical there) and the
*Flowing bed* (the height map: light, and the only one where clumps, crust, terraces and dust show).

## 1. What is built (15 qualities)

| Quality | Real-world name | What it changes in the engine |
|---|---|---|
| Grain size | particle diameter | drawn size of a grain |
| Mixed sizes | grading, polydispersity | size and shade vary from grain to grain |
| Friction | angle of repose | the slope the bed holds once moving |
| Cling | cohesion | extra hold while at rest: walls stand, lumps break off |
| Clumps | aggregation | dry grains are drawn into clods |
| Crust | desiccation crust, static above dynamic friction | a hold that is strong until it moves, then nearly gone |
| Moisture | water content, saturation | cling peaks at half wet (capillary bridges), soaked it lubricates and raises no dust |
| Loosens when shaken | liquefaction, thixotropy | how much shaking and stirring turn it to fluid |
| Stays loose | recovery time | how long it goes on flowing after a disturbance |
| Dust | suspension, saltation | moving dry grains are thrown up |
| Thickness | viscosity | the fluid loses speed and answers slopes slowly |
| Slosh | damping | how long a wave lives |
| Weight | gravity | none to twice the usual |
| Restless | (digital) | the bed stirs itself and never lies still |
| Terraces | (digital) | heights come in steps |

How they act on each other, today: moisture × cling (bridging), moisture × friction (lubrication), moisture × crust (a
wet crust is no crust), moisture × dust, cling × loosening (a clinging bed resists shaking), crust × movement (broken
crust gives way), thickness × state (only the fluid part drags).

Consistencies: fine sand, dust, ash, gravel, glass beads, rough dirt, damp sand, wet mud, clay, overdried land,
quicksand, snow, honey, oil; and four that no real matter has: block sand, moon dust, living sand, jelly.

## 2. What is mapped and not built

**The grain itself**
- Shape: round, angular, flat, fibrous (angular grains lock; flat ones slide in sheets).
- Density and buoyancy: light grains float, heavy ones sink (sorting, the "Brazil nut" rise of large grains).
- Bounce (restitution) and stickiness on contact with the glass.
- Hardness and crushing: grains break into finer ones under load.
- Electric charge: dust that clings to the glass and to itself; magnetism: spikes along a field (ferrofluid).
- Temperature: heat held and passed on.

**The packed bed**
- Packing density and compaction: a trodden bed is firmer; a shaken one settles.
- Dilatancy: a dense bed must swell to flow (why wet sand dries round a footstep).
- Tensile strength and cracking: drying mud splits into plates; a crust lifts and curls.
- Layers (stratigraphy): different matter on top of one another, each with its own record.
- Arching and jamming: grains bridge over a gap and stop.
- Avalanching in bursts, ripples and dunes under a current, sorting by size down a slope.

**The fluid**
- Surface tension: droplets, beading on the glass, a meniscus.
- Non-Newtonian flow: shear-thinning (paint, mud), shear-thickening (cornstarch), a yield stress (toothpaste).
- Elasticity: jelly that springs back (viscoelastic).
- Density layers: oil on water; mixing and unmixing.
- Turbulence, foam and bubbles, spray.
- Evaporation and condensation on the glass.

**Between grain and fluid**
- Permeability: how fast water seeps through; a water table inside the sand.
- Absorption and swelling (clay), drying from the surface down.
- Erosion and deposition: a current carries grains off and lays them down (hydraulic and thermal erosion).
- Sediment: stirred water goes cloudy and clears from the top.
- Freezing and melting, baking to a hard solid, burning to ash.
- Dissolving and crystallising (salt, sugar).

**Only digital**
- Negative friction, grains that climb; gravity toward a point or away from the walls.
- Memory: the bed slowly returns to a shape it was given.
- Growth rules: reaction-diffusion patterns, cellular-automaton sand that spreads or dies by its neighbours.
- Time that runs at different speeds in different parts of the cube.
- Sound as a force: standing-wave (Chladni) figures in the sand.
- Matter that answers the creature: firms under it, parts before it, keeps its tracks.

## 3. Engines and methods worth taking from

| Method | What it gives | Fit here |
|---|---|---|
| Height field with slope limit (what we have) | dunes, slides, sloshing, very cheap | stays as the base and the phone fallback |
| Virtual pipes / shallow water on a grid | real waves, water running over terrain, erosion | next step for the fluid; still a 2D grid |
| Falling-sand cellular automata (Noita, Sandspiel, The Powder Toy) | dozens of materials reacting by simple rules | a second bed engine for reactions; 2D slices or a coarse 3D grid |
| Position-based dynamics, XPBD | grains as real particles with friction and cling; stable at big steps | best first real-grain engine in the browser |
| Position-based fluids, SPH | splashing fluid from particles | pairs with the above |
| Material point method (MPM): Drucker-Prager sand, snow, mud | the film-grade answer: one solver for sand, snow, mud, jelly, with wetting | the long-term engine; needs WebGPU for useful counts |
| FLIP / APIC grid-particle fluids | lively, low-loss water | fluid half of a hybrid |
| Discrete element method (DEM) | exact grain contacts, shape, crushing | reference only; too heavy |
| μ(I) rheology, Bingham and Herschel-Bulkley models | the right formula for how grains and muds flow | formulas to put into `derive()` |
| Reaction-diffusion, erosion filters | patterns, weathering | cheap add-ons on the height field |

Programs and code to read: Taichi's MPM examples (the 88-line MPM; MIT), Sandspiel (MIT), The Powder Toy (GPL-3,
reading only), LiquidFun (particle fluids on Box2D), Blender's Mantaflow, Houdini's grain and Vellum solvers, Unreal's
Niagara Fluids and NVIDIA's Flex and Warp (ideas only; closed or not for the browser), the WebGPU MPM and fluid demos.
Echo's own grain solver (Homokkocka, on the PC only) belongs at the top of this list once it is pushed.

## 4. Order I would build in
1. More of §2 on the present bed, where it is cheap: packing, layers, surface tension as smoothing, sediment clouding,
   drying and wetting over time, cracks as a drawn pattern.
2. The fluid on virtual pipes, so water runs, pools and erodes.
3. ~~A particle engine behind the same `matter` record~~ built as `grains.js`. Still to do in it: a true fluid
   (density constraints, so it splashes and has a surface), crust and clumps as bonds between grains, more grains (WebGPU or a worker).
4. MPM on WebGPU as the "Lab" profile.
5. ~~The skin over the environment~~ built: grain to skin, fuses, smoothness, soft edge, gloss, depth, hide loose grains.
   Still to do: per-matter skin settings in the record, refraction of what lies behind, foam at a fast edge.

## 2026-12-23: the fluid is a true one (first version)

In the real-grains engine the fluid state now runs double density relaxation (after Clavet, Beaudoin and Poulin, 2005, from memory, not re-read): each grain weighs how crowded it is within 1.5 contact distances; too crowded presses apart, a short-range second pressure stops two grains sitting on each other, and a small pull between grains a little apart holds a drop together. The hard core shrinks to 70% so pressure carries the load. Grains always share some speed in the fluid state (without it the pool never rests). Constants `F_RHO0 .4, F_K .08, F_KN .25, F_C .02` were found by trial so that a settled pool takes about the room the same grains take as balls. Measured in node: about 1.8 times the cost of the ball step (9 ms a step at 3,000 grains here). Not there yet: a drop holds but does not pull itself round, there is no spray, and the surface is still drawn from balls unless the skin is on.
