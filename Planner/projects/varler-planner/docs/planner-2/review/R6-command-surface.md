# R6 — The command surface: Actions, shell & UI chrome + Links & devices: review (P1)

**Family:** Actions, shell & UI chrome + Links & devices · **Modules:** `05c-actions` 473 · `05cb-toolctl` 91 ·
`05d-shell` 229 · `05db-layout` 168 · `05dd-chrome` 44 · `05e-settings` 148 · `09-menus` 187 · `11-controls` 293 ·
`11c-wf-keys` 18 · `11s-sm-mode` 92 · `11t-sm-menu` 208 · `11u-sm-tree` 75 · `12-boot` 414 · `13-role-info` 114 ·
`05f-qr` 294 · `05g-qr-targets` 143 · `07a-link` 403 · `07b-phone-camera` 135 · `07d-linkpanel` 378 · `07e-dash-link` 139 ·
`08b-gamepad` 710 (total 4 756) · **Commit:** `60b65b5b` (read in the worktree at `4c487d3b`, which only adds the
census; `src/` is identical) · **Date:** 2026-12-10 · **Reviewer:** R6 (night run)

red-teamed: 2026-12-10, 19 confirmed, 0 refuted, 1 plausible

*Read-only review. Every claim carries `src/<file>:<line>` unless another path is given. Census figures are from
`docs/planner-2/census/census.json` (format `planner-census` v1, commit `60b65b5b`).*

## 1. What the family is responsible for

This family is everything that turns an intent into a change. That covers the user's mouse and keyboard, the
phone, the CYD desk dashboard, the Xbox controller and QR codes. It holds:

- **the action registry** (`ACTIONS`, `registerAction`, `runAction`, `05c-actions.js:21-41`), with the ⌘K palette
  (`05c:95-128`), the keyboard map (`05c:380-389`) and the status bar (`05c:140-161`);
- **the tool controller** (`TOOL_SUBS`, `toolsOff/toolCurrent/toolStop/toolStart`, `05cb-toolctl.js:28-68`). It is
  the only list of the pointer sub-tools, and it enforces the rule that at most one tool is live;
- **three UIs**:
  - the *classic* frame: header menus (`05dd-chrome.js:17-27`), the six phases with their tool buttons
    (`05db-layout.js:25-76`), the side panels bound in `11-controls.js` and `12-boot.js`, and the context menus;
  - the *shell* inspector (`05d-shell.js:137-208`). The stage rail was retired by UI-tidy T2, so only the inspector
    is rendered (`05d:124-129`);
  - the *Simplified* UI: the dial and its menu tree (`11s-sm-mode.js`, `11t-sm-menu.js`, `11u-sm-tree.js`);
- **menus and modals**: hit-testing, `openModal`, and a set of model-writing dialogs and helpers (`09-menus.js`);
- **persistence and boot**: undo snapshots, `UKEYS`, the legacy save/load (`11-controls.js:153-252`), the project
  library, autosave, `.vplan.json` export/import, the gizmo piece accessors and object placement (`12-boot.js`);
- **links and devices**:
  - the phone/relay transport and envelope (`07a-link.js`) and its gyro consumer (`07b`);
  - the connection panel (`07d`) and the CYD feed (`07e`);
  - the controller (`08b`);
  - the QR engine and its targets (`05f`, `05g`);
- **settings** (`05e`) and the BRIDGE role info texts (`13-role-info.js`, data only).

**Registered actions:** 141 of the 317. By module: 05c 84 · 11u 23 · 05f 9 · 05db 8 · 05d 4 · 05e 3 · 07d 3 · 08b 3 ·
05dd 2 · 11s 2. By census kind: 05c has 13 tool, 57 plain, 7 dialog, 1 confirm and 6 button; 11u has 22 tool
(`wf.rule.*`, `mode.note`); 05db has 2 tool.

**Entry points other families call:** `runAction`, `actionById`, `actionCtx`, `registerActions` (05c is read by 60
modules), `toolsOff` (every sub-tool start), `openModal` / `removeHit` / `hitTest` (09-menus, read by 52), `pushUndo` /
`UKEYS` / `download` (11-controls, read by 58), `pieceRef` / `pGetC` / `pSetC` (12-boot, read by 15).

## 2. The model it touches

The census lists only `09-menus` (paths, devices, objects) and `12-boot` (objects) as writers in this family. Its
heuristic misses writes made through `pieceRef()` and through closures. The real write sites are these:

