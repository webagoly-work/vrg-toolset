# R2 — Workflow & wiring, the in-app half: review (P1)

**Family:** Workflow & wiring (in-app half) · **Modules:** `08c-wf-pen` 245 · `08d-wf-walls` 180 · `08e-wf-openings` 53 ·
`08f-wf-wheel` 92 · `08fz-wf-baseline` 12 · `08g-wf-slots` 68 · `08h-wf-routewalls` 52 · `08i-wf-rules` 138 · `08ia-wf-marker` 185 ·
`08j-wf-standards` 209 · `08k-wf-bar` 52 · `08l-wf-switches` 158 · `08m-wf-ceiling` 115 · `08n-wf-boxes` 108 · `08o-cpr` 208 ·
`08oa-wf-eloplan` 147 · `08ob-wf-engine` 315 · `08oc-wf-alloszto` 94 · `08od-wf-uptree` 166 · `08oe-wf-leaders` 116 · `08of-wf-tray` 61 ·
`08og-wf-chaintool` 51 · `08oh-wf-via` 29 (2 854 lines, census) · **Commit:** 60b65b5b (read at 4c487d3b; `git diff --stat 60b65b5b HEAD`
touches only `docs/planner-2/`, so `src/` is identical) · **Date:** 2026-12-10 · **Reviewer:** R2 (night run)

red-teamed: 2026-12-10, 20 confirmed, 0 refuted, 0 plausible (`R2-redteam.md`; RT2-13, RT2-18 and RT2-20 hold in part, the parts that do not are noted there)

*Read-only review. Every `file:line` is in `src/` unless another folder is named. The engine `tools/baseline/` that `08ob` calls is
R3's; only the seam is named here.*

## 1. What the family is responsible for

This family is the Planner's step-by-step workflow, from a room outline to cables in conduits. It covers:
- **Geometry intent.** The room pen draws clear inner outlines (`08c`). Walls are derived from those outlines (`08d`), then
  doors and windows are added (`08e`).
- **Room meaning.** Room kinds (`08f`) and the standard heights (`08j`).
- **Pathway intent.** Routing walls, the rule palette and the marker pen (`08h`, `08i`, `08ia`), and hand-drawn ceiling and
  floor reach lines (`08m`).
- **The topology of the Erősáram layer.** Switching (`08l`), boxes and service points (`08n`), the circuit list and the
  circuit suggestion (`08o`, `08oa`), the Alosztó feeder (`08oc`), and the betáp-fa: `up` links, leaders, the tray, the
  chain tool and drawn routes (`08od`…`08oh`).
- **The engine glue (`08ob`).** It deep-copies the session into the bundled CLA engine (`08fz`). It writes the result back
  as `gen:'bl'` paths and boxes, then writes the cables into those paths' sections.

`08k` keeps the phase logic of the fixed frame.

The family does not have one owner of its data. It is about twenty small modules that each extend shared tables
(`NEED_KINDS`, `MRK_TAGS`, `MRK_KINDS`, `STK_*` hooks) by side effect.

**The process steps, per module** (README §1, P-2: sketch → walls → rooms → endpoints → topology → pathway → wiring →
conduits → quantities → sheets):

| step | modules |
|---|---|
| sketch / rooms (the pen draws **rooms first**; walls follow) | `08c` (outline rooms), `08f` (room kinds), `08d` F4 (floors) |
| walls (+ openings) | `08d` F3 (walls from rooms), `08e` (doors / windows) |
| endpoints | `08g` (door / window slots), `08j` (heights), `08l` (a switch is created on the first link), `08n` (boxes), `08oc` (feed point) |
| topology | `08l` (control: `ctl`, `grp`), `08n` (meeting box), `08o` / `08oa` / `08of` (circuit set and membership), `08oc` (feeder), `08od`…`08og` (power tree), `08oh` (tree ↔ path) |
| pathway (intent) | `08h`, `08i`, `08ia` (marks), `08m` (reach lines) |
| pathway / wiring / conduits (computed) | `08ob` button 1 (conduits + boxes) and button 2 (cables), via `08fz` |
| quantities | none here: `08ob:221` hands over to `05-totals.js:35-36` (the seam where MP-1 sits, §3) |
| process chrome | `08k` (phases = `PH_LIST` of `05db`, `08k:18`) |

**Entry points.**
- **Registered actions:**
  - `wf.walls`, `wf.floors`, `wf.tint` (`08d:170-178`) · `wf.door`, `wf.window` (`08e:49-51`) · `wf.routeWalls` (`08h:49`) ·
    `wf.rules` (`08i:135`) · `wf.standards` (`08j:205`) · `wf.electric` (`08k:50`)
  - `wf.switches`, `wf.switchSuggest` (`08l:154-157`) · `wf.ceilLine`, `wf.floorLine` (`08m:111-114`) · `wf.boxSzoba`,
    `wf.boxKot`, `wf.board` (`08n:104-107`)
  - `circuit.presets`, `circuit.presetsExport`, `circuit.presetsImport` (`08o:203-207`) · `circuit.suggest` (`08oa:142`)
  - `bl.routes`, `bl.check`, `bl.wires` (`08ob:298-306`) · `wf.subBoard` (`08oc:90`) · `up.fill`, `up.tool`, `up.view`
    (`08od:157-162`) · `ld.tool`, `ld.masters` (`08oe:112-114`) · `tray.open` (`08of:57`) · `bfl.tool` (`08og:48`)
  - That is 31 actions, matching the census. A 32nd comes from `_mode('room')` (`08c:244`, census `mode.room`), which the
    census attributes to no module.
  - The 21 `wf.rule.*` actions for the `08i` presets are registered elsewhere (`11u-sm-tree.js:11`).
