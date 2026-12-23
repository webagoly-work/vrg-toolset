# Sand pet

An offline, Tamagotchi-like entity made of grains. It joins Raj (the particle gizmo) and Living Space 3D's transforming
sand. A sideline; the plan is `docs/sand-pet/OUTLINE.md`, the research `docs/research/2026-12-23_sand-pet-lineage/`.

`sand-pet.html` is the whole thing: one file, no library, no network. Open it in a browser with WebGL2.

## Layout

| Path | What |
|---|---|
| `src/modules/` | ES modules with no page and no globals; tested with plain node |
| `src/parts/` | the page's own code (WebGL, the cube, the hand, the loop); the files share one scope, in name order |
| `src/page.html` | markup and styles; `/*SCRIPT*/` marks where the code goes |
| `build.js` | joins them into `sand-pet.html` |
| `test/run.js` | module tests |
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
time away).

## Commands

```bash
node SandPet/build.js            # write sand-pet.html
node SandPet/build.js --check    # exit 1 when sand-pet.html is stale
node SandPet/test/run.js         # module tests
node SandPet/test/browser.js     # the page in a browser
```

After any change under `src/`: build, then both tests. `sand-pet.html` is committed, and `test/run.js` fails when it is stale.

## Rules

- No dependency, no network: the tests refuse an outside address in the page.
- A module takes what it needs as arguments. Only parts touch the page, WebGL or `localStorage`.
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
