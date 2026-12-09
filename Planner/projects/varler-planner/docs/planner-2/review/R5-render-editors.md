# R5 — Rendering & views + Surface editors: review (P1)

**Family:** Rendering & views + Surface editors · **Modules:** `04-render` 1193 · `05z-icons` 300 · `05zb-objart` 273 ·
`06c-view-core` 458 · `06d-view-export` 104 · `06e-view-plan` 243 · `05b-editor-core` 139 · `06-wall-editor` 939 ·
`06f-finom` 189 · `07-plane-editor` 368 (total 4 206) · **Commit:** 60b65b5b · **Date:** 2026-12-10 ·
**Reviewer:** R5 (night run)
red-teamed: 2026-12-10, 17 confirmed, 1 refuted, 0 plausible

*Read-only review. All `file:line` references are to `src/` unless they name another path. Figures come from
`docs/planner-2/census/CENSUS.md`. Seams with other families are noted but not reviewed.*

## 1. What the family is responsible for

It turns the model into pictures, and it holds the two editors that edit the model on a 2D millimetre surface.
- **The main surface.** `draw()` (`04-render.js:915-1184`) builds one scene string and one overlay string for the live
  canvas. It switches on `state.style`: normal, blueprint, whiteout, preview, tiszta and alaprajz (`04-render.js:917-918`).
  It hands the strings to `paintLayers()` (`04-render.js:899-906`).
- **The views.** `viewRender(def)` (`06c-view-core.js:80`) is a separate renderer. It turns a model and a view
  definition into tagged primitives and an SVG. Around it sit the sheets (`06c-view-core.js:396`, `:431`), the
  export menu (`06d-view-export.js:20-88`), the Alaprajz plan (`06e-view-plan.js:76`) and the Finom look
  (`06f-finom.js`).
- **The symbols.** The symbol set (`05z-icons.js`) and the object line-art (`05zb-objart.js`).
- **The surface editors.** The wall elevation (`06-wall-editor.js:549` `openWallView`) and the floor, drop-ceiling and
  ceiling plane editor (`07-plane-editor.js:250` `openPlaneView`). Both sit on one pointer layer, `edBindSurface`
  (`05b-editor-core.js:43-114`). They share one session model: `edCur`, `wvPush`, `wvUndo` and `wvCloseEditor`
  (`06-wall-editor.js:389`, `:519-530`).

**Registered actions (7):** `view.legend`, `layers.spotlight`, `layers.hoverInfo`, `layers.paint.all` and
`layers.paint.one` (`05z-icons.js:275-290`), plus `view.finom` and `view.apLetters` (`06f-finom.js:180-183`). The two
editors register **none** (census: `06-wall-editor` 0, `07-plane-editor` 0, `05b-editor-core` 0).

**Fan-in:** `04-render` is read by 75 modules (census hubs). The names other modules use are `draw`, `drawSoon`, `esc`,
`p2b`, `devSym`, `paintLayers`, `invalidateLayers` and `DOOR_W`/`WIN_*`. `06-wall-editor` is read by 24 modules
(`DEV_BOX_W`, `chaseDia`, `noteBox`, `roomPropsDialog`, `wvPush`, `edCur`). `06e-view-plan` is read by 8, `06c-view-core`
by 4 and `05b-editor-core` by 2.

## 2. The model it touches

