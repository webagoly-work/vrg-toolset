# P1 synthesis: the Planner 2.0 examination (night run, stage N9)

*2026-12-10 · code examined at `60b65b5b` · sources: the seven verified reviews `R1`…`R7` in this folder, their
red-team files where a review points to them, and `D1-account-b-dig.md`. No new code was read for this document. Every
claim cites finding ids (`R<n>-F<k>`), red-team ids (`RT<n>-<k>`) or question ids. A `file:line` appears only where a
review gives it.*

Question ids: R1 and R6 number their questions `R1-Q1`, `R6-Q1`; R2 uses `Q-R2-1`; R3 uses `R3-Q1`; R4, R5 and R7 number
them `1.`…`7.`, cited here as `R4-Q1`, `R5-Q1`, `R7-Q1`.

## 1. The verdict in one screen

**Findings, counted from the §3 tables** (no finding is withdrawn in any review):

| family | review | blocker | major | minor | total |
|---|---|---:|---:|---:|---:|
| Core & model + Interaction | R1 | 3 | 12 | 12 | 27 |
| Workflow & wiring, in-app | R2 | 2 | 16 | 12 | 30 |
| Wiring engine `tools/baseline` | R3 | 0 | 7 | 12 | 19 |
| Electrical domain | R4 | 2 | 13 | 7 | 22 |
| Rendering & views + Surface editors | R5 | 0 | 11 | 13 | 24 |
| Command surface + Links & devices | R6 | 2 | 15 | 9 | 26 |
| Stack, cinema, sketch, slab, req, preview | R7 | 0 | 10 | 13 | 23 |
| **all** | | **9** | **84** | **78** | **171** |

Counting notes: R3-F7 is rated "minor today, major for the 2.0 export" and is counted as minor. R2-F14 (raised by RT2-1)
and R7-F9 (raised by RT7-7) are counted at their raised severity. The night commits' one-line tallies for R2 and R3
differ slightly from these row counts; the rows are the authority.

**The nine blockers:** R1-F1, R1-F2, R1-F24 · R2-F1, R2-F14 · R4-F1, R4-F3 · R6-F1, R6-F2.

**Red team** (`red-teamed:` lines): 134 claims, **129 confirmed, 3 refuted, 2 plausible**.

| R1 | R2 | R3 | R4 | R5 | R6 | R7 |
|---|---|---|---|---|---|---|
| 17 / 0 / 1 | 20 / 0 / 0 | 19 / 1 / 0 | 18 / 0 / 0 | 17 / 1 / 0 | 19 / 0 / 1 | 19 / 1 / 0 |

