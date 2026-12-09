# R4 — Electrical domain: review (P1)

**Family:** Electrical domain · **Modules:** 05-totals 234 · 05h-rooms 168 · 05i-spans 78 · 05j-circuits 259 ·
05k-room-auto 338 · 05p-hardware 380 · 05q-rf 143 · 05r-channel 149 · 05s-endpoints 427 · 05t-needs 346 · 05u-arms 124 ·
05v-graph 120 · 05w-fill 315 · 05x-cabinet 164 · 06a-portals 183 · 06b-clusters 353 · 10-lamps 550 · 10b-notes 500
(4 831 lines, 105 actions; census `docs/planner-2/census/CENSUS.md`) · **Commit:** 60b65b5b · **Date:** 2026-12-10 ·
**Reviewer:** R4 (night run)

red-teamed: 2026-12-10, 18 confirmed, 0 refuted, 0 plausible

*Read-only review. Every `file:line` is in `src/` at 60b65b5b unless another path is given. Seams to other families are
named, not reviewed: R1 (schema, undo, ids), R2/R3 (paths, wiring engine, 08l/08n/08ob writers), R5 (symbols, render),
R6 (actions, context menus), R7 (stack roles, cinema).*

## 1. What the family is responsible for

Everything that turns a drawn building into an electrical installation: **what a device is** (types, kinds, endpoint
codes, hardware nodes, lamps), **where it belongs** (rooms, host walls, spans between terminals), **what feeds it**
(two stored circuit models plus computed defaults, switch control, RoomBox service areas, the cabinet schedule), **what it needs** (per-room need
checklists, placement suggestions, RF coverage), and **what it costs in metres and pipes** (the fill: runs and conduit
sizes; the classic BOM, cable list, wire list and schedule). It also carries two modules that are not electrical at all:
`10-lamps.js` is half lamp data sheet and half the **stage context-menu dispatcher for every entity** plus the v1
routing engine (§2, F4), and `10b-notes.js` is the annotation sub-layer.

**Entry points (actions, by module, census):** 05s 48 (`ep.place`, `ep.ctl` and one `ep.place.<CODE>` per code,
`05s-endpoints.js:414-419`) · 05p 11 (`hw.rbx` … `hw.base`, `hw.serve`, `hw.cloud`, `05p-hardware.js:354-367`) ·
05j 7 (`circuit.*`, `05j-circuits.js:215-247`) · 06b 7 (`cls.*`, `ideal.*`, `stack.ensure`, `preload.open`,
`06b-clusters.js:328-342`) · 05w 6 (`fill.*`, `05w-fill.js:295-307`) · 10b 6 (`note.*`, `10b-notes.js:471-485`) ·
05k 4 (`room(s).autoclip`, `room(s).autolink`, `05k-room-auto.js:314-326`) · 05t 4 (`need.*`, `sug.toggle`,
`05t-needs.js:329-336`) · 06a 3 (`pt.place`, `pt.auto`, `rail.route`) · 05q/05r/05u/05x 2 each · 05h 1 (`room.renumber`).
05-totals, 05i, 05v and 10-lamps register **none**: their capabilities are reached through buttons
(`11-controls.js:92`) and the context menu (`10-lamps.js:442`).

**Fan-in (census):** `10-lamps` 42 (lamp sheet, `ctxMenu`, `sectionLen`, `allRooms`, `pointInPoly`), `05s` 29
(`epCodeOf`, `epEntry`, `epCables`, `EP_CAT`), `05h` 23 (`roomOfDevice`, `devTypeLabel`), `05j` 17 (`cktList`,
`cktOfDevice`), `05p` 16 (`hwList`, `hwRef`, `HW_TYPES`), `05-totals` 14 (`computeBOM`, `nextRef`, `DEVKIND`,
`REFPRE`), `05t` 13 (`needOf`, `SUG_*`). `epCodeOf` (`05s-endpoints.js:223`) is the de facto device key the other
families already read (08s, 08q, 06f).

## 2. The model it touches

| collection / state | reads | writes | invariants it relies on | invariants it enforces |
|---|---|---|---|---|
| `devices` | all 18 | 05-totals, 05k, 05p, 05s, 06a, 06b, 10-lamps (census) | id from `data.seq` (`01-schema.js:29`); cross-refs are ids | endpoint lands on its role layer (`05s-endpoints.js:258-260`); one circuit per device (`05j-circuits.js:48-52`) |
| `circuits` | 05s, 05x, 05-totals | 05j | members are device ids (`05j-circuits.js:21`) | dedicated ⇒ one member (`05j-circuits.js:54-55`) |
| `runs` + `paths[].sections[].cont` | 05x | 05w | `basis` fingerprint (`05w-fill.js:79`, `:155`) | a writer replaces only its own `src` entries (`05w-fill.js:136-148`) |
| `paths` (fields, nodes) | 05i, 05k, 05r, 05u, 05v, 05w, 06a | 10-lamps, **05k, 05r, 05u, 05w, 06a** (census lists only 10-lamps) | node ids (`01-schema.js:40`) | `n.j` joins pruned (`05u-arms.js:65`) |
| `objects` | 10-lamps | 10-lamps (lamp body, copy, delete), 05p via `ensureBoardObject` | `genId` string match | — |
| `openings`, `floors`, `roofs` | 05h, 05t, 06a | 10-lamps (context menu) | — | — |
| building rooms `ROOMSB` (outside `data`) | 05h, 05t, 06a, 05p | **05t** `rm.needs` (`05t-needs.js:88-92`), 10-lamps `rm.name`/`noText` (`10-lamps.js:524-526`) | room id `Y…` (`01-schema.js:44`) | — |
| `notes` | 10b | 10b (`10b-notes.js:153` and the `set()` helper `:134`) | — | — |

