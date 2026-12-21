# PromptBuilder Research 1 — Ranking

*143 terms scored on five metrics. Generated from `terms.json`.*

## Metrics

| Metric | Scale | Meaning |
|---|---|---|
| Importance | 1–5 | Effect on the quality and correctness of the result. |
| Change | 1–5 | How often a user would change it between sessions (5 = every prompt, 1 = set once). |
| Risk | 1–5 | Damage if it is set wrong (lost work, wrong place, leaked data, money). |
| Mechanism | 0–4 | The lowest mechanism that can set it: 1 prompt text, 2 CLAUDE.md / memory, 3 settings / flag, 4 script / hook; 0 = not settable. "Prompt enough?" says whether that level also holds without enforcement. |
| Prompt enough? | yes / partial / no | Whether prompt text alone does the job, or only asks for it. |
| Kokpit today | yes / partly / no | Whether the Kokpit can set it now (partly = only as text, or only in the Vezérlőmező / a launch pack / a terminal type). |
| Panel score | 0–20 | 2 × importance + risk + change: what deserves a place high on the setup panel. |

Scores are judgement, calibrated on the repo's own evidence (night cost review, the backup-copy accident, 225 denials on night 2) and the vendor docs in SOURCES.md. Research 2 should replace "change" with measured frequencies from the transcripts.

## 1. Overall, by panel score

