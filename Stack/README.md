# VRG Stack (Rétegverem): read this first

*The multilayer database of the VRG work. All the maps are joined into one network: features, ideas, decisions, DevLog, agents, what agents actually did, git, code and documents. The layers are stacked top to bottom and linked vertically by shared keys and entity pillars. v1 was built 2026-11-04 and v2 (the machinery) on 2026-11-06. It sits outside the repo on purpose: it quotes client jobs, like DevLog does.*

## For an agent: ask before you read

```
cd H:\VRG\Full\notes\stack
..\..\tools\node\node.exe stack.js q "<words>" [--layer F,L,A] [--budget 900]   ranked hits (words + meaning) + their links to other layers
..\..\tools\node\node.exe stack.js node <id>                                    one node; links read as sentences, grouped by layer
..\..\tools\node\node.exe stack.js path <id> <id> [--time]                      how two things connect (--time: forward in time only)
..\..\tools\node\node.exe stack.js ent [<pillar>]                               the same thing across layers
..\..\tools\node\node.exe stack.js session [<sid8>]                             a recorded session, step by step
..\..\tools\node\node.exe stack.js drift | health | patterns | proposals        the reports
```

Cheapest first:
1. `out/codec/L0.txt` (one screen).
2. `stack.js q`.
3. `stack.js node`.
4. Only then a source file, or `Planner_VRG_U100/tools/vrg-ctx.js q` for exact lines.

Or use the MCP server (`mcp/server.js`, tools `stack_search`, `stack_node`, `stack_path`, `stack_pillar`, `stack_session`, `stack_report`, and resources `stack://codec/L0` …). It is registered at user scope (2026-11-06), so every Claude Code session on this machine sees it; `claude mcp get vrg-stack` checks it.

Never load `out/stack.json` whole. Ids look like:

| Id | What it is |
|---|---|
| `F:p9` | a feature |
| `L:views` | a DevLog line |
| `L:s0969dff9` | a session |
| `U:run.0969dff9` | what that session did |
| `R:5ee8b1e` | a commit |
| `C:Planner/src` | a code folder |
| `G:docs/solomon/README.md` | a document |
| `Q:HUB-Q3` | a decision |
| `E:planner` | a pillar |

## For the Founder

