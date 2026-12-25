# VRG Stack: the layers, their rules, and their pages

*The charter. Each layer keeps its own natural rules. This file says what those rules are, where each layer's data comes from, and which human page shows it. Counts are from the v1 build on 2026-11-04; `out/STATUS.md` has the current numbers.*

```
          ┌──────────────────────────────────────────────┐   pillars (E): the vertical
  F  ──── │ Featured · Kirakat         what you can use   │◄─ dashed lines through every
  I  ──── │ Ideas · Ötletfa            why it exists      │   layer, one per real thing:
  Q  ──── │ Decisions · Döntések       what was asked     │   Planner, BRIDGE, Kapu,
  L  ──── │ DevLog · Fejl. vonalak     how work moves     │   Gömb, Council … (31)
  A  ──── │ Agentic · Ügynöki gerinc   what agents read   │  ◄── the central layer
  U  ──── │ Runtime · Futás            what agents did    │   (v2: recorded sessions)
  R  ──── │ DevRepo · Repó             what was committed │
  C  ──── │ Code · Kód                 where it lives     │
  G  ──── │ Data Globe · Adatgömb      the raw text       │
  K  ──── │ Kisokos · Handbook         the work knowledge │   (2026-11-21: not dev work)
  Z  ──── │ Codec · Tömörített réteg   the stack, folded  │
          └──────────────────────────────────────────────┘
```

Top = closest to the user (input and output). Bottom = closest to the raw material. The agentic backbone sits in the middle because both directions pass through it: a request comes down from F and is answered by agents that read A, then work in R, C and G.

---

## 1. Layer ↔ page pairs (the horizontal views)

Every layer should have **one interactive page** where a person sees that layer in its own order. ✅ means the page exists, ◐ means the layer is shown somewhere but not as its own view, and ✗ means there is no page yet.