| collection / state | reads | writes | invariants it relies on | invariants it enforces |
|---|---|---|---|---|
| `roofs` | `04-render.js:136`, `:461` | `04-render.js:511` `addRoof` | — | min 300 mm footprint (`04-render.js:508`) |
| `devices` | everywhere in `draw()`, both editors | 06: `:564` create, `:609` move (clip group), `:620` pull by glue, `:433-449` menu edits, `:491` devDef, `:505-517` clip; `:927` room bulk height. 07: `:162`, `:166`, `:177`. **`04-render.js:1088-1110` writes `faceBack`** | ids before snapshot (`11-controls.js:159`) | a clipped group moves as one (`06-wall-editor.js:603-609`); glued box follows its node (`:618-620`) |
| `paths` | `draw()` `04-render.js:~987`, both editors | 06: `:577` start, `:580` add node, `:583` drop lone, `:463/:468` dia/cd, `:682` duplicate, `:695-696` node, `:616` node follows device, `:744` delete. 07: `:169`, `:181`, `:186`, `:189`, `:237`, `:247` | link ids, `pruneLinks` (`06-wall-editor.js:622`) | a path has ≥2 nodes (`06-wall-editor.js:583`, `07-plane-editor.js:189`) |
| `openings` | both renderers, the editors | `06-wall-editor.js:569` create, `:692` drag, `:741` delete | host wall by geometry (`04-render.js:767`) | moves along the wall only (`06-wall-editor.js:690-692`) |
| `wallNotes` | `wallElevationData`, `planeViewData` (`07-plane-editor.js:47`) | 06: `:256-264` dialog/menu, `:596` create, `:731/:737` list, `:840` drag. 07: `:171`, `:200`, `:245` | **coordinate key** `wallKey` (`06-wall-editor.js:270`) / `planeKey` (`07-plane-editor.js:20`) | none (see F9) |
| `noteHide` | `06-wall-editor.js:266` | `06-wall-editor.js:267-269` (callers `:813`, `07-plane-editor.js:311`, `10-lamps.js:505`) | — | — |
| `objects` | `viewModel` `06c-view-core.js:73` | via `ensureBoardObject` (`09-menus.js:159-162`) from `06-wall-editor.js:565`, `07-plane-editor.js:178`; `o.front` via `apFrontCycle` `06e-view-plan.js:131` (caller `10-lamps.js:466`) | `boardFor` holds an **object reference** (`09-menus.js:161-162`) | — |
| rooms (`ROOMSB`, `data.floors`) | floor labels, `viewModel` | `roomPropsDialog` `06-wall-editor.js:902-909` | — | — |
| `state.*` (view) | all renderers | `vexpSheet` swaps `state.rot`/`pitch` and restores them (`06d-view-export.js:20-24`); `apDevCode` swaps `state.style`/`showRefs` (`06e-view-plan.js:185-186`) | the restore runs in `finally` | — |

**Undo and save coverage, per write:**
- **Editor session.** `openWallView` and `openPlaneView` take a full `snap_()` as `E.base` (`06-wall-editor.js:554`,
  `07-plane-editor.js:252`). Save pushes that snapshot as **one** global undo step; discard applies it
  (`06-wall-editor.js:523-529`). So the session as a whole is covered, objects and rooms included.
- **Inside the session.** Creates, menu edits, list edits and deletes call an **unscoped** `wvPush()`, which is a full
  snapshot (`06-wall-editor.js:561`, `:567`, `:576`, `:595`, `:727`, `:739`; `07-plane-editor.js:174`, `:180`, `:235`,
  `:243`). Drags call a **scoped** push, `wvPush(edDragScope(kind))` (`05b-editor-core.js:87`), and those scopes are
  wrong for nodes (F4). `wvAddPathNode`/`pvAddPathNode` push nothing (`06-wall-editor.js:579`,
  `07-plane-editor.js:184`). One Ctrl+Z therefore removes the whole path back to its start.
- **Roofs.** `addRoof` → `pushUndo()` unscoped (`04-render.js:510`). Covered.
- **`faceBack`.** No undo step, and it is saved: `sessionObj` serialises `data` whole (`12-boot.js:301-304`). Every
  snapshot carries it.
- **`roomPropsDialog`.** Calls `pushUndo()` (`06-wall-editor.js:902`). `UKEYS` has no rooms entry
  (`11-controls.js:153`), so a **building** room (src `'B'`, `ROOMSB`, persisted at `12-boot.js:303`) is not restored by
  undo. A `data.floors` room is restored.
- **Ids.** `snap_` runs `ensureIds` (`11-controls.js:159`). `wvDuplicateBeside` creates a path with no id
  (`06-wall-editor.js:681`); it gets one at the next snapshot.
- **Migration.** Nothing in this family touches the schema version.

## 3. Findings against the principles