| collection / state | reads | writes (`file:line`) | invariants relied on | invariants enforced |
|---|---|---|---|---|
| `devices` | all | `09-menus:136` (junction, no `layer`, dead code), `09:141-142`, `09:151-155` (board), `09:89-91` (`removeHit`), `05c:202`, `05c:465` (`dev.h`), `05d:152-154` (inspector `ref`, `h`), `12-boot:96-97` (`pSetZ`), `12-boot:341` (`mbDel`) | ids from `ensureIds` at snapshot (`11-controls:159`) | none: undo is unscoped `pushUndo()` everywhere here |
| `objects` | all | `09:159-162` (`ensureBoardObject`, **holds `boardFor:<device object>`**), `09:91` (generated lamp body), `12-boot:194-199` (`placeObject`), `05d:169-173`, `12-boot:61-101` (gizmo) | `ensureIds` | none |
| `paths` | 09, 05g | `09:129-131` (section build), `09:132-134` (circuit), `09:137-139` (parallel copy, fresh ids) | `copyRecord` gives new ids (`09:137`) | parallel path gets fresh node ids |
| `openings` | 09 | `09:175` (stairs + `state.stairDef`), `09:183-184` (door type), `05d:165-167`, `12-boot:79,85,101` | | |
| `floors` | 05d | `05d:161-163` (name, number, `ch`), `12-boot:63,77,100` | | |
| walls (`WALLS`, `SNAP`, not in `data`) | 09, 12 | `09:91` (`removeHit`), `12-boot:47,62,76,99` (`SNAP` rebuilt by hand at each site) | walls carry ids (`W12`) | `SNAP` refresh is repeated per site |
| `layers` / `stacks` | 11u, 12 | `12-boot:208` (`addLayer`, id from `Date.now()`, not `data.seq`), `11u:62` (active layer) | | |
| `LH`, `DROPC`, `GUIDES`, `GAP` (geometry facts kept outside `data`) | all | `11-controls:98,104-106,111-112,116,218-236` | none | **no undo, no action** |
| `state.*` domain numbers (`chaseFactor`, `chasePad`, `boxDepth`, `boardZ`, `plenum`) | BOM, render | `05e:66-70`, `05c:407-408` | saved inside `state` | no undo; two dialogs edit the same three numbers |
| `UKEYS` / `IDPRE` | 01, 11 | `11-controls:153`, `11c-wf-keys:11-17` (`stdHeights`, `eloPresets` appended at load) | load order (TDZ) | both lists kept in one place per key |
| whole document (load) | — | `12-boot:222-237` (`applyProjectData`, calls `migrate`), `12-boot:307-315` (autosave restore, calls `migrate`), `11-controls:249-252` (legacy load, **no `migrate`, no `ensureIds`**) | | |

**Coverage:**
- **Undo:** every write in this family snapshots everything (`pushUndo()` with no scope, `11-controls:199`). None of
  them uses the `UNDO_SCOPE` table (`11-controls:201-202`). The geometry facts `LH`, `DROPC` and `GUIDES` are not in
  the undo snapshot at all (`11-controls:159-168`).
- **Save:** `sessionObj` (`12-boot:301-304`) carries `state`, `LH`, `DROPC`, `GAP`, `guides`, `data`, the building,
  layers and stacks.
- **Ids:** every write goes through `ensureIds` at the next snapshot or save.
- **Migration:** every load path runs `migrate` except the legacy `bLoad`.

## 3. Findings against the principles

