# VRG Stack: decisions

Answer in one line, e.g. `STK-Q1 A, STK-Q2 C, …`. **A** is the recommendation.

**STK-Q1: Where does the stack live?**
- **A** stays in `H:\VRG\Full\notes\stack`, outside the repo, like the other maps (client codes allowed, nothing anonymised)
- B moves into the repo with anonymised output
- C code in the repo, data outside

**STK-Q2: How do agents find it?**
- **A** both: now, one line in the root `CLAUDE.md` and in the DevLog session briefs ("ask `stack.js` first; read `out/codec/L0.txt`"); in v2, an MCP server `vrg-stack` with `stack_q`, `stack_node`, `stack_path`
- B only the CLAUDE.md line
- C only the MCP server

**STK-Q3: When does it rebuild?**
- **A** by hand, as one more line in the DevLog morning pass (`MORNING.md`), like the other maps
- B automatically: a session-end hook runs `build.js --quiet` (about 2 s)
- C a scheduled task

**STK-Q4: Which missing page comes first?**
- **A** Döntésnapló: every open question in one list, answer by button, written back with approval
- B Commit-pixel: the mirrored git grid
- C Stacked view: the isometric layers, all in one
- D Vonaltérkép: the DevLog metro map

**STK-Q5: Which new layer comes first?**
- **A** Futás (runtime + usage: sessions per day, tokens, which nodes an agent touched). It is the prerequisite for the neural view
- B Munkák (jobs, quotes, deliveries)
- C Eszközök (boards, ports, firmware)
- D Látvány (look + assets)

**STK-Q6: How do pillars grow?**
- **A** by hand in `entities.js`, with the build suggesting candidates (clusters that cross three or more layers) for you to confirm
- B by hand only
- C automatic

**STK-Q7: A true Huffman file?**
- **A** no; the codebook plus folding levels is the agent-side compression (Huffman saves bytes, not tokens)
- B also a Huffman-packed archive of all transcripts, for storage only

---

## Answered 2026-11-06 (from research/TERMS.md §11 and §22)

| Id | Question | Answer | What was done |
|---|---|---|---|
| STK-Q8 | Keep session recordings? | **A** | `cleanupPeriodDays: 3650` set in user settings (backup `settings.json.bak-2026-11-06`); every build copies transcripts + file history into `_admin/recordings` (first copy: 4 102 files, 1.1 GB) |
| STK-Q9 | Where does the recorder get its steps? | **A** after the fact | `lib/record.js`: transcripts + subagent transcripts + git commits; no hooks |
| STK-Q10 | Which replay first? | **A** own page | `replay.html` (Visszajátszás) |
| STK-Q11 | Community detection? | **A** Louvain | same algorithm in own code (`lib/louvain.js`), because the graphology package would need a download; swappable |
| STK-Q12 | Meaning search model? | **B** bge-m3 | provider in `lib/embed.js` via a local Ollama; **off until Ollama + `ollama pull bge-m3` are installed** (not done: it is a program install and a 1.2 GB download) |
| STK-Q13 | Self-maintenance order? | **A** | observability (`lib/health.js`, HEALTH.md, `doctor`) → propose-only helper (PROPOSALS.md); link prediction not started |
| STK-Q14 | Metrics every build? | **A** | STATUS.md shows each metric next to the previous build; history in `data/metrics.jsonl` |
| STK-Q15 | Sun / shadow study? | **A** own line later | not built; a BRIDGE/Planner line of its own (ROADMAP "Its own sessions") |
| STK-Q16 | Organisation system? | **A** PARA tags | derived from states (`lib/enrich.js`), shown on node cards and in STATUS.md |
| STK-Q17 | Concept-map verbs? | **A** per link type | `schema/links.js`: Hungarian + English verb and back-verb per relation; node cards read links as sentences |

STK-Q1 … Q7 above are still unanswered; the code follows their A where it had to choose (stays outside the repo, rebuild by hand, pillars by hand with suggestions). The MCP server was registered at user scope on 2026-11-06, at the Founder's go-ahead. That covers the C half of STK-Q2. The A half was written on 2026-11-06, again at the Founder's go-ahead. It is a section "Ask the VRG Stack before reading files" in the repo's root `CLAUDE.md` (not committed yet) plus a house-rule line in the DevLog session-brief template (`notes/devlog/build.js`), which reaches the `sessions/*/CLAUDE.md` briefs at the next morning pass. So STK-Q2 is now in effect as A, both halves.

## Konnektóm (connectome page), 2026-11-07

Asked as a clickable form; the Founder answered "All A".