| id | principle | severity | finding | evidence (`file:line`) |
|---|---|---|---|---|
| R5-F1 | P-2 | **major** | `draw()` is one surface for every step. In the same pass it reads the tool drafts (`wallStart`, `objGhost`, `roofStart`, `floorDraft`, `cursor`), builds the scene, writes the DOM (`hBox`, `statusBar`, `renderShell`), recomputes totals and schedules a save. A process step cannot be rendered with it unless the whole UI state is present. Steps are style switches on one canvas, not surfaces. | `04-render.js:915-918`, `:921-985`, `:1176-1184` |
| R5-F2 | P-2 (positive, with limits) | minor | **The view core is the start of P-2.** `viewRender(def)` takes an injected `def.model` and `def.camera` (`06c-view-core.js:80-81`) and says it never touches `draw()` (`:7`). It still reads globals: `viewModel` reads `WALLS`/`data`, `layerShows`, `allRooms` and `genObjectsVisible()` (`:69-78`), and `viewPaperArea` reads `state.apFinom` (`:429`). `vexpSheet` builds its camera by **mutating `state.rot`/`pitch` and restoring them** in `finally` (`06d-view-export.js:20-24`); `apDevCode` does the same around `devSym`, not `viewRender` (`06e-view-plan.js:185-186`). All of it is synchronous and `viewRender` reads no `state` itself, so there is no live re-entrancy bug today (RT5-10); the swaps are a habit to remove, because the camera should come from the def. | `06c-view-core.js:7`, `:69-81`, `:429`; `06d-view-export.js:20-24`; `06e-view-plan.js:185` |
| R5-F3 | P-2 | minor | The editor renderers are already split into data and SVG: `wallElevationData`/`wallElevationSVG` (`06-wall-editor.js:201`, `:271`) and `planeViewData`/`planeViewSVG` (`07-plane-editor.js:24`, `:56`). Room unfold renders elevations with no editor open (`07-plane-editor.js:347`). But they read the session globals `WV`/`PV` (flipSide, mirror, layers, hLines, warp, drag) (`06-wall-editor.js:206`, `:275-277`, `:291`, `:315`, `:357`; `07-plane-editor.js:60`, `:105`), and the window size, but only in fullscreen (`WV.full`/`PV.full`, `06-wall-editor.js:272-273`, `07-plane-editor.js:57-58`). The goldens never set `.full`, so the `innerWidth=1600` pin (`tests/golden.js:25`) is not there because of the editors (RT5-12). The mount seam `edMount(E)` exists (`05b-editor-core.js:40`) but nobody calls it: both renderers write `modalEl` directly (`06-wall-editor.js:747-750`, `07-plane-editor.js:260-262`). | as cited |
| R5-F4 | P-5 / undo | **major** | **A node drag is undone only partly.** `edDragScope('node'/'seg'/'warp')` gives `['paths']` (`05b-editor-core.js:31-36`). But `setNode` → `wvSetNode`/`pvSetNode` → `wvPullLinkedDev` also moves every **glued** device (`06-wall-editor.js:693-697`, `:618-620`; `07-plane-editor.js:167-170`), and `setLink` always glues (`01-schema.js:85-87`). Ctrl+Z in the editor puts the node back and leaves the box where it was dragged. The glued pair then disagrees and nothing reports it. `tests/spec-16-render-history.js:82` pins the wrong scope as correct. The fix is one line and needs no seam: `UNDO_SCOPE.devPath` already exists and the `dev` kind already uses it (`05b-editor-core.js:35`, `11-controls.js:201`) (RT5-15). | as cited |
| R5-F5 | P-5 / undo | major | Undo does not restore the properties of a building room. `roomPropsDialog` → `pushUndo()`, and the snapshot holds `UKEYS` + walls, not `ROOMSB`. Its sibling "apply heights" sets `d.h` in bulk without moving the glued nodes, which breaks the glue silently (compare `wvPushLinkedNodes`, `06-wall-editor.js:615`). | `06-wall-editor.js:902-909`, `:927`; `11-controls.js:153`, `:159-167` |
| R5-F6 | P-1 | **major** | The position of a glued box is stored **twice**: on the device (`x,y,h`) and on the path node (`x,y,h`). Imperative pushes keep the two in step (`wvPushLinkedNodes` / `wvPullLinkedDev`, `06-wall-editor.js:615-620`; `pvSetDevice`/`pvSetDeviceZ`, `07-plane-editor.js:159-166`). Every writer has to remember to call them, and F4, F5 and `wvDoClip` are three that do not: the clip moves the box (`06-wall-editor.js:505-515`, caller `:501`) and leaves its glued node behind (RT5-5). This is the geometry↔topology link that P-1 says must be explicit, not copied. | as cited |
| R5-F7 | P-1 | minor | The renderer writes a camera-dependent view fact into the model: `d.faceBack` on every device, on every `draw()`. It is saved and snapshotted with the project. `08ob-wf-engine.js:187` even creates devices with `faceBack:false`. | `04-render.js:1088-1110`; `12-boot.js:304`; `tests/spec-12-browser-fixes.js:49` |
| R5-F8 | P-5 | **major** | Wall notes and per-surface note hiding are keyed by **rounded coordinates** (`wallKey`, `06-wall-editor.js:270`; `planeKey`, `07-plane-editor.js:20-21`), even though walls carry ids. Moving or resizing a wall, or reshaping a room, orphans its notes. They stay in `data.wallNotes`, render nowhere and nothing reports them. The key also has no wall face: a note placed on one face shows on the other face at the same `u`, and the per-surface hide toggle hides both (`06-wall-editor.js:216-218`, `:595-596`, `:802-804`) (RT5-17). | `06-wall-editor.js:270`, `:596`, `:813`; `07-plane-editor.js:47`, `:200`; `10-lamps.js:504-505` |
| R5-F9 | P-5 | minor | `wvDuplicateBeside` builds the copy with `type:pa.type`, but paths carry `ptype` and `rule` (`06-wall-editor.js:577`, `05r-channel.js:43`). A duplicated kábelcsatorna run silently becomes the default path kind, and it loses `route:'channel'`, so it drops out of `chnRoutes()` (`05r-channel.js:50`). The copy's nodes also keep the original's node ids (`:676`; `ensureIds` fills only missing ids, `01-schema.js:35-37`), against the copy rule at `01-schema.js:45-49`; lookups are path-scoped today (`01-schema.js:59-62`), so that part is latent. The sibling `addParallelPath` does it right (`copyRecord`, node ids deleted, `09-menus.js:137-139`): duplicated logic that has drifted. The function is shared by both editors (RT5-7, RT5-8). Circuits are deliberately not copied, and the code says so. | `06-wall-editor.js:675-682` |
| R5-F10 | P-4 | **major** | Neither editor module registers an action. Opening and saving are registered elsewhere (`editor.wall`, `room.floorview`/`ceilview`/`dropview`, `editor.close.save`, `05c-actions.js:312-318`, `:443-451`), but every command *inside* an editor is reachable only through context menus, the rail and modal buttons: create device/opening/path/note here, link, clip, define, duplicate, warp (Alt+click), list edits. The `room.*view` actions take only `data.floors` rooms, so a building room (`ROOMSB`) opens the plane editor only through the context menu (`10-lamps.js:532-533`) (RT5-13). An agent, the phone or the console board cannot drive an editor without a raw-JS back door. | `06-wall-editor.js:586-598`, `:431-449`, `:456-476`; `07-plane-editor.js:192-204`; `05b-editor-core.js:73` |
| R5-F11 | P-3 | major | No editor in the family has an automatic mode or a step log. The wall and plane editors are fully manual. The only "auto" nearby (room-auto, wf engine) lives in other families and does not play back in these surfaces. | `06-wall-editor.js:549-598`; `07-plane-editor.js:174-204` |
| R5-F12 | structure (1.0 §2.4) | major | **Partly moved on.** The pointer and drag layer, warp, selection rail, keyboard map and session are now shared (`05b-editor-core.js:43-114`; `06-wall-editor.js:389-547`). The commands are still written twice: `renderWallView` 104 lines (`06-wall-editor.js:746-849`) vs `renderPlaneView` 88 (`07-plane-editor.js:258-345`); `wvList*` (`06:699-745`) vs `pvList*` (`07:206-248`); `wvCreateItems` (`06:586-598`) vs `pvCreateItems` (`07:192-204`); `wv`/`pvStartPath`/`AddPathNode`/`FinishPath` (`06:576-584` vs `07:180-190`); `wvSetDevice` vs `pvSetDevice` (`06:600-610` vs `07:159-164`). Some commands are already shared and branch on `PV`/`WV` instead: the device and section items, the rail and the duplicate (`06:400-418`, `:431-476`, `:664-673`; `07:342-343`) (RT5-8); they are where the projection-specific crashes and drift sit (F17). The descriptor promised in the repo `CLAUDE.md` ("a new surface = a descriptor + renderer") covers only pointer routing. | as cited |
| R5-F13 | structure (1.0 §2.6) | minor | **Partly moved on.** There are now two layers with string-diff painting (`04-render.js:899-906`), a rAF `drawSoon` (`:911-914`) and `sceneVer` (`:898`). But `draw()` is still a synchronous full rebuild, on ≈550 source lines vs 22 `drawSoon()` lines (grep). An editor drag calls a full `draw()` on every pointermove (`05b-editor-core.js:106`). The 2D drafts (wall rubber band, object and build ghosts, roof and floor drafts) and the hover highlight are built into the **scene** string, not the overlay, so a hover re-parses the drawing. | `04-render.js:921-985`, `:1137-1138` |
| R5-F14 | structure (1.0 §2.3, §2.5) | minor | **Confirmed.** Editor selection and drag targets are array indexes (`data-di`, `data-pi`, `data-ni2`, `05b-editor-core.js:55-75`; the comment at `06-wall-editor.js:390-391` records the bug this caused). Most editor commands still take full snapshots (see §2). Scoped undo exists only for drags. | as cited |
| R5-F15 | P-6 | minor | "Fal nézet JSON" downloads raw `wallElevationData` with no `{format, version}` (`06-wall-editor.js:823`). | as cited |
| R5-F16 | structure | minor | Model writers sit inside a renderer: `addRoof` and `roofDlg` live in `04-render.js:507-518`. Domain constants also live in the render and editor modules: `DOOR_W`/`WIN_*` (`04-render.js:704`), `DEV_BOX_W` (`06-wall-editor.js:17`), `CHASE_RHO` (`:143`), `ROOM_USE`/`ROOM_ENV` (`:853-862`). The short globals `bx`/`by` (`04-render.js:847-848`) and `WV`/`PV` (`06-wall-editor.js:388`) share the one scope (census). | as cited |
| R5-F17 | structure (1.0 §2.4) | **major** | **The plane editor crashes on both link commands.** "🔗 Csatlakoztatás pályához…" (device menu and rail) and "🔗 Csatlakoztatás készülékhez…" (section menu and rail) are offered in the plane editor without a `WV` guard, and both reach `WV.r` while `WV` is `null`: a TypeError. The neighbouring items are guarded (`:440-442`). No test calls either function (RT5-1). | `06-wall-editor.js:447` → `:629-630` → `:653` → `:683`; `:471` → `:642`; `07-plane-editor.js:342-343`; `06-wall-editor.js:405`, `:407` |
| R5-F18 | P-5 | **major** | **A click on the backdrop orphans the editor session.** It calls `closeModal()`, not `wvCloseEditor`: the editor vanishes, `WV`/`PV` stay set and the capture keydown listener stays. From then on Ctrl+Z/Y on the main canvas run `wvUndo`/`wvRedo`, Esc is swallowed, every registered key action is skipped (`if(edCur())return`), and `E.base` never reaches the global stack, so the session's edits cannot be undone globally. Nothing reports it; only a project load clears it (RT5-2). | `09-menus.js:96`, `:105`; `06-wall-editor.js:524-528`, `:531-544`, `:557`; `05c-actions.js:385`; `12-boot.js:235-236` |
| R5-F19 | P-5 / undo | **major** | **"⚙ Szakasz kivitele…" in the editor leaves the session.** `setSectionBuild` uses the plain `openModal` and the global `pushUndo()`, not `wvOpenModal`/`wvPush`. OK and Mégse both `closeModal`, which orphans the session as in F18; the edit lands on the global stack while the session is open, the editor's Ctrl+Z cannot undo it and `E.dirty` stays false (RT5-3). | `06-wall-editor.js:469`; `09-menus.js:104`, `:129-131`; `11-controls.js:199`; contrast `06-wall-editor.js:546-548` |
| R5-F20 | P-5 / save | minor | **Autosave writes the uncommitted session.** Every editor drag and command calls `draw()`, which calls `scheduleSave()`, and `sessionObj` serialises `data` as it is; `E.base` is never persisted. After a reload or crash mid-session the edits the user meant to discard are kept and the pre-session state is gone. "Only committed on save" holds in memory, not on disk (RT5-4). | `04-render.js:1184`; `12-boot.js:301-306`; `05b-editor-core.js:106`; `06-wall-editor.js:518` |
| R5-F21 | P-5 | minor | **Height setters flatten a clip group.** `pvSetDeviceZ` sets every member of the group to the same absolute height, so a vertically clipped group (72 mm apart, `wvDoClip` up/down) is stacked onto one height; `roomPropsDialog`'s "⤓ Alkalmaz" sets `d.h` per device with no `clipGroupOf` at all. The wall editor applies a delta to the group instead. Silent; undoable (RT5-6, RT5-16 b). | `07-plane-editor.js:165-166` (callers `06-wall-editor.js:445`, `07-plane-editor.js:236`); `06-wall-editor.js:921-928`; contrast `:608-609`, `:514-515` |
| R5-F22 | P-5 | minor | **The plane editor ignores layer visibility.** `wallElevationData` skips hidden-layer devices, paths and openings (`layerShows`); `planeViewData` only carries layer opacity (`lyrTagOp`), so items on a hidden layer show and can be dragged in the plane editor. The two projections have drifted (RT5-9). | `06-wall-editor.js:207`, `:209`, `:212`; `07-plane-editor.js:31-46`; `05l-layers.js:109-120`; `02-state.js:56-57` |
| R5-F23 | P-5 / undo | minor | **The room sheet's "⤓ Alkalmaz" commits before Mentés/Mégse.** It runs its own `pushUndo()` and sets the heights at once; Mégse reverts nothing, and one dialog can leave two undo entries (RT5-16 a). | `06-wall-editor.js:921-928`, OK handler `:902`; `09-menus.js:104` |
| R5-F24 | structure (1.0 §2.6) | minor | **The editors hold model references across undo.** `WV.r` is a wall object kept for the whole session, but every unscoped `wvPush` → `wvUndo`/discard runs `applySnap`, which rebuilds every wall object; `PV.room` is held the same way across a `data.floors` restore. This breaks the repo rule "never hold a wall reference across an undo" (`11-controls.js:180-182`); it works only because the editor never edits walls or rooms and reads only coordinates (RT5-18). | `06-wall-editor.js:549`, `:521`, `:526`; `11-controls.js:164`, `:177`; `00-core.js:190`; `07-plane-editor.js:251`, `:258` |