### Every `devices` write site in the family

| site | what | undo | id | ref | notes |
|---|---|---|---|---|---|
| `05-totals.js:105-116` `placeAtCursor` | Space palette drop (PLACE_ITEMS) | unscoped `pushUndo()` `:106` | lazily, at next snapshot (`11-controls.js:159`) | `nextRef` (REFPRE) | board branch `:109` is a second board path beside `hwPlace` |
| `05-totals.js:118-120` `autoNumber` | **rewrites every device's `ref`** | unscoped | — | `REFPRE[type]||'X'` | an `ep`, `rbx`, `portal`, `cluster` … becomes `X1, X2…` (F5) |
| `05k-room-auto.js:86-92` `applyAutoClip` | moves boxes, sets `clip`, moves nodes | `['devices','paths']` ✓ | `ensureIds` ✓ | — | `clip` group id is a time string `:87`, not a seq id |
| `05k-room-auto.js:185-192` `applyAutoLink` | `addLink` | `['devices']` ✓ | — | — | |
| `05k-room-auto.js:287, 290-295` `rowJoin`, `placeDevice` | Device tool | unscoped | lazy | `nextRef` | |
| `05p-hardware.js:140-146` serve pick | `serves` (room ids) | once per pick ✓ | — | — | |
| `05p-hardware.js:197-199` `hwPlace` | hardware node | `['devices','objects']` ✓ | ✓ | `hwRef` | |
| `05p-hardware.js:270, 320-326`, `05q-rf.js:118` | units, rb, serves, ref, radios | `['devices']` ✓ | — | — | |
| `05s-endpoints.js:264-269` `epPlace` | endpoint + `EP_PLACED` hooks | `['devices']` ✓ | ✓ | `nextRef` or `epRef` (stored) | hooks swallow errors `:268` (F11) |
| `05s-endpoints.js:204, 313, 315, 384-388` | `sscKind`, `var`, `layer`, `ctl` | `['devices']` ✓ | — | — | moving `layer` changes identity (F3) |
| `06a-portals.js:71-76` `ptPlace`, `:79-81` `ptReseat`, `:83` `ptAuto`, `:152-153` | portal; door geometry copied in | `['devices']` ✓ | ✓ | `hwRef` | stale if the door moves (F8) |
| `06b-clusters.js:43-44` `clsPlace`, `:55-60` host hook, `:78-81`, `:250-253` | cluster box, `host` | `['devices']` ✓ (or the caller's) | ✓ | `hwRef` | |
| `10-lamps.js:56, 81-89` lamp sheet, `:213` `req`, `:227` `accept`, `:279` `wires` | device fields | unscoped `pushUndo()` | — | — | full snapshot incl. thumbnails (1.0 §2.5) |
| `10-lamps.js:247-262` `editSwitchType` | `swType`, `swNum`, `swMap` | **after the change** (F6) | — | — | `swMap` also written at `08-interaction.js:112` without undo |
| `10-lamps.js:275-285` `editDeviceWires` | `D.__tmp` scratch on the record | on OK only | — | — | Mégse leaves `__tmp` in the saved file |
| `10-lamps.js:456` delete, `:478` `+ Kötődoboz ide` | `removeHit`, a junction push | unscoped | lazy | **none** | `:478` creates a device with no `ref` |

Save covers all of these through `UKEYS` (`11-controls.js:153`: `devices`, `circuits`, `runs` are in it). Migration
covers only `link→links` and swNum (`01-schema.js:106-140`, `02-state.js:86`); none of the ~55 device fields written
above (`kind`, `code`, `var`, `swType`, `swMap`, `ctl`, `host`, `serves`, `door`, `room`, `genId`, `lamp*`, `jb*`,
`rb`, `units`, `cls`, `tier`, `sec`, …) has a declared schema: **1.0 review §2.2 (open bags) is confirmed and has grown**
(it counted 25).

### Why 10-lamps writes six collections
Because it is not a lamp module. `10-lamps.js:442-520` is the stage `contextmenu` listener for **every** hit kind:
roofs (copy/delete `:460-462`), objects (`:464-472`), path sections (junction insert, colour, delete `:478-482`),
openings (hinge, swing, copy `:489-492`), walls (`:502-508`), rooms and floors (`:524-541`). It also holds the v1
routing engine (`buildGraph`/`dijkstra`/`routeDevice`, `:289-344`, writes `sec.circuits` on paths), the opening
dialog (`:206`), room solo and the background image (`:356-381`). The lamp part proper is `:10-135`. This is an R6
seam (context menu → action registry) and an R3 seam (routing v1).

### The device taxonomies as they are now

| # | table | keyed by | covers | where |
|---|---|---|---|---|
| 1 | `DEV` | `type` → label | 6 classic types, + 10 hardware types merged in at load | `02-state.js:60`, `05p-hardware.js:51` |
| 2 | `DEVORDER` | `type` | tool cycling, 4 types | `02-state.js:28` |
| 3 | `DEVKIND` | `kind` → `{t, n, s, vl}` | 16 switch/socket variants + Valena ref | `05-totals.js:61-77` |
| 4 | `SWITCH_TYPES` + `SW_OLD_TO_NEW` | `swType` → terminals | 10 switch types | `02-state.js:69-84` |
| 5 | `PLACE_ITEMS` | palette id | 5 boxes + DEVKIND + light + board | `05-totals.js:81-88` |
| 6 | `REFPRE` | `type` → ref prefix | 6 classic types only | `05-totals.js:59` |
| 7 | `DEVICE_CATALOG` | product id | 11 manufacturer parts | `06-wall-editor.js:20-31` (R5's module) |
| 8 | `EP_CAT` | **`code` × `role`** → vars → cables | 50 entries / 46 codes in 05s, + 14 `X…` extras, + 10 cinema | `05s-endpoints.js:20-191`, `06b-clusters.js:284`, `08r-cinema.js:29, 207` |
| 9 | `EP_CLASSIC` / `EP_FROM_TYPE` | code ↔ type | LMP/SWI/SOC | `05s-endpoints.js:213-214` |
| 10 | `HW_TYPES` / `HW_DEF` | `type` | 10 hardware nodes (+ board in HW_DEF only) | `05p-hardware.js:18-41` |
| 11 | `ND_TIER`, `CHN_RANK`, `CLS_HOSTS`, `SPAN_TERM_RANK`, `ROOM_TYPE_ORDER`, `DROP`, `DEVLOAD` | `type` | per-feature subsets | `06a-portals.js:25`, `05r-channel.js:36`, `06b-clusters.js:26`, `05i-spans.js:24`, `05h-rooms.js:54`, `05-totals.js:18, 140` |
| 12 | `LAMP_MOUNT`, `LAMP_FIX` | lamp fields | lamp variants | `10-lamps.js:10-18` |
| 13 | symbol sets | `type` (`devSym`), `code` (`epSymbol`), `ICO_BY_CODE`/`ICO_BY_TYPE`, `DEVKIND.s` glyph | four renderers of identity | `04-render.js:679-700`, `05s-endpoints.js:296`, `05z-icons.js:103-112`, `06-wall-editor.js:178` |
| 14 | Inventory `DEVICE_RULES` / `BUILD_RULES` | `type` / `build` | 5 classic types; 5 builds | `Inventory/src/core/plannerimport.js:17-40` |

A socket today can be `{type:'socket', kind:'2pf'}` (Space palette, `05-totals.js:88`) or `{type:'socket', code:'SOC',
var:'s04'}` (endpoint tool, `05s-endpoints.js:258-260`); an Ethernet point is `{type:'socket', kind:'utp'}` or
`{type:'ep', code:'ETH'}`. A switch's number lives in `kind` (`DEVKIND`, `'mozg'`, `'104'`) **and** `swType`
(`SWITCH_TYPES`, `'erzekelo'`, no `'104'`): the palette sets only `kind`, the wiring reads only `swType` with a `'101'`
default (`05-totals.js:201`), so a 106 placed from the palette is wired as a 101. **1.0 review §2.1 is confirmed.** The
fourteen rows above are tables, not identities (RT4-4): rows 2, 5, 6, 9, 11, 12 and 13 are attribute, alias or view
tables keyed by one of the others, and row 14 is the Inventory's importer. The device carries **five independent
identity keys**:

| key | stored on the device as | table | where |
|---|---|---|---|
| classic / hardware type | `d.type` | `DEV`, `HW_TYPES` | `02-state.js:60`, `05p-hardware.js:18` |
| switch / socket kind | `d.kind` | `DEVKIND` | `05-totals.js:61` |
| switch type | `d.swType` | `SWITCH_TYPES` | `02-state.js:69` |
| endpoint code × role (role from the layer) | `d.code` (+ `d.var`), `d.layer` | `EP_CAT` | `05s-endpoints.js:20`, `:226-228` |
| manufacturer part | `d.devDef` | `DEVICE_CATALOG` | `06-wall-editor.js:20, 487` |

The Villany Stack added the largest one (EP_CAT) beside the old ones instead of replacing them; `EP_CLASSIC` /
`EP_FROM_TYPE` (`05s-endpoints.js:213-214`) is the only bridge between two of the five, and it covers three codes.

### Where a fact is stored (P-1)

| fact | geometry side | topology side | verdict |
|---|---|---|---|
| room of a device | derived from host wall + polygon (`05h-rooms.js:9-48`) | — | ✓ derived. But a second room lookup `mrkRoomAtPt` (05n) is used for ceiling height (`05s-endpoints.js:244`), and rooms come from two sources, `ROOMSB` and `data.floors` (`10-lamps.js:356`) |
| device ↔ route | — | `dev.links` (`01-schema.js:61-98`) | ✓ explicit; spans still fall back to 250 mm proximity, reported as `how:'near'` (`05i-spans.js:13-35`) |
| a room's needs | `rm.needs` on the **room record** (`05t-needs.js:88-92`), no undo for building rooms | — | ✗ topology fact on a geometry record |
| RBX service area | — | `rbx.serves` room ids (`05p-hardware.js:141`) | ✓ |
| portal position | copied from the door at placement (`06a-portals.js:68`) | `portal.door` id | ✗ duplicated; `ptReseat` is manual (`:79-81`, `:154`); a stack check warns on a deleted door and only notes a portal more than 2500 mm from its door (`06a-portals.js:157-161`, RT4-11) |
| lamp 3D body | a stored `objects` record, only after the explicit "Objektum generálása" menu item (`10-lamps.js:28-35`, `:46-48`) | `genId` random string | ✗ duplicated; updated on height edit (`:56`), not on a move |
| circuit membership | — | **two stored models**: `D.req` grouped by name|num (`05-totals.js:144-156`, mirrored onto `sec.circuit(s)` by routing v1), `data.circuits.members` (`05j-circuits.js:14`); plus computed `room:/ded:/light:` defaults, not stored (`05s-endpoints.js:331-333, 346-351`); `sec.circuits` also holds ref strings from the wf engine (`08ob-wf-engine.js:221`, F19) | ✗ (F1) |
| switch → lamp | — | `D.swMap` terminal → id (`10-lamps.js:247`, `08-interaction.js:112`) **and** `sw.ctl` (`05s-endpoints.js:384-388`) | ✗ (F2) |
| cable runs and pipes | `sec.cont` on path sections | `data.runs` | ✓ stored derivation with a `basis` stale check (`05w-fill.js:155`) |
| which wires a section carries | `sec.circuits` on paths (routing v1, `10-lamps.js:317-344`) | `D.req` | ✗ a second stored routing result beside the fill's |

## 3. Findings against the principles

| id | principle | severity | finding | evidence (`file:line`) |
|---|---|---|---|---|
| R4-F1 | P-1 | **blocker** | Two stored circuit models live side by side, neither derived from the other: per-device `req` (schedule, cable list, routing v1, which mirrors it onto `sec.circuit(s)`) and `data.circuits` (05j, exported as `vrg-circuits`). On top of the 05j records sit computed `room:/ded:/light:` defaults (not stored) that the fill and the cabinet read for devices with no record (RT4-1). The schedule (`circuitGroups` → `showSchedule`, reads only `req`) and the cabinet (`05x`, reads 05j records + the defaults) can disagree on the same plan. | `05-totals.js:144-156`, `10-lamps.js:213`, `05j-circuits.js:14, 28`, `05s-endpoints.js:331-333, 346-357`, `05x-cabinet.js:62-63, 68`, `05w-fill.js:165` |
| R4-F2 | P-1 | major | Switch control stored twice: `swMap` (per terminal, the switch report) and `ctl` (lamp group, the fill and the engine). `ctl` drives `swType`/`swNum`/`gang` one way (`lswRetypeAll` on every link change) but never `swMap`, so a retype leaves `swMap` keyed by the old type's terminals. The guard `sw.typeFix` ("a type set by hand stays") is never written in `src/` (only a test sets it), so a type picked in `editSwitchType` is silently overwritten on the next retype (RT4-5). | `10-lamps.js:247-262`, `08-interaction.js:112`, `05-totals.js:199-205`, `05s-endpoints.js:361, 384-390`, `08l-wf-switches.js:16, 74`, `tests/spec-91-wf-switches.js:48` |
| R4-F3 | structure (1.0 §2.1) | **blocker** | Five independent device identity keys (`type`, `kind`, `swType`, `code`×role, `devDef`) spread over fourteen tables (§2, RT4-4); only a three-code bridge links two of them. An endpoint's catalogue entry is `code` × the role **of its current layer**: LMP, LNR, POR, SMK exist under two roles, so moving a device to another layer silently changes its cables, colour and origin. | `05s-endpoints.js:226-228`, `:315`; duplicate codes `:22/48`, `:41/50`, `:56/78`, `:142/158` |
| R4-F4 | structure | major | `10-lamps.js` is the stage context-menu dispatcher for every entity and the v1 router; that is why it writes paths, devices, openings, floors, objects and roofs. Of its ~40 menu commands only seven have a registered twin (`lamp.sheet`, `dev.height`, `room.sheet`, `room.renumber`, `room.autoclip`, `room.autolink`, `edit.delete`); the classic wiring items (Szükséges erek, Behúzás, Kapcsoló típus, Vezetékek, box accept) and the path, opening and roof items are menu-only (RT4-10). | `10-lamps.js:442-520`, `:447-451`, `:289-344`; twins `05c-actions.js:201, 439, 457, 461`, `05h-rooms.js:158`, `05k-room-auto.js:314, 322` |
| R4-F5 | P-5 | major | Numbering knows six types. `autoNumber` and the room renumber give every `ep`, hardware, portal and cluster device the ref `X<n>`, overwriting `epRef`/`hwRef`. `autoNumber` (a button) does it with one HUD line and no warning; the room renumber shows an old → new preview, blocks duplicates and warns on clashes first, but still proposes `X<n>` (RT4-12). | `05h-rooms.js:101-121`, `11-controls.js:92`, `05-totals.js:59, 118`, `05h-rooms.js:108`, `05s-endpoints.js:267`, `05p-hardware.js:84-87` |
| R4-F6 | undo | major | `editSwitchType` changes `swType`/`swNum`/`swMap` before the dialog and snapshots on Kész, after the change: the edit cannot be undone and Mégse does not revert it. Picking a terminal target writes `swMap` with no undo at all. | `10-lamps.js:247, 261-262`, `08-interaction.js:112` |
| R4-F7 | P-5 | major | The classic BOM and the device table count by `DEV[type]`; `type:'ep'` is not in `DEV`, so every new Villany Stack endpoint other than LMP/SWI/SOC on a role without its own rows is missing from the material list, silently (alarm and fire points get cable-only rows, existing / demolition items get check or demolition rows, `05-totals.js:41`, `08s-villany.js:54-63`, RT4-16). The "ebből IP44" rows then count a subset of a row that does not exist. `DEVLOAD` gives them 0 W in the schedule. Same drift as the Inventory (README §5). | `05-totals.js:14-15, 21-28, 140`, `08s-villany.js:172` |
| R4-F8 | P-1 | major | Geometry copied onto topology records: portal position from its door (a stack check only notes a drift over 2500 mm, `06a-portals.js:157-161`), the lamp body object (exists only after "Objektum generálása", never follows a move). Copying a lamp (Ctrl+D) keeps its `genId`, so deleting the copy deletes the original's body; the wider copy problem is F21 (RT4-11). | `06a-portals.js:68, 79-81`, `10-lamps.js:28-35`, `01-schema.js:49-51`, `09-menus.js:89-91`, `12-boot.js:48` |
| R4-F9 | P-4 | major | No action places a device: the generated `ep.place.<CODE>` actions only arm the interactive tool (`epToolStart`), so an agent or the phone cannot place even the existing codes; the gap is a parameterised placement (code, var, position). That the 14 `X…` extras (06b) and the cinema codes (08r) get no `ep.place.<CODE>` is secondary: the generic `ep.place` picker already lists the X extras (RT4-17). Device menus (`STK_DEVMENU`: variant, layer move, RB class, portal class/tier, cluster class, SSC kind) are menu-only. | `05s-endpoints.js:286, 412-420`, `06b-clusters.js:284`, `08r-cinema.js:29, 207`, `05s-endpoints.js:311-316`, `05p-hardware.js:320-326`, `06a-portals.js:152-155`, `06b-clusters.js:250-253` |
| R4-F10 | P-1 / undo | major | A need tick on a building-model room is written with no undo (the HUD says so). A topology fact sits on a geometry record. | `05t-needs.js:88-92` |
| R4-F11 | P-5 | major | Silent catches on the trust channels: `EP_PLACED` hooks run in `try{}catch(_){}` (a failing cluster hook leaves an endpoint unhosted without a word), every `VALIDATORS` check runs in `try{}catch(_){}` so a throwing check vanishes from validation itself, and `updateTotals` swallows `renderCircuitList` errors (RT4-9). | `05s-endpoints.js:268`, `01-schema.js:264`, `05-totals.js:10` |
| R4-F12 | P-5 / undo | major | The `arm.join` validator deletes dangling joins while validating, and `validate()` is called by read-only callers (`validateSummary` from the status-bar cache, the shell check, the wf bar), so a status refresh mutates `paths` outside any undo step (RT4-18). Dangling `ctl`, `swMap` (`switch.dangling`) and `sec.circuits[].dev` (`wiring.dangling`) are reported; dangling `host` is not; `circuits.members` is tolerated by design and pruned on a stack delete (RT4-8). `pruneLinks` covers `links` only; at least eleven id-reference fields exist (`links`, `ctl`, `swMap`, `host`, `serves`, `members`, `circuits.board`, `door`, `room`, `genId`, `sec.circuits[].dev`, `runs.from/to`). | `05u-arms.js:65, 108`, `01-schema.js:258-267`, `05c-actions.js:138`, `05d-shell.js:56`, `08k-wf-bar.js:43`, `05s-endpoints.js:323-325`, `05j-circuits.js:20, 30`, `05m-stack.js:484`, `08oc-wf-alloszto.js:43`, `06b-clusters.js:250`, `01-schema.js:97-98` |
| R4-F13 | P-6 | minor | `fill.export` and `need.export` write JSON without `{format, version}`; `vrg-cabinet` uses `v`. `vrg-circuits` is correct. | `05w-fill.js:306`, `05t-needs.js:335`, `05x-cabinet.js:149`, `05j-circuits.js:168` |
| R4-F14 | P-3 | minor | Autowork (`pt.auto`, `cls.auto`, `rooms.autoclip`, `rooms.autolink`, `fill.all`) previews or applies in one undo step but keeps no run log; only the fill stores its result with a `basis`. | `06a-portals.js:83-85`, `06b-clusters.js:81`, `05k-room-auto.js:84-92`, `05w-fill.js:142-149` |
| R4-F15 | P-2 | minor | Only RF (`rf.view`), needs (`need.overview`) and the stack view have their own surface; endpoints, circuits and the cabinet show in modals or on the plan. | `05q-rf.js:131`, `05t-needs.js:332`, `05u-arms.js:114`, `05x-cabinet.js:153` |
| R4-F16 | structure | minor | Junk on records and copies of logic: `D.__tmp` saved after Mégse; `clip` and `genId` group ids from `Date.now()`, not `data.seq` (1.0 §2.3 confirmed for these two); two board-creation paths with two ref rules; two routers (v1 Dijkstra with 250 mm merge, and 05v with ≤1 mm). | `10-lamps.js:279-286`, `05k-room-auto.js:87, 287`, `10-lamps.js:29`, `05-totals.js:109` vs `05p-hardware.js:199`, `10-lamps.js:290-317` vs `05v-graph.js:13-14` |
| R4-F17 | structure | minor | `10b-notes` (annotation) is filed in this family; every note edit takes an unscoped, full snapshot. | `10b-notes.js:134, 167, 309` |
| R4-F18 | census | minor | The census "writes" column misses path writes by 05k, 05r, 05u, 05w, 06a and the `ROOMSB` writes by 05t and 10-lamps; its detector looks at `data.<coll>` pushes only. | `05r-channel.js:116-119`, `05u-arms.js:47`, `06a-portals.js:144-145`, `05t-needs.js:91` |
| R4-F19 | P-5 / structure | major | A second shape in `sec.circuits` (RT4-2). The wf engine's `blApplyWires` writes `sec.circuits` as circuit **ref strings** and `sec.circuit` as a 05j **id string**, where every 1.x reader expects `{name,num,mm2,count,data,dev}` objects. After the engine wires a plan, `computeBOM` adds a junk row "Vezeték undefined mm²", and `collectCircuits` and `deviceRunLen` drop those sections without a word. | `08ob-wf-engine.js:208, 217, 221, 295`, `05-totals.js:35-38, 124-125`, `02-state.js:110-113` |
| R4-F20 | P-5 / ids | major | Refs are not unique (RT4-6). `nextRef` = prefix + (count of same-type devices with a ref) + 1, so after a deletion it re-issues a ref that still exists (D1, D2, D3 → delete D1 → next is D3); `epRef` is the device's position in its room (stored once) and `hwRef` for non-RBX types counts the others, with the same flaw. Only RBX de-duplicates. The ref is what the schedule, cable list and labels show. | `05-totals.js:117`, `05s-endpoints.js:235-237, 267`, `05p-hardware.js:84-90` |
| R4-F21 | P-1 / ids | major | A copy keeps every cross-reference but `link`/`links`/`clip` (RT4-7). `clonePiece` → `copyRecord` strips only `id`, `link`, `links`, `clip`: a copied device keeps `ref` (duplicate label), `ctl` and `swMap` (a second switch on the same lamps), `req` (the same circuit again), `host`, `serves` (two RBX serving one room), `door`/`face` (a second portal on the same door face) and `genId` (F8). Only the 05l layer copy re-issues `clip` and `genId`. | `01-schema.js:49-51`, `12-boot.js:46-49`, `05l-layers.js:385-391` |
| R4-F22 | undo | minor | The note sliders (size, icon scale, opacity) change the note in `oninput` and call `pushUndo()` only in `onchange`, after the change, so undo cannot revert a slider edit; same pattern as F6 (RT4-13). | `10b-notes.js:296-305`, `11-controls.js:199` |

## 4. Keep · merge · drop for 2.0

| part | verdict | why | where it goes in 2.0 |
|---|---|---|---|
| `EP_CAT` (code, vars, cables, mount, h, topo, from) | **keep, as the core of the one taxonomy** | the richest and newest; already drives cables, fill, icons, role-info | `shared/` taxonomy file (§7 Q1-Q2), keyed by code |
| `DEVKIND`, `SWITCH_TYPES`, `PLACE_ITEMS`, `REFPRE`, `DEV`, `DEVORDER`, `HW_TYPES`/`HW_DEF`, `ICO_BY_*`, `SPAN_TERM_RANK`, `ND_TIER`, `CHN_RANK`, `CLS_HOSTS`, `DROP`, `DEVLOAD` | **merge** into taxonomy attributes | each is one column of the same table | classic types become codes (socket→SOC, switch→SWI, light→LMP); kinds become variants; terminals, ref prefix, tier, rank, load, icon become attributes |
| `DEVICE_CATALOG` | merge | manufacturer parts are the Inventory's side of the same key | `(code, var)` → part, read by the Inventory |
| `data.circuits` (05j) | keep as the one circuit record | ids, mcb, export with format | the topology model (R1/R3) |
| `D.req`, `sec.circuit(s)` (routing v1 objects and the wf engine's ref strings) | drop after migration | the second stored model of F1; two shapes in one field (F19) | migration to `data.circuits`; what a section carries is derived from the circuits and the fill |
| computed `room:/ded:/light:` defaults (`epCircuitOf`) | keep as defaults, not records | derived today (RT4-1), not a stored model | the autowork writes them as `data.circuits` records when it runs (§7 Q3) |
| `ref` numbering (`nextRef`, `epRef`, `hwRef`, `autoNumber`) | **merge** into one issuer | F5, F20, F21 | one ref issuer from the taxonomy's prefix, unique per plan, run by `devAdd` and by copy (§7 Q7) |
| `sw.ctl` | keep; `swMap` derived | F2 | terminals computed from `swType` + `ctl` |
| `roomOfDevice`, `deviceHostWall`, spans | keep | derived, P-1 clean | geometry service |
| fill (05w), cabinet (05x), RF (05q), channel (05r), arms (05u), graph (05v) | keep | pure or basis-checked | each becomes a process step with its own viewport (P-2) and run log (P-3) |
| portals, clusters, hardware placement | keep; one placement core | `epPlace`/`hwPlace`/`ptPlace`/`clsPlace` are four copies of push + ensureIds + ref + undo | one `devAdd(rec)` (§6) |
| needs (05t) | keep; move `rm.needs` off the room | F10 | a needs record keyed by room id, in `data`, with undo |
| `10-lamps.js` | **split** | F4 | lamp sheet stays electrical; the context menu → R6 actions; routing v1 → drop (R3); room solo/background → R5 |
| lamp generated object, portal copied geometry | merge into derived geometry | F8 | computed at draw time, like the 3D hardware boxes already are (`05p-hardware.js:15-16`) |
| `10b-notes` | move out of the family | F17 | annotation family |
| classic BOM (`computeBOM`) | merge with the fill report | F7 | one quantity step that counts every device by code |

## 5. What pins the behaviour today

Specs that name the family (census counts per module: 05s 30, 10-lamps 30, 05j 19, 05-totals 18, 05p 11, 05t 9,
05k 8, 05w 7, 05r 6, 05u 5, 05v 4, 05x 4, 05h 3, 06a 3, 06b 3, 05i 2, 05q 1, 10b 1): `spec-20-room-members`,
`spec-22-room-renumber`, `spec-27-circuits`, `spec-29-autolink`, `spec-31-device-ids`, `spec-39-portal-graph`,
`spec-40-hardware`, `spec-42-rf`, `spec-44-channel`, `spec-45-endpoints`, `spec-46-needs`, `spec-49-arms`,
`spec-50-route-graph`, `spec-51-fill`, `spec-52-fill-channel`, `spec-53-cabinet`, `spec-54-stack-e2e`,
`spec-66-portals-clusters`, `spec-71-security`, `spec-86-wf-slots`, `spec-91-wf-switches`, `spec-94-circuit-presets`,
`spec-109-villany-stack` (BOM rows), `spec-10-zaxis-lamps`, `spec-09-rooms-notes`, `notes-smoke`, `spec-21-wiring-foundation`.

**Not pinned** (grep of `tests/` for the function name finds nothing): `autoNumber`, `recomputeRouting`,
`editSwitchType`, `editDeviceWires`, `devTypeLabel`, the 10-lamps context menu, and the BOM's count of `ep` devices.

**Parity checks a strangler wave must pass before 1.x code here goes:**
1. Taxonomy totality: every `EP_CAT` entry, `DEVKIND` kind, `SWITCH_TYPES` key, `HW_TYPES` type and classic type
   maps to exactly one taxonomy entry; every device in the six golden fixtures and both practice apartments resolves.
2. Inventory: `parsePlan` on `tools/practice/Gyakorlo_lakas*.vplan.json` reports **zero** unknown kinds (today 2 and 9,
   `Inventory/docs/MCP-SCOPE.md` §4) and unknown builds (Planner `BUILDS`, `02-state.js:89-91`, and the Inventory's
   `BUILD_RULES` share only `sull_gege` and `kv_custom`).
3. Circuits: for each fixture, the schedule, `cktExportObj` and `eloSchedule` list the same circuits with the same members.
4. BOM: device rows sum to `data.devices.length` minus existing / cable-only items; no row name contains `undefined`
   after `blApplyWires` (F19); saved `state.price` keys still match a row id (seam 1).
6. Refs: no two devices share a `ref` after place, delete + place, copy and renumber (F20, F21).
5. Goldens unchanged (70/70) for symbol output while the lookups move behind one function.

## 6. Seams for the strangler

1. **One identity function first.** `epCodeOf` (`05s-endpoints.js:223`) is already the key 08s, 08q and 06f read, but
   its `null` for non-endpoints is load-bearing: `epInRoom` (`05s:345`), the cluster auto-host pass (`06b-clusters.js:65`),
   the wf bar (`08k-wf-bar.js:40`) filter on it, and the 08s BOM row ids (`08s-villany.js:55, 61`) key saved prices by
   `epCodeOf(d)||d.type` (RT4-14). So **do not make `epCodeOf` total**: add a total `taxOf(d)` beside it (every device
   gets an entry: hardware, junction, box, board included), keep `epCodeOf` as "the endpoint code or null", then route
   `DEV[...]`, `REFPRE`, `DEVKIND`, `devTypeLabel` (`05h-rooms.js:56`), `ICO_BY_*`, `SPAN_TERM_RANK` and the BOM through
   `taxOf(d)`, leaving row ids as they are. No data changes in this wave; goldens must stay byte-identical.
2. **One device writer.** Wrap the four placement cores (`epPlace` `05s:264`, `hwPlace` `05p:197`, `ptPlace` `06a:71`,
   `clsPlace` `06b:43`) and the two classic ones (`placeAtCursor` `05-totals:105`, `placeDevice` `05k:290`) in
   `devAdd(rec, {undo})`: scoped undo, `ensureIds`, ref from the taxonomy (unique, F20), hooks without silent catch.
   It must be **re-entrant** (the 06b `EP_PLACED` hook calls `clsPlace` from inside `epPlace` with `noUndo`), take the
   union of scopes (`hwPlace` needs `['devices','objects']`; `ptPlace` also edits a second device, PT-S → PT-D), and
   roll the pushed record back when a hook throws, now that the catch is gone (RT4-15). `10-lamps:478` and the copy
   path (`clonePiece`, F21) join it. This is also the R6 seam: a parameterised `devAdd` (code, var, position) is the
   action the agent and the phone call (P-4, F9).
3. **One reference table.** Declare the id-reference fields once (F12, F21) with one prune, one validator and one copy
   rule (which fields a copy re-issues, drops or keeps); R1 owns the mechanism, this family supplies the list.
   Validators become pure: `armPruneJoins` moves out of `validate()` into an explicit, undoable repair, and a throwing
   validator is reported, not swallowed (F11, F12).
4. **Circuits.** Migrate `D.req` groups into `data.circuits` records (a migration step in `migrate()`, R1); the computed
   `room:/ded:/light:` defaults stay defaults until the autowork writes them. Point the schedule (`circuitGroups`,
   `05-totals.js:144`) and the cabinet at `cktList()`. Until routing v1 (`10-lamps.js:289-344`) retires with R3's engine,
   the 1.x readers of `sec.circuits` must skip the wf engine's string entries (F19).
5. **Split 10-lamps.** Lift the menu-only items (`10-lamps.js:442-520`: the classic wiring items at `:447-451`, the path,
   opening and roof items) into registered actions (R6); seven already have a twin (F4); the lamp sheet stays.
6. **The shared taxonomy file** (§7 Q2) is read by the build and by `Inventory/src/core/plannerimport.js`, replacing
   `DEVICE_RULES` with a code → category map; this closes README §5.

Order: 1 → 6 → 2 → 3 → 4 → 5. Waves 1 and 6 change no plan data and fix the Inventory drift first.

## 7. Open questions

1. **What is a device's identity key?** A) the BRIDGE code + variant (`SOC`/`s04`), with the classic types folded in as
   codes and `type` kept only as a legacy alias · B) a manufacturer `partId` (1.0 review §2.1) · C) keep `type` and add
   `code` beside it. **A recommended:** codes already drive cables, fill and icons; a part number is the Inventory's
   answer to a code, not the plan's fact.
2. **Where does the one taxonomy live?** A) one versioned JSON in the repo (`{format:'vrg-device-taxonomy', version}`),
   baked into the Planner build and read by the Inventory import · B) in Planner source, the Inventory keeps a copy ·
   C) the Inventory catalogue owns it. **A recommended.**
