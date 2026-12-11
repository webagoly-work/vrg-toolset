# R3 — The wiring engine `tools/baseline/`: review (P1)
red-teamed: 2026-12-10, 19 confirmed, 1 refuted, 0 plausible

**Family:** the wiring engine (Workflow & wiring, engine half) · **Modules:** `tools/baseline/` 25 files, 3 859 lines:
plan.js 821 · emit-data.js 360 · cla.v2.js 331 · emit.js 239 · cla.v2.report.js 227 · data.js 176 · cla.config.js 171 ·
prep.js 171 · network.js 146 · rules.js 131 · geom.js 127 · pack.js 111 · selv.js 105 · cla.v2.sheets.js 103 ·
takeoff.js 101 · to-planner.js 102 · cla.oldplan.js 97 · template.js 77 · labels.js 67 · sheet.js 50 · cli-config.js 38 ·
run.js 36 · led.js 33 · debug-geom.js 23 · debug-prep.js 16. Build entry `build.js:59-74`, marker `src/08fz-wf-baseline.js`
(census: 12 lines); the in-app seam `src/08ob-wf-engine.js` (census: 315 lines, 3 actions, 10 specs, writes `paths`,
`devices`; reviewed by R2) · **Commit:** 60b65b5b · **Date:** 2026-12-10 · **Reviewer:** R3 (night run)

*Line numbers are at 60b65b5b. The bundled five (`rules geom network prep plan`) have had only comment edits since the
money-path audit's commit `fe0d23e` (`git diff fe0d23e 60b65b5b -- tools/baseline/plan.js` changes comments only), so
the engine-side MP findings are re-checked against the same code. Verification method is named where it is not
plain reading: **[run]** = executed on this checkout, **[read]** = by reading the code.*

## 1. What the family is responsible for

The engine turns one level of a plan into a mains wiring proposal. It reads the walls, the room outlines, the doors,
the rule marks and the endpoints with their circuits and switching. From these it derives:
- **drops:** wall endpoints within 250 mm on one face share one box;
- **service points:** doors, RBX, BASE, szobadoboz; a wall may be crossed only there;
- a wall-face graph;
- lamp → switch units, and the circuits;
- one trunk tree from the Elosztó, and a room run for each circuit;
- boxes and conduit legs with their pipes (sized by fill);
- the Iz·k and ΔU checks, and the Pálya-ellenőrzés report.

It is plain CommonJS with no DOM. `build.js:59-74` wraps the five pure modules in a `require` shim and inlines them
as `const BL` at the `/*__BASELINE__*/` marker (`src/08fz-wf-baseline.js:11`). That makes it one engine for the CLI and
for the page. The other 20 files are CLI-only:
- emitters: sheets as PNG through headless Chrome, `ALAPRETEG.md`, `legs.csv`, an output `.vplan`, `_takeoff.json`
  for pricing, and the BRIDGE Tuner question packs;
- the Adat/PoE, LED and SELV layers;
- the CLA job's v2 survey;
- the `to-planner` converter.

**Entry points.**
- Engine API, called as one pipeline (`src/08ob-wf-engine.js:143-147`):
  `geom.load → geom.allowedFromSketch → prep.endpoints → prep.applyHeights → prep.portals → prep.portalMembers → plan.plan`.
- CLI: `run.js:13-21` (the same pipeline plus `applyEdits` and `placeInPortals`), `to-planner.js:21-28` (`convert` at `:30-101`),
  `cla.v2.js:12-13`.
- Actions: the engine registers none. The glue registers `bl.routes`, `bl.check` and `bl.wires`
  (`src/08ob-wf-engine.js:299`, `:302`, `:305`).

**Fan-in.** The census cannot see `BL`, because it is injected at build: `08fz` shows 0 globals and fan-in 0 (CENSUS.md
line 107). The real readers are:
- `08ob` (the pipeline, `BL.rules.BOX`, `BL.rules.VDROP`);
- `src/08g-wf-slots.js:18` (`PT_SLOTS = BL.rules.PORTAL_SLOTS`, the one slot table since T0);
- `08oe` (`BL.network.zones`, `BL.network.sToPt`).

The run's consumers are `blRun` in `08oc:86`, `08od:63` and `08oe:75`, and `BL_LAST` in `src/08od-wf-uptree.js:115`.

## 2. The model it touches

The engine itself never writes the live model. The glue hands it a deep copy (`src/08ob-wf-engine.js:42`), and the CLI
writes only new files. The table names who writes what back.