## 4. Keep · merge · drop for 2.0

| part | verdict | why | where it goes in 2.0 |
|---|---|---|---|
| `viewRender` + `VIEW_STYLES` + sheets (`06c`) | **keep, as the render contract** | pure in shape: model + def → tagged primitives → SVG through a style sheet | the renderer every step viewport uses; the def carries everything now read from `state` |
| `paintLayers` scene/overlay diff (`04-render.js:899`) | keep | measured win, small and clear | the sink of every viewport, not only the main canvas |
| `draw()` style branches (`04-render.js:917-918`) | **merge** into step views | each style is a view def; tool drafts go to the overlay | one view def per step plus a draft overlay owned by the tool |
| `wallElevationData` / `planeViewData` | keep | already data-first | projections of the surface editor; `WV`/`PV` reads become def params |
| `edBindSurface` (`05b`) | keep and extend | the right abstraction (1.0 §2.4 fix, half done) | the one surface editor; setters become registered commands with do/undo |
| `wv*` / `pv*` command pairs (§3 F12) | **merge** | duplicated where written twice, and drifting where already shared: the shared items branch on `WV`/`PV` and crash or diverge by projection (F17, F21, F22); F9 lives in a shared function | one command set parametrised by the projection |
| editor session (`E.base`, save/discard) | keep the behaviour, rebuild the mechanics | the Founder-facing semantics (Esc never discards) are right; the mechanics are not: full snapshots, a session that a backdrop click or a plain sub-dialog can orphan (F18, F19), and autosave that writes it uncommitted (F20) | a command group with one owner of open/close: save = commit the group, discard = undo it; autosave per §7 Q6 |
| device↔node glue as copied coordinates | **drop** | F4, F5, F6 | the node references the device; its position is derived (§7 Q2) |
| `wallKey` / `planeKey` coordinate keys | **drop** | F8 | wall id / room id + migration that reports orphans |
| `faceBack` on devices | drop from the model | F7 | a per-view computed set |
| `05z-icons`, `05zb-objart`, `06e`/`06f` looks | keep | well-separated, specced (spec-57, 78, 79, 80, 110) | style sheets and symbol libraries of the view core |
| `vexp*` state swapping (`06d`) | merge | F2 | export = `viewRender(def)` with an explicit camera, no global mutation |
| `addRoof`/`roofDlg` in `04-render` | move | F16 | the building-geometry editor (R1 seam) |

