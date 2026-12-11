# P4: the Planner 2.0 core design (draft)

> **Draft, provisional on the night batch (`night/DECISIONS-BATCH.md`). Every open question is assumed A.** That covers
> every family question R1–R7 §7, the eleven merged decisions of `review/SYNTHESIS.md` §6, and the new P4-Q1…P4-Q8 in
> §6 below. If the Founder answers one of them otherwise, the sections that cite it are reopened.

*2026-12-10 · night run, stage N11 · code examined at `60b65b5b` · sources: `README.md` §0–§8, `review/SYNTHESIS.md`,
the seven reviews R1–R7 and their red teams, `docs/topology/02_ENGINE_GAPS.md` (G1–G8), `docs/mcp/DECISIONS.md` (Q-03,
Q-04, Q-05, Q-07, Q-19) and `GO-ROUTE.md` §0.5. This is a design, not a build pack. No code was changed for it.*

How to read the citations: `R<n>-F<k>` is a finding, `RT<n>-<k>` a red-team line, `R1-Q3` / `Q-R2-2` / `R4-Q1` a family
question (numbering as in SYNTHESIS §0), `S§6.4` the synthesis's merged decision 4, `#n` a live defect of SYNTHESIS §3.

**The design in five sentences.**
1. One document holds two models: **geometry** (where things are) and **topology** (what connects to what). Each fact
   lives in exactly one of them, and **derived** facts are computed, never stored as the truth (§1).
2. Topology refers to geometry only through ids, in typed **link records** and declared **anchors**, and one reference
   table says what happens to every reference when its target moves or goes (§1.3–§1.4).
3. The work runs as ten **steps** with one contract: each reads named collections, writes named collections, has a
   viewport, and has an autowork that produces a run log before it changes anything (§2).
4. **Undo, the command journal and the run log are one entry shape**: a user edit and an automatic step are journaled,
   undone and played back the same way (§3).
5. Every caller (mouse, keyboard, palette, phone, console board, MCP) drives the same **verbs** through one `exec`, with
   typed arguments, a target, a confirm token instead of `confirm()`, and a result (§4).

---

## 1. P-1: the dual model

### 1.1 The split

| side | what it holds | owner rule |
|---|---|---|
| **Geometry (G)** | levels, walls, rooms, openings, slabs, roofs, **devices' placed positions** (and kind), objects, **pathways as drawn routes**, marks, notes, measures, traces, the survey record | G owns every coordinate. Nothing in T stores a coordinate. |
| **Topology (T)** | node facets of devices (hub role, departure, leader…), **links** (feed = the betáp-fa, control, meet, member, board, serve, reach, tap), **circuits**, **conduits**, **containers/boxes** (their network role), **cable runs**, cinemas, needs, the rule tables | T owns every connection. Nothing in G stores a connection. |
| **Derived (D)** | switch type and gang, box size, circuit room scope, glued-vertex positions, conduit lengths, fill, the BOM, run products, `faceBack` | Computed from G + T. May be cached **with a basis** (a `sig`); never an authority. |
| **Session (S)** | view, tool, selection (by id), journal, editor draft, machine preferences | Never in the project file. |

Why: SYNTHESIS T1 (geometry outside the document), T2 (one fact in two places), T3 (no explicit link), and the blockers
R1-F1, R1-F2, R2-F1. The decisions: R1-Q1 A, R1-Q2 A, Q-R2-2 A, R5-Q2 A (S§6.1, S§6.2).

Three rules make the split checkable:

- **R-own.** A collection has one owner. The registry (§1.5) declares it, and a test fails if a verb of one side writes a
  collection of the other (P-1 check: "no fact is stored on both sides").
- **R-ref.** A cross-side reference is an id inside a `Ref` (§1.3). Coordinate coincidence is never a link: the
  `anchorNode(graph,dv.x,dv.y)` matching and the auto-clip tolerance scan of R1-F2 go (R1-Q1 A).
