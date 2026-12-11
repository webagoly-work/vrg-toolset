# R7 — BRIDGE stack & layers + Cinema & villany + Sketch import, slab, req, preview: review (P1)

**Family:** BRIDGE stack & layers · Cinema & villany · Sketch import, slab, req, preview ·
**Modules:** `05l-layers` 477 · `05m-stack` 509 · `05n-marks` 666 · `05o-traces` 319 · `08r-cinema` 352 ·
`08ra-cinema-calc` 102 · `08rb-cinema-wire` 125 · `08s-villany` 218 · `08ca-sketch-import` 159 · `08cb-sketch-survey` 124 ·
`08p-slab` 164 · `08q-req` 266 · `05y-client-preview` 68 (census, 3 549 lines) · **Commit:** `60b65b5b` · **Date:** 2026-12-10 ·
**Reviewer:** R7 (night run)

red-teamed: 2026-12-10, 19 confirmed, 1 refuted, 0 plausible

*Read-only review. Every `file:line` is in `src/` unless another path is given. Figures come from `docs/planner-2/census/CENSUS.md`.
Where I counted something myself, the text says so.*

## 1. What the family is responsible for

- **Layers (05l):** the layer model v2. It covers the 16 sub-layer categories, per-category opacity, colour, lock, link,
  duplicate, merge and delete, and `lyrPushUndo`.
- **Stack (05m):** the stack record. A stack is a named set of layers, each with a role (`STK_ROLES`), in two kinds:
  Villany and BRIDGE. 05m also holds:
  - the role colour and print palettes;
  - the stage rail and the role-layer menu (`rli*`: solo, select, clear, info);
  - the Erősáram split migration;
  - **the Planner's whole plugin bus**: `STK_SCENE` / `STK_OVERLAY` / `STK_TOOLS` / `STK_CTX` / `STK_CHECKS` / menus / symbols (`05m-stack.js:141-166`).
- **Marks (05n):** wall, face, strip, band, opening, floor and ceiling marks. They are the constraints the router and the
  placement tools read.
- **Traces (05o):** movement polylines, plus a derived portal graph with a heat map and a JSON export.
- **Cinema (08r / 08ra / 08rb):**
  - a cinema layer with a setup that is stored on the layer;
  - a pure calculator (`08ra-cinema-calc.js:8`);
  - suggested spots;
  - **its own router**, which writes paths, AV dedicated-circuit devices, pipes and runs.
- **Villany (08s):** the Villany-Stack-only behaviour:
  - the Meglévő / bontás states;
  - the system hub checks;
  - the promotion from Villany to BRIDGE;
  - IP44, the fire-resistant cable and the switch-sensor modes.
- **Sketch import (08ca / 08cb):** the phone's `vrg-sketch` package becomes a new project. 08cb keeps the survey intake and
  takeoff on `B.survey`.
- **Slab (08p):** the slab between levels: the level step, the 3D body, the through-slab checks.
- **Req (08q):** a counted request list per room, stored on `rm.req`.
- **Client preview (05y):** a pure read that builds the client-preview model.

**Registered actions (ids):**

| module | actions |
|---|---|
| 05l | `layer.swapCat` `layer.moveCat` `layer.duplicate` `layer.mergeDown` `layer.mergeLinked` `layer.link` `layer.unlink` `layer.lock` |
| 05m | `stack.create` `stack.dissolve` `stack.leave` `layer.info` `layer.clear` |
| 05n | `mark.wall` `mark.wallBack` `mark.list` `mark.plane` `mark.planeBack` |
| 05o | `portal.graph` `portal.heat` `portal.export` |
| 08r / 08rb | `cinema.layer` `cinema.wiring` |
| 08s | `stack.promote` `circuits.outdoor2p` `ip44.apply` `fire.res` |
| 08ca / 08cb | `sketch.confirm` `sketch.photos` `sketch.survey` |
| 08p | `slab.level` |
| 08q | `req.layer` `req.house` |

**Fan-in.** The census counts 51 readers of 05m (`CENSUS.md:72`). My own count of what they read, by module, outside 05m:

| name | modules |
|---|---:|
| `STK_OVERLAY` | 24 |
| `STK_TOOLS` | 23 |
| `STK_CHECKS` | 21 |
| `stkActive` | 18 |
| `STK_DEVMENU` | 14 |
| `stkLayer` | 13 |
| `stkRoomId` | 10 |
| `STK_SCENE` | 9 |

**05m's fan-in is the hook bus, not the stack.** Features with no stack in them plug in through the "stack" hooks too:
- the sketch marks (`08ca-sketch-import.js:83-84,118`);
- the cinema overlay and panel (`08r-cinema.js:171,242`);
- the pointer tools (`08-interaction.js:70,153,275`) and the render (`04-render.js:1167`).

