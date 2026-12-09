# R1 — Core & model + Interaction: review (P1)

**Family:** Core & model + Interaction · **Modules:** `00-core.js` 224 · `00b-i18n.js` 64 · `01-schema.js` 279 ·
`02-state.js` 342 · `03-geometry.js` 408 · `11b-backup.js` 595 · `08-interaction.js` 820 (2 732 lines, census) ·
**Commit:** 60b65b5b · **Date:** 2026-12-10 · **Reviewer:** R1 (night run)

red-teamed: 2026-12-10, 17 confirmed, 0 refuted, 1 plausible

*Read-only review. Every `file:line` is at 60b65b5b (`src/` is unchanged at the night branch's 4c487d3b). Figures are
from `docs/planner-2/census/census.json` (`modules[].lines/fanIn/specs/writes/uses`). The census's model-write
heuristic undercounts this family; §2 lists the real write sites, found by reading the code.*

## 1. What the family is responsible for

This family is the base of the whole program. Every other family reads it.

- **`00-core`** holds the projection maths and the camera (`project`, `planToBase`, `baseToPlan`, the camera presets).
  It also holds the fixed three-storey table (`ORD`, `LH`, `DROPC`, `SLABS`), the building model as globals (`B`,
  `WALLS`, `ROOMSB`, `SLAB`, `ROOFS`, `SNAP`, loaded by `loadBuilding`) and the example house and garage.
- **`01-schema`** holds ids (`IDPRE`, `ensureIds`, `copyRecord`, `byId`), the device↔path-node link API
  (`devLinks`/`setLink`/`addLink`/`pruneLinks`), `migrate()` with duplicate-id repair, a derived `connectivity()`
  graph and `validate()` with the `VALIDATORS` hook.
- **`02-state`** holds the `state` object, the document `data` (`02-state.js:339`), layers, the keyboard layouts,
  several domain tables, the object catalogue, the height guides and the second circuit model (the circuits sidebar).
- **`03-geometry`** does snapping, wall geometry, floor polygons, the wall-refine planner and room creation.
- **`08-interaction`** handles every pointer, keyboard and touch event, the selection model, the gizmo and the format
  painter. It also holds two adapters, `PLANNER_CAM` and `PLANNER_INPUT`, for the phone and the gamepad.
- **`00b-i18n`** is the `t(key, hu)` seam.
- **`11b-backup`** is a self-contained bundle export and import of the whole localStorage library (`VBACKUP`).

**Entry points.**
- It registers no actions (census `actions` 0 for all seven modules). It starts the base tools through `setMode`
  (`08-interaction.js:23`) and `TOOLKEYS` (`:295`).
- **Fan-in** (census): `02-state` 83, `08-interaction` 77, `00b-i18n` 69, `00-core` 56, `01-schema` 53,
  `03-geometry` 44, `11b-backup` 0. The most-read names include `data`, `state`, `ORD`, `LH`, `WALLS`, `dz`,
  `planToBase`, `baseToPlan`, `byId`, `ensureIds`, `devLinks`, `linkTargets`, `snap`, `cableSnap`, `t` and `$`.
- **The fan-in figures are inflated.** `$` lives in `08-interaction.js:10`, so every DOM lookup anywhere counts as a
  read of the interaction module. `t` matches every local variable named `t` (for example `01-schema.js:222`).

## 2. The model it touches

The document is split. The **`data`** object (`02-state.js:339`) holds 14 collections plus `noteHide`. Two more
collections are added at load time by `11c-wf-keys.js:11-17` (`stdHeights` K, `eloPresets` E). The building geometry
lives **outside** `data`, in globals (`00-core.js:213`). The table below says, for each store, what covers it:

- **ids:** `ensureIds` (`01-schema.js:29-44`);
- **undo:** `snap_`/`applySnap` (`11-controls.js:159-179`);
- **save:** `sessionObj` (`12-boot.js:301-304`);
- **migrate:** `migrate` (`01-schema.js:106-142`), run by `applyProjectData` (`12-boot.js:231`) and `restoreSession`
  (`12-boot.js:313`).

| collection / state | reads | writes (this family; `file:line`) | invariants it relies on | invariants it enforces |
|---|---|---|---|---|
| `data.devices` (D) | everywhere | 08-interaction: drag `:241`; `swMap` `:112` (**no undo**); gizmo via `pSetC/pSetZ/pRot/pSetWD` (`12-boot.js:61-96`) at `:197-236`; group move/rotate `:51`, `:54`; Shift-nudge `:348-349`; format painter `:320`; delete `:380-388`, `:425` (`removeHit`, `09-menus.js:89`); clone `:175`, `:389-391`; place `:130` → `05k:290`, `:438` → `05-totals:105`; route pick `:114` → `10-lamps:317` (writes `sec.circuits`) | ids before snapshot; glued nodes follow the box | none: a plan-view move never moves linked nodes (F2) |
| `data.paths` (P, nodes n) | engine, render, editors | 08-interaction: draft `:129` → `05k:297` (undo at draft start); Backspace `:419`; `finishPath` `:519-524` pushes, lowers node heights by `zoff`, adds links (`linkMarkedNodes`). 01-schema: `migrate` rewrites `sec.circuits[].dev` `:127-129`; `repairDupIds` moves entries `:179` | `sections.length = nodes.length − 1` (checked only in `validate`, `01-schema.js:252`) | id on finish (`:524`) |
| `data.cables` (C, legacy "Kábelek (régi)", `02-state.js:47`) | render, totals | `:128` (undo at draft start), `:420`, `finishCable` `:457` | — | nodes carry no ids (`ensureIds` gives node ids to `paths` only, `01-schema.js:37`) |
| `data.notes` (N) | render | `:149` push; drag `:242` | — | — |
| `data.measures` (M) | render | `:151` push; `pSetC` `12-boot.js:64` | — | **ids never persist**: a record is a bare array (F8) |
| `data.openings` (B) | render, wall editor | `:148` push (no `ensureIds`); drag `:239-240`; format `:320`; rotate | host wall found by proximity (`opnHost`, `04-render.js:767`) | — |
| `data.objects` (O) | render, lamps | `:139` → `12-boot.js:194`; wall snap `:200-211`; drag `:243`; lift `:396-397`; side flip `:426-433` (**no undo**) | lamp body ↔ device by `genId` (`:383-384`) | deletes the generated body with its lamp (`:383`) |
| `data.roofs` (R) | render | `:147` → `04-render.js:507-511`; drag `:244` (missing from the census's write list) | — | — |
| `data.floors` (F) | rooms, totals | `finishFloorDraft` `:501-508` → `addFloorPoly` `03-geometry.js:158`; `floorFromWalls` `:510-518`; `createRoom` `03-geometry.js:364`; `addFloor` `:195-197`; gizmo `pSetC` | — | area ≥ 0.1 m² (`03-geometry.js:159`) |
| `data.circuits` (A) | 05j, validate | — (05j) | `members[]` = device ids | — |
| path-section circuits `sec.circuit` / `sec.circuits[]` | sidebar, totals, engine | `02-state.js:133-136` (delete), `:138-142` (edit), both unscoped `pushUndo()` | identity = `num\|name` string (`02-state.js:109`) | — |
| `data.stdHeights` (K), `data.eloPresets` (E) | 08j, 08o | — | registered into `UKEYS`/`IDPRE` at load (`11c-wf-keys.js:11-17`) | — |
| `WALLS[l]` (W ids, outside `data`) | snapping, render, refine | `:132` erase; `addWall` `:137` → `03-geometry.js:149-153`; drag `:245-249`; format thickness `:322-323`; delete `:382`; `setWallGeom` `03-geometry.js:83-91`; `createRoom` `03-geometry.js:367` | the selection holds a wall **reference**, re-resolved by id after undo (`11-controls.js:183-188`) | **undo + save keep only `{id,h,z0,name,mat,layer}`** (`wr`/`rectArr`, `00-core.js:190-191`) |
| `ROOMSB[l]` (Y ids), `ROOFS[l]`, `SLAB[l]`, `GHOST[l]` (building) | rooms, render | `loadBuilding` `00-core.js:214-222` | — | **not in undo** (`snap_` takes only `__walls`, `11-controls.js:164`); saved through `B` (`12-boot.js:302-304`) |
| `LH`, `DROPC`, `SLABS`, `GAP` | everywhere (`dz`, `wallH`) | `LH` from the inputs `11-controls.js:98,111,112`; `loadBuilding` `00-core.js:215` | `LH` = `B.heights` | **no undo for `LH`**; `SLABS` only by opt-in scope `__slabs` (`11-controls.js:166`) |
| `layers`, `stacks` (`02-state.js:52-53`) | every renderer | 05l/05m | — | undo only by opt-in scope `__layers` (`11-controls.js:165`) |
| `state` (`02-state.js:10-15`) | everywhere | everywhere | — | saved **whole**, view and document together (`12-boot.js:304`) |
| selection `selected`, `selMulti` (`08-interaction.js:36-37`) | inspector, actions | 08-interaction throughout | handle `{t,i}` = **array index** | `reselectAfterSnap` only checks the index range (`11-controls.js:189-190`) |

**Undo, save, ids, migration per write.**
- **Undo:**
  - Every `pushUndo` in `08-interaction` is unscoped. That is 18 call sites with no scope and 2 scoped ones (`UNDO_SCOPE.floor`,
    `:502`, `:513`; RT1-12): a whole-project deep clone per nudge, although `UNDO_SCOPE` exists (`11-controls.js:201`).
  - Three writes have no undo at all: `swMap` (`:112`), the object side flip (`:426-433`) and the storey height
    (`11-controls.js:98`).
- **Ids:** they are assigned lazily, at the next snapshot or save (`01-schema.js:27-28`). An opening, note, wall or
  floor created here has no id until then (`:148`, `:149`, `03-geometry.js:153`, `:160`).
- **Migration:** it covers `data` only. The building, `state`, layers and guides are taken as they are.

## 3. Findings against the principles

| id | principle | severity | finding | evidence (`file:line`) |
|---|---|---|---|---|
| R1-F1 | P-1 | **blocker** | **The geometry side has no single model.** Walls, building rooms, slabs, building roofs and storey heights live in globals outside `data`, while drawn floors, user roofs and openings live inside `data`. So there are two room models (`ROOMSB` with Y ids, `data.floors` with F ids: disjoint record sets, unioned at read time by `allRooms`), two roof models (fixed `ROOFS` polygons from a layout, parametric `data.roofs`), and one true double store, the storey heights (`LH` and `B.heights`, F7). No single record is stored twice (RT1-8). Each side has different undo, id and save coverage. A 2.0 geometry authority cannot be defined while half of it is outside the document. | `00-core.js:213-222`; `00-core.js:219` and `12-boot.js:257` (the only `ROOFS[l]=` writes); `10-lamps.js:356-357`; `04-render.js:133` vs `:136`; `11-controls.js:164`; `12-boot.js:302-304` |
| R1-F2 | P-1 | **blocker** | **The link between geometry and topology is partly implicit and enforced in one place only.** Besides `links`, devices are matched to nodes by coordinate coincidence: `anchorNode(graph,dv.x,dv.y)` in the duplicate-id repair and the auto-clip tolerance scan are the live cases (`connectivity()` does it too, but has no caller, F10; RT1-7). An opening's host wall is the nearest parallel wall. A glued node follows its box by **three different rules**: the surface editors move it in plan and height; `applyAutoClip` (05k) moves it in plan only, while it sets the box's height, and also drags unlinked nodes within a tolerance (RT1-5); and nothing at all happens for a plan-view drag, the gizmo, the Shift-nudge, the group move or the standards table (`stdSwap`/`stdApply` set `d.h` project-wide; RT1-6), which leave glued nodes behind, silently. | `01-schema.js:190`, `:218`, `:236-238`; `04-render.js:767-770`; `06-wall-editor.js:615-620`; `05k-room-auto.js:76-78`, `:87-88`; `08j-wf-standards.js:127`, `:135`; `08-interaction.js:241`, `:348`; `12-boot.js:61-65` |
| R1-F3 | P-1 | major | **Two circuit models.** The circuits sidebar keys a circuit by a `num\|name` string over `sec.circuit`/`sec.circuits[]` stored on path sections (wiring held on geometry records), with its own palette. `05j` keeps `data.circuits` (A ids, `members[]`) with another palette. Further topology facts sit on devices (`swMap`, `feedEp`, `links`) and path nodes (`j`). The 1.0 review's §2.11 "`data.circuits` 0 references" has moved on: it is now the second model. The sidebar's identity key is the editable `num`+`name` itself: `editCircuit` never re-keys `state.circHidden`/`state.circHi`, which are orphaned, and a rename onto another circuit's number and name merges the two (RT1-17). | `02-state.js:96-144` (`:109`, `:127-128`, `:138-142`); `05j-circuits.js:28-50`, `:34`; `01-schema.js:121-131`; `05u-arms.js:65`; `08oc-wf-alloszto.js:41` |
| R1-F4 | P-1, P-5 | major | **A deletion does not propagate to topology.** `removeHit` and the multi-delete splice by index and leave `sec.circuits[].dev`, `swMap`, `circuits.members` and `node.j` pointing at nothing. `pruneLinks` runs only on undo and in stack operations. The dangling references are visible only if `validate()` is read. Wall writes do the same to openings: an opening finds its host wall by proximity, so a wall drag or delete leaves its doors and windows behind or hostless, with no report (marks held by wall id are reported by `mark.dangling`; RT1-10). | `09-menus.js:89-92`; `08-interaction.js:380-388`; `01-schema.js:96-97`, `:258-263`; `11-controls.js:175`; `04-render.js:767-772`; `08-interaction.js:245-249`; `05n-marks.js:433-437` |
| R1-F5 | structure | major | **The collection registry is split over three files and mutated at load.** `IDPRE` is in 01-schema, `UKEYS` in 11-controls, and two keys are pushed into both by `11c-wf-keys`. `01-schema` reads `UKEYS` from a later module: calling `ensureIds` before line 153 of 11-controls throws (TDZ). The repo's `CLAUDE.md` says both lists live in `01-schema.js`, which is stale. | `01-schema.js:19-20`, `:24`, `:34`; `11-controls.js:153`; `11c-wf-keys.js:8-17` |
| R1-F6 | structure, P-5 | major | **A closed whitelist on walls silently drops fields.** `wr`/`rectArr` copy only `id,h,z0,name,mat,layer`, and every undo (`applySnap` maps `wr`) and every save goes through them. Any new wall attribute is lost on the first Ctrl+Z, with no warning. **This is live today** (reproduced in jsdom, RT1-1): the wall generator's `gen:'wfw'` mark is dropped by an undo/redo or a save/load, so the next "Falak létrehozása" no longer finds its own walls and lays a second set on top (5 → 10 walls after undo+redo, 4 → 8 after save/load). The other records are open bags (1.0 §2.2, confirmed). | `00-core.js:190-191`; `11-controls.js:177`; `12-boot.js:302`; `08d-wf-walls.js:128-133`; `08c-wf-pen.js:182` |
| R1-F7 | P-5 | major | **An edited storey height is lost on reload** (reproduced in jsdom, RT1-2: saved 3100, loaded 2700; no spec pins it). It holds on all three load paths, the legacy `bLoad` included. The edit is autosaved (`draw()` schedules it) but overwritten on load. The inputs write `LH` only. The save writes both `LH` and `B` (whose `heights` never change). The load assigns `LH` and then `loadBuilding` overwrites it from `B.heights`. The edit has no undo either. | `11-controls.js:98`, `:111-112`, `:250-251`; `12-boot.js:223`, `:227`, `:304`, `:308`, `:310`; `00-core.js:215` |
| R1-F8 | structure | minor | **A measure is a bare array**, so the id `ensureIds` sets on it is dropped by every JSON round trip. The live array keeps its id across snapshots, but a fresh M id is burnt whenever an undo/redo or a load replaces the arrays (RT1-13), and measures have no layer (they cannot be hidden or locked). | `08-interaction.js:150-151`; `01-schema.js:35-36`; `11-controls.js:168`; `09-menus.js:75` |
| R1-F9 | P-5 | major | **`validate()` is not pure and not loud.** A validator that throws is swallowed. The `arm.join` validator deletes data (`armPruneJoins`), and `validate` runs from the status bar, so a status-bar render can change the document outside undo. | `01-schema.js:264`; `05u-arms.js:65`, `:108`; `05c-actions.js:138` |
| R1-F10 | P-1, structure | major | **The "derived, never stored" graph is unused.** `connectivity()` has no caller in `src/` (only the hook and two specs). The live graphs are separate programs: `buildGraph`/`routeSections` (10-lamps), `chnGraph`, `cinGraph`, `05v-graph` and the baseline engine. `01-schema` itself depends upward on 10-lamps and 06-wall-editor. | `01-schema.js:219-239`, `:183-192`, `:230`; `10-lamps.js:290`, `:335`; `05r-channel.js:68`; `08r-cinema.js:259` |
| R1-F11 | structure | major | **The selection and the room solo mode hold array indices**, so after an undo a handle can point at a different record. Only `selected` walls are re-resolved by id. The multi-selection is never re-resolved or cleared on undo/redo: its wall handles then point at replaced objects, so a multi-Delete silently skips them and a group move edits orphans (RT1-11). 1.0 §2.3 has moved on for stored references (ids) but not for these handles. | `08-interaction.js:36-41`, `:51`, `:381`; `12-boot.js:50-52`; `11-controls.js:183-194`; `10-lamps.js:360` |
| R1-F12 | P-2 | major | **Projection and snapping read global view state and DOM events.** `camK`/`planToBase` read `state.pitch/rot`, `SC` and `CXv/CYv`. `snap`/`cableSnap`/`wallPointSnap` take a pointer event and the global `stage`. So a second viewport cannot have its own camera, and a headless step view cannot snap. | `00-core.js:78-81`, `:137`, `:156-160`; `03-geometry.js:17`, `:31-32`, `:47-78`, `:130` |
| R1-F13 | P-3 | major | **Autowork cannot use the tools' own logic.** Placement, snapping and drag live inside the stage's pointer handlers. The gamepad adapter replays synthetic pointer and key events so as not to duplicate them. An automatic step therefore has no API to call and leaves no trail. The wall-refine planner is the exception: pure, with a dry run. | `08-interaction.js:67-151`, `:718-735`; `03-geometry.js:280-346` |
| R1-F14 | P-4 | major | **A second command surface.** `PLANNER_CAM` and `PLANNER_INPUT` drive the Planner with synthetic `keydown`/`pointer*` events and direct state writes, not registered actions. Undo from the phone is a synthetic Ctrl+Z. `11b-backup` is reached through a DOM button it inserts by polling, and is not registered. (R6 seam.) | `08-interaction.js:652-660`, `:677-702`, `:736-819`; `11b-backup.js:34-38`, `:545-583` |
| R1-F15 | P-5 | minor | **Undo gaps and empty steps in interaction.** No undo for `swMap` or the object side flip. An undo step is pushed when a cable or path draft starts, even if the draft is then abandoned. | `08-interaction.js:112`, `:426-433`, `:128`; `05k-room-auto.js:297` |
| R1-F16 | structure | minor | **Interaction undo is nearly always a full deep clone** (1.0 §2.5: scoped undo exists, but this module uses it only for the two floor-draft steps; RT1-12). | `08-interaction.js` (18 × `pushUndo()`, 2 × `pushUndo(UNDO_SCOPE.floor)` at `:502`, `:513`); `11-controls.js:159-168`, `:201` |
| R1-F17 | P-1 | minor | **`finishPath` bakes a drawing concern into geometry.** It lowers every node of a new path by 30 mm per overlapping path, so the conduit's stored height is a render offset. | `08-interaction.js:458-474`, `:519-523` |
| R1-F18 | P-6 | minor | **Save envelopes are mixed.** The autosave and library entry is `{v:1,…}` with no `format`. The bundle uses `format`+`bundleVersion` (an existing style, allowed). `.vplan.json` is correct, but its importer checks no `format`. The hidden legacy `bSave`/`bLoad` write no version and load without `migrate()`, `seq` or `noteHide`. | `12-boot.js:304`, `:277`, `:279-284`; `11b-backup.js:147-148`, `:204-207`; `11-controls.js:247-251`; `shell.html:510` |
| R1-F19 | structure | minor | **`loadBuilding(o)` without `keep` clears 5 of 16 collections.** `switchBuilding` (the house and garage buttons) therefore keeps the old project's paths, floors, objects and circuits on the new building, with the old undo history. | `00-core.js:221`; `12-boot.js:17-20` |
| R1-F20 | structure | minor | **`02-state` is a grab-bag.** `state` mixes document settings (price, title block, waste, chase factor, language) with view and tool state and is saved whole. It also holds the 131-line object catalogue, the switch table, three palettes and the guides. 1.0 §2.11 remnants are still there: `state.flat` twice, the `guideOn` Proxy, `customG`. | `02-state.js:10-15`, `:58-107`, `:147-278`, `:294-295`; `12-boot.js:304` |
| R1-F21 | structure | minor | **Global-scope hazards and a census blind spot.** `$` is defined in the interaction module but read by `00-core` (the camera presets; RT1-18). `t` is a one-letter global that locals shadow. The census's short-global list misses `S`, `W`, `t` and `$`, and its write list misses `08-interaction`'s writes to devices, objects, roofs, floors and walls. | `08-interaction.js:10`; `00b-i18n.js:51`; `00-core.js:118-130`; `01-schema.js:222` |
| R1-F22 | structure | minor | **The i18n seam exists but is barely used**: 79 `t()` calls in 8 modules and about 45 English keys. 1.0 §2.10 has moved on only to the seam. | `00b-i18n.js:20-51` |
| R1-F23 | structure | minor | **The backup bundle is not in the test run** (`backup-smoke.js` is not a `spec-*`). It reloads the page after an import and stamps the browser URL and user agent into the file. | `tests/run.js:20`; `11b-backup.js:151`, `:537` |
| R1-F24 | P-5 | **blocker** | **Reloading an unsaved workspace wipes its walls and devices** (live data loss; reproduced in jsdom, RT1-3). `restoreSession()` restores the autosave, then `initWorkspace` (on `setTimeout 0`), finding no current project, calls `loadBuilding(blankBuilding())` **without `keep`**. That clears the building (walls, rooms, slabs, roofs, heights) and cables, devices, notes, measures and openings, but keeps paths, floors, objects and circuits, and the next `draw()` autosaves the half-wiped document over the good one. Any workspace never saved as a named project is hit on every reload, not only after "Új". | `12-boot.js:412`, `:381`, `:377-379`; `00-core.js:214-221`; `12-boot.js:287-289`; `04-render.js:1184` |
| R1-F25 | structure | minor | **The example buildings become the live building by reference** (reproduced, RT1-4). `loadBuilding` sets `B=o` and `ROOMSB[l]=o.rooms[l]`, so after the house or garage button, edits and every autosave write into `HOUSE`/`GARAGE`; the button then reloads the edited copy for the rest of the session. | `12-boot.js:17-19`; `00-core.js:214`, `:219`; `12-boot.js:242`, `:302-303`; `01-schema.js:43` |
| R1-F26 | P-1 | major | **Wall notes and per-surface note hiding are keyed by wall coordinates**, not by wall id (`level:x0,y0,x1,y1`). Any drag, nudge, gizmo resize, rotate, thickness change or format paint orphans the wall's notes and its `noteHide` entry silently, and a layer copy of a wall shows its notes on both copies (RT1-9). | `06-wall-editor.js:270`, `:216-217`, `:596`, `:813`; `10-lamps.js:504-505`; `05l-layers.js:393`; `08-interaction.js:245-249` |
| R1-F27 | structure | minor | **The id functions take a document but use the live building.** `ensureIds(d)` reads and writes the global `WALLS`/`ROOMSB` (W/Y ids, `seq`) whatever `d` is, and both the duplicate-id repair and `validate`'s `id.duplicate` cover `UKEYS` only, so a duplicate wall or room id is never detected (RT1-15). | `01-schema.js:29-44`, `:157-159`, `:250-251`; `08d-wf-walls.js:133` |

## 4. Keep · merge · drop for 2.0

| part | verdict | why | where it goes in 2.0 |
|---|---|---|---|
| Ids: `IDPRE`, `seq`, `ensureIds`, `copyRecord`, `byId`, `repairDupIds` | **keep** | Sound, spec-pinned (`spec-14`, `spec-31`); `repairDupIds` reports instead of guessing | the 2.0 model core, with **one** collection registry (F5) that also declares the record's shape (F6) |
| Link API (`devLinks`, `setLink`, `addLink`, `linkTargets`, `pruneLinks`) | **keep the API, move the storage** | Callers read well; storage on the device plus coincidence matching, and three disagreeing follow rules, are the P-1 problem (F2) | the P-1 link layer: explicit link records, one `move()` that propagates or reports |
| `migrate()` | **keep, restructure** | It works and is pinned; the unversioned "runs every load" steps and the building/state/layers left unmigrated are gaps | a numbered step chain over the **whole** document (F1) |
| `connectivity()` | **drop** | No caller (F10) | replaced by the one 2.0 topology graph (R3/R2) |
| `validate` + `VALIDATORS` | **keep, make pure** | One place for issues is right; side effects and swallowed errors are not (F9) | the P-5 report surface: a failing validator is itself an issue |
| Building globals `B`/`WALLS`/`ROOMSB`/`SLAB`/`ROOFS`, `LH`, `DROPC`, `SLABS` | **merge into the document** | Two room models, two roof models, two height stores (F1, F7); the building is loaded by reference and reset outside undo, which loses data today (F24, F25) | the 2.0 geometry model: walls, rooms, slabs, roofs and levels as id'd collections |
| Circuits sidebar (`collectCircuits`, `editCircuit`, `CIRCUIT_COLORS`) | **merge** | It duplicates 05j's model (F3) | 05j's id'd circuits; section entries become derived runs (R4 seam) |
| `state` | **split** | Document settings, view, tool and session state in one saved object (F20) | doc settings in the document; view state per viewport (P-2); tool state per tool |
| 02-state tables (`OBJLIB`, `SWITCH_TYPES`, `CIRC`, `BUILDS`, `PATH_TYPES`, guides) | **move** | Scattered constants (1.0 §2.9) | the one catalogue and standards module (R4's taxonomy) |
| 00-core projection and camera | **keep, parameterise** | Pure and golden-pinned, but bound to global `state` and `SC` (F12) | a `View` object passed in: one per viewport |
| `HOUSE`/`GARAGE` example geometry | **move** | Sample data in core | test fixtures and a demo project file |
| 03-geometry snapping, `wallInfo`, `wrfPlan` | **keep, decouple** | The logic is sound; `wrfPlan` already has the plan/dry-run shape P-3 wants | geometry services that take plan points, not DOM events (F12, F13) |
| 03-geometry dialogs (`wallPropsDialog`, `openCreateRoom`) | **move** | UI inside the geometry module | the editor/UI family |
| 08-interaction pointer dispatch | **rebuild** | One 200-line `pointerdown` per mode, index handles, no tool API (F11, F13) | tool objects `{down, move, up, key}` that call registered actions; selection by id |
| `PLANNER_CAM`, `PLANNER_INPUT` | **drop** (after parity) | A second command surface (F14) | the registered actions plus a view API |
| Format painter, gizmo accessors (`pGetC`…, 12-boot) | **keep, re-key by id** | Useful, uniform; index-based | the selection model |
| `11b-backup` | **keep** | Self-contained, has `format`, refuses newer versions | register as an action; add to `npm test` (F23) |
| `00b-i18n` | **keep** | The seam is right | unchanged |
| `cables` collection and cable tool | **drop** (decision: R1-Q4) | Labelled legacy; no node ids | — |

## 5. What pins the behaviour today

**Census specs per module:** `02-state` 95 · `00-core` 76 · `03-geometry` 71 · `01-schema` 70 · `08-interaction` 54 ·
`00b-i18n` 1 · `11b-backup` 0. Most of these hits are incidental (a spec names a global). The ones that **pin** this
family:

- `spec-14-schema`: ids, prefixes, uniqueness, the forward-only counter, links, v0 and v2 migration, idempotence,
  sessionObj, undo preserving ids, `connectivity`, `validate`.
- `spec-31-device-ids`: copy and clone ids, undo/redo of a copy.
- `spec-29-autolink`: `wvPushLinkedNodes` follow rules (editor path only).
- `spec-16-render-history`: scoped undo/redo round trip.
- `spec-24-floor-polygon`, `spec-08-walls-doors`, `spec-04-path-edits`, `spec-30-place-snap`, `spec-102-slab`
  (`LH`/slab z), `spec-19-i18n-settings`.
- `golden.js`: 70 renders from 6 fixtures, which pin `00-core`'s projection byte for byte.

**Not pinned:**
- a plan-view drag of a linked box (F2);
- a storey-height save/load round trip (F7);
- wall attributes surviving undo (F6);
- measure ids (F8);
- deletion leaving topology dangling (F4);
- `validate()` side effects (F9);
- the selection after undo (F11);
- `switchBuilding` (F19) and the example buildings staying unedited (F25);
- a reload of an unsaved workspace (F24);
- a wall-generator re-run after undo or reload (F6);
- wall notes following a moved wall (F26);
- the legacy `bLoad` (F18);
- the backup bundle (not run by `tests/run.js`, F23);
- `PLANNER_INPUT`, apart from smoke files outside the runner.

**Parity checks a strangler wave must pass before 1.x code here is removed:**
1. All 70 golden renders unchanged, and every current spec green.
2. A new **round-trip spec**: for each of the 6 fixtures, `deserialize(serialize(doc))` deep-equals `doc`, including
   walls with extra fields, `LH`, layers and `state` document settings (1.0 §2.8's fix, still missing).
3. **Id stability**: undo/redo/save/load never changes an id or reissues one, for every collection including measures
   and walls.
4. **Migration fixtures**: a v0, a v1 and a duplicate-id file load to the same document as today.
5. **Link propagation**: moving a box in plan, in the wall view and by gizmo leaves its glued nodes on it, or reports
   them.
6. **Delete propagation**: deleting a device leaves no reference to it without a reported issue.

## 6. Seams for the strangler

1. **The document first, behind the existing names.** Introduce a 2.0 `Doc` that owns every collection and the
   building (walls, rooms, slabs, roofs, levels) with one registry `{key, prefix, shape, undo, save}`. Keep
   `data`, `WALLS`, `ROOMSB`, `LH` and `B` as views onto it, so the 83 readers of `02-state` and the 56 of
   `00-core` keep working. Replace `snap_`/`applySnap`, `sessionObj`/`applyProjectData`/`restoreSession` and
   `ensureIds` with registry-driven versions. This is about six functions in 11-controls, 12-boot and 01-schema, **plus** `loadBuilding` (00-core) and `hardResetWorkspace` (12-boot), which rebind `B`/`WALLS`/`ROOMSB` or reset slots outside them (RT1-16). Writers that assign slots directly (`WALLS[l]=…` in 08d and 05m, `LH.x=…`, `data[k]=…`) only keep working if the views are Proxies; and the loaders and `applySnap` already replace `data[k]` arrays, against the in-place rule `hardResetWorkspace` relies on (`12-boot.js:254`).
2. **The P-1 link layer next.** Wrap `setLink`/`addLink`/`devLinks`/`linkTargets` (01-schema) and the two follow
   functions (`06-wall-editor.js:615-620`) in one `moveDevice`/`moveNode` that every writer calls. Route
   `08-interaction.js:241`, `pSetC`/`pSetZ` (`12-boot.js:61-96`), `moveGroup`/`rotateGroup`
   (`08-interaction.js:51-59`), `applyAutoClip` (`05k-room-auto.js:87-88`) and `stdSwap`/`stdApply`
   (`08j-wf-standards.js:127`, `:135`) through it, with one follow rule (RT1-5, RT1-6). The circuit facts (`sec.circuits`, `swMap`, `members`) then move behind
   the same layer with R2/R4.
3. **Viewport state.** Give `project`/`planToBase`/`baseToPlan`/`camK` an optional `view` argument that defaults
   to `state`. This makes a headless step view possible (P-2) without touching a golden byte.
4. **Snapping without events.** Split `snap`/`cableSnap`/`wallPointSnap`/`snapWall` into `xxxAt(planPoint, view)`
   plus a thin `xxx(e)` wrapper. Autowork (P-3) and the MCP then call the `At` form.
5. **Interaction last.** Once the actions own placement and edits, `08-interaction` shrinks to dispatch, and
   `PLANNER_CAM`/`PLANNER_INPUT` are replaced by registered actions (with R6).
6. **Selection by id** along the way: `{t, id}` handles with `pieceRef` resolving by `byId`, so undo can no longer
   re-point a handle; the multi-selection too (F11). Wall notes and `noteHide` re-key from coordinates to wall ids in
   the same step (F26).

## 7. Open questions

**R1-Q1 · What is the authority for a device↔conduit attachment (P-1)?**
- **A (recommended):** an explicit, id'd link record is the only attachment. Geometry owns positions, topology
  owns connections. A move on either side goes through one function that propagates along glued links or reports
  what it could not keep. Coordinate coincidence is never a link.
- B: keep today's mix (stored links plus coincidence matching), and add the missing propagation to the plan view.
- C: topology owns node positions: a node always snaps to its device, and the device is the only coordinate.

**R1-Q2 · The building geometry and the document.**
- **A (recommended):** one document. Walls, building rooms, slabs, roofs and storey heights become id'd collections
  of the document, with undo, save and migration like the rest. The two room models and the two roof models merge.
- B: keep a separate building object, but give it its own ids, undo and migration.
- C: keep as is and document the split.

**R1-Q3 · Which circuit model survives?**
- **A (recommended):** `data.circuits` (A ids, members) is the authority. The per-section wiring entries become
  derived runs that reference circuit ids. The `num\|name` sidebar model and its palette go.
- B: the section entries stay authoritative and `data.circuits` is derived from them.
- C: keep both, with a sync step.

**R1-Q4 · The legacy cable tool and the `cables` collection.**
- **A (recommended):** retire the tool. Existing cables load read-only and are migrated into paths where possible,
  and the rest are reported.
- B: keep the tool as it is.
- C: keep the data, remove the tool.

**R1-Q5 · Storeys.**
- **A (recommended):** levels become data: an ordered, id'd list of any length. The 3 levels of today become a
  migration of `ORD`/`LH`/`DROPC`/`SLABS`.
- B: keep exactly three fixed levels.
- C: three fixed levels plus an optional attic or extra level.

**R1-Q6 · The 2.0 undo model.**
- **A (recommended):** a command log (`{do, undo, label, actor}`). It is also P-3's run log, so an automatic step and
  a user edit are undone and played back the same way.
- B: keep snapshots, scoped per command.
- C: snapshots with structural sharing (immutable collections).

**R1-Q7 · The live data-loss bugs this review found (F24, F6's duplicate walls, F7).**
- **A (recommended):** fix them in 1.x now, as one small hotfix pack with a spec each, before any strangler wave:
  they lose or corrupt work today, and the 2.0 document replaces this code only later.
- B: leave 1.x as it is and fix them only in the 2.0 document.
- C: fix only F24 (the one that loses work silently) now, the rest in 2.0.