| collection / state | reads | writes | invariants it relies on | invariants it enforces |
|---|---|---|---|---|
| `building.walls[level]` | `geom.js:17-18` (axis-aligned rects) | — | walls are axis-aligned rectangles | — |
| `data.floors` (room poly, num, name, kinds) | `geom.js:19-46`: **every routing face comes from a room outline**; a face belongs to a wall only if a wall side is within 25 mm (`geom.js:31`) | CLI `to-planner.js:53-57` (kinds) | outlines drawn on the wall faces; orthogonal or 45° edges (`geom.js:23-28`, else it throws) | — (a face with no wall is reported as `bare`, `plan.js:639-642`) |
| `data.openings` | doors `prep.js:60-85` (latch from `variant`, `ang`); windows `plan.js:24`, `:644-646` | CLI `to-planner.js:38-40` (flips `variant`) | a door sits within 30 mm of a wall (`prep.js:62`) | the latch follows the door (T0/F4) |
| `data.marks` | Vezethető `geom.js:57`; ban / minus / előnyben `geom.js:86-104`; zones `geom.js:91-96` | CLI `to-planner.js:81`, `:89`, `:93` (wspan, cline) | rectangular zones (`m.x0`) | ban = no edge (`network.js:86`) |
| `data.devices` | `prep.js:19-36`, `plan.js:16-19` (board, meter, RBX, BASE, szobadoboz) | app: junctions `gen:'bl'` (`src/08ob-wf-engine.js:186`); CLI: junctions and shutter switches **without a gen flag** (`emit.js:191-198`); `applyEdits` mutates and adds (`prep.js:155-162`); `to-planner.js:45-73` (h, x, y, ctl, grp, swType) | one board per level (`plan.js:17`, `:63` crashes without one in the CLI) | — |
| `data.paths` | `via` routes `plan.js:163`; CLI sketch lines `geom.js:61` | app: conduits `gen:'bl'`, `bl.run = sig` (`src/08ob-wf-engine.js:190`); CLI `emit.js:205-209` **without a gen flag**, and **every existing path is moved to a hidden layer** (`emit.js:184-185`, `to-planner.js:82`) | — | — |
| `data.circuits` | `plan.js:799-812` (members, mcb, mm2, kind) | CLI replaces the list (`emit.js:200-202`, `to-planner.js:60-63`) | members are device ids | a member in two circuits is warned (`plan.js:817`) |
| `data.objects` | island `prep.js:17`, `plan.js:515` | — | — | — |
| `d.up` (the betáp-fa) | through `cfg.tree` (`src/08ob-wf-engine.js:84`) | `upFill` (08od) writes the engine's suggestion back, then the engine re-reads it, ≤ 3 rounds (`src/08ob-wf-engine.js:183`) | `fix:true` marks the user's own links | loops fall back (`plan.js:142-143`) |
| `data.seq` / ids | — | CLI `prep.js:159`, `emit.js:182` (both `++D.seq`: `DNaN` ids when the input has no `seq`), `to-planner.js:42`, `:99` (guarded, `+D.seq || 0`); app `ensureIds` (`src/08ob-wf-engine.js:193`) | — | — |
| `BL_LAST`, `BL_DROPS`, `BL_OPT` | — | `src/08ob-wf-engine.js:22-23`, `:127-130` | in memory only, never saved | — |

**Undo, save, ids, migration.**
- In the app, ⚒ Pályák writes under `pushUndo(['devices','paths'])` (`src/08ob-wf-engine.js:179`), and 🧶 Vezetékek under
  `pushUndo(['paths'])` (`:218`). Both save with the plan, and ids come from `ensureIds`.
- The engine's own ids are **positional**: boxes are `X1…` (`plan.js:313`) and legs `C1…` (`plan.js:380`, `:528`). They
  are renumbered on every run, so they carry no identity from one run to the next.
- Nothing the engine produces has a migration path, because none of its outputs carries a version (F7).

## 3. Findings against the principles