## 2. The model it touches

| collection / state | reads | writes | invariants it relies on | invariants it enforces |
|---|---|---|---|---|
| `layers` (session global, **outside `data`**) | every module | 05l (all ops), 05m `stkCreate` `05m-stack.js:226-252`, `stkMigrateRoles` `:196-213`, 08r `cinLayerAdd` `08r-cinema.js:36-41`, 08q `reqLayerAdd` `08q-req.js:123-126`, 08s `vstPromote` `08s-villany.js:93-109` | ids unique (`lyrNewId` uses `Date.now()`, `05l-layers.js:360`) | L0 is never a merge source (`05l-layers.js:406`) |
| `stacks` (session global `02-state.js:53`) | 05m, 08s, 08r, 08q, 05w | 05m `:230,273,279-280`, 08s `:92,110,178` | `S.layers` re-synced by `stkSync` (`05m-stack.js:216`) | a stack's role layers sort in `STK_ROLES` order |
| `L.cinema` (setup on the layer object) | 08r, 08rb | `08r-cinema.js:135,185,238,240,325,347`, `08rb-cinema-wire.js:118` | the layer keeps `role:'sys:CINEMA'` (`08r-cinema.js:33`) | none |
| `data.marks` (UKEYS / IDPRE `J`) | 05n, 08h, 08i, 08ia, 08m, 08r, 08p, 06c, 05o | `05n-marks.js:301-302,320,405-421`, `08h-wf-routewalls.js:31-34`, `08i-wf-rules.js:60-72`, `08ia-wf-marker.js:121-127`, `08m-wf-ceiling.js:63-70` | walls keep their ids across re-runs (`08d-wf-walls.js:127`) | `mark.dangling` warns (`05n-marks.js:433-437`) |
| `data.traces` (UKEYS / IDPRE `T`) | 05o, 06c | `05o-traces.js:112,164-170` | door ids stable | `trace.door` / `trace.room` (`05o-traces.js:181-186`) |
| `data.runs` (UKEYS / IDPRE `H`) | 05w, 08rb, 05x | 05w (R4), `08rb-cinema-wire.js:71,75` | the paths in `via` exist | none in this family |
| `data.paths` | everyone | `08r-cinema.js:328,340,345` (cinema routes, tagged `p.cin`), `08s-villany.js:104,129` | — | — |
| `data.devices` | everyone | `08r-cinema.js:329,336` (AV DED devices), `08s-villany.js:27,98,166,171,191`, `05m-stack.js:206-207` (role split) | — | — |
| `data.floors` / building rooms | 08q, 08p, 08ca | `08q-req.js:97-105` (`rm.req`), `08p-slab.js:30`, `08ca-sketch-import.js:90` | room ids F / Y (`01-schema.js:39`) | — |
| `SLABS` (global, outside `data`) | 00-core, 05y | `08p-slab.js:21-22,27-28,148-149` | — | `slb.deep` / `slb.thru` (`08p-slab.js:93-99`) |
| `B.survey` | 08cb | `08ca-sketch-import.js:35` | — | — |

**Coverage of marks, traces and runs.**
- **Schema keys.** All three are in `UKEYS` (`11-controls.js:153`; CLAUDE.md wrongly says the list lives in `01-schema`) and in
  `IDPRE` (`01-schema.js:19-20`).
- **What that gives them:**
  - ids (`01-schema.js:34-37`) and duplicate repair (`:159`);
  - undo snapshots (`11-controls.js:159-170`);
  - save (`12-boot.js:304`) and load (`12-boot.js:228,311`);
  - the duplicate-id check (`01-schema.js:254`).
- **Migration.** `migrate()` (`01-schema.js:106-136`) has no step for any of the three. Their record shapes carry no
  version. Marks are an open bag of about ten kinds: `wall` `wspan` `side` `vstrip` `hstrip` `hband` `opening` `pstrip`
  `zone` `cline`.
- **Runs.** They get an id only lazily, at the next `ensureIds`: `08rb-cinema-wire.js:75` pushes without one.
- **`layers`, `stacks`, `SLABS`:**
  - none of them is in `data` or `migrate()`;
  - their ids do not come from `data.seq` (`05m-stack.js:214,217`, `05l-layers.js:360`);
  - they are in undo only when the scope names `__layers` / `__slabs` (`11-controls.js:165-166`).

## 3. Findings against the principles