- **Search page:** `stack-search.html` (works from file://), or `node serve.js` → http://localhost:8806.
- **Replay page (Visszajátszás):** `replay.html`. Pick a session, then press play (space), step with ← →, or drag the timeline.
  - Left: every step.
  - Middle: the files as they are reached. Blue means read, warm means written, red means an error, ✓ means committed.
  - Right: the stack nodes the step lights up. They fade as the session moves on.
- **Connectome page (Konnektóm):** `connectome.html` (2026-11-07, reworked the same day). The stack as a brain, placed by function in its parts (`brain.js`, BR-Q1): the cerebrum's cortex in two hemispheres (frontal = plans, ideas, pillars, briefs; parietal + motor strip = code; temporal = memory, documents; occipital = apps, features), the diencephalon (thalamus = DevLog lines, hypothalamus = decisions, house rules, schedules), the mesencephalon (superior colliculi = signals and days, inferior colliculi = the sessions), the cerebellum (agents, tools, generators) and the brainstem (pons = runs, newest on top; medulla = commits). **Részek** shows the parts' outlines and names. One **2 KB node** = 2 KB on disk; a file's nodes grow as a patch, a string or a tree, joined by a thin web (**Háló**), and heavy lobes get a thicker grey matter. Every 12, 24, 48, 120, 220 and 400 KB of a file's continuous string is an **axiom** with its own **neuron** connector (**Axiómák**); when firing reaches a node, its axioms' neurons light up and a tracer line joins them to the run's last lit neuron. The stack's own edges are off by default (**Élek**). The newest recorded sessions replay as firing. It re-reads `out/connectome-data.js` every 60 s. Through `node serve.js`, **Frissítés** regenerates that file and **Újraépítés** runs the full build. Link to a node with `connectome.html#sel=<id>`.
- **Holo page:** `orb.html` (2026-11-07, research/ORB-PLAN.md). The same data in four forms (buttons, keys 1–4, G cycles); with **⟳ Átmenet** on, every change passes through the Mag shell. **Polip** (inverted octopus): the origin is the centre of the base, each DevLog line an arm, newest at the tip; active lines reach up, parked ones droop; decisions are the suckers. **Gömb** (holo orb): each line a ring in its own plane. **Föld** (hologram Earth, `#earth`): every 2 KB node is a dot on land (Natural Earth 1:110m mask, `earth-land.js`, made by `tools/make-earth-land.js`), every line a country with a ring at its capital, a triangle mesh over the globe, the coastline in light, bundles as arcs. **Mag** (`#core`): the breathing Jarvis particle shell with filaments (it wobbles with the firing, the inside does not), the brain inside (brain.js parts), runs and commits as two inner shell layers, and each active line's path out to its **entry point** on the surface (hover / click). **Őrség** = the lock (L, `#lock`): locked, the triangle mesh flies in and snaps onto the shell, its cross points glow faintly and the inside shrinks into a small amber orb; open, the mesh pieces hover outside, greyed, turning with the sphere. Links between lines are bundled (457 bundles); click a line in the list to isolate it. Links: `#orb`, `#earth`, `#core`, `#lock`, `#line=L:city`, `#sel=<id>`. The older Őrség hatching look (HO-Q5) is parked in the code.
- **Kisokos 3D:** `kisokos.html` (2026-11-21), the K layer. The Villanyszerelés core is a translucent sphere; 8 axes run through it, 4 term nodes per pole by ring. Every Kisokos card and every outside knowledge base is a form of cubes (1 cube = 1 KB): core cards grow inside the sphere from the entry point of the pole they lean to; knowledge with its own identity grows around its term node, and its `overlap` share grows inside the core, so Modulshop reaches in through the wall as a limb. Selecting an axis draws it end to end and on out of both ends into infinity. Click a cube for the card (cross-references jump to their card; a line card opens with its one-pager drawing from `Kisokos/lib/vonal-svg.js`), a term node for what gravitates to it. Data: `out/kisokos-data.js` (every build, or `stack.js kisokos`; `--standalone <file>` writes one shareable page). START → R → S.
- **Ötletfolyam (lineage river):** `lineage.html` (2026-11-09), the I layer in time. Each idea is a stream from its date to its last offspring; branches split off where a new idea starts, merges join; width = how many ideas lie downstream; the springs (ringed) are the inferred needs. Dormant ideas are grey, inferred links dashed. The scrubber (play, ← →) shows the river up to a day; click an idea for what it became (features, DevLog lines, commits, memory, code, linking into the Konnektóm) and where it came from. − / + zoom, `/` search, Esc clears. Links: `#sel=p7`, `#t=2026-10-01`. Data: `out/lineage-data.js` (every build, or `stack.js lineage`). START → R → 8.
- **Commit-pixel:** `commits.html` (2026-11-09), the R layer. The git history as a contribution grid (weeks as columns, Monday first, months labelled), colour = commits that day in four steps (legend; the count is in the tooltip and the readout), a dot marks a merge day; under it the branch lanes on the same time axis, forks grey and merges warm. Filter by pillar, area (top-level folder) or branch: the grid only re-colours. Click a day (or ← → ↑ ↓, PageUp/PageDown = the previous/next day with commits, Enter) for its commits; a commit opens its parents, branch, files and links; the day lists the DevLog lines and sessions, runs, ideas, folders and documents it belongs to. Links: `#d=2026-11-07`, `#c=abc1234`, `&p=planner`, `&a=Stack`, `&b=main`. Data: `out/commits-data.js` (every build, or `stack.js commits`). START → R → 0.
- **Döntésnapló (decision inbox):** `decisions.html` (2026-11-09), the Q layer. Every question the stack found in a DECISIONS file: the open ones first (◌ nyitott≈, then A▸ alapértelmezett A, where the file says "Unanswered = A"), ranked by what they block (the DevLog lines, sessions, features and agentic files that link to them; or by namespace, or oldest first). A click shows the options as the file words them, the file and line, the date (and where the date came from), what it blocks and who else names it. The parser's state is shown as it is; "≈ kétes" marks where the file's own text disagrees. **The A/B/C buttons write nothing:** each copies a ready prompt for a fresh session (answer this id in this file with this option and today's date, in the file's own format, update what it unblocks, never commit or push unasked); "Egyéni válasz" does the same with your own words. Ids that no DECISIONS file holds (OMCT-Q…, REA-Q…, CH-Q…) are listed as "nincs fájlja" with every place that names them; answered ones are read-only, folded by namespace. Filters: state, namespace, file, search (`/`), in the link: `#sel=HUB-Q3`, `&st=o,d`, `&ns=HUB`, `&f=docs/hub/DECISIONS.md`, `&q=…`, `&o=n`. Data: `out/decisions-data.js` (every build, or `stack.js decisions`). START → R → N.
- **Vonaltérkép (metro map):** `metro.html` (2026-11-09), the L layer. Every DevLog line is a track on one time axis, grouped by lane; every session that moved it is a station, at the time of its own prompts on that line (a session on two lines is an interchange, close stations merge into one mark with a count, ◇ = milestone). Forks, next, feeds and absorbed-by are junctions and transfers (toggles in the legend); an ended line shows its terminus and where the work went. A stretch with no station for longer than the threshold (**Csend**, default 5 days like the Thread Board) is red, dashed and labelled "csend N n"; active or waiting lines that have gone quiet are listed first and end in ⚠. The note under that list says when the DevLog was last harvested: recorded runs after it sit on their own track at the bottom, with no line yet. A station opens its time, first prompt, files, what the run touched, its commits / documents / decisions and a replay link; a line opens its state, next step, remaining items, transfers both ways, its Thread Board thread and stations, and **Folytatás** copies the Thread Board's item prompt for the line (pointing at `notes/devlog/sessions/<line>/CLAUDE.md` only when it exists). Links: `#sel=views`, `#sel=s:<sid8>@views`, `#sel=run:<sid8>`, `&q=7`, `&o=1`, `&ln=p`. Data: `out/metro-data.js` (every build, or `stack.js metro`; quotes job codes, never committed). START → R → M.
- **Futásnapló (run log):** `runs.html` (2026-11-09), the U layer as an overview above Visszajátszás. A day strip (column = steps, runs or tokens per day; ← → the previous / next day with runs, Shift+← → a calendar day), the day's totals (runs, steps, tool calls, commits, tokens: the same numbers as the Vezérlőterem's usage strip, UTC days), then the day's runs as bars on a 00–24 UTC axis: one row per place (worktree or checkout) or per DevLog line (**Sor**), parallel runs on their own tracks. Colour = how the run started (desktop app, terminal, named agent, started by a program, scheduled), length = its active stretches (a pause over 30 min is dotted), thickness + number = its steps that day; a run over midnight is cut there with ‹ › on both days. A run opens its tools, files (read ○ / written ●), the layers it touched in the Konnektóm's colours, its DevLog line, commits, **▶ Visszajátszás** (`replay.html#<sid8>`) and copy buttons (session id, `claude --resume`, `stack.js session`). One line says whether live recording (`data/live`, ROADMAP 2.5) is on. Links: `#d=2026-11-07`, `&run=<sid8>`, `&g=line`, `&q=…`, `&hk=auto`, `&m=tok`. Data: `out/runs-data.js` (every build, or `stack.js runs`; quotes job codes, never committed). START → R → F.
- **Vezérlőterem (Control Room):** `control.html` (2026-11-09), the A layer. The Council as a flow with lanes (Alapító → Bernard → the seats → contractors → workers); click a node for its tools (what it may read or do), briefs, memory and links. One start anatomy per GO codephrase (what a session reads, where it is herded, what is stale), the briefs as `tools/brief-state.js --check` reports them (read-only; the page never rewrites a brief), memory freshness (⏳ old, ⌀ no vertical link), a module map of every A kind, the GO codephrases, the schedules and usage per day (U). Every state has a mark and a word, not only a colour. Link: `#sel=agent:arnold`, `#sel=go:MAIN`, `#sel=day:2026-11-06`. Data: `out/control-data.js` (every build, or `stack.js control`). START → R → 9.
- **Érintésnyom** (*touch trace*, `erintesnyom.html`, START R → S, the Asztal's ◢ above Rétegek; 2026-11-20): the layers lit by
  the work that touches them. A tool call lands on the nodes `lib/lens.js` resolves for it (the recorder's keys, tested
  against `lib/join.js`), the light spreads over the exact links (`lib/activation.js`) and halves every 90 s, a write rings
  the node, each agent leaves a tracer, pillars light through the planes. Inferred reach (title words, `alike` links) is
  violet and kept in its own map (STL-Q5), switchable off. Sources: Élő (the event spine `shared/vrg-events` from the
  Munkavászon server, :8810), Visszajátszás (`out/replay`), Napló (a dropped transcript). Needs `out/lens-index.js`
  (written by the build). Study: `docs/visual/stack-lens/README.md`.
  **Előrejelzés** (SL3, 2026-11-25): type a prompt, pick a GO phrase or a prompt template, and the page lights in ice what
  it will probably touch, each node with its reason (a key it names, a similar recorded session, title words); during the
  work, or replaying a session from its own first prompt, it counts how much came true and what was unexpected.
  **Hatókör** on a node's card: its blast radius over the exact links (3 hops). History: `out/forecast-index.js` (the build).
- **Rétegverem, the Stack Viewer** (`viewer.html`, START R → 7, the Asztal's ◢ Rétegek, the phone's Rétegek; 2026-11-25, S8 + S9
  of `research/STRINGS-PLAN.md` §6): every layer is an isometric plane made of the bytes it is written in, the build's
  `out/layertext/<L>.bin` (titles, briefs, fields; G's documents whole; C's file listings). Each node is a cell in its
  layer's natural order (`lib/viewer-layout.js`: F tier × lane, I L U R lanes in time, Q namespaces, A kinds, C G the folder
  tree, area ∝ bytes), its bytes run along Hilbert tiles inside, coloured by byte class. **Részlet**: Vázlat 64 B · Normál
  16 · Finom 4 · Bájt 2 · Teljes 1 B a particle, Auto = Finom here, Normál on the phone. Point at a dot: the words it is
  made of. Click: the node and its string (Füzér) plus its pillar's spine; double-click flies in, every byte a dot. Nodes
  changed since the last build pulse. Érintésnyom open in the same browser lights the same nodes here (channel
  `vrg-stack`). The phone gets byte classes only, never the text. `#full #crisp`.
  S10 (2026-11-25): **⏱ Idő** (T) replays the layers day by day from the event log (`out/layertext/time.js`; Space plays,
  ← → steps), nodes appear on their day and pulse on their changes; **▦ Kód bájtjai** on a C folder streams its tracked
  files into the cell, every byte a dot, the file name under the pointer (`GET /api/bytes`, needs `node serve.js`);
  **● élő**: with the server, a finished build reloads the changed layers and pulses the changed nodes
  (`GET /api/events`); the card opens the layer's own page with the node selected and copies the string or a prompt.