## 5. What pins the behaviour today

**Goldens** (`tests/golden.js:34-61`, 70 renders, 6 fixtures):
- `drawNormalGeom` at rot 0/45/90 and plan2d
- `drawBlueprintPlan` and `drawBlueprintIso`
- `wallElevationSVG` near and far
- `planeViewSVG` for floor, drop and ceiling
- `chaseSummary`, regex-extracted from the elevation SVG
- `session` data

**Specs** (census): `04-render` 83, `06-wall-editor` 26, `07-plane-editor` 17, `06c` 5, `06d` 5, `06e` 4, `05z` 4,
`05b` 4, `06f` 1, `05zb` 1. The relevant suites are `spec-05`, `06`, `07`, `15-surface`, `16-render-history`, `56`, `57`,
`69`, `73`, `75`, `78`, `79`, `80` and `110`. They are assertion-based, not hashed.

**Not pinned:**
- **`draw()` itself.** `docs/PRIMER.md` §2 already says so. Not covered: device symbols (`devSym`/`icoSym`,
  `05z-icons`), paths and cables in plan, notes, measures and the whole overlay.
- **These styles:** tiszta (`04-render.js:86`), preview (`:634`), whiteout (`:599`), Alaprajz (`06e-view-plan.js:76`)
  and Finom (`06f`).