| id | principle | severity | finding | evidence (`file:line`) |
|---|---|---|---|---|
| R7-F1 | P-4, P-1 | **major** | **Cinema is a second routing engine** (detail 1 below). | `08r-cinema.js:259-299,301-304,316-348`; `08rb-cinema-wire.js:70-79`; `08ob-wf-engine.js:53`; `05x-cabinet.js:41,77,125` |
| R7-F2 | P-1, P-5 | **major** | **Layer roles carry model facts, and dissolving a stack silently changes the BOM** (detail 2 below). | `05m-stack.js:10-11,263,270-277`; `08s-villany.js:24-26,54-63`; `08r-cinema.js:33,135,171` |
| R7-F3 | structure, P-1 | **major** | **The stack and layer model lives outside the document** (detail 3 below). | `02-state.js:53`; `05m-stack.js:214,217`; `05l-layers.js:360`; `12-boot.js:208` (RT7-14); `11-controls.js:165,178`; `08r-cinema.js:238,240,325-326,347`; `08rb-cinema-wire.js:118`; `CLAUDE.md:101-102` |
| R7-F4 | P-5 | **major** | **The plugin bus swallows every error** (detail 4 below). A throwing pointer tool also lets the event fall through to the default tool (RT7-10). | `05m-stack.js:148-150,155,163,166,332`; `01-schema.js:264`; `08r-cinema.js:242`; `05o-traces.js:293`; `08-interaction.js:70,153,275,370` |
| R7-F5 | P-6 | **major** | **The sketch import does not refuse an unknown version, an unknown file is not refused at all, and the Planner does not check its own `{format, version}` either** (detail 5 below, RT7-11). | `08ca-sketch-import.js:30`; `08cb-sketch-survey.js:24`; `12-boot.js:277,279-284`; `11-controls.js:249-251`; `../client-preview/src/20-model.js:9`; Mobile `PlannerExport.kt:173` |
| R7-F6 | P-5 | **major** | **The first process step drops things silently** (detail 6 below). A load that throws after the save leaves a half-reset workspace and a broken project in the list (RT7-12). | `08ca-sketch-import.js:37-38,44-46,50-62`; `08cb-sketch-survey.js:24,50-60`; `12-boot.js:228,238-240,283-284`; Mobile `PlannerExport.kt:165-169` |
| R7-F7 | structure | **major** | **05m is the Planner's plugin bus under a stack name** (detail 7 below). | `05m-stack.js:141-166`; `08ca-sketch-import.js:83-84,118`; `04-render.js:1167`; `08-interaction.js:70,153,275` |
| R7-F8 | P-6 | minor | **The portal graph export has no `{format, version}`.** `portal.export` downloads `prtGraph()` as it is, `{level, grid, doors, edges, traces, heat}`. Its hint names an outside reader (the presence engine, STD-003). | `05o-traces.js:272,307-308` |
| R7-F9 | P-5, structure | **major** (raised from minor, RT7-7) | **Clearing or deleting a cinema layer leaves its output behind.** Runs are called "derived", yet they are stored and carry a layer, and no layer operation sees them. The AV DED devices sit on the stack's `sys:DED` layer when it has one, so they survive too, and the cabinet keeps counting them as AV circuits (detail 8 below). | `05l-layers.js:26-38,350-358,369`; `05m-stack.js:476-486`; `08rb-cinema-wire.js:71,75`; `08r-cinema.js:336`; `05s-endpoints.js:238,259`; `05x-cabinet.js:77` |
| R7-F10 | P-5 | minor | **Load-time migrations and fallbacks are silent** (detail 9 below). | `12-boot.js:236,315`; `11-controls.js:251`; `05m-stack.js:196-213`; `08s-villany.js:97,112`; `05n-marks.js:180-190,244-246,433-437,637-640` |
| R7-F11 | structure | minor | **Later modules mutate earlier modules' tables at load time** (detail 10 below). This confirms 1.0 review §2.1 and §2.9: they are still true. | `08r-cinema.js:17-19,29-30,207-209,246`; `08q-req.js:19-21`; `08rb-cinema-wire.js:15-17` |
| R7-F12 | P-4 | minor | **`confirm()` inside action paths** (detail 11 below). | `08r-cinema.js:313,325`; `05m-stack.js:479,493` |
| R7-F13 | P-1 | minor | **The geometry–constraint link is held by wall id across a heuristic re-identification** (detail 12 below). | `05n-marks.js:120,180-196,433-437`; `08d-wf-walls.js:127`; `08h-wf-routewalls.js:14`; `08r-cinema.js:249-253` |
| R7-F14 | P-3 | minor | **Autowork in this family leaves no trail** (detail 13 below). | `08r-cinema.js:185,314,348`; `08s-villany.js:112`; `08q-req.js:101-104` |
| R7-F15 | structure | minor | **The census undercounts the marks writers.** It lists 2 (`CENSUS.md:191`). In the code there are 5: 05n, 08h, 08i, 08ia and 08m. "One owner per collection" is further away than the census shows. | `08i-wf-rules.js:60-72`; `08ia-wf-marker.js:121-127`; `08m-wf-ceiling.js:63-70` |
| R7-F16 | P-1 | minor | **Request-list edits on building rooms are not undoable.** The HUD says so. The fact lives on two kinds of room record. | `08q-req.js:86-88` |
| R7-F17 | P-5 | minor | **The cinema undo test is a tautology.** Its second operand compares the cinema paths with `n1`, the total path count, so it is always true; it also undoes only the re-run. The pin exists and cannot fail (RT7-3). | `tests/spec-104-cinema.js:115-117` |
| R7-F18 | structure | minor | **A cinema made without a stack loses its layer menu.** `cinLayerAdd` makes a stackless `sys:CINEMA` layer, but the layer menu calls the `STK_LAYERMENU` hooks only when `L.stack` is set, so "Mozi beállítások…", the checks, the spots and "Kábellista…" never appear there (RT7-6). | `08r-cinema.js:40,199`; `05l-layers.js:442`; `08rb-cinema-wire.js:119` |
| R7-F19 | P-5, P-1 | **major** | **Re-running the cinema route silently drops the user's circuit assignment of the AV devices.** `cinRouteAll` splices the old DED devices and mints new ones; `data.circuits` keeps the dead ids and `cktMembers` filters them out without a report. `rliClear` does release members; this path does not (RT7-8). | `08r-cinema.js:328-329,336-337`; `05m-stack.js:484-485`; `05j-circuits.js:30` |
| R7-F20 | P-1, P-5 | **major** | **A sketch import inherits the previous project's layer state.** The package's state is only `{active}`; `hardResetWorkspace` and `applyProjectData` never reset `activeLayer`, `stack` or `stage`. The new project can start with a dead `activeLayer`; new items carry that id and `layerById` silently shows them as L0 (RT7-13). | `08ca-sketch-import.js:46`; `12-boot.js:223,225,250-265`; `02-state.js:55`; `05s-endpoints.js:259` |
| R7-F21 | P-5 | minor | **`vstPromote` removes emptied layers with a bare `splice`.** It skips `lyrDelete`'s `activeLayer` fallback and `lyrTidyLinks`, so the active Gyengeáram / Riasztó layer can vanish under `state.activeLayer` (RT7-16). | `08s-villany.js:99,105`; `05l-layers.js:354-356` |
| R7-F22 | P-1 | minor | **The client preview exports what the plan would not show, on its own level heights.** `cpvModel` filters devices only by level: *bontandó* existing points reach the client as endpoints and are counted in `stats.endpoints`, hidden layers too. With no slab it adds a fixed 300 mm per level step while `floorRealZ` adds 0: a second, disagreeing copy of the level-height rule (RT7-17). | `05y-client-preview.js:21,33,58-63,67`; `00-core.js:69,132` |
| R7-F23 | P-5 | minor | **The portal stack check depends on the level being viewed.** It builds `prtGraph(state.active)` only, so rooms on other levels are never checked and the result changes with the view (RT7-19). | `05o-traces.js:293` |