(confirmed / refuted / plausible). Refuted: RT3-15, RT5-11, RT7-18. Plausible: RT1-14 (the backup-import autosave race),
RT6-6 (the relay's exploitability). The red team added or raised a large share of the live defects in §3: RT1-1…4,
RT2-1, RT2-2, RT5-1…4, RT6-1, RT6-5, RT6-8, RT6-12.

**The three most important findings:**

1. **The geometry and topology halves of P-1 do not exist as models.** Geometry is split between the document and
   globals outside it (R1-F1), and the link to topology is a mix of loose fields, coordinate coincidence and three
   disagreeing follow rules (R1-F2, R2-F1, R5-F6, R3-F3). Every P-1 workline decision depends on fixing this first.
2. **Reloading an unsaved workspace wipes its walls and devices, and the wiped state is autosaved over the good one**
   (R1-F24 = R6-F25; reproduced, RT1-3). Two more reproduced data faults sit beside it: wall duplication after
   undo or reload (R1-F6, RT1-1) and the lost storey height (R1-F7, RT1-2).
3. **The wiring → quantities handover double-counts cable on a quote** (MP-1: R2-F14 = R4-F19; reproduced, RT2-1: 50,3 m
   against 27,8 m carried, and a "Vezeték undefined mm²" row). The same mixed section shape breaks every circuit reader
   (R2-F22, RT2-2), and the CLI writes it without the engine mark, so it can never be replaced (R2-F23).

Close behind: verbs cannot take arguments and 233 menu closures bypass the registry (R6-F1, R6-F2), and a device has
five identity keys and two circuit models (R4-F3, R4-F1, R1-F3).

## 2. Cross-family findings

The same faults recur in every family. Each theme lists its findings from every family that has one.

**T1. Geometry lives partly outside the document.** Walls, building rooms, slabs, building roofs, storey heights,
drop ceilings, guides, layers and stacks are globals with their own (or no) undo, ids, save and migration.
R1-F1, R1-F5, R1-F7, R1-F19, R1-F25, R1-F27 · R5-F5, R5-F24 · R4-F10 · R6-F14 · R7-F3, R7-F16, R7-F20.

**T2. One fact stored in two places (P-1).** Copies that nothing keeps in step:
- *circuits:* `sec.circuit(s)` / `req` against `data.circuits` (R1-F3, R4-F1, R2-F14, R2-F22, R4-F19);
- *switch control:* `swMap` against `ctl` (R4-F2), and the switch type derived by two rules (R2-F29);
- *positions:* glued box against its node (R5-F6), reach lines copying target coordinates (R2-F3), portal position
  copied from its door and the lamp body object (R4-F8), the board cabinet's `boardFor` copy (R6-F13);
- *stored derivations:* `swType`, `gang`, `jbSize`, `c.rooms` (R2-F5); the view fact `faceBack` (R5-F7); a render
  offset baked into conduit heights (R1-F17);
- *authority:* rooms against walls (R2-F6, R3-F3); facts carried by layer roles (R7-F2); a second level-height rule in
  the client preview (R7-F22); `LH` against `B.heights` (R1-F1, R1-F7).

**T3. No explicit link, no propagation on move or delete (P-1 / P-5).** A change on one side leaves the other stale or
dangling, silently. R1-F2, R1-F4, R1-F26 · R2-F1, R2-F2, R2-F4, R2-F20, R2-F27 · R3-F15 · R4-F12, R4-F21 ·
R5-F4, R5-F8, R5-F21 · R6-F22 · R7-F9, R7-F13, R7-F19.

**T4. Identity: ids, refs and handles that do not hold.** Array-index handles across undo, ids burnt or never set,
`Date.now()` ids, positional engine ids, re-issued labels. R1-F8, R1-F11, R1-F27 · R3-F4 · R4-F16, R4-F20, R4-F21 ·
R5-F9, R5-F14, R5-F24 · R6-F22, R6-F24 · R7-F3.

**T5. Undo, save and migration gaps.** Whitelisted saves that drop fields, writes with no undo or undo taken after the
change, empty undo steps, unsaved or unmigrated state, a session autosaved before it is committed, and no migration
for any topology field. R1-F6, R1-F7, R1-F15, R1-F16, R1-F18, R1-F24 · R2-F30 (and R2 §2: no migration step for
~24 topology fields) · R3-F7 · R4-F6, R4-F10, R4-F22 · R5-F4, R5-F5, R5-F18, R5-F19, R5-F20, R5-F23 · R6-F14, R6-F23,
R6-F25 · R7-F3, R7-F16. Mutating validators sit here too: R1-F9 = R4-F12.

**T6. Silent drops and swallowed errors (P-5).** `try{}catch(_){}` on every plugin hook and validator, fallbacks with no
report, counts thrown away. R1-F9 · R2-F9, R2-F12, R2-F13, R2-F25 · R3-F6, R3-F17 · R4-F5, R4-F7, R4-F11 ·
R5-F18, R5-F22 · R6-F16, R6-F21 · R7-F4, R7-F6, R7-F10, R7-F21, R7-F23.

**T7. One device, many identities; tables patched at load.** Five identity keys over fourteen tables, tables extended by
later modules, constants and routers duplicated. R4-F3, R4-F7 · R2-F15, R2-F17 · R3-F5, R3-F8 · R7-F11 · R1-F20.

**T8. Formats (P-6).** No export carries `{format, version}` consistently, and **no reader refuses an unknown one**: not
`.vplan.json`, not the sketch package, not the phone envelope. R1-F18 · R2-F19 · R3-F7, R3-F16 · R4-F13 · R5-F15 ·
R6-F11, R6-F12 · R7-F5, R7-F8.

**T9. The command surface (P-4).** Verbs take no arguments; menus, DOM handlers, the phone, the gamepad, the CLI and
`window.*` are parallel doors; dialogs block. R1-F14 · R2-F10, R2-F11, R2-F16 · R3-F11 · R4-F4, R4-F9 · R5-F10 ·
R6-F1, R6-F2, R6-F3, R6-F4, R6-F5, R6-F7, R6-F8, R6-F9, R6-F10, R6-F17, R6-F18, R6-F20 · R7-F7, R7-F12.

**T10. Viewports (P-2).** One `draw()` paints every step on one canvas; projection and snapping read global view state
and DOM events. The view core and the data/SVG split of the editors are the seeds. R1-F12 · R2-F7, R2-F28 · R3-F2 ·
R4-F15 · R5-F1, R5-F2, R5-F3, R5-F13 · R6-F19.

**T11. Autowork without a trail (P-3).** Every automatic result is a table or a HUD count; there is no run log, no
command journal and no stable output ids to diff. R1-F13 · R2-F8, R2-F9, R2-F24 · R3-F1, R3-F2, R3-F4 · R4-F14 ·
R5-F11 · R6-F15 · R7-F14.

**T12. Programs written twice.** Five graph routers, two surface editors, a cinema engine, a CLI writer beside the app's.
R1-F10 · R2-F23 · R3-F8 · R4-F16 · R5-F12, R5-F17 · R6-F17 · R7-F1.

**T13. Census blind spots** (for P3's god's view: do not take `writes` at face value). R1-F21 · R2-F21 · R4-F18 ·
R6-F10 · R7-F15.

## 3. Live defects found in 1.x

Bugs in today's product. **[run]** = reproduced in jsdom or node on this checkout; **[read]** = confirmed by reading the
code. *Money* = changes a quantity, BOM row or switch count that feeds a quote. *Data* = loses, corrupts or misattaches
saved work. **H** marks the candidates for a 1.x hotfix pack (R1-Q7 A recommends one, with a spec each).

| # | finding | defect | verified | money | data | H |
|---|---|---|---|:-:|:-:|:-:|
| 1 | R1-F24 = R6-F25 | Reloading a workspace never saved as a project wipes walls, devices, notes, measures, openings; the wipe is autosaved | [run] RT1-3 | | ✓ | H |
| 2 | R1-F6 | The wall generator duplicates its walls after undo/redo or save/load (5 → 10, 4 → 8): `gen` is dropped by the wall whitelist | [run] RT1-1 | | ✓ | H |
| 3 | R1-F7 | An edited storey height is lost on reload (3100 saved, 2700 loaded), on all three load paths | [run] RT1-2 | | ✓ | H |
| 4 | R2-F14 = R4-F19 | MP-1: engine-wired single-circuit sections are counted twice in the BOM, plus a "Vezeték undefined mm²" row | [run] RT2-1 | ✓ | | H |
| 5 | R2-F22 | The same mixed shape empties the circuits sidebar, merges hide/highlight keys, blanks labels and the QR target text | [run] RT2-2 | | ✓ | H |
| 6 | R3-F5 | `to-planner` writes switch codes that the load migration turns into the wrong types (csillár → váltó, váltó → dupla váltó) | [run] | ✓ | ✓ | H |
| 7 | R3-F15 | Two rooms with the same number collapse into one in routing (one room is never walked) | [run] RT3-12 | ✓ | | |
| 8 | R1-F25 | The house and garage buttons make the example buildings the live, edited building | [run] RT1-4 | | ✓ | |
| 9 | R2-F28 | The "Pályák" phase check always says "0 pálya" | [run] RT2-16 | | | |
| 10 | R2-F23 | CLI engine output has no `gen:'bl'`: never replaced by a re-run and doubled in the BOM | [read] RT2-3 | ✓ | | H |
| 11 | R3-F14 | Every used szobadoboz gets a second, generated 140 mm junction per used face | [read] RT3-7 | ✓ | | |
| 12 | R4-F7 | Villany Stack endpoints other than LMP/SWI/SOC are missing from the material list and get 0 W | [read] RT4-16 | ✓ | | |
| 13 | R2-F5, R4-F2 | A hand-set switch type is overwritten on the next retype (`typeFix` is never set); `swMap` stays keyed to the old type | [read] RT2-6, RT4-5 | ✓ | ✓ | |
| 14 | R4-F3 | Moving an endpoint to another layer silently changes its cables, colour and origin | [read] RT4-4 | ✓ | | |
| 15 | R4-F21 | A copied device keeps `ref`, `ctl`, `swMap`, `req`, `serves`, `door`, `genId`: duplicate labels, a second switch on the same lamps, the same circuit again | [read] RT4-7 | ✓ | ✓ | |
| 16 | R7-F2 | Dissolving or adopting a stack drops the Bontás, cable-only and cinema rows from the BOM, with no report | [read] RT7-2 | ✓ | | |
| 17 | R7-F9 | Clearing or deleting a cinema layer leaves its runs and AV DED devices; the cabinet still counts AV circuits | [read] RT7-7 | ✓ | ✓ | |
| 18 | R2-F24 | The run hash ignores drawn via-route nodes, so a stale run is applied after a route edit | [read] RT2-4 | ✓ | | |
| 19 | R3-F12 | Engine-side money-path findings still open (MP-6, 9, 12, 13, 14, 15a/c, 16b, 17, 18) | [read] | ✓ | | |
| 20 | R3-F16 | The CLI takeoff mislabels heights and drops the main-feed cable | [read] RT3-14 | ✓ | | |
| 21 | R5-F18 | A backdrop click orphans the editor session: Ctrl+Z/Y hit the dead session, key actions are skipped, the session's edits leave the global undo | [read] RT5-2 | | ✓ | H |
| 22 | R5-F19 | "⚙ Szakasz kivitele…" in an editor orphans the session the same way | [read] RT5-3 | | ✓ | |
| 23 | R5-F20 | Autosave writes the uncommitted editor session; a crash commits what the user meant to discard | [read] RT5-4 | | ✓ | |
| 24 | R5-F4 | Undoing a node drag leaves the glued box moved (wrong undo scope; a one-line fix) | [read] RT5-15 | | ✓ | H |
| 25 | R5-F17 | The plane editor throws a TypeError on both "🔗 Csatlakoztatás…" commands | [read] RT5-1 | | | H |
| 26 | R6-F22, R1-F11 | Three of four delete doors, and every undo, leave the multi-selection pointing at shifted or replaced records; the next group move, copy or delete hits the wrong ones | [read] RT6-8, RT1-11 | | ✓ | |
| 27 | R6-F24 | After an undo the inspector can write to a discarded record | [read] RT6-11 | | ✓ | |
| 28 | R1-F9 = R4-F12 | A status-bar refresh runs `validate()`, which deletes dangling arm joins outside undo | [read] RT4-18 | | ✓ | |
| 29 | R4-F20, R4-F5 | Device refs are re-issued after a delete (duplicate labels); `autoNumber` rewrites endpoint and hardware refs to `X<n>` | [read] RT4-6, RT4-12 | | ✓ | |
| 30 | R4-F6, R4-F22, R1-F15 | Edits that cannot be undone: switch type (Mégse does not revert), terminal pick, note sliders, `swMap`, object side flip | [read] RT4-13 | | ✓ | |
| 31 | R1-F26 = R5-F8 | Wall notes and note hiding are keyed by wall coordinates: any wall move orphans them; a note shows on both faces | [read] RT1-9, RT5-17 | | ✓ | |
| 32 | R1-F4, R2-F27 | A delete leaves `ctl`, `swMap`, `members`, `up` references dangling; a wall drag or delete leaves its openings behind | [read] RT1-10, RT2-11 | | ✓ | |
| 33 | R6-F13 | Deleting or moving a board leaves its cabinet object behind | [read] RT6-9 | | ✓ | |
| 34 | R7-F19 | Re-running the cinema route drops the user's circuit assignment of the AV devices | [read] RT7-8 | | ✓ | |
| 35 | R7-F20 | A sketch import inherits the previous project's active layer and stack | [read] RT7-13 | | ✓ | |
| 36 | R7-F6, R6-F11 | Imports save the project before validating; a failing load leaves a half-reset workspace and a broken list entry; any JSON is accepted as a building | [read] RT7-12, RT6-20 | | ✓ | |
| 37 | R2-F26 | A switch in a door slot cannot be dragged away; it snaps back on release | [read] RT2-7 | | ✓ | |
| 38 | R2-F25 | "Pályák felrajzolása" checks errors on the first run only; refused `up` links are silently lost | [read] RT2-5 | | ✓ | |
| 39 | R1-F19 | Switching building keeps the old project's paths, floors, objects and circuits | [read] | | ✓ | |
| 40 | R6-F23 | Opening a path-section dialog writes defaults even on Cancel | [read] RT6-10 | | ✓ | |
| 41 | R6-F7 | Any relay client can run any action or synthesise any key; the relay's pairing gate is not applied to control | [read] RT6-5, RT6-7 (exploit RT6-6 plausible) | | ✓ | H |
| 42 | R6-F6 | The lost QR fix: `05f-qr` probes the wrong ports and contract; without a manual base the phone link is never found; `qr-net-smoke` fails | [read] RT6-1…3 | | | |
| 43 | R6-F21 | The link panel can hang on "Keresés…" until reload | [read] RT6-4 | | | |
| 44 | R6-F26 | Opening another person's plan changes this machine's keyboard layout and UI preferences | [read] RT6-18 | | | |
| 45 | R7-F22 | The client preview shows *bontandó* points and hidden layers, and uses its own level heights | [read] RT7-17 | | | |

**45 live defects**: 9 reproduced [run], 36 confirmed [read]; **13 touch money**, **31 touch data**. The **H** list
(10 items): #1, #2, #3, #4 + #5 (one fix, with the Q-R2-6 load migration for files already saved in the mixed shape),
#6, #10, #21, #24, #25, #41. R5-F4 (#24) is a one-line scope fix; R6-F7 (#41) is one relay-side check (R6-Q7 A).

## 4. The model ownership map

Owners: **G** = the geometry model, **T** = the topology model, **D** = the derived/view layer (computed, may be cached
with a basis, never authoritative), **S** = session/UI (never in the project file). The P-1 link column says what ties
the record to the other side in 2.0.

| collection / state (today) | 2.0 owner | writers today | P-1 link to the other side |
|---|---|---|---|
| `WALLS[l]` (W, global) | **G** | 08-interaction, 03-geometry, 08d `wfwApply`, 05m and 08d slot writes, 05l layer copy, 12-boot gizmo, 09 `removeHit` (R1 §2, RT1-16) | openings, marks and wall notes hold the wall id (not proximity or coordinates: R1-F4, R1-F26); the engine's routing faces (R3-F3) |
| `ROOMSB[l]` (Y) + `data.floors` (F) | **G**, one room collection (R1-Q2) | `loadBuilding`; 08c pen, 08d, 08f, 03-geometry, 05d inspector, 06 `roomPropsDialog`, 08ca import; 05t `rm.needs`, 08q `rm.req`, 10-lamps name (R2 §2, R4 §2, R7 §2) | room id referenced by `c.rooms` (D), `up.room`, `rbx.serves`, needs and requests (T, moved off the room record: R4-F10, R7-F16); room outline = the engine's faces |
| `SLAB` / `SLABS` | **G** (levels) | `loadBuilding`, 08p-slab (R7 §2) | level z for risers and `floorRealZ` (R7-F22) |
| `ROOFS[l]` + `data.roofs` (R) | **G**, one roof collection | `loadBuilding`, `hardResetWorkspace`; 04-render `addRoof`, 08-interaction, 10-lamps menu (R1-F1, RT1-8) | none needed |
| `LH`, `DROPC`, `GAP`, `ORD`, `B.heights`, `GUIDES` | **G**: an id'd levels list (R1-Q5) with drop ceilings; guides as document settings | 11-controls inputs, `loadBuilding`, every loader (R1-F7, R6-F14) | ceiling height read by endpoints and the engine (R2-F13 fallback 2 850 mm) |
| `data.openings` (B) | **G** | 08-interaction, 06 wall editor, 09-menus, 05d, 12-boot gizmo, 10-lamps menu, CLI `to-planner` | host wall id + offset; slots `{door/window,face,k}` and `portal.door`, `up.id` are T references to the opening id |
| `data.devices` (D): position, kind, `h`, `layer` | **G** | 15 modules (census) plus field writers 08j, 08l, 08n, 08od, 08oe, 08oh (R2 §2), 05k, 05p, 05s, 06a, 06b, 10-lamps (R4 §2), 08r, 08s, 05m (R7 §2) | the device id is the topology node (Q-R2-2 A); the device owns the position (R5-Q2 A) |
| device topology fields: `up`, `ctl`, `grp`, `meet`, `slot`, `feedEp`, `sub`, `lead`, `rbxSw`, `host`, `serves`, `swMap` | **T** (typed link records, Q-R2-2 A) | 08l, 08n, 08g, 08oc, 08od, 08oe, 08oh, 05p, 06b, 10-lamps (R2-F1, R4-F12) | link records name device, opening and room ids; pruned or reported on delete |
| device derivations: `swType`, `gang`, `jbSize`, `faceBack`, `ref` display | **D** (`ref` stays stored, issued once: R4-Q7 A) | 08l `lswRetypeAll`, 08n, 04-render (R2-F5, R5-F7) | computed from T (`ctl`) and the view |
| `links` (device ↔ path node glue) | **T**, explicit link records (R1-Q1 A) | 01-schema link API, 05k, 06/07 editors | one `move()` that propagates or reports (R1 §6.2) |
| `data.paths` (P): conduits, nodes | **T** (the conduit graph); node coordinates of glued ends **D** from the device | 08-interaction, 06/07 editors, 09, 10-lamps, 05k, 05r, 05u, 05w, 06a, 08ob, 08r, 08s, CLI emit (R4-F18, R2-F23) | node ↔ device by link record; a free node keeps its own coordinate |
| `sec.circuit` / `sec.circuits[]` / `sec.cables` | **D** (derived runs that reference circuit ids: R1-Q3 A) | 02-state sidebar, 10-lamps routing v1, 08ob `blApplyWires`, CLI emit (R1-F3, R2-F14) | circuit id |
| `gen:'bl'` engine paths and boxes, `BL_LAST`, `BL_DROPS` | **D**: a saved run record (Q-R2-3 A, R3-Q4 A); "Felrajzolás" turns chosen parts into ordinary T records | 08ob, `upFill` (R3 §2) | run `sig` over G and T inputs, including via nodes (R2-F24) |
| `BL_OPT` | **S** (run config, recorded in the run) | 08ob dialog (R3-F11) | — |
| `data.circuits` (A) | **T** (the only circuit record: R1-Q3, R4-Q3) | 05j, 08o, 08oa, 08oc, 08of, CLI emit/to-planner | `members` = device ids; `c.rooms` D; `c.board` device id |
| device `req` (schedule) | **D** from `data.circuits` (R4-Q3 A) | 10-lamps, 05-totals (R4-F1) | circuit id |
| `data.runs` (H) + `sec.cont` | **D** with a `basis` (R4 §2) | 05w, 08rb (R7-F9) | `via` path ids; layer-aware clear (R7-F9) |
| `data.marks` (J) | **G** (constraints on faces); `cline` reach lines **T** | 05n, 08h, 08i, 08ia, 08m, CLI `to-planner` (R7-F15) | room face (id + edge + offset) instead of wall id + `u` (Q-R2-1 A); cline ends as references (Q-R2-4 A) |
| `data.traces` (T) | **G**-side extension (R7-Q5 A) | 05o | door and room ids |
| `data.notes` (N), `data.measures` (M), `wallNotes` | **G** (annotations) | 08-interaction, 10b, 06/07 editors | wall or room id (R5-Q3 A); measures as id'd records (R1-F8) |
| `noteHide`, `state.circHidden`, `state.circHi` | **S** | 06, 07, 10-lamps, 02-state | keyed by id (R1-F3, R1-F26) |
| `data.objects` (O) | **G**; generated lamp bodies and board cabinets **D** from their device | 08-interaction, 12-boot `placeObject`, 09 `ensureBoardObject`, 10-lamps (R4-F8, R6-F13) | device id, not `genId` strings or an object reference |
| `data.cables` (C, legacy) | retire (R1-Q4 A) | 08-interaction | migrated into paths where possible, the rest reported |
| `data.stdHeights` (K), `data.eloPresets` (E) | **T** rules (read by autowork), in the one collection registry | 08j, 08o, 11c (R1-F5) | applied through the link layer, so glued nodes follow (RT1-6) |
| `layers`, `stacks` | document grouping (ids from `data.seq`), facts moved to records (R7-Q2 A); visibility and opacity **S** | 05l, 05m, 08r, 08q, 08s, 12-boot (R7-F3) | none: a role is only a grouping |
| `L.cinema` | **T** (a cinema record with its own id) | 08r, 08rb (R7-F3, RT7-5) | device and path ids |
| `B.survey` | **G** import record, with the solver report kept (R7-Q4 A) | 08ca (R7-F6) | room ids |
| `state` document settings (price, title, waste, chase, box depth, plenum) | document settings (read by **D** quantities) | 05e, 05c, 11-controls (R1-F20, R6-F14) | — |
| `state` view and tool state; `kbdLayout` | **S**; `kbdLayout` machine-local (R6-F26) | everywhere | — |
| `selected`, `selMulti`, `WV`/`PV`, `E.base` | **S**, handles by id (R1 §6.6) | 08-interaction, 06/07 editors | — |
| `data.seq`, ids, `IDPRE`/`UKEYS` | the model core: one collection registry (R1-F5) | 01-schema, 11-controls, 11c | — |

## 5. Blockers for 2.0

**To decide** (P4 cannot draw the core without these):
1. **The P-1 link:** what attaches a device to a conduit, who owns a glued position, where topology lives
   (R1-F2, R2-F1, R5-F6 → P4 item 1).
2. **One document:** the building and levels inside it with ids, undo, save and migration (R1-F1 → P4 item 2).
3. **One circuit model and one device identity** (R4-F1, R1-F3, R4-F3 → P4 items 4 and 5).
4. **Verbs with arguments** and what happens to pointer tools and blocking dialogs (R6-F1, R6-F2, R6-F8, R6-F9 →
   P4 item 7).
5. **The undo model**, because it is also P-3's run log (R1-Q6, R6-F15 → P4 item 6).

**To fix or build first** (before the first strangler wave can prove parity):
6. **The live data-loss and money defects** of §3's H list, or an explicit decision to leave them to 2.0 (R1-Q7).
7. **A round-trip spec** over the six fixtures: `deserialize(serialize(doc))` deep-equals `doc`, including wall
   extras, `LH`, layers and state (R1 §5 parity check 2). Without it no wave can show it lost nothing.
8. **An engine golden** (R3-Q3 A): today the engine's parity rests on a client-data-gated spec.
9. **A migration for engine output already saved in the mixed shape** (Q-R2-6), so 2.0 can read today's files without
   inheriting MP-1.
10. **Readers that refuse unknown formats** (T8): the 2.0 document and the run record need a refusing reader from day one.

## 6. What P4 must answer, ranked

All 45 family questions are merged into eleven decisions plus one hotfix decision. Each line names the recommended
direction the reviews agree on and the questions it subsumes.

0. **(Before P4) The 1.x hotfix pack.** Fix the H list of §3 now, each with a spec; migrate mixed-shape engine output on
   load; gate phone control on pairing; hide the two dead QR codes. *Subsumes R1-Q7, Q-R2-6, R6-Q6, R6-Q7.*
1. **The geometry ↔ topology link.** Explicit, id'd link records are the only attachment; geometry owns positions,
   topology owns connections in its own collection; ends are references; one move function propagates or reports.
   *Subsumes R1-Q1, Q-R2-2, Q-R2-4, R5-Q2.*
2. **One document for geometry.** Walls, rooms, slabs, roofs and an id'd levels list inside the document; facts carried
   by layer roles move onto records. *Subsumes R1-Q2, R1-Q5, R7-Q2.*
3. **The geometric authority and anchors.** Rooms or walls as the authority; marks and notes anchored by id to a room
   face or wall. *Subsumes Q-R2-1, R5-Q3.*
4. **One circuit model and switch control.** `data.circuits` is the record; section entries and `req` are derived; `ctl`
   is the fact and `swMap` is derived. *Subsumes R1-Q3, R4-Q3, R4-Q4.*
5. **Device identity, taxonomy and refs.** One identity key (code + variant), one versioned taxonomy file the Inventory
   reads, classic plans migrated, roles stored on the device, refs issued once. *Subsumes R4-Q1, R4-Q2, R4-Q5, R4-Q6,
   R4-Q7.*
6. **Undo = command log = run log.** One `{do, undo, label, actor}` log for user edits and autowork; side-effect writes
   become named steps; the editor session is an undoable group with its own draft autosave; editors get autowork.
   *Subsumes R1-Q6, Q-R2-5, R5-Q4, R5-Q5, R5-Q6.*
7. **One command surface.** Verbs declare arguments; pointer tools become verbs with model coordinates; confirms become
   data on the verb; one generated menu model; one written device protocol. *Subsumes R6-Q1, R6-Q2, R6-Q3, R6-Q4,
   R6-Q5.*
8. **The wiring engine in 2.0.** Strangle or rebuild the three passes behind one versioned pass contract; where the trunk
   is chosen; one `vrg-wiring-run` record and export; the engine golden; whether the szobadoboz is the service-point
   box; the cinema as a constraint profile of the one engine. *Subsumes R3-Q1, R3-Q3, R3-Q4, R3-Q5, R3-Q6, Q-R2-3,
   R7-Q1.* (Q-R2-3 and R3-Q4 name the format `vrg-wire-run` and `vrg-wiring-run`: pick one.)
9. **Viewports.** The first P-2 views render from the view core (`viewRender(def)`) and the lifted editor builders, with
   the camera passed in. *Subsumes R5-Q1.*
10. **Imports and client-facing output.** Refuse unknown sketch versions; keep the phone solver's report on the
    project; the client preview shows only the finished work. *Subsumes R7-Q3, R7-Q4, R7-Q6.*
11. **Scope of the core.** Retire the legacy cable tool; BRIDGE-only features (traces, portal graph, cinema) become
    extensions; job-specific CLI code leaves the bundled engine. *Subsumes R1-Q4, R7-Q5, R3-Q2.*

## 7. The dig

D1 is **outstanding: waiting for home** (`D1-account-b-dig.md`). The travel laptop has no
`H:\VRG\Full\home\claude-account-b`, so nothing was searched, found or ruled out.

What it could change:
- **P4 item 8 (the engine).** If account B's transcripts or worktrees (2026-10-18 … 2026-11-25) hold a three-pass or
  PCB-router design, it is input to R3-Q1 (strangle or rebuild), R3-Q5 (trunk order) and R3-Q4 (the export). Per the
  ruling it is a rebuild either way, so it informs the design and does not restore code.
- **R6-F6, the lost QR fix.** The good `05f-qr.js` predates git and "only older copies on the H: machine could still hold
  it" (R6-F6). The dig's worktree search could recover it, which would turn hotfix item R6-F6 into a restore.
- **README §2a.** The verdict "no design or code in this account or in git" covers account A and git only. The dig can
  confirm it or overturn it.
- **It cannot change the findings.** All 171 are against the code at `60b65b5b`, which the dig does not touch.

To finish it, on the home desktop: `GO PLANNER2 NIGHT`; its first unfinished stage is N8, which replaces D1 and then
refreshes this section.