| Layer | Its page today | State | The page it should have |
|---|---|---|---|
| **H Competence** (Hozzáértés, S20 2026-11-29) | Tudástérkép, `Stack/tudas.html` (2026-11-29; START R → C): pillars × actors, the level in each cell as a symbol and a colour, the one-head pillars first, then the ones with code nobody knows; a cell's evidence on the side | ✅ | — |
| **W People and roles** (Szereplők, S19 2026-11-27) | Ki kicsoda, `Stack/szereplok.html` (2026-11-27; START R → W): the people by role with the Kapu layers each may enter and the signature state, the accounts, the Council's seats with their agent, the lines each owns (pillars, open signals, last activity) and its load, the work no Head owns, the pillars only one recorded session touched, the business units; DRIFT.md §19 | ✅ | — |
| **F Featured** | VRG Desktop Dashboard (`notes/dashboard`) | ✅ | — (D5+ continues there) |
| **V Look** (Látvány, S17 2026-11-27) | Ruhatár, `Stack/latvany.html` (START R → V): every app's pages with the look each wears, the sync command where it drifted, the kit's components by use; DRIFT.md §17 | ✅ | — |
| **M Client jobs** (Munkák, S15 2026-11-27) | Munkanaptár, `Stack/munkak.html` (START R → U): each job as a bar from first file to last, its tools and total (codes only); DRIFT.md §15 | ✅ | — |
| **N Entry points** (Belépők, S11 2026-11-26) | Ajtótérkép, `Stack/ajtok.html` (START R → I): every door from START, the servers and programs, the VRG Asztal catalog and VRG Mobile, what each opens and whether that is still there; the code nothing opens; DRIFT.md §11 | ✅ | — |
| **P Tests and checks** (Próbák, S12 2026-11-26) | Tesztfal, `Stack/probak.html` (START R → P): every suite's recorded runs as a strip, failing first, the command that reruns it; DRIFT.md §12 | ✅ | — |
| **S Founder's asks** (Kérések, S13 2026-11-26; was K) | Figyelemtérkép, `Stack/kerdesek.html` (START R → Y): asks per pillar per week, the repeated asks as threads, the asks no commit followed; DRIFT.md §13 | ✅ | — |
| **J Signals** (Jelzések, S14 2026-11-27) | Jelzéstábla, `Stack/jelzesek.html` (2026-11-27; START R → J): one column per pillar, the worst first, each signal with the one thing that clears it and what it warns, the signals that went away in 14 days; the Viewer's ⚠ lights every warned node; DRIFT.md §14 | ✅ | — |
| **I Ideas** | Ötletfolyam, `Stack/lineage.html` (2026-11-09; the MindMap view of `VRG_idea_timeline.mindmap.json` stays) | ✅ | — (lineage river: time scrubber, ideas branch and merge, dormant ones greyed, springs = the inferred needs, click opens what it became) |
| **T Open work** (Teendők, S3 2026-11-25) | Füzértábla, `Stack/board.html` (S4, 2026-11-25; START R → L): each thread's open work with "looks done" and its evidence; DRIFT.md §9 | ◐ | the mark-done through the write gateway (a threads editor, S6 decisions-only today: a prompt meanwhile) |
| **E Pillars** (the threads) | Füzértábla, `Stack/board.html` (S4, 2026-11-25): one row per thread-pillar, reach squares, class, status from its F tier or hand status, drift, DevLog lines, built and beta lists | ✅ | — |
| **Q Decisions** | Döntésnapló, `Stack/decisions.html` (2026-11-09) | ✅ | — (every open question in one list, ranked by what it blocks; each A/B/C button and the custom answer copy a prompt for a fresh session; still to come: the answer written back to its file with the date, with approval, ROADMAP 2.7) |
| **L DevLog** | Füzértábla, `Stack/board.html` (the Thread Board's successor, START R → L) · Vonaltérkép, `Stack/metro.html` (2026-11-09, START R → M) | ✅ | — (Vonaltérkép: lines as tracks on one time axis by lane, sessions as stations, fork / next / feeds / absorbed-by as junctions and transfers, termini with where the work went, quiet stretches red + dashed + named, the quiet open lines first, "Folytatás" copies the Thread Board's item prompt) |
| **A Agentic** | Vezérlőterem, `Stack/control.html` (2026-11-09; the Varler Console live trace, Console/, START W, still shows the *running* agents) | ✅ | — (the Council as a flow with lanes, each agent's tools, briefs and memory one click away; start anatomy per GO codephrase; briefs from `brief-state.js --check`; memory freshness; module map; schedules; usage per day) |
| **U Futás** | Futásnapló, `Stack/runs.html` (2026-11-09, START R → F) · `replay.html` (Visszajátszás): one session step by step, files and stack glow | ✅ | — (Futásnapló: a day strip, then the day's runs as bars on a UTC time-of-day axis, one row per worktree / checkout or per DevLog line; colour = how the run started, length = its active stretches, thickness + badge = its steps that day; runs over midnight cut with ‹ › marks; a run opens its tools, files, the layers it touched, its DevLog line and its replay; per-day totals = the Vezérlőterem's. Still open: the live Control Room view once hooks feed it, ROADMAP 2.5; the page already reads `data/live` when it exists) |
| **R DevRepo** | Commit-pixel, `Stack/commits.html` (2026-11-09; the MindMap view of `VRG_devrep.mindmap.json` stays) | ✅ | — (the mirrored git grid: one pixel per day, colour = commits in four steps, merge days marked, branch lanes with forks and merges on the same time axis, filter by pillar / area / branch, a click opens that day's commits and the lines, sessions, runs and files they belong to) |
| **C Code** | Kódváros (CodeCity); since 2026-11-27 the import graph (Függőségek) puts every importing or imported file under its folder, DRIFT.md §20 | ✅ | — |
| **D Devices** (Eszközök, S16 2026-11-27) | Műhelyasztal, `Stack/eszkozok.html` (START R → Z): sketch → firmware → board, latest or behind; the boards; sketches with no firmware; DRIFT.md §16 | ✅ | — |
| **O Outside** (Külső, S18 2026-11-27) | Licencnapló, `Stack/kulso.html` (START R → X): every dependency, its licence and what CLAUDE.md asks of it, its pin, its users; DRIFT.md §18 | ✅ | — |
| **G Data Globe** | Gömb (`Solomon/dist/vrg-solomon.html`, START T) | ✅ | — |
| **K Kisokos** | Kisokos 3D, `Stack/kisokos.html` (2026-11-21, START R → S) | ✅ | — (the Villanyszerelés core as a sphere, 8 axes through it with term nodes by ring, every card and outside knowledge base as cubes, 1 cube = 1 KB; a selected axis runs out of both ends into infinity) |
| **Z Codec** | — | n/a | machine layer; `stack.js` reads it |
| **The stack itself** | `stack-search.html`: flat, layer rows; **Rétegverem, `Stack/viewer.html` (START R → 7, 2026-11-25)**: the planes made of the layers' bytes, cells in each layer's natural order, strings and pillar spines on selection (①②③ below answered); the graph view `layers.html` behind its ⚙ (2026-11-07) | ◐ (built; 60 fps at Finom still to measure here) | **Stacked view** (your first two pictures): isometric planes, one per layer, nodes on each, vertical lines lit for the selection. **Rétegek has the planes; missing (checked 2026-11-10 against ROADMAP 3.1):** ① each plane is a force layout, not the layer's own natural order (time for I/L/U/R, hierarchy for F, tree for C/G); ② every vertical link is drawn by default (≈ 12 000, the "Kötők" toggle is on), not only the selection's; ③ the selection's pillar is not drawn as a vertical line through the planes (E is one more plane). A click already narrows the links to the selected node's own. Later the neural view: activation during agent sessions |

**Missing pages, by value:** Stacked view, finished (the hub of everything): Rétegek (`layers.html`) has the planes but needs natural-order layouts, selection-only vertical links and the pillar line (row above). (Ötletfolyam, Vezérlőterem, Commit-pixel built 2026-11-09; Döntésnapló, Vonaltérkép, Futásnapló built 2026-11-09/10.) Which one comes first was STK-Q4.

---

## 2. Each layer's natural rules

### F · Featured (Kirakat): 105 nodes
- **Is:** what a user can open or use, ranked by how real it is: ① in use, ② built, ③ in development, ④ planned, ⑤ idea.
- **Order:** hierarchy (tier × lane). There is no time axis, because a feature's *state* matters, not its birthday.
- **Edges:** `part`, `launch`, `grows`, `feeds`, `uses`, `look`.
- **Source:** `notes/features/data.js` → `features.json`.
- **Rule:** a tier changes only by hand, when you say so. Drift report §4 flags tier-3 items with no activity below them.
- **Weak spot:** features rarely name paths or commits, so their vertical links are mostly `alike` (name match) and pillars.

### I · Ideas (Ötletfa): 129 nodes
- **Is:** why things exist, as dated ideas with lineage.
- **Order:** time. Links only point forward in time, so the graph is a DAG.
- **Node types:** built, document, inferred, dormant, question.
- **Edges:** `dev`, `fork`, `merge`, `trig`, `feed`, `meth`, `look` (a `?` means inferred).
- **Source:** `notes/idea-timeline/data.js`. The evidence column (commits, doc paths, `mem:`) supplies the vertical links.

### Q · Decisions (Döntések): 119 decisions in 13 files
- **Is:** every question asked in a DECISIONS file, and whether it has an answer.
- **Order:** namespace (SOL, HUB, MCP, D-V, R1018, KIT …), then number.
- **States:** `answered`, `default A` (the file says "Unanswered = A" or "took every open question at its recommended answer"), `open≈`.
- **Source:** every tracked `*DECISIONS*.md` plus `Varler_Workflow_Kit/DECISIONS_L1-L18.md`, parsed loosely.
- **Rule:** the parser is ≈. Any file with a new format needs a line in `NS_BY_FILE` (lib/layers.js).
- **Gap:** questions that live only in chats and memory (OMCT-Q…, REA-Q…, MW-Q…, CH-Q…) have no file, so they appear only as mentions. One questions file per line would fix that.

### L · DevLog (Fejlesztési vonalak): 50 lines + 138 sessions
- **Is:** the work process. A line is a thematic thread with a state and a next step. A session is a Claude conversation that moved a line.
- **Order:** lines in lanes, sessions by time inside their line.
- **Edges:** `fork`, `next`, `feeds`, `absorbed-by`, `overruled-by`, `on-line`.
- **Source:** `notes/devlog/lines.js` (by hand) + `sessions.json` (harvest.js, from transcripts).
- **Rule:** a line must say when it ends and where the work went. Drift report §2 lists open lines, quietest first.

### A · Agentic backbone (Ügynöki gerinc): 183 nodes
- **Is:** what agents read and run on: memory, CLAUDE.md house rules, agents, briefs, GO codephrases, council docs, workflow docs, agent tools, the Workflow Kit, scheduled tasks, the map generators.
- **Order:** by kind. Memory `[[links]]` and brief owner lines make it a graph.
- **Source:** the memory folder, `.claude/agents`, `docs/hub/agents`, `GO-*.md`, `docs/go-archive`, `CLAUDE.md` files, `docs/council`, `docs/workflow`, `tools/*.js`, `Varler_Workflow_Kit`, `~/.claude/scheduled-tasks`.
- **Rule:** this layer is where a new session starts. It must stay short, current and linked downward. A memory note with no vertical link is either about something outside every layer or out of date.
- **Missing:** usage (tokens per session and day), MCP servers, plugins and skills, settings, hooks. These belong in the Futás layer (proposed).

### U · Futás (Runtime): 179 runs + 43 days (v2)
- **Is:** what agents actually did. A run is one recorded session (steps, tools, tokens, commits, the nodes it touched); a day groups the runs.
- **Order:** time.
- **Edges:** `on-day`, `ran` (to the DevLog session), `touched` (to any node, weighted by how many steps touched it).
- **Source:** `out/recordings`, made by `lib/record.js` from the transcript archive.
- **Rule:** a run never says more than its transcript; the recording is rebuilt when the transcript changes.

### R · DevRepo (Repó): 349 commits
- **Is:** what was committed, when, on which branch, and which files it touched.
- **Order:** time + branch (the commit DAG).
- **Edges:** `parent`, `merged-in`. The DevRep TL;DR marks session starts.
- **Source:** `git log --all` of Planner_VRG_U100 + `notes/devrep/notes.js`.
- **Rule:** never rewritten. A commit's files are its downward links (to C and G).

### C · Code (Kód): 186 folders
- **Is:** the repository as a tree of modules and folders, with size and last change.
- **Order:** containment.
- **Edges:** `contains`.
- **Source:** `git ls-files`. Heavy folders (Vendor, dist, lib, assets …) are one node each.
- **Rule:** a file is not a node. A mention of a file lands on its folder here, or on the document itself in G.
- **Missing:** imports (which file requires which).

### G · Data Globe (Adatgömb): 11 sections + 385 documents + 32 signals
- **Is:** the raw text. Every tracked document, grouped by Solomon's sections, with Solomon's signals.
- **Order:** sections (islands). Documents cite each other (`ref:p`).
- **Source:** `Solomon/data/signals.json` (its docs list) and the documents themselves.
- **Rule:** the Solomon ladder applies: the script finds, Caleb judges, the Founder rules. Nothing writes to a document.

### K · Kisokos (Handbook): 295 nodes (2026-11-25)
- **Is:** the work knowledge itself, not the dev work: the Villanyszerelés core, 8 axes with 4 term nodes per pole, the 9 volumes, every Kisokos card (Rögzítéstechnika: 54, Kommunikációs vonalak: 27, Világítótestek: 79, Előírások: 23, Tankönyv: 25), and the knowledge bases outside the Kisokos (Rajztár, Készlet, CoreRef, Modulshop) placed by how much of them overlaps the core.
- **Order:** space. The core is a sphere; each axis runs through it with its two poles opposite; a term node's ring is its distance from daily work (1 = needed tomorrow … 4 = the horizon).
- **Node kinds:** core · axis · term · volume · card/<kind> · knowledge base.
- **Edges:** `on-axis` (term → axis → core), `gravitates` (card or base → the core or its term node), `holds` (volume → card), `uses` (material → its bits, anchors, screws; a lamp type → its fixings, control lines and rules in other volumes), `rokon` (a line → its related lines), `keszletben` (a card → the Készlet knowledge base, weighted by its stocked products, from `Kisokos/keszlet.json`).
- **Source:** `Kisokos/map.json` + `Kisokos/<volume>/*.json`, read through `Kisokos/kisokos.js` (the same loader its checker uses).
- **Rule:** a card's place is set by hand: `{ core: '<axis><pole>' }` for core knowledge (it grows inside the sphere from that pole's entry point) or `{ term, overlap }` for knowledge with its own identity (the overlap share grows inside the core). Size is never set by hand: 1 cube = 1 KB of the card or base.
- **Page:** `kisokos.html`, data `out/kisokos-data.js` (every build, or `stack.js kisokos`; `--standalone <file>` writes one self-contained page).

### Z · Codec (Tömörített réteg): 10 packs + codebook
- **Is:** the whole stack folded for agents: L0 (one screen), L1 (pillars), L2 (one line per node, per layer), with L3 node cards and L4 source lines on demand.
- **Source:** generated from all layers above. It never has its own facts.

### E · Pillars (Oszlopok): 55, the vertical axis
- **Is:** one real thing across all layers. `entities.json` defines each pillar by its words, paths and explicit ids, plus its Thread Board **area** and **thread** (STK-Q19 = A: the 47 threads are pillars). A pillar also takes its thread's DevLog lines, read at build time from `notes/devlog/threads.js`, so a job's lines join it without a job code in the repo.
- **Strings:** `stack.js string <id|words>` (MCP `stack_string`) walks from any node to everything about it on every layer and classes it by reach: Program · In build · Built, quiet · Planned · Spark · Orphan · Loose (`lib/strings.js`, research/STRINGS-PLAN.md §1). `--orphans` lists code folders nobody registered.
- **Rule:** words must be specific. "hub" would catch GitHub, and "stack" would catch the Planner BRIDGE Stack. A new app gets a pillar the day it gets a folder.

---

## 3. How the layers are joined (vertical links)

| Kind | Made when | Example |
|---|---|---|
| `ref:p` | a node's text names a path another node owns (deepest folder wins) | a session's touched files → `C:Planner/src` |
| `ref:c` | a 7+ hex word is a real commit | DevLog milestone "pushed d342aef" → `R:d342aef` |
| `ref:s` | an 8-hex word is a real session id | a memory note's originSessionId |
| `ref:m` | `[[slug]]` or `mem:slug` | the idea timeline's evidence `mem:feedback-…` |
| `ref:q` | a decision id (`HUB-Q3`, `D-V9-6`) | a memory note says "D-V9-6 1C 2C built" |
| `ref:go` | `GO NAME` | a line's next step "Run GO LOGO" → `A:go.LOGO` |
| `same` | two nodes own the same key | `Q:file.docs_solomon…` = `G:docs/solomon/DECISIONS.md` |
| `alike` | best title match between F, I, L and A (Dice ≥ 0.6, or ≥ 0.45 with two shared words) | `F:p9 Views…` ↔ `L:views Planner Views…` |
| `pillar` | the node belongs to a pillar | `L:views` → `E:planner` |

The densest pairs are G→C, R→G, R→C and L→C, meaning documents, commits and sessions all land on the code tree. The thinnest are F→G, I→G and C→G, meaning features and ideas rarely name their documents. That is the first place to add explicit links (a `doc:` column in features/data.js would fix most of it).