- **Füzértábla, the String Board** (`board.html`, S4, 2026-11-25; START R → L, in place of the Thread Board): the
  threads as pillars. Per row the reach squares, the class and pulse of its string, the status (its F tier, or the hand
  status), drift, its DevLog lines, built (ⓕ F rows + the hand list) and beta items, its open work with "looks done" and
  the evidence, note, read list, GO; Most / Rád vár on top. Hand data: `notes/devlog/threads.js` and `entities.json`;
  a field kept in both is listed. With `node serve.js`, **✓ Kész** on an item takes it off the thread's not-yet list
  onto its built list in `threads.js` through the write gateway (the threads editor, `lib/edit-threads.js`), after the
  diff is approved; the live build then redraws the board. `node stack.js board --public` writes the anonymised
  single-file copy for claude.ai.
- **C · Függőségek, the import graph** (2026-11-27, ROADMAP 2.8; a sub-layer of C, no new letter): every tracked file
  that imports or is imported becomes `C:<file>` under its folder (`lib/imports.js`), from JS `require` / `import` /
  `require(path.join(__dirname, …))`, HTML `<script src>` and stylesheet `<link>`, CSS `@import`, PowerShell
  dot-sourcing and Arduino `#include`. `imports` runs file → file; `depends` folder → folder, weighted by the file imports
  between them. A file owns its own path, so a document or commit naming it links to the file, and `stack.js path`, the
  strings and impact analysis reach below folders. J: a relative import to a file git does not track (`import-broken`,
  red; a quoted fixture, a browser-side import, a library header, a git-ignored generated file do not count) and files
  importing each other in a circle (`import-cycle`). DRIFT.md §20 adds the files imported most. Built on full builds.