- **These outputs:** `viewRender`, the sheets and vexp (`06c`/`06d`), objArt, room unfold.
- **Editor commands and undo round-trips.** spec-16 checks scope *names* and so pins F4 as correct
  (`tests/spec-16-render-history.js:82`).

**Parity checks a strangler wave must pass before 1.x code here can go:**
1. **Hash the scene layer** of `draw()` per fixture for each of the six styles. Hash the overlay separately so the
   move of the drafts into the overlay (F13) can be done deliberately.
2. **Hash `viewRender`** output per fixture for the default def, explode, plates, and the A3/A4 paper sheets.
3. **Undo round-trip property.** For each editor command and each drag kind, run it, then `wvUndo`. `data` and walls
   must equal the start byte for byte. This fails today on F4 and F5, so fix those first and record them as intended
   golden moves.
4. **Scripted editor session replay.** Create, drag, link, clip, duplicate and delete on both projections, then compare
   `sessionObj().data`. This is the proof that the merged command set equals `wv*` + `pv*`.
5. **Pin fullscreen.** The goldens render the editors with `.full` unset, so window size does not reach them today.
   Add a fullscreen render per editor (with the `innerWidth` pin, `tests/golden.js:25`) before window size becomes a
   def param (F3, RT5-12).
6. **Cover the shared commands on both projections.** Call every `wvDeviceItems`/`wvSectionItems` action with `PV`
   open; today the link commands are never called (F17).

