# Planner 2.0: examination, red team, god's view, core rebuild

*Opened 2026-12-09 in a cloud session (branch `claude/confident-thompson-3gsnlp`), on the Founder's ruling of the same
day. This is the program, not a build pack. Each phase gets its own pack when it starts. Nothing in `src/` has
changed for it.*

## 0. The ruling (the Founder, 2026-12-09)

Asked how the Planner MCP should treat pointer tools and confirmations, the Founder answered with the direction for
the whole program. In summary:

- **Turn the program inside out before building on it.** Take the Planner and its tools down to their parts, review
  them part by part, and build them up again at the end. The Planner suffers most from patch-after-patch
  development. It needs a professional overhaul, an examination and a core rebuild as **2.0**.
- **The Planner is the crown jewel.** It connects, directly or indirectly, every other work-related function. So
  the program also needs **a red team** and **a wide-start god's view** of all of it.
- **The wiring workline comes first, inside it.** First we need to finish a workline on the **dual source of truth**:
  geometry on one side, the topological conduit-and-wiring phase on the other, with **an interactive editor** for it.
  The MCP's wiring surface (MCP pack Q-19) is decided in that context.
- **The lost three-pass and PCB-router sessions are a rebuild.** Dig in the cloud sources for what is left, but build
  them anew with their own editor, in line with everything discussed before.
- **Two standing rules for everything the program builds:**
  - **Every part of the process has its own viewport or display.** For now that can be separate headless windows,
    one per part. Later it becomes one grand unified console: a controller display board with every step plugged in.
  - **Every part that has an editor also has autowork.** The computer does the work automatically instead of the
    user doing it by hand, and the user follows every automatic step visually.

## 1. Principles (the ruling, made checkable)

| # | Principle | What a reviewer checks |
|---|---|---|
| P-1 | **Dual source of truth.** Geometry (walls, faces, openings, positions) and topology (feeds, circuits, the betáp-fa, conduits, boxes) are two models. Each one is the authority for its own facts, and the link between them is explicit. | No fact is stored on both sides; a change on one side is propagated or reported, never silently lost. |
| P-2 | **A viewport per process step.** Each step (sketch → walls → rooms → endpoints → topology → pathway → wiring → conduits → quantities → sheets) can be shown on its own surface. | The step's state can be rendered without the rest of the UI: a headless window, a page, or a panel of the future console board. |
| P-3 | **Autowork with a visible trail.** An editor's automatic mode records what it does as steps, and the steps can be played back, scrubbed and inspected. | Every automatic result comes with its run log. The user can follow it step by step and stop or override at any step. |
| P-4 | **One command surface.** The user, the phone, the console board and agents (MCP) drive the same registered actions and read the same state. | No second engine, no raw-JS back door. A capability an agent needs is a registered action first. |
| P-5 | **Nothing silent** (the GO WIRE rule). | An unreachable member, an unknown type or a fallback is reported, never dropped. |
| P-6 | **Formats carry `{format, version}`** (repo `CLAUDE.md`). | Every new export, including the three-pass export, opens with them, and its reader refuses an unknown format. |

## 2. What already exists to build on

Read these before writing anything new. They are the earlier rounds of exactly this examination.

| Document | What it holds |
|---|---|
| `docs/planner_1.0_review.md` | The backend review: five overlapping device taxonomies, open-bag records, two surface editors that are one program written twice, deep-clone undo, a render with no scheduler, persistence drift, scattered constants, and a proposed 1.0 architecture with a migration order |
| `docs/2_0_architecture.md` | The tool taxonomy, three pages per tool (Minimal / Controls / Configurator) and the phone protocol. A design only; not built |
| `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/PRIMER.md` | The module map, the invariants, and why things are the way they are |
| `docs/wiring_pipeline.md`, `docs/workflow/WIREWAY_AUDIT_2026-10-18.md`, `docs/workflow/MONEY-PATH-AUDIT_2026-10.md` | The wiring engine as built (T0–T6), its red-team audit, and the money-path findings MP-1…MP-18 |
| `docs/topology/` | The Topology View pack (TV0–TV12), the engine gaps G1–G8 and TOPO-Q-001. This is the topology half of P-1 |
| `docs/mcp/` | The Planner MCP pack (MCP-0…3, Q-01…Q-19). It is **on hold** for this program (§5) |
| `docs/simple-ui/`, `docs/ui-tidy/`, `docs/views/` | The Simplified UI, the UI audit, the Views V1–V9c |
| `GO-ROUTE.md` (repo root) | The router ambition (PCB-style), the three passes, the pass Viewer, the Rajztár D11/D12 hand-off |

### 2a. The dig for the lost sessions (2026-12-09)

