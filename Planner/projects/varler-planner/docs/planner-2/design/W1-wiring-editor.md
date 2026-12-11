# W1: the dual-source-of-truth wiring editor (build pack)

> **Build pack draft, provisional on the night batch (`night/DECISIONS-BATCH.md`); nothing in `src/` was changed by the
> night run.** Every family question, every P4-Q and every W1-Q below is assumed A. If the Founder answers one of them
> otherwise, the steps that cite it are reopened before they are built.

*2026-12-10 · night run, stage N12 · code examined at `60b65b5b` · frame: `design/P4-core.md` (cited `P4 §n`), wave W1
of its strangler plan (`P4 §5`). Sources: `review/SYNTHESIS.md` (`S§n`, live defects `#n`), `review/R2-wiring-ui.md` and
`review/R3-wiring-engine.md` §2/§3/§5/§6, `README.md` §0/§1/§5, `GO-ROUTE.md` §0.5 and §2, `docs/topology/` (TV pack r2,
gaps G1–G8), `docs/mcp/DECISIONS.md` Q-19. Citation style as in P4: `R<n>-F<k>` finding, `RT<n>-<k>` red-team line,
`R3-Q1` / `Q-R2-2` family question, `P4-Q1` design question.*

**How a later session uses this file.** Execute §4 one step at a time, in order. Each step writes its spec first, sees it
fail for the right reason, writes the code, and passes the step's parity gate before the next step starts. One step is
one commit. A step that cannot hold its gate stops and reports; it never relaxes the gate.

---

## 0. Where this pack departs from P4, and why

P4 is followed throughout. These are the places it is narrowed or made concrete in a way P4 did not say:

| # | P4 says | W1 does | why |
|---|---|---|---|
| X1 | `member` / `board` links replace `c.members` / `c.board` (P4 §1.3) | In W1 they **stay fields on the circuit record**, are declared in the reference table (`REFS`) and are read only through `membersOf(c)` / `boardOf(c)`. They become links in W3. | Circuits are already T-owned (S§4), the fields are ids already (RT2-10), and the readers (`05-totals`, `05j`, `08q`) are the electrical domain's wave (P4 §5 W3, R4-Q3 A). W1 needs their integrity (#32), not their shape. |
| X2 | Glued vertices and slots become anchors `at:{dev}` / `at:{opening,…}` (P4 §1.3) | `moveRecord` / `removeRecord` are built in W1 as the **only** entry points, but they act on the 1.x storage (`dev.links`, `d.slot`). The `at` representation comes with the geometry document (W2). | The anchor is a G-side shape; W2 owns G (P4 §5 W2). W1 only needs one propagation path (R1 seam 2). |
| X3 | Path sections become `topology.conduits` (U) (P4 §1.2) | Accepted pipes stay `data.paths` records. Their circuits move to `topology.cableRuns` (V). `conduits` is W2, when routes split from conduits. | P4 §5 W1 row 1b lists `nodes`, `links`, `circuits`, `cableRuns` only. |
| X4 | `derived.autoruns` keeps the newest run **per step** (P4 §1.5) | Newest run per **step and level** (plus the accepted one, if older). A run record carries `level`. | The engine runs one level at a time (`blInput(level)`, `08ob:41`); a house has several. |
| X5 | `run` is a generator that "can be stopped between entries" (P4 §2.2) | In W1 the generator **yields a trace the engine has already computed** synchronously (tens of ms, R3-F13). Stop, scrub and override act on the played trace; an override re-runs (P4-Q4 A). | `plan()` cannot be suspended without rewriting it (R3-F2). A truly incremental run comes with the G8 router, under the same contract. To the user the behaviour is the same. |
| X6 | The new collections live in `doc.topology` / `doc.derived` (P4 §1.5) | Under P4-Q7 A (staged), W1 writes them **inside the version-1 envelope**: `data.topology` (a block with its own `{format:'vrg-topology', version:1}`) and `data.autoruns` (records `{format:'vrg-run-log', version:1}`). | Old readers ignore unknown keys; a new reader can refuse a block it does not know (P-6) without refusing the whole file. |
| X7 | — | `topology.overrides` (prefix **Z**, *new*): corrections of automatic **products** that are neither a link nor a mark (§2.4). | P4 §3.3 records an override as "an ordinary user edit at the point of the decision", which covers feed pins and banned faces. A pipe size, a suppressed box or a box shift has no input record to land in. |
| X8 | Viewports: a live window `#view=<step>` (P4-Q6 A) | The live window is opened as `window.open('', 'vrg-<step>')` and **written by the main page**, so it shares the opener's origin even under `file://`; `#view=<step>` is the served and headless entry. | Under `file://` two pages are not same-origin (repo `CLAUDE.md`, "Testing browser apps"); an `about:blank` child of the opener is. |
| X9 | — | The run-log library (make, read/refuse, fold, diff, query) is **bundled with the engine** as `tools/baseline/runlog.js`. | One reader for the page, the CLI, the tests and the MCP tool, the same way the engine itself is bundled (`build.js:59-74`, WP-E5 Q-E05 A). |
| X10 | TV contract (`docs/topology/00_CONTRACT.md` §1 rules 1–2): the view writes the tree only through `upSet`/…, shows `BL_LAST`, adds no store | The view reads and writes **through the link layer verbs** and shows **run records**. The fields it was told to use are migrated into the store. | P4 §5 W1 row 1d puts TV0–TV11 on the store. There is still one store: the old fields are removed, not kept beside it (with W1-Q1's derived shadow on save). |

---

## 1. Goal and scope

### 1.1 Goal

Build the first 2.0 workline the Founder asked for (README §0, PL2-Q1 A): **geometry on one side, the wiring topology on
the other, an explicit link between them, the three wiring passes as steps with a visible trail, and an editor in which the
user corrects the automatic result without losing the correction on the next run.** It closes the two wiring blockers
that W0 leaves open (R2-F1, and the structural half of R2-F14) and the wiring half of R1-F2.

### 1.2 The three passes

In P4's order (P4 §2.1 steps 6–8), **pathway → wiring → conduits & containers**. GO ROUTE §0.5 and the brief list
conduits before wiring; the engine cannot work that way, because pipe packing caps circuits per pipe from the cables on
each edge (`pack()`, RT3-6) and the trunk needs the room runs' service points (R3-F2, R3-Q5 A). **P4-Q2** asks the Founder
to confirm; the user's box intent (preferred / mandatory departures, G4) is entered earlier, in the topology step.

| pass | step id | what it decides | 1.x source it is lifted from |
|---|---|---|---|
| 1 | `pathway` | the candidate face graph: service points, anchors, face/soft/open edges, ceiling hops, crossings, floor links, bans | `plan.js:56-91` (R3 seam 1), `network.build` (`network.js:58-100`), `rwlAllowed` (`08h:22`), `wlnNet` (`08ia:33`) |
| 2 | `wiring` | per circuit: service point of each drop, room runs, travellers, lamp legs, risers; the trunk last (`routeChannels`) | `plan.js:93-310` (R3 seam 4) |
| 3 | `conduits` | boxes keyed by node and circuit set, pipes, sizes, fill, the szobadoboz as the service-point box (R3-Q6 A) | `leg()`/`mk()` `plan.js:313`, `:369-380` with the bypasses `:524-528`, `:552-556` folded in (R3 seam 3), `pack()`, `05w` fill |

### 1.3 The pass viewer

One headless viewport per pass (P-2, README §0 "every part has its own viewport"), each a view def rendered by
`viewRender(def)` (`06c-view-core.js:80`, P4 §2.2 "Render"):

- **pathway**: the plan with faces, bans and preferences, service points, crossings; edges coloured by kind.
- **wiring**: legs per circuit, in commit order; a filter by circuit and by leg kind (`feed`, `room`, `trav`, `lamp`,
  `ceil`, G7); the trunk as its own layer.
- **conduits**: pipes and boxes with size and fill; the fill table beside it (today `blReportHtml(run)`, `08ob:248`).

Each opens in its own window (X8) and renders to SVG headless through `tools/pass-view.js` (P4-Q6 A). This is GO ROUTE
§0.5's pass Viewer: a continuous timeline with a slider, filterable by circuit or by pass and its function.

### 1.4 Autowork with replay, scrub, stop and override

Through `vrg-run-log` v1 (P4 §3, P4-Q1 A, G7):

- **Run**: the step computes a run record; nothing in the model changes (P4 §2.2 "Outputs").
- **Replay / scrub**: the viewport folds the entries' `add`/`del` up to the slider's `i` (P4 §3.3). No undo, no snapshot.
- **Stop**: playback stops at `i`; the record is saved `stopped`. The three passes are not `partial`, so a stopped run
  cannot be accepted (P4 §3.3).
- **Override**: at the entry under the slider the user pins the decision (§1.5); the step re-runs; the entries before the
  pin must come out identical, which a run-log diff proves (P4-Q4 A).
- **Accept** ("Felrajzolás"): the chosen products become ordinary records through verbs, journaled as one group (P4 §3.3).

### 1.5 The interactive editor for corrections

The editor is the Topology View (TV0–TV10, `docs/topology/`) on the store, as the topology step's editor, plus
correction tools inside the three pass viewports (P4 §5 W1 row 1d). A correction is always stored as an **input** the next
run reads, never as a patch on the output, so it survives a re-run:

| the user corrects | stored as | the next run |
|---|---|---|
| which node feeds a device (a service point, a hub, a leader) | a `feed` link with `fix:true`, `by:'user'` (P4 §1.3) | `fromTree` follows it (`plan.js:120-133`); `upFill`'s replacement never touches `fix` links |
| a face a route must avoid or prefer | a mark (ban / előnyben), G-side (P4 §3.3) | `geom.js:86-104` reads it |
| the course of one relation | a `via` on its link, naming a drawn path (`up.via` today, `08oh:15`) | the engine prefers it (`plan.js:163`) |
| a box's role (preferred / mandatory departure) | `nodes[].tpoRole` (TV5; G4) | read once G4 is built; until then a CK line says "a motor még nem követi (G4)" (`02_ENGINE_GAPS.md` rule) |
| a switch type or box size | `nodes[].override.swType` / `.jbSize` (P4 §1.1 R-derive) | the derived value is shown beside the override |
| a product: pipe size, a box suppressed, a box shifted along its face, a circuit alone in its pipe | an override record `Z` keyed by the product's stable key (§2.4, X7) | the step applies it and logs a `pin` entry; a key that no longer exists is reported `override.orphan` |

### 1.6 The MCP wiring read tool (MCP Q-19)

Decided here, as the Founder ruled (README §5, `docs/mcp/DECISIONS.md` Q-19 answer): **the agent reads the dual model
and its run log, the same data the pass viewports show**, never `BL_LAST`. Two doors, one reader (`runlog.query`, X9):

- in the page: the verb `plan.wiring` (risk `read`, P4 §4.5), executed through `exec`;
- headless: the MCP tool `inspect_wiring` in `tools/mcp-planner.js` on `shared/mcp-stdio.js`, reading a saved
  `.vplan.json`. It is the first tool of the Planner MCP server WP-MCP-1 will grow (MCP Q-19 A's shape, not C's separate
  server). Live-tab reading over the relay waits for W4 (W1-Q3).

### 1.7 Out of scope

- The engine gaps G1–G6 and the router G8 (GO ROUTE §2 Q3/Q8): W1 builds only G7, the run log. G8 later plugs into the
  `wiring` step contract as a second engine (R3-Q1 A). No router code is copied from anywhere (GO ROUTE §2 Q5 A).
- The Rajztár D11/D12 generator: it reads this pack's formats (§2) but is built in its own thread.
- The geometry document, anchors as `at`, `conduits` (U), file version 2 (W2, X2, X3, P4-Q7 A).
- `member` / `board` links, one device identity, `D.req` (W3, X1).
- Verbs for everything else, generated menus, `vrg-link` v2 (W4). W1 registers only its own verbs through `exec`.
- The surface editors' autowork (W5); the cinema (`08r*`, `cinRoute`, the `08ob:53` special case: W6).
- The CLI emitters and `takeoff.js` beyond W0's fixes (R3-F7, R3-F16 stay open; the takeoff becomes a view of the run log
  in the quantities step, not here).