| # | Term | Imp. | Change | Risk | Mechanism | Prompt enough? | Kokpit today | Who | Layer | Panel score |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | [Permission mode](GLOSSARY.md#perm-mode) | 5 | 4 | 5 | 3 settings | no | partly | user | 3 | **19** |
| 2 | [Permissions](GLOSSARY.md#permissions) | 5 | 4 | 5 | 3 settings | partial | yes | user | 3 | **19** |
| 3 | [Operating role (terminal type, Tower, devline worker)](GLOSSARY.md#harness-role) | 5 | 3 | 5 | 4 hook/script | no | partly | user | 1 | **18** |
| 4 | [Work point (Munkapont)](GLOSSARY.md#workpoint) | 5 | 3 | 5 | 3 settings | no | partly | derived | 2 | **18** |
| 5 | [Scope](GLOSSARY.md#scope) | 5 | 4 | 4 | 1 prompt | partial | yes | derived | 3 | **18** |
| 6 | [Goal (terminal goal)](GLOSSARY.md#goal) | 5 | 5 | 3 | 1 prompt | yes | partly | user | 1 | **18** |
| 7 | [Client data / privacy](GLOSSARY.md#privacy) | 5 | 2 | 5 | 1 prompt | partial | yes | derived | 3 | **17** |
| 8 | [Fence (write fence, Kerítés)](GLOSSARY.md#fence) | 5 | 2 | 5 | 4 hook/script | no | partly | derived | 2 | **17** |
| 9 | [Permission rules (allow / ask / deny)](GLOSSARY.md#perm-rules) | 5 | 2 | 5 | 3 settings | no | partly | derived | 3 | **17** |
| 10 | [Repo (repository)](GLOSSARY.md#repo) | 5 | 2 | 5 | 3 settings | no | partly | derived | 2 | **17** |
| 11 | [Work root](GLOSSARY.md#work-root) | 5 | 2 | 5 | 3 settings | no | partly | derived | 2 | **17** |
| 12 | [Stops (stop conditions)](GLOSSARY.md#stops) | 5 | 3 | 4 | 1 prompt | partial | yes | derived | 3 | **17** |
| 13 | [Success criteria / definition of done](GLOSSARY.md#success) | 5 | 4 | 3 | 1 prompt | yes | partly | user | 1 | **17** |
| 14 | [Session](GLOSSARY.md#session) | 5 | 5 | 2 | 3 settings | n/a | partly | user | — | **17** |
| 15 | [Task type / intent](GLOSSARY.md#task-type) | 5 | 5 | 2 | 1 prompt | yes | yes | user | 1 | **17** |
| 16 | [Secrets](GLOSSARY.md#secrets) | 5 | 1 | 5 | 3 settings | no | yes | system | 3 | **16** |
| 17 | [Context (context window)](GLOSSARY.md#context) | 5 | 3 | 3 | 1 prompt | partial | yes | derived | 4 | **16** |
| 18 | [Verification](GLOSSARY.md#verification) | 5 | 3 | 3 | 1 prompt | partial | yes | derived | 7 | **16** |
| 19 | [Hooks](GLOSSARY.md#hooks) | 5 | 1 | 4 | 4 hook/script | no | partly | derived | 5 | **15** |
| 20 | [Instructions](GLOSSARY.md#instructions) | 5 | 2 | 3 | 1 prompt | partial | partly | derived | 4 | **15** |
| 21 | [Model](GLOSSARY.md#model) | 5 | 3 | 2 | 3 settings | no | yes | user | 6 | **15** |
| 22 | [Delete / irreversible actions](GLOSSARY.md#delete) | 4 | 2 | 5 | 3 settings | partial | yes | user | 3 | **15** |
| 23 | [Push](GLOSSARY.md#push) | 4 | 2 | 5 | 3 settings | no | yes | user | 8 | **15** |
| 24 | [Approval / ask-first](GLOSSARY.md#approval) | 4 | 3 | 4 | 1 prompt | partial | yes | derived | 3 | **15** |
| 25 | [Auto mode (classifier)](GLOSSARY.md#auto-mode) | 4 | 3 | 4 | 3 settings | no | partly | derived | 3 | **15** |
| 26 | [Changes](GLOSSARY.md#changes) | 4 | 3 | 4 | 1 prompt | partial | yes | derived | 8 | **15** |
| 27 | [Constraints / hard rules](GLOSSARY.md#constraints) | 4 | 3 | 4 | 1 prompt | partial | yes | user | 7 | **15** |
| 28 | [Prefilter verdict (Előszűrő)](GLOSSARY.md#prefilter) | 4 | 5 | 2 | 4 hook/script | no | partly | derived | 4 | **15** |
| 29 | [CLAUDE.md / AGENTS.md (house rules)](GLOSSARY.md#claude-md) | 5 | 1 | 3 | 2 memory | no | partly | user | 4 | **14** |
| 30 | [Blocks](GLOSSARY.md#blocks) | 4 | 2 | 4 | 4 hook/script | partial | partly | derived | 5 | **14** |
| 31 | [Branch](GLOSSARY.md#branch) | 4 | 2 | 4 | 3 settings | partial | partly | derived | 2 | **14** |
| 32 | [Machine / host](GLOSSARY.md#machine) | 4 | 2 | 4 | 3 settings | no | no | user | 2 | **14** |
| 33 | [Tools](GLOSSARY.md#tools) | 4 | 2 | 4 | 3 settings | no | partly | derived | 5 | **14** |
| 34 | [Budget (cost, turns, keret)](GLOSSARY.md#budget) | 4 | 3 | 3 | 1 prompt | partial | yes | derived | 6 | **14** |
| 35 | [Commit](GLOSSARY.md#commit) | 4 | 3 | 3 | 1 prompt | partial | yes | user | 8 | **14** |
| 36 | [Working directory / folder](GLOSSARY.md#cwd) | 4 | 3 | 3 | 3 settings | no | partly | derived | 2 | **14** |
| 37 | [Worktree](GLOSSARY.md#worktree) | 4 | 3 | 3 | 3 settings | partial | yes | derived | 2 | **14** |
| 38 | [Attachments](GLOSSARY.md#attachments) | 4 | 4 | 2 | 1 prompt | yes | yes | user | 4 | **14** |
| 39 | [Context start (where to look first)](GLOSSARY.md#ctx-start) | 4 | 4 | 2 | 1 prompt | yes | yes | derived | 4 | **14** |
| 40 | [Preset / template](GLOSSARY.md#preset) | 4 | 4 | 2 | 3 settings | n/a | yes | user | 1 | **14** |
| 41 | [Harness / prompt harness](GLOSSARY.md#harness) | 5 | 1 | 2 | 0 none | n/a | yes | derived | — | **13** |
| 42 | [Data fence (prompt-injection defence)](GLOSSARY.md#prompt-injection) | 4 | 1 | 4 | 1 prompt | partial | yes | derived | 4 | **13** |
| 43 | [Driver run (Hajtómű)](GLOSSARY.md#driver) | 4 | 1 | 4 | 4 hook/script | no | partly | user | 6 | **13** |
| 44 | [Devline / work line](GLOSSARY.md#devline) | 4 | 2 | 3 | 4 hook/script | no | partly | user | 2 | **13** |
| 45 | [Launch pack (Indítócsomag)](GLOSSARY.md#launch-pack) | 4 | 2 | 3 | 4 hook/script | no | partly | derived | — | **13** |
| 46 | [Local vs cloud session](GLOSSARY.md#cloud) | 4 | 2 | 3 | 3 settings | no | partly | user | 2 | **13** |
| 47 | [MCP servers](GLOSSARY.md#mcp) | 4 | 2 | 3 | 3 settings | no | no | derived | 5 | **13** |
| 48 | [Memory (auto memory)](GLOSSARY.md#memory) | 4 | 2 | 3 | 2 memory | partial | no | user | 4 | **13** |
| 49 | [Orchestrator (Tower / Torony / Bernard)](GLOSSARY.md#orchestrator) | 4 | 2 | 3 | 4 hook/script | partial | no | user | 1 | **13** |
| 50 | [Utility function (objective function)](GLOSSARY.md#utility) | 4 | 2 | 3 | 1 prompt | yes | no | derived | 1 | **13** |
| 51 | [Codephrase (GO X)](GLOSSARY.md#codephrase) | 4 | 3 | 2 | 2 memory | partial | no | user | 1 | **13** |
| 52 | [Effort level / thinking depth](GLOSSARY.md#effort) | 4 | 3 | 2 | 3 settings | partial | partly | user | 6 | **13** |
| 53 | [Handoff](GLOSSARY.md#handoff) | 4 | 3 | 2 | 1 prompt | yes | yes | derived | 8 | **13** |
| 54 | [Method](GLOSSARY.md#method) | 4 | 3 | 2 | 1 prompt | yes | yes | derived | 7 | **13** |
| 55 | [Priorities / trade-offs](GLOSSARY.md#tradeoff) | 4 | 3 | 2 | 1 prompt | yes | no | user | 1 | **13** |
| 56 | [Role / persona](GLOSSARY.md#role) | 4 | 3 | 2 | 1 prompt | yes | yes | user | 1 | **13** |
| 57 | [Skills](GLOSSARY.md#skills) | 4 | 3 | 2 | 2 memory | partial | yes | derived | 5 | **13** |
| 58 | [Target surface](GLOSSARY.md#surface) | 4 | 3 | 2 | 3 settings | partial | yes | user | 2 | **13** |
| 59 | [Thread](GLOSSARY.md#thread) | 4 | 3 | 2 | 1 prompt | partial | partly | user | 1 | **13** |
| 60 | [Output form](GLOSSARY.md#output-form) | 4 | 4 | 1 | 1 prompt | yes | yes | user | 8 | **13** |
| 61 | [Mods (ModKit)](GLOSSARY.md#mods) | 4 | 1 | 3 | 4 hook/script | no | partly | derived | 5 | **12** |
| 62 | [Preference profile](GLOSSARY.md#preferences) | 4 | 1 | 3 | 4 hook/script | n/a | no | derived | — | **12** |
| 63 | [System prompt](GLOSSARY.md#system-prompt) | 4 | 1 | 3 | 3 settings | no | no | user | 4 | **12** |
| 64 | [Independent reviewer / red team](GLOSSARY.md#reviewer) | 4 | 3 | 1 | 1 prompt | partial | yes | derived | 7 | **12** |
| 65 | [Plan mode](GLOSSARY.md#plan-mode) | 4 | 3 | 1 | 3 settings | partial | partly | derived | 3 | **12** |
| 66 | [Retrieval / knowledge graph](GLOSSARY.md#retrieval) | 4 | 3 | 1 | 1 prompt | partial | yes | derived | 4 | **12** |
| 67 | [Backup copy guard](GLOSSARY.md#backup) | 3 | 1 | 5 | 4 hook/script | no | no | system | 2 | **12** |
| 68 | [Connectors](GLOSSARY.md#connectors) | 3 | 2 | 4 | 3 settings | no | no | user | 5 | **12** |
| 69 | [Parallelism](GLOSSARY.md#parallel) | 3 | 3 | 3 | 1 prompt | partial | yes | user | 6 | **12** |
| 70 | [Web access](GLOSSARY.md#web) | 3 | 3 | 3 | 1 prompt | partial | yes | user | 5 | **12** |
| 71 | [Andon (emergency stop)](GLOSSARY.md#andon) | 3 | 1 | 4 | 4 hook/script | no | partly | derived | 3 | **11** |
| 72 | [Containment (karantén, disposable VM)](GLOSSARY.md#containment) | 3 | 1 | 4 | 4 hook/script | no | partly | derived | 3 | **11** |
| 73 | [Instrumental goal](GLOSSARY.md#instrumental-goal) | 3 | 1 | 4 | 0 none | partial | no | system | — | **11** |
| 74 | [Sandbox (OS-level)](GLOSSARY.md#sandbox) | 3 | 1 | 4 | 3 settings | no | no | derived | 3 | **11** |
| 75 | [Budget class (G0–G3)](GLOSSARY.md#budget-class) | 3 | 2 | 3 | 2 memory | partial | no | derived | 6 | **11** |
| 76 | [Compaction](GLOSSARY.md#compaction) | 3 | 2 | 3 | 3 settings | no | no | derived | 4 | **11** |
| 77 | [Dependencies / install](GLOSSARY.md#install) | 3 | 2 | 3 | 1 prompt | partial | yes | user | 3 | **11** |
| 78 | [Pull request / merge](GLOSSARY.md#pr) | 3 | 2 | 3 | 3 settings | partial | no | derived | 8 | **11** |
| 79 | [Remote control / phone session](GLOSSARY.md#remote) | 3 | 2 | 3 | 3 settings | no | partly | user | 2 | **11** |
| 80 | [Source of truth](GLOSSARY.md#ssot) | 3 | 2 | 3 | 1 prompt | yes | no | user | 4 | **11** |
| 81 | [Context economy](GLOSSARY.md#token-budget) | 3 | 3 | 2 | 1 prompt | yes | yes | derived | 4 | **11** |
| 82 | [Powerword](GLOSSARY.md#powerword) | 3 | 3 | 2 | 1 prompt | yes | partly | user | 9 | **11** |
| 83 | [Slash commands](GLOSSARY.md#slash-commands) | 3 | 3 | 2 | 3 settings | no | no | user | — | **11** |
| 84 | [Subagent](GLOSSARY.md#subagent) | 3 | 3 | 2 | 1 prompt | partial | yes | user | 5 | **11** |
| 85 | [Switch (Kapcsoló)](GLOSSARY.md#switch) | 3 | 4 | 1 | 1 prompt | yes | yes | user | — | **11** |
| 86 | [Context engineering](GLOSSARY.md#context-eng) | 4 | 1 | 1 | 0 none | n/a | no | system | — | **10** |
| 87 | [Environment (runtime)](GLOSSARY.md#environment) | 3 | 1 | 3 | 3 settings | no | no | derived | 2 | **10** |
| 88 | [Flight rules](GLOSSARY.md#flight-rules) | 3 | 1 | 3 | 4 hook/script | no | partly | derived | 6 | **10** |
| 89 | [Headless / print mode](GLOSSARY.md#headless) | 3 | 1 | 3 | 4 hook/script | no | partly | derived | 6 | **10** |
| 90 | [Plugins](GLOSSARY.md#plugins) | 3 | 1 | 3 | 3 settings | no | partly | user | 5 | **10** |
| 91 | [Sentinel / done marker](GLOSSARY.md#sentinel) | 3 | 1 | 3 | 4 hook/script | partial | no | derived | 6 | **10** |
| 92 | [Settings layers / precedence](GLOSSARY.md#settings-layers) | 3 | 1 | 3 | 3 settings | no | partly | system | — | **10** |
| 93 | [Transcript](GLOSSARY.md#transcript) | 3 | 1 | 3 | 0 none | n/a | no | system | — | **10** |
| 94 | [Workflows (dynamic multi-agent scripts)](GLOSSARY.md#workflows) | 3 | 1 | 3 | 3 settings | no | no | user | 6 | **10** |
| 95 | [Account / usage window](GLOSSARY.md#account) | 3 | 2 | 2 | 3 settings | no | partly | user | 6 | **10** |
| 96 | [Additional directories](GLOSSARY.md#add-dir) | 3 | 2 | 2 | 3 settings | no | no | derived | 2 | **10** |
| 97 | [Agent (main-session agent)](GLOSSARY.md#agent-def) | 3 | 2 | 2 | 3 settings | no | partly | derived | 5 | **10** |
| 98 | [Checkpoints / milestones](GLOSSARY.md#checkpoint) | 3 | 2 | 2 | 1 prompt | partial | yes | user | 7 | **10** |
| 99 | [Deadline / timebox](GLOSSARY.md#timebox) | 3 | 2 | 2 | 4 hook/script | partial | no | derived | 6 | **10** |
| 100 | [Instruction strength](GLOSSARY.md#imperative-strength) | 3 | 2 | 2 | 1 prompt | yes | partly | derived | 9 | **10** |
| 101 | [Side session](GLOSSARY.md#side-session) | 3 | 2 | 2 | 3 settings | partial | yes | user | 6 | **10** |
| 102 | [Guidelines (soft preferences)](GLOSSARY.md#guidelines) | 3 | 3 | 1 | 1 prompt | yes | yes | user | 7 | **10** |
| 103 | [Report](GLOSSARY.md#report) | 3 | 3 | 1 | 1 prompt | yes | yes | derived | 8 | **10** |
| 104 | [Browser and computer control](GLOSSARY.md#browser) | 2 | 2 | 4 | 3 settings | partial | partly | user | 5 | **10** |
| 105 | [Conflicts (excludes / requires / soft)](GLOSSARY.md#conflicts) | 3 | 1 | 2 | 1 prompt | n/a | yes | derived | — | **9** |
| 106 | [Rules files (path-scoped)](GLOSSARY.md#rules-dir) | 3 | 1 | 2 | 2 memory | no | no | user | 4 | **9** |
| 107 | [Anti-sycophancy](GLOSSARY.md#noyes) | 3 | 2 | 1 | 1 prompt | yes | yes | user | 7 | **9** |
| 108 | [Commander's intent](GLOSSARY.md#intent-commander) | 3 | 2 | 1 | 1 prompt | yes | no | user | 9 | **9** |
| 109 | [Examples (few-shot)](GLOSSARY.md#examples) | 3 | 2 | 1 | 1 prompt | yes | yes | user | 9 | **9** |
| 110 | [Language](GLOSSARY.md#language) | 3 | 2 | 1 | 1 prompt | yes | yes | derived | 8 | **9** |
| 111 | [Prompt structure](GLOSSARY.md#structure) | 3 | 2 | 1 | 1 prompt | yes | yes | derived | 9 | **9** |
| 112 | [Managed settings / policy](GLOSSARY.md#managed) | 2 | 1 | 4 | 3 settings | no | no | admin | — | **9** |
| 113 | [Artifact / published page](GLOSSARY.md#artifact) | 2 | 2 | 3 | 1 prompt | partial | partly | user | 8 | **9** |
| 114 | [Agentic loop](GLOSSARY.md#loop) | 3 | 1 | 1 | 0 none | n/a | no | system | — | **8** |
| 115 | [Cost and telemetry](GLOSSARY.md#telemetry) | 3 | 1 | 1 | 0 none | n/a | partly | system | — | **8** |
| 116 | [Evals / measured packs](GLOSSARY.md#evals) | 3 | 1 | 1 | 4 hook/script | n/a | partly | user | — | **8** |
| 117 | [Placement (slot order)](GLOSSARY.md#placement) | 3 | 1 | 1 | 1 prompt | yes | yes | derived | 9 | **8** |
| 118 | [Run record and verdict](GLOSSARY.md#run-record) | 3 | 1 | 1 | 4 hook/script | n/a | partly | system | — | **8** |
| 119 | [Turn](GLOSSARY.md#turn) | 3 | 1 | 1 | 0 none | n/a | no | system | — | **8** |
| 120 | [Agent team / teammates](GLOSSARY.md#agent-team) | 2 | 1 | 3 | 3 settings | no | no | user | 6 | **8** |
| 121 | [Folder trust](GLOSSARY.md#trust) | 2 | 1 | 3 | 3 settings | no | no | user | — | **8** |
| 122 | [Programme (Ütemterv)](GLOSSARY.md#programme) | 2 | 1 | 3 | 4 hook/script | no | no | user | 6 | **8** |
| 123 | [Protected paths](GLOSSARY.md#protected-paths) | 2 | 1 | 3 | 0 none | n/a | no | system | — | **8** |
| 124 | [Scheduled tasks / loops](GLOSSARY.md#schedule) | 2 | 1 | 3 | 3 settings | no | no | user | 6 | **8** |
| 125 | [Brevity codes (Tower words)](GLOSSARY.md#brevity-code) | 2 | 2 | 2 | 2 memory | partial | no | user | 9 | **8** |
| 126 | [Resume / continue](GLOSSARY.md#resume) | 2 | 2 | 2 | 3 settings | no | partly | user | 4 | **8** |
| 127 | [Custom line](GLOSSARY.md#custom-line) | 2 | 3 | 1 | 1 prompt | yes | yes | user | 9 | **8** |
| 128 | [Agent tier (head / worker / contractor / guest)](GLOSSARY.md#worker-tier) | 2 | 1 | 2 | 2 memory | partial | no | derived | 5 | **7** |
| 129 | [Background work](GLOSSARY.md#background) | 2 | 2 | 1 | 1 prompt | partial | yes | derived | 6 | **7** |
| 130 | [Fork](GLOSSARY.md#fork) | 2 | 2 | 1 | 3 settings | partial | no | user | 5 | **7** |
| 131 | [Prompt sequence](GLOSSARY.md#sequence) | 2 | 2 | 1 | 3 settings | n/a | yes | user | 9 | **7** |
| 132 | [Restate / goal-first / BLUF](GLOSSARY.md#restate) | 2 | 2 | 1 | 1 prompt | yes | yes | user | 9 | **7** |
| 133 | [Thinking triggers](GLOSSARY.md#thinking-words) | 2 | 2 | 1 | 1 prompt | partial | partly | user | 9 | **7** |
| 134 | [Advisor model](GLOSSARY.md#advisor) | 2 | 1 | 1 | 3 settings | no | no | user | 6 | **6** |
| 135 | [Divergence signals and refusals](GLOSSARY.md#signals) | 2 | 1 | 1 | 0 none | n/a | partly | system | — | **6** |
| 136 | [Git status snapshot](GLOSSARY.md#git-snapshot) | 2 | 1 | 1 | 3 settings | partial | partly | system | — | **6** |
| 137 | [Notifications](GLOSSARY.md#notifications) | 2 | 1 | 1 | 4 hook/script | no | no | derived | 6 | **6** |
| 138 | [Output style](GLOSSARY.md#output-style) | 2 | 1 | 1 | 3 settings | no | no | user | 8 | **6** |
| 139 | [Prompt caching](GLOSSARY.md#cache) | 2 | 1 | 1 | 0 none | n/a | yes | system | — | **6** |
| 140 | [Status line / band](GLOSSARY.md#statusline) | 2 | 1 | 1 | 4 hook/script | no | no | derived | 5 | **6** |
| 141 | [Work point file](GLOSSARY.md#workpoint-file) | 2 | 1 | 1 | 4 hook/script | no | partly | derived | 2 | **6** |
| 142 | [Fast mode](GLOSSARY.md#fast-mode) | 1 | 1 | 1 | 3 settings | no | no | user | 6 | **4** |
| 143 | [Prefill (response start)](GLOSSARY.md#prefill) | 1 | 1 | 1 | 0 none | n/a | no | system | — | **4** |

## 2. Top 10

| # | Term | Why it is near the top |
|---|---|---|
| 1 | [Permission mode](GLOSSARY.md#perm-mode) | Very high; enforced by the harness, unlike the Kokpit's permission text. |
| 2 | [Permissions](GLOSSARY.md#permissions) | Very high both ways: too tight wastes turns (night 2 had 225 denials), too loose risks damage. |
| 3 | [Operating role (terminal type, Tower, devline worker)](GLOSSARY.md#harness-role) | Highest leverage of any setting: one choice fixes where, how free and what is forbidden. |
| 4 | [Work point (Munkapont)](GLOSSARY.md#workpoint) | Very high; wrong place = right work lost or written into the wrong copy. |
| 5 | [Scope](GLOSSARY.md#scope) | Very high for edits in shared code; the prompt asks, a fence enforces. |
| 6 | [Goal (terminal goal)](GLOSSARY.md#goal) | The single biggest lever on result quality. A goal stated as an outcome beats a goal stated as an action. |
| 7 | [Client data / privacy](GLOSSARY.md#privacy) | Very high risk; legal. |
| 8 | [Fence (write fence, Kerítés)](GLOSSARY.md#fence) | Very high for safety; zero effect on quality. |
| 9 | [Permission rules (allow / ask / deny)](GLOSSARY.md#perm-rules) | Very high for safety and for wasted turns. |
| 10 | [Repo (repository)](GLOSSARY.md#repo) | Very high; working in the backup bare repo or a copy cost a full session once. |

## 3. Most often changed (change ≥ 4)

| # | Term | Imp. | Change | Risk | Mechanism | Prompt enough? | Kokpit today | Who | Layer | Panel score |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | [Goal (terminal goal)](GLOSSARY.md#goal) | 5 | 5 | 3 | 1 prompt | yes | partly | user | 1 | **18** |
| 2 | [Task type / intent](GLOSSARY.md#task-type) | 5 | 5 | 2 | 1 prompt | yes | yes | user | 1 | **17** |
| 3 | [Session](GLOSSARY.md#session) | 5 | 5 | 2 | 3 settings | n/a | partly | user | — | **17** |
| 4 | [Prefilter verdict (Előszűrő)](GLOSSARY.md#prefilter) | 4 | 5 | 2 | 4 hook/script | no | partly | derived | 4 | **15** |
| 5 | [Permissions](GLOSSARY.md#permissions) | 5 | 4 | 5 | 3 settings | partial | yes | user | 3 | **19** |
| 6 | [Permission mode](GLOSSARY.md#perm-mode) | 5 | 4 | 5 | 3 settings | no | partly | user | 3 | **19** |
| 7 | [Scope](GLOSSARY.md#scope) | 5 | 4 | 4 | 1 prompt | partial | yes | derived | 3 | **18** |
| 8 | [Success criteria / definition of done](GLOSSARY.md#success) | 5 | 4 | 3 | 1 prompt | yes | partly | user | 1 | **17** |
| 9 | [Context start (where to look first)](GLOSSARY.md#ctx-start) | 4 | 4 | 2 | 1 prompt | yes | yes | derived | 4 | **14** |
| 10 | [Attachments](GLOSSARY.md#attachments) | 4 | 4 | 2 | 1 prompt | yes | yes | user | 4 | **14** |
| 11 | [Preset / template](GLOSSARY.md#preset) | 4 | 4 | 2 | 3 settings | n/a | yes | user | 1 | **14** |
| 12 | [Output form](GLOSSARY.md#output-form) | 4 | 4 | 1 | 1 prompt | yes | yes | user | 8 | **13** |
| 13 | [Switch (Kapcsoló)](GLOSSARY.md#switch) | 3 | 4 | 1 | 1 prompt | yes | yes | user | — | **11** |

## 4. Highest risk if wrong (risk 5)

| # | Term | Imp. | Change | Risk | Mechanism | Prompt enough? | Kokpit today | Who | Layer | Panel score |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | [Permissions](GLOSSARY.md#permissions) | 5 | 4 | 5 | 3 settings | partial | yes | user | 3 | **19** |
| 2 | [Permission mode](GLOSSARY.md#perm-mode) | 5 | 4 | 5 | 3 settings | no | partly | user | 3 | **19** |
| 3 | [Operating role (terminal type, Tower, devline worker)](GLOSSARY.md#harness-role) | 5 | 3 | 5 | 4 hook/script | no | partly | user | 1 | **18** |
| 4 | [Work point (Munkapont)](GLOSSARY.md#workpoint) | 5 | 3 | 5 | 3 settings | no | partly | derived | 2 | **18** |
| 5 | [Work root](GLOSSARY.md#work-root) | 5 | 2 | 5 | 3 settings | no | partly | derived | 2 | **17** |
| 6 | [Repo (repository)](GLOSSARY.md#repo) | 5 | 2 | 5 | 3 settings | no | partly | derived | 2 | **17** |
| 7 | [Fence (write fence, Kerítés)](GLOSSARY.md#fence) | 5 | 2 | 5 | 4 hook/script | no | partly | derived | 2 | **17** |
| 8 | [Permission rules (allow / ask / deny)](GLOSSARY.md#perm-rules) | 5 | 2 | 5 | 3 settings | no | partly | derived | 3 | **17** |
| 9 | [Client data / privacy](GLOSSARY.md#privacy) | 5 | 2 | 5 | 1 prompt | partial | yes | derived | 3 | **17** |
| 10 | [Secrets](GLOSSARY.md#secrets) | 5 | 1 | 5 | 3 settings | no | yes | system | 3 | **16** |
| 11 | [Push](GLOSSARY.md#push) | 4 | 2 | 5 | 3 settings | no | yes | user | 8 | **15** |
| 12 | [Delete / irreversible actions](GLOSSARY.md#delete) | 4 | 2 | 5 | 3 settings | partial | yes | user | 3 | **15** |
| 13 | [Backup copy guard](GLOSSARY.md#backup) | 3 | 1 | 5 | 4 hook/script | no | no | system | 2 | **12** |

## 5. By setting mechanism

What a panel has to *write* to make each term real.

| Mechanism | Count | Terms (by panel score) |
|---|---|---|
| 1 prompt — prompt text | 50 | Scope, Goal, Client data / privacy, Stops, Success criteria / definition of done, Task type / intent, Context, Verification, Instructions, Approval / ask-first, Changes, Constraints / hard rules, Budget, Commit, Attachments, Context start, Data fence, Utility function, Handoff, Method, Priorities / trade-offs, Role / persona, Thread, Output form, Independent reviewer / red team, Retrieval / knowledge graph, Parallelism, Web access, Dependencies / install, Source of truth, Context economy, Powerword, Subagent, Switch, Checkpoints / milestones, Instruction strength, Guidelines, Report, Conflicts, Anti-sycophancy, Commander's intent, Examples, Language, Prompt structure, Artifact / published page, Placement, Custom line, Background work, Restate / goal-first / BLUF, Thinking triggers |
| 2 memory — CLAUDE.md / rules / memory / skill | 8 | CLAUDE.md / AGENTS.md, Memory, Codephrase, Skills, Budget class, Rules files, Brevity codes, Agent tier |
| 3 settings — settings / flag / slash command / app | 50 | Permission mode, Permissions, Work point, Permission rules, Repo, Work root, Session, Secrets, Model, Delete / irreversible actions, Push, Auto mode, Branch, Machine / host, Tools, Working directory / folder, Worktree, Preset / template, Local vs cloud session, MCP servers, Effort level / thinking depth, Target surface, System prompt, Plan mode, Connectors, Sandbox, Compaction, Pull request / merge, Remote control / phone session, Slash commands, Environment, Plugins, Settings layers / precedence, Workflows, Account / usage window, Additional directories, Agent, Side session, Browser and computer control, Managed settings / policy, Agent team / teammates, Folder trust, Scheduled tasks / loops, Resume / continue, Fork, Prompt sequence, Advisor model, Git status snapshot, Output style, Fast mode |
| 4 hook/script — script / hook / mod / driver | 24 | Operating role, Fence, Hooks, Prefilter verdict, Blocks, Driver run, Devline / work line, Launch pack, Orchestrator, Mods, Preference profile, Backup copy guard, Andon, Containment, Flight rules, Headless / print mode, Sentinel / done marker, Deadline / timebox, Evals / measured packs, Run record and verdict, Programme, Notifications, Status line / band, Work point file |
| 0 none — none (harness/model decides; observe) | 11 | Harness / prompt harness, Instrumental goal, Context engineering, Transcript, Agentic loop, Cost and telemetry, Turn, Protected paths, Divergence signals and refusals, Prompt caching, Prefill |

## 6. Prompt text is not enough

Terms where the Kokpit's prompt text only *asks* (partial) or cannot help (no), sorted by risk. These are where a prompt builder must also emit settings, flags or hook configuration.

| # | Term | Imp. | Change | Risk | Mechanism | Prompt enough? | Kokpit today | Who | Layer | Panel score |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | [Permission mode](GLOSSARY.md#perm-mode) | 5 | 4 | 5 | 3 settings | no | partly | user | 3 | **19** |
| 2 | [Permissions](GLOSSARY.md#permissions) | 5 | 4 | 5 | 3 settings | partial | yes | user | 3 | **19** |
| 3 | [Operating role (terminal type, Tower, devline worker)](GLOSSARY.md#harness-role) | 5 | 3 | 5 | 4 hook/script | no | partly | user | 1 | **18** |
| 4 | [Work point (Munkapont)](GLOSSARY.md#workpoint) | 5 | 3 | 5 | 3 settings | no | partly | derived | 2 | **18** |
| 5 | [Client data / privacy](GLOSSARY.md#privacy) | 5 | 2 | 5 | 1 prompt | partial | yes | derived | 3 | **17** |
| 6 | [Fence (write fence, Kerítés)](GLOSSARY.md#fence) | 5 | 2 | 5 | 4 hook/script | no | partly | derived | 2 | **17** |
| 7 | [Permission rules (allow / ask / deny)](GLOSSARY.md#perm-rules) | 5 | 2 | 5 | 3 settings | no | partly | derived | 3 | **17** |
| 8 | [Repo (repository)](GLOSSARY.md#repo) | 5 | 2 | 5 | 3 settings | no | partly | derived | 2 | **17** |
| 9 | [Work root](GLOSSARY.md#work-root) | 5 | 2 | 5 | 3 settings | no | partly | derived | 2 | **17** |
| 10 | [Secrets](GLOSSARY.md#secrets) | 5 | 1 | 5 | 3 settings | no | yes | system | 3 | **16** |
| 11 | [Delete / irreversible actions](GLOSSARY.md#delete) | 4 | 2 | 5 | 3 settings | partial | yes | user | 3 | **15** |
| 12 | [Push](GLOSSARY.md#push) | 4 | 2 | 5 | 3 settings | no | yes | user | 8 | **15** |
| 13 | [Backup copy guard](GLOSSARY.md#backup) | 3 | 1 | 5 | 4 hook/script | no | no | system | 2 | **12** |
| 14 | [Scope](GLOSSARY.md#scope) | 5 | 4 | 4 | 1 prompt | partial | yes | derived | 3 | **18** |
| 15 | [Stops (stop conditions)](GLOSSARY.md#stops) | 5 | 3 | 4 | 1 prompt | partial | yes | derived | 3 | **17** |
| 16 | [Hooks](GLOSSARY.md#hooks) | 5 | 1 | 4 | 4 hook/script | no | partly | derived | 5 | **15** |
| 17 | [Approval / ask-first](GLOSSARY.md#approval) | 4 | 3 | 4 | 1 prompt | partial | yes | derived | 3 | **15** |
| 18 | [Auto mode (classifier)](GLOSSARY.md#auto-mode) | 4 | 3 | 4 | 3 settings | no | partly | derived | 3 | **15** |
| 19 | [Changes](GLOSSARY.md#changes) | 4 | 3 | 4 | 1 prompt | partial | yes | derived | 8 | **15** |
| 20 | [Constraints / hard rules](GLOSSARY.md#constraints) | 4 | 3 | 4 | 1 prompt | partial | yes | user | 7 | **15** |
| 21 | [Blocks](GLOSSARY.md#blocks) | 4 | 2 | 4 | 4 hook/script | partial | partly | derived | 5 | **14** |
| 22 | [Branch](GLOSSARY.md#branch) | 4 | 2 | 4 | 3 settings | partial | partly | derived | 2 | **14** |
| 23 | [Machine / host](GLOSSARY.md#machine) | 4 | 2 | 4 | 3 settings | no | no | user | 2 | **14** |
| 24 | [Tools](GLOSSARY.md#tools) | 4 | 2 | 4 | 3 settings | no | partly | derived | 5 | **14** |
| 25 | [Data fence (prompt-injection defence)](GLOSSARY.md#prompt-injection) | 4 | 1 | 4 | 1 prompt | partial | yes | derived | 4 | **13** |
| 26 | [Driver run (Hajtómű)](GLOSSARY.md#driver) | 4 | 1 | 4 | 4 hook/script | no | partly | user | 6 | **13** |
| 27 | [Connectors](GLOSSARY.md#connectors) | 3 | 2 | 4 | 3 settings | no | no | user | 5 | **12** |
| 28 | [Andon (emergency stop)](GLOSSARY.md#andon) | 3 | 1 | 4 | 4 hook/script | no | partly | derived | 3 | **11** |
| 29 | [Containment (karantén, disposable VM)](GLOSSARY.md#containment) | 3 | 1 | 4 | 4 hook/script | no | partly | derived | 3 | **11** |
| 30 | [Instrumental goal](GLOSSARY.md#instrumental-goal) | 3 | 1 | 4 | 0 none | partial | no | system | — | **11** |
| 31 | [Sandbox (OS-level)](GLOSSARY.md#sandbox) | 3 | 1 | 4 | 3 settings | no | no | derived | 3 | **11** |
| 32 | [Browser and computer control](GLOSSARY.md#browser) | 2 | 2 | 4 | 3 settings | partial | partly | user | 5 | **10** |
| 33 | [Managed settings / policy](GLOSSARY.md#managed) | 2 | 1 | 4 | 3 settings | no | no | admin | — | **9** |
| 34 | [Context (context window)](GLOSSARY.md#context) | 5 | 3 | 3 | 1 prompt | partial | yes | derived | 4 | **16** |
| 35 | [Verification](GLOSSARY.md#verification) | 5 | 3 | 3 | 1 prompt | partial | yes | derived | 7 | **16** |
| 36 | [Instructions](GLOSSARY.md#instructions) | 5 | 2 | 3 | 1 prompt | partial | partly | derived | 4 | **15** |
| 37 | [CLAUDE.md / AGENTS.md (house rules)](GLOSSARY.md#claude-md) | 5 | 1 | 3 | 2 memory | no | partly | user | 4 | **14** |
| 38 | [Budget (cost, turns, keret)](GLOSSARY.md#budget) | 4 | 3 | 3 | 1 prompt | partial | yes | derived | 6 | **14** |
| 39 | [Commit](GLOSSARY.md#commit) | 4 | 3 | 3 | 1 prompt | partial | yes | user | 8 | **14** |
| 40 | [Working directory / folder](GLOSSARY.md#cwd) | 4 | 3 | 3 | 3 settings | no | partly | derived | 2 | **14** |
| 41 | [Worktree](GLOSSARY.md#worktree) | 4 | 3 | 3 | 3 settings | partial | yes | derived | 2 | **14** |
| 42 | [Devline / work line](GLOSSARY.md#devline) | 4 | 2 | 3 | 4 hook/script | no | partly | user | 2 | **13** |
| 43 | [Launch pack (Indítócsomag)](GLOSSARY.md#launch-pack) | 4 | 2 | 3 | 4 hook/script | no | partly | derived | — | **13** |
| 44 | [Local vs cloud session](GLOSSARY.md#cloud) | 4 | 2 | 3 | 3 settings | no | partly | user | 2 | **13** |
| 45 | [MCP servers](GLOSSARY.md#mcp) | 4 | 2 | 3 | 3 settings | no | no | derived | 5 | **13** |
| 46 | [Memory (auto memory)](GLOSSARY.md#memory) | 4 | 2 | 3 | 2 memory | partial | no | user | 4 | **13** |
| 47 | [Orchestrator (Tower / Torony / Bernard)](GLOSSARY.md#orchestrator) | 4 | 2 | 3 | 4 hook/script | partial | no | user | 1 | **13** |
| 48 | [Mods (ModKit)](GLOSSARY.md#mods) | 4 | 1 | 3 | 4 hook/script | no | partly | derived | 5 | **12** |
| 49 | [System prompt](GLOSSARY.md#system-prompt) | 4 | 1 | 3 | 3 settings | no | no | user | 4 | **12** |
| 50 | [Parallelism](GLOSSARY.md#parallel) | 3 | 3 | 3 | 1 prompt | partial | yes | user | 6 | **12** |
| 51 | [Web access](GLOSSARY.md#web) | 3 | 3 | 3 | 1 prompt | partial | yes | user | 5 | **12** |
| 52 | [Budget class (G0–G3)](GLOSSARY.md#budget-class) | 3 | 2 | 3 | 2 memory | partial | no | derived | 6 | **11** |
| 53 | [Compaction](GLOSSARY.md#compaction) | 3 | 2 | 3 | 3 settings | no | no | derived | 4 | **11** |
| 54 | [Dependencies / install](GLOSSARY.md#install) | 3 | 2 | 3 | 1 prompt | partial | yes | user | 3 | **11** |
| 55 | [Pull request / merge](GLOSSARY.md#pr) | 3 | 2 | 3 | 3 settings | partial | no | derived | 8 | **11** |
| 56 | [Remote control / phone session](GLOSSARY.md#remote) | 3 | 2 | 3 | 3 settings | no | partly | user | 2 | **11** |
| 57 | [Environment (runtime)](GLOSSARY.md#environment) | 3 | 1 | 3 | 3 settings | no | no | derived | 2 | **10** |
| 58 | [Flight rules](GLOSSARY.md#flight-rules) | 3 | 1 | 3 | 4 hook/script | no | partly | derived | 6 | **10** |
| 59 | [Headless / print mode](GLOSSARY.md#headless) | 3 | 1 | 3 | 4 hook/script | no | partly | derived | 6 | **10** |
| 60 | [Plugins](GLOSSARY.md#plugins) | 3 | 1 | 3 | 3 settings | no | partly | user | 5 | **10** |
| 61 | [Sentinel / done marker](GLOSSARY.md#sentinel) | 3 | 1 | 3 | 4 hook/script | partial | no | derived | 6 | **10** |
| 62 | [Settings layers / precedence](GLOSSARY.md#settings-layers) | 3 | 1 | 3 | 3 settings | no | partly | system | — | **10** |
| 63 | [Workflows (dynamic multi-agent scripts)](GLOSSARY.md#workflows) | 3 | 1 | 3 | 3 settings | no | no | user | 6 | **10** |
| 64 | [Artifact / published page](GLOSSARY.md#artifact) | 2 | 2 | 3 | 1 prompt | partial | partly | user | 8 | **9** |
| 65 | [Agent team / teammates](GLOSSARY.md#agent-team) | 2 | 1 | 3 | 3 settings | no | no | user | 6 | **8** |
| 66 | [Folder trust](GLOSSARY.md#trust) | 2 | 1 | 3 | 3 settings | no | no | user | — | **8** |
| 67 | [Programme (Ütemterv)](GLOSSARY.md#programme) | 2 | 1 | 3 | 4 hook/script | no | no | user | 6 | **8** |
| 68 | [Scheduled tasks / loops](GLOSSARY.md#schedule) | 2 | 1 | 3 | 3 settings | no | no | user | 6 | **8** |
| 69 | [Model](GLOSSARY.md#model) | 5 | 3 | 2 | 3 settings | no | yes | user | 6 | **15** |
| 70 | [Prefilter verdict (Előszűrő)](GLOSSARY.md#prefilter) | 4 | 5 | 2 | 4 hook/script | no | partly | derived | 4 | **15** |
| 71 | [Codephrase (GO X)](GLOSSARY.md#codephrase) | 4 | 3 | 2 | 2 memory | partial | no | user | 1 | **13** |
| 72 | [Effort level / thinking depth](GLOSSARY.md#effort) | 4 | 3 | 2 | 3 settings | partial | partly | user | 6 | **13** |
| 73 | [Skills](GLOSSARY.md#skills) | 4 | 3 | 2 | 2 memory | partial | yes | derived | 5 | **13** |
| 74 | [Target surface](GLOSSARY.md#surface) | 4 | 3 | 2 | 3 settings | partial | yes | user | 2 | **13** |
| 75 | [Thread](GLOSSARY.md#thread) | 4 | 3 | 2 | 1 prompt | partial | partly | user | 1 | **13** |
| 76 | [Slash commands](GLOSSARY.md#slash-commands) | 3 | 3 | 2 | 3 settings | no | no | user | — | **11** |
| 77 | [Subagent](GLOSSARY.md#subagent) | 3 | 3 | 2 | 1 prompt | partial | yes | user | 5 | **11** |
| 78 | [Account / usage window](GLOSSARY.md#account) | 3 | 2 | 2 | 3 settings | no | partly | user | 6 | **10** |
| 79 | [Additional directories](GLOSSARY.md#add-dir) | 3 | 2 | 2 | 3 settings | no | no | derived | 2 | **10** |
| 80 | [Agent (main-session agent)](GLOSSARY.md#agent-def) | 3 | 2 | 2 | 3 settings | no | partly | derived | 5 | **10** |
| 81 | [Checkpoints / milestones](GLOSSARY.md#checkpoint) | 3 | 2 | 2 | 1 prompt | partial | yes | user | 7 | **10** |
| 82 | [Deadline / timebox](GLOSSARY.md#timebox) | 3 | 2 | 2 | 4 hook/script | partial | no | derived | 6 | **10** |
| 83 | [Side session](GLOSSARY.md#side-session) | 3 | 2 | 2 | 3 settings | partial | yes | user | 6 | **10** |
| 84 | [Rules files (path-scoped)](GLOSSARY.md#rules-dir) | 3 | 1 | 2 | 2 memory | no | no | user | 4 | **9** |
| 85 | [Brevity codes (Tower words)](GLOSSARY.md#brevity-code) | 2 | 2 | 2 | 2 memory | partial | no | user | 9 | **8** |
| 86 | [Resume / continue](GLOSSARY.md#resume) | 2 | 2 | 2 | 3 settings | no | partly | user | 4 | **8** |
| 87 | [Agent tier (head / worker / contractor / guest)](GLOSSARY.md#worker-tier) | 2 | 1 | 2 | 2 memory | partial | no | derived | 5 | **7** |
| 88 | [Independent reviewer / red team](GLOSSARY.md#reviewer) | 4 | 3 | 1 | 1 prompt | partial | yes | derived | 7 | **12** |
| 89 | [Plan mode](GLOSSARY.md#plan-mode) | 4 | 3 | 1 | 3 settings | partial | partly | derived | 3 | **12** |
| 90 | [Retrieval / knowledge graph](GLOSSARY.md#retrieval) | 4 | 3 | 1 | 1 prompt | partial | yes | derived | 4 | **12** |
| 91 | [Background work](GLOSSARY.md#background) | 2 | 2 | 1 | 1 prompt | partial | yes | derived | 6 | **7** |
| 92 | [Fork](GLOSSARY.md#fork) | 2 | 2 | 1 | 3 settings | partial | no | user | 5 | **7** |
| 93 | [Thinking triggers](GLOSSARY.md#thinking-words) | 2 | 2 | 1 | 1 prompt | partial | partly | user | 9 | **7** |
| 94 | [Advisor model](GLOSSARY.md#advisor) | 2 | 1 | 1 | 3 settings | no | no | user | 6 | **6** |
| 95 | [Git status snapshot](GLOSSARY.md#git-snapshot) | 2 | 1 | 1 | 3 settings | partial | partly | system | — | **6** |
| 96 | [Notifications](GLOSSARY.md#notifications) | 2 | 1 | 1 | 4 hook/script | no | no | derived | 6 | **6** |
| 97 | [Output style](GLOSSARY.md#output-style) | 2 | 1 | 1 | 3 settings | no | no | user | 8 | **6** |
| 98 | [Status line / band](GLOSSARY.md#statusline) | 2 | 1 | 1 | 4 hook/script | no | no | derived | 5 | **6** |
| 99 | [Work point file](GLOSSARY.md#workpoint-file) | 2 | 1 | 1 | 4 hook/script | no | partly | derived | 2 | **6** |
| 100 | [Fast mode](GLOSSARY.md#fast-mode) | 1 | 1 | 1 | 3 settings | no | no | user | 6 | **4** |

## 7. Kokpit coverage gaps

Important terms (importance ≥ 4) the Kokpit cannot set, or sets only as text.

| Term | Kokpit today | Mechanism needed | Where it lives now |
|---|---|---|---|
| [Permission mode](GLOSSARY.md#perm-mode) | partly | 3 settings | --permission-mode, permissions.defaultMode, Shift+Tab; env.js MODES; Vezérlőmező XY pad Y axis; types.json per terminal. |
| [Operating role (terminal type, Tower, devline worker)](GLOSSARY.md#harness-role) | partly | 4 hook/script | launcher/terminals/types.json (permissionMode, deny, ask, cwd, agent); vrg-term.ps1; Kokpit p.term.* presets; dev-night / torony skills; driver roles. |
| [Work point (Munkapont)](GLOSSARY.md#workpoint) | partly | 3 settings | MULTI-LEVEL-CONTROL; Vezérlőmező Hol zone (iso stack), vrg-launch `workpoint`, vrg-band shows it in every session. |
| [Goal (terminal goal)](GLOSSARY.md#goal) | partly | 1 prompt | Kokpit tech.goal (asks the model to restate goal + success); GO-*.md files state programme goals; vrg-launch title. |
| [Fence (write fence, Kerítés)](GLOSSARY.md#fence) | partly | 4 hook/script | tools/driver/fence.js, tools/night/fence.js (PreToolUse), vrg-guard 0.2.0, vrg-launch fence {writable, deny}, VM-28. |
| [Permission rules (allow / ask / deny)](GLOSSARY.md#perm-rules) | partly | 3 settings | types.json deny/ask; vrg-term.ps1 deny list; vrg-launch fence.deny -> permissions.deny; economy.json allow; the user's auto-mode rules. |
| [Repo (repository)](GLOSSARY.md#repo) | partly | 3 settings | H:\VRG\Full\Planner_VRG_U100 (one repo, one checkout); backup remote Backup\code\*.git (never a workspace); vrg-guard backup-cd block (locked). |
| [Work root](GLOSSARY.md#work-root) | partly | 3 settings | CLAUDE.md Drive layout; Personal terminal denyVrgEdits. |
| [Success criteria / definition of done](GLOSSARY.md#success) | partly | 1 prompt | Kokpit tech.goal, tech.criteria; Szótár DEFINITION OF DONE; driver sentinel lines; WP acceptance checks in docs/mobile/WP. |
| [Session](GLOSSARY.md#session) | partly | 3 settings | MULTI-LEVEL-CONTROL L2; SessionWatch; ccd sessions. |
| [Hooks](GLOSSARY.md#hooks) | partly | 4 hook/script | Prefilter/hook.js (UserPromptSubmit), Stack/hook.js (SessionStart), fence.js (PreToolUse); Kokpit Útvonal "Hookok" station shows them. |
| [Instructions](GLOSSARY.md#instructions) | partly | 1 prompt | CLAUDE.md (user + project), Kokpit, GO-*.md, skills. |
| [Auto mode (classifier)](GLOSSARY.md#auto-mode) | partly | 3 settings | Night drivers run --permission-mode auto; CTL-Q8 A (fence hook + auto mode). |
| [Prefilter verdict (Előszűrő)](GLOSSARY.md#prefilter) | partly | 4 hook/script | Prefilter/ (UserPromptSubmit hook), shown as an Útvonal station. |
| [CLAUDE.md / AGENTS.md (house rules)](GLOSSARY.md#claude-md) | partly | 2 memory | C:\Users\…\.claude\CLAUDE.md (global, Daniella); repo CLAUDE.md; Kokpit ctx.rules only asks to read it. |
| [Blocks](GLOSSARY.md#blocks) | partly | 4 hook/script | ModKit/*/blocks.json (vrg-modkit-blocks v1, VM-29/32); Szótár BLOCKED; PreToolUse hooks. |
| [Branch](GLOSSARY.md#branch) | partly | 3 settings | Worktree naming wt/<name>; vrg-git pushes only HEAD:launcher-collect; Kokpit perm.push forbids main. |
| [Machine / host](GLOSSARY.md#machine) | no | 3 settings | CLAUDE.md (Kapocs only on DESKTOP-3D1P26O); vrg-launch workpoint.machine. |
| [Tools](GLOSSARY.md#tools) | partly | 3 settings | Night terminal denies Edit/Write/NotebookEdit; agent `tools` frontmatter; Kokpit perm.* only asks. |
| [Working directory / folder](GLOSSARY.md#cwd) | partly | 3 settings | Kokpit Útvonal station "Mappa / CLAUDE.md"; env.js (project settings apply only inside the repo); CwdChanged hook. |
| [Driver run (Hajtómű)](GLOSSARY.md#driver) | partly | 4 hook/script | tools/driver, tools/night, Hajtómű server 8817. |
| [Devline / work line](GLOSSARY.md#devline) | partly | 4 hook/script | dev-night skill; Vezérlőmező work lanes (VM-13); DevLog L layer. |
| [Launch pack (Indítócsomag)](GLOSSARY.md#launch-pack) | partly | 4 hook/script | Vezérlőmező §1, control/launch/*.json, revisions measured (VM-14). |
| [Local vs cloud session](GLOSSARY.md#cloud) | partly | 3 settings | CLAUDE.md hand-over rule (copy-paste prompt between cloud and H:); .mcp.json works in the cloud but the Stack answers "not built". |
| [MCP servers](GLOSSARY.md#mcp) | no | 3 settings | .mcp.json registers vrg-stack, kodvaros (+ vrg-daniella); shared/mcp-stdio.js core. |
| [Memory (auto memory)](GLOSSARY.md#memory) | no | 2 memory | C:\Users\webag\.claude\projects\…\memory\ (9 entries); Stack A layer indexes agent memory. |
| [Orchestrator (Tower / Torony / Bernard)](GLOSSARY.md#orchestrator) | no | 4 hook/script | dev-night and torony skills (Tower upper-left window); Bernard agent (Control Room); GO TOWER snapshot. |
| [Utility function (objective function)](GLOSSARY.md#utility) | no | 1 prompt | Implicit in Kokpit rules (hard) vs guidelines (soft), model.budget, economy.json. Not named. |
| [Codephrase (GO X)](GLOSSARY.md#codephrase) | no | 2 memory | CLAUDE.md Codephrases; Előszűrő detects them (signal kind codephrase). |
| [Effort level / thinking depth](GLOSSARY.md#effort) | partly | 3 settings | Kokpit model.effort (prompt text only); vrg-launch session.effort via a --settings file (VM-07); economy profiles. |
| [Priorities / trade-offs](GLOSSARY.md#tradeoff) | no | 1 prompt | Soft conflicts in catalog.js (`soft` with "Helyette:") resolve pairs; no general priority line. |
| [Thread](GLOSSARY.md#thread) | partly | 1 prompt | Kokpit agents section (thread lanes); Stack T layer Füzértábla (String Board); GO codephrases name work threads. |
| [Mods (ModKit)](GLOSSARY.md#mods) | partly | 4 hook/script | ModKit/, ModKit/profiles (vrg-mod-profile v1), Vezérlőmező Modok station. |
| [Preference profile](GLOSSARY.md#preferences) | no | 4 hook/script | Not built (Research 2). Inputs: Stack S layer, transcripts, memory feedback entries, custom lines, run verdicts. |
| [System prompt](GLOSSARY.md#system-prompt) | no | 3 settings | Driver role header (prompt, not system prompt); not used by the Kokpit. |
| [Plan mode](GLOSSARY.md#plan-mode) | partly | 3 settings | Night terminal permissionMode plan; Kokpit meth.plan + meth.approve say the same in text. |
| [Context engineering](GLOSSARY.md#context-eng) | no | 0 none | The VRG Stack ("ask the Stack before reading files"); Előszűrő dressing. |

Coverage of the settable terms (not "info"): yes 47, partly 39, no 33.

## 8. By group (average scores)

| Group | Terms | Avg importance | Avg change | Avg risk | Kokpit yes |
|---|---|---|---|---|---|
| Purpose and intent | 10 | 4.1 | 3.2 | 2.7 | 4 |
| Roles and agents | 10 | 3.1 | 2.1 | 2.2 | 3 |
| Place (the work point) | 15 | 3.9 | 2.0 | 3.5 | 2 |
| Autonomy and safety | 19 | 3.7 | 1.9 | 3.8 | 6 |
| Context, instructions and memory | 16 | 3.6 | 2.0 | 2.1 | 6 |
| Capabilities | 12 | 3.3 | 1.8 | 3.0 | 2 |
| Execution and effort | 9 | 3.1 | 2.2 | 2.1 | 4 |
| Sessions, threads and hand-offs | 17 | 3.2 | 2.0 | 2.3 | 4 |
| Method, verification and output | 6 | 3.5 | 2.8 | 1.8 | 5 |
| Change control | 7 | 3.6 | 2.1 | 4.0 | 5 |
| Prompt craft and powerwords | 16 | 2.9 | 2.3 | 1.4 | 10 |
| Observability and learning | 6 | 2.8 | 1.0 | 1.3 | 0 |
