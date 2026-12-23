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