- **Pointer tools (`STK_TOOLS`, 15 hooks: 14 `push` + 1 `unshift`).** wfPen, opnKeys, rwWheel, rbRules, mkpPen, lswReseat,
  lswTool, clnTool, jbTool, cprEsc, eloClick, upTool, ldTool, bflTool and viaTool. `rwWheel` is `unshift`ed (`08f:86`) to the
  head of the list, so it pre-empts every tool registered before it (first active wins, `05m-stack.js:149`). There is also a
  raw `dblclick` listener (`08f:91`).
- **Fan-in (census `usedBy`).** `08g`, `08h`, `08n` and `08od` are each used by 5 modules. The most-used names are
  `rwlAllowed` (named "the ONE query the router reads", `08h:14`), `ptSlots`, `jbMeet`, `upChain` and `blRun`.

## 2. The model it touches

| collection / state | reads | writes (site) | invariants it relies on | invariants it enforces |
|---|---|---|---|---|
| `floors` (rooms) | all | **08c** `wfpMakeRoom` push `08c:77`, split `08c:105-107`, shared-edge drag `08c:136-137`; **08d** shift `08d:126`, stage/fill `08d:166`; **08f** `kinds`/`kind`/`name`/`fill` `08f:39-41` | ids from `ensureIds` | area ≥ 0,1 m², no self-crossing (`08c:74-75`); min 300 mm on drag (`08c:134-139`) |
| `WALLS` / `SNAP` (building, not a UKEYS collection) | 08d, 08g, 08h, 08ia, 08m | **08d** `wfwApply` `08d:130-134` (`gen:'wfw'` only) | wall ids stable across `applySnap` | a re-run keeps the id of the old wall a new one overlaps most (`08d:127-133`) |
| `openings` | 08g, 08l, 08n, 08od | none here (placing is `08-interaction`; picks ride on `opnPickOf`, `08e:25-27`) | — | — |
| `marks` | 08h, 08i, 08ia, 08j, 08m, 08ob | **08h** `08h:31` (+ `mrkAdd` `08h:32-33`); **08i** `08i:60-70` (direct splice `08i:69`); **08ia** `mkpApply` `08ia:123`, `08ia:127`; **08m** `clnCommit` `08m:63-66`, `clnCommitCross` `08m:68-70` | marks key on wall id + `u` (`08h:23`) | one opening mark per opening per layer (`08i:65-70`) |
| `devices` | all | **08j** `d.h`/`hStd`/`hVar` `08j:127`, `08j:135`, `08j:151-152`; **08l** `lswMake` push `08l:44`, `grp` `08l:30`, `ctl` `08l:49`, `swType`/`gang` `08l:74`, `x`/`y`/`side` reseat `08l:80`; **08n** `jbMake` push `08n:65`, `jbSize` `08n:36`, `meet` `08n:76`; **08g** `d.slot` `08g:67`; **08ob** `blClear` `08ob:171`, boxes `08ob:186-187`, `rbxSw` `08ob:313`; **08oc** `sub`/`ref`/`name` `08oc:34`, feed point push `08oc:41`; **08od** `up` `08od:53`, `08od:99-103`, `fix` `08od:108`; **08oe** `lead` `08oe:59-60`, master boxes `08oe:92`; **08oh** `up.via` `08oh:15` | `byId` resolution; `epCodeOf` taxonomy | `up`: one upstream, no loops, same level (`08od:43-54`) |
| `paths` | 08k, 08ob, 08oh | **08ob** `blClear` `08ob:172`, push `08ob:190-192`, sections `cables`/`circuits`/`circuit` `08ob:221` | `gen:'bl'` marks engine output | a re-run replaces only `gen:'bl'` (`08ob:170-173`); stale by input hash (`08ob:132-133`, `08ob:215`) |
| `circuits` | 08j, 08n, 08oa, 08ob, 08od | **08o** `08o:93`, `08o:98`, `08o:101`; **08oa** `elpApply` `08oa:102-104`; **08oc** feeder `08oc:42-43`; **08of** `cktAssign` `08of:32` | `05j` owns `members`; only a layer clear prunes them (`05m-stack.js:484`), a single Delete does not (F27) | wiring decisions are not deleted: an untick only deactivates (`08o:95-98`) |
| `stdHeights`, `eloPresets` | 08j, 08o, 08oa, 08ob | `stdSet` `08j:93-96`; `cprEnsure`/`cprImport` `08o:80`, `08o:123-127` | UKEYS / IDPRE via `11c-wf-keys.js:11-17` | — |
| runtime only | — | `BL_LAST` `08ob:23`, `08ob:130`; `BL_DROPS` `08ob:127`; `BL_OPT` `08ob:22`; `WLN_CACHE` `08ia:29-35` | — | — |

**Undo, save, ids, migration:**
- **Undo and save.** Every collection above is in `UKEYS` (`11-controls.js:153`, plus `11c`), so undo and save cover it.
  `WALLS` is not, and `08d` uses an unscoped `pushUndo()` for it (`08d:125`).
