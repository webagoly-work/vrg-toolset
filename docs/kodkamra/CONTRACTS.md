# Ködkamra: the seams and what each owes

*2026-12-26. The contracts of `PLAN.md` §3 as they stand in code. A seam is a check (it answers `''` or says what is
missing) and a list of facts every fork behind the seam must pass. "Held" means a test holds a fork to the fact today;
"todo" means the fact is listed in `Kodkamra/test/contracts.test.js` and waits for its seam to be built.*

| Seam | Check | Registry | Built forks |
|---|---|---|---|
| S1 Cloud | `checkCloud` (`cloud.js`) | | A Columns |
| S2 Source | `checkSource` (`contracts.js`) | `SOURCES` | A Photos: `colmap`, `ply`, `house3d` · B Models: `mesh` · C Procedures: `shape` · also `xyz` |
| S3 Recipe | `checkRecipe`, `checkOp` (`recipe.js`) | `OPS` | A Stack, and B Graph's file format and evaluation (no editor) |
| S4 Solver | `checkSolver` | | none (the Sand pet's four engines are the model; they move over at P3) |
| S5 Compute | `checkBackend` | | the processor, as plain modules; for the morph also the graphics card (WebGL2, in the look's vertex program) |
| S6 Look | `checkLook` (`look.js`), `checkLookKind` | `LOOKS` | A Sprites |
| S7 Morph | `checkMorph`, `checkMorphPlan` | `MORPHS` | A Paired, on the processor (`at(u)`) and on the card (`card()` + `MORPH_GLSL`) |
| S7' Stage | `checkStage` | | A Own page (`kodkamra.html`; arithmetic in `camera.js`) |
| S8 Director | `checkPatchShape`, `checkPatch` (`director.js`) | | A Panel, generated from the schemas |

## The records

Each opens with `format` and `version`, and its reader refuses a format or a version it does not know.

| Record | Shape |
|---|---|
| `vrg-cloud` v1, in memory | `{ format, version, n, units, up, columns: { name: { size, type, data } } }`; `type` is `f32`, `u8` or `u32`; `up` is one of `x y z -x -y -z` |
| `vrg-cloud` v1, as a file (`.vcloud`) | one line of JSON (`format`, `version`, `n`, `units`, `up`, `columns: [{ name, size, type }]`), padded with spaces to a multiple of 8 bytes and ended by a newline; then each column's bytes in that order, little-endian, each padded to a multiple of 4 |
| `vrg-recipe` v1 | `{ format, version, seed, nodes: [{ id, op, params?, in? }], out? }`; a node reads the node before it unless `in` names what it reads; a node may read only nodes before it |
| `vrg-look` v1 | `{ format, version, kind, params }` |

A missing column reads as its default: `Cd` white, `size` 1, `v` and `N` zero. Any other column must be there to be read.

## The facts

| Seam | Fact | State |
|---|---|---|
| S1 | the round trip through the file is exact, for every column type and for an empty cloud | held |
| S1 | a subset keeps every column in step | held |
| S1 | a missing column has a stated default; one with none is refused | held |
| S1 | fork B: the same columns held on the graphics card read back equal | todo |
| S2 | a known object comes back at its known size and place within a stated error: a sampled 2 × 1 × 0.5 m box within 2 mm; each shape within 2 cm; the Sketcher's scan of a 4 × 3 × 2.6 m room within 5 cm along the floor and 10 cm in height | held |
| S2 | text and binary forms of one source give the same cloud (COLMAP) | held |
| S3 | the same recipe and seed give the same cloud, byte for byte | held |
| S3 | changing one node works out again only that node and what reads it; only an operator asked to move follows the time | held |
| S3 | no operator changes the cloud it is given | held |
| S3 | what cannot run is refused before anything runs, and says why | held |
| S4 | half a cube of grains stands half high; a fluid lies level; nothing leaves the glass | todo |
| S4 | the count of points is conserved, and so is heat | todo |
| S4 | two solvers share a scene through an exchange table | todo |
| S5 | one kernel gives the same numbers on every backend as on the processor, within a tolerance | held for the morph: the card's arithmetic in single precision agrees with `at(u)` to 1e-5 (`morph.test.js`), and the drawn pictures agree at five moments, under 2% of lit pixels differing (`browser.js`); todo as a general backend seam |
| S6 | every uniform a look wants set, and every attribute it feeds, is declared in its program text, and nothing is declared that is never set or fed; the same for its program for a change; one body draws both | held |
| S6 | a reference frame matches within a tolerance; a frame budget holds at a stated count | todo (needs a graphics card) |
| S7 | `at(0)` is A and `at(1)` is B, place and colour, as sets of points | held |
| S7 | the count is the greater of the two and the difference is declared; no point of either cloud is lost | held |
| S7 | no point leaves the box round A and B on the way | held |
| S7 | the same seed plans the same change | held |
| S7 | a change begun half way through another starts from exactly where the points are | held (`browser.js`) |
| S7 | any two of the page's scenes can be morphed, and the way stays inside the glass | held |
| S7' | the cloud's centre stays fixed under orbit | held, in arithmetic (`stage.test.js`) and on the drawn page (`browser.js`: the lit pixels' middle, from four sides) |
| S7' | pick returns the point drawn under the pointer: the nearest of those whose disc covers it, none in empty space | held, in arithmetic and by a real click on the page |
| S7' | from the fitting distance the glass is wholly on the screen, wide or tall | held |
| S8 | an invalid patch changes nothing and says why (a value outside its schema; and on the page, a setting the scene cannot be worked out with) | held |
| S8 | every patch can be undone, back to the very same scene point for point, and redone; one gesture is one step | held |
| S8 | every setting of the look and of every node is a control; every control's default, ends and choices are patches the schema takes | held |

## Adding a fork

1. One file in `Kodkamra/src/modules/`, its top-level names prefixed with its own (`brushDraw`, `transportPlan`).
2. One line in the seam's registry.
3. The seam's tests already loop over the registry, so the new fork is held to the facts as soon as it is registered.
   Add a test only for what is the fork's own (as "the pairing is part to part" is for the paired morph).