| id | principle | severity | finding | evidence (`file:line`) |
|---|---|---|---|---|
| R6-F1 | P-4 | **blocker** | **The registry is not the only door, nor the main one.** Context menus hold **233** inline `act:()=>…` closures across 28 modules, and **none** goes through `runAction`. They delete, copy, rotate, recolour, renumber and place: deleting a path, a wall, a floor or an object, a junction "here", a parallel path, a board at a point, hinge and opening flips, roof and object copies. The 1.0 review §2.7 asked for menus generated from the registry; this is still open (it counted 14 `ctxMenu` sites then). | `10-lamps.js:432,442` (the menu, R4's module), `:456-472,475-482,489-497,500-508,523-547`; `09-menus:129-185`; count `grep -o "act:()=>" src/*.js` = 233, `act:()=>runAction` = 0 |
| R6-F2 | P-4 | **blocker** | **Actions take no arguments.** `actionCtx()` holds only the mode, level, editor and selection (`05c:29-35`), so a verb cannot say *which* path section, wall or point it acts on. That is the root reason the menus above stay closures and the reason the MCP's Q-04 exists. `runAction(id, ctx)` already accepts a ctx (`05c:38`), and the QR engine is the one place that uses this to pass a target (`qrCtx` adds `qrRef`, `05f:213-214`). That precedent is the seam. A side effect: `qr.path` can never run from the palette, because its `when` needs `c.qrRef` (`05g:131`). | `05c:29-41`; `05f:208-220`; `05g:128-133` |
| R6-F3 | P-4 | **major** | **About 350 raw DOM property handlers** (`onclick`, `onchange`, `oninput`, `ondblclick`) change state or the model outside the registry: 105 in `11-controls`, 29 in `12-boot`, 3 in `09`. Examples: level heights (`11-controls:98,111-112`), drop ceilings (`:104`), guides add/delete/rename (`:218-236`), legacy save/load (`:247-252`), BOM export (`:244-246`), building switch and layout files (`12-boot:17-26`), the add-layer button (`12-boot:208`), the object library pick (`12-boot:36-38`), and the project list's load/rename/download/delete (`12-boot:295-298`). An agent or the phone cannot reach any of these. | counts by `grep -o "\.on\(click\|change\|input\|dblclick\)="`; lines as cited |
| R6-F4 | P-4 | **major** | **Three UIs and five extra drivers, each with its own vocabulary.** The *tool lists* are `TOOLKEYS` (digits and the phone, `08-interaction:295`), `TOOL_SUBS` / `TOOL_LEGACY` (`05cb:28-49`), `MODENAME` (`05c:162`), `PH_LIST` / `PH_ALWAYS` (`05db:25-49`), `SM_TREE` (`11u:21-51`) and the gamepad's `CURATED` ring (`08b:251-260`). The *step lists* are `STAGES` (`05d:18-61`) and `PH_LIST` (`05db:25`), joined by `PH_LIST[].stage` (`05db:123`), each with its own next/prev actions (`05d:219-222`, `05db:161-164`). The *grouping* is the free-text `group` string, which the palette, the inspector (`05d:177-178`) and the wheel (`08b:251`) each interpret. The SM tree, the phase buttons, the header menus and the wheel do end in `runAction` (`11t:75`, `05db:71`, `05dd:21`, `08b:352`). The duplication is in the curation, not in the execution. | as cited |
| R6-F5 | P-4 | **major** | **The phone has a second, smaller command engine.** `PLANNER_LINK` keeps its own `commands` table (`07a:54,373`) with four verbs (`07a:343-361`) that call `PLANNER_CAM`, not `runAction`. Undo and redo are a *synthetic Ctrl+Z / Ctrl+Y* (`08-interaction:653-660`), although `edit.undo` already handles the editor case (`05c:196-198`). `view.reset` is **one id with two behaviours**, and the view reset has three: the action calls `resetView()` (`05c:297`, through `vsHomeView()`); the phone's calls `camReset()`, which also forces 90° rotation and 30° pitch (`08-interaction:640-646`); and the header button 🎯 `bReset` sets `zoom=.5` and the pan by hand, skipping `vsHomeView()` (`11-controls:203`; RT6-17). The phone's tool pad is built from `TOOLKEYS` (`07a:154-171`), which is 10 modes, five of them the superseded `TOOL_LEGACY` set (`05cb:49`). None of the 110 pointer-tool actions other than those modes can be reached from the phone. The fallback is `keys`, a synthetic keystroke (`07a:250-258`). The design asked for semantic `cmd`s (`docs/2_0_architecture.md` §3, "Message types"). | as cited |
| R6-F6 | P-4 · P-6 | **major** | **A lost QR fix: `src/05f-qr.js` is older than its own test and than the link panel that calls it.** `05f` still probes ports 8080, 8081 and 3000 for `/whoami` answering `{app:'varler-relay', lan, paths:{cmd,dl}}` (`05f:131-133,140-143,161`). The relay listens on 47291 (`tools/phone-relay-server.js:177`), answers `app:'varler-phone-relay', v:3, addresses` with no `cmd`/`dl` paths (`:331-360`), and has no `/cmd` or `/dl` route (`:307-399`). `tests/qr-net-smoke.js` mocks exactly that **current** relay and asserts a 05f that walks 47291–47298, holds no `8080`, exports `qrNetHas` / `qrUseAddress`, records `QRNET.iface`, and reports `cmd` and `dl` as unserved (`:37-43,50-67`). `07d` was written against the same lost 05f: it reads `QRNET.ifaces` / `QRNET.iface` and calls `qrUseAddress` behind a `typeof` guard (`07d:54-56,291`), and its header names a `07c-share.js` that does not exist (`07d:4`). **The good copy predates git:** the test is unchanged since the initial import `35305ff7` (2026-09-17), and no commit on any branch ever defined `qrNetHas` (`git log --all -S`), so no commit lost it; only older copies on the H: machine could still hold it. Effect: with no manual `VQR_BASE` the probe never finds the relay, and because the link panel defers to `qrProbe` whenever 05f is built in (`07d:48-63`), its own correct probe (`:66-85`) is dead code. A manual base still works (`05f:149-150` → `state='manual'`, accepted at `07d:51`), and `qr.phone` with it. `qr.cmd` and `qr.dl` (`05g:70-95`) encode URLs that 404 either way. `qr-net-smoke` fails today and is not run by `npm test` (`tests/run.js:20` runs only `spec-*`). (RT6-1, RT6-2, RT6-3) | as cited; `git log -- tests/qr-net-smoke.js`; `docs/night-review/quality/01-planner-src.md:45-47` |
| R6-F7 | P-4 · security | **major** | **Any client of the relay can run any action or press any key, and the relay's own trust gate is not applied to control.** There are two doors. `cmd` → `dash.action` runs `runAction(p.a)` for whoever sends it, and its `p.mode` fallback calls `setMode` with any string, past the `mode.*` `when` (`!c.inEditor`) and unchecked against `HINTS` / `TOOLKEYS` (`07e:121-127`; `08-interaction:23-26`; `05c:171-172`). `keys` → `synthKey` dispatches a synthetic `keydown` that reaches handlers the registry never sees: digits switch tools, and Delete in Grab mode removes the whole multi-selection (`07a:243,250-258`; `08-interaction:375,380-388`). The relay binds all interfaces, upgrades every WebSocket with no Origin or token check, and takes each client's role from its own `hello`; the Planner accepts a message with no `from` as legacy phone input (`tools/phone-relay-server.js:762-766,844-846`; `07a:224`). **The relay already has a gate:** ECDSA pairing sets `__trusted` and the address sets `__local`, and they gate screenshots, ports, files and drivers (`tools/phone-relay-server.js:61-67,791,826-828,864-871`). Plain control is left open on purpose and forwarded with no check (`:957-959`), so gating `cmd` / `keys` is one relay-side check and need not wait for MCP Q-07 C (answered: Origin check, a `via` stamp, `dash.*` only when `via==='local'`; not built, the pack is on hold). `PLANNER_LINK` also still keeps a single `peer`, replaced by each `hello` (`07a:229-233`); that is MCP finding F3, still open. (RT6-5, RT6-7; the code facts of RT6-6) | `07e:121-129`; `07a:224-258`; `tools/phone-relay-server.js` as cited; `docs/mcp/DECISIONS.md` Q-07 |
| R6-F8 | P-4 (Q-04 evidence) | **major** | **Pointer tools are flags plus canvas handlers, not verbs.** A tool action only raises a flag (`MKP.on`, `EP_T.on`…) or calls `setMode` (`05c:171-172`). The work happens later, in pointer handlers that read the screen position (`05cb:10-24`). No function exists for "place endpoint SOC at (x, y, level)". The only non-mouse driver that uses pointer tools today, the gamepad, does it by **dispatching synthetic pointer and key events at screen pixels** through `PLANNER_INPUT` (`08b:543,546,557,577` → `08-interaction:789-801`). That proves MCP Q-04 C ("plan.click") works in a live tab. It also shows its limit: it needs layout (screen pixels), so it cannot run headless. | as cited |
| R6-F9 | P-4 (Q-05 evidence) | **major** | **Blocking browser dialogs are spread through the verbs.** There are 14 `confirm()` sites in 10 modules: in this family `05c:327`, `12-boot:243,316,319`, `11u:65`; elsewhere `05j`, `05m`, `05p`, `06-wall-editor` ×2, `08o` ×2, `08r`, `11b`. There are 6 `prompt()` sites: `12-boot:246,317,318`, the pairing code `07a:85`, `05-totals:86` and `08-interaction:149`. The last is a model write: the note tool takes its text from `prompt` and pushes it into `data.notes`. There are also **24 `alert()` calls** (on 23 lines: `10-lamps` 8, `06-wall-editor` 6, `12-boot` 4, `11-controls` 3, `05c` 1, `07-plane-editor` 1), which block the same way, for example `11-controls:105` and `12-boot:215` (RT6-13). `proj.save` is counted as a "button" action, but it clicks `pjSave`, which `prompt()`s for a name when the project is unsaved (`05c:329` → `12-boot:317`). The census sees 2 confirm actions because its heuristic reads only the `run` body. Tests stub `confirm=()=>true` throughout (for example `tests/spec-17-actions.js:16`). No surface can answer a confirm except the browser's modal. | as cited; counts by `grep -nE "(^\|[^a-zA-Z_.$])(confirm\|prompt\|alert)\s*\(" src/*.js` plus `window.confirm` at `08r-cinema:325` |
| R6-F10 | P-4 | **minor** | The census undercounts dialogs: an action whose `run` calls a function that opens a modal is counted "plain". In this family alone that is `app.settings` (`05e:139`→`:21`), `room.sheet`, `wall.props`, `lamp.sheet`, `door.type` (`05c:439-469`→`09:179`) and the nine `qr.*` actions (`05f:193-197`→`:229`). That is at least 14 more. | as cited |
| R6-F11 | P-6 | **major** | **The device protocols carry a `v`, not `{format, version}`, and no reader refuses an unknown one.** The phone envelope is `{v:1, from, seq, t, type, payload}` (`07a:135-137`). A message with no envelope is *accepted* as legacy v0 (`07a:224`), and `v` is never checked. The CYD snapshot is `{v:1,…}` (`07e:72`). The QR whoami check reads only `app` (`05f:161`). The legacy project save has no format at all (`11-controls:247-248`), and its load skips `migrate` (`:249-252`). `.vplan.json` is written correctly as `{format:'varler-planner', version:1}` (`12-boot:277`), but **the importer never checks `format`**: its last branch is `building:o.building\|\|o`, so it accepts **any** JSON object as a building (a `bom.json`, say), and it saves a new project entry before `loadProject` runs, so a file that fails during the load leaves a broken entry in the list (`12-boot:279-284`; RT6-20). The autosave is `{v:1,…}` (`12-boot:304`). The repo rule lets old styles stand. P-6 requires the *reader* to refuse, and none does. | as cited |
| R6-F12 | P-6 / docs | **major** | **No spec exists for 05f, 05g, 07b, 07d or 08b.** `07a` implements `docs/2_0_architecture.md` §3 (envelope, hello, caps), but that document is marked unbuilt and diverges from the code: it specifies `cmd:{tool, action, n}`, while the code sends `{id}`. The QR relay contract lives only in a source comment (`05f:140-143`), and the relay contradicts it (R6-F6). The CYD `dash` message and its three commands are documented only in the header of `07e:6-18`. The gamepad map is in the header of `08b:31-43`. The census lists `05f`, `05g`, `07b`, `07d` and `08b` with no naming spec. `08b` does have one, `tests/spec-67-gamepad.js` (78 assertions), but the heuristic misses it because the module is an IIFE with no globals. | census "Modules over 60 lines that no spec names"; as cited |
| R6-F13 | P-1 | **major** | **One fact is stored on both sides, and the copy is never kept in step.** `ensureBoardObject` writes the cabinet object with `boardFor: b`, a reference to the board *device record* (`09-menus:162`). Undo snapshots and saves go through JSON (`11-controls:168`, `12-boot:301-304`), so after either one the object carries a **full stale copy** of the device. Nothing else reads or updates `boardFor` (`grep boardFor src/` = `09:161-162` and the view filter `06c-view-core:73`). So **deleting a board leaves an orphan cabinet** (`removeHit` removes a lamp's `genId` body but not a board's cabinet, `09:89-91`), and **moving a board leaves its cabinet behind**. The identity filter `o.boardFor!==b` (`09:161`) never meets an old cabinet today: every caller passes a board it has just created (`09:142,155`, `05-totals:109`, `05p-hardware:199`, `06-wall-editor:565`, `07-plane-editor:178`; RT6-9). The file also reassigns `data.objects` (`09:161`), although the reset code warns that "other code holds references" (`12-boot:254`). | as cited |
| R6-F14 | P-1 | **major** | **Geometry facts edited outside the model, undo and actions.** Level heights `LH` (`11-controls:98,111-112`), drop-ceiling heights `DROPC` (`:104-106`), height guides `GUIDES` (`:218-236`) and the domain numbers kept in `state` (`05e:66-70`) are not in `data`. They are not in the undo snapshot (`11-controls:159-168`) and have no action, so an agent can neither set nor undo them. | as cited |
| R6-F15 | P-3 | **major** | **No command journal.** `runAction` runs the action and returns a boolean. It records nothing (`05c:38-41`), and an undo entry carries no action id or label (`11-controls:199`). Autowork with a visible trail (P-3) needs the command surface to log each verb with its arguments and result. Today only the HUD text reports anything, and it is overwritten on the next action. | as cited |
| R6-F16 | P-5 | **minor** | **Silent swallows on the command path.** A throwing `when` reads as "disabled" (`05c:36`). `toolSafe` hides tool errors (`05cb:51`). Link handler errors are dropped (`07a:274`). The CYD's `safe()` turns errors into defaults (`07e:34`). `runAction` reports a crash only in the HUD and returns `false`, the same as "unknown" or "disabled" (`05c:38-41`; MCP F2, still open). `registerAction` replaces a duplicate id silently (`05c:23-24`). `05db:147` relies on that to swap the `run` of `wf.rules` at boot, so the behaviour of that action depends on load order. | as cited |
| R6-F17 | structure | **minor** | **Duplicated verbs.** There are three deletes: `edit.delete` (`05c:201-202`), the mobile bar (`12-boot:341`) and menu items (`10-lamps:456,472,498`). The junction-on-path is written twice: `addBoxOnPath` (`09:135-136`, dead code with a `*0+` formula and no `layer`) and the live inline copy (`10-lamps:478`). The chase settings are two dialogs, `chase.settings` (`05c:400-408`) and `settingsPanel` (`05e:26-29,66-68`). `_has` uses `eval` and is unused (`05c:170`). The Simplified contract says a leaf "only ever runs runAction" (`11t:6`), but generator leaves run raw `fn` closures (`11t:75`; `11u:62,65`). The 07d header names a `07c-share.js` that does not exist (`07d:4`); with 07d's reads of `QRNET.ifaces` / `iface` and its guarded `qrUseAddress` call, it is part of the lost-05f trail (R6-F6). **One verb, contradictory confirm texts:** `proj.new` says the current work stays in the project list if it was saved (`05c:327`); `bNew` and `pjNew` say unsaved changes are lost (`12-boot:316,319`); the Simplified project leaf says the current plan "stays saved" (`11u:65`), but `loadProject` saves nothing itself and calls `hardResetWorkspace` (`12-boot:238-241`), and `newBlankProject` deletes the scratch autosave `LS_KEY` (`12-boot:272`; RT6-19). The three deletes also behave differently (R6-F22). | as cited |
| R6-F18 | P-4 | **minor** | **The keyboard map is one of several keyboard handlers.** The registry's keydown handler bails out when an editor is open (`05c:385`) and leaves undo/redo to other handlers (`05c:387`). Digits 1–9 call `setMode(TOOLKEYS[…])` directly (`08-interaction:375`, R1's module). The editors have their own capture handlers. | as cited |
| R6-F19 | P-2 | **minor** | **Viewports.** The CYD feed (`07e:56-90`) and the phone's `state` (`07a:177-189`) are the only surfaces that already show the planner's state outside the page: phase, tools, running tool, check counts and totals. Each builds its own snapshot by hand. 2.0 needs one state read that every viewport and agent shares. | as cited |
| R6-F20 | structure | **minor** | **The test hooks are a raw-JS back door.** `window.__data`, `__state`, `__setSel`, `__getWalls` and others (`12-boot:364`), plus `window.ACTIONS` (`05c:392`), are exactly the "raw-JS tool" P-4 rules out for agents. They should stay test-only, behind a flag, in 2.0. | as cited |
| R6-F21 | P-5 | **minor** | **The link panel can hang on "Keresés…" until reload.** `qrProbe` returns without calling its callback when a probe is already running (`05f:153`). `lpAuto` sets `probing=true` and clears it only in that callback (`07d:117-121`), and starts again only when `!probing` (`07d:217`). If the panel opens while a QR dialog's probe runs (`05f:251,274`), it stays in "probing" for good. (RT6-4) | as cited |
| R6-F22 | P-1 | **major** | **Three of the four delete doors corrupt the multi-selection.** `edit.delete`, the mobile delete button and Delete in Select mode remove only `selected` and never call `clearMulti()` (`05c:202`; `12-boot:341`; `08-interaction:425`). `selMulti` holds `{t,i}` index handles (`08-interaction:37-47`) and `removeHit` splices by index (`09:89-91`), so after the delete the handles point at shifted records, and the next group move, copy or delete hits the wrong ones. Delete in Grab mode does it right: it removes all of `selList()`, sorted, then clears (`08-interaction:380-388`). One verb, two behaviours. (RT6-8) | as cited |
| R6-F23 | P-1 | **minor** | **Opening a path-section dialog writes the model outside undo, even on Cancel.** `setSectionBuild` and `setSectionCircuit` create `data.paths[pi].sections[si]` with defaults before `openModal`; `pushUndo()` runs only in the OK callback (`09:129-133`). (RT6-10) | as cited |
| R6-F24 | P-1 · P-5 | **major** | **The inspector can write to an orphaned record after an undo.** Its field handlers close over `o=pieceRef(sel)` from render time (`05d:148-174`). `renderInspector` returns before rebinding when the HTML is unchanged (`05d:202` vs `:204-206`), and `doUndo` / `doRedo` do not clear that cache (`11-controls:191-195`; only `invalidateShell`, `05d:88`, does). `applySnap` replaces every collection and rebuilds every wall (`11-controls:172,177`). After an undo that leaves the shown values the same (a WASD move, say), editing a field writes to the discarded object: an undo entry is pushed and nothing visible changes. For walls this breaks the rule written at `11-controls:180`. Confirmed by reading; P2 should reproduce it. (RT6-11) | as cited |
| R6-F25 | P-1 | **major** | **Boot can wipe the restored scratch session.** `restoreSession()` runs inline at load (`12-boot:412`); `initWorkspace` runs after it through `setTimeout(…,0)` (`12-boot:381`). With no current project (the normal unsaved case) it calls `loadBuilding(blankBuilding())` without `keep` (`12-boot:378`), which resets walls, rooms, roofs and `LH` and empties cables, devices, notes, measures and openings (`00-core:214-221`), while the other restored collections stay. With a current project, `loadProject` silently replaces the restored scratch (`12-boot:377`). The order is certain from the code; P2 should reproduce the visible loss. (RT6-12) | as cited |
| R6-F26 | P-1 | **minor** | **User preferences travel inside project files.** The settings dialog stores `kbdLayout` in `state` beside the domain numbers (`05e:72`); `sessionObj` saves all of `state` (`12-boot:304`), and every loader does `Object.assign(state,o.state)` (`12-boot:223,308`; `11-controls:250`). Opening someone else's plan changes this machine's keyboard layout and other UI preferences, against 05f's own rule that machine-local config "must not travel inside a .vplan.json" (`05f:127-129`). (RT6-18) | as cited |