### Detail behind the findings

**1. R7-F1, the second engine.**
- `cinRoute` runs its own Dijkstra over its own face graph, `cinGraph`, built from the Mozi fal marks.
- `cinRouteAll` deletes and re-creates paths with `p.cin` and DED devices with `d.cin.av`.
- `cinWApply` writes pipes and runs through 05w's primitives.
- The baseline engine skips cinema AV circuits on purpose ("the cinema's own pass routes its AV circuits").
- The cabinet special-cases `d.cin` in three places.

The cinema's paths carry no `gen:'bl'`, so the engine keeps them as user paths in its input. That interaction is for R3 to
confirm.

**2. R7-F2, facts on layer roles.**
- 05m promises that "a stack is METADATA over ordinary layers… every existing tool keeps working". The code does not keep
  that promise:
  - **Meglévő / bontás:** `vstExistOf` reads `d.ex` only when the layer's role is `exist`.
  - **Cable-only BOM rows:** they follow the `sys:ALARM` / `sys:FIRE` layer role, unless the item carries `d.cableOnly`
    (`08s-villany.js:59`), which `vstPromote` writes on every Riasztó item it moves (`:98`). So the loss on dissolve hits
    only items still on those layers; the row's Tűzjelző / Riasztó label still follows the role (`:60`) (RT7-2).
  - **The cinema:** it is found by `role==='sys:CINEMA'`.