| Id | Question | Answer | What was done |
|---|---|---|---|
| CN-Q1 | Size of one neuron? | **A** 2 KB | the typical memory note is 2 151 B and the typical brief 2 098 B; a record-only node (300–500 B) is 1 neuron |
| CN-Q2 | Code layer C (78 MB)? | **A** text files only | binaries (PDF, KiCad, images, archives …) skipped: 12 800 neurons instead of 38 600; a cap of 1 024 neurons per item is a safety net only (4 items reach it) |
| CN-Q3 | Where does the page live? | **A** `notes/stack/connectome.html` | data in `out/connectome-data.js`, written by every build and by `stack.js connectome`; serve.js regenerates it on demand |
| CN-Q4 | What fires in the stem? | **A** recordings + event log | the newest 14 recorded runs replay step by step; what the last build added pulses |
| CN-Q5 | Kind of view? | **A** 3D brain | plain WebGL2 in the page (Three.js would need ES modules, which do not load from file://) |

## Holo order (orb.html), 2026-11-07

Plan: `research/ORB-PLAN.md`. The answers came back through the clickable form.

| Id | Question | Answer | What was done |
|---|---|---|---|
| HO-Q1 | What is one main pathway? | **A** DevLog lines | 50 lines; each node gets a primary line by score (+4 linked to the line, +2 to one of its sessions, +1 touched by such a session's run, +0.5 through a pillar), and a second line when that one scores at least half as much; 1 585 of 2 068 nodes (≈ 92 % of the mass) are on a line |
| HO-Q2 | Which view first? | **C** both | one page, two shapes, ⇄ morphs between them |
| HO-Q3 | Animal for the inverted view? | **A** octopus | the origin is the centre of the base, one arm per line; tier by state (active + recurring in front and tall, waiting, then parked / ended drooping); the newest work is at the tip; decisions are the suckers; nodes without a line sit in the mantle |
| HO-Q4 | Edges? | **A** bundled per pathway | 457 bundles between lines through the origin; a node's own edges only when it is selected |
| HO-Q5 | Nightwatch? | **Night's Watch (GoT)**, asked again 2026-11-07 | the Watch has no charge, only a plain black shield; in pen heraldry black (sable) is crossed hatching. Built as the **Őrség** look: Petra Sancta hatching per line state, gold dots for active work, the Wall at 7 / 14 / 30 days quiet with a watch list. Own drawing, no show artwork |
| HO-Q6 | Where? | **A** `orb.html` | shares `out/connectome-data.js`; START → R Rétegverem 5 (server) / 6 (file) |
| HO-Q7 | Őrség, second round (2026-11-07) | the hatching look dropped for now; Őrség = **the lock** | the Earth hologram's triangle mesh is the lock on the Jarvis sphere: open = chunks hover outside, greyed; locked = they fly back and snap on, the cross points glow, the inside shrinks to a small amber orb. The hatching code stays, switched off |
| HO-Q8 | Earth + Jarvis (2026-11-07) | **both** a fourth form and the transit | Föld = hologram Earth (pathways as countries); Mag = the three designs crossed (Jarvis shell outside, brain inside with inner shell layers instead of the stem, entry points on the surface); ⟳ Átmenet routes every change through Mag. References only: the Sketchfab "Earth Hologram style HUD" model (tkkjee) and ethanplusai/jarvis's orb; no asset or code taken |

## Brain parts + axioms (connectome.html), 2026-11-07

| Id | Question | Answer | What was done |
|---|---|---|---|
| BR-Q1 | Where does each part of the stack sit in the brain? | mapped by function (my proposal, change it any time in `lib/connectome.js` `regionOf`) | frontal = I, E, F plans, briefs, codephrases, council · parietal + motor strip = C code · temporal = memory notes, G documents (higher auditory centre) · occipital = F apps, features (higher visual centre) · thalamus = L lines · hypothalamus = Q decisions, house rules, schedules · superior colliculi = G signals, U days (lower visual centre) · inferior colliculi = L sessions, R session starts (lower auditory centre) · cerebellum = agents, tools, generators, workflow kit · pons = U runs · medulla = R commits, merges. Cortex communities are split between the hemispheres to balance them |
| BR-Q2 | What is a "neuron" now? | the user's words: the 2 KB unit is a **node**, the axiom connector is a **neuron** | a file's 2 KB nodes grow as patch / string / tree (`brain.js grow`), joined by a thin web; every 12, 24, 48, 120, 220, 400 KB of continuous data is an axiom with its own neuron; tracer lines join neurons of activated axioms (fading after 45 s). 6 430 neurons on the 2026-11-07 data |

## Third round (2026-11-07): the repo, the coherence shell, the Jarvis core, neuron codes

| Id | Question | Answer | What was done |
|---|---|---|---|
| ST-Q1 | Where does the stack live? | the user: in the toolset repo | moved to `Stack/` in Planner_VRG_U100 (`out/`, `data/` are not committed). START `{stack}`, the MCP registration (`~/.claude.json`), CLAUDE.md and publish-stack.js point there. The old `H:\VRG\Full\notes\stack` stays as a stale copy until `Stack\tools\link-notes.ps1` turns it into a link (it is held open by running Claude sessions' MCP servers) |
| HO-Q9 | Gömb: readable text + a coherence indicator | the Jarvis wobble sphere just under the outer sphere | `coherence()` in orb.html: every pathway gets a trouble score (a live line gone quiet, its unlinked members, waiting) and each shell particle takes the score of the rings below it; calm slow waves where coherent, harder waves, warm colour and a slow stepped glitch where trouble grows. The line card shows "koherencia". The page's faint text colours were raised |
| HO-Q10 | Mag: not a brain shape | a Jarvis-style sphere | `magCore()`: mirror-symmetric on a cube / octahedron frame; cortex at the 8 cube corners (parietal = cloud / thin-shell patchwork, temporal = holed shell, frontal = half-disks, occipital = rings), cerebellum spread as two thin patchy shells, colliculi as crossed rings and half-disks, thalamus disks, hypothalamus the middle cloud, small files as mini clusters in the gaps, bridges between the layers, broken great circles as the mechanical frame |
| HO-Q11 | Blur and orbs | both as toggles (⚙ Nézet) | ◉ Éles pontok (P): hard little discs; ϟ Impulzus (I): firing as thin jagged electric streaks instead of light orbs. Both pages, remembered per viewer |
| HO-Q12 | Janky header, full screen | one row + a ⚙ Nézet menu; ⛶ full screen | both pages; F / Esc; in the VRG App the same button hides the app bar and the system bars (`VRGApp.fullscreen`) |
| NC-Q0 | Neuron addresses | 6 chars: gate letter + 2-char file family + 3-char run | `neurons.js`, `out/neurons.json`, `node stack.js neuron <addr>`, the Konnektóm card; 13 gate kinds (r f m g x t a d n h c s e). Design and the open NC-Q1…Q4: `research/NEURON-CODES.md` |
| LV-Q1 | One more basic view: the layers exploded | an isometric stack of horizontal planes, far enough apart not to cover each other, vertical connectors between them | `layers.html` (Rétegek): orthographic isometric camera; each layer laid out by its own links (force layout, repulsion only inside a layer, community pull), linked nodes across layers pulled gently above each other so the connectors trace multilayer strings; connectors drawn with MAX blending (no white glare). Click a layer = solo, right-click = hide; card lists a node's links by layer. START R → 7, phone page `stack/retegek.html` |

## Ötletfolyam (lineage.html, layer I), 2026-11-09

Page 1 of the 2026-11-09 Stack page run. The Founder was away; each choice below was made by the builder and can be changed.

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P1 | File and name | A `lineage.html` "Ötletfolyam" · B `otletfolyam.html` · C a view inside `layers.html` | **A**: English file names like the other pages, Hungarian title; START → R → 8 |
| STK-P2 | What is a spring (source of the river)? | A only the "Need: …" nodes (11) · B every root (25) · C inferred ideas that are a "Need: …" or have no parent (15) | **C**: the need nodes plus the inferred roots ("Electrical installation work", "From the hobby electronics", "Born for the DM1 house" …); built or documented roots are not springs, they are only shown as "own start" |
| STK-P3 | Shape of one idea | A a dot with links (a DAG drawing) · B a Sankey of flows · C a stream from its date to its last offspring, branches leave the stream just before the child | **C**: reads as a river and keeps every date exact; a leaf gets a short fading tail (5 days, dormant 2); a merge gets a small hollow diamond where it joins |
| STK-P4 | Width | A the source's own rank · B PageRank · C downstream reach (distinct descendants) | **C**, square-root scaled, 2–9 px for streams; a branch takes its child's width. "Utódok" in the card is the same number |
| STK-P5 | Layout and the phone | A time top→bottom on the phone · B left→right everywhere, the river in its own scroll box · C a list on the phone | **B**: the 11 source lanes are bands; inside a lane ideas are packed greedily into tracks by measured label width, so labels never overlap; on the phone the river scrolls inside its box (9 px/day), the card sits below, the page itself never scrolls sideways |
| STK-P6 | Scrubber | A hide ideas after the date · B grey them (ghosts) · C both, switchable | **A**: "reveal up to a date" literally; streams are cut at the playhead; the VRG UI Kit scrubber (play, steps, keys, reduced motion = steps instead of a glide); the view follows the playhead; `#t=YYYY-MM-DD` |
| STK-P7 | What the click shows | A the vertical links flat · B grouped by layer in stack order, pillars apart · C only F | **B**: F, L, Q, A, R, C, G (each links to `connectome.html#sel=<id>`), name matches (`alike`) in italics marked "≈ név"; then the direct children, the parents and the springs upstream; the river keeps the idea's ancestors and descendants lit (siblings dimmed) |
| STK-P8 | Data path | A read `out/stack.json` in the page · B a module that takes the built graph plus the I source for what the stack clips (full fate, evidence, the ~ date mark, lane names) | **B**: `lib/lineage.js` → `out/lineage-data.js` (≈ 70 KB), optional stage `lineage` after `connectome`; `stack.js lineage` rewrites it alone; backward-in-time links are counted and shown in the card (0 today) |
| STK-P9 | Look and themes | A Mélyvíz dark only like the other Stack pages · B kit themes Mélyvíz + Papír, auto by the system, a button to pin one | **B**: link kinds take kit tokens (dev = water teal, fork info, merge idea, trig warm, feed ok, meth warn, look magenta); inferred links dashed; dormant grey and italic; the kit is linked from `../shared/vrg-ui-kit` (not inlined); `serve.js` now also maps `/shared/` so `../shared/…` links work through the server too (this also fixes the Mélyvíz link of `layers.html`, `connectome.html`, `orb.html` there) |
| STK-P10 | Where it was built | A the main checkout (the run's rule) · B this session's worktree branch | **B**, forced: the session's harness refuses writes to the main checkout from a worktree session. Built and committed on `claude/stack-pages-build-prompt-9ef89d`; the branch needs a merge into `main` (only `launcher/vrg-menu.json` may meet a neighbouring change there) |

## Vezérlőterem (control.html, layer A), 2026-11-09

Page 2 of the 2026-11-09 Stack page run. The Founder was away; each choice below was made by the builder and can be changed.

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P11 | File and name | A `control.html` "Vezérlőterem" · B `vezerloterem.html` · C a tab in `replay.html` | **A**: English file name like the other pages, Hungarian title; START → R → 9; links `#sel=agent:arnold`, `#sel=go:MAIN`, `#sel=day:<date>` |
| STK-P12 | Shape of the Council flow | A a force graph of the A layer · B the Kit Gyár spine (one line of stops) · C lanes left → right: Alapító, Irányítóterem, Tanács, Szerződők, Munkások, filled from `docs/council/ROSTER.md` + `.claude/agents/*.md` | **C**: it is the call chain the charter describes. Shapes from Kit Gyár (square = start, octagon = where it is decided, circle = runs a package, dashed square = one narrow task); wires: Founder → Bernard → seats (dashed to the vacant Stubbs / Lee), seats with the Agent tool → contractors and workers, Bernard → Theresa ("serves Bernard"), Felix → workers. A click lights the node's wires and dims the rest; the side panel carries tools (with what each lets it read or do), briefs, memory and stack links |
| STK-P13 | How the build gets brief state | A `require('tools/brief-state.js')` · B run it with `--check` as a child process and parse its `HIBA id: …` lines · C re-implement the check | **B**: requiring it runs its top level, and without `--check` in `process.argv` that **rewrites the briefs**; re-implementing would drift from the tool. ≈ 2 s per build; the page shows the command, exit code and summary, and says plainly when it did not run |
| STK-P14 | When is something stale or quiet? | A colour only · B fixed thresholds with a mark and a word | **B**: agent quiet after 14 days with no recorded use; memory fresh ≤ 14, ripe ≤ 30, old > 30 days (frontmatter `modified`, else file time); a live GO file nobody changed or named for 21 days is quiet; a brief is stale or broken when `brief-state --check` says so. Every state has a glyph + word (⚠ elavult, ✕ hibás, ◌ csendes / nincs rögzített futás, ⌀ nincs függőleges kapocs, ⏳ régi, ○ üres szék). "Used" = launched as a subagent (archive `subagents/*.meta.json`, agentType only) or a recorded run read the agent's file. Today no council agent shows a recorded run: the archive has only general-purpose / Explore / statusline subagents, and a main session started with `claude --agent …` is not named in the transcript, so most agents carry "nincs rögzített futás" — true to the record, not a judgement |
| STK-P15 | Usage per day: by session start or by step | A a session's whole tokens on its start day (the U `day` nodes) · B every step on the day it ran (read from `out/recordings/*.jsonl`) | **B**: long sessions span days (one ran 10-30 → 11-07); A piled it all on its first day. 60 days, four measures (new tokens = in + out + cache write; cache read; steps; runs); days after the last recorded step are hatched "nincs felvétel", not zero. A day opens its runs, each linking to `replay.html#<sid>` |
| STK-P16 | What is shown of memory and settings | A full memory bodies · B the one-line description, clipped to 160 chars · C names only | **B**: enough to judge freshness, nothing more; no settings values, tokens or credentials are read. Schedules take only cron / enabled / last-run from the desktop app's `scheduled-tasks.json` where it exists on disk (found today for `solomon-intern`: Monday 07:40 local, enabled); a task with no such file still shows its SKILL.md |
| STK-P17 | "Memory with no vertical link" | A the stack's `deg.v` (counts U `touched` and pillars) · B only links to F, I, Q, L, R, C, G | **B**: a run reading a note is use, not a link, and a pillar is not a layer; 2 of 93 notes are suspicious today. Seen on the way: `lib/layers.js` reads memory type with `/type:\s*(\w+)/`, which matches `node_type: memory` first, so 81 notes are kind `memory/memory`; this page parses the indented `type:` itself. Left for a person (other pages key on the kind) |
| STK-P18 | The Kit Gyár "stop anatomy" here | A leave it out · B one start per GO codephrase: question = the GO file and its CLAUDE.md line, the read chain CLAUDE.md → GO file → briefs → owner, herd = owner department / Konnektóm / layers, left-out box = stale briefs, old or unlinked memory naming it, a quiet GO file | **B**: a session's start is this layer's "stop"; the box turns green ("minden friss") when nothing is stale. Built in the worktree like page 1 (STK-P10) |

## Commit-pixel (commits.html, layer R), 2026-11-09

Page 3 of the 2026-11-09 Stack page run. The Founder was away; each choice below was made by the builder and can be changed.

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P19 | File, name and data shape | A `commits.html` "Commit-pixel" · B `commitpixel.html` · C a view in `layers.html` | **A**: English file name like the other pages; START → R → 0; `lib/commitpixel.js` → `out/commits-data.js`, optional stage `commits` after `control`, `stack.js commits`. Compact: string tables (branches, areas, pillars, relations, linked nodes) and one array per commit, a link is one integer (node × 16 + relation). 215 KB for 440 commits and 3 515 links; the page draws in ≈ 7 ms, a filter re-colours in ≈ 0.2 ms |
| STK-P20 | Where do the facts the stack drops come from (time of day, full refs, full parents, files)? | A the stack only (no time, refs clipped to 60 chars, folders only) · B add them to the public R nodes in `stack.json` (a schema change for every reader) · C one `git log --all` + `git for-each-ref` inside the stage | **C**: `stack.json` stays as it is; the stack's R nodes remain the set and supply titles, TL;DR, kind, pillars and every vertical link. If git fails the page still opens: areas from the commit's C links, one unknown lane, and the page says so |
| STK-P21 | Which branch is a commit on? | A ref names at the tips only · B `git name-rev` (nearest ref, often a tag or a later branch) · C first-parent chains claimed by the tips: main first, live branches before archived ones (`archive/<date>/<branch>` tags), oldest tip first; then the second parent of a merge claims its chain under the name in the merge message; the rest "(névtelen ág · <merge>)" | **C**: a commit belongs to the line of work whose first-parent history it is on, which is how a person reads a branch. Today 60 lanes, none unknown (secacc, planner-stack, dev-all … come back from the archive tags) |
| STK-P22 | Colour steps | A fixed bounds (the kit heatgrid's 1/3/6/10) · B quartiles of what the filter shows · C quartiles of all busy days, fixed while filtering | **C**: today 1–2, 3–9, 10–17, 18+; a colour always means the same number of commits, so a filtered grid reads as "less", not re-scaled. Not by colour alone: the count is in the tooltip, the readout (`aria-live`) and the panel; a dot marks a merge day; today is framed |
| STK-P23 | Grid renderer and span | A the kit's `VK.heatgrid` (DOM cells, `setData` rebuilds everything, whole calendar years, no hook for lanes) · B our own SVG in the kit's tokens (`--vk-heat-0…4`), drawn once | **B**: the filter only swaps one class per cell; a resize or the lane toggle redraws. The span is the first commit's week → today's week as one strip that scrolls inside its own box (with 8 weeks of history a year wrap is not needed; the year is written at the first month and at every January; colliding month labels are skipped). Cell 14–34 px to fit the box. Keyboard: ← → week, ↑ ↓ day, PageUp/PageDown the previous/next day with commits, Enter |
| STK-P24 | Branches and merges | A only a mark per day · B lanes under the grid on the same x axis (each week column split in 7), forks grey, merges warm, label after each lane's last commit | **B** + the merge-day dot in the grid. Branches with 1–2 commits (51 today, mostly `desktop-os/WP-*`) share one "egyéb ágak" row until "Minden ág" is pressed; a click on a lane filters by that branch |
| STK-P25 | Area, filter and the day panel | A area = C folder · B area = top-level folder of the touched files | **B** (root files are "(gyökér)"), filter = pillar ∧ area ∧ branch, in the link (`#d=…&c=…&p=…&a=…&b=…`). The day opens its commits by time (TL;DR, merge, ref marks; with a filter the matching ones first), a commit opens parents, children, mentions, files, pillars and its links; the day lists DevLog lines with their sessions under them, runs (→ `replay.html`), ideas, decisions, the agentic layer, folders and documents (→ Konnektóm). Built in the worktree like pages 1–2 (STK-P10) |

## Döntésnapló (decisions.html, layer Q), 2026-11-09

Page 4 of the 2026-11-09 Stack page run (second run). The Founder was away; each choice below was made by the builder and can be changed.

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P26 | File, name and data path | A `decisions.html` "Döntésnapló" · B `dontesnaplo.html` · C a view in `stack-search.html` | **A**: English file name like the other pages, Hungarian title; START → R → N. `lib/decisions.js` → `out/decisions-data.js` (≈ 250 KB), optional stage `decisions` after `commits`; `stack.js decisions` rewrites it alone (it then re-reads the layers and the join itself, ≈ 1.5 s). The build hands the stage the Q layer's own nodes (they keep the parser's line number, which `stack.json` drops) and the join's nodes (their unresolved `q:` mentions) |
| STK-P27 | What does a question "block", and how are the open ones ranked? | A every link counts the same · B a weight: each DevLog line by its state (active, waiting, recurring 3; parked 2; ended, absorbed, personal 1) + its sessions ½ each (folded under their line) + features 3 + briefs, live GO files, agents, CLAUDE.md 2 + other agentic files 1 + the file's own "Blocks H2" note 1 · C only the file's "Blocks" note | **B**: a quiet line or a passing session should not outrank a live one. The weight is on every card ("súly") with its formula in the tooltip; other orders: namespace and number, or oldest first. Today 19 of the 46 unanswered questions are linked from anything; HUB-Q1 leads (8). Links to I, Q, R, U, C, G are listed as "említi", not counted |
| STK-P28 | How is the parser's ≈ shown? | A show its state as fact · B correct it in this module · C show its state as it is, and mark "≈ kétes" with the evidence where the file's own text disagrees | **C**: the page must not quietly differ from the rest of the stack. "Kétes" when another line of the same file names the id with "answered", "in effect" or "= X"; when an `…a`/`…b` sub-item sits under an answered parent; or when an answered item shows no answer anywhere. The panel shows the file's other lines naming the id and the whole entry, so a person can judge |
| STK-P29 | The date of a question | A the file's time · B `git blame` of its line · C the first date found in the item's own line, then the nearest heading above it, then the item's text; then `git blame` of the line (in the file's own repo); then the file's time | **C**, and the panel says which one it is ("a sorából", "a fejlécből", "git blame" …). The Workflow Kit is not a git repo, so its file falls back to headings and file time |
| STK-P30 | Which unanswered questions get buttons? | A only `open≈` · B `open≈` and `default A` | **B**, in two sections: "Unanswered = A" means the work went ahead on A, not that anyone answered; the Founder may still want B. Answered ones are read-only, folded by namespace (one collapsed list, then one fold per namespace) |
| STK-P31 | Options "as written in its file" | A the letter only · B the option text verbatim (markdown kept), read from bullets (`- **A** …`, `- B … · C …`), inline lists on the question line (`A **300 mm** · B 250 · C 200`) and option tables (`| L-1 | Proposal | A ★ | B | C |`) | **B**: a run counts only when it starts at A and steps one letter at a time. Recommended = what an option's own note says ("A (recommended)", ★), else the one bold letter (when every letter is bold, as in the Views file, boldness says nothing), else the file's "A = recommended". For the Kit file the question row of the option table is used, not the answers table the parser met first |
| STK-P32 | What the A/B/C buttons copy | A a one-line "answer X with B" · B a full prompt in the Thread Board's style | **B**: the decision id and question; the file as an absolute path, plus the repo root and the repo-relative path; the line; the option's exact text (not just its letter); the date the button is pressed (computed in the page); the ≈ state; then: check it is still open, write it in the file's own format with that date, keep the options, update what it unblocks (each DevLog line with `notes/devlog/lines.js`, each brief or memory note by absolute path, each feature, the file's own "Blocks" note), ask before changing code that follows another option, rebuild the stack, report in five lines, never commit or push unasked. "Egyéni válasz" copies the same prompt with the typed text (empty = a toast, nothing copied). Clipboard with the `execCommand` fallback and the select-and-Ctrl+C box, as on the Thread Board |
| STK-P33 | The questions with no file | A a count · B every id with every node that names it, by layer, plus the first document line that asks it · C B plus a prompt | **C**: 112 ids today (OMCT, REA, MW, CH, E5, E6, FX, HK, KG …). Most do have a text, just not in a DECISIONS file, so the line shown is the one that asks it (the id at the start of a line), documents first, then memory notes. The prompt finds the question and proposes a DECISIONS file for it, and asks before writing anything |
| STK-P34 | Layout on the phone | A the side panel stacked below the list, as on the other pages · B a full-screen sheet with "← Vissza a listához" | **B**: the list is about 270 rows, so a panel below it would be far away. Desktop keeps the side panel. `j` / `k` walk the list, `/` searches, Esc closes the panel, then clears the filter |
| STK-P35 | Where it was built | A the main checkout · B this session's worktree branch | **B**, forced like STK-P10: the harness refuses writes to the main checkout from a worktree session. Built and committed on `claude/vrg-stack-layer-pages-0b92dd` for the coordinator to cherry-pick |

**What the Q parser (`lib/layers.js` `decisions()`) gets wrong, seen while building this page.** Left as it is: other pages read the same layer.

- Five of the 14 files yield no decision. Two have none to give (`Planner/projects/varler-planner/docs/DECISIONS.md` is a rationale file, `docs/city/wp/p00-decisions.md` a stub). Three use formats it does not know: `docs/mobile/DECISIONS.md` (`- **D-1 · App identity** (2026-10-29: **A**)`), `docs/city/homeland/06-decisions.md` (`| CITY-D34 TMOG | **B** … |`) and `BRIDGE/_build/BRIDGE-A-002_decisions.md` (`| **D01** | … |`). Ids with `-D` or a bare `Dnn` are not decision ids to it.
- `D-V5-2a` and `D-V5-2b` read as open≈, but they are sub-items of `## D-V5-2 · … — answered 2026-10-14`. The section rule only looks at `answer` in a heading that is not itself an item.
- `Stack/DECISIONS.md` line 58 says "STK-Q1 … Q7 above are still unanswered; the code follows their A" and that STK-Q2 "is now in effect as A". The parser reads STK-Q1 as answered and STK-Q2…Q7 as open≈; neither "follows their A" nor "in effect" is a default-A or answered rule.
- KIT-L1…L18: the first line that names an id wins, which is the answers table, so the node title is the answer ("KIT-L1 — A") and the question row is never read.
- Ids with a letter other than Q (`STK-P1`…, `CITY-D34`, `D-1`) are never decisions, so this run's own STK-P decisions are not in the Q layer. Inline sub-answers ("**Q10b = A**" inside HUB-Q10) are not items either; HUB-Q10b therefore shows up as a mention with no file.
- LAYERS.md §2 still says 119 decisions in 13 files; the build now reads 158 in 14 (8 open≈, 38 default A, 112 answered).

## Vonaltérkép (metro.html, layer L), 2026-11-09

Page 5 of the 2026-11-09 Stack page run (second run). The Founder was away; each choice below was made by the builder and can be changed.

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P36 | File, name and data path | A `metro.html` "Vonaltérkép" · B `vonalterkep.html` · C a view inside the Thread Board | **A**: English file name like the other pages, Hungarian title; START → R → M. `lib/metro.js` → `out/metro-data.js` (≈ 430 KB), optional stage `metro` after `decisions`; `stack.js metro` rewrites it alone from `out/stack.json`. The Thread Board stays the L row's first page (START F); the L row in LAYERS.md §1 names both |
| STK-P37 | Where the line ↔ line relations come from | A re-read `lines.js` · B the graph's L ↔ L links | **B** for the map (fork, next, feeds, absorbed-by, overruled-by as the stack holds them, so the page cannot differ from the rest of the stack); the reasons ("why") are read from `lines.js`, which the graph drops |
| STK-P38 | What a station is, and when | A one per session, at its start · B one per session × line, timed by that session's own prompts on that line, sliced exactly as `notes/devlog/build.js` does (a desktop fork's replayed prompts dropped, ASSIGN `null` = noise, unassigned → "Unsorted sessions") | **B**: ASSIGN splits some sessions across lines, and a station must sit where the line was really moved. A session on several lines is drawn as an interchange (a thin link between its stations). Stations closer than one mark merge into one pill with a count (time is never shifted to make room); a click lists them |
| STK-P39 | The quiet threshold | A 5 days, as the Thread Board and DevLog (`STALE_DAYS`) · B 7 days · C a fixed number with no control | **A**, adjustable in the header (**Csend**: 3 / 5 / 7 / 10 / 14 / 21, `&q=` in the link). A gap between two stations longer than it is red, dashed and labelled "csend N n" where it fits (any line state). After the last station: active and waiting lines get a red dashed tail to today with a ⚠ mark and a "⚠ N n csend" badge by the name (the Thread Board's rule); parked, recurring and personal lines get a dotted tail; ended, absorbed and overruled lines get a terminus bar and "→ where the work went". Red is never a lane colour, so red only ever means quiet, and it never stands alone (dash + ⚠ + word) |
| STK-P40 | The DevLog harvest is older than the stack (sessions.json 11-01; 52 recorded runs since) | A hide it · B show the harvest date as a dotted line, say under the quiet list that part of the quiet is only apparent, and put the later recorded runs on their own bottom track "Aratás után · még nincs vonalon", each opening its replay | **B**: the page must not claim lines are quiet when the work just has not been filed yet, and must not guess which line a run belongs to (that is `lines.js` ASSIGN's job, by hand) |
| STK-P41 | What "Folytatás" copies | A the Thread Board's item prompt verbatim, for the line's thread · B the same shape, line-centred | **B**, keeping the board's wording line by line: "Fresh start on one open VRG item." · Item = the line name + its next step · Thread (the first `threads.js` thread naming the line; others as "Also on thread") · Codephrase · "DevLog line: … Its next step" · "Line brief: …\sessions\<line>\CLAUDE.md" · Read first · Still open on this thread · the four "How to work" bullets. Only the last bullet changes: it asks for the one-line change in `lines.js` (status and nextStep) instead of `threads.js`, since the item is the line, not a thread chip. The prompt text is shown under the button |
| STK-P42 | Lines with no brief, and lines that are not open | A copy the path anyway · B the button only for active / waiting / parked / recurring lines; the brief line only when `sessions/<line>/CLAUDE.md` exists, otherwise the panel says the file is missing and the prompt leaves it out | **B**. An ended / absorbed / overruled line shows "Végállomás" and buttons to the line(s) its work went to; a personal line and the Unsorted pseudo-line get no prompt (today every open line has its folder, so the missing-brief note is a code path only) |
| STK-P43 | Order of tracks | A lanes in `lines.js` order, lines inside a lane by their first event (fork, station or milestone) · B by state · C by last activity | **A**: the charter's "lines in lanes, sessions by time inside their line"; forks then flow downwards inside a lane. The quiet ranking lives in the list above the map, not in the track order |
| STK-P44 | Feeds connectors | A on · B off by default, a legend toggle | **B**: 11 feeds lines cross most of the map and say "uses its output", not a hand-over; fork, next and absorbed-by / overruled-by are on. All four have toggles; a selected line dims everything not on it |
| STK-P45 | Where it was built | A the main checkout · B this session's worktree branch | **B**, forced like STK-P10 and STK-P35: the harness refuses writes to the main checkout from a worktree session. Built and committed on `claude/vrg-stack-layer-pages-0b92dd` for the coordinator to cherry-pick |

## Futásnapló (runs.html, layer U), 2026-11-09

Page 6 of the 2026-11-09 Stack page run (second run). The Founder was away; each choice below was made by the builder and can be changed.

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P46 | File, name and data path | A `runs.html` "Futásnapló" · B `futasnaplo.html` · C a list view inside `replay.html` | **A**: English file name like the other pages, Hungarian title; START → R → F. `replay.html` stays the step-by-step view under it, linked from every run. `lib/runs.js` → `out/runs-data.js` (≈ 650 KB), optional stage `runs` after `metro`; `stack.js runs` rewrites it alone from `out/stack.json` and the recordings (≈ 0.7 s) |
| STK-P47 | Which clock: the day boundaries and the time-of-day axis | A UTC days and a UTC axis, as the U layer's `U:day` nodes and the Vezérlőterem (STK-P15) count · B local days and axis, as the Vonaltérkép draws stations · C UTC days with a local axis | **A**: the coordinator asked for the same day totals as the Vezérlőterem, and C would put a 00:30 local step on the day before the one it is drawn on. The per-day totals are computed with the Vezérlőterem's exact rule (each step on the UTC day of its own time stamp; a run with no recording file on its start day) and were checked against `out/control-data.js`: 54 days, 0 differences. The axis says "UTC, helyi = UTC+1"; the panel gives every time in both. Switching both pages to local time would be one change in each module, never one alone |
| STK-P48 | What the bar colour says | A the place · B only named agents vs the rest · C how the run was started, from the transcript's own fields | **C**, six kinds read from the first 256 KB of the archived transcript: named agent (`agentSetting` other than `claude`, e.g. bernard, caleb) · scheduled (`turnOrigin` scheduled) · started by a program or another session (`sdk-cli`, or `turnOrigin` sdk / peer with no human turn) · terminal (`cli`) · desktop app (`claude-desktop`) · unknown. Today 142 desktop, 35 program, 18 terminal, 7 unknown, 4 agent, 2 scheduled. The place is already the row, so colouring by it would say nothing new. The recorder is untouched (no VERSION bump, no re-record) |
| STK-P49 | What a bar's length is | A one bar from first to last step · B the run's active stretches: steps closer than 30 min form one bar, longer pauses are a dotted line | **B**: one run lasted 523 hours on the wall clock with 6 h 39 min of activity; A would paint it as three weeks of work. The panel gives active time, wall time and the number of stretches |
| STK-P50 | Rows | A one row per place (worktree or checkout), sub-tracks for parallel runs · B one row per DevLog line · C both, with a switch | **C**, place by default (**Sor**, `&g=line`). The re-root's old paths of the repo (`H:/cwebuser/…`, `H:/Dev-VRG/…`) are the same checkout; the desktop scratch workspaces are one row; each `.claude/worktrees/<name>` is its own row (⑂). A run keeps one track for all its pieces that day; tracks are packed greedily, with room kept for an outside badge; rows keep one order on every day (busiest place first) so they do not jump. On the phone the row name sits above its tracks instead of in a column |
| STK-P51 | A run over midnight, or over several days (one ran 09-22 → 10-14, one 10-30 → 11-09) | A draw it only on its start day · B cut it at midnight: on every day it has steps, its pieces that day, with ‹ / › at the day's edge and a dotted line to it when it goes on before / after; days with no step of it show nothing (it was idle) · C draw it on every day between start and end | **B**: it matches the totals (a run counts on each day it has steps), and C would fill idle days with a line that did nothing. The list marks a cut time with ‹ ›, the panel lists the run's days with their steps, and a click on one moves there |
| STK-P52 | Live recording (`data/live`) | A nothing until hooks exist · B a build-time reader: when `data/live/` exists, count each `<sid8>.jsonl` (steps, first and last time, top tools), one green line with the newest sessions; when it does not, one line saying live recording is not on yet (ROADMAP 2.5) · C B plus polling from the page | **B**. ROADMAP 2.5 / 5 and ARCHITECTURE §4 say only "a PostToolUse hook appends steps in the checkStep shape to `data/live/<sid8>.jsonl`; record.js merges them in", so that is the assumed shape and nothing more is read from it. No polling: a `file://` page cannot list a folder, and the merge into the recordings is the recorder's job. No hook was installed |
| STK-P53 | Size: thickness or badge, steps or tokens | A thickness = the run's total steps · B thickness and number = its steps on the shown day (log scale, 4–18 px), tokens in the tooltip, the list and the panel · C tokens | **B**: the bar is drawn on one day, so it shows that day's work, the same unit as the day's totals. Tokens are not drawn: they are dominated by cache reads (often 100× the output), which would make every long session look the same. The number sits inside the bar when it fits, otherwise just after it (the packing keeps that room), otherwise it is only in the tooltip |
| STK-P54 | The replay link | A always `replay.html#<sid8>` · B only when the replay page holds that run | **B**: `replay.html` silently opens the newest session for an id it does not hold (it keeps runs with ≥ 3 steps). The module reads `out/replay/index.js`; a run it lacks gets a greyed "nincs visszajátszás". Checked: `replay.html#995bdec6` from this page opens 995bdec6 |
| STK-P55 | What can be copied | A nothing · B the session id, `claude --resume <sid>`, `cd <Stack> + stack.js session <sid8>`, and the run's file list | **B**, with the Thread Board's clipboard → `execCommand` → select-and-Ctrl+C fallback and a toast. No prompt is offered: a run is a record, not an open item (the Vonaltérkép's Folytatás covers its line) |
| STK-P56 | Where it was built | A the main checkout · B this session's worktree branch | **B**, forced like STK-P10, STK-P35 and STK-P45: the harness refuses writes to the main checkout from a worktree session. Built and committed on `claude/vrg-stack-layer-pages-0b92dd` for the coordinator to cherry-pick |

## Answered 2026-11-10: Stack Strings, the live twin and the viewer (research/STRINGS-PLAN.md §8)

Asked in one round in the session that built S1 + S2.

| Id | Question | Answer | What follows |
|---|---|---|---|
| STK-Q18 | Name of the selection trail | **A** Füzér / Stack String | `lib/strings.js`, `stack.js string`, MCP `stack_string`; Hungarian UI says Füzér |
| STK-Q19 | Threads and pillars | **A** threads become pillars | one list in `entities.js`; each pillar may carry an `area` and the board's hand fields (S2) |
| STK-Q20 | Is the board's six-step status kept by hand? | ~~**B** computed only~~ → **narrow A** (revised the same day, see below) | status computed wherever an F row exists; an optional hand `status` only on pillars with no F row; drift cards when hand and evidence disagree |
| STK-Q21 | Write-back scope for the first release | **A** threads + lines + decisions answers, with diff approval | S6 editors in that order; nothing commits |
| STK-Q22 | Default detail in the Viewer | **A** Auto (Fine on desktop, Normál on phone) | thresholds measured in S9 before they are fixed |
| STK-Q23 | G in the layer text | **A** whole documents | ≈ 4.6 MB of `.md` text in `out/layertext/G.bin` (S8) |
| STK-Q24 | Order of new layers | **A** T → N → P → K → J, then STK-Q5's | S3 builds T; S11+ the rest |
| STK-Q25 | `layers.html` | **A** replaced by the Viewer under the same key | when S9 lands |

## Stack Strings S1 + S2 (builder's choices), 2026-11-10

Made while building S1 and S2 of research/STRINGS-PLAN.md. Each can be changed in `config.js` or `entities.json`.

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P57 | Class order: the plan lists Orphan last | A as listed · B Orphan before In build | **B**: with A, code nobody registered that was touched this week reads "In build" and never reaches the orphan list, which is the list check-start's "never heard of" wants |
| STK-P58 | The plan's In build (≤ 14 days) and Built, quiet (≥ 30 days) leave a gap | A a third class for 15–29 days · B quiet starts where In build ends · C keep the gap (falls to Loose) | **B**: one threshold, `inBuildDays` 14. **Loose** is kept for shapes no rule describes (R without C, Q alone …) |
| STK-P59 | Hub damping strength | A activation's (hub 24, d^0.5) · B hub 16, (16 / d)^1 | **B**: with A, a seed next to `docs/city/README.md` (132 vertical links) still pulled in 70 of its neighbours. Seeds and pillars are never damped: a hub's own string is large, and a pillar is the definition of "the same thing" |
| STK-P60 | "F tier ≤ 2" for Program: which F nodes count | A any F member · B members scoring ≥ 0.5 | **B**: a far F node at depth 2 is not evidence that the thing itself is in use. Result today: Planner is Program; Kapu and Gömb are In build because their F rows are tier 3 |
| STK-P61 | Where the threads' hand data lives | A all of it in `entities.json` · B the mapping (area, thread) in `entities.json`, the board's hand fields (note, read, go, done, not-yet, lines) stay in `notes/devlog/threads.js` until S4 | **B**: those fields quote job codes and job paths, and `entities.json` is committed. The build reads each thread's lines from threads.js, so the Past jobs pillar gets its lines without a code in git. A test checks `entities.json` against `tools/anonymise.map.json` |
| STK-P62 | Pillar file format | A keep the JS rows · B `entities.json`, one pillar per line, `entities.js` a two-line reader | **B**: the S6 gateway edits data, not code (§9); one line per pillar keeps a diff to one line. `lib/pillars.js` still reads the old rows |

## STK-Q20 revised, 2026-11-10

Asked again at the Founder's invitation ("if you think otherwise is more beneficial, explain it and ask again"), after S2 was built on B.

Why B fell short: the computed class reads the evidence's shape and recency, the board's six steps read maturity. Under B maturity silently lives in the Features tier alone (Kapu and Gömb read "In build" because their F rows are tier 3, and nothing checks that), and 11 of the 47 thread pillars have no F row at all (sui, rounds, finom, drive, repo, kitgyar, route, cla, buda, pastjobs, openwrt), so a delivered job such as CLA could never read as more than "Built, quiet".

**Answer: narrow A.**
- Status is computed wherever the pillar has an F member: F tier + the string (one hand fact, in `notes/features/data.js`).
- A pillar with no F member may carry an optional hand `status` on the six-step scale (`op · high · mid · low · out · idea`) in `entities.json`. The 11 got their Thread Board value. The build warns (HEALTH) when a pillar has both a status and an F member, since that is the same fact kept twice; the F row wins.
- A drift card when the hand value (F tier or that status) and the evidence are two or more steps apart, proposing a change and never applying one. Built in **S3**, with the "looks done" check in DRIFT.

## Session hooks (ROADMAP 2.5), 2026-11-10

Asked as numbered A/B/C options; the Founder chose A for all four (question 2 after an explanation).

| Id | Question | Answer | What was done |
|---|---|---|---|
| STK-P63 | Where are the hooks registered? | **A** the main checkout's git-ignored `.claude/settings.local.json` | beside the Kódváros and Console hooks; it also reaches sessions in this repo's worktrees (checked: the Console trace hook fires there). Not committed settings (cloud sessions have no H:), not user settings (other projects) |
| STK-P64 | What SessionStart prints | **A** L0 + a build stamp, "STALE" after 48 h | about 730 tokens on startup, `/clear` and after compaction; nothing on resume. Node's own start is ≈ 0.9 s on this PC, the hook ≈ 40 ms more |
| STK-P65 | What Stop appends, and where | **A** one line per turn in `data/live/<sid8>.jsonl` | files from file tools and from path words in shell commands, resolved to node ids; ≈ 70 ms on a 6 MB transcript, reading only what is new. Subagent calls are left to the after-the-fact recorder |
| STK-P66 | The trace-hook entries whose backslashes were lost (`H:VRGFull\tools\node\node.exe`, failing on every call of 8 events) | **A** removed | the working forward-slash entries stay; the file was backed up first. Rebuilding stays by hand (STK-Q3 = A): neither hook builds |

## Stack Viewer S8 + S9 (builder's choices), 2026-11-25

Made while building the layer text (`lib/layertext.js`) and Rétegverem (`viewer.html`, `lib/viewer-layout.js`) from
research/STRINGS-PLAN.md §6. Each can be changed in those files.

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P67 | Order of a layer's bytes | A the layout's order · **B id order** | **B**: the layer text stays independent of the page's layout, so a layout change never rewrites the bytes or the diff; the page copies each node's range into its own order when it builds the particles |
| STK-P68 | A cell of any shape with a Hilbert curve | A one 2^m square, stretched · B a generalised (gilbert) curve · **C Hilbert tiles** | **C**: tiles of 2^t × 2^t, rows in serpentine order, t chosen per cell for the best cover. A keeps 25–100 % of the cell empty; B cannot be computed from `gl_VertexID` cheaply. Locality inside a tile is the true Hilbert's |
| STK-P69 | How the shader finds a particle's cell | A a 4-byte cell id per particle · **B a block table + a short binary search** | **B**: per 256 particles the cell of the first one; the search is then 0–8 steps. The only attribute stays the byte (8 MB at Full, the plan's figure) |
| STK-P70 | The pillars | A an E plane · B spines only · **C both** | **C**: E is the base plane (one cell per pillar, §6.2), and a selection draws the pillar's spine through the centres of its members on each plane, ending in its E cell |
| STK-P71 | Érintésnyom on top of the Viewer (STL-Q2: "the session workflow visualizer integrated on top") | A the Viewer replays sessions itself · **B the BroadcastChannel `vrg-stack`** | **B**: Érintésnyom keeps the lens, replay, live and forecast; it posts its light (`[id, energy, kind]`) and the Viewer colours the same nodes (warm exact, violet inferred, ice dashed forecast) and dims the rest. The same channel carries `select` for S7 |
| STK-P72 | The phone bundle | A the layer text as is · **B byte classes only, 16 bytes a particle** | **B**: the planes look the same, the words under a dot stay on the PC (§9: document contents and client codes never leave it). 4 MB of text → ≈ 260 k classes |
| STK-P73 | Auto (STK-Q22) | **A** Fine on the desktop, Normál on the phone, one step coarser while under 40 fps, remembered | the plan's "first frame under 12 ms" needs a GPU timer most browsers hide; frame times are kept in `localStorage` `vrg-viewer-perf` (`VIEWER.perf()`) so the thresholds can be fixed from measurements here and on the phone |
| STK-P74 | Zoom LOD | **A** the cell in front of the camera, at zoom ≥ 2 and filling ≥ 45 % of the screen, is drawn byte by byte (≤ 4 MB) | the rest stays at the preset; a double-click flies into a cell and does the same |

## Stack Viewer S10 (builder's choices), 2026-11-25

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P75 | Live diff glow without S5's incremental build | A wait for S5 · **B the server watches `out/layertext/index.js`** | **B**: every build writes it last, so any finished build (START R → B, `POST /api/build`, a session's `stack.js build`) sends `changed` on `GET /api/events`; the Viewer refetches only those layers and pulses the nodes whose hash differs. S5 (a source edit → a one-layer build in < 1.5 s) stays open and will feed the same event |
| STK-P76 | What "Kód bájtjai" may read | A the folder on disk · **B the files git tracks directly in it** | **B**: an untracked file (a stray key, a client export) never leaves the disk; sub-folders are their own cells; secret-looking names (the launcher's rule), PDFs, Vendor/ and Planner/apps, /home, /data are refused by name; 4 MB at most. Read-only, 127.0.0.1 only, like the rest of serve.js |
| STK-P77 | When a node is born on the time scrubber | A the day the stack first saw it · **B the work's own date of its first `node+` (a commit's date), else the day seen** | **B**: the baseline build saw everything on one day, which would make the scrubber a single jump; a node the log never names is born on its own date `t`, one with no date is always there. `state` and `edit` events pulse on their day (the same pulse as "changed": one animation, one meaning) |
| STK-P78 | Card actions before the write gateway | **A** the layer's page with the node selected (`#sel=`, `#run=`), the string as text, an opening prompt for a session; Q points to the Döntésnapló's A/B/C prompts | §3.1 ④ keeps copy-prompt buttons as the offline fallback; the diff-approved write actions are S6 |
| STK-P79 | S10 on the phone | **A** the time scrubber yes (ids and day numbers only); the code stream and the live channel no | both need serve.js on the PC; the phone bundle stays text-free |

## The write gateway S6, 2026-11-25

The Founder, 2026-11-25: **build S6, one fixed answer line, decisions only.** So the gateway (`lib/edit.js`, `serve.js`
`POST /api/edit/preview` · `/apply`, the dialog `lib/editdialog.js`) has one editor, and it writes the same line in every
DECISIONS file, whatever that file's own format; the threads, lines, features and ideas editors of §4 wait.

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P80 | The line | **A** `> **<id as the file spells it>** answered <date>: **B** — <option text> · <note> · _(Döntésnapló)_`; an own answer in “quotes” | a blockquote is its own block under a table, a list item or a paragraph without breaking it; it starts with the id and says "answered", which the Q parser reads as an answer in any section, Open included |
| STK-P81 | Where it goes | **A** under a heading item: below the heading · a table row: after the table · otherwise after the item's own lines; blank lines around it | a line inside a table would break the table; the answer stays next to its question |
| STK-P82 | Proof before writing | **A** the build's own parser (`parseDecisionFile`, factored out of the Q adapter, output identical on all 187 Q nodes) reads the new text: that question answered on the same line, no other question's state changed; else nothing is written | the next build reads the file by the same rules, so what the dialog promises is what the Döntésnapló will show |
| STK-P83 | Bytes | **A** a splice into the bytes as they are: line endings (CRLF, mixed) and every other byte unchanged | "a hand edit" leaves no trace beyond its own line |
| STK-P84 | Who may post | **A** only this server's own pages: JSON body, Host and Origin = localhost / 127.0.0.1 on its port | another site open in the same browser cannot post to the gateway (CSRF, DNS rebinding); a refused request writes nothing |
| STK-P85 | After the write | **A** an `edit` event in `data/events.jsonl` (who: the page; the diff's hash), then `POST /api/build` from the dialog | the time scrubber shows the edit; the Döntésnapló reloads, Rétegverem glows the answered node over `/api/events`. Never a commit (START S or a session commits) |

## The live build S5 (builder's choices), 2026-11-25

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P86 | How the join becomes incremental | A recompute only edges touching the changed layer · **B cache each node's extracted refs after the join, re-read only the re-run layer's texts** | **B**: refs keep unresolved keys, so a cached G document that names a decision added a minute ago links it on the incremental build (A would miss it). The refs depend on the known keys too (repo files, commits, sessions, memories): their fingerprint is cached, and when it differs the build is the full one. Tested equal to a from-scratch join |
| STK-P87 | Rank and community on a live build | A recompute PageRank + Louvain · **B keep each node's last ones; a new node gets rank 0, no community** | **B**: Louvain renumbers communities each run, which would recolour every page on every keystroke-save; the next full build makes them exact |
| STK-P88 | Which sources are live | **A** the hand-kept maps (F, I, Q DECISIONS files, L lines and sessions, A memory and agent files, R notes, E threads and entities) | C and G change every few seconds while a session edits code; commits and recordings arrive with a session that ends in a full build anyway |
| STK-P89 | Debounce | A 1.5 s (the plan) · **B 1 s** | an editor's save is over within a second; with 1.5 s the edit-to-page time was 2.5 s, over the 2 s target; with 1 s and the server announcing its own build, 1.4 s |
| STK-P90 | A broken save (a half-written `lines.js`) | **A** the adapter fails before anything is written: out/ keeps the last good build, the pages show "! L hiba" and keep their data; the next good save rebuilds | a live build must never leave the stack worse than it was |
| STK-P91 | How a page refreshes | **A** `lib/live.js` reloads the page (its #hash, so its selection, kept) when a build changed its layer; it waits while a dialog is open or text is being typed, and offers the reload on its badge | every layer page already restores its state from the hash; a reload is the one refresh that cannot go stale. Rétegverem and Érintésnyom refetch in place |
| STK-P92 | The gateway's rebuild | **A** with the live build on, the dialog waits for the server's `changed` instead of starting a full build | one build, not two; the answer is on the pages in about a second |

## The page contract S7 (builder's choices), 2026-11-25

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P93 | Who computes the string | A every page, from the graph · **B the page where the user selected; the bus carries `string` with the members** | one page loads `out/stack-data.js` (on the first selection), the others only light members; a page that got a `select` without a `string` (an old page) computes it itself after 2.5 s |
| STK-P94 | How each page lights a string | **A** one highlighter in `lib/live.js` (ice glow on members, the rest at a quarter), each page gives `items()`: its elements and the node ids they stand for | §3.3's vocabularies come out of the elements each page already draws (river ideas, metro tracks and stations, agent and GO cards, run bars, commit day cells and rows, decision cards); a MutationObserver puts it back after the page re-renders |
| STK-P95 | The build stamp | **A** a number that only grows (`graph.build.no`, full or incremental) and its time, in every page data file; the badge shows `#N HH:MM` and turns amber when the server (or `out/build-stamp.js` every 60 s from file://) knows a newer one | one stamp for every page; amber means "this page is older than the stack", a click reloads it |
| STK-P96 | The six-connection limit | **A** one `/api/events` per browser, held by the tab with the Web Lock `vrg-stack-sse`, relayed on the bus; the Viewer and the gateway dialog use it too | found in the six-page test: each page's own stream took one of the browser's six connections to the server, and the sixth left none for `lib/strings.js` |
| STK-P97 | When a page reports a selection | **A** only after the user has touched the page (a key or a pointer) | a page opened with `#sel=` in its link must not take over the other pages' highlight |
| STK-P98 | The lint (§3.1 ①) | **A** `test/pages.test.js`: data only from the generated file, which carries `build` and `schema`; no literal node id in the page; no long literal record list; `lib/live.js` loaded, the contract signed with the right layer, `StackLive.selected` called | the checks a new layer page must also pass |

## T · Teendők S3 (builder's choices), 2026-11-25

Built from research/STRINGS-PLAN.md §2.2 and §5 (`lib/todo.js`, the adapter `layers.todo`). Checked on the archived
Thread Board's data (47 threads, 152 not-yet items → 147 T nodes) and a sandbox build: the stale "Döntésnapló" item on
the mindmap thread is flagged with its evidence (the stack thread's built list and the F row).

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P99 | The sources | A everything the plan lists · **B the board's `t`, `lines.js remaining`, ROADMAP ✗ rows; not PROPOSALS, not open Q** | PROPOSALS are the stack's own suggestions, recomputed each build: as nodes they would feed the build its own output. An open decision is already a Q node; a T item that names it links to it through the join |
| STK-P100 | The same item from two places | **A** equal telling words, or 80 % shared when there are two or more; with one telling word only the same text, within one thread or a ROADMAP / line item repeating the board | "Code imports" (board) = "imports in Code" (ROADMAP); "Export" on two threads stays two items. Telling words keep short codes (OTG, CYD, P7, T1): they are what tells items apart |
| STK-P101 | What "looks done" needs | **A** a thread's built list naming the same item, or an F row in tier 1–2 holding every telling word (at least half its own), or two commits holding every telling word of an item of two or more such words | each loosening was tried on the real board and produced false flags ("OTG menu" by "One menu", "Packaging" by a Vázlat *package*). On the archived board only the Döntésnapló item passes, plus "Desktop dashboard" in the sandbox's history |
| STK-P102 | Where it shows | **A** the node's state "looks done", its evidence on the node and as `looks-done` links (v 1), DRIFT.md §9 with where it is still listed | the Füzértábla (S4) shows it with a mark-done through the gateway; until then the drift report is the list |
| STK-P103 | Status drift (STK-Q20 narrow A) | **A** F tier (the best of the pillar's F rows) or the pillar's hand status against the string's class, on idea · out · low · mid · high · op; Orphan and Loose say nothing about maturity and make no card | DRIFT.md §10; a proposal (the tier or status to consider), never applied |
| STK-P104 | The reach mask | **A** T after I: `F I T Q L A U R C G Z` (eleven slots) | open work sits between the ideas and the decisions; every page that shows a mask prints it as it comes |

## Füzértábla S4 (builder's choices), 2026-11-25

Built from research/STRINGS-PLAN.md §2 (`board.html`, `lib/board.js` → `out/board-data.js`, `stack.js board [--public]`).
The parity test (`test/board.test.js`) rebuilds the board from the last Thread Board's own hand data
(`Archive/files/thread-board.html`, 2026-11-09): all 47 threads, every not-yet, built, beta item and line, the notes, the
other lines; in the browser every one of them is on the page.

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P105 | Moving threads.js's hand data into the repo (§2.2) | A move it now · **B read it where it is** | threads.js lives in notes on H:, out of this session's reach; the board reads it, and every field another hand file now owns (area: entities.json; status: the F tier, or entities.json for the 11 pillars with no F row) is listed as "kept twice", with the owner's value shown. Deleting the copies is the Founder's step; the move to data (for a threads editor) is the next one |
| STK-P106 | The built list | **A** the F rows in tier 1–2 on the pillar's string (ⓕ), then the hand `d` items no F row covers | the plan computes "built" from the stack, but most of today's `d` items ("Exit guard", "Prompt library") have no F row: dropping them would fail the parity |
| STK-P107 | "Mark done" on a looks-done item | A through the gateway now · **B a prompt that takes it off the list (and adds it to `d`), with the evidence** | the gateway has one editor (decisions, the Founder's S6 scope); a threads editor needs threads.js as data first (STK-P105) |
| STK-P108 | The anonymised copy | **A** `stack.js board --public` → `out/board-public.html`: one file (styles and data inlined, fonts left out), codes and literals swapped by `tools/anonymise.map.json` with the anonymiser's own rules, then `tools/anonymise.js --check`; no map, no copy | replaces `board.js --public`; fails closed like the anonymiser |
| STK-P109 | A row is a pillar | **A** the page signs the contract as layer E: a row selected lights the pillar's string on every other open Stack page; a string selected elsewhere lights rows, open-work items, lines and built F chips here | the board is the E layer's page (§2.2) |
| STK-P110 | HEALTH.md showed only eight check kinds | **A** every kind a stage reports, the eight first | the pillar, T and board notes reached only health.json |

## The gateway's threads editor, mark done (builder's choices), 2026-11-25

The Founder, 2026-11-25: **build the S6 threads editor for mark done.** `lib/edit-threads.js`, behind the same gateway
(`POST /api/edit/preview` · `/apply`, the diff dialog), from the Füzértábla's ✓ Kész.

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P111 | threads.js is JavaScript kept by hand (plan §9) | A migrate it to JSON first · **B edit well-delimited literals only, and prove the result** | it is on H:, out of this session's reach, and the Founder edits it by hand; a tokenizer (strings, comments, brackets) finds the row by its `id` literal and the item's own element; the old and the new file are both run, and the new one must equal the old with exactly that change (keys compared sorted), else nothing is written. A computed item (a constant, not a literal) is refused, not guessed |
| STK-P112 | What "mark done" changes | **A** the item off the thread's `t` (with its comma, and its line and the comment after it when it stood alone); its label onto the end of `d` in the file's own quotes and layout (a new `d: [...]` before `t:` when the row has none); "onto built" can be unticked | the board's built list is where a done item belongs; nothing else moves |
| STK-P113 | A merged item (one T node, two threads' wordings) | **A** the gateway edits by the thread's own wording (`labels` on the T node) | "M15 logo home" is "M15 home" in the logo thread's list; matching by the node's title would refuse |
| STK-P114 | Which items get the button | **A** every open item, when the page is served by serve.js; the looks-done ones keep their evidence next to it; from file:// the copy-prompt stays | the Founder knows more than the evidence; the evidence only points |
| STK-P115 | The diff | **A** a line diff inside the change (the old line before the new), removed lines struck through | the threads edit changes two places at once; unchanged lines between them stay context |

## S11 — N · Belépők, the entry points layer (2026-11-26)

The Founder, 2026-11-26: **build S11, the next new layer.** By STK-Q24 that is N, Belépők. Builder's choices, no
open question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P116 | Where N sits in the order | **A** after F: F N I T Q L A U R C G Z · B at the end | the way in is what a person meets first after the featured list; the mask reads left to right as a visit |
| STK-P117 | Its sources | **A** `launcher/vrg-menu.json`, `launcher/vrg-catalog.json`, the Mobile `Feature.kt` · B also the Kapu's baked list | the Kapu is built from the menu (`build-hub.js`), so it adds nothing; the three are the registries CLAUDE.md names |
| STK-P118 | Node ids and kinds | **A** `N:start.<key path>` (R/7), `N:server.<id>`, `N:cat.<id>`, `N:mob.<id>`; one kind `catalog` with the catalog's type in the brief | key paths are what the Founder knows by heart; 40 catalog types as 40 kinds would drown the legend |
| STK-P119 | Programs | **A** `N:start.A/<key>`, under START A | the catalog launches them as `s:A/1`; the same id makes that edge land |
| STK-P120 | Paths | **A** `{repo}` resolves to the repo path, the `paths` tokens through the table; `{full}` / `{vrg}` stay as written, with no repo key | the join links a repo path to its folder; a program on H: outside the repo has no folder node to link to |
| STK-P121 | Unreachable (DRIFT §11) | **A** a pillar whose string reaches C and not N, unless one of its folders is inside one an entry point opens | without the folder rule 46 pillars were listed, nearly all Planner features reached through START 1; with it 2, both real |

## S12 — P · Próbák, the tests and checks layer (2026-11-26)

The Founder, 2026-11-26: **build S12, the next new layer.** By STK-Q24 that is P, Próbák. Builder's choices, no open
question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P122 | Where P sits | **A** after U: F N I T Q L A U P R C G Z (the plan's §5 order) | a test is a run of the code, next to the runs; above R and C, which it verifies |
| STK-P123 | What a suite is | **A** a test folder (test/, tests/, selftest/), a Gradle module's src/test, a check or selftest file on its own · B every test file a suite | the folder is what a runner runs; files are still nodes, inside their suite |
| STK-P124 | How a suite runs | **A** found, never kept by hand: START steps that name it, then CI lines, package.json, the file pattern | a hand list would drift; START and CI are the commands that really run |
| STK-P125 | Where results come from | **A** a recorder, `node stack.js probe`, appending to `data/probes.jsonl` · B parse each runner's own output files | no suite writes a result file today; one record format for node, npm, PowerShell and Gradle |
| STK-P126 | Per PC | **A** data/ (git-ignored) · B committed | a result is true of one PC at one commit; the record keeps that commit |
| STK-P127 | A runner this PC lacks | **A** a skip with its reason, never a fail | the cloud sandbox has no PowerShell or gradlew; that says nothing about the tests |
| STK-P128 | Stale | **A** passed, then a commit touched the suite or the folders its files require | "built" and "verified" part ways exactly there |
| STK-P129 | Code no test reaches (DRIFT §12) | **A** the string has C and no P, unless a test reaches one of its folders or one above it, or tests a folder inside it (not a bare top-level one) | without the folder rule the Planner's own features were listed although its tests cover them; with it 5, each with no test file |

## S13 — K · Kérések, the Founder's asks layer (2026-11-26)

The Founder, 2026-11-26: **build S13, the next new layer.** By STK-Q24 that is K, Kérések. Builder's choices, no
open question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P130 | Where K sits | **A** after N: F N K I T Q L A U P R C G Z (the plan's §5 puts it near the top) | an ask is upstream of the ideas and decisions it starts |
| STK-P131 | What an ask is | **A** a recording step by the user: a prompt or a typed slash command; a continued session's summary, "[Request interrupted …]", hook feedback and tag-wrapped text left out | those are the harness talking, not the Founder |
| STK-P132 | What an ask links to | **A** `led-to`: the nodes the steps after it touched, until the next ask (w = steps) · B only what its text names | the words rarely name a node ("build S12"); the work it caused always touches some; `mentions` adds what the text does name |
| STK-P133 | Did it land | **A** a commit among the steps it led to · B its session committed at all | an ask in a long session would otherwise borrow another ask's commit |
| STK-P134 | Clusters | **A** single link over Jaccard ≥ 0.6 on word sets, stopwords out (en + hu), accents folded, numbers folded (S12 ≈ S13); named by the earliest ask, so ids are stable · B embeddings | deterministic, explainable in one line, no model run in the build; embeddings can come later |
| STK-P135 | Builds | **A** full builds read the recordings and keep the asks in `out/layers/K-src.json`; incremental builds read that file | the recordings only change on a full build |
| STK-P136 | Privacy | **A** the ask's words stay on the PC: out/ is git-ignored, and the connectome data (the phone bundle on stack-pages) gets a neutral K title ("ask 2026-11-26") | a prompt can name a client; stack-pages is private but is still GitHub |
| STK-P137 | The Viewer's plane limit | **A** raised from 12 to 16 colour slots | K made 14 planes (13 layers + E); the 13th threw "offset is out of bounds" |

## S14 — J · Jelzések, the signals layer (2026-11-27)

The Founder, 2026-11-27: **build S14, the next new layer.** By STK-Q24 that is J, Jelzések, the last of its list.
Builder's choices, no open question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P138 | Where J sits | **A** after G: F N K I T Q L A U P R C G J Z (the plan's §5 order) | the bottom of the stack, next to the raw layers it reads; its plane is the trouble under everything |
| STK-P139 | What a signal is | **A** a warning one of the stack's own checks already makes (P, the strings, T, K, Solomon, brief-state, health) · B new checks | J says nothing the reports do not; it puts each warning on its node, so strings and the Viewer can show it |
| STK-P140 | Ids | **A** by what the trouble is about (`J:test-fail.Map/test`, `J:brief.hub`; health by kind + its message with numbers folded) | the same trouble keeps its id, so the event log and the time scrubber say when it started and when it went away |
| STK-P141 | Severity | **A** red: a failing suite, a broken brief, a confirmed contradiction, a health failure · amber: stale, unrun, unverified, unreachable, status drift, asked again, a candidate contradiction, a stale brief, a health warning · info: looks done, Solomon's other candidates | red is "something is wrong now"; amber "something will be"; info "worth a look" |
| STK-P142 | The link | **A** a new relation `warns` (any scope) from the signal to what it is about; a pillar-level signal warns `E:<pillar>` | `flags` is Solomon's, inside G; a signal crosses layers |
| STK-P143 | Briefs | **A** a full build runs `tools/brief-state.js --check` once and keeps it in `out/layers/J-briefs.json`; an incremental build reads that | it is a child process; the live build stays fast |
| STK-P144 | Health on an incremental build | **A** the last full build's health signals carried over · B the incremental build's own | an incremental build runs fewer stages: its own would make health signals come and go with every save |
| STK-P145 | The Viewer | **A** ⚠ Jelzések (⚙ Nézet; `#warn` opens with it on): every warned node and every signal red, the rest dimmed, through the light flags (bit 128) | the plan's "the Viewer shows where trouble sits", with no new page |
| STK-P146 | Per pillar | **A** a signal counts once per pillar, however many of the pillar's nodes it warns | a contradiction warns its signal and both documents; one trouble, one count |

## S15 — M · Munkák, the client jobs layer (2026-11-27)

The Founder, 2026-11-27: **build S15, the next new layer.** STK-Q24's list was done; by STK-Q5 (A Futás, then B
Munkák) and RULES §6a the next is M, Munkák. Builder's choices, no open question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P147 | Where M sits | **A** after F, at the top: F M N K I T Q L A U P R C G J Z | a client's job is the outermost reality the stack serves; the tools (F, N) sit under it |
| STK-P148 | The sources | **A** the register and totals through the Map's readers (`Map/tools/build-jobs.js`), the Kit's `<CODE>_*` folders, `Planner_projektek_*` · B `helyek.json` | one parser for the register; `helyek.json` carries coordinates the stack has no use for |
| STK-P149 | What goes in | **A** codes, statuses, dates, totals, file counts, tool names, related codes; never a folder label, a note's words, an address, a client or file name | CLAUDE.md and GO-TNT: job codes only in tracked files; the code key is the register |
| STK-P150 | Which tools a job used | **A** the tools' own output file names in its folders (Planner exports, Kit files), and a Planner project file that starts with the code | the files are the evidence; no list kept by hand |
| STK-P151 | How a job reaches the tools | **A** its title names them ("BK2 · befejezett · Planner + Workflow Kit"), so the pillars' words take it in, and its text names the Planner's folder for the join | the money path on a string without a new mechanism |
| STK-P152 | A code in a text | **A** a known key: the join links `BK2` in any text to `M:job.BK2`, only when the register has that code · B a pattern alone | "S12" or "M15" would otherwise turn into jobs; the codes join the known-keys signature, so a new job falls back to a full build |
| STK-P153 | Privacy | **A** out/ as before; the connectome data (the phone bundle) gets the code alone as an M title | a total is money; the code is what tracked files may hold |
| STK-P154 | Live | **A** the register and the totals (jobs\\_elozmenyek, watched, not recursive); a Kit folder follows the next full build | the register is the hand-kept source; job folders are large and change by the file |
| STK-P155 | Quiet jobs | **A** running in the register, newest file 30+ days old: DRIFT §15 and a J signal `job-quiet` (amber) | the one check this layer adds, and it lands where every other warning does |

## S16 — D · Eszközök, the devices layer (2026-11-27)

The Founder, 2026-11-27: **build S16, the next new layer.** By STK-Q5 (C Eszközök, after Futás and Munkák) and
RULES §6a that is D, Eszközök. Builder's choices, no open question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P156 | The letter and the place | **A** D, right under C: F M N K I T Q L A U P R C D G J Z | E is the pillars (RULES §6a's working letter clashed); a board is what code runs on, so it sits under the code |
| STK-P157 | The sources | **A** the tracked .ino sketches, the Board Console's `data/library/*/*/manifest.json` and `data/devices.json` · B also COM ports live | ports change by the minute; the Board Console already records every board it has met and what it did to it |
| STK-P158 | Which .ino is a sketch | **A** the one named as its folder (Arduino's rule), or a folder's only .ino; the rest are tabs | planner_cyd has four tabs and is one sketch |
| STK-P159 | A firmware's sketch | **A** an Arduino build's sketch name (the library's name, or its build folder) | an uploaded .bin or a backup names none, and the layer says so by having no edge |
| STK-P160 | A board's id and title | **A** `D:board.<last 6 hex of the MAC>`; the title is chip · those 6 · the firmware it runs | half a MAC tells boards apart on one bench; the firmware's name lets its pillar take the board in |
| STK-P161 | Signals | **A** `fw-stale` (amber): built before its sketch's newest commit · `board-behind` (info): flashed with an older version than the library's latest · `board-unknown` (info): last seen as foreign content | code that never reached the board is the trouble this layer can see |
| STK-P162 | Live | **A** `devices.json` and a library manifest map to D (the repo is already watched) | the Board Console writes both on every flash or backup |
| STK-P163 | The Viewer's colour slots | **A** 16 → 24 | D made 17 planes (16 layers + E); room for the rest of RULES §6a |

## S17 — V · Látvány, the look layer (2026-11-27)

The Founder, 2026-11-27: **build S17, the next new layer.** By STK-Q5 (D Látvány, after Futás, Munkák, Eszközök) and
RULES §6a that is V, Látvány. Builder's choices, no open question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P164 | Where V sits | **A** right after F: F V M N K I T Q L A U P R C D G J Z | a look is how the featured things appear; the plan's §5 letter V (L is DevLog) |
| STK-P165 | The sources | **A** the kit's manifest, `shared/melyviz.css` with `tools/melyviz-sync.js`'s TARGETS (read from its text), `shared/varler-logo` lockups, every tracked page, the Visual Base's top folders when present | each system already says what it is; the pages say what they wear |
| STK-P166 | Which look a page wears | **A** what it carries or links: a Mélyvíz copy, a link to melyviz.css, the kit's vk markers (their components and stamped version), a kit token link · B a scan for colour literals | the markers are the contract the tools write; a colour scan would guess |
| STK-P167 | Drift | **A** a Mélyvíz copy compared exactly as `melyviz-sync --check` compares (a test holds them to the same answer); an inlined kit whose stamped version is older than the manifest; a sync target that is gone | the sync tools' own definitions, so V never disagrees with them |
| STK-P168 | Signals | **A** `look-drift` and `kit-behind` (amber), each with the one command that fixes it | the fix is always a sync and, for a built app, a rebuild |
| STK-P169 | Skipped pages | **A** `Vendor/` and `Archive/files/` | vendored pages wear nothing of ours; archived one-shots are frozen on purpose |
| STK-P170 | Live | **A** any saved .html or .css in the repo, the kit's manifest, the logo lockups, the sync tool's list | a page's look changes when the page is saved |

## S18 — O · Külső, the outside layer (2026-11-27)

The Founder, 2026-11-27: **build S18, the next new layer.** By RULES §6a that is O, Külső. Builder's choices, no open
question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P171 | Where O sits | **A** under D: … C D O G J Z | what we depend on sits under our code and the boards it runs on |
| STK-P172 | What is outside | **A** the vendor manifest's components, the tracked package.json files' npm packages, the MCP servers the settings name · B also the programs | the programs are N nodes already (START A); one node per thing |
| STK-P173 | Who uses a component | **A** tracked files naming it as a path (`Vendor/<target>`) or a path.join (`'Vendor', '<target>'`), one `git grep`; code files use it, documents only mention it | Vendor/ is git-ignored, so the join cannot see it; a mention in a plan is not a use |
| STK-P174 | The checks | **A** CLAUDE.md's: a fetched git source pinned to a branch, not a tag (amber) · copyleft (GPL family, not an OR choice) in code we fetch and use (red) · a licence that is not a known SPDX id (info) | the rules are already written; the layer makes them visible on the strings |
| STK-P175 | npm-mode components | **A** no branch check: their version is pinned where they are installed | `vendor: "npm"` is consumed through npm, not fetched as source |
| STK-P176 | Live | **A** the manifest, a package.json or its lockfile, the `.claude` settings; a new use in code follows the next full build | the hand-kept sources; a grep on every save would be heavy |

## S19 — W · Szereplők, the people and roles layer (2026-11-27)

The Founder, 2026-11-27: **build S19, the last new layer.** By RULES §6a that is W, Szereplők. With it the new
layers of STRINGS-PLAN §5 are complete. Builder's choices, no open question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P177 | Where W sits | **A** at the very top: W F V M N K I T Q L A U P R C D O G J Z | people come before everything they make; the plan's §5 letter W |
| STK-P178 | A person's id and title | **A** by role (`W:person.owner` "Founder", `W:person.member` "colleague"), counts only (layers, emails, a GitHub sign-in) · B their names | the names and emails stay in the signed list; the stack and the phone bundle need the role, not the person; a test holds that no value leaks |
| STK-P179 | Who may enter | **A** the Kapu's own access list, its signature verified with the Kapu's `kpCanon` and committed public key; a list that does not verify is a red signal | "only the owner can edit it" is enforced by that signature (HUB-Q04); the stack checks it on every build |
| STK-P180 | Agents | **A** W holds the seats (`played-by` → A:agent.*), not the agents again | the agents are A nodes already; one node per thing |
| STK-P181 | Who owns what | **A** ROSTER.md "Which department owns what": one ownership node per program or line, titled by its name, so the pillar's words take it in | the roster is the hand-kept answer; the title is what makes the string reach the owner |
| STK-P182 | Unowned work (DRIFT §19) | **A** a pillar with code that the roster names neither by name (loosely: "calculators", "Kapu") nor by its area (SUI's area is the Planner) | the exact match listed 30, nearly all owned through the Planner; with the loose name and the area 5 remain, each a real gap |
| STK-P183 | Accounts | **A** from `Dashboard/config/profiles.json`: A the default config, B its own CLAUDE_CONFIG_DIR | the profile is where the two sign-ins are kept apart; SECACC.md is retired history |

## C · Függőségek, the import graph inside C (2026-11-27)

The Founder, 2026-11-27: **build the Függőségek sub-layer of C.** ROADMAP 2.8, RULES §6b ("an import graph inside the
Code layer, so impact analysis reaches below folders"), STRINGS-PLAN §5 ("a sub-layer of C"). Builder's choices, no
open question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P184 | A layer or a sub-layer | **A** inside C: file nodes `C:<file>` (kind file) under their folder nodes · B a new letter | the plan's own word; the Viewer's C tree places a file in its folder by its path with no change |
| STK-P185 | Which files | **A** only a file with an import in or out (678 in the sandbox) · B every tracked file | a file nothing imports and that imports nothing adds nothing a folder does not say already |
| STK-P186 | Which imports | **A** relative ones: JS require / import / export-from / import() / require(path.join(__dirname, …)), HTML script and stylesheet, CSS @import, PowerShell dot-sourcing, #include; a package name is O's (npm) | the repo's own wiring; outside code is the outside layer |
| STK-P187 | Broken | **A** a statement-form relative import to a file git does not track · not: an import quoted in a test fixture, a dynamic import() run in a browser page, an #include of a library header, a target `git check-ignore` names, out/ dist/ data/ Vendor/ | the first scan flagged 68, all of them these; with the rules 0 on the repo, and a lib file used before it is committed still shows |
| STK-P188 | Folder level | **A** `depends` folder → folder, w = the file imports between them | the folder strings feel the import graph too |
| STK-P189 | References | **A** a file owns `p:<file>`, so a text naming it links to the file, not only its folder | "reach below folders" for the join as well as for `path` |
| STK-P190 | Skipped | **A** Vendor/, node_modules, dist/, minified files, `Archive/files/` | not our wiring, built output, or frozen one-shot copies |

## Jelzéstábla, the J layer's page (2026-11-27)

The Founder, 2026-11-27: **build a page for the J layer.** Builder's choices, no open question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P191 | The shape | **A** one column per pillar, the worst first, its signals red → amber → info; a column for the signals tied to no pillar · B one long list | J's meta asked for "a trouble map: each pillar's signals as a column, red on top"; the pillar is where a fix is owned |
| STK-P192 | The action on a card | **A** each kind says whether a signal's own brief is the action (`own`: fw-stale, vendor-branch, test-fail …); otherwise the kind's action, with the brief shown as evidence | a contradiction's brief is the two quoted lines, not what to do; the first draft put them under the → |
| STK-P193 | Cleared signals | **A** the board keeps `out/signals-history.json` (each signal's kind, title, first day); one gone since the last build is listed for 14 days | a node- event names the id only; the title is gone with the node |
| STK-P194 | When it is written | **A** on every build, incremental ones too | J is recomputed on both |
| STK-P195 | Where it opens | **A** START R → J (a free key in the Rétegverem submenu), catalog `signalboard` under `stack` | next to the Füzértábla (R → L), the other cross-layer board |

## Ki kicsoda, the W layer's page (2026-11-27)

The Founder, 2026-11-27: **build a page for the W layer.** Builder's choices, no open question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P196 | The shape | **A** people and accounts on top; the Council as one column per seat (agent, load, the lines it owns); then three lists: no Head owns it, one session only, business units | W's meta asked for "each person and account with what they may enter, each Head with what they own, and where knowledge sits in one head" |
| STK-P197 | A Head's load | **A** the lines it owns, their pillars, and the open J signals on those pillars, as a bar scaled to the busiest Head | ownership is only useful next to what is open on it |
| STK-P198 | "Knowledge in one head" | **A** a pillar that only one recorded session has touched (U `touched` → its pillars); shown once there are three or more sessions | the recordings are the evidence of who worked on what; with fewer sessions the list says nothing |
| STK-P199 | A line's pillars | **A** the pillars that took it in by their words, else the same loose match as the unowned check (`people.pillarsFor`: "calculators" → Calculators) | one rule for "who owns it" on the page and in DRIFT §19; lines with no pillar say so |
| STK-P200 | Names | **A** none: the page reads the graph, where people are roles | the signed list keeps the names; the page needs none |
| STK-P201 | Where it opens | **A** START R → W, catalog `peopleboard` under `stack`; written on every build | it reads J and U, which change on any build |

## Six layer pages: K, M, D, V, O, P (2026-11-27)

The Founder, 2026-11-27: **build a page for the K layer, and batch the other next 5 in the series.** The series is the
new layers whose page was still "partial": N, P, K, M, D, V, O. Builder's choices, no open question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P202 | Which five with K | **A** M, D, V, O, P · B N among them | N's page is START itself (the menu, the Kapu, the VRG Asztal); a seventh copy of the registry would only drift |
| STK-P203 | One module or six | **A** one data module, `lib/layerpages.js`, six builders, six data files; one stylesheet, `lib/layerpage.css` · B six of each | they read the same graph with the same helpers; the page lint holds each page to its own data file and contract all the same |
| STK-P204 | What each shows | **A** what each layer's meta asked for: K an attention map (pillar × week heat, threads, asks with no commit); M a job timeline (bars, tools, totals; codes only); D a bench (sketch → firmware → board, latest or behind); V a wardrobe (pages by app, drift with its sync command, components by use); O a licence ledger (licence, CLAUDE.md's rule, pin, users); P a test wall (runs as strips, failing first, the rerun command) | the want lines were written for this |
| STK-P205 | The graph's details | **A** the written graph carries what the pages need: `job`, `dev`, `look`, `dep`, `probe` (as P, K, J and W already do) | pages read the graph only (S7) |
| STK-P206 | Licences on the ledger | **A** a referenced copyleft component is amber ("fine as a reference, never copy it in"), not red; an MCP server needs no licence; a dual licence takes the permissive side | red is for what would bind our code; the first draft painted every GPL reference red |
| STK-P207 | Keys | **A** START R → Y (K), U (M), Z (D), V (V), X (O), P (P); catalog askmap, jobtimeline, bench, wardrobe, ledger, testwall | the free keys, by mnemonic where one was free (mUnkák, eszköZ, eXternal, Próbák) |
| STK-P208 | Meta | **A** the six pages exist; T, L and U set to exist too (Füzértábla, Vonaltérkép, Futásnapló were built but still said missing or partial) | the layer table should say what is true |

## Ajtótérkép, the N layer's page (2026-11-27)

The Founder, 2026-11-27: **build a page for the N layer.** (STK-P202 had left N out, its page being START itself.)
Builder's choices, no open question among them:

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P209 | Not START again | **A** a door map across all four registries side by side, each door with what it opens and whether that is still there · B a copy of the START menu | START cannot say that a key points at a file that is gone; the map can, and it puts the catalog and Mobile next to START |
| STK-P210 | "Still there" | **A** a repo path checked on disk; an H: path or a program is check-start's question (shown as outside the repo); a catalog item must land on a door; a Mobile feature lives in its feature-<id> folder or in the app's own code, a planned one is planned | six beta features (the desk, the sheets …) live in the app shell, not a folder; the first check called them missing |
| STK-P211 | Where it opens | **A** START R → I, catalog `doormap`; data in `lib/layerpages.js` with the other six (`out/doors-data.js`) | the last free mnemonic-ish key (Indítók); one module for the layer pages |

## Kérések re-lettered: K → S (2026-11-27)

Merging main into PR #29 met main's own K layer, the Kisokos (the work handbook: core, axes, terms, cards; its page
`kisokos.html`), merged and on the phone pages. Two layers cannot share a letter.

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P212 | Which layer moves | **A** Kérések becomes **S · Szó** ("a Founder szava"); the Kisokos keeps K · B Kérések H · C X · D the Kisokos moves | **The Founder, 2026-11-27: S.** The Kisokos was merged and shipped first; only this unmerged branch changes. Node ids are `S:ask.*` and `S:cluster.*`; the page (Figyelemtérkép, START R → Y) and its data are unchanged but for the letter; an older build's `K:ask.*` events stay in the log as they were |

## One layer table (2026-11-28)

The layer order and colours had been copied into seven places (`strings.js`, `layertext.js`, `lens.js`, the pipeline's
`LAYER8`, `viewer.html`, `board.html`, `connectome.html`, plus `layers.html` and `meta.js`'s order). The Konnektóm broke
because one copy missed the new layers (found loading every page, 2026-11-27).

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P213 | Where the layer table lives | **A** one `schema/layers.js` (code, hu, en, colour, and whether a layer is a mask slot, a Viewer plane, read by an adapter), loaded by Node and as a page script · B `lib/meta.js` grows colours · C a JSON file every page fetches | **A, asked by the Founder 2026-11-28.** `meta.js` is Node-only and full of H: paths, so it cannot go into a page or the phone bundle (B); a fetch fails from `file://` (C). A script works in Node, in a page and inlined in a bundle, like `lib/strings.js`. `meta.js` keeps its prose and is held to the table's order and names by `test/layers.test.js`, which also fails on a page that keeps five or more layer colours of its own. One exception, named in the test: `runs.html` keeps its dark and light theme palette for the ten original layers. |
| STK-P214 | How a letter clash between branches is caught | **A** a CI check that reads every unmerged branch's `lib/meta.js` as text and fails when one letter names two layers · B a reserved-letters file every branch edits · C only at merge time | **A, asked by the Founder 2026-11-28.** `tools/check-layer-letters.js` in the new `.github/workflows/stack.yml` (with the Stack tests). B is one more file to forget and would itself conflict; C is how K was found, too late. Every branch already lists its letters in `meta.js` (`{ code, id }`), so nothing new has to be kept. Branches merged into main and the data branches are skipped; a clash between two other branches is listed, not failed. Replayed on the real K case (main's Kisokos and this branch before STK-P212): it fails and names both. |

## S20 — H · Hozzáértés, the competence layer (2026-11-29)

STRINGS-PLAN ended at S19. The Founder picked S20 from four candidates: **H · Hozzáértés** (proposal 20, TERMS.md §16),
over B · Beszerzés (stock), X · Kísérletek (experiments) and no new layer.

| Id | Question | Options A/B/C | Chosen + why |
|---|---|---|---|
| STK-P215 | Letter and place | **A** H, right under W (who → who knows) · B H at the bottom near J · C K-something | **A.** H is free on every branch (`check-layer-letters`). Who knows a thing reads best next to who is who. Not an adapter: like S and J it is made from the graph after the pillars (`ADAPTERS` flag 0), so the layer cache and `LAYER8` do not change. |
| STK-P216 | Who is an actor | **A** the Founder by role + our own agent personas (an `A:agent.*` node) · B every agent type, built-ins too · C Claude accounts A / B | **A.** A built-in agent (Explore, fork, general-purpose) knows nothing between sessions, so it is counted (`builtin`) and not shown. Accounts: only account A's transcripts are archived (`config.js archive.take`), so B would always look empty; later, when the archive takes B too. People are roles, never names (the W rule). |
| STK-P217 | The evidence and the weights | **A** persona: owns (ROSTER, through its seat) 3, declared (its definition is part of the pillar) 1, worked log2(1+steps); Founder: 1.5·log2(1+asks) + 1.5·log2(1+answered decisions); mester ≥ 6, gyakorlott ≥ 3, ismeri > 0 · B counts with no log · C hand-kept levels | **A.** The log keeps one long session from swamping everything; ownership alone makes a persona gyakorlott, because its agent file and briefs hold that knowledge in writing. The thresholds are in `config.js` (`competence`), not in the code. The sandbox build (one session): 56 competences, 6 mester, 27 gyakorlott, 23 ismeri. |
| STK-P218 | Where a persona's work comes from | **A** the recorder reads `agentType` from the `agent-<id>.meta.json` Claude Code writes beside each subagent transcript, and an Agent call keeps its `subagent_type`; recorder VERSION 5 → 6 (every recording is redone once) · B guess the persona from the Agent call's description | **A.** The meta file is exact; the archive already copies `.json`. Older sessions without a meta file stay untagged and simply do not count. In the sandbox 257 steps were tagged. |
| STK-P219 | Knowledge in one head | **A** a J signal `one-head` (info) on a pillar with code that only one actor knows at least gyakorlott · B amber · C no signal, DRIFT only | **A.** It is a risk to know about, not a fault to fix today. The sandbox has 11, mostly pillars only the Founder knows, which is exactly the risk proposal 20 named. Above the review's five-hit rule; the H: brief's calibration step tunes it on real data. Also: `lib/imports.js` now follows a folder's own `serve.js` routes (`'/icons.js': '../shared/…'`), so the Kokpit's served `icons.js` is an edge, not a broken import; that false positive would have failed the Stack CI job. |

| STK-P220 | The H layer's page | **A** Tudástérkép `tudas.html`: a pillars × actors grid, the level in each cell as a symbol (●●● ●● ●) and a colour, one-head pillars first, then the pillars with code nobody knows well; the cell's evidence beside it; START R → C (H is Érintésnyom's), catalog `knowledgemap` · B a list per actor · C cards per pillar | **A, the page LAYERS.md asked for.** The grid answers "who else knows this?" at a glance, and the empty columns show which persona never touched a pillar. Data `out/knowledge-data.js` from `lib/layerpages.js` (whose seven near-identical write branches became one call with each global named). Checked in the sandbox at 1400 px and 390 px: 38 pillars × 15 actors, 56 cells, no page errors, no sideways scroll; long pillar names wrap on a phone so the "egy fejben" chip stays visible. |