Seams noted for other families, not reviewed here:
- **R4:** the context-menu builder lives in `10-lamps.js` (`:432-547`).
- **R1:**
  - The global Esc handler sets `draft=null; pathDraft=null` (`08-interaction:365-366`). `05c:205-207` and
    `08b:574-575` call that a discard, against the "Esc never discards" invariant.
  - `PLANNER_CAM` / `PLANNER_INPUT` (`08-interaction:677,736`) are the adapters the phone and the gamepad drive.
- **R5:** the editors' 32 + 7 menu closures and 57 DOM handlers in `06-wall-editor` and `07-plane-editor` belong to
  the "one editor" question.

## 4. Keep · merge · drop for 2.0

| part | verdict | why | where it goes in 2.0 |
|---|---|---|---|
| Action registry shape `{id,label,group,icon,hint,alias,need,keys,when,run}` (`05c:15`) | **keep, extend** | Discoverability works: the palette, dimmed-with-`need` and the generated keys | The 2.0 verb record gains `args` (a schema), `target` kinds (`on:[…]`, as QR does), `confirm` (data, not `confirm()`), `kind` (plain / tool / dialog / file) and a result `{ok, code, reason, changed}` |
| `runAction` returning a boolean | **replace** | It swallows the reason (R6-F16) and records nothing (R6-F15) | `exec(id, args, {via})` → result, journaled; the boolean wrapper stays for the old callers |
| `05cb` tool controller (one live tool) | **keep** | The right invariant, and the one list of tools | Becomes the pointer-tool half of each verb: tool = verb + a pointer adapter that collects `args` from clicks |
| QR engine pattern (`qrRegister` → action + menu injection, `05f:189-212`) | **keep as the model** | The only subsystem where one declaration feeds the palette, the menu and the action with a target | Generalise: every verb declares `on:[kinds]`, and context menus are generated |
| 233 context-menu closures | **drop** (convert) | R6-F1 | Each becomes a verb with `on:` and `args` |
| `09-menus` model helpers (`placeBoardAt`, `addParallelPath`, `setSection*`, `editStairs`, `doorTypeDialog`) | **merge** | Model writes without a verb | Verbs in their domain families (wiring, electrical, openings); `09` keeps hit-test and modal only |
| `addBoxOnPath` (`09:135`), `_has` (`05c:170`) | **drop** | Dead code | — |
| `openModal` (`09:103-104`) | **keep, wrap** | Every dialog goes through it | Dialog descriptors (fields as data) that the UI renders and an agent fills (MCP Q-03 B) |
| Three UIs' curations (`PH_LIST`, `STAGES`, `SM_TREE`, `CURATED`, `TOOLKEYS`, `MODENAME`) | **merge** | R6-F4 | One menu model generated from verbs plus one curated ordering; the classic panels, the shell inspector, the dial, the wheel, the phone pad and the CYD are presentations of it |
| Shell inspector fields (`05d:148-174`) | **merge** | Model writes without verbs, through closures that can outlive an undo (R6-F24) | `set_property` verbs per kind (MCP Q-13 territory), which the inspector calls |
| `11-controls` DOM bindings (105) | **convert** | R6-F3 | View settings become verbs (`view.*`); geometry facts (`LH`, `DROPC`, guides) move into the model (P-1) with verbs and undo |
| Legacy save/load `bSave` / `bLoad` (`11-controls:247-252`, hidden at `shell.html:510`) | **drop** | No format and no `migrate` (R6-F11) | — |
| `.vplan.json` writer (`12-boot:277`) | **keep**; importer **fix** | The format is right; the reader must refuse unknown formats and today takes any JSON object (R6-F11) | Strangler wave 0: refuse a foreign `format`, and save the project entry only after a successful load |
| `07a` envelope, hello and caps, reconnect | **keep, re-version** | Sound transport; fallback by absence of caps | `{format:'vrg-link', version:2}`; `cmd {id,args}` routed **only** to the verb executor; the `commands` table, synthetic keys and `PLANNER_CAM` undo retired; multi-peer (MCP F3); Q-07 C trust. Until then, with R6-Q7 A, the 1.x relay forwards `cmd` / `keys` only from a trusted or local client (R6-F7) |
| `07b` legacy bridge (`07b:117-119`) | **drop** once `mobile/phone-sender.html` is verified on hardware | It says so itself | — |
| `07d` link panel | **keep, fix probe** | The diagnostics are useful; its own probe is dead code behind the lost 05f (R6-F6) | One shared `/whoami` reader for 05f and 07d, against the real relay contract, with `tests/qr-net-smoke.js` as its spec and in `npm test`; the busy-probe callback fixed (R6-F21) |
| `07e` CYD feed | **keep** | It is the prototype of P-2's console board: a second display reading state and sending verb ids | Reads the shared state read; `dash.action` → `exec` with `via` |
| `08b` gamepad | **keep** | Works through the registry for the wheel and through `PLANNER_INPUT` for the pointer | It shows what a pointer adapter must offer; keep `PLANNER_INPUT` as the live-tab pointer driver |
| `05g` `qr.cmd` / `qr.dl` | **fix or drop** | They point at nothing (R6-F6) | Rebuild on the 2.0 relay contract or remove |
| `12-boot` gizmo accessors `pGet*` / `pSet*` | **keep, move** | The uniform piece API is good | The model core (R1) as the property layer under the verbs |
| `13-role-info` | **keep** | Data only | Unchanged |