## 6. Seams for the strangler

1. **`viewRender(def)` (`06c-view-core.js:80`) is the seam for P-2.** It already accepts `def.model` and `def.camera`.
   First move `state.apFinom` (`:429`) and the layer visibility into `def`. Then each process step gets a view def,
   rendered into its own mount: a headless window, a page, or a console panel. No `draw()` is involved.
2. **Lift `WV`/`PV` out of the editor SVG builders.** Pass `{flipSide, mirror, layers, hLines, warp, drag, size}` as one
   def argument to `wallElevationData`/`wallElevationSVG` and `planeViewData`/`planeViewSVG`. The goldens stay
   identical at the default def (the identity trick in `PRIMER.md` §2). After that, the elevation and plane views are
   viewports too.
3. **`edMount(E)` (`05b-editor-core.js:40`).** Make `renderWallView`/`renderPlaneView` write into `edMount(E)` instead
   of `modalEl`. The editor can then live in a separate window or panel. This is **not** a two-line touch (RT5-14): the
   editors find their controls with the document-global `$` (84 calls in 06, 29 in 07), every sub-dialog and
   `closeModal` write `modalEl`, and `wvOpenModal` depends on `edRender` overwriting the dialog in `modalEl`
   (`06-wall-editor.js:546-548`). The lookups must go through `edMountQuery` and sub-dialogs need their own mount
   first.