- **Writes with no undo step of their own:**
  - `lswReseat` (`08l:77-81`)
  - `jbResize` (`08n:36`)
  - `lswRetypeAll` (`08l:74`)
- **One user action, two undo steps.** Choosing a preset from the box menu pushes undo in `cprActivate` (`08o:91`) and again
  in `cprChoose` (`08o:174`).
- **Empty undo steps.** `cprActivate`, `cprEdit` and `cprDismiss` push undo before checking that the row exists
  (`08o:91`, `08o:100`, `08o:111`), so a miss leaves an empty entry (F30).
- **Migration.** None. The topology data are open-bag fields on device and circuit records, and `migrate()`
  (`01-schema.js:106`) knows none of them. One list (it replaces the two that §2 and F1 gave before the red team):
  - **links (ids):** `up.id` (a device **or an opening**), `up.room` (a room id), `up.via` (a path id), `ctl`, `meet`,
    `slot` (`{door,face,k}` or `{window,face,k}`), `grp` (a group key), `feedEp` / `feeds`, `c.members`, `c.rooms`,
    `c.board`, the reach line's `to`, `lamp` and `from` (`{dev}`, `{door,face,k}`, `{wall,u}`)
  - **stored derivations:** `swType`, `gang`, `jbSize`
  - **flags:** `lead`, `sub`, `subKind`, `rbxSw`, `swHead`, `up.fix`, `typeFix` / `sizeFix`
- **Dangling references.** `pruneLinks` cleans only `link` / `links` (`01-schema.js:96-97`), so a deleted device leaves
  dangling `up`, `ctl`, `meet`, `cline.to` and `c.members` references (the Delete key only splices, `09-menus.js:89-92`).
- **The census undercounts the writers.** It lists `08c`, `08h`, `08l`, `08n`, `08o`, `08ob` and `08oc`. It misses:
  - `08d` (floors)
  - `08f` (floors)
  - `08i`, `08ia` and `08m` (marks, written through `mrkList()`)
  - `08j`, `08od`, `08oe` and `08oh` (devices, written as field mutation)
  - `08oa` and `08of` (circuits)

## 3. Findings against the principles