- **H · Hozzáértés, competence** (S20, 2026-11-29; STK-P215…P219): who knows each pillar, and how well (`lib/competence.js`).
  One node per actor and pillar (`H:<actor>.<pillar>`): the Founder **by role** (`owner`) and the agent personas that have
  an `A:agent.*` node. Built-in agents (Explore, fork…) are counted, not shown. Evidence: a persona's subagent steps on the
  pillar (the recorder tags each step with its persona since VERSION 6), its seat's ROSTER ownership, its definition; the
  Founder's asks that led to the pillar and the decisions they answered. Levels mester / gyakorlott / ismeri (thresholds in
  `config.js` `competence`). A pillar with code that only one actor knows well is the `one-head` signal (info, DRIFT.md
  §21). Account B's sessions are not archived yet, so they do not count.
- **W · Szereplők, people and roles** (S19, 2026-11-27; the last new layer): who may do what, who owns what
  (`lib/people.js`). The people on the Kapu's access list (`Hub/data/access.json`) **by role** (`W:person.owner` the
  Founder, `W:person.member` the colleague; never a name, an email or a login), with the Kapu layers they may enter and
  whether the list's signature verifies (the Kapu's own `kpCanon` and `Hub/src/access-pubkey.json`, as
  `tools/hub-sign.js --verify` checks it). The Claude accounts A and B (`Dashboard/config/profiles.json`). The Council's
  seats from `docs/council/ROSTER.md`, `played-by` their agents (A), each Head's `owns` lines named by the program, so
  the program's pillar takes them in and its string reaches the Head. The business units of `docs/hub/hub-seed.json`.
  J `access-signature` (red: the list does not verify) and `seat-vacant` (info); DRIFT.md §19 lists the pillars with
  code that no Head owns, by name or by area. Live: the access list, its key, the profiles, the roster, the hub seed.
  **Ki kicsoda** (`szereplok.html`, START R → W; `lib/peoplepage.js` → `out/people-data.js` on every build) is W's page:
  people and accounts, each Head's seat with its agent, the lines it owns with their pillars, open signals and last
  activity, and its load; the unowned work; the pillars only one recorded session has touched (shown once there are
  three or more sessions); the business units.