- `stkDissolve` and `stkAdopt` delete `L.role`. After either:
  - the Bontás and Ellenőrzés rows, the cable-only rows and the whole cinema (overlay, checks, wiring list) disappear;
  - nothing reports it;
  - the stored `d.ex` / `p.ex` / `L.cinema` stay hidden in the file.
- Moving an item to another layer also changes the BOM, again without a report.

**3. R7-F3, the stack and layer model outside the document.**
- `stacks` and `layers` are session globals:
  - their ids are `Date.now()`-based, not from `data.seq`;
  - no schema version and no `migrate()` step covers them;
  - undo covers them only when the scope names `__layers`.
- CLAUDE.md says an unscoped `pushUndo()` "snapshots everything". It does not: it leaves out `__layers` and `__slabs`.
- So `cinRouteAll` sets `C.useGeneral` just before its `pushUndo()` (`08r-cinema.js:325-326`) and `C.step='done'` after it
  (`:347`), both on the layer. Neither is captured by the unscoped snapshot: undo brings the paths back but leaves the
  cinema panel in the "done" state and the general-walls choice set (RT7-4).
- `lyrPushUndo` snapshots every collection only by accident: its scope `['__walls','__layers']` names no `UKEYS` key, and
  an empty match falls back to all of `UKEYS` (`11-controls.js:160-161,171`) (RT7-15).
- The panel buttons and the Z<sub>min</sub> picker mutate `L.cinema` with no undo at all.

**4. R7-F4, swallowed errors.**
- Every hook runs inside `try{…}catch(_){}`: `stkHookSvg`, `stkToolEvent`, `stkCtxItems`, `stkMenuHook`, `stkFirst`,
  `stkBoxes`, and `STK_CHECKS` inside `stkCheck`.
- `validate()` swallows a throwing validator the same way.
- So a checker that throws reports "Nincs kifogás". A renderer that throws drops its layer from the drawing with no trace.
  A pointer tool that throws makes `stkToolEvent` return `false`, so the default tool acts on a click the stack tool
  meant to consume (`08-interaction.js:70,153,275,370`) (RT7-10).
- The cinema panel is synced from inside the overlay render, in another swallowed try.

**5. R7-F5, the import reader.**
- `skiIs` checks only `kind==='vrg-sketch'` and the shape of `plan.data`. It never reads `v`, so a v2 package from a newer
  phone opens as if it were v1. `svyTakeoff` checks `kind` and ignores `v` in the same way.
- `importProjectFile` treats any other parsed JSON as a project. A portal-graph export or an Inventory file becomes an
  empty project, not an error.
- The Planner does not check its own format either: `downloadProject` writes `{format:'varler-planner',version:1}`
  (`12-boot.js:277`), and `importProjectFile` reads neither field, so a newer `.vplan.json` opens silently (RT7-11).
- The legacy `bLoad` path knows neither the sketch package nor `migrate()`. That confirms 1.0 review §2.8, persistence drift.
- **The model to copy is in the repo already:** the client-preview reader refuses an unknown kind and any `v` outside its
  range.

**6. R7-F6, silent drops on the first process step.**
- **The solver's report:**
  - `plan.report.warnings` is never read;
  - `report.conflicts` is counted once in the HUD line and then discarded;
  - neither is stored on `B.survey`.
- **Unknown data:**
  - any `plan.data` key outside `UKEYS` is dropped on load;
  - device types are not checked against the Planner's taxonomy (only `board` is touched);
  - a takeoff with a wrong `kind` silently falls back to the raw intake.
- **Order of steps:** `skiImport` and `importProjectFile` save the project (`saveProject`) before anything is validated;
  `loadProject` then runs `hardResetWorkspace` before `applyProjectData`. If applying throws, the user gets "Nem olvasható
  terv-fájl", a half-reset workspace and a broken entry in the project list (`12-boot.js:238-240,283-284`) (RT7-12).

**7. R7-F7, the plugin bus.**
- The hook arrays are read by 9–24 modules each. Non-stack features register through them: sketch marks, photo cones,
  cinema, slab-free tools.
- Because of this, "05m-stack is read by 51 modules" overstates what the stack itself owns.
- The bus has no names, no order guarantee except array order, and no error channel (R7-F4).

**8. R7-F9, runs that no layer operation sees.**
- `lyrCatOf` has no case for `runs`, and `lyrDuplicate` skips them because "runs are derived, they carry no layer".
- But cinema runs are written with `layer:L.id`.
- Clearing or deleting a cinema layer therefore leaves runs whose `via` points at deleted paths, and nothing reports them.
- The AV DED devices go to the active stack's `sys:DED` layer when it has one (`05s-endpoints.js:238,259`), not to the
  cinema layer, so `layer.clear` leaves them too, with `d.cin.of` pointing at an emptied cinema; the cabinet still makes an
  AV way for each (`05x-cabinet.js:77`). `lyrDelete` moves the cinema paths to L0 instead of removing them (RT7-7).