| id | principle | severity | finding | evidence (`file:line`) |
|---|---|---|---|---|
| R3-F1 | P-3 | **major** | **No run log.** `plan()` returns only the result (`R.legs`, `R.boxes`, `R.warn`, `R.report`). Nothing records the order in which links were searched, the congestion passes, or why a drop took its service point. The only trail is the drop-group diff between two runs (`BL_DROPS`), and it is weaker than a diff of the user's runs: `blRun` overwrites `BL_DROPS[level]` and `BL_LAST` on every call from any caller (the ⚒ dialog, the up to 3 `upFill` re-runs, 🧶, the Alosztó menu, `upSuggest`, the leaders), so "regrouped since" compares against whatever ran last (RT3-9). G7 is still open: `R.log` does not exist. P-3's "every automatic result comes with its run log" cannot be met today. | `plan.js:600`; `src/08ob-wf-engine.js:127-130`, callers `:183`, `:283`, `:294`, `src/08oc-wf-alloszto.js:86`, `src/08od-wf-uptree.js:63`, `src/08oe-wf-leaders.js:75`; docs/topology/02_ENGINE_GAPS.md G7 |
| R3-F2 | P-2 | **major** | **The three passes are not separable.** `plan()` is one 595-line function (steps 0–10). About 40 closures share its mutable locals (`warn`, `boxes`, `boxAt`, `loads`, `channel`). The dependency order is not the GO ROUTE order: room runs are routed per circuit first (§7, `plan.js:216-308`); the **trunk pathway is chosen afterwards** (`routeChannels()` at `plan.js:310`); boxes and pipes come after that (`plan.js:311-541`). The coupling runs both ways (RT3-3, RT3-4): the pathway graph's node set includes the drop anchors of step 1 (`plan.js:66`, `network.js:75-79`), so moving one socket renumbers the graph; and the trunk depends on the room runs' results, not only their order: which service points get a channel is collected in step 7 (`plan.js:228`), and with the app's `congest` 0.05 (`src/08ob-wf-engine.js:22`, `:84`) each trunk path is weighted by the cable counts step 7 pushed (`plan.js:200`, `:203`). The trunk order itself is by tree distance, then id (`plan.js:197`). The app's two buttons are presentation only: ⚒ Pályák and 🧶 Vezetékek read the same complete run (`src/08ob-wf-engine.js:177-195`, `:212-223`). The pipeline *before* `plan()` is headless step by step (spec-100 drives `geom`/`prep`/`plan` in plain Node). Inside `plan()` no step can be stopped, shown or overridden. | `plan.js:6-601`, `:66`, `:73`, `:197-203`, `:228`, `:310`; `tests/spec-100-wireway-t0.js:13` |
| R3-F3 | P-1 | **major** | **The engine's geometry truth is the room outline, not the wall.** Faces come from `floors.poly`, and walls are matched to them within 25 mm. A wall drawn without a room outline is crossed by routes (MP-5, **still holds**). A room drawn inside its walls loses its faces (F9, now only reported as `bare`). P-1 wants each fact to have one authority and an explicit link. Here walls and room outlines each hold a part of "where may a pipe run", and the link between them is a distance tolerance. | `geom.js:19-46`, `:31`; `plan.js:639-642` |
| R3-F4 | P-1 / structure | **major** | **Derived objects have no stable identity.** The `X{n}`/`C{n}` ids follow creation order, so a change anywhere renumbers everything after it. Guard rail 7 of the wireway audit ("stable generated ids") is not met. As a result, no hand fix to a generated box survives a re-run: `blClear` removes every `gen:'bl'` item (`src/08ob-wf-engine.js:170-173`). Two runs cannot be compared item by item either; only drops, keyed by member ids, can be diffed. Not every id even comes from `leg()`/`mk()` (RT3-5): the riser legs mint `C{n}` inline, the prepared-route boxes are `XE` + the digits of the prepared id (two ids with the same digits collide) and their legs `<id>.<n>`, kept outside `boxes`; and `mk()` runs lazily inside the leg walks (pull, trunk junction and service-point boxes), so box ids interleave with the leg-tracing order. | `plan.js:313`, `:380`, `:524-528`, `:552-556`; lazy `mk` at `:408`, `:450-453`, `:457`, `:466`, `:473`; WIREWAY_AUDIT §4.6 rail 7 |
| R3-F5 | structure (trade rule: switch codes) | **major** | **`to-planner` hands over wrong switch codes.** It writes `swType` 105 (csillár) and 106 (váltó) without `swNum:2`. On load, `migrate` → `swNumMigrate` treats them as old keys and turns them into **106 and 108**: csillár becomes váltó, and váltó becomes dupla váltó. **[run]** On a 3-switch probe through `convert` and the real `swNumMigrate` from `src/02-state.js`: written `K1=106, K2=106, K3=105`; after the load migration `K1=108, K2=108, K3=106`. spec-98 §6 would not catch it: the glue reads `swType` only for 107 (`src/08ob-wf-engine.js:116`, `:120-121`), and the test is skipped here. The engine result is therefore unaffected, but the converted file is not: `swType` drives the switch terminals (`src/05-totals.js:201`) and the per-type switch count of the requirements (`src/08q-req.js:150`), so the severity stands (RT3-15 refuted). | `to-planner.js:72`; `src/01-schema.js:140`; `src/02-state.js:84-87` |
| R3-F6 | P-5 | minor | **Residual silent drops after T0/F2.** F2's final check (`plan.js:571-585`) proves each member has *a leg*, not a connected route. These still go unreported: **(a)** a door further than 30 mm from every wall disappears as a portal, and its room's drops then get the misleading "no allowed wall" error (`prep.js:62`, `:80`); **(b)** a tree `up` naming something that is not a service point (a plain kötődoboz, G1) is skipped and the drop falls back to the nearest service point **without the warning G1's own rule requires** (`plan.js:128`); **(c)** a loop in a socket chain falls back without a word (`plan.js:142-143`); **(d)** a failed path for a switch leg, a lamp leg or a ceiling riser is dropped with no warning (`plan.js:290`, `:292`, `:299-300`). The traveller warns for the same failure (`:279`), and the member still counts as reached through its vertical leg. The same holds for a shutter motor leg (`plan.js:306`, no `else`), and a remote ceiling riser with no service-point face in reach falls back to the switch box without a word (`plan.js:299-301`) (RT3-18). **(e)** MP-16a: config edits naming a missing device (`prep.js:155`); **(f)** MP-18: SHU is excluded from the check (`plan.js:577`); **(g)** MP-4b/c: circle and ceiling zones are ignored (`geom.js:91`), and so is every non-ban zone (minus, előnyben), with no warning (`geom.js:91`; only a source comment says so, `geom.js:84-85`). Marks are also filtered inconsistently across levels: `faceMarks` applies a mark with no `level` to every level, `allowedFromSketch` requires the level (`geom.js:88` against `:57`); the app always sets `level` (`src/05n-marks.js:540`, `src/08i-wf-rules.js:60-70`), so only CLI or older files are exposed (RT3-13). **(h)** In the CLI, `applyEdits` and `emit.vplan` mint `'D' + (++D.seq)`, so an input without `seq` gets `DNaN` ids (`prep.js:159`, `emit.js:182`); `to-planner` guards it (`to-planner.js:42`) (RT3-18). | as listed |
| R3-F7 | P-6 | minor today, **major for the 2.0 export** | **No output carries `{format, version}`.** The affected outputs: `_takeoff.json`, which the Workflow Kit prices from (`takeoff.js:55-73`; only `meta.engine: '… (v1)'`); `v2_mennyisegek.json` (`cla.v2.js:311`); the question packs, in the BRIDGE Tuner's own style (`pack.js:2`, `{pack, rev}`: that format belongs to the Tuner, so versioning it is outside the engine's control, RT3-19); and the in-memory `BL_LAST`. A second takeoff format already exists beside `_takeoff.json`: the Sketcher package's `kind: 'vrg-sketch-takeoff'` (`tests/spec-112-sketch-survey.js:27`). The CLI reader checks the shape, not the `format` (`cli-config.js:15-24`). | as listed |
| R3-F8 | structure (1.0 review §2: duplicated programs, scattered constants) | **major** | **Tables and routers exist twice or three times.** Cable OD, conduit ID and fill rule are in `rules.js:91-96` and in `src/05w-fill.js:21-41`, under different keys (`NYM5x15`/`NYM5x10`/`CAT6A` exist only in the engine), and **no test keeps them equal**. T0 merged only `PORTAL_SLOTS`. `data.js` re-implements the plan's service points, anchors and tree for the data layer (`data.js:28-37` against `plan.js:57-62`). `05v-graph.js` is a third graph router (WIREWAY_AUDIT §2.1). `rules.stdHeight` (`rules.js:13-62`) is a second height table beside the Standards: the app pins every height (`src/08ob-wf-engine.js:55` → `prep.js:54`), so it runs only in the CLI. | as listed |
| R3-F9 | structure (global-scope hazard) | minor | **A hidden module state.** `prep.js` keeps `let CFG`. `endpoints()` sets it (`:14`), and `portals()` and `portalMembers()` read it (`:77`, `:113`). In the page `BL` is a singleton, so a run's config leaks into the next call that skips `endpoints()`. | `prep.js:8`, `:14`, `:77`, `:113` |
| R3-F10 | structure (open-bag record) | minor | **`cfg` is an open bag holding two vocabularies.** The bundled engine reads 41 `cfg` keys; the app sets 18 of them (`src/08ob-wf-engine.js:68-104`). Some of the rest are CLA answers that live in the bundled engine but are dead in the app: `worktop`, `island`, `lighting`, `socketPlan`, `shutterSwitch`, `prepared`, `risers`, `floorLinks`, `adoptSwitches`, `ctlPin`, `edits`, `spBoxSize`, `mainFeedCable`. Others are electrical knobs with no UI: `loadW`, `lightCurrent`, `groupBy`, `maxCirc15`, `minusK`, `prefK`, `viaK`. The CLI-only code is job-specific in places: `pack.js:15`, `:20`, `:29` hard-code the CLA job's switch, room and door refs; `takeoff.js:72`, `:79` its title and rooms; `cla.v2.js:93-135` its coordinates. | as listed |
| R3-F11 | P-4 | minor | **The CLI is a second command surface.** `run.js` runs at `require` time (`run.js:10-24`), and `cla.v2.js:12-13` rewrites `process.argv` to reuse it. In the app, `BL_OPT` (cornerAll, congest) is a global the dialog flips outside the action registry (`src/08ob-wf-engine.js:22`). | as listed |
| R3-F12 | P-5 / quantities | minor (R4 owns the electrical ones) | **Engine-side MP findings that still hold at this commit** (the code is unchanged since the audit): MP-6 (`plan.js:322-324`), MP-9 (`:538`), MP-11 (`:751-752`, kind-106 pairing by file order, CLI only), MP-12 (`:294-301`), MP-13 (`:588-592`, counts legs), MP-14 (`:693`), MP-15a (`:489`), MP-15c (`:534`), MP-16b (`:794`), MP-17a/b (`:644-652`), MP-17c (`emit.js:133` prints the weighted `ch.len`), MP-18 (`:577`). The app-side ones (MP-1…3, 7, 8, 10) are R2's. MP-7's root is a seam: the `sig` hashes neither `D.paths` (which `plan.js:163` reads for `via`) nor the engine's own devices (`src/08ob-wf-engine.js:104`). | as listed |
| R3-F13 | structure | minor | **Search cost.** Dijkstra uses an O(V²) scan (`network.js:46-52`), and `nearest()` runs it once per service-point face per drop (`plan.js:107-111`). That is harmless at house size (46 ms on the acceptance sketch, audit §2.1). A negotiated-congestion router (G8) re-runs it per net per pass, and `05v` already has a heap. | as listed |
| R3-F14 | P-1 / quantities | **major** | **Every used szobadoboz gets a second, generated box.** The engine makes a `kind:'sp'` box ("Szobadoboz …") on each used room face of every service point, the szobadoboz included, at the distribution height. The glue draws every box except `rbx` as a new 140 mm junction (`BOX.portalMains`), so the app shows one extra junction per used face on or beside the user's own szobadoboz. The engine's own fill check treats that same box as the szobadoboz itself (150/200 mm): the engine and the glue disagree about what the box is (RT3-7). | `plan.js:19`, `:61-62`, `:322-324`, `:590-591`; `src/08ob-wf-engine.js:185-187`; `rules.js:86` |
| R3-F15 | P-1 | minor | **Room identity is `f.num \|\| f.id`, and nothing keeps `num` unique.** Two outlines on one level with the same `num` collide silently: `roomNodes` keeps only the second room's nodes, so `zones()` never walks the first; an anchor lands in both rooms; `G.rooms.find(id)` resolves to the first. **[run]** Two rooms numbered alike: 10 graph nodes, `roomNodes` holds 5, one anchor on 2 nodes, one zone. The glue uses the same key (RT3-12). | `geom.js:19`; `network.js:75`, `:80`, `:137-142`; `src/08ob-wf-engine.js:25` |
| R3-F16 | P-6 / quantities | minor (CLI only) | **The takeoff mislabels its own figures.** Its heights are the fixed `RU.LEVEL` 2600/2450, not the run's `runHeights` (ceiling − 250/400, or the project's `trunkH`/`distH`); its main-feed cable is `undefined`, and dropped from the JSON, when `cfg.mainFeedCable` is unset although `plan()` defaults it to NYM5x10; its `wet` flag reads only `cfg.wetRooms`, not the room kinds `prep.isWet` uses (RT3-14). | `takeoff.js:9`, `:23`, `:45`, `:57`, `:62`; `rules.js:113-114`; `plan.js:540`; `prep.js:12` |
| R3-F17 | P-5 (determinism) | minor | **Order dependence beyond the Dijkstra ties and MP-11.** Lamp → switch inference sorts by distance with no id tie-break, so equal distances follow `D.devices` order; the drop → service point choice (`nearest`) and the ceiling-lamp feed (`nearestSpFace`) keep the first on equal cost, in `D.openings`-then-`D.devices` order. Grid-snapped, symmetric plans make exact ties realistic (RT3-8). | `plan.js:58-62`, `:111`, `:716`, `:760`, `:775`, `:779` |
| R3-F18 | structure (seam) | minor | **The Planner reads the engine's internals.** `08oe` and `08od` and the glue's 🧶 scope read node indices, `g.N[i].room`/`.s`, `g.adj`, leg `pts` as node indices, and `R.drops` keys. A versioned pass payload or a second router (G8) must keep the 1.x node indexing and `R` shape, or these modules break (RT3-10). | `src/08oe-wf-leaders.js:26-27`, `:76`, `:79`, `:87`; `src/08ob-wf-engine.js:204-206`; `src/08od-wf-uptree.js:65` |
| R3-F19 | structure (to-planner) | minor | **`to-planner` guesses wet-room kinds.** A wet room without "WC" in its name becomes `furdo` on both branches of the fallback, so the converted plan's kinds are guessed, not taken from the config (RT3-20). | `to-planner.js:53` |

