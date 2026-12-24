# Sand pet: more grains by method, not by muscle

2026-12-23. The Founder asked for more focus on modular particle simulation techniques and engines, "using clever
mathematical applications to manage the higher count volume of them instead of raw processing power", and for a round or
two on how to advance in the current phase. This is that: what was measured, what was done today (round 1), and what to
do next and why (round 2). `MATTER.md` lists the qualities and the simulation methods; this is about count and cost.

## Where the cost is (measured 2026-12-23)

The real-grain engine (`SandPet/src/modules/grains.js`, position-based dynamics on one processor core, Node 22):

| grains | state | ms per step |
|---|---|---|
| 3 000 | sand | 5.8 |
| 3 000 | fluid | 9.2 |
| 9 000 | sand | 19.8 |
| 9 000 | fluid, tilted | 33.4 |
| 20 000 | sand | 53.8 |

About 2 µs per grain per step as sand, about 3.5 as fluid, and a frame has 16 ms. So the processor engine holds some
3 000 to 5 000 grains whatever we do to its inner loop: a cube half full of them is balls, not sand. Raw speed (a
worker thread, tighter loops) buys a factor of two at most. The rest has to come from doing less, or doing it elsewhere.

## Round 1: done today

1. **Grains at rest sleep** (`grains.js`). A grain that has stayed within 0.3 of its radius of one spot for 0.8 s is
   asleep: it is not moved and not solved, it only holds up the others. It wakes when a neighbour moves, when it is
   pushed into, when the pull on the bed changes (a tilt), on a knock, or when the creature passes. Measured in node: a
   settled bed of 3 000 goes from 5.8 ms to under 0.4 ms a step, within about 3 s at 60 frames a second. It does not help
   while the whole bed flows, and a fluid never sleeps.
   What the measuring showed: this solver's bed never quite rests by itself, it creeps (a grain wanders about a fifth of
   its radius a second), and in slow frames it trembles. So sleep is what makes a heap stand still at all, and slow
   frames now get up to five shorter steps instead of three (at 20 frames a second all but about 5 % of a bed sleep;
   before, half stayed awake).
2. **Coarse physics, fine drawing** (`shaders.js`, "Fine grains" in the panel). Each ball of the engine is drawn as up
   to 32 fine grains inside and a little beyond it, turning as the ball rolls. 3 000 balls show as up to 192 000 grains
   at no cost to the physics. It is a look, not a simulation: fine grains move in clods the size of a ball.

## The ways there are

Ordered by how much they give for the work, for this project.

