# Ködkamra

The point-cloud stage: one primitive (the cloud), eight seams, forks behind every seam. The plan is
`docs/kodkamra/PLAN.md`, the seams and what each owes are `docs/kodkamra/CONTRACTS.md`. Working name (plan Q1).

**State (2026-12-26):** P0 and work packages KK-01 to KK-07 are built: the modules below, tested with plain node, and
the stage page `kodkamra.html` (one file, no library, no network; open it in a browser with WebGL2). Not yet in the
START registry or the catalog: KK-08 needs the H: session, where the checks can resolve the registry's paths.

## Layout

| Path | What |
|---|---|
| `src/modules/` | ES modules with no page and no globals; every top-level name is unique across them, so a single-file build can join them later |
| `src/parts/` | the page's glue only, sharing one scope in name order: WebGL (`20-stage`), the controls, the pointer, a dropped file, the frame (`30-page`) |
| `src/page.html` | markup and styles; `/*SCRIPT*/` marks where the code goes |
| `build.js` | joins them into `kodkamra.html`; refuses a top-level name declared in two modules |
| `test/*.test.js` | `node --test` files, one per seam; `contracts.test.js` lists as todo what the unbuilt seams still owe |
| `test/browser.js` | opens the built page in headless Chromium (needs Playwright; skipped without it): the only cover of the glue |
| `tools/to-cloud.js` | any readable source as a `.vcloud` file |

| Module | Seam | What |
|---|---|---|
| `cloud.js` | S1 | the cloud: n points and named columns (`P` must be there; `Cd`, `size`, `v`, `N` have stated defaults; any other column is free); subset, merge, bounds, `checkCloud`; the file `vrg-cloud` v1 (`packCloud`, `readCloud`) |
| `sources.js` | S2 | `SOURCES`: `ply` (ASCII and binary little-endian), `xyz`, `colmap` (`points3D.txt` and `.bin`), `house3d` (the Sketcher's `vrg-house3d` record, in metres once its scale is set), `mesh` (a mesh sampled evenly by area), `shape` (box, sphere, torus, disc of a known size); `writePly` |
| `recipe.js` | S3 | the record `vrg-recipe` v1: nodes of operators, a stack or a graph in one format; `evaluate(recipe, t, { assets, cache })`, seeded, with a cache that works out again only what is downstream of a change; `OPS`: shape, asset, transform, crop, thin, jitter, colour, attract, upright, fit, merge |
| `morph-paired.js` | S7 | `MORPHS.paired`: both clouds in order along a space-filling curve, the k-th to the k-th, with stagger and swing, on beats; `M.card()` is what a graphics card needs to work the same change out |
| `look.js` | S6 | the record `vrg-look` v1; `LOOKS.sprites`: WebGL2 program text, the columns it draws from, the uniforms it wants set (no graphics card is touched here). A look's body reads its point through `kPoint()`, so one body draws a cloud (`POINT_GLSL`) or a change (`MORPH_GLSL`) |
| `camera.js` | S7' | the stage's arithmetic: the orbit camera, its matrix, where a point falls on the screen, the fitting distance, what a drag does, `pickPoint`, the glass's edges |
| `scenes.js` | | the recipes the page starts with (house, ring, ball, slab, a loaded file), each upright and fitted so any two can be morphed |
| `director.js` | S8 | a patch names one setting of the recipe or the look; `checkPatch`, `applyPatch`; the list of what was done (`histDo`, `histUndo`, `histRedo`; one gesture is one step); `panelOf(state)`: every setting as a control, read from the operators' and the look's own schemas |
| `contracts.js` | all | the seams' checks for sources, solvers, backends, looks, morphs, stages and patches |
| `kk-util.js` | | the seeded generator, the curve, and the one description of settings (`checkParams`, `fillParams`) that operators, looks and morphs share |

## Commands

```bash
node Kodkamra/build.js                                    # write kodkamra.html (--check: exit 1 when it is stale)
cd Kodkamra && npm test                                   # the build check and every module test
cd Kodkamra && npm run test:browser                       # the built page in headless Chromium, with frame costs at three counts
node Kodkamra/tools/to-cloud.js <file> [out.vcloud]       # points3D.txt/.bin, .ply, .xyz or a Ház 3D .json as a cloud file
```

## The page

`kodkamra.html`: a cloud in a glass box. Drag to turn it, scroll or pinch to come closer, tap a point to read it.
**Become** changes it into another scene over the chosen number of beats (90 a minute), from wherever it is, even half
way through a change. **Light** adds the points up as light, **Shimmer** lets them wander in place, **Turn** is the slow
orbit that shows the depth. **Settings** opens the panel: the look and every node of the scene's recipe, each setting a
control drawn from its schema (a slider, log where the range is a thousandfold; a number, a choice, a colour, three
numbers). Every control hands over a patch; one the scene cannot be worked out with is refused in words and changes
nothing; **Undo** and **Redo** (Ctrl+Z, Ctrl+Shift+Z) walk back through all of them, the Light and Shimmer buttons
included. A setting that makes a scene move (the slab's jitter given a speed) is worked out every frame. **Open a file** (or a drop) takes a `.ply`, `.xyz`, `.vcloud`, `points3D.txt/.bin` or a
Ház 3D `.json`, stands it upright, fits it to the glass and becomes it. The address can set it up:
`#scene=ring&n=200000&turn=0&morph=cpu`.

A change is worked out **on the graphics card**: the morph plan hands over both clouds in the pairing's order with each
point's swing and lateness once (`M.card()`), and the look's vertex program mixes them (`MORPH_GLSL` in `look.js`), so a
frame of a change costs the processor nothing but one number. `#morph=cpu` in the address works it out on the
processor every frame instead (`M.at(u)`, the reference). The two are held together twice: a node test works the card's
arithmetic out in single precision against `at(u)` (to a hundred-thousandth), and the browser test draws both at five
moments and compares the pictures. Real frame rates are still to be measured on a real card: the cloud session renders
in software, where the "card" is the processor too and the card's way is no faster.

## In a few lines

```js
import { evaluate, stackRecipe } from './src/modules/recipe.js';
import { readHouse3d } from './src/modules/sources.js';
import { pairedPlan } from './src/modules/morph-paired.js';

const house = readHouse3d(text); // a house from the Sketcher's Ház 3D
const scene = evaluate(stackRecipe([['asset', { name: 'house' }], ['colour', { by: 'P', part: 1 }]]), 0, { assets: { house } });
const ring = evaluate(stackRecipe([['shape', { shape: 'torus', n: scene.n, size: [3, 0.8, 0] }]]));
const M = pairedPlan(scene, ring, { beats: 4 });
const frame = M.atBeat(1); // a cloud, a quarter of the way
```

## Rules

- Data crosses seams, code does not: a source hands over a cloud, a look and a recipe are records.
- Nothing changes a cloud it is given. A call hands back a new cloud and may share an untouched column.
- The processor module is the truth; a graphics-card version of anything is a second implementation that must agree with it.
- Every control is a patch (`director.js`): nothing sets a recipe or a look directly, so everything can be undone.
- A new fork is one file behind one seam plus one line in that seam's registry (`SOURCES`, `OPS`, `MORPHS`, `LOOKS`),
  and is done when the seam's check and its shared facts pass.
- A cloud of a real client's house stays out of the repo.