- **O · Külső, outside** (S18, 2026-11-27): what we depend on and under which licence (`lib/outside.js`). Every
  component of `vendor-manifest.json` (`O:vendor.<slug>`, vendored or only referenced; its pin, licence and the app it
  serves, named in its title so that app's pillar takes it in), with the tracked code that uses it (one `git grep` for
  `Vendor/<target>` and `'Vendor', '<target>'`) and the documents that only mention it; every npm package the tracked
  package.json files name (`O:npm.<name>`, version and licence from the lockfile next to it); every MCP server the
  `.claude` settings name. J, after CLAUDE.md's vendoring rules: a source fetched from a branch, not a tag
  (`vendor-branch`), copyleft in code we copy and use (`copyleft`, red; an OR licence lets us choose), a licence nobody
  confirmed (`licence-unknown`). DRIFT.md §18 adds the vendored components no tracked code uses yet. Live: the
  manifest, a package.json or lockfile, or the Claude settings rebuild O.
- **V · Látvány, the look** (S17, 2026-11-27): the design systems and which look each page wears (`lib/look.js`).
  The VRG UI Kit (its version, its components by family, its themes, from `manifest.json`), Mélyvíz
  (`shared/melyviz.css`), the Varler logo lockups, and the VRG Visual Base's top folders when it is on this PC. Every
  tracked page that wears a look is `V:look.<path>`: a Mélyvíz copy between `melyviz:begin`/`end` (compared exactly as
  `tools/melyviz-sync.js --check` does, whose TARGETS list it reads), a `<link>` to melyviz.css, the kit inlined
  between `vk:begin`/`end` with the version stamped into it, or a linked kit token sheet; it `wears` the system and each
  kit component it carries. J `look-drift` (a copy that differs, or a sync target that is gone) and `kit-behind` (an
  inlined kit older than the manifest), each with the command that fixes it; DRIFT.md §17 adds the kit components no
  page carries yet. Live: any saved page or style sheet rebuilds V.
- **D · Eszközök, devices** (S16, 2026-11-27): the string from code to a physical board (`lib/devices.js`). Every
  tracked Arduino sketch (`D:sketch.<name>`, the .ino named as its folder), every firmware in the Board Console's library
  (`D:fw.<id>`, `built-from` its sketch when it is an Arduino build) and every board the Board Console has seen
  (`D:board.<last 6 of the MAC>`, `flashed` with the firmware, its title naming what it runs so that firmware's pillar
  takes it in). The library and `devices.json` are the Board Console's `data/` (git-ignored, per PC; `sources.boardData`
  or `VRG_BOARD_DATA`). J: a firmware built before its sketch's last commit (`fw-stale`), a board on an older version
  than the library's (`board-behind`), a board whose content is unknown (`board-unknown`). DRIFT.md §16 adds the
  sketches with no firmware and the firmware no board runs. Live: a flash, a backup or a new library version rebuilds D.
