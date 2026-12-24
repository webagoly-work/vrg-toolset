# Sand pet

An offline, Tamagotchi-like entity made of grains. It joins Raj (the particle gizmo) and Living Space 3D's transforming
sand. A sideline; the plan is `docs/sand-pet/OUTLINE.md`, the research `docs/research/2026-12-23_sand-pet-lineage/`.

`sand-pet.html` is the whole thing: one file, no library, no network. Open it in a browser with WebGL2.

## Layout

| Path | What |
|---|---|
| `src/modules/` | ES modules with no page and no globals; tested with plain node |
| `src/parts/` | the page's glue only: WebGL (shaders, buffers, drawing), the DOM (panel, anatomy page), pointer input, `localStorage`; the files share one scope, in name order |
| `src/page.html` | markup and styles; `/*SCRIPT*/` marks where the code goes |
| `build.js` | joins them into `sand-pet.html` |
| `test/run.js` | module tests |
| `test/page.test.js` | the bed, the camera, the settings record, the status line |
| `test/day.test.js` | the day's plan, movement and manners, each alone |
| `test/keep.test.js` | its keeping, growing, attention and body, each alone |
| `test/draw.test.js` | the cube in the hand, the hand on the glass, the real grains' numbers, the anatomy table, the panel's lines, the shaders as text |
| `test/creature.test.js` | the creature run with no page: a whole life, sped up |
| `test/engine.test.js` | the engine contract: every engine against the same facts; the three views |
| `test/echo.test.js` | Echo's own tests of its solver, on the copies (`node --test`) |
| `test/browser.js` | opens the built page in headless Chromium (needs Playwright; skipped without it) |