**Where the code has moved on since the earlier audits.**
- T0 fixed F1 (lengths are geometric, `network.js:42`), F2 (`plan.js:571-585`), F3 (`geom.js:86-104`), F4
  (`prep.js:77`, `:84-85`), F5 (`plan.js:349`), F6 (`plan.js:85-91`) and L10 (sorted drop grouping, `plan.js:41`).
  These are verified by spec-100, which passes **[run]**.
- G1–G8 are all still open: `spDevs` still takes only the szobadoboz (`plan.js:19`), and the distribution still packs one
  pipe per circuit (`plan.js:373-376`).

## 4. Keep · merge · drop for 2.0

| part | verdict | why | where it goes in 2.0 |
|---|---|---|---|
| `network.js` face graph (face, soft, open edges from `build`; cross, floor and over added by `plan()` at `plan.js:76-81`; ban = no edge; geometric `geo` beside the search `w`) | **keep** | It is the right model. Its edge kinds already encode the trade rules: cross only at service points, the trunk may use a ceiling hop, the distribution may not. It is not yet a clean pass-1 product: `build` alone returns rooms joined only through open boundaries, and its node set follows the drops (RT3-2, RT3-3). | **Pass 1 (pathway)**: the candidate graph = `plan.js:56-91` lifted whole (service points, anchors, `build`, the crossing edges), taking the drop groups as input; its own viewport. Replace the scan with a heap, borrowing `05v`'s |
| `geom.load` faces from room outlines | **merge** | The face model is good, but its authority is wrong (F3). | Faces derived from walls and rooms by the core geometry (R1), with an explicit wall ↔ face link and an error for a wall without an outline |
| `geom.faceMarks`, `allowedFromSketch` (marks only) | **keep** and extend | Ban, minus and előnyben per face are the user's intent. The CLI sketch-line path is legacy. | Pass 1 input. Add circle and ceiling zones (MP-4b/c). Drop the sketch lines from the core |
| `prep.portals`, `doorLatch`, `portalMembers`, `PORTAL_SLOTS` | **keep** | One slot table since T0; the latch comes from the door. | The service-point layer of pass 1 |
| `prep.endpoints` (role, room, face, context) | **merge** | It is a fifth device classification (`codeOf`, `ROLE_OF`, the 260 mm on-wall rule). | Into R4's single device taxonomy; the engine reads it |
| `rules.stdHeight` | **drop from the engine** | It is dead in the app (heights pinned) and a second height table. | R4's Standards |
| `rules` cable, conduit and fill tables | **merge** | Duplicated with `05w-fill` and not tested equal (F8). | One catalogue (R4), read by pass 3 |
| `plan()` steps 1–7 (drops, service-point choice, tree fit, lamp units, circuits, routes, `via`) | **keep the logic, split the function** | The T2 tree fit and the T6 `via` are the user's model working. Today they are one closure (F2). | **Pass 2 (wiring)**: circuits laid on the pass-1 graph, each committed path appended to the run log (G7). The trunk choice (`routeChannels`) closes pass 2, because it reads the room runs' service points and cable counts (F2) |
| `plan()` steps 8–9 (boxes, pull and end boxes, legs, pipe packing, sizing) | **keep the logic, split the function** | These are the physical build-out. | **Pass 3 (conduits and containers)**, with stable ids keyed by node and circuit set, not position (F4) |
| `cableChecks`, `IZ`, `GROUP_K`, `VDROP` | **move** | Electrical, all marked ⚑, and MP-12/14/16b are open. Each figure needs a check by a qualified person against MSZ HD 60364-5-52 before 2.0 relies on it. The same Iz·k grouping rule also **drives** pass 3: `nMaxOf` caps the circuits per pipe from `IZ`/`groupK`, and `pack()` splits by it (`plan.js:353-376`, RT3-6). | R4's domain, as one rule that both pass 3's pipe packing and the check step after pass 3 read; lifting it out of only one of them changes the pipe counts |
| `pathReport` (Pálya-ellenőrzés) | **keep, complete the locations** | Most rows carry `{room, at}`, but not all: the per-room cable rows have no `at`, `metres`/`pref`/`heights`/`drops` carry no location, and several `warn` rows beside it have neither (`plan.js:659`, `:662-663`; warns at `:15`, `:249`, `:279`, `:781`, RT3-17). | The check panel of each pass, once every row has a place |
| CLA-born `cfg` branches (F10) and the kind-106 pairing | **drop from the core** | Dead in the app, and the CLA job is delivered (v1, v2). | A job-config adapter on the CLI side, if kept at all (§7 Q2) |
| CLI emitters (`emit`, `sheet`, `labels`, `template`) | **keep as headless viewports** | They already render a step without the UI (network sheet, circuit sheet): the P-2 "separate headless window". | The per-pass headless renderers, reading the pass export |
| `takeoff.js` | **keep, version it** | It is the money-path hand-over and has no `{format, version}` (F7). | Fed by the pass-3 export |
| `to-planner.js` | **keep until parity is proven elsewhere, fix F5 and F19** | It is the only CLI ↔ bundle acceptance (spec-98 §6). | A parity tool for the strangler waves |
| `data.js`, `led.js`, `selv.js` | **merge later** | `data.js` is the same router with a different band and crossing side (F8). | One router with a per-layer profile (band height, crossing side, cable family) |
| `cla.v2*.js`, `cla.oldplan.js`, `cla.config.js`, `pack.js`, `debug-*.js` | **park** | Job-specific or developer-only. | Outside the engine package, with the CLA job's tools |

