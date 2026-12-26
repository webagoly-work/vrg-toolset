# Ködkamra

The point-cloud stage: one primitive (the cloud), eight seams, forks behind every seam. The plan is
`docs/kodkamra/PLAN.md`, the seams and what each owes are `docs/kodkamra/CONTRACTS.md`. Working name (plan Q1).

**State (2026-12-26):** P0 and work packages KK-01 to KK-05 are built: the modules below, tested with plain node.
There is no page yet (KK-06), so nothing is in the START registry or the catalog (KK-08).

## Layout

| Path | What |
|---|---|
| `src/modules/` | ES modules with no page and no globals; every top-level name is unique across them, so a single-file build can join them later |
| `test/` | `node --test` files, one per seam; `contracts.test.js` lists as todo what the unbuilt seams still owe |
| `tools/to-cloud.js` | any readable source as a `.vcloud` file |

| Module | Seam | What |
|---|---|---|
| `cloud.js` | S1 | the cloud: n points and named columns (`P` must be there; `Cd`, `size`, `v`, `N` have stated defaults; any other column is free); subset, merge, bounds, `checkCloud`; the file `vrg-cloud` v1 (`packCloud`, `readCloud`) |
| `sources.js` | S2 | `SOURCES`: `ply` (ASCII and binary little-endian), `xyz`, `colmap` (`points3D.txt` and `.bin`), `house3d` (the Sketcher's `vrg-house3d` record, in metres once its scale is set), `mesh` (a mesh sampled evenly by area), `shape` (box, sphere, torus, disc of a known size); `writePly` |
| `recipe.js` | S3 | the record `vrg-recipe` v1: nodes of operators, a stack or a graph in one format; `evaluate(recipe, t, { assets, cache })`, seeded, with a cache that works out again only what is downstream of a change; `OPS`: shape, asset, transform, crop, thin, jitter, colour, attract, merge |
| `morph-paired.js` | S7 | `MORPHS.paired`: both clouds in order along a space-filling curve, the k-th to the k-th, with stagger and swing, on beats |
| `look.js` | S6 | the record `vrg-look` v1; `LOOKS.sprites`: WebGL2 program text, the columns it draws from, the uniforms it wants set (no graphics card is touched here) |
| `contracts.js` | all | the seams' checks for sources, solvers, backends, looks, morphs, stages and patches |
| `kk-util.js` | | the seeded generator, the curve, and the one description of settings (`checkParams`, `fillParams`) that operators, looks and morphs share |

## Commands

```bash
cd Kodkamra && npm test                                   # every module test (node --test test/*.test.js)
node Kodkamra/tools/to-cloud.js <file> [out.vcloud]       # points3D.txt/.bin, .ply, .xyz or a Ház 3D .json as a cloud file
```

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
- A new fork is one file behind one seam plus one line in that seam's registry (`SOURCES`, `OPS`, `MORPHS`, `LOOKS`),
  and is done when the seam's check and its shared facts pass.
- A cloud of a real client's house stays out of the repo.