## 5. What pins the behaviour today

**Specs that cover the family** (census `specs` per module):

| area | specs |
|---|---|
| registry | `spec-17-actions` (50 assertions) |
| shell | `spec-18-shell`, `spec-25-shell-churn` |
| phases | `spec-90-wf-bar`, `spec-100-ui-tidy-t5t8` |
| tool controller | `spec-95-tool-controller` |
| keys | `spec-61-keys` |
| panels | `spec-62-panels` |
| settings / i18n | `spec-19-i18n-settings` |
| gamepad | `spec-67-gamepad` (78) |
| CYD and link | `spec-101-dash-link` |
| Simplified UI | `spec-s0` … `spec-s4`, `spec-s6` |

`12-boot` and `11-controls` are named by 109 and 60 specs, but only as boot and fixture plumbing. The golden renders
do not cover chrome: a test asserts the scene layer is identical with the shell on or off.

**Not covered:**
- the smoke suites `link-smoke`, `linkpanel-smoke`, `phone-proto-smoke`, `control-bridge-smoke`, `qr-menu-smoke` and
  `qr-net-smoke` (not run by `npm test`, `tests/run.js:20`; `qr-net-smoke` fails today, R6-F6);
- the real relay's `/whoami` against the reader (R6-F6);
- the 233 context-menu verbs as a set;
- confirm and prompt paths with a "no" answer (every spec stubs `true`);
- legacy `bLoad`;
- importer format refusal.