- The console board (P4 §2.2 "Later").

---

## 2. Data formats

All formats open with `{format, version}` and have a reader that refuses a `format` it does not know and a `version`
above the one it reads, with a message that names both (P-6, T8, repo `CLAUDE.md` "File formats"). A refused block
refuses the **whole load** through the existing import path; the workspace is not touched (#36, R7-F6).

### 2.1 The topology store: `data.topology` (`vrg-topology` v1)

```json
{
  "format": "vrg-topology",
  "version": 1,
  "nodes": [
    { "id": "D31", "hub": "szoba", "tpoRole": "pref" },
    { "id": "D44", "lead": true },
    { "id": "D52", "grp": "g3", "swHead": true, "override": { "swType": 106 } },
    { "id": "D60", "sub": true, "subKind": "alelo", "rbxSw": false },
    { "id": "D71", "override": { "jbSize": "2x" } }
  ],
  "links": [
    { "id": "Q14", "kind": "feed",    "from": { "dev": "D44" }, "to": { "dev": "D31" }, "fix": true, "by": "user" },
    { "id": "Q15", "kind": "feed",    "from": { "dev": "D45" }, "to": { "dev": "D44" }, "by": "run:S41" },
    { "id": "Q16", "kind": "feed",    "from": { "dev": "D12" }, "to": { "opening": "B3" }, "via": [{ "room": "F4" }], "by": "migrate" },
    { "id": "Q17", "kind": "feed",    "from": { "dev": "D31" }, "to": { "dev": "D1" }, "via": [{ "route": "P9" }], "fix": true, "by": "user" },
    { "id": "Q18", "kind": "control", "from": { "dev": "D52" }, "to": { "dev": "D71" }, "by": "user" },
    { "id": "Q19", "kind": "meet",    "from": { "dev": "D71" }, "to": { "dev": "D80" }, "by": "run:S38" },
    { "id": "Q20", "kind": "serve",   "from": { "dev": "D31" }, "to": { "room": "F4" }, "by": "migrate" },
    { "id": "Q21", "kind": "reach",   "from": { "dev": "D33" }, "to": { "opening": "B3", "face": "in", "k": 1 },
      "via": [{ "route": "P12" }], "by": "user" },
    { "id": "Q22", "kind": "tap",     "from": { "dev": "D90" }, "to": { "route": "P5", "v": "n12" }, "by": "migrate" }
  ],
  "cableRuns": [
    { "id": "V3", "circuit": "A2", "on": { "route": "P5", "sec": 1 }, "by": "user" },
    { "id": "V9", "circuit": "A3", "on": { "route": "P40", "sec": 0 }, "by": "run:S43", "pk": "pipe:leg:A1+A3:k:F4:e2:1350~k:F6:e0:200:0" }
  ],
  "overrides": [ "… §2.4 …" ],
  "basisAtSave": { "pathway:L0": "71d0e2c3", "wiring:L0": "9f2c41aa", "conduits:L0": "c41aa9f2" }
}
```

- **Collections and prefixes** (one registry, P4 §1.5, R1-F5): `topology.links` **Q**, `topology.cableRuns` **V**,
  `topology.overrides` **Z** (X7), `autoruns` **S**. `nodes` are keyed by the device id and take no prefix. Ids come
  from `data.seq` and are never re-issued (`11-controls.js:174`).
- **`nodes`** hold the facets of R2 §2's list (P4 §1.2): `hub`, `lead`, `sub`, `subKind`, `rbxSw`, `swHead`, `grp`,
  `tpoRole` (TV5), and `override` for the stored derivations that a user deliberately set (`swType`, `gang`, `jbSize`;
  R2-F5, #13). A node with no facet is absent.
- **`links`** follow P4 §1.3 exactly, minus `member`/`board` (X1). In W1 a `route` Ref names a `data.paths` record (same
  `P` ids), and `{route, v}` a path node id. `up.room` becomes a `{room}` entry in `via` (P4 §1.3 table).
- **`cableRuns`** (R1-Q3 A, R2-F14, R2-F22): one shape, **circuit ids only**; `on` names the path and section index.
  A hand-wired section is `by:'user'`; an accepted engine pipe is `by:'run:S…'` with its product key `pk`. The quantity
  readers that W0 moved to one section shape read `cableRunsOf(path)` from here on (W0 item 4+5 made them one shape
  first; W1 moves the shape's storage).
- **`basisAtSave`**: the current `sig` of every step and level at save time, so a headless reader can tell a stale run
  without the page's adapter (§2.5, X9).
- **Derived, not stored** (P4 §1.1 R-derive): `swType`, `gang`, `jbSize`, `c.rooms`, `swMap`, the terminals. Accessors
  compute them: `swTypeOf(sw)` = `override.swType` ?? `lswType(sw)` (`08l:64`), `jbSizeOf(b)` = `override.jbSize` ??
  `jbAutoSize(b)` (`08n:35`), `roomsOf(c)` from the members' rooms.

**The reference table** (`REFS`, P4 §1.3), the W1 rows. One prune, one validator, one copy rule read it:

```js
const REFS=[
 {coll:'topology.links',     field:'from',        target:'*',        onGone:'drop+report',  onCopy:'drop'},
 {coll:'topology.links',     field:'to',          target:'*',        onGone:'drop+report',  onCopy:'drop'},
 {coll:'topology.links',     field:'via[]',       target:'paths|floors', onGone:'trim+report', onCopy:'drop'},
 {coll:'topology.nodes',     field:'id',          target:'devices',  onGone:'drop',         onCopy:'drop'},
 {coll:'topology.cableRuns', field:'circuit',     target:'circuits', onGone:'stale+report', onCopy:'drop'},
 {coll:'topology.cableRuns', field:'on.route',    target:'paths',    onGone:'drop+report',  onCopy:'re-point'},
 {coll:'topology.overrides', field:'on.product',  target:'run-product', onGone:'orphan+report', onCopy:'drop'},
 {coll:'circuits',           field:'members[]',   target:'devices',  onGone:'trim+report',  onCopy:'drop'},   // X1
 {coll:'circuits',           field:'board',       target:'devices',  onGone:'clear+report', onCopy:'drop'},   // X1
 {coll:'devices',            field:'links[]',     target:'paths',    onGone:'drop',         onCopy:'keep-if-copied'}, // X2, 1.x glue
 {coll:'devices',            field:'slot',        target:'openings', onGone:'free+report',  onCopy:'keep'}           // X2
];
```

Issue codes the link layer emits (P4 §1.4): `feed.orphan`, `control.lost`, `meet.lost`, `circuit.member-removed`,
`cableRun.stale`, `slot.freed`, `geo.vertex-freed`, `override.orphan`, `link.kind-invalid`, `feed.cross-level`,
`run.stale`. Each `{sev, code, refs[], msg}` (P-5).

### 2.2 The run log: `data.autoruns[]` (`vrg-run-log` v1)

P4 §3.1 is the format. W1 adds `level` (X4) and fixes the **stable keys** that `refs`, `add`/`del` and `products` use
(R3-F4, R3-F18, R3 seam 1):

| key | form | example |
|---|---|---|
| graph node | `d:<dev>` a device anchor · `s:<dev>:<face>` a service-point face · `k:<room>:e<edge>:<mm>` a point on a room edge, mm from the edge start rounded to 10 · `x:<roomA>|<roomB>:<mm>` a crossing · `c:<room>:<mm>,<mm>` a ceiling hop point | `k:F4:e2:1350` |
| graph edge | `<nodeA>~<nodeB>` (sorted) | `k:F4:e2:1350~s:D31:2` |
| leg | `leg:<circuit set joined by +>:<from>~<to>` | `leg:A1+A3:s:D31:2~d:D1` |
| box | `box:<kind>:<node>` | `box:drop:k:F4:e2:1350` |
| pipe | `pipe:<leg>:<k>` (k = the pipe index on that leg after packing) | `pipe:leg:A1+A3:s:D31:2~d:D1:0` |

A key depends only on what it is *of*: a socket moved in one room changes the keys in that room, not elsewhere (R3 seam
1: today moving one socket renumbers the graph). The engine's node index stays internal; `trace.key(g, i)` translates.

**Pathway run** (shortened):

```json
{
  "format": "vrg-run-log", "version": 1, "id": "S40", "step": "pathway", "level": "L0",
  "engine": { "name": "baseline", "version": "2.0-w1" },
  "basis": { "sig": "71d0e2c3", "inputs": [] },
  "opts": { "cornerAll": false },
  "actor": { "kind": "auto", "by": "user", "via": "local" },
  "status": "done",
  "entries": [
    { "i": 0, "k": "phase", "what": "pass", "refs": [], "why": { "pass": "pathway" } },
    { "i": 1, "k": "trace", "what": "sp.make", "refs": [{ "dev": "D31" }], "why": { "rule": "szobadoboz", "faces": 2 },
      "add": ["s:D31:1", "s:D31:2"] },
    { "i": 2, "k": "trace", "what": "edge.ban", "refs": [{ "room": "F6", "edge": 1 }], "why": { "mark": "J8" },
      "del": ["k:F6:e1:0~k:F6:e1:2400"] },
    { "i": 3, "k": "trace", "what": "edge.cross", "refs": [{ "dev": "D31" }], "add": ["x:F4|F6:1350~s:D31:2"] }
  ],
  "products": {
    "nodes": [ { "id": "s:D31:2", "x": 4200, "y": 1800, "z": 2350, "room": "F4", "kind": "sp" } ],
    "edges": [ { "id": "k:F4:e2:1350~s:D31:2", "kind": "face", "len": 600 } ]
  },
  "issues": [ { "sev": "warn", "code": "pathway.bare-face", "refs": [{ "room": "F7", "edge": 3 }], "room": "F7" } ]
}
```

**Wiring run**: P4 §3.2's example is the format, with keys as above. The trace points are the ones P4 §3.1 names (R3
seam 2, RT3-11): `route.commit` at `P()` (`plan.js:88-91`) and `routeChannels` (`plan.js:194-205`, `why.pass:'trunk'`),
`sp.choose` in `nearest()` / `fromTree()` / `reach()` (`plan.js:104-139`), `tree.reject` at `treeBad` (`plan.js:117`),
`chain.fallback` (`plan.js:142-143`), `ceil.feed` at `nearestSpFace` (`plan.js:713-717`), and `pin` for every override
the run applied.

**Conduits run** (shortened):

```json
{
  "format": "vrg-run-log", "version": 1, "id": "S43", "step": "conduits", "level": "L0",
  "engine": { "name": "baseline", "version": "2.0-w1" },
  "basis": { "sig": "c41aa9f2", "inputs": ["S40", "S41"] },
  "status": "accepted",
  "entries": [
    { "i": 0, "k": "phase", "what": "pass", "why": { "pass": "conduits" } },
    { "i": 7, "k": "trace", "what": "box.make", "refs": [{ "circuit": "A1" }, { "circuit": "A3" }],
      "why": { "rule": "drop", "gang": 2 }, "add": ["box:drop:k:F4:e2:1350"] },
    { "i": 8, "k": "trace", "what": "pipe.pack", "refs": [{ "circuit": "A1" }, { "circuit": "A3" }],
      "why": { "cables": 2, "fill": 0.31, "size": "M20" }, "add": ["pipe:leg:A1+A3:s:D31:2~d:D1:0"] },
    { "i": 9, "k": "pin", "what": "pipe.size", "refs": [], "why": { "override": "Z4", "from": "M20", "to": "M25" } },
    { "i": 30, "k": "act", "what": "accept", "verb": "step.accept", "args": { "run": "S43" }, "j": 212 }
  ],
  "products": {
    "boxes": [ { "id": "box:drop:k:F4:e2:1350", "kind": "drop", "x": 5120, "y": 2210, "h": 2350, "circuits": ["A1", "A3"], "size": "2x" } ],
    "pipes": [ { "id": "pipe:leg:A1+A3:s:D31:2~d:D1:0", "leg": "leg:A1+A3:s:D31:2~d:D1", "size": "M25", "fill": 0.21,
                 "circuits": ["A1", "A3"], "len": 9100 } ]
  },
  "issues": [],
  "accepted": { "journal": 212, "picks": ["*"] }
}
```

`data.autoruns` keeps, per step and level, the newest run and the newest accepted run (X4). It is a cache with a basis:
a reader may drop it and re-run (P4 §1.5). The `accepted-legacy` status is the migration's (P4 §1.6, §2.6).

### 2.3 The wiring export

**There is no separate export format** (P4-Q1 A). The wiring export is:

- **the project file itself**: `data.topology` + the `pathway`, `wiring` and `conduits` records in `data.autoruns`. The
  pass Viewer, the D11/D12 generator and the MCP tool read it through `runlog.query` (X9);
- **one run record on its own**, written as `<project>.<step>.<level>.run.json` by "Futás mentése", for a reader that
  wants one pass (the pass Viewer opened alone). It is a `vrg-run-log` v1 record, nothing added.

The answer of `plan.wiring` / `inspect_wiring` is a **tool response, not a file**. It is an object whose parts each carry
their own format:

```json
{
  "level": "L0",
  "topology": { "format": "vrg-topology", "version": 1, "nodes": ["…filtered…"], "links": ["…filtered…"], "cableRuns": [] },
  "runs": [ { "format": "vrg-run-log", "version": 1, "id": "S41", "step": "wiring", "…": "…filtered by circuit / upTo…" } ],
  "stale": { "S40": false, "S41": false, "S43": true },
  "basis": "live",
  "issues": [ { "sev": "warn", "code": "run.stale", "refs": [{ "run": "S43" }] } ]
}
```

`basis` is `live` from the page (stale computed from the current `sig`) and `at-save` from a file (stale = the run's
`basis.sig` ≠ `topology.basisAtSave["<step>:<level>"]`). Filters: `level`, `circuit` (keeps entries whose `refs` name it
and products whose `circuits` contain it), `step`, `upTo` (fold to `i`), `what` (`summary` · `entries` · `products` ·
`topology`), `limit`.

### 2.4 The overrides: `data.topology.overrides[]`

```json
[
  { "id": "Z4", "step": "conduits", "on": { "product": "pipe:leg:A1+A3:s:D31:2~d:D1:0" },
    "set": { "size": "M25" }, "by": "user", "j": 131 },
  { "id": "Z5", "step": "conduits", "on": { "product": "box:drop:k:F6:e0:200" },
    "set": { "suppress": true }, "by": "user", "j": 140 },
  { "id": "Z6", "step": "conduits", "on": { "product": "box:drop:k:F4:e2:1350" },
    "set": { "shift": 300 }, "by": "user", "j": 151 },
  { "id": "Z7", "step": "conduits", "on": { "circuit": "A9" },
    "set": { "ownPipe": true }, "by": "user", "j": 160 }
]
```

| `set` key | step | meaning | applied |
|---|---|---|---|
| `size` | conduits | a pipe or box size at least this | after `pack()`; a smaller-than-fill size is `override.conflict` (W1-Q4) |
| `suppress` | conduits | no box at that node; its runs pass through | before the box set is fixed (step 9 makes the box set explicit) |
| `shift` | conduits | move the box along its face by mm (±) | after the box set, before pipes are cut |
| `ownPipe` | conduits | the circuit is packed alone (G2's `c.ownPipe`, the part that needs no new engine rule) | `pack()` takes it alone (`02_ENGINE_GAPS.md` G2) |

- Feed pins, via routes, KD roles and marks are **not** overrides: they are links, nodes and marks (§1.5). The override
  list holds only what has no other home (X7).
- Each applied override logs a `pin` entry (P4 §3.1 `k:'pin'`). An override whose product key is gone stays in the list,
  is shown as orphaned and reports `override.orphan` (P-5); the user drops it or re-targets it.
- Every override is written by a verb (`override.set`, `override.drop`), journaled; `j` is its journal entry.

### 2.5 The migration from 1.x fields and `BL_LAST`

Runs once per load of a file whose `data` has no `topology` block, after `01-schema.js:106-142`'s chain and after W0's
Q-R2-6 mixed-shape step. It is the W1 slice of P4 §1.6 row "the ~24 topology fields" (R2 §2 list after RT2-9). The load
report is kept on the project (P4 §1.6, last line).

| 1.x field (writer) | → 2.0 record | reported |
|---|---|---|
| `d.up = {id, room?, via?, fix?}` (`08od:53`, `08od:99-103`, `08oh:15`) | `feed` link `from:{dev:d.id}`, `to:{dev}` or `{opening}`, `via:[{route}…, {room}]`, `fix` | `migrate.dangling` if `up.id` resolves to nothing (link not created) |
| `d.ctl` (`08l:49`) | `control` link per lamp | `migrate.dangling` per missing lamp (today silent, R2-F13 `08l:55`) |
| `d.meet` (`08n:76`) | `meet` link | `migrate.dangling` |
| `rbx.serves` | `serve` links | `migrate.dangling` |
| `cline` `to`/`lamp`/`from` (`08m:63-66`) | `reach` link, its drawn course kept as a path in `via` | `migrate.reach-copied` when `cline.pts`' end is > 10 mm off the target (R2-F3) |
| non-glued `dev.links` entry | `tap` link | — |
| `feedEp` / `feeds` (`08oc:41`) | `feed` links from the feed point | `migrate.dangling` |
| `lead` (`08oe:59-60`), `sub` / `subKind` (`08oc:34`, `:84-85`), `rbxSw` (`08ob:313`), `swHead`, `grp` (`08l:30`) | `nodes[]` facets | — |
| `up.fix` | the link's `fix` | — |
| `typeFix` / `sizeFix` with `swType` / `jbSize` | `nodes[].override` | `migrate.override-kept` |
| `swType`, `gang`, `jbSize` without a fix flag | dropped (derived) | `migrate.override-kept` when the stored value ≠ the derived one (the user's choice is kept, #13) |
| `swMap` | dropped (derived) | `migrate.swmap-conflict` if it contradicts `ctl` (R4-F2) |
| `c.rooms` | dropped (derived) | — |
| hand `sec.circuit` / `sec.circuits` / `sec.cables` (already one shape after W0 #4+#5) | `cableRuns` `by:'user'` | `migrate.cable-unresolved` for a name W0 could not resolve |
| `gen:'bl'` paths and boxes with `bl:{run, leg, kind, pipe, circ}` (`08ob:187`, `:192`) | kept as records; one `autoruns` record per level, `status:'accepted-legacy'`, `products` rebuilt from the records, `pk = legacy:<bl.run>:<bl.leg|bl.box>:<bl.pipe>` | the count per level; never counted twice (Q-R2-6 A, #4, #10) |
| CLI output without `gen:'bl'` (`emit.js:203-208`; W0 #10 stamps new files) | detected by the mixed shape (W0) and treated as the row above | `migrate.cli-output` |
| `BL_LAST`, `BL_DROPS`, `BL_OPT` | nothing: never saved (R2-F8). `BL_OPT` becomes the `opts` of the next run | — |
| `stdHeights`, `eloPresets` | unchanged in W1 (registry rows only) | — |

After the migration the fields are **removed from the device and circuit records**, so no reader can keep a second copy
(R-own). With W1-Q1 A they are written back on save as a **derived shadow** (`d.up`, `d.ctl`, … recomputed from the
store) for older builds and the CLI; a reader that finds `data.topology` ignores the shadow, and the round-trip spec
checks the two agree.

---

## 3. Files

### 3.1 New modules in `src/`

Names match `^\d\d[a-z]{0,2}-.*\.js$` (`build.js:33`) and sort into the place their top-level code needs (TDZ: a module's
top-level `const` exists only from its place in the concatenation; function declarations hoist). Grep each prefix before
the first commit; `node tools/check-globals.js` gates each step.

| file | sorts | prefix / globals | holds | why there |
|---|---|---|---|---|
| `01b-registry.js` | after `01-schema.js` | `REG`, `regDefine`, `regKeys`, `regPrefix`, `regColl` | the collection registry (P4 §1.5): `{key, path, prefix, owner, shape, refs, undo}` for every 1.x collection plus `topology.*`, `autoruns` | `UKEYS` (`11-controls.js:153`) and `IDPRE` (`01-schema.js:19`) are rebuilt from it; `11c-wf-keys.js:11-17` becomes `regDefine` calls. Must precede `11-controls` |
| `01c-journal.js` | after `01b` | `jrnBegin`, `jrnPatch`, `jrnCommit`, `jrnGroup`, `jrnUndo`, `jrnRedo`, `JRN`; `issAdd`, `issList`, `ISSUES` | the journal of record patches (P4 §3.3), groups, the issue surface (P4 §1.4) | pure; nothing at top level reads later modules |
| `01d-topo-store.js` | after `01c` | `TOPO`, `REFS`; accessors `upOf`, `ctlOf`, `meetOf`, `slotOf`, `servesOf`, `leadOf`, `subOf`, `grpOf`, `membersOf`, `boardOf`, `roomsOf`, `swTypeOf`, `jbSizeOf`, `cableRunsOf`; writers `linkSet`, `linkDel`, `nodeSet`; `moveRecord`, `removeRecord`, `copyRecord`, `refPrune`, `refValidate` | the store (§2.1), the reference table, the link layer | read by `08l`…`08of`; early so every later module can call it |
| `01e-topo-migrate.js` | after `01d` | `tmgMigrate`, `tmgShadow`, `tmgReport` | §2.5 and the shadow write (W1-Q1) | called from the load paths and `sessionObj` |
| `05ca-exec.js` | after `05c-actions.js` (`-` < `a`) | `VERBS`, `verb`, `exec` | `exec` beside `runAction` (`05c:38`, R6 seam 1, P4 §4.1); W1's verbs only | needs `ACTIONS` (`05c:21`) to exist at top level |
| `05cc-steps.js` | after `05cb-toolctl.js` | `STEPS`, `defineStep`, `stepRun`, `stepStop`, `stepAccept`, `stepScrub`, `stepStale`, `runLatest`, `runSave` | the step contract (P4 §2.2), `data.autoruns` bookkeeping, the bus events `run.entry`, `step.stale` | before the modules that call `defineStep` at top level |
| `08oi-wf-passes.js` | after `08oh-wf-via.js` | `wpInput`, `wpKeyMap`, `wpReconcile`, `wpOverrides`; `defineStep` × 3 | the three passes as steps: the adapter (replaces `blInput`), trace → entries, product keys, accept with reconciliation by `pk` | after `08fz` (`const BL`) and `08ob` (the 1.x glue it shims) |
| `08oj-wf-topo-runs.js` | after `08oi` | `defineStep('topology', …)` parts | the topology autowork as runs: `elpSuggest`, `upSuggest`/`upFill`, `lswType`/`lswRetypeAll`, `lswReseat`, `jbMeet`/`jbResize`, `ldMasters` (Q-R2-5 A, R2-F9) | after every suggester it wraps |
| `08t-tpo-graph.js` | TV pack | `tpoGraph` | TV1 | the TV pack's own map (README §4), unchanged names |
| `08ta-tpo-model.js` | TV pack | `tvKind`, `tvPattern`, `tvGroups`, `tvCheck` | TV3, TV8 | " |
| `08tb-tpo-view.js` | TV pack | `tpoView*` | TV0, TV2 | " |
| `08tc-tpo-edit.js` | TV pack | `tpoEdit*` | TV4–TV7 through the link layer verbs (X10) | " |
| `08td-tpo-share.js` | TV pack | `tpoShare*` | TV10 on the `conduits` run | " |
| `08te-tpo-passes.js` | after `08td` | `tpoPassView`, `tpoPassWin`, `tpoScrub`, `tpoPlay` | the three pass viewports, playback / scrub / stop (TV11), the pass windows (X8), the correction tools | after the view modules it composes |
| `08tf-tpo-override.js` | after `08te` | `ovrSet`, `ovrDrop`, `ovrList`, `ovrCapture` | override verbs, the override list panel, the capture of edits to run products (W1-Q2 A) | " |
| `08tg-wiring-read.js` | after `08tf` | verb `plan.wiring` | the in-page read door (§1.6) | last: reads everything above |

### 3.2 New files in `tools/`

| file | what | bundled? |
|---|---|---|
| `tools/baseline/trace.js` | the trace sink (`trace.sink(cfg)` → `{push, list}`; a no-op when `cfg.trace` is unset) and `trace.key(g, i)` (§2.2 keys) | yes: `BASELINE_MODS` (`build.js:58`) |
| `tools/baseline/pathway.js` | pass 1: `plan.js:56-91` lifted whole, input = the step-1 drop groups (`plan.js:36-46`) | yes |
| `tools/baseline/conduits.js` | pass 3: `leg()`, `mk()`, the riser and prepared-route boxes, `pack()` call sites | yes |
| `tools/baseline/runlog.js` | `make`, `read` (refuses), `fold(run, i)`, `diff(a, b)`, `query(doc, q)`, `stale(doc, run)` | yes (X9) |
| `tools/pass-view.js` | headless: `node tools/pass-view.js <file.vplan.json> --step wiring --level L0 [--at 120] [--circuit A3] > out.svg` (loads `dist/` in jsdom, calls the step's `view` and `viewRender`) | no |
| `tools/mcp-planner.js` | the `vrg-planner` MCP server, one tool `inspect_wiring` (§1.6) | no |

`BASELINE_MODS` becomes `['rules','geom','network','prep','trace','pathway','conduits','plan','runlog']`; each stays pure
Node, no `fs`, no DOM (GO ROUTE §3; the bundle throws on any other `require`).

### 3.3 What wraps which 1.x function

| 1.x function (`file:line`, from R2/R3) | in W1 | retired at (§5) |
|---|---|---|
| `blInput` (`08ob:41-106`) | `wpInput(level)` reads through the accessors, not the session deep clone (`08ob:42`, R2 seam 2, RT2-20); `sig` over every input read, the via paths' nodes and the engine's own devices included (R2-F24, MP-7 in R3-F12) | step 11 |
| `blRun` / `blRunRaw` (`08ob:128-130`, `:135-153`) | `stepRun('wiring', {level})`; `blRun` stays as a shim returning `{level, sig, R, …}` from the latest run, for `08oc:86`, `08od:63`, `08oe:75` and the specs that drive it | step 17 |
| `BL_LAST` (`08ob:23`), `BL_DROPS` (`08ob:127`) | `runLatest('wiring', level)`; the drops diff becomes `runlog.diff` between the user's runs, not "whatever ran last" (RT3-9) | step 11 / 17 |
| `blStale` (`08ob:132-133`) | `stepStale(step, level)` | step 11 |
| `blClear` (`08ob:170-173`) | `wpReconcile(run)`: match by `pk`; same key → update in place, keeping id; key gone → removed and listed; new → created | step 11 |
| `blApplyRoutes` (`08ob:177-199`) incl. the `upFill` loop (`:183`) | `stepAccept('conduits', run)`; the up-to-3-rounds refill becomes the `topology` step's `feed` part run first, its refusals reported (R2-F25) | step 11 |
| `blApplyWires` (`08ob:212-223`) | the same accept writes `cableRuns` (no section-shape writes, R2 seam 3) | step 11 |
| `blErrors` (`08ob:176`) | the gate reads the **accepted** run's issues, not the first run's (R2-F25, #38) | step 11 |
| `blRoutesDialog`, `blWiresDialog`, `blReportDialog` (`08ob:270-287`) | verbs `step.run`, `step.accept` with the conduits viewport; `blReportHtml(run)` (`08ob:248`) renders the fill table inside it | step 14 |
| `upSet` / `upClear` / `upFix` (`08od:43-56`), `viaSet` / `viaClear` (`08oh:13-16`) | write `feed` links through `linkSet`/`linkDel`; same refusals (`08od:43-54`) | kept as wrappers |
| `upSuggest` / `upFill` / `upAcceptRoom` / `upCheck` / `upUnreached` (`08od:63-117`) | `topology` step part `feed`; `upUnreached` reads the run record | step 12 |
| `lswLink`, `lswUnlink`, `lswGroup`, `lswUngroup` (`08l:28-52`) | `control` links and `grp` facets through the writers | kept as wrappers |
| `lswType` (`08l:64`) | the derivation behind `swTypeOf` | kept (pure) |
| `lswRetypeAll` (`08l:74`), `lswReseat` (`08l:77-81`) | named autowork parts of `topology` (Q-R2-5 A); `lswReseat` no longer runs on every pointer-up (R2-F9, R2-F26 #37) | step 12 |
| `jbMeet` / `jbServicePoints` (`08n:45-58`), `jbResize` (`08n:36`), `jbSetSize` (`08n:69`) | `meet` links; size via `jbSizeOf` and `nodes[].override.jbSize` | step 12 |
| `ldSetLeader` (`08oe:56`), `ldMasters` (`08oe:75`), `ldChains` (`08oe:26`) | `lead` facet; `ldMasters` a `topology` part | step 12 |
| `trayRows` / `trayApply` / `cktAssign` (`08of:24-32`) | members through `membersOf` (X1) | kept |
| `elpSuggest` / `elpApply` (`08oa:48`, `:99`) | `topology` part `circuits` | step 12 |
| `pruneLinks` (`01-schema.js:96-97`), `setLink` / `addLink` / `devLinks` / `linkTargets` (R1 seam 2) | `refPrune` over `REFS`; `moveRecord` / `removeRecord` | step 5b |
| the follow functions `wvPushLinkedNodes` / `wvPullLinkedDev` (`06-wall-editor.js:615-620`) and their callers `08-interaction.js:241`, `pSetC`/`pSetZ` (`12-boot.js:61-96`), `moveGroup`/`rotateGroup` (`08-interaction.js:51-59`), `applyAutoClip` (`05k:87-88`), `stdSwap`/`stdApply` (`08j:127,135`) | route through `moveRecord` (R1 seam 2) | step 5b |
| the four delete doors (`09-menus.js:89-92`, `08-interaction.js:425`, `05m-stack.js:484`, the shell) | one verb `record.delete` → `removeRecord` (R6-F17, R6-F22, R2-F27) | step 5b |
| `validate()` and `armPruneJoins` (R1-F9 = R4-F12, #28) | `refValidate` is pure; the join prune becomes an undoable repair verb | step 2 |
| `ensureIds` / `UKEYS` / `IDPRE` (`01-schema.js:19-44`, `11-controls.js:153`, `11c-wf-keys.js:11-17`) | derived from `REG` | step 1 |
| engine `plan()` (`plan.js:6-601`) | `plan = conduits(wiring(pathway(…)))`, same `R` shape (R3-F18) | never in W1 |

### 3.4 What stays untouched

- `04-render.js` and every golden-covered drawing: accepted products keep `gen:'bl'` and `bl:{…}` as provenance (now
  with `bl.pk`), so the renderer, `upDev` (`08od:22`), `08od:88` and `08oh:14` see the same records. `gen:'bl'` is renamed
  to `src:{run, pk}` with file version 2 (W2).
- `05-totals.js`, `05j-circuits.js`, `08q-req.js`: they read circuits through W0's one shape; only `cableRunsOf` replaces
  the section read (X1).
- `06c-view-core.js`: consumed, not changed (one optional def field for a scrub position, added as data).
- The surface editors (`06`, `07`) beyond the follow-function calls; `08c`…`08k`, `08p`, `08r*`, `08s`.
- `tools/baseline`: `rules`, `geom`, `network`, `prep` unchanged; the CLI files (`emit*`, `takeoff`, `cla.*`, `pack`,
  `to-planner`) unchanged beyond W0.
- `07a-link.js` and the relay (W4); `.mcp.json` gains one entry (`vrg-planner`), nothing else.

---

## 4. Steps, tests first

**The parity gate**, used by every step, written once:

- **G-npm**: `npm test` green (all suites, no skip added).
- **G-70**: golden 70/70 byte-identical (`tests/golden.js`), **plus W0's wiring fixture** (outline rooms, marks, a reach
  line, an `up` tree, an engine run; P4 §5 W0).
- **G-EG**: W0's engine golden (R3-Q3 A) on the practice flat (`tools/practice/Gyakorlo_lakas_villany.vplan.json`, every
  level) and spec-100's synthetic plans. Its hash columns: `leg` (spec-98's `legSig`, `tests/spec-98-wf-engine.js:135`),
  `box` (`boxSig`, `:136`), `checks`, `unreached`, `warn` (severity + ids), `takeoff`. W1 adds two columns once and from
  then on holds them: `trace` (step 6) and `pk` (the product-key set, step 9). "EG =" below means every existing column
  identical.
- **G-W1**: the W1 specs written so far, and the P4 §5 W1 parity list: `spec-98-wf-engine`, `spec-99-wf-alloszto`,
  `spec-100-wireway-t0`, `spec-101-uptree`, `spec-102-tree-fit`, `spec-103-leaders`, `spec-104-tray`,
  `spec-105-chaintool`, `spec-106-via`, `spec-86-wf-slots`, `spec-91-wf-switches`, `spec-93-wf-boxes`,
  `spec-94-circuit-presets`, `spec-97-eloplan`, `spec-14-schema`, `spec-29-autolink`, `spec-31-device-ids`,
  `spec-27-circuits`.
- **G-glob**: `node build.js && node --check dist/varler_planner.html && node tools/check-globals.js`.

Spec numbers below are proposals; take the next free number at build time (`docs/topology/00_CONTRACT.md` §0) and keep
the suffix.

### Step 0. The W0 prerequisites (listed, not designed here)

W1 starts only on a W0 that has landed these (P4 §5 W0; SYNTHESIS §3 H list and §5 items 6–10):

| W0 item | why W1 needs it |
|---|---|
| #4 + #5: MP-1 and the mixed section shape fixed for every reader, with the Q-R2-6 load migration (R2-F14, R2-F22) | parity must not lock in a wrong BOM (R2 §5 check 4); W1's `cableRuns` migration starts from one shape |
| #10: CLI output stamped `gen:'bl'` (R2-F23, `emit.js:203-208`) | the legacy-run migration must recognise every engine product |
| #6: `swNum:2` in `to-planner.js:72` (R3-F5) | the `swType` override migration must not keep a wrongly migrated type as the user's choice |
| #24: the glued-box undo scope (R5-F4) | step 6's propagation spec moves glued boxes |
| #25: the plane editor's link items (R5-F17) | the link commands are rerouted through `moveRecord` |
| #1, #2, #3 (R1-F24, R1-F6, R1-F7) | the round-trip spec cannot pass without them |
| #41: the relay gate (R6-F7) | before any agent read reaches a live tab (W1-Q3 B/C) |
| the round-trip and id-stability specs (R1 §5 checks 2–3) | every W1 step that touches storage is checked by them |
| the engine golden, with Dijkstra ties and the R3-F17 equal-cost choices made deterministic (R3 §5) | G-EG; the run-log determinism check needs it |
| the `rules` ↔ `05w` table-equality test, `let CFG` dropped (R3-F8, R3-F9) | pass 3 reads the fill tables; a run's config must not leak into the next |
| the W0 wiring golden fixture | G-70 cannot see the wiring otherwise (R2 §5) |
| the importer refuses a foreign `format` and writes the project entry only after a successful load (R6-F11, R7-F6, #36) | the `vrg-topology` refusal rides on it |
| `qr-net-smoke` and `backup-smoke` in `npm test` | G-npm covers them |

**Done check:** W0's report lists each item green; `npm test` green; G-EG and the wiring fixture committed with hashes.

### Step 1. The collection registry (P4 §5 W1 part 1a)

- **Goal:** one registry declares every collection; `UKEYS`, `IDPRE` and `ensureIds` derive from it (R1-F5).
- **Spec first:** `tests/spec-116-registry.js`: (a) `UKEYS` equals today's list (`11-controls.js:153` plus `stdHeights`,
  `eloPresets`) in the same order; (b) `IDPRE` equals today's map; (c) every registry row has a unique prefix and an owner
  in `G|T|D|group`; (d) `ensureIds` on the six fixtures gives the same ids as before (id-stability spec of W0 reused);
  (e) a row declared after boot (as `11c` does) appears in undo, save and clear.
- **Code:** `src/01b-registry.js`; `11-controls.js:153` → `const UKEYS=regKeys('undo')`; `01-schema.js:19` `IDPRE` →
  `regPrefix()` map; `11c-wf-keys.js:11-17` → two `regDefine` calls. No new collection yet.
- **Gate:** G-npm, G-70, EG =, G-W1, G-glob. `node build.js --check` against the step-0 build: differs only in the two
  modules touched.
- **Done:** spec-116 green; `grep -n "UKEYS.push\|IDPRE\.[a-zA-Z]*=" src` finds nothing.

### Step 2. `exec`, the journal and the issue surface (part 1a)

- **Goal:** W1's verbs run through one executor and journal record patches (P4 §3.3, §4.1); undo interleaves journal
  entries with today's snapshot entries; `validate` is pure.
- **Spec first:** `tests/spec-117-journal.js`: (a) `exec('unknown')` → `{ok:false, code:'unknown-verb'}`; a throwing verb
  → `threw`, never the same answer as `disabled` (R6-F16); (b) a verb's patch undoes and redoes by its before/after
  images; (c) Ctrl+Z over [snapshot, journal, snapshot] restores in reverse order, ids unchanged; (d) a group undoes as
  one; (e) `needs-confirm` returns a token bound to args and journal head; a model change makes it `confirm-stale`
  (P4 §4.3); (f) `refValidate` on the six fixtures changes nothing (deep-equal before/after; #28); (g) the join repair is
  one undo step.
- **Code:** `src/01c-journal.js`, `src/05ca-exec.js`. The undo stack (`11-controls.js` `pushUndo`/`snap_`) gets one entry
  type `{__journal: j}`; `undo()`/`redo()` dispatch on it. `armPruneJoins` leaves `validate` and becomes the verb
  `repair.armJoins`.
- **Gate:** G-npm, G-70, EG =, G-W1, G-glob; `spec-16-render-history`, `spec-17-actions` green.
- **Done:** spec-117 green; a status-bar refresh no longer writes the model (spec-117 f).

### Step 3. Topology read accessors (part 1b, phase A; R2 seam 1)

- **Goal:** every topology read goes through an accessor, still reading the 1.x fields.
- **Spec first:** `tests/spec-118-topo-accessors.js`: (a) on the practice flat, W0's wiring fixture and the six fixtures,
  every accessor equals the raw read it replaces (`upOf(d)` ≡ `d.up`, `ctlOf(sw)` ≡ `sw.ctl`, …, `membersOf(c)` ≡
  `c.members`); (b) **the raw-read lint**: outside `01d-topo-store.js` and `01e-topo-migrate.js`, `src/` has no read of
  `.up`, `.ctl`, `.meet`, `.slot`, `.serves`, `.feedEp`, `.feeds`, `.lead`, `.sub`, `.subKind`, `.rbxSw`, `.swHead`,
  `.grp`, `.swMap`, `.swType`, `.gang`, `.jbSize`, `.rooms` on a device or circuit (a regex over the source with an
  explicit allow-list of the non-topology meanings, each allow-list line commented).
- **Code:** accessors in `src/01d-topo-store.js`; convert the reads in `08l`, `08n`, `08ob:80-125` (incl.
  `blSwitchGroups`, `08ob:108-125`), `08od`, `08oe`, `08of`, `08g`, `08m`, `08oc`, `10-lamps.js` menu items, `05-totals`
  (`swType` terminals `:201`), `08q-req.js:150`.
- **Gate:** G-npm, G-70, EG =, G-W1, G-glob. `node build.js --check`: only the converted modules differ.
- **Done:** spec-118 green, the lint's allow-list reviewed line by line in the commit message.

### Step 4. The engine adapter through the accessors (R2 seam 2, RT2-20)

- **Goal:** the engine's input is built by `wpInput(level)` from accessor reads, not from a deep clone of the session;
  the `sig` covers every input (R2-F24, #18; MP-7).
- **Spec first:** `tests/spec-124-wiring-steps.js` part 1: (a) `wpInput(level).doc` deep-equals `blInput(level).doc` on
  the practice flat and the wiring fixture; (b) moving a node of a drawn via path changes `sig` (today it does not:
  `08ob:104-105`); (c) moving an engine-generated box changes `sig`; (d) an unchanged plan gives the same `sig` twice.
- **Code:** `wpInput` in `src/08oi-wf-passes.js`; `blInput` becomes `return wpInput(level)` (kept for its callers);
  `sig` = FNV over the registry paths the step declares in `reads` (P4 §2.2) plus the via paths' nodes.
- **Gate:** G-npm, G-70, EG = (the engine sees the same input), G-W1, G-glob. Expected and recorded: every stored
  `bl.run` sig differs once (a new hash function input), so every existing `gen:'bl'` record reads stale once; spec-98's
  stale checks are updated in this step with that note.
- **Done:** spec-124 part 1 green; `grep -n "JSON.parse(JSON.stringify" src/08ob-wf-engine.js` shows no session clone.

### Step 5. The store moves behind the accessors (part 1b, phase B)

Three commits, in order. Each has the same gate.

**5a. Store, migration, shadow.**
- **Spec first:** `tests/spec-119-topo-migrate.js`: (a) the practice flat, the wiring fixture, W0's mixed-shape fixture and
  a `to-planner` output file migrate to a `vrg-topology` v1 block with the report codes of §2.5 and no lost fact (every
  1.x field has its record; a counted table per fixture); (b) a second load of the migrated file runs no migration;
  (c) the round-trip spec (W0) still deep-equals on every fixture; (d) **shadow agreement** (W1-Q1 A): the shadow fields
  written on save equal what the store derives, and an older build's reader (the step-0 `dist/` kept as
  `tests/fixtures/w0-build.html`) loads the saved file with the same `d.up`/`ctl`/`meet`; (e) `data.topology.version: 2`
  and `format: 'x'` are refused with a message naming both, and the workspace is unchanged (#36);
  (f) dangling 1.x refs give `migrate.dangling`, never a link.
- **Code:** `src/01e-topo-migrate.js`; the store in `01d`; registry rows `topology.links` Q, `topology.cableRuns` V,
  `topology.overrides` Z, `autoruns` S; the accessors switch from fields to the store; the writers (`upSet`, `lswLink`,
  `jbMeet`'s `meet` write, `ldSetLeader`, `viaSet`, `08oc:41`, `08m:63-70`) call `linkSet`/`nodeSet`. Load paths:
  `sessionObj`/`applyProjectData`/`restoreSession` (`12-boot`), `bLoad` (`11-controls.js:249-252`),
  `importProjectFile` (`12-boot.js:279`) all call `tmgMigrate` once.
- **Done:** spec-119 green; the raw-read lint of spec-118 still green with the store in place.

**5b. Propagation and the one delete.**
- **Spec first:** `tests/spec-120-topo-propagate.js`: (a) deleting a device leaves no reference anywhere in the document
  without an issue (`feed.orphan`, `control.lost`, `circuit.member-removed`, …; R1 §5 check 6, #32); (b) a box moved in
  plan, in the wall view and by the gizmo keeps its glued nodes (R1 §5 check 5); (c) a copied device keeps no link, no
  `ref`, no `genId` (R4-F21, #15); (d) a switch in a door slot can be dragged away and its slot freed with `slot.freed`
  (R2-F26, #37); (e) a socket, sensor or window-slot switch follows its opening (R2-F4); (f) the four delete doors produce
  the same document for the same selection; (g) each of these is one undo step.
- **Code:** `moveRecord`, `removeRecord`, `copyRecord`, `refPrune` in `01d`; callers as listed in §3.3; the verb
  `record.delete`.
- **Done:** spec-120 green; `spec-29-autolink`, `spec-04-path-edits`, `spec-30-place-snap` green.

**5c. Derivations off the records.**
- **Spec first:** in `spec-119`: (g) a hand-set switch type survives `lswLink`, `lswGroup`, `lswUnlink`,
  `lswSuggestApply` (#13, R2-F5; today `typeFix` is never set); (h) deleting a lamp updates `swTypeOf` and `jbSizeOf`
  with no write; (i) `roomsOf(c)` equals today's stored `c.rooms` on the fixtures.
- **Code:** `swTypeOf`, `jbSizeOf`, `roomsOf`; the type and size editors write `nodes[].override`; `lswRetypeAll` and
  `jbResize` stop writing records (they become autowork parts in step 12, which until then are no-ops reported as such).
- **Gate (5a–5c):** G-npm, G-70, EG =, G-W1, G-glob, round-trip and id-stability specs.

### Step 6. Engine trace hooks (R3 seam 2; G7)

- **Goal:** the engine reports every decision P4 §3.1 lists, without changing a result.
- **Spec first:** `tests/spec-121-engine-trace.js`: (a) `plan()` with and without `cfg.trace` gives deep-equal `R` on the
  EG plans; (b) every leg's node list appears in a `route.commit` entry, in commit order (G7's test); (c) every drop has
  exactly one `sp.choose` entry with `why.rule` in `nearest|tree|reach|ceil`; (d) every `treeBad` warning has a
  `tree.reject` entry with the same ids; (e) two runs give deep-equal traces (determinism, needs step 0's tie-breaks);
  (f) the trace uses only §2.2 keys, never a bare node index (R3-F18).
- **Code:** `tools/baseline/trace.js`; hooks in `plan.js` at `:88-91`, `:104-139`, `:117`, `:142-143`, `:194-205`,
  `:713-717`; `BASELINE_MODS` gains `trace`.
- **Gate:** G-npm, G-70, EG =; **new EG column `trace`** recorded once (the hash of the trace entries per plan) and held
  from here on; G-W1, G-glob.
- **Done:** spec-121 green; `node tools/baseline/run.js` (the CLI) prints the same output as before.

### Step 7. The run-log format and the step contract

- **Goal:** `vrg-run-log` v1 exists with a refusing reader; steps can be defined, run, stopped, scrubbed and saved.
- **Spec first:** `tests/spec-123-runlog.js`: (a) `runlog.read` refuses `format !== 'vrg-run-log'` and `version > 1`
  with both named; (b) `fold(run, i)` for i = 0…n is monotone and `fold(run, n)` equals `products`; (c) `diff(a, b)` is
  empty for two runs of the same input and names the first differing `i` otherwise; (d) a dummy step defined with
  `defineStep` writes only `data.autoruns`, never the model (the registry's owner check, R-own); (e) `stepStop` saves
  `stopped` and `stepAccept` refuses a stopped run of a non-`partial` step; (f) `data.autoruns` keeps newest + newest
  accepted per step and level (X4); (g) save/load round-trips the records.
- **Code:** `tools/baseline/runlog.js` (bundled); `src/05cc-steps.js`; bus events `run.entry`, `step.stale`.
- **Gate:** G-npm, G-70, EG = (incl. `trace`), G-W1, G-glob.
- **Done:** spec-123 green.

### Step 8. Pass 1 lifted (R3 seam 1)

- **Goal:** `pathway(…)` is its own function; `plan()` calls it unchanged.
- **Spec first:** `tests/spec-122-engine-passes.js` part 1: (a) `pathway()`'s graph equals the graph `plan()` built
  before (nodes, edges, kinds, bans) on the EG plans; (b) **key stability**: moving one socket in room F changes only
  node keys of room F (R3 seam 1; today the whole graph renumbers, `network.js:75-79`); (c) the pathway step's run
  record has `sp.make`, `edge.ban`, `edge.cross` entries and its `products.nodes/edges`.
- **Code:** `tools/baseline/pathway.js` (`plan.js:56-91` moved whole, drop groups `:36-46` as input); `plan.js` calls it;
  `defineStep('pathway')` in `08oi`.
- **Gate:** G-npm, G-70, EG = (incl. `trace`), G-W1, G-glob; spec-100 green.
- **Done:** spec-122 part 1 green.

### Step 9. Pass 3: stable products (R3 seam 3, R3-F4)

- **Goal:** every box and pipe comes from `leg()`/`mk()`, the box set is fixed before the leg walks, and products carry
  §2.2 keys.
- **Spec first:** `spec-122` part 2: (a) the riser legs (`plan.js:524-528`) and the prepared-route boxes and legs
  (`:552-556`) come from the same two closures; (b) no `mk()` call happens inside a leg walk (`:408`, `:450-453`, `:457`,
  `:466`, `:473`); (c) two runs give the same `pk` set; moving a socket changes only keys in its room; (d) `R.boxes` and
  `R.legs` keep their 1.x shape and fields for `08oe`, `08od` and the 🧶 scope (R3-F18).
- **Code:** `tools/baseline/conduits.js`; `plan.js` delegates; `wpKeyMap` in `08oi` maps engine products to keys.
- **Gate:** G-npm, G-70; EG `leg`, `box`, `checks`, `unreached`, `warn`, `takeoff` identical (they are position-based);
  `trace` may change order **only** in `box.make` entries (recorded once, Founder-visible in the commit); **new EG
  column `pk`**; G-W1 (spec-103 leaders, spec-99 alosztó read box ids: checked here), G-glob.
- **Done:** spec-122 part 2 green.

### Step 10. Pass 2 is the rest (R3 seam 4)

- **Goal:** `plan()` is the composition of the three passes; the trunk choice closes pass 2 (R3-Q5 A).
- **Spec first:** `spec-122` part 3: (a) `conduits(wiring(pathway(x)))` deep-equals the old `plan(x)` result on the EG
  plans; (b) the wiring pass's products are `loads` and `channel` (cable-on-edge sets) and its trunk entries carry
  `why.pass:'trunk'`; (c) the wiring step's record matches P4 §3.2's shape.
- **Code:** `wiring()` in `plan.js` (`:93-310`); `defineStep('wiring')`, `defineStep('conduits')` in `08oi`.
- **Gate:** G-npm, G-70, EG = (all eight columns), G-W1, G-glob; spec-98 §6 (CLI ↔ bundle) where the CLA fixture is
  present.
- **Done:** spec-122 green.

### Step 11. The passes run, are accepted and replace the 1.x write-back (R2 seam 3; P4 1c)

- **Goal:** ⚒ Pályák and 🧶 Vezetékek become step runs with accept; `BL_LAST`, `BL_DROPS`, `blClear`, the `gen:'bl'`
  re-creation and the refill loop go.
- **Spec first:** `spec-124` part 2: (a) running the three steps stores three records and changes nothing in the model;
  (b) accept writes paths, boxes and `cableRuns` as **one** journal group; undo restores the model and sets the run back
  to `done` (P4 §3.3); (c) **re-accept reconciles by `pk`**: a re-run with nothing changed updates zero records and keeps
  every id; a re-run after moving one socket touches only that room's products; (d) the error gate reads the run being
  accepted (R2-F25, #38); (e) the `topology` feed part runs first and every refused `up` is an issue, never a silent loss
  (R2-F25, `08od:101-103`); (f) **BOM parity**: on the practice flat and the wiring fixture, the BOM after accept equals
  the BOM after today's ⚒ + 🧶 (with W0's MP-1 fix) row by row, and each engine row names its source `run:S…`
  (P4 §2.1 "one source per circuit").
- **Code:** accept and `wpReconcile` in `08oi`; `blRun` shim; `upUnreached`, `upSuggest`, `ldMasters`, `08oc:86` read
  `runLatest`; the ⚒ and 🧶 actions call `exec('step.run'|'step.accept', …)`.
- **Gate:** G-npm, G-70 (the wiring fixture's render unchanged: the same records), EG =, G-W1, G-glob, the round-trip and
  id-stability specs.
- **Done:** spec-124 green; `grep -n "BL_LAST\|BL_DROPS" src` finds only the shim.

### Step 12. The topology autowork as runs (Q-R2-5 A, R2-F9)

- **Goal:** the suggesters and the hidden writers become named parts of the `topology` step, each with a run record and
  an accept.
- **Spec first:** `tests/spec-126-topo-runs.js`: (a) **suggester snapshots** (R2 §5 check 2) on the practice flat, taken
  at step 0 and frozen in the spec: `wfwPlan`, `lswSuggest`, `elpSuggest`, `upSuggest(...).map`, `ldMasters`, `trayRows`
  equal the products of the corresponding parts; (b) each `why` the suggesters compute is kept in the entry (R2-F8; today
  `upFill` stores only `{id, room}`); (c) `lswReseat` no longer runs on pointer-up; a moved door makes the slot switch
  stale with `slot.moved`, and the `topology` part `reseat` moves it on accept (R2-F9); (d) `lswRetypeAll` and `jbResize`
  are parts that write only `override`-free derived values, i.e. nothing; their run lists what changed in the derived
  view; (e) `cprActivate`/`cprChoose` give one undo step (R2-F30).
- **Code:** `src/08oj-wf-topo-runs.js`; the dialogs (`elpDialog` `08oa:111`, `lswSuggestDialog` `08l:104`,
  `ldMastersDialog` `08oe:95`) show the part's run table and accept through `exec`.
- **Gate:** G-npm, G-70, EG =, G-W1, G-glob.
- **Done:** spec-126 green.

### Step 13. Overrides (§2.4, X7; P4-Q4 A)

- **Goal:** corrections of products are stored as inputs and survive a re-run.
- **Spec first:** `tests/spec-125-overrides.js`: (a) `override.set` on a pipe size → re-run → the pipe has that size and
  the run has a `pin` entry naming the override; (b) **determinism around a pin**: `runlog.diff(before, after)` names no
  entry before the first `pin` (P4 §3.3); (c) a suppressed box is absent after re-run and its runs pass through;
  (d) an override whose product key vanished is listed with `override.orphan` and kept; (e) a size below fill gives
  `override.conflict` (err) and accept answers `needs-confirm` (W1-Q4 A); (f) **edit capture** (W1-Q2 A): moving an
  accepted box with the normal drag creates a `shift` override; the next re-run and accept leave it where the user put
  it; (g) a feed pin made in the wiring viewport writes a `feed` link `fix:true`, not an override; (h) undo of an
  override restores the previous run state.
- **Code:** `src/08tf-tpo-override.js`; the conduits pass applies overrides at the points §2.4 names; `ovrCapture` hooks
  `moveRecord` for records with `bl.pk`.
- **Gate:** G-npm, G-70, EG = (no override on the EG plans), G-W1, G-glob.
- **Done:** spec-125 green.

### Step 14. The pass viewports: replay, scrub, stop (P4 §2.2, §3.3; TV11)

- **Goal:** one viewport per pass, live in its own window and headless as SVG.
- **Spec first:** `tests/spec-127-pass-view.js`: (a) each step's `view(doc, run, at)` returns a def that `viewRender`
  renders without the main canvas (jsdom, no `#plan` element needed); (b) the SVG at `at=i` contains exactly the products
  of `fold(run, i)`; (c) the circuit filter shows only that circuit's legs and pipes; (d) a stale run's def carries
  `stale:true` and the render dims it (TV contract rule 2's wording `'elavult — futtasd újra'` kept); (e)
  `node tools/pass-view.js` on the practice flat writes three SVGs whose hashes are committed (new goldens for this
  pack, not part of the 70); (f) `tpoPassWin('wiring')` in jsdom opens a child document written by the opener and
  updates on `run.entry`.
- **Code:** `src/08te-tpo-passes.js`; `tools/pass-view.js`; verbs `run.scrub`, `run.play`, `run.stop`, `step.window`.
- **Gate:** G-npm, G-70, EG =, G-W1, G-glob; the pass-view hashes.
- **Done:** spec-127 green; `docs/browser_verification_checklist.md` gains the three windows under `file://` and served
  (X8), checked by hand once.

### Step 15. The Topology View editor on the store (TV0–TV10; P4 §5 W1 row 1d)

- **Goal:** the topology step's editor, built WP by WP from `docs/topology/WP-TV*.md`, with the X10 amendments.
- **Order:** TV19 A (GO ROUTE §2 Q7): TV0 → TV1 → TV2 → TV9 → TV10 (read-only, now on run records), then TV3 → TV4 → TV5
  → TV6 → TV7 → TV8. Before TV3 and TV5, ask the Founder TV03 and TV18 (GO ROUTE §2 Q9).
- **Spec first:** each WP's own spec as its WP file names it, plus in every one: the view writes only through verbs
  (`exec` journal shows every write), and the CK lines for a G-item not built (`'a motor még nem követi (G<n>)'`).
- **Code:** `08t`…`08td` as the TV pack names them (README §4).
- **Gate:** G-npm, G-70, EG =, G-W1, G-glob; TV2 and TV10 checkpoints of `docs/topology/README.md` §5 (TV10: the
  Csövek tab says what the conduits run says, number for number).
- **Done:** every TV WP spec green; `docs/topology/README.md` §8 status updated.

### Step 16. The MCP wiring read (MCP Q-19; §1.6)

- **Goal:** an agent reads the store and the run records, as the viewports do.
- **Spec first:** `tests/spec-128-wiring-read.js`: (a) `exec('plan.wiring', {level:'L0'})` on the practice flat after
  the three runs returns §2.3's shape, `basis:'live'`; (b) `inspect_wiring {file}` over the same project saved to disk
  returns the same `topology` and `runs` (deep-equal) with `basis:'at-save'`; (c) filters `circuit`, `step`, `upTo`,
  `what`, `limit` behave identically in both doors; (d) a file with `vrg-run-log` version 2 or an unknown `topology`
  format is refused with both named (`isError:true`); (e) `plan.wiring` has risk `read` and needs no confirm; (f) the MCP
  tool's `inputSchema` rejects an unknown argument (`shared/mcp-stdio.js` validator, -32602).
- **Code:** `src/08tg-wiring-read.js`; `tools/mcp-planner.js` (server `vrg-planner`, tool `inspect_wiring`, annotations
  `readOnlyHint:true`); one `.mcp.json` entry `"vrg-planner": {"command":"node","args":["Planner/projects/varler-planner/tools/mcp-planner.js"]}`.
- **Gate:** G-npm, G-70, EG =, G-W1, G-glob; `node --test shared/test/mcp-stdio.test.js` green.
- **Done:** spec-128 green; `docs/mcp/DECISIONS.md` Q-19 gets a line "built in W1 step 16" (the only doc edit outside
  this pack, made by that step).

### Step 17. Retirement and the wave's parity (§5)

- **Goal:** remove what W1 replaced, only after every gate in §5 holds.
- **Spec first:** `tests/spec-129-w1-retired.js`: the retired names are absent from `dist/` (`BL_LAST`, `BL_DROPS`,
  `blClear`, `blApplyRoutes`, `blApplyWires`, `connectivity`, `addBoxOnPath`, the `upFill` refill loop, the coordinate
  match `anchorNode(graph,dv.x,dv.y)`), and the specs that drove `w.blRun` call `exec('step.run', …)` instead.
- **Code:** deletions; spec-98…spec-105 moved from `blRun` to `exec`.
- **Gate:** all of §5.
- **Done:** the wave report: suites and checks count, golden 70/70, EG table per plan, the pass-view hashes, the list of
  retired names, and the open W1-Q answers.

---

## 5. Parity and retirement

Nothing is removed before step 17, and step 17 removes only what all of these gates hold for:

1. **G-npm, G-70 and the W0 wiring fixture** byte-identical.
2. **G-EG**: every column (`leg`, `box`, `checks`, `unreached`, `warn`, `takeoff`, `trace`, `pk`) identical to the values
   recorded at steps 6 and 9, on the practice flat (every level) and every spec-100 synthetic plan (R3 §5 items 1–3).
3. **BOM parity** (step 11 f) on the practice flat and the wiring fixture.
4. **Suggester snapshots** (step 12 a; R2 §5 check 2).
5. **Run-log determinism**: two runs deep-equal; a pin changes nothing before it (P4 §5 W1 "New checks", G7).
6. **Propagation**: no reference without an issue after any delete; glued nodes follow in plan, wall view and gizmo
   (R1 §5 checks 5–6).
7. **Migration fixtures**: the mixed shape and the CLI files load to the same model as W0 loads them, plus the store
   (P4 §5 W1 "New checks").
8. The round-trip and id-stability specs, and the shadow agreement (W1-Q1 A).
9. The P4 §5 W1 parity spec list (G-W1).

| retired in step 17 | replaced by | gate it needs beyond 1 and 9 |
|---|---|---|
| `BL_LAST`, `BL_DROPS` (`08ob:23`, `:127`) | `runLatest`, `runlog.diff` | 2, 5 |
| `blClear` and the `gen:'bl'` re-creation in `blApplyRoutes` (`08ob:170-199`) | `wpReconcile` | 2, 3, 8 |
| `blApplyWires`' section writes (`08ob:212-223`) | `cableRuns` | 3 |
| the `upFill` refill loop (`08ob:183`) | the `topology` feed part, reported | 4 |
| the stored `swType`, `gang`, `jbSize`, `c.rooms`, `swMap` as facts | the accessors' derivations + `override` | 4, 7, 8 |
| `connectivity()` (R1-F10) | `refValidate` | 6 |
| the coordinate-coincidence matching (`anchorNode(graph,dv.x,dv.y)`, the auto-clip tolerance scan; R1-F2) | `REFS` and `moveRecord` | 6 |
| `pruneLinks`, `setLink`, `addLink`, `devLinks`, `linkTargets` as the link API (R1 seam 2) | the link layer | 6 |
| `addBoxOnPath` (dead, R6 §4) | — | 1 |
| `blRun` shim | `exec('step.run')` | all specs moved |

Kept past W1 on purpose: `blInput` as a one-line wrapper until W4 (the CLI ↔ bundle parity in spec-98 calls it); the
`gen:'bl'` mark as provenance until W2 (§3.4); the shadow fields until file version 2 (W1-Q1).

---

## 6. Risks and open questions

### 6.1 Risks

| risk | where | guard |
|---|---|---|
| A topology read missed by the accessors breaks once the fields leave the records | step 5a | spec-118's raw-read lint runs in every later step; the shadow keeps older readers working (W1-Q1 A) |
| The engine adapter changes the engine's input silently | step 4 | spec-124 (a) deep-equals the old and new input before the store moves (RT2-20's order) |
| Positional `X…`/`C…` ids change order in step 9 and a Planner reader depends on them | `08oe:26-27,76-87`, `08od:65`, `08ob:204-206` (R3-F18) | spec-122 (d); spec-103, spec-99 in G-W1 |
| Graph keys tied to room edges orphan overrides when a room is reshaped | §2.2 | reported `override.orphan`, never applied to a wrong product (P-5); the anchors of W2 re-solve edges by `t` (P4 §1.4) |
| The `about:blank` window trick fails in a browser | X8 | browser checklist line (step 14); fallback is P4-Q6 B's static SVG through `tools/pass-view.js` |
| `sig` over more inputs slows large plans | step 4 | measured on the practice flat in the step report; FNV over the declared `reads` only |
| The snapshot undo and the journal disagree on one record | step 2 | spec-117 (c); W1 verbs never call `pushUndo`, 1.x code never writes a W1 collection (the registry owner check) |
| Run records grow the file | §2.2 | newest + accepted per step and level only (X4); the run log is a cache a reader may drop |
| The determinism the overrides rely on breaks on symmetric plans | R3-F17 | step 0's tie-breaks are a prerequisite; spec-121 (e) |

### 6.2 Questions already in the batch (referenced, not re-asked)

P4-Q1 (one trail format) · P4-Q2 (wiring before conduits) · P4-Q3 (journal not saved) · P4-Q4 (a pin re-runs at once) ·
P4-Q5 (stale runs are priced and marked) · P4-Q6 (live windows + headless SVG) · P4-Q7 (staged file shape) · R3-Q1
(strangle), R3-Q3 (engine golden), R3-Q4 (folded into P4-Q1), R3-Q5 (trunk at the end of pass 2), R3-Q6 (the
szobadoboz is the service-point box) · Q-R2-2 (typed links), Q-R2-3, Q-R2-4 (reach ends), Q-R2-5 (named autowork),
Q-R2-6 (mixed-shape migration). From GO ROUTE §2, W1 needs only Q7 (TV19, before step 15) and Q9's TV03 and TV18 (before
TV3/TV5); the job, the features, the router ambition, the licence and G1–G6/G8 do not block W1.

### 6.3 New questions for the Founder

**W1-Q1 · What older builds see in a file saved by W1.**
An older Planner build loads only its known collections (`11-controls.js:252`), so it would drop `data.topology` and,
once the fields are migrated off the devices, lose the betáp-fa, switching and boxes without a word.
- **A (recommended):** on save, W1 also writes the 1.x topology fields as a **derived shadow** of the store (`d.up`,
  `d.ctl`, `d.meet`, …). A W1 reader ignores the shadow when `data.topology` exists; a spec keeps the two equal. The
  shadow ends with file version 2 (W2, P4-Q7 A).
- B: write the store only. An older build opening a W1 file loses the topology.
- C: bump the file version now, so an older build refuses W1 files (P4-Q7 C's direction, a wave early).

**W1-Q2 · What a hand edit to an automatically made box or pipe means.**
- **A (recommended):** every edit to a record that came from a run (move, resize, delete) is recorded as an override at
  once, shown with a "kézi" mark and listed per step; a re-run keeps it; one click drops it.
- B: only the explicit correction tools make overrides; a plain edit is undone by the next re-run, with a report naming
  it.
- C: the first edit detaches the record from the run; re-runs never touch it again (and never update it).

**W1-Q3 · How far the agent's wiring read reaches in W1.**
- **A (recommended):** the in-page verb `plan.wiring` and the MCP tool `inspect_wiring` over a **saved** project file now;
  reading the live open tab comes with W4's `vrg-link` v2.
- B: the in-page verb only; no MCP tool until W4.
- C: the live tab now, through the 1.x relay (needs W0's relay gate; built on the `commands` table that W4 retires).

**W1-Q4 · When a correction and a re-run disagree** (a pinned pipe size the new cables no longer fit, a suppressed box
a new circuit now needs).
- **A (recommended):** the correction wins; the run reports `override.conflict` as an error, and accepting needs an
  explicit confirm that shows the conflict.
- B: the run wins; the correction is set aside as orphaned, with a report.
- C: the run is refused until the user resolves the conflict.