## 5. What pins the behaviour today

**Specs** (each passed on this checkout, 2026-12-10, **[run]**):
- spec-98-wf-engine (36, of which 2 are the client-data skips recorded as passing, `tests/spec-98-wf-engine.js:36`,
  `:141`): the bundle carries the CLI tables; the glue; one undo; stale refusal; the entry points;
- spec-100-wireway-t0 (44): engine-direct on synthetic plans; T0 F1–F6, L10–L12, the report;
- spec-101-uptree (26) and spec-102-tree-fit (23): the tree and its fit;
- spec-106-via (13): drawn routes;
- spec-99-wf-alloszto (38): the Alosztó feeder;
- spec-86-wf-slots (18): one slot table.

spec-103-leaders and spec-105-chaintool also drive `blRun` (not run for this review). The census credits `08ob` with 10 specs.

**What they do not cover:**
- **The bundle = CLI parity on a real plan** (spec-98 §6) is **skipped on this machine**: the CLA fixture is client data
  outside the repo. It is also the only test of `to-planner.js`, and it would not catch F5.
- **No golden render covers the engine**: `tests/fixtures.js` never calls `blRun`/`blApply*`. A change to `plan.js`
  can move every box without one `CHANGED` line.
- **No test runs the CLI emitters**: `emit`, `emit-data`, `takeoff`, `pack`, `data`, `led`, `selv` and `cla.v2` are
  untested. The takeoff that pricing reads is unpinned.