- **R-derive.** A value that can be computed from G + T is not stored. Where a user deliberately overrides one (a
  hand-set switch type, a box size), the override is stored as an explicit `override` field, never as the value itself
  plus a flag nobody sets (R2-F5, `typeFix`; #13).

### 1.2 Every collection and its 2.0 owner

From the ownership map (SYNTHESIS §4), with the 2.0 location. Ids keep their existing prefix; new prefixes are marked
*new*. Ids are opaque: an old id is never re-issued or renamed, prefixes only matter for new ids.

| today | 2.0 location | owner | notes and citations |
|---|---|---|---|
| `WALLS[l]` (global) | `geometry.walls` (W) | G | `src:'room'` (made by the walls step) or `src:'hand'`; the whole record saved, not the `wr`/`rectArr` whitelist (R1-F6, #2). Ids kept by the overlap rule of `wfwApply` (`08d:127-133`) |
| `ROOMSB[l]` (Y) + `data.floors` (F) | `geometry.rooms` | G | **one** room collection (R1-Q2 A); both id prefixes stay valid; the room outline is the authority (Q-R2-1 A, R3-F3) |
| `SLAB`/`SLABS` | `geometry.slabs` + `levels[].slab` | G | R7 §2, R1-F7 |
| `ROOFS[l]` + `data.roofs` | `geometry.roofs` (R) | G | one roof collection (R1-F1, RT1-8) |
| `LH`, `DROPC`, `GAP`, `ORD`, `B.heights` | `geometry.levels` (L, *new*) | G | an ordered, id'd list of any length (R1-Q5 A); fixes the lost storey height at the root (R1-F7, #3) |
| `GUIDES` | `settings.guides` | doc settings | R6-F14 |
| `data.openings` (B) | `geometry.openings` | G | anchored to the host wall (`at:{wall,u}`), not found by proximity (`opnHost`, R1-F4, R2-F27) |
| `data.devices` (D): position, kind, `h`, `layer` | `geometry.devices` | G | `code`+`var` identity (R4-Q1 A), `ref` issued once (R4-Q7 A), role stored on the device (R4-Q6 A), `ex` explicit (R7-Q2 A, RT7-1) |
| device fields `up`, `ctl`, `meet`, `feedEp`/`feeds`, `serves`, `host`, `up.via` | `topology.links` (Q, *new*) | T | typed link records (Q-R2-2 A; full list of fields after RT2-9) |
| device fields `lead`, `sub`, `subKind`, `rbxSw`, `swHead`, `grp`, `up.fix` | `topology.nodes` (keyed by the device id) | T | node facets; `up.fix` becomes the link's `fix` |
| device `slot` | `geometry.devices[].at` (anchor) | G | a slot is a position rule, so the device follows every kind of opening (R2-F4, R2-F26, #37) |
| `swMap` | D (terminals from switch type + control links) | D | R4-Q4 A, R4-F2 |
| `swType`, `gang`, `jbSize`, `c.rooms`, `faceBack` | D, plus `override` where hand-set | D | R2-F5, R5-F7 |
| `ref` | stored on the device | G | issued once from a forward counter per prefix (R4-Q7 A, R4-F20, R4-F21; #29) |
| `dev.links` (device ↔ path node glue) | glued route vertex `at:{dev}` (anchor) | G | the vertex references the device and derives its position (R5-Q2 A, R5-F6); a non-glued link becomes a `tap` link |
| `data.paths` (P): nodes | `geometry.routes` (P) | G | the drawn course: vertices `{id, x, y, z}` or `{id, at:{dev}}` |
| `data.paths`: sections (build, type, Ø) | `topology.conduits` (U, *new*) | T | a conduit is *of* a route span: `course:{route, from, to}` |
| `sec.circuit` / `sec.circuits[]` / `sec.cables` (hand wiring) | `topology.cableRuns` (V, *new*) | T | one shape, circuit ids only (R1-Q3 A, R2-F14, R2-F22; #4, #5) |
| `gen:'bl'` paths and boxes, `BL_LAST`, `BL_DROPS` | `derived.autoruns` (S, *new*): `vrg-run-log` records | D | Q-R2-3 A, R3-Q4 A; accepting a run turns chosen products into ordinary G + T records |
| `BL_OPT` | the run's `opts` | S → recorded in the run | R3-F11 |
| `data.circuits` (A) | `topology.circuits` | T | the only circuit record (R1-Q3 A, R4-Q3 A); members and board are links |
| device `req` | migrated into `topology.circuits` | T | R4-F1; afterwards the schedule is D from circuits |
| `data.runs` (H) + `sec.cont` | products of the conduits step's run | D | basis-checked; layer-aware clear (R7-F9, #17) |
| `data.marks` (J) | `geometry.marks` | G | anchored to a room face `at:{room, edge, t0, t1}` instead of wall id + `u` (Q-R2-1 A) |
| `cline` reach lines | `topology.links` kind `reach`, course as a route | T | ends are refs (Q-R2-4 A, R2-F3) |
| `data.traces` (T) | `geometry.traces` (extension) | G | R7-Q5 A |
| `data.notes` (N), `data.measures` (M), `wallNotes` | `geometry.notes`, `geometry.measures` | G | wall notes fold into notes with `at:{wall}` or `at:{room}` (R5-Q3 A, R1-F26, #31); measures get persistent ids (R1-F8). This also ends the `W` prefix clash between `wallNotes` and walls |
| `noteHide`, `state.circHidden`, `state.circHi` | session, keyed by id | S | R1-F3, R1-F26 |
| `data.objects` (O) | `geometry.objects` | G | lamp bodies and board cabinets are D from their device (R4-F8, R6-F13, #33) |
| `data.cables` (C, legacy) | `legacy.cables`, read-only | — | migrated into routes where possible, the rest reported (R1-Q4 A) |
| `data.stdHeights` (K), `data.eloPresets` (E) | `topology.rules` | T rules | read by autowork; applied through the anchor layer so glued vertices follow (RT1-6) |
| `layers`, `stacks` | `groups.layers`, `groups.stacks` | grouping | ids from `seq`, not `Date.now()` (R7-F3); facts moved to records (R7-Q2 A, R7-F2, #16) |
| `L.cinema` | `topology.cinemas` | T | its own id; cinema devices keyed by cinema id, not layer id (RT7-5) |
| room `needs`, `rm.req` | `topology.needs` keyed by room id | T | off the room record, with undo (R4-F10, R7-F16) |
| `B.survey` | `geometry.survey` | G | with the solver report kept (R7-Q4 A) |
| `state` document part (price, title, waste, chase, box depth, plenum) | `settings` | doc settings | R1-F20 |
| `state` view and tool part, `kbdLayout` | session / machine-local | S | R6-F26, #44 |
| `selected`, `selMulti`, `WV`/`PV`, `E.base` | session, handles `{t, id}` | S | R1-F11, R6-F22, #26 |
| `data.seq`, `IDPRE`, `UKEYS` | the registry (§1.5) | core | R1-F5 |

### 1.3 The link records and the anchors

Two structures, one reference grammar. Every reference in the document is a `Ref`:

```
Ref = {dev:"D7"}                                   a device (in T: the topology node of that device)
    | {opening:"B3", face?:"in"|"out", k?:1}       an opening, optionally one of its slots
    | {room:"F4", edge?:2, t?:0.35}                a room, optionally a point on one of its edges (0..1)
    | {wall:"W7", u?:1200}                         a wall, optionally a distance along it (mm)
    | {route:"P3", v?:"n12"}                       a drawn route, optionally one vertex
    | {conduit:"U5"} | {circuit:"A2"} | {level:"L1"} | {cinema:"…"}
```

**A link record** (T, collection `topology.links`, prefix Q) is one typed relation:

```json
{ "id": "Q14", "kind": "feed", "from": {"dev": "D31"}, "to": {"dev": "D7"},
  "via": [{"route": "P9"}], "fix": true, "by": "user" }
```

- `from` / `to` are `Ref`s. `via` (optional) lists drawn routes the relation must follow (today `up.via`, R2 §2).
- `fix: true` = the user set or confirmed it, and autowork must keep it (today `up.fix`, `08od:108`).
- `by` = `"user"`, `"migrate"`, or the run that proposed it (`"run:S41"`), so every link has a provenance (P-3).

| kind | from → to | replaces | rule |
|---|---|---|---|
| `feed` | child device → parent device or opening (portal) | `up.id`, `up.room` (as `to:{room}` scope in `via`), `feedEp`/`feeds` | one feed per child, no loops, same level (`08od:43-54`); this is the betáp-fa |
| `control` | switch → lamp | `ctl` | the fact; terminals and switch type are D (R4-Q4 A) |
| `meet` | lamp → box | `meet` | |
| `member` | device → circuit | `c.members` | a device in two circuits is an issue (`plan.js:817`) |
| `board` | circuit → board device | `c.board` | |
| `serve` | RBX / hub device → room | `rbx.serves` | |
| `reach` | device → device, opening slot or wall point, `via` its drawn route | `cline` (`08m`) | ends re-attach when they move (Q-R2-4 A) |
| `tap` | device → route vertex | a non-glued `dev.links` entry | a device on a conduit node without positional glue |

**An anchor** (G, field `at` on the anchored record) is a position rule: the record has no stored coordinate for what the
anchor fixes, and its position is derived.

| record | `at` | replaces |
|---|---|---|
| route vertex (glued) | `{dev}` | the copied `x,y,h` on the node plus `wvPushLinkedNodes`/`wvPullLinkedDev` (R5-F6, `06-wall-editor.js:615-620`) |
| device in a door/window slot | `{opening, face, k}` | `d.slot` plus copied `x,y` (R2-F4) |
| device on a room face | `{room, edge, t}` (+ its own `h`) | free `x,y` matched to a wall by proximity |
| opening | `{wall, u}` | `opnHost` proximity (`04-render.js:767`) |
| mark | `{room, edge, t0, t1}` | wall id + `u` (`08h:23`) |
| note | `{wall}` or `{room}` | coordinate keys `wallKey`/`planeKey` (R5-F8) |

Why two structures and not one: an anchor is 1:1 and moves a position (G inside G), a link is many-to-many and moves
nothing (T to G or T). Keeping them apart is what makes R-own checkable. Fields that say what a T record *is of* stay
fields (`conduit.course`, `cableRun.circuit`, `node.id` = the device id), because they cannot exist without their target.
Every one of them, every link end and every anchor is declared in **one reference table** (R4 seam 3):

```
REFS = [ {coll:'topology.links', field:'from',  target:'*', onGone:'drop+report', onCopy:'drop'},
         {coll:'topology.links', field:'to',    target:'*', onGone:'drop+report', onCopy:'drop'},
         {coll:'geometry.routes', field:'vertices[].at', target:'devices', onGone:'free+report', onCopy:'keep-if-copied'},
         {coll:'geometry.devices', field:'at', target:'openings|rooms', onGone:'free+report', onCopy:'keep'},
         {coll:'topology.conduits', field:'course.route', target:'routes', onGone:'drop+report', onCopy:'re-point'},
         {coll:'topology.cableRuns', field:'circuit', target:'circuits', onGone:'stale+report', onCopy:'drop'}, … ]
```

One prune, one validator and one copy rule read it, so a delete can no longer leave `ctl`, `meet`, `members`, `up` or
`cline.to` dangling (R1-F4, R2 §2 "Dangling references", #32), and a copy no longer duplicates `ref`, `ctl`, `req`,
`serves` or `genId` (R4-F21, #15). RT2-10's correction stands: today's references are mostly ids already; what 2.0 adds is
that they are **declared, typed and pruned in one place**, and that coordinate coincidence stops being one of them.

### 1.4 Consistency between the two sides

Every cross-side change goes through two functions of the link layer, `moveRecord(ref, to)` and `removeRecord(ref)`,
which replace the three disagreeing follow rules (R1-F2, RT1-5, RT1-6). Their result lists what they **propagated** and
what they **reported**; nothing is dropped silently (P-5). Reported items become issues `{sev, code, refs[], msg}` on the
P-5 report surface (the pure `validate`, R1 §4).

| change | propagated (inside the same command, journaled as its children) | reported (issue code; never silent) |
|---|---|---|
| device moved on its level | glued route vertices follow; slot / face anchors re-solved; conduit lengths and fill (D) recomputed | `topo.room-changed` if the device now lies in another room and a `serve`/`member` scope depends on it; every dependent run becomes stale (`run.stale`) |
| device moved to another level | glued vertices freed at their last position | refused with `feed.cross-level` unless `detach:true`, which drops the feed/meet links and lists them |
| device deleted | node facet removed; its links removed | `feed.orphan` for each child left without a parent, `circuit.member-removed`, `control.lost`, `geo.vertex-freed` (the vertex keeps its last coordinate), `run.stale` |
| device kind changed | role facets checked against the taxonomy | `link.kind-invalid` for each link the new kind cannot carry; the link is kept and the engine adapter skips it with a trace entry |
| device copied | new id, new `ref`, anchors kept | links dropped per the reference table and listed (R4-F21) |
| opening moved / deleted | slot devices follow / are freed | `slot.freed`, `feed.orphan` for portal feeds (#32) |
| wall moved / deleted | openings follow along `u` / are freed; wall notes follow | `opening.orphan`, `note.orphan` (R2-F27, R1-F26) |
| room reshaped | face anchors re-solved by edge and `t`; marks follow; routing faces (D) recomputed | `anchor.edge-gone` when an edge disappears (anchor kept at its last point); `run.stale` |
| room deleted | — | `serve.orphan`, `needs.orphan`, `mark.orphan` |
| level height changed | devices keep `h` above their floor; risers (D) recomputed | `run.stale` |
| circuit deleted | its `member`/`board` links removed | `cableRun.stale` for each cable run of it |
| conduit deleted | the route stays (a drawn route without a conduit is a pathway intent) | `cableRun.stale` for each run through it |
| any G or T input of a run changed | the run's `sig` no longer matches; viewports draw it as stale | `run.stale`; quantities flag what they read from it (P4-Q5) |

**T never writes G.** Where autowork needs geometry (a new box, a drawn route, a reseated switch), it proposes it in its
run log and the accept step creates it through ordinary G verbs (`device.place`, `route.draw`). Today's hidden writes,
`lswReseat`, `lswRetypeAll`, `jbResize` and the `upFill` loop, become named autowork steps (Q-R2-5 A, R2-F9).

The **staleness basis** of a run is a `sig` over every G and T input it read, including drawn via routes' vertices
(R2-F24, #18), and its error gate checks every run, not the first (R2-F25, #38).

### 1.5 The document: `.vplan.json` 2.0

```json
{
  "format": "varler-planner",
  "version": 2,
  "name": "…",
  "saved": "2026-12-10T00:00:00Z",
  "doc": {
    "seq": 812,
    "settings": { "title": "…", "price": {}, "waste": 0.1, "chase": {}, "boxDepth": 0, "plenum": 0, "guides": [] },
    "geometry": {
      "levels": [], "walls": [], "rooms": [], "openings": [], "slabs": [], "roofs": [],
      "routes": [], "devices": [], "objects": [], "marks": [], "notes": [], "measures": [],
      "traces": [], "survey": null
    },
    "topology": {
      "nodes": [], "links": [], "circuits": [], "conduits": [], "cableRuns": [],
      "cinemas": [], "needs": [], "rules": { "stdHeights": [], "eloPresets": [] }
    },
    "groups": { "layers": [], "stacks": [] },
    "derived": { "autoruns": [] },
    "legacy": { "cables": [] }
  }
}
```

- One **registry** declares every collection once: `{key, path, prefix, owner:'G'|'T'|'D'|'group', shape, refs}`. Ids,
  undo, save, load, clear and migration all iterate it, so a new collection can no longer be missing from `UKEYS` or
  `IDPRE` (R1-F5, R1 §4 "one collection registry").
- `derived.autoruns` keeps **the newest run per step** (and the accepted run, if older). It is a cache with a basis: a
  reader may drop it and re-run.
- The **reader refuses** a `format` other than `varler-planner` and a `version` above 2, with a message naming both (P-6,
  T8, R6-F11). It accepts version 1 through the migration below. The autosave in `localStorage` is the same document
  plus a `session` block (view, tool, selection ids, the open editor group as a draft: R5-Q6 A).
- Every load goes through **one gateway** `readFile(o)` (R7 seam 2): dispatch on `format`/`kind`, refuse unknown versions
  (a `vrg-sketch` package included, R7-Q3 A), migrate, validate into a scratch document, and only then replace the
  workspace and write the project list entry (R7-F6, RT7-12, #36). Loading resets the active layer, stack and stage
  (R7-F20, #35).
- When the file shape changes during the strangler is P4-Q7 (A: staged).

### 1.6 Migration from schema 2 (file version 1)

One numbered chain over the **whole** document, replacing the "runs on every load" steps (R1 §4 `migrate()`). The 1.x
steps v0 → v1 → v2 (`01-schema.js:106-142`) run first, unchanged; then step **v2 → doc 2**:

| from | to | refused or reported |
|---|---|---|
| `building` (`B`): walls, rooms, roofs, slabs, heights | `geometry.*`, `levels` from `ORD`/`LH`/`DROPC`/`SLABS` | a building that is the example `HOUSE`/`GARAGE` by reference is copied, never shared (R1-F25, #8) |
| `data.floors` + `ROOMSB` | `geometry.rooms` | two rooms with the same number on one level: `room.dup-number`, both kept (R3-F15, #7) |
| walls with any extra field | kept whole | — |
| `dev.links` glue / non-glue | vertex `at:{dev}` / `tap` link | a glued node more than 10 mm from its device: `migrate.glue-moved` (the device position wins, R5-Q2 A) |
| the ~24 topology fields on devices and circuits (R2 §2 list, RT2-9) | `topology.links` + `topology.nodes` | a reference to a missing record: `migrate.dangling`, link not created, listed |
| `swType`, `gang`, `jbSize` | dropped (D) | a stored value that differs from the derived one becomes `override` and is listed (`migrate.override-kept`) |
| `swMap` | dropped (D) | a map that contradicts `ctl`: `migrate.swmap-conflict` (R4-F2) |
| `D.req` groups | `topology.circuits` | a group with no resolvable member: listed |
| hand `sec.circuit(s)` (num\|name strings or `{dev}`) | `topology.cableRuns` with circuit ids | an unresolvable name: listed |
| engine output in the mixed shape: `gen:'bl'`, or `circuits` holding strings, or `leg`/`kind` on a section (the CLI files, R2-F23) | one `derived.autoruns` record per level with `status:'accepted-legacy'`, its pipes and boxes as accepted G + T records | the count is reported; never counted twice (Q-R2-6 A, #4, #10) |
| `data.runs` (H), `sec.cont` | dropped (D, recomputed by the conduits step) | — |
| wall notes, `noteHide` keyed by coordinates | `notes` with `at:{wall}`, session hide set by id | a note no wall matches within 50 mm: `note.orphan`, kept as a plan note (R5-Q3 A) |
| marks on wall id + `u` | `at:{room, edge, t0, t1}` | a mark on a wall with no room face: kept on the wall, `mark.wall-only` |
| `layers`/`stacks` with `Date.now()` ids | `groups.*`, ids re-issued from `seq` with an alias map | — |
| role facts: absence of `d.ex` on an `exist` layer, `cableOnly`, `L.cinema` | explicit `ex:'keep'`, record flags, `topology.cinemas` | (RT7-1, RT7-2, RT7-5) |
| `state` | `settings` (document part only) | view, tool and `kbdLayout` are not read from a file (R6-F26) |
| `data.cables` | `legacy.cables` (read-only) + routes where convertible | the unconverted count is reported (R1-Q4 A) |
| duplicate ids | `repairDupIds` as today | reported as today (`spec-14`, `spec-31`) |
| unknown top-level keys | kept in `legacy.unknown` | `migrate.unknown-key` |

The load report is shown once and kept on the project (like `B.survey`'s report), so a fallback is never silent (P-5).

---

## 2. P-2: the step pipeline

### 2.1 The steps

Ten steps, from survey to drawing. **One deviation from the brief's order:** wiring comes **before** conduits &
containers, as in README §1 (P-2) and as the engine requires: pipe packing caps the circuits per pipe from the cables on
each edge (`nMaxOf`/`pack()`, `plan.js:353-376`, RT3-6), and the trunk choice needs the room runs' service points (R3-F2,
R3-Q5 A). The user's *intent* for boxes (preferred and mandatory departure points, G4) is entered earlier, in the
topology step, so nothing the user decides waits for wiring. P4-Q2 asks the Founder to confirm this.

| # | step | reads | writes | viewport (headless window now) | autowork (1.x source) |
|---|---|---|---|---|---|
| 1 | **sketch** (felmérés) | a `vrg-sketch` package, or the user's room pen | `geometry.rooms`, `openings`, `levels`, `survey` | survey sheet: outlines, measured and inferred sizes, the solver report as open items | the import gateway plus the phone solver; the room pen's lock/split/shared-edge (`08c:40-140`) as the manual editor (R7-Q3 A, R7-Q4 A) |
| 2 | **walls** | rooms, levels | `geometry.walls` (`src:'room'`), opening anchors re-solved | plan, walls only, with the generated/hand distinction | `wfwPlan` (`08d:61-123`), already a dry run; ids kept by overlap; dependants propagated (R2-F2) |
| 3 | **rooms** | rooms, walls | room kind, name, number, ceiling, `topology.needs` | room sheet per level | kind suggestion (`08f`), numbering, needs from the room kind (`05t`) |
| 4 | **endpoints** | rooms, needs, openings, `rules.stdHeights`, the taxonomy | `geometry.devices` + anchors | plan endpoints view + wall elevation and plane views (the surface editors) | needs → endpoints (`05t`), heights `stdPick`/`stdH` (`08j:87,109`), door slots (`08g`), switch placement `lswSuggest` (`08l:85`), `applyAutoClip` (`05k`); the surface editors' autowork (R5-Q5 A) |
| 5 | **topology** | devices, rooms, openings | `topology.nodes`, `links`, `circuits`, `cinemas` | the Topology View (TV0–TV10): the betáp-fa, circuits, control | circuits `elpSuggest` (`08oa:48`), the feed tree `upSuggest`/`upCheck` (`08od:63,117`), control from `lswType` (`08l:64`), meet `jbMeet`/`jbServicePoints` (`08n:45-58`), leaders (`08oe`), alosztó (`08oc`); box roles and departures (G1, G4) |
| 6 | **pathway** (pass 1) | rooms, walls, openings, marks, drawn via routes, feed links | run products: the candidate face graph, service points | plan with faces, bans, preferences, service points | the graph block `plan.js:56-91` lifted whole (R3 seam 1), `rwlAllowed` (`08h:22`), `wlnNet` (`08ia:33`) |
| 7 | **wiring** (pass 2) | pathway products, circuits, links | run products: legs per circuit, the trunk | per-circuit legs, played back in commit order (TV11, G7) | `plan.js:93-310`, ending with `routeChannels` (R3 seam 4, R3-Q5 A); later the PCB-style router under the same contract (G8, R3-Q1 A) |
| 8 | **conduits & containers** (pass 3) | wiring products, conduit and box rules, node facets | run products: boxes keyed by node and circuit set, pipes, sizes, fill; on accept: G devices and routes, T conduits and cable runs | conduit plan + fill table | `leg()`/`mk()` with the riser and prepared-route bypasses folded in (R3 seam 3), `pack()`, `05w` fill, `05x` cabinet; the szobadoboz is the service-point box (R3-Q6 A, R3-F14) |
| 9 | **quantities** | accepted T records, the current runs' products, devices by taxonomy code | D: the BOM and the takeoff | BOM table and takeoff | one quantity step: `computeBOM` merged with the fill report (R4 §4), `takeoff.js` versioned (R3-F7) |
| 10 | **sheets** | everything, view defs | files | sheet preview | `viewRender` sheets (`06c`), export (`06d`), labels, the client preview (`05y`) showing only the finished work (R7-Q6 A), the CLI emitters as headless renderers (R3 §4) |

**One source per circuit for quantities.** For each circuit, the quantity step reads either its accepted cable runs (T)
or, if none, the current run's products, never both. A run product for a circuit with accepted runs is listed as
superseded. This is the structural end of MP-1 (R2-F14 = R4-F19, #4). Every BOM row carries its source (`accepted`,
`run:S41`, `stale-run:S38`).

### 2.2 The step contract

```js
defineStep({
  id: 'wiring',                       // stable; also the run log's `step`
  after: ['pathway', 'topology'],     // a DAG, not a fixed line
  reads:  ['topology.circuits', 'topology.links', 'run:pathway'],   // registry paths; the sig covers exactly these
  writes: ['derived.autoruns'],       // only these; accept() writes through verbs (§4)
  ready(doc)        -> Issue[],       // what is missing; replaces the PH_LIST checks (08k), which mis-count (R2-F28, #9)
  sig(doc)          -> string,        // basis hash over `reads` (R2-F24)
  *run(doc, opts)   -> yields Entry,  // a generator: one entry per decision (§3); returns the products
  accept(run, pick) -> VerbCall[],    // what "Felrajzolás" does: chosen products → ordinary G + T records
  view(doc, run, at)-> ViewDef        // the viewport, for viewRender(def); `at` = the scrub position
});
```

- **Inputs** are named registry paths, so the step can be run headless (CLI, test, MCP) on any document and its `sig`
  is honest.
- **Outputs** are only the run record. A step never mutates the model while it runs; `accept` turns its products into
  verb calls, journaled as one group (§3.3). This generalises `wrfPlan`'s dry-run shape (R1 §4) and `wfwPlan`'s table
  (R2 §4).
- **Run** is a generator, so it can be stopped between entries and every entry is visible as it happens (P-3, §3).
- **Render** is a view def for the view core `viewRender(def)` (`06c-view-core.js:80`), with the camera in the def, not
  in `state` (R5-Q1 A, R5 seam 1, R1 seam 3, R1-F12). The lifted elevation and plane builders (`wallElevationData`,
  `planeViewData`, R5 seam 2) serve steps 4 and 8.

**Viewports.** Now: each step's view def opens in its own window of the same Planner file (`varler_planner.html#view=wiring`)
or renders to an SVG file through a Node tool over the same def, the CLI emitters' role today (R3 §4). Later: the same
defs mounted as panels of the console board; the CYD feed (`07e`) is its prototype and reads the same state (R6 §4,
R6-F19). Which "now" is P4-Q6.

---

## 3. P-3: autowork and the run log

### 3.1 The format

One format for every step's autowork trail. It is also the wiring export that R3-Q4, Q-R2-3 and MCP Q-19 each named
differently (`vrg-wiring-run`, `vrg-wire-run`, `vrg-wiring-passes`): those three names are folded into this one before
any of them is written (SYNTHESIS §6.8 "pick one"; P4-Q1).

A run record:

| field | meaning |
|---|---|
| `format`, `version` | `"vrg-run-log"`, `1`; a reader refuses others (P-6) |
| `id` | run id (prefix S), from the document `seq` |
| `step` | the step id (§2.1); a wiring export is the records of `pathway`, `wiring`, `conduits` |
| `engine` | `{name, version}` of the producer, so a second router (G8) is told apart |
| `basis` | `{sig, inputs:[run ids it read]}` |
| `opts` | the run configuration (`BL_OPT` today, R3-F11) |
| `actor` | `{kind:'auto', by:'user'|'agent', via:'local'|'phone'|'mcp'|'console'}` |
| `status` | `running` · `done` · `stopped` · `failed` · `accepted` · `superseded` · `accepted-legacy` |
| `entries[]` | the trail, in commit order (below) |
| `products` | what the step proposes, keyed by **stable** ids (node + circuit set, not position: R3-F4) |
| `issues[]` | P-5 issues found during the run, each with a location `{room, at}` (R3 §4 `pathReport`) |
| `accepted` | `{journal, picks}` once accepted |

An **entry** (the record per action):

| field | meaning |
|---|---|
| `i` | position in the run |
| `k` | `trace` (a decision: no model change) · `pin` (a user override) · `act` (a verb call, only at accept) · `phase` (a boundary, e.g. a pass) · `issue` |
| `what` | e.g. `sp.choose`, `tree.reject`, `route.commit`, `box.make`, `pipe.pack`, `wall.make` |
| `refs[]` | the `Ref`s it concerns |
| `why` | the reason code and numbers (cost, rule) that made the choice: the "why" the suggesters compute and `upFill` throws away today (R2-F8) |
| `add` / `del` | product ids this entry adds or removes, so a viewport can fold the products up to any `i` |
| `verb`, `args`, `j` | for `act`: the verb, its arguments, the journal entry |

The trace points of the wiring engine are the ones R3 seam 2 names: where `P()` (`plan.js:88-91`) and `routeChannels`
(`plan.js:194-205`) commit a path (G7's `{pass, circ, kind, from, to, nodes, cost}`), plus the service-point choice in
`nearest()`/`fromTree()`/`reach()` (`plan.js:104-139`), the tree rejections (`treeBad`, `:117`), the chain-loop fallback
(`:142-143`) and the ceiling-lamp feed (`nearestSpFace`, `:713-717`), so "why a drop took its service point" is answered
(RT3-11). G8's rip-ups append as `{k:'trace', what:'rip', …}`.

### 3.2 Example

```json
{
  "format": "vrg-run-log",
  "version": 1,
  "id": "S41",
  "step": "wiring",
  "engine": { "name": "baseline", "version": "2.0-p2" },
  "basis": { "sig": "9f2c41aa", "inputs": ["S40"] },
  "opts": { "congest": 0.05 },
  "actor": { "kind": "auto", "by": "user", "via": "local" },
  "status": "done",
  "entries": [
    { "i": 0, "k": "phase", "what": "pass", "refs": [], "why": { "pass": "wiring" } },
    { "i": 1, "k": "trace", "what": "sp.choose", "refs": [{ "dev": "D31" }, { "dev": "D7" }],
      "why": { "rule": "tree", "cost": 4120 } },
    { "i": 2, "k": "trace", "what": "route.commit", "refs": [{ "circuit": "A3" }],
      "why": { "kind": "room", "cost": 3880 }, "add": ["leg:A3:g14-g22"] },
    { "i": 3, "k": "trace", "what": "route.commit", "refs": [{ "circuit": "A1" }, { "circuit": "A3" }],
      "why": { "kind": "feed", "cost": 9100, "congest": 2 }, "add": ["leg:A1+A3:g22-g40"] },
    { "i": 4, "k": "issue", "what": "unreached", "refs": [{ "dev": "D58" }],
      "why": { "code": "wiring.unreached", "room": "F6" } }
  ],
  "products": {
    "legs": [
      { "id": "leg:A3:g14-g22", "circuits": ["A3"], "nodes": ["g14", "g15", "g22"], "len": 3880 },
      { "id": "leg:A1+A3:g22-g40", "circuits": ["A1", "A3"], "nodes": ["g22", "g31", "g40"], "len": 9100 }
    ]
  },
  "issues": [ { "sev": "warn", "code": "wiring.unreached", "refs": [{ "dev": "D58" }], "room": "F6" } ]
}
```

### 3.3 Replay, scrub, stop, override, and undo

- **Replay** plays the entries in order in the step's viewport (TV11's playback, G7). It never touches the model: the
  viewport folds `add`/`del` up to the current `i`.
- **Scrub** is replay to any `i`, forwards or back; the same fold. Because a run does not mutate the model, scrubbing
  needs no undo and no snapshot.
- **Stop** ends the generator between two entries. The run is saved as `stopped` with the products so far. A step that
  declares `partial:true` (endpoints per room, walls per level) may accept a stopped run; the others may not.
- **Override** is an ordinary user edit at the point of the decision: pinning a service point writes a `feed` link with
  `fix:true`, forbidding a face writes a mark. It is journaled like any edit and recorded in the run as a `pin` entry.
  The step then re-runs from the start; the engine is deterministic, so the entries before the pin must come out
  identical, and a run-log diff proves it (the determinism property G7 asks for, now a parity check). What happens to the
  entries after the pin is P4-Q4.
- **Accept** ("Felrajzolás") turns the chosen products into verb calls, journaled as **one group** that names the run.
  The run's status becomes `accepted`.

**The command/run-log merge (SYNTHESIS §6.6, R1-Q6 A, Q-R2-5 A, R6-F15).** The undo journal and the run log share the
entry shape. The journal is the list of `act` entries for every verb executed, by any caller:

```json
{ "j": 118, "verb": "device.move", "args": { "id": "D7", "to": { "x": 4200, "y": 1800 } },
  "actor": { "kind": "user", "via": "local" }, "group": null,
  "patch": [ { "coll": "geometry.devices", "id": "D7", "before": { "x": 4100, "y": 1800 }, "after": { "x": 4200, "y": 1800 } } ],
  "result": { "ok": true, "reported": ["run.stale:S41"] } }
```

- **Undo** applies a patch's `before` images; redo its `after` images. The inverse is generic, so no verb writes undo
  code, and no step deep-clones the project (R1 §2: 18 unscoped `pushUndo()` calls, each a whole-project clone).
- **Groups.** An accepted run is one group; so is an **editor session** (R5-Q4 A): Mentés closes the group, Elvetés
  undoes it, and the autosave writes the committed document plus the open group as a draft (R5-Q6 A, R5-F18–F20,
  #21–#23). A side-effect write (reseat, retype, box size) becomes a child entry of the verb that caused it, with its
  own label (Q-R2-5 A).
- **Undoing an accept** undoes the group; the run record stays and goes back to `done`, so its trail is still there.
- **Where it lives.** Run records are saved in `derived.autoruns`. The journal lives in the session; whether it is also
  saved with the project is P4-Q3.

---

## 4. P-4: the command surface

### 4.1 One contract

Every capability is a **verb**. The 1.x registry shape `{id, label, group, icon, hint, alias, need, keys, when, run}`
(`05c:15`) is kept and extended (R6 §4, R6-Q1 A):

```js
verb({
  id: 'device.place', label: 'Végpont elhelyezése', group: 'endpoints', icon, keys, alias, hint,
  kind: 'plain' | 'tool' | 'dialog' | 'file' | 'step',
  risk: 'read' | 'view' | 'edit' | 'destructive' | 'file',      // for remote callers (§4.5)
  args: { code: {type:'code'}, var: {type:'string', opt:true},
          at: {type:'place'},                                   // a point, or an anchor Ref (§4.2)
          level: {type:'level', default:'current'} },
  target: { on: ['room', 'wall'], default: 'selection' },       // the QR engine's `on:[kinds]` (05f:189-212)
  when: ctx => true | { no: 'reason' },  need: 'Válassz szobát',
  confirm: (ctx, args) => null | { text },                      // data, never confirm() (§4.3)
  run: (ctx, args) => Result,                                   // writes only through the registry; returns patches
  emits: ['model.changed']
});
```

- **One executor.** `exec(id, args, {via, actor, confirm, dryRun})` beside `runAction` (`05c:38`, R6 seam 1). It builds
  the ctx, checks `when`, validates `args`, runs, journals and returns a result. `runAction` becomes `exec(...).ok` for
  the old callers.
- **The result:** `{ok, code, reason, changed:{created, updated, deleted: Ref[]}, reported: Issue[], j, preview?,
  confirm?, pick?}`. Codes are stable strings: `unknown-verb`, `disabled`, `bad-args`, `needs-confirm`,
  `confirm-stale`, `needs-pick`, `refused-remote`, `threw`. A crash is `threw`, never the same `false` as "disabled"
  (R6-F16).
- **Events**, on one bus: `model.changed {j, changed}`, `issues.changed`, `step.stale {step, run}`,
  `run.entry {run, i}`, `selection.changed`, `view.changed`. Every viewport, the phone, the CYD and the MCP subscribe to
  the same bus, and read the same `planState()` (R6 seam 6, R6-F19).
- **Properties** of a record are set through `prop.set {ref, field, value}` verbs per kind, which the shell inspector
  calls instead of closing over a record (R6-F24, #27).
- **Snapping belongs to the verb**, with a tolerance in model millimetres, not screen pixels divided by zoom (`snapWall`
  16/zoom, `pathSectionHit` 12/zoom, `devHitIdx` 14/zoom; RT6-16). The geometry services split into `snapAt(point,
  view)` plus a thin event wrapper (R1 seam 4).

### 4.2 Pointer tools for callers without a pointer (proposal for MCP Q-04)

Census: 110 of 317 actions start a pointer tool (README §3), because a tool today is a flag plus canvas handlers
(R6-F8). In 2.0 **a pointer tool is a verb plus a pointer adapter** (R6-Q2 A, R6 seam 4): the 1.x tool controller
(`05cb`, `TOOL_SUBS` `:28-47`) keeps its one-live-tool rule, and each tool's click handler shrinks to "compute the
arguments, call `exec`".

A caller without a pointer has three forms, in order of preference:

1. **Targets.** Name what the click would have hit, as a `Ref`: `device.place {code:'SOC', at:{room:'F4', edge:2,
   t:0.35}, h:300}`, `device.place {code:'SWI', at:{opening:'B3', face:'in', k:1}}`. The verb resolves the position by
   the same anchor rules as the model, so the result is stable when the room changes later.
2. **Coordinates.** Model millimetres: `{at:{x:4200, y:1800}, level:'L1', snap:{mm:50}}`. Multi-click tools take the
   whole gesture: `route.draw {points:[…], level}`, `mark.paint {room, edge, t0, t1, kind}`.
3. **A pick step.** For a caller with a user but without the canvas (the phone, the console board), the verb may answer
   `{ok:false, code:'needs-pick', pick:{token, want:'point'|'wall'|'device'|…, prompt, candidates?}}`. Whatever surface
   has a pointer answers with `exec('pick.answer', {token, at})`, and the original verb completes. The token expires on
   any model change.

**Proposed answer to MCP Q-04:** neither A (stop the tool) nor C (synthetic `plan.click` at screen pixels): pointer
verbs take forms 1 and 2 headless, and form 3 only for a remote surface with a user. No synthetic pointer events are
part of the contract (R6-Q2 A); `PLANNER_INPUT` stays as the live-tab driver of the gamepad only (R6 §4).

### 4.3 Confirmations (proposal for MCP Q-05)

No `confirm()` and no `prompt()` (14 + 6 sites, R6-F9). A verb's question is data, generalised from the three places
that already take the answer as data: `05m`'s `opt.yes` (`05m-stack:479`), `08o`'s `onConflict` (`08o-cpr:125`), `08r`'s
`opt.useGeneral` (`08r-cinema:325`) (RT6-14).

- `exec(id, args)` on a verb whose `confirm` returns a question answers `{ok:false, code:'needs-confirm',
  confirm:{token, text, preview}}`. The **preview** is a dry run: the `changed` and `reported` lists the verb would
  produce. `exec(id, args, {dryRun:true})` returns the same without wanting an answer.
- The caller re-calls with `{confirm: token}`. The token binds the verb, a hash of the args and the journal head; any
  model change in between invalidates it (`confirm-stale`).
- The UI shows the preview in its modal; the phone and the console show their own prompt; an agent gets `needs-confirm`
  and asks its user. **No caller confirms by default** (Q-05 A, R6-Q3 A).
- A `prompt()` becomes a declared argument; a missing one is `bad-args` with the field described, which is what the
  dialog descriptors of MCP Q-03 B render (R6 §4 `openModal`). The 24 `alert()`s become `reason` or `reported` (R6-F9).

### 4.4 Generated surfaces

- **One menu model**: the verbs plus one curated ordering file that names verb ids per surface. The classic panels,
  the shell stage rail (`STAGES`, `05d:18-61`), the phase bar (`PH_LIST`), the Simplified UI's dial and tree (`SM_TREE`),
  the gamepad ring (`CURATED`), the digit keys (`TOOLKEYS`) and the phone pad are presentations of it (R6-Q4 A, R6-F4).
- **Context menus** are generated from `target.on`: for a hit of kind *k*, every verb whose `on` includes *k*. The 233
  inline closures (R6-F1) convert one menu at a time, paths first (R6 seam 3).
- **The step pipeline is the backbone**: each step contributes its verbs (`step.run`, `step.stop`, `step.accept`,
  `run.scrub`) and its viewport; the console board is the step list with a panel each.
- **Reachability is a test**: every verb is reachable from the palette, every curated surface names only existing
  verbs (`smReach` in `spec-s3` is the model, R6 §5).

### 4.5 Security for remote callers

From R6-F7 (any relay client can run any action or synthesise any key; RT6-5, RT6-7; exploit RT6-6 plausible), R6-F5,
R6-F20, MCP Q-07 C:

| caller | how identified | may run |
|---|---|---|
| in-page (mouse, keys, palette, shell) | `via:'local'` set by the page itself | every verb, confirms through the modal |
| local tool (MCP server, CYD bridge) | loopback socket **without** an `Origin` header, stamped `via:'mcp'`/`'console'` **by the relay** | every verb; `destructive` and `file` need a confirm token |
| a browser page on this PC | loopback **with** an `Origin` | refused (Q-07 C) |
| paired phone | the pairing token, stamped `via:'phone'` by the relay | `read`, `view`, `edit`; `destructive`/`file` per P4-Q8 |
| unpaired client | — | `read` only (state), and a pairing request |

- The `via` stamp is set by the relay, never by the client.
- One envelope `{format:'vrg-link', version:2}` with `cmd {id, args}` routed **only** to `exec`. The 1.x `commands`
  table (`07a:54,343-361`), `synthKey` and `PLANNER_CAM.undo` retire, and the `dash.action` `p.mode` fallback goes
  (R6-Q5 A, R6 seam 5).
- Every remote verb is journaled with `via` and `actor`, so the journal is the audit trail.
- No raw-JS door: the `window.__data`/`__state`/`__setSel` hooks (`12-boot:364`) and `window.ACTIONS` exist only in a
  test build behind a flag; tests use a declared test surface (R6-F20, R2 seam order 6).
- Until wave 4 lands, wave 0's relay gate applies: `cmd` and `keys` are forwarded only from a paired or local client
  (R6-Q7 A, #41).

---

## 5. The strangler plan

PL2-Q2 A: the 2.0 core grows beside 1.x **inside the same single-file build** (new modules in the `src/NNx-*.js` order)
and takes over one subsystem per wave. A wave ends only when its parity checks are green: **the 70 golden renders
byte-identical** (or a change the Founder accepts), every spec green, plus the new checks it names. Then the 1.x code it
lists is removed in the same wave.

### Wave 0: 1.x hotfixes and the parity floor

**Hotfixes** (SYNTHESIS §3 H list, R1-Q7 A; one spec each):

| # | finding | fix at |
|---|---|---|
| 1 | R1-F24 = R6-F25 (reload wipes an unsaved workspace) | `initWorkspace` must not `loadBuilding(blankBuilding())` after `restoreSession` succeeded (`12-boot.js:378,381,412`) |
| 2 | R1-F6 (wall generator duplicates walls) | keep `gen` and every extra field through `wr`/`rectArr` (`00-core.js:190-191`) |
| 3 | R1-F7 (storey height lost) | save and load `LH` on all three load paths |
| 4+5 | R2-F14 + R2-F22 (MP-1) with the Q-R2-6 A load migration | one section shape for every reader: `05-totals.js:35-36,154`, `02-state.js:109-113`, `04-render.js:1001-1012`, `05g-qr-targets.js:41-42`, `06-wall-editor.js:215`, `07-plane-editor.js:40`, `10-lamps.js:236,348`; `blApplyWires` (`08ob:218-223`) |
| 6 | R3-F5 (wrong switch codes) | `swNum:2` in `tools/baseline/to-planner.js:72` |
| 10 | R2-F23 (CLI output without `gen:'bl'`) | `tools/baseline/emit.js:203-208` |
| 21 | R5-F18 (backdrop orphans the editor session) | close through `wvCloseEditor`/`wvOpenModal` |
| 24 | R5-F4 (glued box undo scope) | `edDragScope` → `devPath`; update `tests/spec-16-render-history.js:82` |
| 25 | R5-F17 (plane editor TypeError) | guard the link items on `WV` |
| 41 | R6-F7 (ungated phone control) | relay forwards `cmd`/`keys` only from a paired or local client |

**Parity floor** (SYNTHESIS §5 items 7–10), built in this wave because no later wave can prove anything without it:
- the **round-trip spec**: `deserialize(serialize(doc))` deep-equals `doc` for the six fixtures, walls with extra
  fields, `LH`, layers and the document part of `state` (R1 §5 check 2);
- the **id-stability spec**: undo, redo, save and load never change or re-issue an id (R1 §5 check 3);
- the **engine golden** (R3-Q3 A): the practice flat and spec-100's synthetic plans, with leg, box, checks and takeoff
  hashes; Dijkstra ties made deterministic first (R3 §5);
- the `rules` ↔ `05w` table-equality test (R3-F8); drop `let CFG` (R3-F9);
- a golden fixture with outline rooms, marks, a reach line, an `up` tree and an engine run (R2 §5 check 3);
- the importer refuses a foreign `format` and saves the project entry only after a successful load (R6-F11, R7-F6, #36);
- `tests/qr-net-smoke.js` and `backup-smoke.js` into `npm test` (R6 §4, R1-F23).

MP-1 is fixed **before** any snapshot is taken, or parity locks in a wrong BOM (R2 §5 check 4).

### Wave 1: the dual-source-of-truth wiring workline (PL2-Q1 A)

The first 2.0 build: the topology half of P-1 with its interactive editor, autowork and run log. It brings only the
core pieces it needs.

| part | the 2.0 core takes over | seam (1.x functions wrapped, state moved) |
|---|---|---|
| 1a core slice | the registry, `exec` + journal with record patches, the issue surface | registry drives `UKEYS`/`IDPRE`/`ensureIds` (`01-schema.js:19-44`, `11-controls.js:153`, `11c-wf-keys.js:11-17`); `exec` beside `runAction` (`05c:38`, R6 seam 1); `validate` made pure, `armPruneJoins` moved out into an undoable repair (R4 seam 3, R1-F9, #28) |
| 1b topology store | `topology.nodes`, `links`, `circuits`, `cableRuns`; the reference table; the link layer | accessors `upOf`, `ctlOf`, `meetOf`, `slotOf`, `membersOf`, `roomsOf` over every direct read in `08l`, `08n`, `08ob:80-125`, `08od`, `08oe`, `08of` (R2 seam 1); **then** `blInput` (`08ob:41-106`) reads through them (R2 seam 2, RT2-20); **then** the store moves behind them with the migration of §1.6; `moveRecord`/`removeRecord` replace `setLink`/`addLink`/`devLinks`/`linkTargets` and the follow functions (`06-wall-editor.js:615-620`), routed from `08-interaction.js:241`, `pSetC`/`pSetZ` (`12-boot.js:61-96`), `moveGroup`/`rotateGroup` (`08-interaction.js:51-59`), `applyAutoClip` (`05k:87-88`), `stdSwap`/`stdApply` (`08j:127,135`) (R1 seam 2); one delete verb for the four delete doors (R6-F17, R6-F22) |
| 1c three passes + run log | steps `pathway`, `wiring`, `conduits` under the step contract; `vrg-run-log` | trace hooks first (R3 seam 2, no result changes); pass 1 = `plan.js:56-91` lifted (seam 1); pass 3 = `leg()`/`mk()` with the bypasses `:524-528`, `:552-556` (seam 3); pass 2 = the rest, ending with `routeChannels` (seam 4); the run record replaces `BL_LAST`/`BL_DROPS` and the `blApplyRoutes`/`blApplyWires` write-back (`08ob:177-223`, R2 seam 3); `sig` extended to via vertices (R2-F24) |
| 1d the editor | the Topology View (TV0–TV11) on the store as the topology step's editor; three pass viewports with playback; the topology autowork (`elpSuggest`, `upSuggest`, `lswType`, `jbMeet`, leaders) as runs | view defs through `viewRender` (`06c:80`) with `state.apFinom` and layer visibility moved into the def (R5 seam 1); `lswReseat`, `lswRetypeAll`, `jbResize`, `upFill` (≤ 3 rounds, `08ob:183`) become named autowork steps (Q-R2-5 A); MCP Q-19 = `plan.wiring` returning the store and the `vrg-run-log` records |

- **Parity:** goldens 70/70; `spec-98-wf-engine`, `spec-99-wf-alloszto`, `spec-100-wireway-t0`, `spec-101-uptree`,
  `spec-102-tree-fit`, `spec-103-leaders`, `spec-104-tray`, `spec-105-chaintool`, `spec-106-via`, `spec-86-wf-slots`,
  `spec-91-wf-switches`, `spec-93-wf-boxes`, `spec-94-circuit-presets`, `spec-97-eloplan`, `spec-14-schema`,
  `spec-29-autolink`, `spec-31-device-ids`, `spec-27-circuits`; the engine golden unchanged (same `legSig`/`boxSig`,
  checks, unreached set and warnings, R3 §5).
- **New checks:** suggester snapshots on the practice flat (`wfwPlan`, `lswSuggest`, `elpSuggest`, `upSuggest(...).map`,
  `ldMasters`, `trayRows`; R2 §5 check 2); run-log determinism (two runs deep-equal, G7's test); link propagation (a box
  moved in plan, wall view and gizmo keeps its glued vertices) and delete propagation (no reference without an issue)
  (R1 §5 checks 5–6); migration fixtures for the mixed shape and the CLI files.
- **Retires:** `BL_LAST`, `BL_DROPS`, the `gen:'bl'` write-back, `connectivity()` (R1-F10), the coordinate-coincidence
  matching (R1-F2), the stored `swType`/`gang`/`jbSize`/`c.rooms`, `swMap` as a fact, the `upFill` loop, `addBoxOnPath`
  (dead, R6 §4).

### Wave 2: the geometry document

- **Takes over:** walls, rooms (one collection), levels, slabs, roofs, openings, marks, notes, measures, routes and the
  anchors; layers and stacks into the document; `state` split; selection by id; the load gateway; the file shape
  (P4-Q7).
- **Seam:** a `Doc` behind the existing names: `data`, `WALLS`, `ROOMSB`, `LH`, `B` stay as Proxy views so the 83
  readers of `02-state` and the 56 of `00-core` keep working (R1 seam 1, RT1-16); `snap_`/`applySnap`,
  `sessionObj`/`applyProjectData`/`restoreSession`, `loadBuilding`, `hardResetWorkspace` rewritten on the registry and
  the journal; `project`/`planToBase`/`baseToPlan`/`camK` take an optional view (R1 seam 3); `snap`/`cableSnap`/
  `wallPointSnap`/`snapWall` split into `…At` (R1 seam 4); `{t, id}` handles (R1 seam 6); layers/stacks via a migration
  step, with `lyrPushUndo` and `__slabs` scopes made explicit (R7 seam 4, the RT7-15 trap); `readFile(o)` in front of
  `importProjectFile` (`12-boot.js:279`) and `bLoad` (`11-controls.js:249`) (R7 seam 2).
- **Parity:** goldens 70/70; the round-trip and id-stability specs; migration fixtures v0, v1 and duplicate ids load to
  the same document as today (R1 §5 check 4); `spec-08-walls-doors`, `spec-09-rooms-notes`, `spec-24-floor-polygon`,
  `spec-04-path-edits`, `spec-30-place-snap`, `spec-102-slab`, `spec-32`…`spec-35` (layers, stack), `spec-36-marks-walls`,
  `spec-37-marks-openings`, `spec-82-wf-room-pen`, `spec-83-wf-walls`, `spec-111-sketch-import`,
  `spec-112-sketch-survey`, `spec-16-render-history`. **New goldens:** the six fixtures saved as file version 2 render
  byte-identically to version 1; `sketch-field.json` / `sketch-intake.json` import to identical data and survey (R7 §5).
- **Retires:** the `wr`/`rectArr` whitelist, snapshot undo (`snap_`/`applySnap`, `UNDO_SCOPE`), `bSave`/`bLoad`,
  `HOUSE`/`GARAGE` in core (to fixtures), `Date.now()` layer ids, `wallKey`/`planeKey`, the separate `wallNotes`.

### Wave 3: device identity and the electrical domain

- **Takes over:** one taxonomy (`{format:'vrg-device-taxonomy', version}` in `shared/`, read by the build and by
  `Inventory/src/core/plannerimport.js`), one device writer, one ref issuer, circuits as the only circuit model, classic
  plans as Villany Stack (R4-Q1, Q2, Q3, Q5, Q7 A).
- **Seam**, in R4's order 1 → 6 → 2 → 3 → 4 → 5: `taxOf(d)` beside `epCodeOf` (`05s:223`), which stays partial
  (RT4-14); the shared taxonomy file; `devAdd(rec, {undo})` wrapping `epPlace` (`05s:264`), `hwPlace` (`05p:197`),
  `ptPlace` (`06a:71`), `clsPlace` (`06b:43`), `placeAtCursor` (`05-totals:105`), `placeDevice` (`05k:290`), re-entrant
  and rolling back on a hook error (RT4-15); `D.req` migrated, `circuitGroups` (`05-totals.js:144`) on the circuit list;
  `10-lamps.js` split (menu items `:442-520` into verbs).
- **Parity:** goldens 70/70; R4 §5 checks 1–6 (taxonomy totality, Inventory `parsePlan` zero unknowns on the practice
  apartments, schedule = `cktExportObj` = `eloSchedule`, BOM rows sum to the device count with no `undefined`, no two
  refs equal); `spec-20`, `spec-21`, `spec-22`, `spec-27`, `spec-40`, `spec-45`, `spec-46`, `spec-51`…`spec-53`,
  `spec-66`, `spec-109-villany-stack`.
- **Retires:** `DEVKIND`, `SWITCH_TYPES`, `PLACE_ITEMS`, `REFPRE`, `DEVLOAD` and the other columns as tables; `D.req`;
  routing v1 (`10-lamps.js:289-344`); `nextRef`/`epRef`/`hwRef`/`autoNumber`; the Inventory's `DEVICE_RULES`.

### Wave 4: the command surface

- **Takes over:** every caller through `exec`; confirm and prompt as data; generated menus; pointer verbs; `vrg-link`
  v2; `planState()`. The MCP pack resumes here, with MCP-0 rewritten against `exec` (README §5).
- **Seam:** R6 seams 2–6: the 14 `confirm()` and 6 `prompt()` sites one at a time; `target.on` on verbs and `ctxMenu`
  (`10-lamps:432`) appending generated items before the closures; each `TOOL_SUBS` tool's model write extracted into a
  verb; `cmd {id,args}` to `exec` (`07a:241,260-268`); inspector fields (`05d:148-174`) to `prop.set`; the 105 DOM
  handlers of `11-controls` to `view.*` verbs (R6-F3).
- **Parity:** goldens 70/70; R6 §5 checks 1–4 (all 317 ids with the same `when` truth table, generated menus offer at
  least the 1.x labels, reachability, protocol parity); `spec-17-actions`, `spec-18-shell`, `spec-25-shell-churn`,
  `spec-61-keys`, `spec-62-panels`, `spec-67-gamepad`, `spec-95-tool-controller`, `spec-90-wf-bar`, `spec-s0`…`spec-s6`,
  `spec-101-dash-link`, `link-smoke`, `phone-proto-smoke`, `qr-net-smoke`. **New:** a pointer-vs-verb spec (a click and an
  agent call at the same model point give the same record, RT6-16).
- **Retires:** the 233 closures, `runAction`'s boolean as the API, the phone's `commands` table, `synthKey`,
  `PLANNER_CAM.undo`, `07b` (once the phone page is verified on hardware), `qr.cmd`/`qr.dl` until the relay serves verbs
  (R6-Q6 A), `_has`.

### Wave 5: viewports and the surface editors

- **Takes over:** every step's viewport; one surface editor with commands through verbs; the editor session as a
  journal group with a draft autosave; editor autowork (R5-Q1, Q4, Q5, Q6 A).
- **Seam:** R5 order: lift `WV`/`PV` into a def argument of `wallElevationData`/`wallElevationSVG`/`planeViewData`/
  `planeViewSVG` (seam 2); `edMount(E)` with the `$` lookups through `edMountQuery` first (seam 3, RT5-14); the
  `edBindSurface` setters (`05b:43`) through verbs, collapsing the `wv*`/`pv*` pairs (seam 4).
- **Parity:** goldens 70/70; R5 §5 checks 1–6; **new goldens:** the scene layer of `draw()` per fixture for the six
  styles and the overlay separately; `viewRender` per fixture for the default def, explode, plates and the A3/A4 sheets;
  a fullscreen render per editor; the undo round-trip property per editor command and drag; a scripted editor session
  replayed on both projections (which the journal now makes a plain replay).
- **Retires:** `E.base` snapshots, the duplicated `wv*`/`pv*` commands, the `vexp*` state swapping (`06d`), stored
  `faceBack`.

### Wave 6: extensions, the cinema and client output

- **Takes over:** the named extension registry; facts off roles; `topology.cinemas`; the cinema as a constraint profile
  of the one engine; traces and the portal graph as extensions; the client preview filter (R7-Q1, Q2, Q5, Q6 A).
- **Seam:** R7 seams 1, 3, 5: the hook bus (`stkHookSvg`, `stkToolEvent`, `stkCtxItems`, `stkMenuHook`, `stkFirst`,
  `stkBoxes`, `stkCheck`, `validate`) on a registry that reports a throw as `ext.throw` (RT7-9, RT7-10); `vstExistOf`/
  `vstCableOnly` read the record; `cinRouteAll` becomes "set profile + run the wiring step", updating AV devices in
  place (R7-F19, #34).
- **Parity:** goldens 70/70; R7 §5 checks 2–4 (`spec-104`/`105`/`107` same node set, lengths ±1 mm, pipe sizes and AV
  split; `spec-109` promotion; no-stack goldens); `spec-55-client-preview`, `spec-38-traces`, `spec-39-portal-graph`.
  **New:** a real undo assertion for the cinema route (the `spec-104` one is a tautology, R7-F17).
- **Retires:** `cinRoute`/`cinRouteAll`, the `08ob-wf-engine.js:53` special case, the three `d.cin` branches of
  `05x-cabinet.js`, the client preview's own level-height rule (R7-F22).

### Wave 7: the last of 1.x

- **Takes over:** `draw()` cut into view defs; pointer dispatch as tool objects `{down, move, up, key}` calling verbs.
- **Seam:** `draw()` last (R5 seam 5): drafts into the overlay, style branches (`04-render.js:917-918`) into view defs,
  `paintLayers` kept as the sink; `08-interaction` shrunk to dispatch (R1 seam 5).
- **Parity:** every golden including wave 5's `draw()` hashes; every spec; the browser checklist
  (`docs/browser_verification_checklist.md`) by hand.
- **Retires:** `PLANNER_CAM`/`PLANNER_INPUT` as command paths, the legacy cable tool (R1-Q4 A), the CLA branches in the
  engine core (to a CLI job adapter, R3-Q2 A), `window.*` test hooks outside the test build (R6-F20).

---

## 6. Proposals for the batch

Only what this design raises and the Founder has to decide. Everything else in it follows from questions already in the
batch.

**P4-Q1 · One trail format for all autowork, the wiring export included.**
R3-Q4, Q-R2-3 and MCP Q-19 name three formats for the wiring result (`vrg-wiring-run`, `vrg-wire-run`,
`vrg-wiring-passes`).
- **A (recommended):** one `{format:'vrg-run-log', version:1}` for every step. The wiring export is the run records of
  `pathway`, `wiring` and `conduits`; the pass Viewer, the Rajztár D11/D12 generator, the takeoff and MCP Q-19 read it.
- B: `vrg-run-log` for the trail, plus a separate `vrg-wiring-run` file that wraps the three wiring runs for outside
  readers.
- C: one format per consumer.

**P4-Q2 · Wiring before conduits & containers.**
The brief lists conduits before wiring; README P-2 and the engine put wiring first (RT3-6, R3-F2).
- **A (recommended):** pathway → wiring → conduits & containers. The user's box intent (preferred and mandatory points,
  G4) is entered in the topology step, before any pass runs.
- B: conduits & containers before wiring, sized provisionally and re-sized after wiring.
- C: one combined "wiring & conduits" step with two viewports.

**P4-Q3 · Is the undo history saved with the project?**
- **A (recommended):** no. The project saves the model and the newest run record per step; the journal lives in the
  session (and the open editor session as a draft). A reopened plan starts with an empty undo list, as today.
- B: save the whole journal, so undo and "how was this made" survive a reopen (the file grows with every edit).
- C: save the last N entries.

**P4-Q4 · What an override in the middle of an automatic run does to the steps after it.**
- **A (recommended):** the pin is kept and the step re-runs at once. The entries before the pin must come out identical;
  the entries after it are recomputed, and the viewport shows what changed.
- B: the pin is kept, the rest of the run stays as it was and is marked stale until the user re-runs it.
- C: no overrides during a run; only after it ends.

**P4-Q5 · What a quote prices when the wiring run is stale.**
A run becomes stale when its inputs change (§1.4).
- **A (recommended):** it is priced, and the BOM rows it supplies and the sheet header say "elavult futás" with the
  number of changes since. Accepted records are never affected.
- B: stale wiring is not priced until the run is repeated; the BOM lists those circuits as missing.
- C: price only accepted records; a run that was never accepted is never priced.

**P4-Q6 · What a step viewport is, until the console board exists.**
- **A (recommended):** a separate live window of the same Planner file (`#view=<step>`), kept in step with the main
  window over the shared event bus, plus the same def rendered to an SVG file by a Node tool for headless use.
- B: static SVG snapshots only, written by a Node tool on demand.
- C: panels inside the main page only.

**P4-Q7 · When saved files change shape.**
Other readers depend on today's `.vplan.json`: the Inventory import, the CLI `to-planner`, the client preview, VRG Mobile.
- **A (recommended):** staged. Wave 1 adds the new collections inside the version-1 envelope (old readers ignore them).
  Version 2 comes with wave 2, and the Inventory import and the CLI are updated in the same change.
- B: keep writing version 1 until wave 7, then switch once.
- C: version 2 from wave 1, with an "Export as 1.x" (lossy, reported) for the other readers.

**P4-Q8 · Destructive verbs from a paired phone.**
- **A (recommended):** allowed, but each needs a confirm token answered on the phone, and the journal stamps it
  `via:'phone'`.
- B: allowed only when confirmed on the Planner's own screen.
- C: refused from the phone; the phone gets `read`, `view` and `edit` verbs only.