| id | principle | severity | finding | evidence |
|---|---|---|---|---|
| R2-F1 | P-1 | **blocker** | **No explicit link between geometry and topology.** Topology facts live as loose fields on the same device and circuit records that hold the geometry: about 14 link fields, 3 stored derivations and 7 flags (the one list is in §2, Migration). The references themselves are ids and ids are never reissued (`11-controls.js:174`), so a dangling id cannot hit the wrong record, and some dangling cases are reported (`up.dangling`, `als.orphan`). The gap is referential integrity, propagation and ownership: no schema, no migration, no prune on delete (F27), and change propagation is ad hoc: one reseat (switches in door slots only), one input hash (engine paths only, F24). A 2.0 model cannot be built on this until Q-R2-2 decides where the topology lives (option B there would close the integrity gap without a new store). | link fields: `08od:53` up (`id`, `room`, `via`), `08oh:15` up.via, `08n:76` meet, `08l:30` grp, `08l:49` ctl, `08g:67` slot, `08oc:41` feedEp, `08m:63-66` cline `to`/`lamp`/`from`, `08o:93` c.rooms, `08oc:43` c.board; flags: `08oe:60` lead, `08oc:34` sub, `08oc:84-85` subKind, `08ob:313` rbxSw, `08ob:120` swHead (read); propagation: `08l:77-81`, `08ob:104-105`, `08od:120`, `08oc:75` |
| R2-F2 | P-1 / P-5 | major | **Falak létrehozása moves rooms rigidly and rebuilds walls, but moves nothing that depends on them.** Openings, devices, the `u` ranges of marks, reach lines and paths all stay where they were. The dialog lists the room moves, not the dependants left behind. Wall ids survive by overlap, but `u` is measured from the wall's start, which may have moved. | `08d:124-136`, `08d:139-151`, `08d:127-133` |
| R2-F3 | P-1 / P-5 | major | **A reach line stores copies of geometry.** `cline.pts` ends at the target's coordinates when the line was drawn, and `h` is a snapshot of the ceiling height. The engine draws the conduit along `m.pts` as stored. A lamp that moves after its line was drawn gets a conduit to its old place, and no check says so. | `08m:61`, `08m:64`, `08ob:161-163` |
| R2-F4 | P-1 | major | **Only switches follow their door.** `08g` says a wall endpoint snapped into a door slot "follows the door (E1 reseat)", but the reseat handles switches only. A socket or sensor in a slot keeps `d.slot` while staying at the old position. A switch in a **window** slot (the redőny slot, stored as `{window,face,k}`) never follows either, because the reseat and `lswSwitchAtSlot` read only `slot.door`. A switch whose door was deleted keeps its `slot` silently (`if(!o)return`). | `08g:55`, `08g:64-65`, `08g:67`, `08l:37`, `08l:77` |
| R2-F5 | P-1 | major | **Derived facts are stored.** `swType` and `gang` are derived from `ctl` but stored. The `typeFix` guard that should keep a hand-set type is never set anywhere in `src/` (only a test sets it), and the type editor writes `swType` without it, so the next `lswLink`, `lswGroup`, `lswUngroup`, `lswUnlink` or `lswSuggest` apply (→ `lswRetypeAll`) silently replaces the user's choice. `jbSize` is derived from jobs but stored, guarded by `sizeFix`. `c.rooms` is stored, although the wireway audit §4.4 says "`c.rooms` derived on read". Any edit outside these modules (deleting a lamp, moving a box) leaves them stale until the next retype. | `08l:74`, `08n:36`, `08o:93`, `08oa:104`; `docs/workflow/WIREWAY_AUDIT_2026-10-18.md` §4.4; `typeFix` only at `08l:16` (comment), `08l:74`, `tests/spec-91-wf-switches.js:48`; `10-lamps.js:262`; callers `08l:34`, `08l:36`, `08l:50`, `08l:52`, `08l:103` (RT2-6) |
| R2-F6 | P-1 | major | **Two geometric authorities.** The pen makes rooms the authority, and the engine reads rooms as the truth (audit §2.1, F9). Walls are then derived but stored, hand walls coexist with them, and marks key on wall ids. The shared-edge drag edits rooms and only tells the user to rebuild the walls. | `08c:8-17`, `08c:135-140`, `08c:182`, `08h:23`; audit F9 |
| R2-F7 | P-2 | major | **No step has its own surface.** Every module paints into the one plan canvas through 5 `STK_SCENE` and 14 `STK_OVERLAY` hooks that read `state.active` and other globals. Results open as modals built from HTML strings (14 `openModal` calls) or as floating panels (`rbPanel`, `stdPanel`, `#rwWheel`, `#blTray`). The Topology View pack (`docs/topology/`) is analysis only; there is no `08t*`. Pure data producers do exist and are the seams (§6). | `08od:130-136`, `08ob:248-269`, `08i:116-132`, `08j:164-202`, `08of:36-54` |
| R2-F8 | P-3 | major | **Autowork ends in a table, never in a trail.** The engine run lives only in memory as `BL_LAST` and is never saved. `BL_DROPS` keeps one previous run to compare against. Every suggester computes a `why` per row, but `upFill` stores only `{id, room}`, so the reason for a link is gone once it is applied. There is no step log, playback or scrub. This matches gap G7 in `docs/topology/02_ENGINE_GAPS.md`. | `08ob:23`, `08ob:127-130`, `08od:181`, `08od:103`, `08od:53` |
| R2-F9 | P-3 / P-5 | major | **Hidden automatic writes.** `lswReseat` runs on every pointer-up that no earlier tool consumed, moving switches with no undo step and no trail. `lswRetypeAll` and `jbResize` rewrite stored types and sizes as a side effect. "Pályák felrajzolása" rewrites the javasolt `up` links for up to 3 rounds, but its result message counts only pipes, boxes and replaced items. | `08l:81`, `08l:74`, `08n:36`, `08ob:183`, `08ob:197` vs `08ob:285` |
| R2-F10 | P-4 | major | **Ten capabilities exist only in the device menu, never as registered actions.** They are: the ceiling box for a leg, the szobadoboz size, the RBX-switched toggle, the Alosztó kind, the feeder suggestion, deleting a feed (`✕ Betáp törlése`), "accept all in this room", the box → circuit dialog (`⚡ Áramkör ehhez…`, `cprBoxDialog`), and setting and clearing a drawn route (`08oh` registers no action at all). Hidden pointer behaviours add to this: a click on the board in the Villamosság phase opens the suggestion, and double-click opens the room wheel. | `08n:101-102`, `08ob:312-313`, `08oc:83-88`, `08od:152-156`, `08o:199`, `08oh:25-27`, `08oa:135-140`, `08f:91` |
| R2-F11 | P-4 | major | **A raw-JS back door.** There are 59 distinct explicit `window.*` exports, `window.BL` (the whole engine) among them, but the back door is wider than that: the bundle is one classic `<script>`, so **every** top-level `function` of the family is already a `window` property. `tools/practice/build-gyakorlo.js:175` drives `w.elpApply`, and the tests drive `w.wfwPlan`, `w.lswLink`, `w.jbPlace` from modules (`08d`, `08l`, `08n`) that export nothing. Removing the explicit exports would hide only the top-level `const`s (`BL`, `UP`, `VIA`, `LD`, …). Modal choices are read from DOM checkboxes in the OK callback, so an agent cannot express them through an action, and two decisions use browser `confirm()`. | `08ia:183-184`, `08oa:146`, `08ob:308-309`, `08ob:314`, `08oc:93`, `08od:164-165`, `08oe:115`, `08of:60`, `08og:50`, `08oh:28`; `build.js:93-97`; `08oa:123-126`, `08l:112`, `08ob:281`; `08o:97`, `08o:125` |
| R2-F12 | P-5 | major | **Errors are swallowed in the event path.** `05m` (R6's family) catches and drops every exception from all 15 tool hooks of this family (`stkToolEvent`), from every scene and overlay hook (`stkHookSvg`), from the stage context menu (`stkCtxItems`) and from every device, path and room menu hook (`stkMenuHook`): a throwing overlay or menu builder just vanishes. The tool list is also order-dependent: first active wins, and `rwWheel` is `unshift`ed to the head. The tray redraws inside an overlay hook under `catch(_){}`. `UP_SUGGEST` refinements log only to the console. | `05m-stack.js:148`, `05m-stack.js:149`, `05m-stack.js:150`, `05m-stack.js:155`, `08f:86`, `08of:56`, `08od:92` |
| R2-F13 | P-5 | minor | **Silent drops on stale references:** <br>• routing marks on a vanished wall (`08h:23`) <br>• a floor line to a missing device (`08ob:92`) <br>• missing lamp ids in `ctl` (`08l:55`) <br>• a missing pinned meeting box (`08n:54`) <br>• a missing room in a circuit's `c.rooms` (`08o:192`) <br>• a missing target circuit in the tray (`08of:32`) <br>• the engine's ceiling falling back to 2 850 mm (`08ob:72`) <br>• `shu` switches left out of the switch groups (`08ob:111`). <br>**What is reported, for contrast:** excluded redőny and AV endpoints, circuits on two levels, a missing feed point, an unknown DED type, and unreached endpoints, which block drawing. | `08ob:56-57`, `08ob:62`, `08ob:70`, `08oa:80`, `08ob:178` |
| R2-F14 | structure (MP-1) | **blocker** (was major; RT2-1) | **The handover to quantities is broken, and it doubles the metres.** The engine writes circuit refs (strings) into `sec.circuits` and, for a single-circuit pipe, the circuit's id into `sec.circuit` as well. `05-totals` concatenates both and reads them as circuit-spec objects (`c.mm2`, `c.count`), so the BOM cable row becomes "Vezeték undefined mm²" **and every single-circuit section is counted twice**. Reproduced in jsdom on the spec-98 two-room fixture: 8 of 9 wired pipes are single-circuit; the row reads 50,3 m (45,7 m × 1,1 waste) against 27,8 m of carried circuit-metres. It is still open at this commit, and it feeds a quote. One field carries two shapes, and cables are also kept as display text in `sec.cables`. | `08ob:220-221`, `05-totals.js:35-36`; `docs/workflow/MONEY-PATH-AUDIT_2026-10.md` MP-1; **[run]** RT2-1 |
| R2-F15 | structure | minor | **Taxonomies are extended by side effect from four modules.** `NEED_KINDS` gains 3 kinds, `MRK_KINDS` / `MRK_TAGS` gain 9 tags and 2 kinds, and `WFW_KIND_HUE` is patched. This confirms the 1.0 review §2.1 (five taxonomies); they have grown since. | `08f:17-20`, `08h:15-16`, `08i:15-20`, `08m:18` |
| R2-F16 | structure | minor | **A global function is reassigned.** `08j` replaces `epToolStart` to clear its pick. The 1.0 review's global-scope hazard still holds. | `08j:149-150` |
| R2-F17 | structure | minor | **Scattered constants, several flagged ⚑.** Breaker and cross-section catalogue, room-height table, box heights, circuit-split thresholds and the floor diversity factor. They are catalogue defaults, not tested calculations. A qualified person signs them off; this review does not judge them. | `08o:21-56`, `08j:19-74`, `08n:20`, `08oa:20`, `08oc:52-53` |
| R2-F18 | structure | minor | **Halo text uses `paint-order="stroke"`.** The repo invariant says to use a stroke pass and then a fill pass, because exporters ignore `paint-order`. | `08c:201` |
| R2-F19 | P-6 | minor | **Formats.** `vrg-elo-presets` uses the older `{format, v}` style (allowed). Its reader refuses an unknown `format` but accepts any `v`. The engine run has no export at all, so the three-pass export P-6 names does not exist yet. The `bl` record on paths (`{run, leg, kind, pipe, circ}`) carries no version. | `08o:116-117`, `08o:122`, `08ob:187`, `08ob:192` |
| R2-F20 | structure | minor | **Room splits leave old ids behind.** A room split gives the smaller half a new id. Circuit `c.rooms`, `room:<id>` standard overrides and `up.room` (the door face a node is fed from) keep pointing at the larger half, and nothing reports it. For `up.room`, `upPt` then silently falls back to the first L4 slot of the door (`S[0]`). | `08c:102-107`, `08j:89`, `08o:93`, `08od:53`, `08od:29-30` |
| R2-F21 | census | minor | **The census misses several things here:** <br>• the writers listed in §2 (it does not see writes through `mrkList()` or field mutation) <br>• `mode.room` belongs to `08c` <br>• `bfl.tool` is a pointer tool, not "plain" (`08og:21-22`) <br>The P3 god's view should not take `writes` at face value. | `08ia:127`, `08od:53`, `08c:244` |
| R2-F22 | P-5 / structure | major | **The mixed section shape breaks every circuit reader, not only the BOM.** Engine-wired pipes carry strings where readers expect circuit objects: they drop out of the circuits sidebar, all share one hide / highlight key (`"\|"`), get a blank label and a wire count of 2 for one circuit on the plan, and show `áramkör:  × \|  ×` in the QR target text. Reproduced in jsdom on the spec-98 fixture (`collectCircuits()` = `[]`). Fixing MP-1 in `05-totals` alone leaves all of these. | `02-state.js:109`, `02-state.js:113`, `04-render.js:1001-1012`, `05g-qr-targets.js:41-42`, `05-totals.js:154`; **[run]** RT2-2 |
| R2-F23 | structure (MP-1) | major | **The CLI emitter writes engine output the Planner cannot recognise.** `tools/baseline/emit.js` writes the same mixed shape (id in `circuit`, refs in `circuits`, text in `cables`) into the output `.vplan` without `gen:'bl'`, so `blClear` never replaces those paths and they count in the BOM like hand-drawn ones (doubled, F14). `to-planner.js` also writes `ctl`, `grp`, `swType`, `swHead` and `rbxSw` straight into the Planner doc. `blApplyRoutes` / `blApplyWires` are therefore not the only writers of engine output (§6 seam 3). | `tools/baseline/emit.js:203-208`, `tools/baseline/to-planner.js:67-74`, `08ob:172` (RT2-3) |
| R2-F24 | P-3 / P-5 | major | **The run hash leaves out the drawn via routes.** `sig` hashes the via path's id (through `cfg.tree`) but not its nodes, while the engine reads those nodes to prefer the route. Moving or editing a drawn route does not make the run stale, and `blApplyWires` accepts the old run. The stale-by-hash guard kept in "what works" is incomplete. | `08ob:85`, `08ob:104-105`, `08ob:213`, `tools/baseline/plan.js:163` (RT2-4) |
| R2-F25 | P-5 | major | **The error gate of "Pályák felrajzolása" checks the first run only.** `blApplyRoutes` checks `blErrors` before its refill loop, then re-runs the engine up to 3 times and draws the last run without checking it again. `upFill` refusals inside the loop are dropped: a javasolt `up` is deleted before `upSet`, so a refused node silently loses its link, and the result carries only a count. | `08ob:177-178`, `08ob:183`, `08od:101-103` (RT2-5) |
| R2-F26 | P-5 | major | **A switch in a door slot cannot be moved away.** `lswReseat` runs on every pointer-up no earlier tool consumed and moves a slot switch back to its slot; `d.slot` is set once at placement and never cleared, so a dragged switch snaps back to the door on release and there is no way to detach it. This is the user's own drag being undone, beyond the hidden write of F9. | `08l:77-81`, `08-interaction.js:275-276`, `08g:67` (RT2-7) |
| R2-F27 | P-1 | minor | **Cleanup on delete is inconsistent.** Clearing a layer prunes `c.members`; deleting one device with the Delete key only splices it, leaving `members` (and the other links of §2) dangling. | `05m-stack.js:484`, `08-interaction.js:425`, `09-menus.js:89-92` (RT2-11) |
| R2-F28 | P-2 | minor | **The "Pályák" phase check always says "0 pálya".** `08k` counts paths by a top-level `level`, which no path has (levels live on nodes). Reproduced in jsdom: `wfCheck('paly')` = "0 pálya" with 9 engine paths on the level. `08k` is the proposed seed of the step registry. | `08k:42`; `08ob:190`; `08ob:172` uses `nodes.some(...)` correctly; **[run]** RT2-16 |
| R2-F29 | P-1 | minor | **The switch type is derived by two rules.** The engine-to-Planner import gives 105 / 101 / 106 / 107; `lswType` also gives 108 (a shared leg plus an own leg, or two shared legs). The first `lswRetypeAll` after an import rewrites the imported types where they differ. | `tools/baseline/to-planner.js:72`, `08l:64-73`, `08l:74` (RT2-18) |
| R2-F30 | P-3 | minor | **Undo and comment hygiene.** `cprActivate`, `cprEdit` and `cprDismiss` push an undo step before checking that the row exists, so a miss leaves an empty entry. `08od:13` still says `up.via` is "stored, not read yet", though the adapter passes it to the engine and the report shows it. | `08o:91`, `08o:100`, `08o:111`; `08od:13` vs `08ob:85`, `08ob:267` (RT2-19) |

**What works and should carry over.** Several patterns already point at P-3 and P-5:
- dry-run-then-apply with a table (`wfwPlan`, `08d:117-123`)
- "suggest, never rewrite" (`stdSuggestions`, `08j:125-126`)
- the stale-by-hash guard (`08ob:132-133`, `08ob:215`, `08ob:252`), once it covers the drawn via routes (F24)
- errors that block drawing unless confirmed (`08ob:177-178`), once the drawn run is the one checked (F25)
- the `up` editor that refuses loops with a reason (`08od:43-54`)
- one click as data (`bflClick`, `08og:25-31`)

## 4. Keep · merge · drop for 2.0

| part | verdict | why | where it goes in 2.0 |
|---|---|---|---|
| Room pen geometry: lock, split, shared edge (`08c:40-140`) | keep | sound, tested (spec-82), pure functions | geometry core, room editor |
| Walls from rooms (`wfwPlan`, `08d:61-123`) | keep, as autowork | already a dry run with a table; needs a trail and dependant propagation (F2) | the "walls" step, autowork with run log |
| Opening picks (`08e`) | merge | small; one openings tool | openings editor |
| Room-kind wheel (`08f`) | keep the UI, merge the kinds | kinds belong in the one taxonomy | rooms step; taxonomy module |
| Engine bundle marker (`08fz`) | keep | R3's seam | adapter layer |
| Door / window slots (`08g`) | keep, fix | derived positions are right; following the door must cover every slot device and window slots (F4), and a slot must be detachable (F26) | endpoints step: slot = a link to an opening, not copied x, y |
| Routing walls + rules + marker pen (`08h`, `08i`, `08ia`) | merge | three entries into one mark store; the pen already replaced two (`08h:38-40`, `08i:75-77`) | one "pathway intent" editor; marks anchored per F6 / Q-R2-1 |
| Standards table (`08j`) | keep the table, drop the monkey-patch | the override cascade is good; `epToolStart` reassignment is not | catalogue module + endpoints step |
| Phase bar (`08k`) | drop as module | `PH_LIST` is the nearest thing to a step registry; its checks are not reusable as they are (F28) | becomes P-2's step registry |
| Switching (`08l`) | keep `lswType` / `lswSuggest`, drop stored `swType` | the derivation is right (codes 105 / 106 / 107 / 108 kept as they are); storing it is F5; `lswType` must become the **only** rule, so the import's own derivation in `to-planner.js:72` is retired (F29); a hand-set type is an explicit override, not a `typeFix` nobody sets; reseat becomes the generic slot follow (F4, F26) | topology: control links |
| Reach lines (`08m`) | keep the tool, change the storage | F3 | pathway intent, ends as ids |
| Boxes / service points (`08n`) | keep the roles, derive `jbSize` and `meet` | F5 | topology: nodes |
| Circuit list (`08o`), suggestion (`08oa`), tray (`08of`) | merge | three ways to the same `members` | topology: the circuit-set editor, autowork with trail |
| Engine glue (`08ob`) | rewrite as an adapter | a full deep clone of the session (`08ob:42`) and write-back into `data.paths` (`08ob:186-192`) mix the run with the drawing; the write-back shape breaks the BOM and every circuit reader (F14, F22); the hash and the error gate have holes (F24, F25) | adapter: 2.0 model → engine → a saved run record (Q-R2-3) |
| Alosztó (`08oc`) | keep | small, checked (`08oc:69-80`) | topology: feeder |
| `up` tree, leaders, chain, via (`08od`, `08oe`, `08og`, `08oh`) | keep the design, merge the code | this is the built nucleus of the topology half (audit §4.4–4.5, K1/K2) | one topology store + one editor (Topology View) |

## 5. What pins the behaviour today

- **Specs (census).**
  - spec-82 … spec-99 (one per workflow WP)
  - spec-100-wireway-t0, spec-101-uptree, spec-102-tree-fit, spec-103-leaders, spec-104-tray, spec-105-chaintool, spec-106-via
  - spec-94-circuit-presets, spec-97-eloplan, spec-98-wf-engine, spec-99-wf-alloszto
  - cross-cutting: spec-95-tool-controller, spec-96-marker-pen, spec-109-villany-stack
  - Every module has at least one spec except `08fz`. `08oe`, `08of`, `08og` and `08oh` each rest on a single spec.
- **Golden renders: none.** The 6 fixtures in `tests/fixtures.js` contain no outline-stage room, no routing mark, no
  `cline`, no `up` and no `gen:'bl'` path (grep: zero hits). The 70 golden renders do not see this family's drawing at all.
  The money-path audit says the same for MP-1 … MP-18.
- **Not covered:**
  - dependants after Falak létrehozása (F2)
  - a moved lamp with a reach line (F3)
  - non-switch slot devices following their door (F4)
  - stale `swType` after a deletion (F5)
  - the BOM after 🧶 Vezetékek (MP-1: the doubled metres of F14), and the sidebar / plan / QR readers of a wired pipe (F22)
  - a hand-set switch type surviving a relink (F5), a slot switch dragged away (F26)
  - every pointer path (jsdom; `docs/browser_verification_checklist.md`)
- **Parity checks a strangler wave must pass before 1.x code here is removed:**
  1. A JSON snapshot of the engine result for the practice flat (`tools/practice/Gyakorlo_lakas_villany.vplan.json`):
     paths, boxes, `report`, `checks`.
  2. Snapshots of the suggesters on the same input: `wfwPlan`, `lswSuggest`, `elpSuggest`, `upSuggest(...).map`,
     `ldMasters`, `trayRows`.
  3. At least one golden fixture with outline rooms, marks, a reach line, an `up` tree and an engine run.
  4. **MP-1 fixed first.** Otherwise parity locks in a wrong BOM.

## 6. Seams for the strangler

1. **Read accessors first.** Wrap every topology read behind functions: `upOf(d)`, `ctlOf(sw)`, `meetOf(lamp)`,
   `slotOf(d)`, `membersOf(c)` and `roomsOf(c)`. Today there are direct reads all over `08l`, `08n`, `08ob:80-87`,
   `08ob:108-125` (`blSwitchGroups` reads `ctl`, `grp`, `swType`, `swHead` off the clone), `08od`, `08oe` and `08of`.
   The accessors do **not** reach the engine: it gets a deep clone of the session (`08ob:42`) and reads raw fields of it
   (`tools/baseline/plan.js:748` reads `s.dev.ctl`). So the store can move without touching the readers only once the
   adapter (seam 2) builds the engine's input through the accessors (RT2-20).
2. **The engine adapter.** `blInput` (`08ob:41-106`) is the one place that turns the Planner into the engine's sketch.
   Replace its session deep clone with a read of the 2.0 model. Keep `sig` (`08ob:104-105`) as the run identity, and
   extend it to every input the engine reads, the drawn via routes' nodes among them (F24).
3. **The write-back.** `blApplyRoutes` / `blApplyWires` (`08ob:177-223`) are the in-app writers of engine output; the
   CLI emitter (`tools/baseline/emit.js:203-208`, `to-planner.js:67-74`) writes the same shape into `.vplan` files without
   `gen:'bl'` (F23). Redirect both to a run record (Q-R2-3) and fix MP-1 at the same cut, for **every** reader of the
   section shape: `05-totals.js:35-36` and `:154`, `02-state.js:109-113`, `04-render.js:1001-1012`,
   `05g-qr-targets.js:41-42`, `06-wall-editor.js:215`, `07-plane-editor.js:40`, `10-lamps.js:236`, `10-lamps.js:348`
   (F14, F22). Files already saved in the mixed shape need a migration (Q-R2-6).
4. **Pure producers, which become the step viewports and the autowork:**
   - `wfwPlan` (`08d:117`), `wfpSplitPolys` (`08c:94`)
   - `rwlAllowed` (`08h:22`), `wlnNet` (`08ia:33`), `clineFor` (`08m:27`)
   - `stdPick` / `stdH` (`08j:87`, `08j:109`)
   - `lswType` / `lswSuggest` (`08l:64`, `08l:85`)
   - `jbMeet` / `jbServicePoints` (`08n:45-58`)
   - `elpSuggest` (`08oa:48`)
   - `upSuggest` / `upCheck` (`08od:63`, `08od:117`), `trayRows` (`08of:24`)
   - `bflClick` (`08og:25`)
   - `blReportHtml(run)` (`08ob:248`): already a function of one run, so a viewport can render it headless.
5. **Order:**
   0. MP-1 first, for every reader of the section shape (F14, F22): it changes money today, before any parity snapshot
   1. accessors
   2. the engine adapter (seam 2) reading through the accessors, **then** the topology store behind them, with a
      migration that moves the fields (Q-R2-2); moving the store before the adapter breaks the engine (RT2-20)
   3. the run record with its log (G7, P-3)
   4. one viewport per step that reads only the run record and the store
   5. editors register every capability as an action (F10)
   6. close the raw-JS back door (F11): removing the explicit `window.*` exports is not enough, because every top-level
      function is global; agents and tools go through actions, and the tests through a declared test surface

## 7. Open questions

**Q-R2-1: which geometry is the authority, rooms or walls?** (F6, F2)
- **A** Rooms. The clear outline the user measured is the authority. Walls are derived on demand from it, and a hand-drawn
  wall is an exception stored as such. Marks anchor on a room face (room id + edge + offset), so a wall rebuild cannot move
  them.
- B Walls. Rooms are derived from the wall network, and marks stay on wall id + `u`.
- C Both stay stored as today, with an explicit link table and a propagation step after every edit.

**Q-R2-2: where does the topology live?** (F1, F5)
- **A** In its own collection. Nodes are device and opening ids. Each link is typed: feed (`up`), control (`ctl` / `grp`),
  meet, slot, via, member. Devices keep only geometry and kind. Derived facts (`swType`, `jbSize`, `c.rooms`) are computed
  on read. A one-time migration moves today's fields over.
- B Keep the fields on the devices, but declare a schema for them, migrate them and prune them like `link`.
- C Per circuit (`c.topo`), as the Topology View r1 planned.

**Q-R2-3: what is the engine's result in 2.0?** (F8, F14, P-6)
- **A** A saved run record `{format:'vrg-wire-run', version:1}`. It holds the input `sig`, the passes, a step log (G7), the
  legs, boxes and cables. Viewports play it back. "Felrajzolás" turns chosen parts into ordinary paths. Quantities read the
  record, not display text.
- B Keep writing `gen:'bl'` paths and boxes into the drawing, as today, plus a log.
- C Store nothing. Recompute on every view.

**Q-R2-4: what happens to a hand-drawn line or a slot when its end moves?** (F3, F4)
- **A** The ends are references (a device id, an opening slot, a wall-face point), never copied coordinates. A moved end
  re-attaches. A line that can no longer attach is listed for the user and kept.
- B Keep the drawn coordinates and raise a check when an end has moved.
- C Delete the line and ask for a redraw.

**Q-R2-5: automatic writes that happen as a side effect today** (reseat, retype, box size, `up` refresh inside Pályák; F9)
- **A** Each becomes a named autowork step. It has its own entry in the run log and its own undo step, and its result
  message says what changed.
- B Keep them silent, but write them to a log.
- C Leave them as they are.

**Q-R2-6: what happens to engine output already saved in the mixed shape?** (F14, F22, F23; from the red team)
Saved plans, and `.vplan` files written by the CLI, carry engine pipes with a circuit id in `circuit`, refs in `circuits`
and the cables as text; the CLI's files also lack `gen:'bl'`. Today they count double in the BOM.
- **A** One migration on load: a section whose `circuits` holds strings (or that carries `leg` / `kind`) is recognised as
  engine output, its circuits are resolved to the circuit ids once (no double entry), the path is marked as engine output,
  and the load reports how many were converted.
- B Leave old files as they are; only new runs write the fixed shape. Old quotes keep the doubled metres until the user
  runs the engine again.
- C Refuse to price such a file until the user re-runs Pályák + Vezetékek on it.