**Parity checks a strangler wave must pass before 1.x code here goes:**
1. **Action parity:** every one of the 317 ids still exists, with the same `when` truth table over a fixed set of
   contexts. Census `live` gives the boot-time list.
2. **Menu parity:** for each fixture and each hit kind, the generated context menu offers at least the labels the
   1.x closure menu offers.
3. **Reachability:** every verb is reachable from the palette, and every curated surface (phases, dial, wheel,
   phone pad, CYD) names only existing verbs. The `smReach` test in `spec-s3` is the model for this.
4. **Protocol parity:** the old phone page and the new envelope both still drive undo, redo, tool and reset. Run the
   smoke suites in `npm test` first.
5. **The 70 golden renders unchanged.**

## 6. Seams for the strangler

1. **The executor, first and with the fewest touch points.** Add `exec(id, args, opts)` beside `runAction`
   (`05c:38`). It builds the ctx as `{...actionCtx(), args, target, via}`, runs the action, catches with a code, and
   appends a journal entry `{id, args, via, ok, code, t, undoIx}`. `runAction` becomes `exec(...).ok`. Nothing else
   changes, and every current `runAction` caller (palette, keys, phases, header, the inspector's action buttons, SM
   action leaves, wheel, `dash.action`) is covered at once. That is not every model write: inspector fields write
   through `onchange` (`05d:205`), SM generator leaves run `fn` closures (`11t:75`), digits, Delete and Ctrl+D go to
   `08-interaction` (`:375,380-390,425`), and the phone's `commands`, `synthKey` and `dash.action`'s `setMode`
   fallback bypass the registry (`07a:343-361`, `07e:124`). The journal is complete only once these go through
   `exec` too (RT6-15).
