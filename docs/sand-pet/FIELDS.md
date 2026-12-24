# Sand pet: field models (from VisualPDE)

2026-12-23. The Founder picked sixteen pages of VisualPDE as usable for the pet's living code, behaviour, inner autonomy,
cell automata and the cube's matter and fluid. This maps each to a slot. Nothing here is built.

## The source

VisualPDE (visualpde.com) is a browser solver for partial differential equations on a 2D grid: finite differences in
fragment shaders (three.js, WebGL), up to four fields, equations typed as text. Authors: Benjamin Walker, Adam Townsend,
Andrew Krause. Read from its repository (`Pecnut/visual-pde`, `LICENSE.md`, `README.md`, the page sources and
`sim/scripts/RD/presets.js`) on 2026-12-23; the site itself was not reachable from the cloud session.

- **Licence:** software MIT (copyright 2023 the three authors); HTML and CSS CC BY 4.0, cited as "VisualPDE.com by
  Benjamin Walker, Adam Townsend, and Andrew Krause"; dat.gui under its own permissive licence.
- **Offline:** it can be self-hosted (Jekyll, or a built zip served by any local web server), and a simulation can be
  embedded as an iframe.
- **Fit:** it is a whole site with three.js, an expression parser and a GUI: too heavy to embed in the one-file pet, and
  2D only. What we take is the **equations and parameter sets** (mathematics, not code), written as our own small
  shader or CPU grid. If any of its shader text is copied, the MIT notice travels with it.

## The picks, by slot

Equations as the pages give them (u, v, w are fields; D diffusion).

| Pick | Equation, in short | What it makes | Slot in the pet |
|---|---|---|---|
| Swift-Hohenberg | u_t = r u - (k_c^2 + lap)^2 u + a u^2 + b u^3 + c u^5 | stripes, hexagons, and *localised* patches that stay put | the shell: where patches sit and their texture; one patch that spreads as it grows |
| Turing morphogenesis (story) | activator-inhibitor: short-range activation, long-range inhibition | spots and stripes from nothing | the membrane's markings, one pattern per individual (seeded from its life record) |
| Cross-diffusion | Schnakenberg kinetics, each field also diffuses down the other's gradient | patterns where plain Turing gives none; dark solitons | variety between individuals from four numbers |
| Growing domains | Gray-Scott on a domain that grows | spots split and insert as the body grows | growth steps: markings divide as it grows, never rescale |
| Heterogeneous dynamics | Gierer-Meinhardt with a(x), b(x) varying in space | isolated spots, spikes that move | patterns that differ along the body (head to tail), spikes that travel a limb |
| Advecting patterns | any of the above plus a flow term V | patterns carried downstream, gliders | markings that stream back when it swims; the vapour's trail |
| Cyclic competition | three species, each beats the next: u(1 - u - a v - b w) and its turns | spiral waves that never settle | the inner swarms' politics: three (or five) moods or drives chasing each other; a clock nobody set |
| Keller-Segel | cells u climb the gradient of a signal v they make themselves | clumping, streaming, slime-mould aggregation | how grains gather round the ideoform; the inner swarms forming; birth from a swirl |
| Chemotaxis love, "Keller-Segel in a (growing) heart" | the same inside a shaped domain; the growing one enlarges the shape in time | the pattern fills a body outline | proof of the idea "a field inside a drawn body": the anatomy page's outline as the domain |
| Bacteria in flow | C_t = -u C_x - k C | something carried along and decaying | scent trails: what its passage leaves in the fluid, fading; attention decaying downstream |
| Wave equation | u_tt = D lap u (with damping) | ripples, standing waves | the fluid's surface in the light engine; a tap on the glass it can feel |
| Vorticity equation | vorticity w, stream function psi: w_t = nu lap w - psi_y w_x + psi_x w_y, lap psi = -w | swirls that last, dye carried round | the cube's fluid seen from above: a swirl of the hand that keeps turning |
| Thermal convection | the same plus buoyancy b_x and a heat field | plumes, rolls | warmth: the creature as a warm body stirs the fluid; a lamp |
| Navier-Stokes | velocity u, v and pressure, weakly compressible | flow round obstacles, wakes | the creature's wake; later the true fluid's velocity field |

The custom link the Founder sent decodes (format `_1`: deflate with the site's frozen dictionary) to **"Keller-Segel in a
heart"** with Dirichlet walls: u_t = lap u - div(c u / (1 + u^2) grad v) + u(1 - u), v_t = lap v + u - a v, c = 4,
a = 0.1, domain 280, dt 0.005, inside the heart curve.

## How they fit the vision

- **Living code and bacteria-like inner mechanisms:** reaction-diffusion *is* the mechanism. One small grid per creature
  (say 64 by 64, two to four fields), wrapped onto the body by bone, costs little and gives markings, signals and inner
  weather that are never the same twice.
- **Behaviour and inner autonomy:** cyclic competition is a ready-made drive system with no controller: whichever
  species is ahead locally is what that part of the body wants. It sits between the need meters and the fly brain on the
  ladder.
- **Cell automata:** VisualPDE has an automata mode (fields stepped as rules); the same grid can run Life-like rules for
  the "code snippets appearing inside" stage.
- **The cube's matter and fluid:** the wave, vorticity and convection models are 2D and grid-based. They suit the light
  "Flowing bed" engine and a top-down surface layer, not the 3D real-grain engine, which stays particle-based.
- **Fading:** turn the reaction down and diffusion up and any of these patterns blurs out and dissolves. That is the
  ideoform falling apart, with no extra code.

## Built

- **2026-12-23, step 1:** `SandPet/src/modules/fields.js`: a 48 by 32 sheet on the CPU, wrapping at its edges, with Gray-Scott
  spots (f 0.035, k 0.065, Du 0.16, Dv 0.08) and Swift-Hohenberg stripes (r 0.3, q 1, dt 0.03). Each creature has one, seeded
  from the second it was born; it grows in over a few frames, then runs at 30 (spots) or 12 (stripes) steps a second, and its
  reaction follows the fade, so it dissolves as the creature fades and is sown again when it is back. `plates.js` lays the
  skeleton as built, seen from the side, on the sheet; the bones with most pattern under them get their patch first (the same
  number of patches as before, held with a little stickiness). The panel shows the sheet and offers Spots, Stripes or Scattered
  (`shell.pattern` in the settings record). Not yet: the pattern is per bone, not per grain; the sheet does not grow with the
  body (growing domains); it is seen from the side only, so both flanks carry the same marking.

## Proposed order

1. `fields` module: one CPU grid, Gray-Scott and Swift-Hohenberg, tested with plain node (mass stays bounded, a pattern
   forms from noise, it fades when the reaction is turned down). Drives the shell's patches.
2. Keller-Segel for the grains: the aura's intake follows a self-made signal, so gathering streams and clumps.
3. Cyclic competition under the inner swarms' firing.
4. A stream-function fluid layer for the cube's surface (swirl that lasts, dye, the creature's wake).
5. A field inside a drawn body: the anatomy outline as the domain.

## Other engines worth knowing (not checked today)

From memory, to verify before use: Ready (reaction-diffusion explorer, GPL-3: read only), Lenia (continuous cellular
automata: gliding soft creatures, close to the amoeba form), Particle Life / Clusters (rule-matrix particles), Taichi and
its MPM examples (sand, snow, jelly in one solver), LiquidFun (2D particles, the ancestor of our fluid step). See also
`MATTER.md` for the simulation methods already listed.