| # | Way | The idea | Gives | State |
|---|---|---|---|---|
| 1 | Sleep | Solve only what moves | a bed at rest is free | done |
| 2 | Two scales | Few balls decide, many grains are drawn | 10 to 30 times the look | done; next: fine grains that come loose at the surface |
| 3 | **Echo's GPU solver** | The same position-based solver in float textures: one texel per grain, sort grains by cell (bitonic), neighbours side by side in memory | 32 768 to 65 536 real grains at 60 fps (its README: GTX 1050 Ti) | **ours already**, read-only copy on branch `dn/echo-homokkocka`, `SandPet/ref/homokkocka/`; to be ported |
| 4 | Active layer | Deep sand never moves: keep it as a height map, and make grains only of the top few layers and round whatever digs | grains needed grow with the bed's surface, not its volume: about 10 times fewer at fine sizes | not started; the height map and `toHeight` are there |
| 5 | A continuum with markers | Solve sand as a flowing mass on a small grid (material point method, or the mu(I) flow law), and carry any number of grains along as markers with no neighbours | cost by the grid, not by the grains: 100 000 and more markers | not started; the largest change of method |
| 6 | A cell rule | Sand as cells that fall and slide by integer rules (falling-sand automaton; on a height map the avalanche rule) | 100 000 cells for almost nothing; runs on an ESP32 | the hardware plan picks this for the ESP's 2D bed, so one rule could serve both |
| 7 | Neighbour lists that last | Keep each grain's neighbours for several steps, with a margin; rebuild when someone has moved half the margin | 2 to 3 times on the processor | not started |
| 8 | Order in memory | Keep grains sorted by cell so neighbours are neighbours in the arrays | 1.5 to 2 times on the processor | not started (Echo's GPU path does it) |
| 9 | Small steps | Many short steps with one solve each instead of a few long ones with several | steadier heaps for the same cost | not started |
| 10 | Unequal grains | Fine grains at the surface, coarse deep down, split and merged as they go | 3 to 5 times fewer | not started; hard to keep stable |
| 11 | A worker thread | Simulate beside the page, not in its frame | smooth frames, not more grains | not started; a blob worker may be refused where the page is embedded |

Facts about methods here are from general knowledge of the field, not checked against sources today. Echo's figures are
from the README in its copy.

## Round 2: what I would do, in order

1. **One engine contract.** Today the page knows two engines by name. Make it one small interface: `make(n)`,
   `step(dt, pull, matter, push)`, `kick`, `heights()`, `draw data`, `count`, so an engine is a module that can be
   swapped: `bed` (height map), `grains` (processor), then `gpu`, later a continuum or a cell rule. The matter record
   already speaks to any of them (`sand.js` turns it into an engine's numbers). This is the "modular" half of the ask.
2. **Port Echo's GPU solver as the engine `gpu`.** It is the Founder's own, tested (13 of 13 in the copy), and it is
   the one step that really turns balls into sand: ten to twenty times the grains. Its phase rules (the front that sinks
   in, melting quicker than settling, motion that fluidises locally) come with it and replace my single "how fluid"
   number. Work: drive its passes from our WebGL2 context (it was written against three.js's), feed it the matter
   record's friction, cling and thickness where it has constants, give the creature's body as one of its "objects", and
   read a height map back for the creature and the skin. Fallback to the processor engine where float render targets are
   missing. Risk: reading heights back from the GPU each frame must stay cheap (a small reduction pass, as its readout
   does).
3. **The cell rule as a third, light engine**, shared with the ESP plan: write it once in plain JS with a node test, use
   it on the page as the lightest engine and as the reference for the firmware's bed.
4. **An experiment, not a commitment: the continuum with markers.** One evening's test of a 32 by 32 by 32 grid with
   50 000 markers, to see whether sand as a flowing mass looks right in this cube. If it does, it is the engine for
   phones without float textures.
5. Then, on the processor engine only if it is still needed: lasting neighbour lists and order in memory.

Not proposed: unequal grains (fragile), and a worker for its own sake.

## Round 2, steps 1 and 2: done 2026-12-24

- **The contract** is `SandPet/src/modules/engine.js`: an engine is `kind`, `n`, `fresh`, `step`, `stir`, `dispose`, and writes
  the height map. Four engines stand behind it: `bed`, `grains`, `echo` (Echo's rules on the processor) and `gpu`.
  One test file checks all the pure ones against the same facts.
- **Echo's solver is the engine `gpu`** ("Fine grains" on the page, and the default). Its passes run on the page's own WebGL2
  context; the matter record sets its friction and damping; the room the fluid takes scales its rest density by each grain's
  phase; the creature is its ball, a finger its box; a height pass (the grains drawn from above with a depth test into a 48 by 48
  float target, read back each frame) gives everything else the height map.
- **Measured here:** only in a test browser with no graphics card (software drawing). There 4 096 grains ran, 16 384 were
  lowered to 8 192 and then 4 096 by the engine's own "cannot keep up" rule. That says nothing of a real device; Echo's
  README gives 32 768 to 65 536 at 60 frames a second on the PC, which I have not measured.
- **On the processor** the same rules cost about 12 ms a step at 2 048 grains: a reference, not an engine to use.
- **Open:** the readback each frame is a stall on some drivers (a pixel buffer and a fence would take it off the frame);
  cling has no counterpart in Echo's rules; the swirl is not passed as the frame turning; steps 3 to 5 above stand.

## What stays true whatever the engine

- The matter record (`vrg-sandpet-matter`) is the one description of what the bed is made of; an engine reads it.
- The number of grains never changes during a life; a grain changes state, it is not made or lost.
- Every engine hands the creature the same things: the bed's height under a point, how fluid it is there, and a way to
  push grains aside.
- Each engine has a plain-node test of the same facts: a heap keeps a slope, a fluid lies level, nothing leaves the
  glass, nothing hangs in the air.