**9. R7-F10, silent migrations and fallbacks.**
- `stkMigrateRoles` runs on every load, and its count is thrown away.
- `vstPromote` puts an item whose code has no purpose into `sys:SECURITY`. The report counts it, but does not list it.
- An unknown mark kind draws nothing and is reported by nothing: `mrkSceneSvg` dispatches by kind and skips the rest
  (`05n-marks.js:244-246`), and neither `mark.dangling` nor `mrkDanglingOther` (`:637-640`, opening and pstrip only)
  covers it. (`mrkGeom` returning `null` is no signal: it does so for the known kinds `opening`, `pstrip`, `zone`, `cline`
  by design, RT7-20.)

**10. R7-F11, mutated tables.**
- 08r and 08q splice their roles into `STK_ROLES`.
- 08r pushes into `EP_CAT`, `ICO_BY_CODE` and `MRK_STYLE`.
- 08rb extends `AFILL_FAMS` and `AFILL_CABLES`.
- So the role order, the endpoint catalogue and the cable catalogue all depend on file order.

**11. R7-F12, `confirm()` in actions.**
- `cinRouteAll` asks `window.confirm` about the general walls. Its `opt.useGeneral` escape is not reachable from the dialog.
- `layer.clear` → `rliClear` asks `confirm()` without `opt.yes`.
- So an agent or the console board cannot drive either action headless.

**12. R7-F13, the geometry–constraint link.**
- Marks point at walls by id. Walls live outside `data`, and a Falak re-run keeps the id of "the old wall a new one
  overlaps most".
- The router's allowed faces come from these marks (`rwlAllowed`, `cinAllowed`).
- A lost link only shows up as a `mark.dangling` warning in `validate()`. There is no propagation.

**13. R7-F14, autowork without a trail.**
- `cinRouteAll`, `cinMakeSpots`, `vstPromote` and `reqTake` return counts to the HUD. No step list and no replay.
- The cinema's "útvonal nélkül" (no route) list is the one good part: it names what was missed.

**What already meets P-2.** These pure, step-sized functions can be shown on a surface of their own today:
- `cinCalc` (`08ra-cinema-calc.js:8`, "Pure functions, no DOM, no Planner data");
- `prtGraph` (`05o-traces.js:13`, "DERIVED… never stored");
- `cpvModel` (`05y-client-preview.js:10-13`);
- `slbOutline` (`08p-slab.js:42-65`).

## 4. Keep · merge · drop for 2.0