2. **Confirm and prompt as data.** Start from the three places that already take the answer as data: `05m`'s
   `opt.yes` (`05m-stack:479`), `08o`'s `onConflict` callback (`08o-cpr:125`) and `08r`'s `opt.useGeneral`
   (`08r-cinema:325`); generalise them rather than invent a new shape (RT6-14). The verb record gains a `confirm:{text}`
   and a `prompt` field in that form. The executor asks `opts.answer` (agent: `needs-confirm` unless `confirm:true`;
   UI: the existing modal). Convert the 14 + 6 call sites one at a time, and decide the 24 `alert()`s with them
   (R6-F9). Each conversion is local.
3. **Targets for menus.** Give verbs `on:[kinds]` (the `qrRegister` shape, `05f:189-212`) and have `ctxMenu`
   (`10-lamps:432`) append generated items before the closures. Then move closures into verbs one menu at a time:
   paths, then objects, roofs, walls and rooms. Each move removes a closure and keeps the label.
4. **Pointer tools as verb + adapter.** For each tool in `TOOL_SUBS` (`05cb:28-47`), extract the click handler's model
   write into a verb taking model coordinates (`{x, y, level}` in mm). The pointer tool then calls `exec` with the
   coordinates it computed. An agent, the phone or the console calls the same verb with coordinates directly. This
   needs no layout, so it works headless. It is the strangler answer to Q-04 (§7 Q2). **Snapping belongs to the
   verb:** today's hit and snap tolerances are screen pixels divided by zoom (`snapWall` 16/zoom, `03-geometry:47`;
   `pathSectionHit` 12/zoom, `09:118`; `devHitIdx` 14/zoom, `09:123`), and `placeBoardAt` takes the DOM event
   (`09:140`). The verb needs a snap tolerance in model units, or a click and an agent call at the same point land
   differently (RT6-16).