- Determinism across input order is pinned for drop grouping and the chain heads (L10). It is not pinned for Dijkstra
  ties, which follow node index and so `D.floors` order (`network.js:48`, `:64`), nor for MP-11, nor for the equal-cost
  choices of F17 (lamp → switch, `nearest`, `nearestSpFace`).

**Parity a strangler wave must pass before 1.x engine code is removed:**
1. On the practice flat (in git, CLA-sized, 16 circuits) and on spec-100's synthetic plans: the same `legSig`/`boxSig`
   as spec-98 §6 uses (kind, endpoints at 10 mm, length, conduit), the same `checks`, the same `report.unreached`, and
   the same warning set (severity + ids).
2. The same takeoff numbers (conduit by kind × size, cable by type, boxes by kind, chases).
3. Byte-identical golden renders (the Founder's rule), plus a new engine golden if Q3 = A.

## 6. Seams for the strangler

The seams, in the order to take them:

1. **Pass 1 seam: the graph block of `plan()`, `plan.js:56-91`** (corrected after RT3-2/3). `network.build`
   (`network.js:58-100`) is pure, but it is not the pathway graph on its own: it adds only `face`/`soft`/`open` edges.
   `plan()` then adds the ceiling hops (`over`, `NW.ceilLinks`, `plan.js:76`), the wall crossings at every service point
   (`cross`, `:78-79`) and the floor links (`floor`, `:80-81`); without them the rooms connect only through open
   boundaries. Its node set is also built from anchors that include the drop groups of step 1 (`:66`), so the graph
   depends on endpoint positions, and moving one socket renumbers its nodes (`network.js:75-79`). Wrap as the pathway pass:
   - lift `plan.js:56-91` whole (service points, anchors, `build`, `ceilLinks`, the crossing edges), with the drop groups
     (`plan.js:36-46`) as its input;
   - export the graph with geometric edges, kinds and bans as a versioned payload, keyed so a node keeps its identity
     when an unrelated drop moves (F4, F18);
   - give it its own viewport; the 1.x `plan()` keeps calling the lifted block unchanged.
2. **Run log, in place:** append `{pass, circ, kind, from, to, nodes, cost}` where `P()` (`plan.js:88-91`) and
   `routeChannels` (`plan.js:194-205`) commit a path, exactly as G7 specifies. These two hooks do not cover F1's "why a
   drop took its service point" (RT3-11): log also the service-point choice in `nearest()` and `fromTree()`/`reach()`
   (`plan.js:104-133`, stored as `d.sp` at `:134-139`), the tree rejections (`treeBad`, `:117`), the chain-loop fallback
   (`:142-143`) and the ceiling-lamp feed (`nearestSpFace`, `:713-717`). This changes no result, so the goldens and specs
   stay green.
3. **Pass 3 seam: `leg()` and `mk()`** (`plan.js:313`, `:369-380`), **plus the bypasses** (RT3-5). Most boxes and pipes
   are created through these two closures, but the riser legs mint their ids inline (`:524-528`) and the prepared routes
   make their own boxes and legs outside `boxes` (`:552-556`); `mk()` is also called lazily inside the leg walks (`:408`,
   `:450-453`, `:457`, `:466`, `:473`). Stable ids (F4) therefore need the box set decided before the walks and keyed by
   node and circuit set, and the bypasses routed through the same two closures, before the conduit pass is lifted out.
4. **Pass 2:** what remains between them (`plan.js:93-310`, after the step-1 drops and the pass-1 graph block) becomes
   the wiring pass. It consumes pass 1's graph and emits `loads` and `channel` (the cable-on-edge sets) as its product.
   The trunk choice (`routeChannels`, `:310`) belongs at its end: it reads which service points step 7 used and, with
   the app's `congest` 0.05, their cable counts (F2, RT3-4).
5. **The glue stays the adapter, but it is not the only coupling** (RT3-10). `blInput` (`src/08ob-wf-engine.js:41-106`)
   is the only place the 1.x model becomes engine input, and nothing inside the engine needs the Planner's globals. The
   reverse direction is coupled too: `08oe`, `08od` and the glue's 🧶 scope read the engine's node indices and `R` shape
   (F18). A versioned pass payload or a second router must keep that shape, or those readers move with it.
6. **Before any of it:** fix F5 (one line: `swNum:2` in `to-planner.js:72`), drop `let CFG` (F9), and add the
   table-equality test for `rules` ↔ `05w-fill` (F8). These are small and pure, and they make the parity bar honest.

## 7. Open questions

**R3-Q1: How the three passes come out of the engine.**
- **A** Strangle `tools/baseline`: lift pass 1 (the graph block `plan.js:56-91`: service points, anchors, `network.build`
  and the crossing edges, fed by the step-1 drop groups), pass 2 (`plan()` §3–7, ending with the trunk choice) and
  pass 3 (§8–9, with the riser and prepared-route bypasses folded in) out behind one versioned pass contract, adding the
  run log first. The PCB-style router (G8) comes later as a second implementation of
  pass 2 under the same contract, and parity is proven against today's output.
- B Write the three passes new, as the ruling's "rebuild" reads, with the baseline kept only as the parity oracle.
- C Keep `plan()` whole; add only the run log and per-step viewports around it.

**R3-Q2: The CLA job's code inside the bundled engine** (the CLA answers branches in F10: worktop, island, lighting zones,
socketPlan, shutterSwitch, prepared, risers, floorLinks, adoptSwitches, ctlPin, the kind-106 pairing).
- **A** Move them out of the core into a CLI job adapter. The core reads only the Planner model; `to-planner` keeps the
  CLA acceptance possible.