| part | verdict | why | where it goes in 2.0 |
|---|---|---|---|
| `STK_ROLES` / colours / print palette (05m:20-120) | **keep** | one colour per system across sheets is a user rule; the print palette is tested | a declared role catalogue, frozen at boot, extended by registration rather than `splice` |
| The hook bus (`STK_*`, `VALIDATORS`) | **merge** into one named extension registry | it is the real extension point of the Planner, but anonymous and error-swallowing | core: `register({id, scene?, overlay?, tool?, check?, menu?})` with an error channel feeding P-5 |
| Stack record + role layers (05m:178-291) | **keep the idea, move the facts** | grouping layers by role is good UX; facts on roles are not | the stack becomes a view grouping over `data`; `d.ex`, `cableOnly`, cinema setup become record or collection facts (Q2) |
| `layers` / `stacks` as session globals | **merge into `data`** | ids from `data.seq`, a schema version, one undo path | `data.layers`, `data.stacks` with IDPRE prefixes and a `migrate()` step |
| Marks (05n) | **keep, type them** | the constraint language the router reads; well tested | a typed constraint collection with a kind registry; P-1's link to walls is explicit and propagated |
| Traces + portal graph (05o) | **keep as a plugin** | pure derived graph; BRIDGE-only | extension (Q5); its export gets `{format, version}` |
| `cinCalc` (08ra) | **keep** | pure, cited to the guide, two specs | as is, a calculator behind the cinema extension |
| `cinRoute` / `cinRouteAll` (08r:259-348) | **drop as an engine** (Q1) | a second router, special-cased by the engine and the cabinet; its delete-and-recreate re-run loses circuit membership (R7-F19) | the one engine with a cinema constraint profile (allowed faces = Mozi fal marks, AV group = circuit attribute) |
| `cinWiring` / sizing (08rb) | **merge** | the guide's fill and section rules are domain tables | the engine's sizing tables (R4's 05w), keyed by family CINEMA |
| Villany behaviour (08s) | **keep, re-home** | real domain rules (hub checks, IP44, 1P+N, the switch-sensor modes) | Electrical domain (R4) as checks and record facts; promotion as a registered, logged autowork |
| Sketch import (08ca / 08cb) | **keep, put a gateway in front** | the first process step; the payload is already Planner records | one format gateway: known `{kind, v}` ranges, refusal, report kept (Q3, Q4) |
| Slab (08p) | **keep** | small, pure geometry, spec-102 | geometry side of P-1 |
| Req (08q) | **keep** | soft request list, read by 05t; spec-103 / 106 | needs model (R4), one room record kind |
| Client preview model (05y) | **keep, fix its filter** | pure read; its reader is the repo's best P-6 example; but it exports *bontandó* and hidden items and keeps its own level-height rule (R7-F22) | an export step with its own viewport, reading the one level-height function and the record's Meglévő state (Q6) |

## 5. What pins the behaviour today

**What covers this family, by spec name:**

| area | specs |
|---|---|
| layers | `spec-32-layer-model`, `spec-33-layer-panel`, `spec-34-layer-ops`, `spec-57-icons-layers`, `spec-70-layer-menu` |
| stack | `spec-35-stack-core`, `spec-54-stack-e2e`, `spec-72-mains-split`, `spec-77-stack-plates`, `spec-109-villany-stack` |
| marks | `spec-36-marks-walls`, `spec-37-marks-openings` (plus R2's `spec-87`, `spec-88`, `spec-92`, `spec-96`) |
| traces | `spec-38-traces`, `spec-39-portal-graph` |
| cinema | `spec-104-cinema`, `spec-105-cinema-wire`, `spec-107-cinema-sets` |
| sketch | `spec-111-sketch-import`, `spec-112-sketch-survey` |
| slab, req, preview | `spec-102-slab`, `spec-103-req`, `spec-106-req-handoff`, `spec-55-client-preview` |

The golden renders (`tests/golden.js`) pin that the sketch marks and slabs add no bytes when absent
(`08ca-sketch-import.js:20`, `08p-slab.js:18-19`).

**Not pinned:**
- the refusal of an unknown sketch `v`, which does not exist;
- `bLoad` versus `importProjectFile` parity;
- the effect of `stkDissolve` / `stkAdopt` on the Bontás, cable-only and cinema facts;
- undo of `cinRouteAll` at all: the `spec-104` undo assertion is a tautology that passes whether or not undo works
  (`tests/spec-104-cinema.js:115-117`, R7-F17), and `L.cinema` after undo is not checked;
- a throwing hook or validator;
- orphan cinema runs after a layer clear;
- the portal export's shape;
- `mrkAdd` / `trcCommit` by name (they are exercised only through the tools: `spec-36:140`, `spec-38:83`).

**Parity checks a strangler wave must pass:**
1. **Import:** the same `sketch-field.json` / `sketch-intake.json` import gives identical `data` (ids included) and
   `B.survey`.
2. **Cinema:** `spec-104` / `105` / `107` give the same node set, path lengths ±1 mm, pipe sizes and the AV circuit split
   when the engine replaces `cinRoute`.
3. **Promotion:** `vstPromote` gives the same layer roles and item placement as `spec-109`.
4. **Golden:** golden 70/70 stays byte-identical with no stack present.

## 6. Seams for the strangler

1. **The hook bus first, with no call-site change.** Replace the arrays' consumers (`stkHookSvg`, `stkToolEvent`,
   `stkCheck`, `validate`) with a registry that keeps the arrays' shape and reports a throw as a `{sev:'error',
   code:'ext.throw'}` issue. That is seven functions in 05m (`stkHookSvg`, `stkToolEvent`, `stkCtxItems`, `stkMenuHook`,
   `stkFirst`, `stkBoxes`, `stkCheck`) and `validate` in 01-schema (RT7-9). `stkToolEvent` must also consume the event
   when the tool throws, not fall through to the default tool (RT7-10). It fixes R7-F4 and names R7-F7's bus.
2. **An import gateway.** Put one `readFile(o)` in front of both `importProjectFile` (`12-boot.js:279`) and `bLoad`
   (`11-controls.js:249`):
   - dispatch on `kind` / `format` and refuse a version out of range;
   - always run `migrate()`;
   - store the phone's `report` on `B.survey`;
   - validate and apply into a scratch payload **before** `saveProject`, so a failure leaves no half-reset workspace and
     no broken list entry (RT7-12);
   - reset `activeLayer`, `stack` and `stage` to the loaded file's layers (R7-F20).
   About 30 lines. It fixes R7-F5, R7-F6 and R7-F20 and closes the 1.0 review §2.8 drift.
3. **Facts off the roles.** Make `vstExistOf` / `vstCableOnly` read the record and keep the layer role as a default at
   creation time only (`08s-villany.js:24-26,59`). *Keep* is stored today as the **absence** of `d.ex` / `p.ex`
   (`08s-villany.js:26-27,121,129`), so "`d.ex` present means existing" is not enough: a `migrate()` step must first write
   an explicit `ex:'keep'` on every item of an `exist` layer, and `vstSetEx` must stop deleting the field (RT7-1).
   `d.cableOnly` already exists and is written by `vstPromote` (RT7-2). Move `L.cinema` into a `data.cinemas` collection
   (UKEYS + IDPRE, undoable); its touch points are `08r-cinema.js:33-35,135,185,188,350`, `08rb-cinema-wire.js:100,118,122`,
   `06b-clusters.js:146,151`, `05t-needs.js:65`, and the cabinet's feed lookup (`05x-cabinet.js:41,125`). The cinema's
   paths and devices are keyed by **layer id** (`d.cin.of===p.layer`, `08r-cinema.js:328-329`); that key must become the
   cinema's own id (RT7-5). After that, `stkDissolve` is harmless.
4. **`layers` / `stacks` into `data`.** Do it with a `migrate()` step (v2 → v3), ids from `seq`, and `__layers` dropped
   from `snap_`. Touch points: `02-state.js:53`, `11-controls.js:165,178,248-251`, `12-boot.js:225,304,314`, and the four
   id makers (`05l-layers.js:360`, `05m-stack.js:214,217`, the Add layer button `12-boot.js:208`, which has no undo, RT7-14).
   **Trap (RT7-15):** `lyrPushUndo` and `pushUndo(['__slabs'])` snapshot every collection only because their scopes name
   no `UKEYS` key (`11-controls.js:160-161,171`). Once `layers` is a `UKEYS` key, a scope naming it would stop capturing
   the `r.layer` re-pointing that `lyrDelete` / `lyrMerge` do across all collections (`05l-layers.js:352,410`); those
   scopes must become explicit (all collections) in the same step.
5. **The cinema router last.** Once the P-1 engine takes constraint profiles:
   - `cinRouteAll` becomes "set profile + call engine";
   - `08ob-wf-engine.js:53` and the three `d.cin` branches in `05x-cabinet.js` go;
   - `cinCalc`, the spot list and `cinWiring`'s tables stay;
   - a re-run updates the AV devices in place (or carries their circuit membership over) instead of delete-and-recreate
     (R7-F19).

## 7. Open questions

1. **How should the cinema be routed in 2.0?**
   - **A (recommended):** fold it into the one engine as a constraint profile (Mozi fal faces, the AV circuit group,
     separation from Erősáram).
   - **B:** keep the cinema router as a separate pass, registered as an engine step with its own run log.
   - **C:** drop cinema auto-routing and keep only the spots and the cable list.
2. **Where do the facts that roles carry today live (Meglévő / bontás, cable-only, the cinema setup)?**
   - **A (recommended):** on the records and in `data`. A layer role is only a grouping, so dissolving a stack or moving an
     item between layers never changes the BOM without a report.
   - **B:** keep them on roles, but block dissolve and adopt when they would change facts, and list what would change.
   - **C:** keep as is.
3. **What happens to a `vrg-sketch` package with an unknown `v`?**
   - **A (recommended):** refuse it with a message naming the version and asking for a Planner update. Accept v1 up to the
     known maximum, as the client preview does.
   - **B:** open it best-effort with a warning.
   - **C:** keep as is (no check).
4. **What happens to the phone solver's report (conflicting and inferred sizes, warnings)?**
   - **A (recommended):** store it with the project on `B.survey` and show it on the survey sheet as open items until
     checked.
   - **B:** show the full list once on import, then discard it.
   - **C:** keep the one-line HUD count.
5. **Are the BRIDGE-only features (movement traces, the portal graph, the cinema) part of the 2.0 core?**
   - **A (recommended):** no: they become extensions on the named registry (seam 1), outside the core model, and the core
     rebuild does not wait for them.
   - **B:** yes, they are rebuilt with the core.
   - **C:** park them until the wiring workline is done.
6. **What does the client preview show of existing (Meglévő) work and hidden layers?** (R7-F22)
   - **A (recommended):** only what the finished work will contain: *bontandó* points and hidden layers are left out, kept
     and replaced items show as the plan shows them, and the endpoint count follows.
   - **B:** show everything, with *bontandó* points marked as removed.
   - **C:** keep as is (every device on every kept level).