5. **The link.** Route `cmd {id,args}` to `exec` with `via` (`07a:241,260-268`). Keep the four old command ids as
   aliases onto `edit.undo`, `edit.redo`, `view.reset` (decide which of the three behaviours, R6-F5), and
   `tool.select` → `mode.*`. Then retire `synthKey` and `PLANNER_CAM.undo`. Put the 07e `dash.*` behind the
   `via==='local'` check (Q-07 C), and gate `keys` the same way until `synthKey` is gone: it is a second door to the
   Delete and digit handlers (R6-F7). Check `dash.action`'s `p.mode` against `TOOLKEYS` or drop that fallback. Until
   the pack runs, the relay can forward `cmd` / `keys` only from a trusted or local client (R6-Q7).
6. **One state read.** A `planState()` that `07a.snapshot`, `07e.snapshot`, the status bar and the agent all read,
   instead of four hand-built copies (`07a:177`, `07e:56`, `05c:140`).
7. **Model facts last.** Moving `LH`, `DROPC` and the guides into `data` with verbs and undo is a P-1 change. It
   belongs with R1's core wave, not here.

## 7. Open questions

**R6-Q1. Do verbs take arguments?**
- **A (recommended)** Every action declares `args` and target kinds and runs as `exec(id, args)`. Menus, the phone,
  the console board and agents pass the target and values explicitly. The selection stays a convenience default.
- B Actions stay argument-free. A separate parameterised agent API sits beside them.
- C As today: callers set the selection, then run.

**R6-Q2. How are pointer tools driven by non-mouse callers? (MCP Q-04, with the evidence in R6-F8.)**
- **A (recommended)** Each pointer tool becomes a verb with model coordinates, which the pointer adapter fills from
  clicks. Agents, the phone and the console call the verb directly. It works headless.
- B Synthetic pointer events at screen pixels, as the gamepad does (`plan.click`). This works only in a live tab
  with layout.
- C Pointer tools stay user-only. Agents get only the plain verbs.

**R6-Q3. What happens to `confirm()` and `prompt()`? (MCP Q-05, with the evidence in R6-F9.)**
- **A (recommended)** The question becomes data on the verb. The surface answers it: the UI shows its modal, an agent
  gets `needs-confirm` unless it passes `confirm:true`, and the phone and console show their own prompt.
- B Remote callers always answer yes.
- C Confirm-guarded verbs are refused to every remote caller.

**R6-Q4. Three UIs: one generated menu model?**
- **A (recommended)** One menu model generated from the verbs, plus one curated ordering file. The classic frame, the
  Simplified dial, the gamepad wheel, the phone pad and the CYD are presentations of it. Context menus are generated
  from `on:` kinds.
- B Keep the three UIs as they are. Add a reachability test so none names a missing verb.
- C Retire the classic side panels and keep only the Simplified UI plus the palette.

**R6-Q5. The device protocol for 2.0.**
- **A (recommended)** One written spec in `docs/` with a `{format:'vrg-link', version:2}` envelope. It covers the
  relay's `/whoami` contract (shared by the QR module, the link panel and the relay), `cmd {id,args}` routed only to
  the verb executor, multi-peer addressing and Q-07 C trust. The old envelope stays readable for one version, and the
  synthetic keys and the separate commands table are retired.
- B Keep the v1 envelope and only document it as built.
- C Defer the protocol until the console board is designed.

**R6-Q6. The two QR codes that point at nothing (`qr.cmd`, `qr.dl`, R6-F6).**
- **A (recommended)** Hide them until the 2.0 relay serves a verb endpoint, then rebuild them on it. (The lost 05f
  did this: its test asserts that `cmd` and `dl` report as unserved, R6-F6.)
- B Fix them now on the 1.x relay (add `/cmd` and `/dl` routes and align `/whoami`).
- C Drop them.

**R6-Q7. Gate phone control on pairing now? (R6-F7, RT6-5.)**
- **A (recommended)** Yes, in the 1.x relay: forward `cmd` and `keys` only from a paired (trusted) phone or a local
  app. An unpaired `phone-sender.html` then asks for pairing instead of driving the Planner.
- B Wait for the MCP Q-07 C pack (Origin check, `via` stamp) and leave plain control open until then.
- C Leave plain control open: the LAN is trusted.