Modules: `util`, `forms` (the two families, corporeal creatures and incorporeal blob forms; how each holds its grains;
the light-form), `limbs` (one chain model, ten uses, every form's limb roles), `matter` (what the bed is made of: fifteen qualities that act on each other, eighteen consistencies, `derive()` for the
engine's numbers; the map of the whole field is `docs/sand-pet/MATTER.md`), `grains` (the bed as real particles: position-based dynamics, every grain a ball that rolls, slides, stacks and pours by
the matter's friction, cling and thickness; read back into the height map for everything else), `anatomy` (a body the user makes: marks to nodes and lines, drawing style to traits, the record `vrg-sandpet-anatomy` v1), `morph` (its heart, and the change of form that runs on it: a set number of beats, never a set time), `spider` (the manners of a jumping spider: gaze in jerks, a cocked head, bobs, a waved front pair, a watched hand, the pounce), `plates` (its shell: patches on some bones, from step 8, the trunk first; never one skin all over), `arms` (in the blob forms every arm acts for itself, as an octopus's do: drift, reach, feel about, curl in; the
body follows where they agree), `chain` (the weight of a limb: every joint has inertia, so the body's movement
runs down the limb and arrives late at the tip), `skeleton` (also the spine: a rope behind the head that the body bends along, and the roll about its own length; the
invisible inside: bones with radii and weights, per form, plus limbs and inner swarms), `field` (the grains: none has a
fixed place; they gather, hover and orbit round the bones, are shed by movement, and new ones condense in its aura, nearest first, in a tempo), `mind` (the small movements before
an action: it notices, looks, a flash crosses its inside, it gathers; and the idle gestures: glances, twitches, pauses,
dropped thoughts, reveries in which a limb does what it did in another form), `growth` (25 steps,
four tiers, inner swarms), `needs` (attention, rest, curiosity; care; mood), `life` (the saved record, the fade clock,
time away), `day` (what it means to do next: its day for the home it is in, and what overrides it), `move` (how it gets there: steering, facing, the bank and the roll), `manners` (its own use of `spider`: the hand as it sees it, the push of a pounce), `tend` (its keeping: care, needs and mood, fading, sleep and waking), `develop` (what growing does: grains, limbs, the forms and limb uses it knows; its limbs choosing their use), `aware` (its mind and its arms), `body` (its skeleton in the world, its spine, its grains and shell, and the numbers the page draws from), `creature` (the entity whole, with no page; it holds the state and the order of a frame and calls the others: `newCreature({ S, life })` and `C.step(dt, env)`; the page gives it the world each frame
(time, the bed's height, how fluid, the camera, the hand) and draws what comes out, and a test does the same), `bed` (the light engine: one height per cell), `view` (the camera's
arithmetic), `settings` (what is chosen, as the record `vrg-sandpet-settings` v1), `say` (the status line in words).

`fields` (a small sheet of living pattern: Gray-Scott spots or Swift-Hohenberg stripes that form by themselves from a seed, drift slowly and dissolve when
the reaction is turned down; `plates` lays the skeleton on it and the bones under the pattern get their patch of shell first).

`grains` also lets grains at rest sleep (not moved, not solved, woken by a neighbour that moves, a push, a tilt or a knock), and the page draws each ball as
up to 64 fine grains (`fine` in the settings); the way to many more real grains is in `docs/sand-pet/PARTICLES.md`.

Since 2026-12-23 also: `cube` (the home in the hand: the turn between sand and fluid, the swirl and the shake, the pull from the tilt), `hand` (what a drag, a pinch,
the wheel and a tap mean; the ray from a touch into the cube), `sand` (what the real-grain engine is told each step), `table` (the anatomy page's arithmetic: screen to body
and back, a mark under a steadied hand, what one, two or three taps do), `shaders` (every GLSL program as text; a test checks that each uniform the page sets and each
attribute it feeds is declared), and the panel's and the anatomy page's sentences in `say`.

What is left in parts is glue, and only the browser test covers it: compiling the shaders and the draw calls themselves (`40-gl`, `80-loop`), the event listeners
(`50-hand`, `70-panel`, `75-anatomy`), the 2D drawing of the anatomy table, and `localStorage`. A check that the shaders compile needs a real GPU context, so it stays there.

## Two worlds, one exchange, three views (2026-12-24)

The cube with its matter, and the creature, are two things worked out apart. Each can be stepped and drawn alone.

| World | Its modules | It is told | It tells |
|---|---|---|---|
| the cube and its matter | `engine` (the contract and the engines), `bed`, `grains`, `echo`, `echo-glsl`, `matter`, `sand`, `cube` | the pull, the rattle, how fluid, the room, the matter, the creature's ball (`push`) | the height map, how fluid each cell is, how busy it is (`BED.h`, `BED.lq`, `BED.act`) |
| the creature | `creature` and the modules it calls | the bed's height and how fluid it is where it is, the hand, the camera | the ball of its body (`mote`, `EN.push`), how many grains it holds and where the ones it shed landed (`pool.js`) |

That table is the whole exchange: the creature never reads a grain of the bed, and the bed never reads a bone.

The page shows them three ways (`view` in the settings, the "Its home" buttons, `#view=both|cube|pet` in the address):
**Together** (the creature in the cube, each feeling the other), **Cube alone** (the creature is neither stepped nor drawn,
and gives no push), **Creature alone** (open space: no engine runs). `S.cube` and `S.pet` follow the view (`applyView`).

### One pool (`pool.js`, 2026-12-24)

The bed's grains and the creature's are one mass. An engine's `n` is the whole of it; the bed holds `n - held`, where `held`
is what the creature's body has out of it now. Each frame the creature's side tells the cube two more things: `world.held`
and `world.gave` (where grains it shed came to rest); the engine keeps the count true, a few grains a step (`poolPlan`).

- A grain that condenses on the body is one that left the bed; a grain it sheds falls, lands, and is set down in the bed there.
  As it grows the bed stands lower; when it fades and falls apart the bed is whole again.
- In the cube the creature draws only the grains that are on it or falling: one at rest is a bed grain, drawn by the bed.
- Where the bed's grains are coarser than the creature's, one bed grain is worth several of its grains (`worthOf`: 1 from
  32 768 bed grains up; a whole body is at most a quarter of the pool).
- How each engine does it: `gpu` and `echo` park the highest-numbered grains far above the bed, in no cell, and set the ones that
  come back down at their landing places (the update pass); `grains` takes the grain nearest the creature out and wakes the ones
  round the gap; `bed` keeps the room of the grains that are in it.
- Creature alone: there is no bed, so the pool is not kept there; its grains at rest lie on the floor as before.

Not yet: on the graphics card the grain that leaves is the highest-numbered, not the nearest to the creature (at first those
are the top of the bed; after stirring, anywhere).

### The engine contract (`engine.js`)

An engine is an object: `kind`, `n` (its grains, 0 for none), `fresh(world)`, `step(dt, world)` returning how fluid the bed is,
`stir(x, y, z)` (a finger), `dispose()`, and `grains()` when the processor holds grains the page can draw. It writes the height
map into the `BED` it was made with. `checkEngine` says what is missing. `test/engine.test.js` checks every pure engine against the
same facts (half a cube stands half high, tipped sand keeps a slope, a fluid lies level, more room stands higher, nothing leaves the glass).

| Engine | Where | What |
|---|---|---|
| `gpu` "Fine grains" | `parts/45-gpu.js` over `echo-glsl` | Echo's Homokkocka solver on the graphics card: 4 096 to 65 536 grains, each with its own phase |
| `echo` | `engine.js` over `echo` | the same rules on the processor: the reference, and what the tests run |
| `grains` "Real grains" | `engine.js` over `grains` | the processor's balls (1 500 to 9 000), with cling, sleep and the true fluid |
| `bed` "Flowing bed" | `engine.js` over `bed` | one height per cell: the lightest |

`echo.js` and `echo-glsl.js` are copies of the Founder's own `homokkocka.js` and `homokkocka-glsl.js` (living-space3d, commit 10b91d2),
headers kept, every change listed in each file's note; they are not reformatted, so they can be compared with the originals.
`test/echo.test.js` is Echo's own 13 tests run against the copies. The build wraps each as one object (`ECHO`, `ECHOGL`), so their
names meet no other module's. A device with no float render targets gets `grains` in place of `gpu` and is told; one that cannot
keep up is given fewer grains, and told.

Not yet in the `gpu` engine: cling and clumps (Echo's rules have friction and damping only), the swirl as the frame turning
(only the pull and the rattle are passed), and a change of the room the sand takes pours the bed anew.

## Commands

```bash
node SandPet/build.js            # write sand-pet.html
node SandPet/build.js --check    # exit 1 when sand-pet.html is stale
node SandPet/test/run.js            # module tests
node SandPet/test/page.test.js      # bed, camera, settings, status line
node SandPet/test/day.test.js       # its day, movement, manners
node SandPet/test/keep.test.js      # tend, develop, aware, body
node SandPet/test/creature.test.js  # the creature with no page
node SandPet/test/browser.js     # the page in a browser
```

After any change under `src/`: build, then `npm test` in `SandPet/` (the three node suites) and the browser test. `sand-pet.html` is committed, and `test/run.js` fails when it is stale.

## Rules

- No dependency, no network: the tests refuse an outside address in the page.
- A module takes what it needs as arguments. Only parts touch the page, WebGL or `localStorage`.
- Built, every module and part shares one scope: a top-level name must be unique across all of them (the build test does not catch a clash; `node --check` on the built script does).
- The settings record is `{ "format": "vrg-sandpet-settings", "version": 1 }` (`settings.js`); a record saved before it had a name is still read.
- The saved record is `{ "format": "vrg-sandpet-life", "version": 2 }` (`life.js`). Version 1 is still read; any other
  format or version is refused and a new life starts. Change it only with a new version.
- Needs never punish: an empty need changes what the entity does and slows growth. Text about time away carries no blame.
- The sliders for growth, needs and days unattended are there to try things without waiting. They belong to the Lab
  profile once profiles exist.

## Not yet

Not in the START registry or the catalogue: whether this is a tool is the Founder's call (outline, decision 4). Not run on
a real phone. The cube's sand is a height-map stand-in until Echo's Homokkocka solver can be read.

## Formatting

The sources are formatted with Prettier 3 (`npx prettier@3 --print-width 150 --single-quote --write src test build.js`;
`src/parts/10-start.js` and `80-loop.js` open and close one shared block, so they are not whole files to a formatter:
leave the first alone and wrap the second before formatting). Prettier is not a dependency: nothing here needs it to build or run.