Sources searched: every page of this account's cloud and Remote Control session list (back to 2026-09-05), the
transcripts of eight candidate sessions, every remote branch, and the repo.

**Verdict: no design or code for the three passes or for a PCB-router port exists in this account or in git.**
Only plans and briefs do.

- **What exists:**
  - GO-ROUTE.md (`51654da7`): FreeRouting, Specctra DSN, rip-up-and-reroute, PathFinder and push-and-shove, named as
    ideas to study.
  - The Topology View pack (`f67895f5`): G8 "negotiated congestion / rip-up" as future work, and the PCB ↔ Planner
    word list.
  - The Rajztár commit `2c448374` (2026-11-17, which wrote GO-ROUTE §0.5).
  - The existing two-button engine ("Pályák kiszámítása" for conduits and boxes, then "Vezetékek" for cables). This
    is the built precursor of passes 1 + 3 versus pass 2.
- **Where the trail goes:** the GO WIRE hand-off of 2026-10-18 went to **account B** ("we continue on another user
  like we used to, same PC, same H:"), and T0–T6 was committed from there. The 2026-11-17 Rajztár session is not
  in this account either. If anything unfinished exists, it is in account B's local transcripts
  (`home\claude-account-b`, `.claude\projects\*\*.jsonl`, likely between 10-24 and 11-17) or in uncommitted files
  in its worktrees on H:. Only a local H: session can read those.
- **Per the ruling, the work is a rebuild either way.** Anything found on H: is input to the P-1 workline, not code
  to restore.

## 3. The phases

```
P0  Census ............ the facts, by a script (done: tools/census.js)
P1  Part-by-part review  one subsystem family at a time (§4), against the principles
P2  Red team ........... an independent reviewer that starts with no knowledge of the project
P3  God's view ......... one interactive page: every subsystem, every data flow, every outside tool
P4  2.0 core design .... the model (P-1), the step pipeline (P-2), autowork (P-3), the command surface (P-4)
P5  Rebuild in waves ... the dual-source-of-truth wiring workline first, then the rest by the P4 plan
```

Each phase ends at a ⏸: the Founder sees the result and answers its questions before the next phase starts.

### P0: Census (built 2026-12-09)

`node tools/census.js` writes `docs/planner-2/census/census.json` (`{format:'planner-census', version:1}`) and the digest
`CENSUS.md`. It needs `npm ci` and a build for its live half (the action registry booted in jsdom).

At commit `261f3a6e` it measured:
- **92 modules, 22 928 lines, 2 609 top-level names in one shared scope;**
- **317 registered actions** (184 plain, 110 starting a pointer tool, 8 file outputs, 7 dialogs, 6 DOM clicks,
  2 confirms) and **122 specs**;
- 18 one- and two-letter globals;
- **`devices` is written from 15 modules and `paths` from 7.**

These figures are the starting point of P1, not its conclusions. One thing already stands out: 110 of the 317
actions start a pointer tool. That explains why the MCP pack's Q-04 could not be answered without this examination.

## 4. The P1 review order: subsystem families

From the census, grouped by subject (lines are source lines; actions are the registered actions each family declares):

| Family | Modules | Lines | Actions | Notes for the reviewer |
|---|---:|---:|---:|---|
| Core & model | 6 | 1 912 | 0 | `02-state` is read by 83 modules and `00-core` by 56. The model's invariants live here or nowhere |
| Electrical domain | 18 | 4 831 | 105 | the largest family; endpoints, circuits, rooms, hardware, RF, needs, lamps |
| Workflow & wiring | 23 | 2 854 | 31 | plus the engine `tools/baseline` (25 files, 3 859 lines) bundled into the build; **the P-1 workline lives here** |
| Rendering & views | 6 | 2 571 | 5 | `04-render` is the largest module (1 193 lines) |
| Actions, shell & UI chrome | 14 | 2 554 | 126 | the command surface (P-4) and three UIs (classic, shell, Simplified) |
| Links & devices | 7 | 2 202 | 15 | the phone, the CYD, the gamepad, QR. The future console board connects here |
| BRIDGE stack & layers | 4 | 1 971 | 21 | |
| Surface editors | 4 | 1 635 | 2 | the 1.0 review's "the same program written twice" |
| Interaction | 1 | 820 | 0 | pointer and keyboard, for every tool |
| Cinema & villany | 4 | 797 | 6 | |
| Sketch import, slab, req, preview | 5 | 781 | 6 | the Sketcher hand-over from the phone |

Recommended order: **Core & model → Workflow & wiring → Electrical domain → the rest.** P-1 sits on the first two,
and the wiring workline goes first in P5.

Each family's review answers the same questions:
1. What the family is responsible for.
2. Which model collections it writes.
3. Where it breaks P-1…P-6.
4. What 2.0 keeps, merges or drops.

It also lists the tests that pin its behaviour, so the rebuild can prove parity.

## 5. What this changes for the work already planned

- **The Planner MCP pack (`docs/mcp/`) is on hold.**
  - Its in-page API (MCP-0) would be written against the 1.x action registry that P4 redesigns.
  - Its shape (one command surface, actions and dialogs as the agent's verbs) carries into P4 as P-4.
  - The repo-level MCP work stays valid: `shared/mcp-stdio.js` and `.mcp.json`.
- **MCP Q-19 (the wiring read surface)** is not built on `BL_LAST` as it is. It is decided in the P-1 workline: the
  agent reads the dual-source-of-truth model and its run log, the same data the pass viewports show.
- **GO ROUTE** keeps its questions (§2 there), which are asked when the wiring workline starts. Its three passes
  become three of P-2's process steps, each with a viewport and autowork (P-3). Its G7 (the run log) is no longer
  "tiny": it is P-3's foundation.
- **The Inventory's Planner import** (`Inventory/docs/MCP-SCOPE.md` §4) does not know the Villany Stack endpoints.
  P1's Electrical-domain review owns the fix: one device taxonomy (1.0 review §2.1) that the Inventory reads too.

## 6. Open questions (A recommended)

**PL2-Q1: the order of the examination and the wiring workline.**
- **A** P0–P3 first (the examination, a few sessions), with the dual-source-of-truth design drafted alongside as part
  of P4. The wiring editor is then the first 2.0 build wave. The examination tells the workline what it may rely on.
- B The wiring workline first, on the 1.x engine; the examination afterwards.
- C Both at once, in two parallel sessions.

**PL2-Q2: how 2.0 replaces 1.x.**
- **A** Strangler: the 2.0 core grows beside 1.x inside the same single-file build, and takes over subsystem by
  subsystem. Each wave proves parity with the 70 golden renders and the specs before 1.x code is removed. The
  product keeps working throughout.
- B Clean room: a new codebase that reads `.vplan.json`; 1.x is frozen until 2.0 is complete.
- C A new core in ES modules (a real module system, no shared scope) bundled to one file, with ported subsystems.
  This could be combined with A.

**PL2-Q3: how the red team (P2) is run.**
- **A** As in the wireway audit: an independent agent with no project knowledge attacks each family's review. Every
  finding it makes is verified against the code before it is recorded.
- B A second Claude account or a separate session, with the review documents only.
- C Both.

**PL2-Q4: the god's view (P3).**
- **A** One published interactive page with three zoom levels: the VRG tools around the Planner, the subsystem
  families with their data flows, and each module from the census. It is regenerated from `census.json`, so it
  stays true. It also goes into `Archive/`.
- B A static document with diagrams.
- C Built straight into the future console board.

**PL2-Q5: the codephrase.** **A** `GO PLANNER2` → a `GO-PLANNER2.md` at the repo root that points here · B fold into `GO PLANNER` · C none.

### Answers (the Founder, 2026-12-09)

| Id | Answer | Effect |
|---|---|---|
| PL2-Q1 | **A**: examine first | P1–P3 run before any 2.0 build. The dual-source-of-truth (P-1) design is drafted alongside, inside P4, and the wiring editor is the first P5 wave |
| PL2-Q2 | **A**: strangler | The 2.0 core grows inside the same single-file build and takes over one subsystem at a time. Every wave proves parity (70 golden renders, the specs) before 1.x code is removed |
| PL2-Q3 | **A**: an independent agent | Each family review is attacked by an agent with no project knowledge, and every finding is verified against the code before it is recorded |
| PL2-Q4 | **A**: one interactive page | Three zoom levels, regenerated from `census.json`, published, and entered in `Archive/` |
| PL2-Q5 | **A**: `GO PLANNER2` | `GO-PLANNER2.md` at the repo root |

**Next:** P1, family 1 (Core & model), then family 2 (Workflow & wiring). Each family review is filed as
`docs/planner-2/review/R<n>-<family>.md`, and its red-team answer as `R<n>-redteam.md` in the same folder.

## 7. The P1 fork map (parallel local windows, 2026-12-09)

> **Superseded as the default by the night run (2026-12-09).** The Founder chose one continuous, unattended run from
> one terminal: `GO PLANNER2 NIGHT` (`GO-PLANNER2-NIGHT.md`) does W0, R1–R7 and D1 in sequence on its own worktree,
> then the synthesis, the god's view, the P4 draft and the wave-1 build pack, and collects every question in
> `night/DECISIONS-BATCH.md`. The windows below stay valid as the parallel alternative; the module scopes are shared.

The Founder runs P1 as parallel windows in the local H: checkout. **W0 coordinates and goes first.** It merges this
work into `main`, builds once and regenerates the census. The review windows then run side by side. Each one writes
only its own two files, and none builds or changes code.

| Window | Scope (census families) | Source lines | Files |
|---|---|---:|---|
| W0 | coordinator: merge, baseline, census, status table below, later P3 | — | this README §7 |
| R1 | Core & model + Interaction (`00*`, `01`, `02`, `03`, `11b`, `08-interaction`) | 2 732 | `review/R1-core-model.md` |
| R2 | Workflow & wiring, the in-app half (`08c`…`08oh`) | 2 854 | `review/R2-wiring-ui.md` |
| R3 | The wiring engine `tools/baseline/` (25 files), bundled into the Planner | 3 859 | `review/R3-wiring-engine.md` |
| R4 | Electrical domain (`05-totals`, `05h`…`05x`, `06a`, `06b`, `10`, `10b`) | 4 831 | `review/R4-electrical.md` |
| R5 | Rendering & views + Surface editors (`04`, `05z*`, `06c`…`06e`, `05b`, `06-`, `06f`, `07-`) | 4 206 | `review/R5-render-editors.md` |
| R6 | The command surface: Actions, shell & UI chrome + Links & devices (`05c`…`05e`, `09`, `11*`, `12`, `13`, `05f`, `05g`, `07a`…`07e`, `08b`) | 4 756 | `review/R6-command-surface.md` |
| R7 | BRIDGE stack & layers + Cinema & villany + Sketch import, slab, req, preview (`05l`…`05o`, `08r*`, `08s`, `08ca`, `08cb`, `08p`, `08q`, `05y`) | 3 549 | `review/R7-stack-cinema-sketch.md` |
| D1 | the dig: account B's local transcripts and worktrees, for the three passes and the PCB router (§2a) | — | `review/D1-account-b-dig.md` |

Each R window also writes `R<n>-redteam.md` (template in `review/TEMPLATE.md`).

**Status:**

| Window | Review | Red team | Notes |
|---|---|---|---|
| R1 | done: 27 (3 blocker · 12 major · 12 minor) | 17 confirmed, 0 refuted, 1 plausible | blockers F1, F2, F24 |
| R2 | done: 30 (2 blocker · 16 major · 12 minor) | 20 confirmed, 0 refuted, 0 plausible | blockers F1, F14 |
| R3 | done: 19 (0 blocker · 7 major · 12 minor) | 19 confirmed, 1 refuted, 0 plausible | F7 counted minor (major for the 2.0 export) |
| R4 | done: 22 (2 blocker · 13 major · 7 minor) | 18 confirmed, 0 refuted, 0 plausible | blockers F1, F3 |
| R5 | done: 24 (0 blocker · 11 major · 13 minor) | 17 confirmed, 1 refuted, 0 plausible | |
| R6 | done: 26 (2 blocker · 15 major · 9 minor) | 19 confirmed, 0 refuted, 1 plausible | blockers F1, F2 |
| R7 | done: 23 (0 blocker · 10 major · 13 minor) | 19 confirmed, 1 refuted, 0 plausible | |
| D1 | waiting for home | — | no account-B folder on the laptop; finish with `GO PLANNER2 NIGHT` (N8) at home |

## 8. P1 result (night run, 2026-12-10)

The full synthesis is `review/SYNTHESIS.md`: verdict, cross-family themes, live defects, the model ownership map, the
blockers and the ranked P4 questions.

- **Counts:** 171 findings, none withdrawn: **9 blocker · 84 major · 78 minor**. Red team: 134 claims, 129 confirmed,
  3 refuted, 2 plausible. D1 (the dig) is waiting for home.
- **Top 1, P-1 has no models:** geometry is split between the document and globals, and the link to topology is loose
  fields, coordinate coincidence and three follow rules (R1-F1, R1-F2, R2-F1, R5-F6, R3-F3).
- **Top 2, live data loss:** reloading an unsaved workspace wipes walls and devices and autosaves the wipe (R1-F24 =
  R6-F25, reproduced), beside wall duplication (R1-F6) and the lost storey height (R1-F7), both reproduced.
- **Top 3, MP-1 on quotes:** engine-wired cable is counted twice in the BOM, with an "undefined mm²" row (R2-F14 =
  R4-F19, reproduced), and the same shape breaks every circuit reader (R2-F22) and the CLI output (R2-F23).
- **Hotfix list (SYNTHESIS §3, H):** R1-F24 · R1-F6 · R1-F7 · R2-F14 + R2-F22 with the Q-R2-6 load migration · R3-F5 ·
  R2-F23 · R5-F18 · R5-F4 · R5-F17 · R6-F7 (gate phone control on pairing).
- **Next:** the Founder decides the hotfix pack (R1-Q7) and the eleven merged P4 questions (SYNTHESIS §6); P3, the
  god's view, follows.