- B Leave them in the core as they are.
- C Delete them together with the CLA CLI, since the job is delivered.

**R3-Q3: The parity bar for the engine.**
- **A** Add an engine golden: the practice flat plus spec-100's synthetic plans, with leg, box, checks and takeoff hashes
  committed and run on every machine. Any change is accepted by the Founder, as with the render goldens.
- B Keep relying on the client-data-gated spec-98 §6.
- C Both.

**R3-Q4: One export for the three passes.**
- **A** One `{format: 'vrg-wiring-run', version: 1}` file holding the three passes and the run log. The pass Viewer, the
  Rajztár D11/D12 generator, the Workflow Kit takeoff and MCP Q-19 all read it. `_takeoff.json`, and the Sketcher's
  existing `vrg-sketch-takeoff` (`tests/spec-112-sketch-survey.js:27`), become views of it. The BRIDGE Tuner packs keep
  the Tuner's own format.
- B One format per consumer.
- C Version only `_takeoff.json` now; decide the rest in P4.

**R3-Q5: Where the trunk is chosen** (F2, RT3-4). GO ROUTE puts the trunk pathway first; the code can choose it only
after the room runs, because it needs their service points and cable counts.
- **A** Pass 1 is the candidate graph only; the trunk choice closes pass 2, as the code does today, and gets its own
  viewport there.
- B Choose the trunk in pass 1 without the congestion term (`congest` 0), accepting that home runs no longer spread.
- C A provisional trunk in pass 1, re-optimised after pass 2.

**R3-Q6: Is the szobadoboz itself the service-point box?** (F14)
- **A** Yes: the engine's fill check already says so; the glue draws no extra box for a `szoba` service point, and
  the szobadoboz's size takes the runs.
- B Keep a separate 2-gang distribution box per used room face beside it, and fix the fill check to match.
- C One extra box per szobadoboz, not per face.