- **M · Munkák, client jobs** (S15, 2026-11-27): every job in the register (`jobs\_elozmenyek\REGISZTER.md`, totals from
  `osszegek.csv`, both through the Map's own readers) and every Workflow Kit job folder (`jobs\<CODE>_*`), with its
  status, period, total, related codes and the tools its files show (Planner exports, Kit files; `lib/jobs.js`). The
  jobs folder is outside Git (`sources.jobs`, or `VRG_JOBS_DIR`); the layer carries **codes only**: never a folder
  label, a register note, an address or a file name. A job code in any tracked text links to the job (the join knows
  the register's codes), and the tools' pillars take a job in, so the Planner's string reaches the jobs that used it.
  DRIFT.md §15: the register in one line, and jobs running on paper but quiet for 30+ days (also a J signal). Live: a
  save of the register or the totals rebuilds M; a Kit folder follows the next full build.
- **N · Belépők, entry points** (S11, 2026-11-26): every way in, one node each: the START keys and their submenus
  (`launcher/vrg-menu.json`), the local servers with their ports, the programs (under A), the VRG Asztal catalog
  items (`launcher/vrg-catalog.json`) and the VRG Mobile features (`Feature.kt`); `lib/entry.js`. Each names the path
  it opens, so the join links it to its folder. DRIFT.md §11 lists the pillars whose code no entry point opens, not
  even through a folder above it ("a tool that is not in vrg-menu.json does not exist"). Live: a save of either
  registry or `Feature.kt` rebuilds N.
- **J · Jelzések, signals** (S14, 2026-11-27): every warning the stack already knows, as a node that `warns` what it
  is about (`lib/signals.js`): a failing suite (red), a stale one or one nothing runs, a pillar whose code no test reaches
  or nothing opens, a hand status two steps from the evidence, open work that looks done, an ask that came back with
  nothing landing, Solomon's unruled contradictions (confirmed = red), a stale or broken brief (`tools/brief-state.js`),
  and a full build's own health warnings. Ids name the trouble (`J:test-fail.Map/test`), so the event log says when it
  started and ended. In the Viewer, ⚠ Jelzések (⚙ Nézet, or `viewer.html#warn`) turns every warned node red and dims the
  rest; DRIFT.md §14 counts them by kind and ranks the pillars whose strings carry them. **Jelzéstábla**
  (`jelzesek.html`, START R → J; `lib/signalboard.js` → `out/signals-data.js` on every build) is J's page: one column
  per pillar, the worst first, each signal with the one thing that clears it, its evidence and what it warns, and the
  signals that went away in the last 14 days (`out/signals-history.json`).
- **S · Kérések, the Founder's asks** (S13, 2026-11-26; lettered K until it met main's Kisokos, STK-P212): every prompt and slash command in the recordings
  (`lib/asks.js`; a continued session's summary, interruptions and hook text left out). Each ask `led-to` the nodes the
  work after it touched until the next ask, and `mentions` what its text names (decision ids, GO phrases, paths). Asks
  that say the same thing, numbers folded ("build S12" ≈ "build S13"), form a cluster: landed when a commit followed
  one of them, else open. DRIFT.md §13: where attention went by pillar (30 days / all), the clusters asked in two or more
  sessions with nothing landing, and the asks whose work touched nothing. Built on full builds (from the recordings);
  an incremental build keeps it from `out/layers/K-src.json`. The ask's words stay on the PC: the connectome data the
  phone bundle carries gives K nodes a neutral title.
- **P · Próbák, tests and checks** (S12, 2026-11-26): every test folder, Gradle test module and check script
  (`tools/check-*.js`, the selftests) is a suite node with its files; each file names the code it requires, so the
  join links it to the folders it tests. How a suite runs comes from the START steps that name it (that key `runs`
  it), the CI workflows, its package.json or its file pattern. `node stack.js probe <words> | --all` runs suites and
  appends each result to `data/probes.jsonl` (per PC, git-ignored; a runner this PC lacks, PowerShell or gradlew, is
  a skip, not a fail); `--list` shows them. A suite reads pass, fail, stale (a commit touched it or its code after the
  run), unrun, skipped or no runner. DRIFT.md §12: the failing, stale and runner-less suites and the pillars whose code
  no test reaches. Live: a new record rebuilds P.
- **T · Teendők, open work** (S3, 2026-11-25): every not-yet item once (the Thread Board's lists, the DevLog lines'
  remaining work, the ROADMAP ✗ rows; `lib/todo.js`), linked to its line and pillar. An item the evidence says is built
  (a built list, an F row in tier 1–2, two commits) reads "looks done" and is listed in DRIFT.md §9 with the evidence;
  §10 lists the pillars whose hand status and string are two steps apart (STK-Q20). Live: a save of `threads.js`,
  `lines.js` or a ROADMAP rebuilds T.
- **The live build** (S5, 2026-11-25): `node serve.js` watches the hand-kept sources (`lib/sourcemap.js`: features, ideas,
  DECISIONS files, DevLog lines and sessions, memory and agent files, the DevRepo notes, threads and entities). A second
  after a save it rebuilds only that layer (`pipeline.runLayers`, from the layer cache `out/layers/` the full build
  writes; the full build when an exact incremental one is not possible) and tells the pages (`/api/events`): the layer
  pages reload with their selection (`lib/live.js`, badge ● élő), Rétegverem pulses the changed nodes. `GET /api/live`
  says what it is doing; `node serve.js --no-live` turns it off. Code, documents, commits and recordings follow the next
  full build.
- **The page contract** (S7, 2026-11-25): the six layer pages (Ötletfolyam, Döntésnapló, Vonaltérkép, Vezérlőterem,
  Futásnapló, Commit-pixel) talk to each other. Select something in one and the other open ones light its Stack String
  in their own way (ice glow, the rest greyed; the corner badge names it, ✕ clears). The badge carries the build stamp
  (`#N HH:MM`), amber when a newer build exists. `window.STACK_PAGE` is each page's API; `test/pages.test.js` lints the
  contract. One server connection serves every Stack tab of the browser.
- **The write gateway** (S6, 2026-11-25; decisions only): with `node serve.js`, the Döntésnapló's **✎ beírása** buttons and
  the Rétegverem card of an open decision write its answer into its DECISIONS file: one fixed dated line under the
  question (`> **VIS-Q5** answered 2026-11-25: **B** — … · _(Döntésnapló)_`), only after the diff is shown and approved,
  refused if the file changed meanwhile, then a rebuild. `lib/edit.js` (tested on throwaway copies, `test/edit.test.js`),
  `lib/editdialog.js`, `POST /api/edit/preview` · `/apply` (local pages only). Never commits; R, U, A, C, G are never written.
- **Layers page, the graph view (régi Rétegek):** `layers.html` (2026-11-07; since 2026-11-25 behind the Viewer's ⚙ Nézet). The ten layers as an exploded isometric stack: each a horizontal plane laid out by its own links, the planes far enough apart not to cover each other (**Távolság** in ⚙ Nézet changes it), the cross-layer links as vertical connectors between them. Click a dot for its links grouped by layer; click a layer name to show only it and its connectors, right-click to hide it. Shift / right drag or Shift+wheel slides along the stack, double-click = the isometric home. `#full #crisp`.
- **Phone (VRG Mobile, WP M17):** both pages have touch gestures (`touch.js`: one finger orbits, pinch zooms, twist turns, two fingers up / down tilt, tap picks, double tap resets, long press selects; on Holo a two-finger swipe changes the form and a long press on empty space toggles the Őrség lock). `Planner_VRG_U100/Mobile/stack/publish-stack.js --push` (START → R → T) bundles them into self-contained pages on the `stack-pages` branch, where the app's **Rétegverem** feature reads them. Re-run it after a rebuild to update the phone.
- **Rebuild** after any change: `..\..\tools\node\node.exe stack.js build`. It takes about 6 s when little changed, and about 30 s the first time or after `--rerecord`. `build.js` still works too.
- **Is it healthy?** `stack.js doctor` checks everything; `stack.js doctor --fix` repairs and rebuilds.
- **Reports in `out/`:**

  | File | What it says |
  |---|---|
  | `HEALTH.md` | each stage, and the five checks |
  | `STATUS.md` | counts, plus the four metrics next to the previous build |
  | `DRIFT.md` | what is unfinished or quiet |
  | `PATTERNS.md` | how sessions move |
  | `PROPOSALS.md` | cards for you; nothing in it is applied |

> **Lives in the repo** since 2026-11-07: `Planner_VRG_U100/Stack` (`out/` and `data/` stay out of git). The old `H:\VRG\Full\notes\stack` is a stale copy until `tools/link-notes.ps1` replaces it with a link.

## Files

| File | What |
|---|---|
| `ARCHITECTURE.md` | **how the code is built**: the three folders, the pipeline, self-healing, where each feature lives, how to extend it |
| `RULES.md` | Rules of the Subject: multilayer networks, the twelve rules, "Huffman for agents" |
| `LAYERS.md` | the charter: each layer's rules, sources, joins and page |
| `ROADMAP.md` · `DECISIONS.md` | what comes next · STK-Q1 … Q25 |
| `research/STRINGS-PLAN.md` | Stack Strings, the live twin and the particle viewer: the plan and its rollout S0–S11 |
| `research/TERMS.md` | the research-terms report the v2 choices came from |
| `stack.js` | the one command (CLI) |
| `config.js` | every path and tunable |
| `entities.json` · `entities.js` | **by hand**: the 55 pillars as data (one per line), each with its Thread Board area and thread; `entities.js` only reads it |
| `schema/` | the link registry with its verbs, and the record shapes with their checks |
| `lib/` | one module per job (see ARCHITECTURE.md) |
| `mcp/server.js` | MCP server, stdio, no dependencies |
| `hook.js` | Claude Code session hooks (ROADMAP 2.5): `start` prints the build stamp + L0 into a new session, `stop` appends each turn's touched nodes to `data/live/<sid8>.jsonl`; registered in the main checkout's git-ignored `.claude/settings.local.json` |
| `neurons.js` · `research/NEURON-CODES.md` | axiom neuron addresses (gate letter + 2-char file family + 3-char run) and the 13 gate kinds; `node stack.js neuron <addr>` |
| `lib/board.js` · `board.html` | Füzértábla (S4): the String Board's data and page, the anonymised export |
| `lib/imports.js` | C · Függőségek (ROADMAP 2.8): the import graph per file, broken imports, cycles |
| `lib/people.js` | W · Szereplők (S19): people by role, accounts, seats and what each Head owns; the signature check; unowned pillars |
| `lib/competence.js` | H · Hozzáértés (S20): who knows each pillar (the Founder by role, the agent personas), the levels, knowledge in one head |
| `lib/outside.js` | O · Külső (S18): vendored components, npm packages, MCP servers; the vendoring checks |
| `lib/look.js` | V · Látvány (S17): the kit, Mélyvíz, logos, the Visual Base, the look each page wears; drift |
| `lib/devices.js` | D · Eszközök (S16): sketches, the Board Console's firmware and boards; the stale and behind checks |
| `lib/jobs.js` | M · Munkák (S15): the register, the totals and the Kit's folders as job nodes, codes only; quiet running jobs |
| `lib/entry.js` | N · Belépők (S11): START, servers, programs, catalog, Mobile features as nodes; the unreachable check |
| `lib/layerpages.js` · `lib/layerpage.css` | the data and shared look of eight layer pages: Ajtótérkép `ajtok.html` (N), Figyelemtérkép `kerdesek.html` (S), Munkanaptár `munkak.html` (M), Műhelyasztal `eszkozok.html` (D), Ruhatár `latvany.html` (V), Licencnapló `kulso.html` (O), Tesztfal `probak.html` (P), Tudástérkép `tudas.html` (H); `node stack.js pages` |
| `lib/peoplepage.js` · `szereplok.html` | Ki kicsoda, W's page: people, accounts, seats and what each Head owns, unowned work |
| `lib/signalboard.js` · `jelzesek.html` | Jelzéstábla, J's page: signals by pillar, the action that clears each, the cleared ones |
| `lib/signals.js` | J · Jelzések (S14): every warning as a node on what it is about; signals per pillar |
| `lib/asks.js` | S · Kérések (S13): the asks out of the recordings, what each led to, the clusters, nothing landed |
| `lib/probe.js` | P · Próbák (S12): suites, how they run, their recorded results, the recorder, the unverified check |
| `lib/todo.js` | T · Teendők (S3): the open-work items, their de-duplication, the looks-done check, the status drift cards |
| `lib/sourcemap.js` · `lib/live.js` | the live build (S5): which source feeds which layer; the pages' live client and selection bus |
| `lib/edit.js` · `lib/edit-threads.js` · `lib/editdialog.js` | the write gateway (S6): the decisions and threads (mark done) editors and the diff dialog |
| `lib/layertext.js` · `lib/viewer-layout.js` · `lib/bytes.js` | the Viewer's layer text + timeline (build stage), layout, and the read-only folder bytes for `serve.js` `GET /api/bytes` |
| `stack-search.html` · `replay.html` · `connectome.html` · `orb.html` · `viewer.html` · `layers.html` · `erintesnyom.html` · `lineage.html` · `control.html` · `commits.html` · `decisions.html` · `metro.html` · `runs.html` · `kisokos.html` · `brain.js` · `touch.js` · `earth-land.js` · `serve.js` | the pages (serve.js also has `POST /api/connectome` and `POST /api/build` for the connectome page) |
| `test/` | `..\..\..\tools\node\node.exe --test test/stack.test.js test/lens.test.js test/viewer.test.js test/edit.test.js test/live.test.js test/pages.test.js test/todo.test.js test/board.test.js test/edit-threads.test.js` |
| `out/` | derived; delete freely, `stack.js build` makes it again |
| `data/` | history (event log, metrics, daily snapshots); **keep it**, it cannot be rebuilt |

## House rules

- A source changes only by its own tool or by hand. The stack is read-only, following the Solomon rule.
- A new app or program gets a pillar in `entities.json` and a row in `notes/features/data.js` on the day it gets a folder.
- A new relation needs its verbs in `schema/links.js` first; HEALTH.md flags any it does not know.
- A new DECISIONS file format: add its namespace to `NS_BY_FILE` in `lib/layers.js`, rebuild, and check `out/codec/L2-Q.txt`.