4. **The `edBindSurface` descriptor (`05b-editor-core.js:43`).** Route `setDev`/`setNode`/`setNote`/`setOpening`, and
   the create and list commands, through registered actions with do/undo. That fixes F10 and F14 together, and the
   `wv*`/`pv*` pairs collapse behind it (F12). F4 does not wait for it (RT5-15).
5. **`draw()`.** Leave it last. Keep `paintLayers` as the sink, move the drafts into the overlay, then cut the
   per-style branches into view defs.

**Order:**
0. Fix the 1.x defects that need no seam, each a recorded intended change: F4 (`edDragScope` → `devPath`, update
   `tests/spec-16-render-history.js:82`), F17 (guard the link items on `WV`), F18 and F19 (close the session through
   `wvCloseEditor` / `wvOpenModal`).
1. Add the goldens in §5.
2. Do seam 2 (a pure move), then seam 3 (not pure: the `$` lookups move first).
3. Do seam 4. It is an intended undo fix, recorded.
4. Do seam 1 for the step viewports.
5. Do `draw()`.

R1 owns `snap_`/`UKEYS`/ids (F5, F14). R2/R3 own the topology side of the glue (F6). R6 owns registration (F10). R7 owns
the Stack hooks (`stkHookSvg` at `04-render.js:1174` and `06-wall-editor.js:353`).

## 7. Open questions

1. **What do the first P-2 viewports render from?**
   - **A (recommended):** the view core: `viewRender(def)` plus the lifted elevation and plane builders. Each step is a
     view def and opens in its own window or panel.
   - B: the live `draw()` with a per-step style flag.
   - C: none until the console board is designed.
2. **Who owns the position of a box that a path is glued to?**
   - **A (recommended):** geometry does. The device holds the position, and the topology node references the device
     and derives its position.
   - B: keep both copies, with a central sync and a check that reports disagreement.
   - C: the node owns it.
3. **Wall and room notes when a wall moves or a room changes shape.**
   - **A (recommended):** key them to the wall or room id, migrate the old keys, and report any note that cannot be
     placed.
   - B: keep coordinate keys and only report orphans.
   - C: fold them into the plan notes.
4. **The editor session in 2.0.**
   - **A (recommended):** keep "edit live, then Mentés/Elvetés" as one undoable group of commands.
   - B: drop the session. Every edit is a normal global undo step.
   - C: make each editor a separate document that is merged on save.
5. **What "autowork" means for the wall and plane editors.**
   - **A (recommended):** the computer places endpoints at standard heights and routes chases by the rules, step by step
     on the surface, with a run log you can scrub.
   - B: only auto-tidy (snap, align, space evenly).
   - C: the surface editors stay manual, and autowork lives only in the topology and wiring editors.
6. **What autosave keeps while an editor session is open (F20).**
   - **A (recommended):** autosave the committed state plus the open session as a separate draft; after a reload or
     crash the Planner offers "restore the editor session" or "discard it".
   - B: keep today's behaviour: autosave writes the live edits, so a crash commits them.
   - C: pause autosave while a session is open; a crash loses the session's edits.