3. **Which circuit model survives?** A) `data.circuits` as the only record; `req` and the implicit room / dedicated /
   lighting groups become what autowork writes into it · B) keep `req` for classic plans · C) keep both stored models. **A
   recommended.**
4. **Switch control:** A) `ctl` (which lamps) is the fact; terminals (`swMap`) are derived from the switch type · B)
   `swMap` is the fact · C) keep both. **A recommended.**
5. **Classic plans (no stack) in 2.0:** A) they open as a Villany Stack through a migration, one placement path · B)
   keep the classic Device / Space tools beside the endpoint tool · C) drop classic plans. **A recommended.**
6. **Does an endpoint's role move with its layer?** A) the role is stored on the device at placement; moving it to
   another layer is an explicit re-role, reported · B) keep the role derived from the layer · C) forbid layer moves for
   endpoints. **A recommended.**
7. **What is a device's ref (the label on the schedule, cable list and site labels)?** (F20, F21, RT4-6/7) A) a stored
   ref, unique per plan, issued once from a forward counter per prefix (never re-issued after a delete), a copy gets a
   fresh one, renumbering is an explicit previewed step · B) derived at display time from room + running number (as the
   `epRef` comment intends), so it can shift when devices are added or deleted · C) keep today's per-tool rules.
   **A recommended:** a label written on a box on site must not change or repeat when the plan is edited later.
