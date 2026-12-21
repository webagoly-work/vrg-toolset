# PromptBuilder Research 1 — Setup order

*A proposed order for a user-controlled setup panel, from first-principle choices down to fine tuning, with what the user sets
and what is derived. Generated in part from `terms.json` (the tables), the rest written by hand. 2026-12-21.*

## 1. The idea

Today three tools choose three halves of a session: the **Kokpit** chooses the prompt text (switches L0, presets L1), the
**terminal types** and the **driver** choose where it runs and what it may do (enforced), and the **Vezérlőmező** binds them in a
launch pack (`vrg-launch` v1). The Kokpit's own permission switches are prompt text: they *ask*. The panel proposed here puts
every choice in one stack, in the order a person decides, and lets each early choice preset the later ones.

**Principles**

1. **Upstream first.** The first three layers (who and why, where, how free) decide most of the rest. A user who only answers
   those should get a sensible session.
2. **Pick few, derive many.** Of the 143 terms, 30 are user-facing, 24 advanced (hidden below Pro), 62 derived, 3 locked and 24
   are concepts shown as readouts. A derived item is shown with its value and the rule that set it, and can be overridden.
3. **Say how strong each setting is.** Every item shows its mechanism (prompt text, CLAUDE.md / memory, setting / flag,
   hook / script). A risky item set only as prompt text gets an amber mark until something enforces it.
4. **Enforced beats asked.** When a prompt switch and an enforced setting disagree (e.g. "may push" text, `git push*` denied),
   the enforced one wins and the switch is struck through (rule R6). The panel never emits a contradiction.
5. **Stricter wins.** When two rules disagree: deny > ask > allow; plan > default > acceptEdits > auto; off > on for risky
   capabilities (web, connectors, push, delete).
6. **Locked stays locked.** Secrets, the backup guard and client privacy (once a job is in play) are shown, never offered off.
7. **Later layers never rewrite earlier ones.** Changing the role resets layers 2–9 to the new derivations (with a diff the user
   confirms); changing layer 6 never moves the work point.

**The layers in one line each**

| # | Layer | The question | Typical user-facing items |
|---|---|---|---|
| 1 | Who and why | What is this session for, and in which role? | operating role, goal, success, task type, thread / codephrase, preset |
| 2 | Where | Which machine, folder, branch; writing where? | surface, machine, local vs cloud, (work point readout) |
| 3 | How free | What may it do unasked, when must it stop? | permission mode (the autonomy dial), permissions, delete, install |
| 4 | What it knows | Where does it start reading, what loads, what is attached? | attachments, memory on/off |
| 5 | What it can use | Tools, servers, skills, agents, guards | subagents, web |
| 6 | How hard and how long | Model, effort, money, time, parallel, attended or not | model, effort, parallelism, driver, side sessions |
| 7 | How it works and checks | Method, rules, guidelines, verification | constraints, guidelines |
| 8 | What comes back | Output, language, report, hand-off, changes | output form, commit, push |
| 9 | Fine tuning | Structure, placement, techniques, powerwords | own lines |

The Kokpit's existing ten steps map onto layers 1 (task, role), 3 (permissions), 4 (context), 5 (agents), 6 (model, effort,
budget), 7 (method, verification, rules, guidelines), 8 (output, hand-off) and 9 (techniques). What the Kokpit lacks is mostly
layer 2 and the enforced half of layer 3 — exactly what the terminal types and the Vezérlőmező already hold.

## 2. The layers

### Layer 1 — Who and why

*What is this session for, and in which role?*

| Item | Facing | Mechanism | Imp. | Risk | Default / derivation |
|---|---|---|---|---|---|
| [Operating role](GLOSSARY.md#harness-role) | user | 4 hook/script | 5 | 5 | the user picks |
| [Goal](GLOSSARY.md#goal) | user | 1 prompt | 5 | 3 | the user picks |
| [Success criteria / definition of done](GLOSSARY.md#success) | user | 1 prompt | 5 | 3 | Default from task type: fix = "the bug no longer reproduces + a test"; feature = "built + tests + log"; question = "answered, nothing changed". |
| [Task type / intent](GLOSSARY.md#task-type) | user | 1 prompt | 5 | 2 | Guessed from the request by the Előszűrő intent; the user confirms. |
| [Preset / template](GLOSSARY.md#preset) | user | 3 settings | 4 | 2 | Research 2: suggest from the learned preference profile and the request. |
| [Role / persona](GLOSSARY.md#role) | user | 1 prompt | 4 | 2 | Suggested from task: review -> reviewer; plan -> architect; explain -> mentor; job -> electrician. |
| [Thread](GLOSSARY.md#thread) | user | 1 prompt | 4 | 2 | Continuation words / codephrase -> existing work thread (ctx.prev, its work point); new topic -> new thread. |
| [Codephrase](GLOSSARY.md#codephrase) | user | 2 memory | 4 | 2 | Codephrase -> work point, ctx-start (its GO file), machine (GO KAPOCS -> laptop). |
| [Orchestrator](GLOSSARY.md#orchestrator) | user | 4 hook/script | 4 | 3 | Harness role tower -> main checkout, perm default, may start sessions, no code edits, merge checklist on. |
| [Utility function](GLOSSARY.md#utility) | derived | 1 prompt | 4 | 3 | Write it as one priority line assembled from goal + success + budget + guideline set; the role supplies the default order (reviewer: correctness first; sketch: speed first). |
| [Priorities / trade-offs](GLOSSARY.md#tradeoff) | advanced | 1 prompt | 4 | 2 | Default from role (see utility). |

### Layer 2 — Where

*On which machine, in which folder, on which branch, writing where?*

| Item | Facing | Mechanism | Imp. | Risk | Default / derivation |
|---|---|---|---|---|---|
| [Machine / host](GLOSSARY.md#machine) | user | 3 settings | 4 | 4 | Codephrase can force it (GO KAPOCS -> laptop). |
| [Target surface](GLOSSARY.md#surface) | user | 3 settings | 4 | 2 | the user picks |
| [Local vs cloud session](GLOSSARY.md#cloud) | user | 3 settings | 4 | 3 | the user picks |
| [Remote control / phone session](GLOSSARY.md#remote) | user | 3 settings | 3 | 3 | the user picks |
| [Work point](GLOSSARY.md#workpoint) | derived | 3 settings | 5 | 5 | From harness role + codephrase/Prefilter anchors: Dev -> new worktree of main; Job -> repo + job folder; Personal -> Personal root. |
| [Work root](GLOSSARY.md#work-root) | derived | 3 settings | 5 | 5 | Harness role personal -> Personal root; Prefilter independent -> no repo context. |
| [Repo](GLOSSARY.md#repo) | derived | 3 settings | 5 | 5 | From codephrase / Prefilter anchors; a backup or copy path is refused, never chosen. |
| [Fence](GLOSSARY.md#fence) | derived | 4 hook/script | 5 | 5 | writable = the work point folder (+ temp); deny = git push to main/--force, Backup\code, Edit(.claude/**) for night roles. |
| [Worktree](GLOSSARY.md#worktree) | derived | 3 settings | 4 | 3 | On when: harness role dev / devline / night writer, or another writer is active on the same files, or the task edits and runs unattended. Off for questions, reviews, Ops and Job. |
| [Branch](GLOSSARY.md#branch) | derived | 3 settings | 4 | 4 | Worktree on -> wt/<name> from main; off -> the current branch, push denied to main. |
| [Working directory / folder](GLOSSARY.md#cwd) | derived | 3 settings | 4 | 3 | Repo root, worktree root, or a job folder by harness role. |
| [Devline / work line](GLOSSARY.md#devline) | derived | 4 hook/script | 4 | 3 | New devline -> worktree wt/<codename> from main, its own session, merge checklist. |
| [Additional directories](GLOSSARY.md#add-dir) | derived | 3 settings | 3 | 2 | role job -> the chosen jobs\<job>; side session -> the notes folder. |
| [Environment](GLOSSARY.md#environment) | derived | 3 settings | 3 | 3 | From machine + work root (toolchain paths); per-role env from the driver economy profiles. |
| [Work point file](GLOSSARY.md#workpoint-file) | derived | 4 hook/script | 2 | 1 | Written once from the line's first accepted launch pack. |
| [Backup copy guard](GLOSSARY.md#backup) | locked | 4 hook/script | 3 | 5 | Always on. |

### Layer 3 — How free

*What may it do unasked, when must it stop, what is never allowed?*

| Item | Facing | Mechanism | Imp. | Risk | Default / derivation |
|---|---|---|---|---|---|
| [Permissions](GLOSSARY.md#permissions) | user | 3 settings | 5 | 5 | the user picks |
| [Permission mode](GLOSSARY.md#perm-mode) | user | 3 settings | 5 | 5 | Default from harness role: night review -> plan; night writer/driver -> auto + --permission-prompts none; dev/job/remote -> default; CI -> dontAsk. |
| [Delete / irreversible actions](GLOSSARY.md#delete) | user | 3 settings | 4 | 5 | Default ask; unattended -> deny. |
| [Dependencies / install](GLOSSARY.md#install) | user | 1 prompt | 3 | 3 | Default off (rule.nodeps); research spikes may allow. |
| [Scope](GLOSSARY.md#scope) | derived | 1 prompt | 5 | 4 | fix -> rule.scope + rule.minimal; refactor -> rule.style (not minimal); unattended -> scope + fence writable = the worktree. |
| [Permission rules](GLOSSARY.md#perm-rules) | derived | 3 settings | 5 | 5 | From Kokpit perm switches: perm.read off-edit -> deny Edit/Write; no perm.push -> deny git push*; perm.ask -> ask Remove-Item/rm/git push; always deny --force, reset --hard, Backup\code writes. |
| [Stops](GLOSSARY.md#stops) | derived | 1 prompt | 5 | 4 | Always: stuck twice -> stop and report. Unattended: + deadline + sentinel + budget cap + andon. Plan task: stop after the plan. |
| [Auto mode](GLOSSARY.md#auto-mode) | derived | 3 settings | 4 | 4 | Unattended writer -> auto; attended -> default. |
| [Approval / ask-first](GLOSSARY.md#approval) | derived | 1 prompt | 4 | 4 | Attended + any of delete/push/install -> on (ask rules); unattended -> replaced by deny rules (nobody to ask). |
| [Plan mode](GLOSSARY.md#plan-mode) | derived | 3 settings | 4 | 1 | task plan / review / question + perm.read -> plan mode; meth.approve -> plan mode. |
| [Andon](GLOSSARY.md#andon) | derived | 4 hook/script | 3 | 4 | Unattended or remote -> vrg-link on. |
| [Sandbox](GLOSSARY.md#sandbox) | derived | 3 settings | 3 | 4 | Unattended + shell + platform supports it -> on; else fence + karantén. |
| [Containment](GLOSSARY.md#containment) | derived | 4 hook/script | 3 | 4 | Required for bypassPermissions or untrusted code; offered for risk = high. |
| [Client data / privacy](GLOSSARY.md#privacy) | locked | 1 prompt | 5 | 5 | harness role job or a jobs\ path in the work point -> on and locked; connectors that send data out -> off. |
| [Secrets](GLOSSARY.md#secrets) | locked | 3 settings | 5 | 5 | Always on; the panel shows it, never offers to turn it off. |

### Layer 4 — What it knows

*Where does it start reading, what rules and memory load, what is attached?*

| Item | Facing | Mechanism | Imp. | Risk | Default / derivation |
|---|---|---|---|---|---|
| [Attachments](GLOSSARY.md#attachments) | user | 1 prompt | 4 | 2 | the user picks |
| [Memory](GLOSSARY.md#memory) | user | 2 memory | 4 | 3 | On by default; off for independent / Personal sessions that must not learn VRG habits. |
| [Context](GLOSSARY.md#context) | derived | 1 prompt | 5 | 3 | the user picks |
| [Prefilter verdict](GLOSSARY.md#prefilter) | derived | 4 hook/script | 4 | 2 | the user picks |
| [Context start](GLOSSARY.md#ctx-start) | derived | 1 prompt | 4 | 2 | Előszűrő verdict context -> ctx.stack + GO file + ctx.rules; independent -> ctx.none; continuation words -> ctx.prev; attachments -> ctx.files. |
| [CLAUDE.md / AGENTS.md](GLOSSARY.md#claude-md) | derived | 2 memory | 5 | 3 | Chosen by cwd; the panel shows which apply (Útvonal station). |
| [Data fence](GLOSSARY.md#prompt-injection) | derived | 1 prompt | 4 | 4 | perm.web on, a link or pasted text attached, or a connector reading mail -> on. |
| [Retrieval / knowledge graph](GLOSSARY.md#retrieval) | derived | 1 prompt | 4 | 1 | Verdict context + local machine -> on; cloud -> off (not built). |
| [Compaction](GLOSSARY.md#compaction) | derived | 3 settings | 3 | 3 | Long or unattended -> must-hold rules go to CLAUDE.md / system prompt, not the prompt; add Compact Instructions; drivers: fresh session per part instead. |
| [Context economy](GLOSSARY.md#token-budget) | derived | 1 prompt | 3 | 2 | Always a light version; strong version when budget small or run unattended. |
| [System prompt](GLOSSARY.md#system-prompt) | advanced | 3 settings | 4 | 3 | Headless driver -> role header could move here (never compacted). |
| [Source of truth](GLOSSARY.md#ssot) | advanced | 1 prompt | 3 | 3 | the user picks |
| [Rules files](GLOSSARY.md#rules-dir) | advanced | 2 memory | 3 | 2 | the user picks |
| [Resume / continue](GLOSSARY.md#resume) | advanced | 3 settings | 2 | 2 | the user picks |
| [Instructions](GLOSSARY.md#instructions) | info | 1 prompt | 5 | 3 | readout only |

### Layer 5 — What it can use

*Which tools, servers, skills, agents and guards are on?*

| Item | Facing | Mechanism | Imp. | Risk | Default / derivation |
|---|---|---|---|---|---|
| [Web access](GLOSSARY.md#web) | user | 1 prompt | 3 | 3 | task research -> on; privacy on -> on only without client data in queries. |
| [Subagent](GLOSSARY.md#subagent) | user | 1 prompt | 3 | 2 | Broad research or review -> agents.search / agents.review; small question -> agents.solo. |
| [Hooks](GLOSSARY.md#hooks) | derived | 4 hook/script | 5 | 4 | Fence on -> PreToolUse fence hook; unattended -> Stop hook checks sentinel; VRG repo -> Prefilter + Stack hooks. |
| [Tools](GLOSSARY.md#tools) | derived | 3 settings | 4 | 4 | perm.read -> no Edit/Write/NotebookEdit; no perm.web -> no WebSearch/WebFetch; agents.solo -> no Agent. |
| [Blocks](GLOSSARY.md#blocks) | derived | 4 hook/script | 4 | 4 | Locked blocks always on; others on by default, off per pack only with a reason. |
| [MCP servers](GLOSSARY.md#mcp) | derived | 3 settings | 4 | 3 | Task domain: parts / stock -> vrg-daniella; repo questions -> vrg-stack; else only what .mcp.json loads. |
| [Skills](GLOSSARY.md#skills) | derived | 2 memory | 4 | 2 | Task keyword -> skill: parts/stock -> daniella; Dev Night/devline -> dev-night or torony. |
| [Connectors](GLOSSARY.md#connectors) | derived | 3 settings | 3 | 4 | privacy on -> off unless named; task names a service -> that one on; datafence on whenever one reads mail or docs. |
| [Mods](GLOSSARY.md#mods) | derived | 4 hook/script | 4 | 3 | Profile from harness role (founder-local, night, …); vrg-link on for unattended or remote. |
| [Agent](GLOSSARY.md#agent-def) | derived | 3 settings | 3 | 2 | harness role job -> charlotte; control-room session -> bernard; otherwise none. |
| [Agent tier](GLOSSARY.md#worker-tier) | derived | 2 memory | 2 | 2 | From the agent picked. |
| [Status line / band](GLOSSARY.md#statusline) | derived | 4 hook/script | 2 | 1 | From the terminal type (colour, band). |
| [Plugins](GLOSSARY.md#plugins) | advanced | 3 settings | 3 | 3 | the user picks |
| [Browser and computer control](GLOSSARY.md#browser) | advanced | 3 settings | 2 | 4 | UI change + verification on -> built-in browser on localhost. |
| [Fork](GLOSSARY.md#fork) | advanced | 3 settings | 2 | 1 | Short conversation + task leans on it -> fork; otherwise fresh. |

### Layer 6 — How hard and how long

*Which model, how much thinking, how much money and time, how parallel, attended or not?*

| Item | Facing | Mechanism | Imp. | Risk | Default / derivation |
|---|---|---|---|---|---|
| [Driver run](GLOSSARY.md#driver) | user | 4 hook/script | 4 | 4 | the user picks |
| [Parallelism](GLOSSARY.md#parallel) | user | 1 prompt | 3 | 3 | Two writers on overlapping files -> separate worktrees, else refuse. |
| [Side session](GLOSSARY.md#side-session) | user | 3 settings | 3 | 2 | Unrelated work found mid-task -> propose one. |
| [Model](GLOSSARY.md#model) | derived | 3 settings | 5 | 2 | Előszűrő suggestion by default (question -> haiku/sonnet; build/review -> opus); the user overrides. |
| [Budget](GLOSSARY.md#budget) | derived | 1 prompt | 4 | 3 | Attended -> soft text; unattended -> hard cap from the role profile (quality 9 $, small 5 $). |
| [Effort level / thinking depth](GLOSSARY.md#effort) | derived | 3 settings | 4 | 2 | Task: question -> low; fix/feature -> medium-high; review/security -> high-max; max -> G3. |
| [Budget class](GLOSSARY.md#budget-class) | derived | 2 memory | 3 | 3 | From model + effort + agents: opus/fable + max, workflows > 5 agents, agent teams, all-night runs -> G3; tier jump or worker web use -> G2; else G1/G0. |
| [Deadline / timebox](GLOSSARY.md#timebox) | derived | 4 hook/script | 3 | 2 | Night -> 07:00 with a closing run; attended -> none. |
| [Headless / print mode](GLOSSARY.md#headless) | derived | 4 hook/script | 3 | 3 | Surface = night queue / driver -> headless, perm auto or dontAsk, --permission-prompts none, sentinel, caps. |
| [Sentinel / done marker](GLOSSARY.md#sentinel) | derived | 4 hook/script | 3 | 3 | headless / driver -> required, id from the part. |
| [Flight rules](GLOSSARY.md#flight-rules) | derived | 4 hook/script | 3 | 3 | Unattended -> cost and refusal rules on with the role's thresholds. |
| [Background work](GLOSSARY.md#background) | derived | 1 prompt | 2 | 1 | perm.run on -> background for anything over 2 minutes. |
| [Notifications](GLOSSARY.md#notifications) | derived | 4 hook/script | 2 | 1 | Unattended or remote -> on (silent at night unless blocked). |
| [Account / usage window](GLOSSARY.md#account) | advanced | 3 settings | 3 | 2 | the user picks |
| [Workflows](GLOSSARY.md#workflows) | advanced | 3 settings | 3 | 3 | the user picks |
| [Agent team / teammates](GLOSSARY.md#agent-team) | advanced | 3 settings | 2 | 3 | the user picks |
| [Programme](GLOSSARY.md#programme) | advanced | 4 hook/script | 2 | 3 | the user picks |
| [Scheduled tasks / loops](GLOSSARY.md#schedule) | advanced | 3 settings | 2 | 3 | the user picks |
| [Advisor model](GLOSSARY.md#advisor) | advanced | 3 settings | 2 | 1 | the user picks |
| [Fast mode](GLOSSARY.md#fast-mode) | advanced | 3 settings | 1 | 1 | the user picks |

### Layer 7 — How it works and checks

*Which method, which hard rules and soft guidelines, how is it verified?*

| Item | Facing | Mechanism | Imp. | Risk | Default / derivation |
|---|---|---|---|---|---|
| [Constraints / hard rules](GLOSSARY.md#constraints) | user | 1 prompt | 4 | 4 | Task and role preload them (fix -> rule.tests; job -> rule.hu + rule.privacy). |
| [Guidelines](GLOSSARY.md#guidelines) | user | 1 prompt | 3 | 1 | Research 2: the learned preference profile fills these first. |
| [Verification](GLOSSARY.md#verification) | derived | 1 prompt | 5 | 3 | Edits + perm.run -> check.tests + check.unverified; UI change -> check.browser; unattended -> + adversary + baseline. |
| [Method](GLOSSARY.md#method) | derived | 1 prompt | 4 | 2 | fix -> root + tdd; feature -> plan + steps; plan -> options + approve; unattended -> auto + assume (no asking possible). |
| [Independent reviewer / red team](GLOSSARY.md#reviewer) | derived | 1 prompt | 4 | 1 | review task, unattended run or risk >= high -> on. |
| [Checkpoints / milestones](GLOSSARY.md#checkpoint) | derived | 1 prompt | 3 | 2 | Attended long task -> milestones on; remote -> on. |
| [Anti-sycophancy](GLOSSARY.md#noyes) | derived | 1 prompt | 3 | 1 | review / plan / reviewer role -> on. |

### Layer 8 — What comes back

*What form, which language, what report and hand-off, what happens to the changes?*

| Item | Facing | Mechanism | Imp. | Risk | Default / derivation |
|---|---|---|---|---|---|
| [Push](GLOSSARY.md#push) | user | 3 settings | 4 | 5 | Default off; on only to the worktree's own branch; --force always denied. |
| [Commit](GLOSSARY.md#commit) | user | 1 prompt | 4 | 3 | Worktree -> commit on; main checkout question -> off. |
| [Output form](GLOSSARY.md#output-form) | user | 1 prompt | 4 | 1 | Surface phone -> short; review -> bullets by severity; research -> table + report. |
| [Changes](GLOSSARY.md#changes) | derived | 1 prompt | 4 | 4 | Edits on -> change list at the end; worktree -> merge checklist. |
| [Handoff](GLOSSARY.md#handoff) | derived | 1 prompt | 4 | 2 | Cloud session or work that continues elsewhere -> hand-over prompt; unattended -> handoff note + decisions list. |
| [Pull request / merge](GLOSSARY.md#pr) | derived | 3 settings | 3 | 3 | Worktree + push allowed -> offer a PR; never merge without the user. |
| [Report](GLOSSARY.md#report) | derived | 1 prompt | 3 | 1 | Research / unattended -> report file; question -> none. |
| [Language](GLOSSARY.md#language) | derived | 1 prompt | 3 | 1 | Learned from the user's prompt language (Research 2); job -> Hungarian. |
| [Artifact / published page](GLOSSARY.md#artifact) | advanced | 1 prompt | 2 | 3 | Any one-shot page -> Archive entry (house rule). |
| [Output style](GLOSSARY.md#output-style) | advanced | 3 settings | 2 | 1 | the user picks |

### Layer 9 — Fine tuning

*Structure, placement, techniques, powerwords, own lines, follow-up prompts.*

| Item | Facing | Mechanism | Imp. | Risk | Default / derivation |
|---|---|---|---|---|---|
| [Custom line](GLOSSARY.md#custom-line) | user | 1 prompt | 2 | 1 | the user picks |
| [Instruction strength](GLOSSARY.md#imperative-strength) | derived | 1 prompt | 3 | 2 | Rules section = hard; guidelines = soft; derived from which section a line sits in. |
| [Prompt structure](GLOSSARY.md#structure) | derived | 1 prompt | 3 | 1 | Short -> plain; many sections -> headings; attachments and data -> XML. |
| [Placement](GLOSSARY.md#placement) | derived | 1 prompt | 3 | 1 | Automatic from the section. |
| [Powerword](GLOSSARY.md#powerword) | advanced | 1 prompt | 3 | 2 | the user picks |
| [Examples](GLOSSARY.md#examples) | advanced | 1 prompt | 3 | 1 | the user picks |
| [Commander's intent](GLOSSARY.md#intent-commander) | advanced | 1 prompt | 3 | 1 | the user picks |
| [Brevity codes](GLOSSARY.md#brevity-code) | advanced | 2 memory | 2 | 2 | the user picks |
| [Restate / goal-first / BLUF](GLOSSARY.md#restate) | advanced | 1 prompt | 2 | 1 | the user picks |
| [Thinking triggers](GLOSSARY.md#thinking-words) | advanced | 1 prompt | 2 | 1 | the user picks |
| [Prompt sequence](GLOSSARY.md#sequence) | advanced | 3 settings | 2 | 1 | the user picks |

## 3. User-facing vs derived, at a glance

| Facing | Count | Items |
|---|---|---|
| **user** | 30 | [Permission mode](GLOSSARY.md#perm-mode), [Permissions](GLOSSARY.md#permissions), [Operating role](GLOSSARY.md#harness-role), [Goal](GLOSSARY.md#goal), [Success criteria / definition of done](GLOSSARY.md#success), [Task type / intent](GLOSSARY.md#task-type), [Delete / irreversible actions](GLOSSARY.md#delete), [Push](GLOSSARY.md#push), [Constraints / hard rules](GLOSSARY.md#constraints), [Machine / host](GLOSSARY.md#machine), [Commit](GLOSSARY.md#commit), [Attachments](GLOSSARY.md#attachments), [Preset / template](GLOSSARY.md#preset), [Driver run](GLOSSARY.md#driver), [Local vs cloud session](GLOSSARY.md#cloud), [Memory](GLOSSARY.md#memory), [Orchestrator](GLOSSARY.md#orchestrator), [Codephrase](GLOSSARY.md#codephrase), [Role / persona](GLOSSARY.md#role), [Target surface](GLOSSARY.md#surface), [Thread](GLOSSARY.md#thread), [Output form](GLOSSARY.md#output-form), [Parallelism](GLOSSARY.md#parallel), [Web access](GLOSSARY.md#web), [Dependencies / install](GLOSSARY.md#install), [Remote control / phone session](GLOSSARY.md#remote), [Subagent](GLOSSARY.md#subagent), [Side session](GLOSSARY.md#side-session), [Guidelines](GLOSSARY.md#guidelines), [Custom line](GLOSSARY.md#custom-line) |
| **advanced** | 24 | [Priorities / trade-offs](GLOSSARY.md#tradeoff), [System prompt](GLOSSARY.md#system-prompt), [Source of truth](GLOSSARY.md#ssot), [Powerword](GLOSSARY.md#powerword), [Plugins](GLOSSARY.md#plugins), [Workflows](GLOSSARY.md#workflows), [Account / usage window](GLOSSARY.md#account), [Browser and computer control](GLOSSARY.md#browser), [Rules files](GLOSSARY.md#rules-dir), [Commander's intent](GLOSSARY.md#intent-commander), [Examples](GLOSSARY.md#examples), [Artifact / published page](GLOSSARY.md#artifact), [Agent team / teammates](GLOSSARY.md#agent-team), [Programme](GLOSSARY.md#programme), [Scheduled tasks / loops](GLOSSARY.md#schedule), [Brevity codes](GLOSSARY.md#brevity-code), [Resume / continue](GLOSSARY.md#resume), [Fork](GLOSSARY.md#fork), [Prompt sequence](GLOSSARY.md#sequence), [Restate / goal-first / BLUF](GLOSSARY.md#restate), [Thinking triggers](GLOSSARY.md#thinking-words), [Advisor model](GLOSSARY.md#advisor), [Output style](GLOSSARY.md#output-style), [Fast mode](GLOSSARY.md#fast-mode) |
| **derived** | 62 | [Work point](GLOSSARY.md#workpoint), [Scope](GLOSSARY.md#scope), [Fence](GLOSSARY.md#fence), [Permission rules](GLOSSARY.md#perm-rules), [Repo](GLOSSARY.md#repo), [Work root](GLOSSARY.md#work-root), [Stops](GLOSSARY.md#stops), [Context](GLOSSARY.md#context), [Verification](GLOSSARY.md#verification), [Hooks](GLOSSARY.md#hooks), [Model](GLOSSARY.md#model), [Approval / ask-first](GLOSSARY.md#approval), [Auto mode](GLOSSARY.md#auto-mode), [Changes](GLOSSARY.md#changes), [Prefilter verdict](GLOSSARY.md#prefilter), [CLAUDE.md / AGENTS.md](GLOSSARY.md#claude-md), [Blocks](GLOSSARY.md#blocks), [Branch](GLOSSARY.md#branch), [Tools](GLOSSARY.md#tools), [Budget](GLOSSARY.md#budget), [Working directory / folder](GLOSSARY.md#cwd), [Worktree](GLOSSARY.md#worktree), [Context start](GLOSSARY.md#ctx-start), [Data fence](GLOSSARY.md#prompt-injection), [Devline / work line](GLOSSARY.md#devline), [MCP servers](GLOSSARY.md#mcp), [Utility function](GLOSSARY.md#utility), [Effort level / thinking depth](GLOSSARY.md#effort), [Handoff](GLOSSARY.md#handoff), [Method](GLOSSARY.md#method), [Skills](GLOSSARY.md#skills), [Mods](GLOSSARY.md#mods), [Independent reviewer / red team](GLOSSARY.md#reviewer), [Plan mode](GLOSSARY.md#plan-mode), [Retrieval / knowledge graph](GLOSSARY.md#retrieval), [Connectors](GLOSSARY.md#connectors), [Andon](GLOSSARY.md#andon), [Containment](GLOSSARY.md#containment), [Sandbox](GLOSSARY.md#sandbox), [Budget class](GLOSSARY.md#budget-class), [Compaction](GLOSSARY.md#compaction), [Pull request / merge](GLOSSARY.md#pr), [Context economy](GLOSSARY.md#token-budget), [Environment](GLOSSARY.md#environment), [Flight rules](GLOSSARY.md#flight-rules), [Headless / print mode](GLOSSARY.md#headless), [Sentinel / done marker](GLOSSARY.md#sentinel), [Additional directories](GLOSSARY.md#add-dir), [Agent](GLOSSARY.md#agent-def), [Checkpoints / milestones](GLOSSARY.md#checkpoint), [Deadline / timebox](GLOSSARY.md#timebox), [Instruction strength](GLOSSARY.md#imperative-strength), [Report](GLOSSARY.md#report), [Anti-sycophancy](GLOSSARY.md#noyes), [Language](GLOSSARY.md#language), [Prompt structure](GLOSSARY.md#structure), [Placement](GLOSSARY.md#placement), [Agent tier](GLOSSARY.md#worker-tier), [Background work](GLOSSARY.md#background), [Notifications](GLOSSARY.md#notifications), [Status line / band](GLOSSARY.md#statusline), [Work point file](GLOSSARY.md#workpoint-file) |
| **locked** | 3 | [Client data / privacy](GLOSSARY.md#privacy), [Secrets](GLOSSARY.md#secrets), [Backup copy guard](GLOSSARY.md#backup) |
| **info** | 24 | [Session](GLOSSARY.md#session), [Instructions](GLOSSARY.md#instructions), [Harness / prompt harness](GLOSSARY.md#harness), [Launch pack](GLOSSARY.md#launch-pack), [Preference profile](GLOSSARY.md#preferences), [Instrumental goal](GLOSSARY.md#instrumental-goal), [Slash commands](GLOSSARY.md#slash-commands), [Switch](GLOSSARY.md#switch), [Context engineering](GLOSSARY.md#context-eng), [Settings layers / precedence](GLOSSARY.md#settings-layers), [Transcript](GLOSSARY.md#transcript), [Conflicts](GLOSSARY.md#conflicts), [Managed settings / policy](GLOSSARY.md#managed), [Agentic loop](GLOSSARY.md#loop), [Cost and telemetry](GLOSSARY.md#telemetry), [Evals / measured packs](GLOSSARY.md#evals), [Run record and verdict](GLOSSARY.md#run-record), [Turn](GLOSSARY.md#turn), [Folder trust](GLOSSARY.md#trust), [Protected paths](GLOSSARY.md#protected-paths), [Divergence signals and refusals](GLOSSARY.md#signals), [Git status snapshot](GLOSSARY.md#git-snapshot), [Prompt caching](GLOSSARY.md#cache), [Prefill](GLOSSARY.md#prefill) |

## 4. Derivation rules

Each rule fires from an earlier choice and presets later items. Later layers never change earlier ones; the user can override any derived value, except locked ones. Where two rules disagree, the stricter value wins (deny over ask over allow; plan over default over auto).

### 4.1 From the operating role (layer 1 → layers 2–8)

| Rule | When | Then |
|---|---|---|
| R1-master | harness role = Master | **Work point** = any root; main checkout by default<br>**Permission mode** = default<br>**Permission rules** = ask before delete / push / move; deny --force, reset --hard, Backup\code writes<br>**Worktree** = off<br>**Preset / template** = p.term.master<br>**Approval / ask-first** = on<br>**Mods** = founder-local profile |
| R1-dev | harness role = Dev (one line of development) | **Worktree** = on: .claude/worktrees/<name>, branch wt/<name> from main<br>**Permission mode** = default (acceptEdits if the user prefers fewer prompts)<br>**Commit** = on<br>**Push** = own branch only, never main, never --force<br>**Verification** = check.tests + check.unverified<br>**Preset / template** = p.term.dev<br>**Pull request / merge** = offer at the end |
| R1-job | harness role = Job (client work) | **Working directory / folder** = repo, + add-dir jobs\<job><br>**Agent** = charlotte<br>**Client data / privacy** = on, locked<br>**Language** = Hungarian<br>**Connectors** = off unless named<br>**Web access** = on, no client data in queries<br>**Worktree** = off<br>**Preset / template** = p.term.job |
| R1-remote | harness role = Remote (phone) | **Permission mode** = default<br>**Permission rules** = ask before Remove-Item / rm / git push<br>**Output form** = short (length 1)<br>**Checkpoints / milestones** = on<br>**Notifications** = on<br>**Preset / template** = p.term.remote |
| R1-night | harness role = Night reviewer (read-only) | **Permission mode** = plan<br>**Permission rules** = deny Edit, Write, NotebookEdit, git commit*, git push*, Remove-Item, rm<br>**Method** = meth.auto (nobody to ask)<br>**Independent reviewer / red team** = on (check.adversary + agents.review)<br>**Output form** = bullets by severity + decisions list<br>**Preset / template** = p.term.night |
| R1-nightwriter | harness role = Night writer / driver part (unattended, edits) | **Headless / print mode** = claude -p<br>**Permission mode** = auto + --permission-prompts none<br>**Worktree** = on, one per role<br>**Fence** = writable = the role worktree + temp; deny push to main, --force, Edit(.claude/**)<br>**Sentinel / done marker** = required<br>**Stops** = stuck twice, deadline, STOP file, budget cap<br>**Budget** = --max-budget-usd from the economy profile<br>**Andon** = vrg-link on<br>**Handoff** = report + decisions (NGT-Q rows) |
| R1-ops | harness role = Ops (drives, backup, health) | **Permission mode** = default<br>**Permission rules** = ask before Remove-Item / rm / Move-Item / mv / robocopy<br>**Task type / intent** = question (commands first, Claude on request)<br>**Worktree** = off<br>**Preset / template** = p.term.ops |
| R1-personal | harness role = Personal | **Work root** = Personal root<br>**Context start** = ctx.none (no VRG context)<br>**Permission rules** = deny edits under the VRG work root<br>**Memory** = no VRG memory<br>**Preset / template** = p.term.personal |
| R1-tower | harness role = Tower (orchestrator) | **Working directory / folder** = main checkout<br>**Permission mode** = default<br>**Parallelism** = starts devline sessions, one worktree each<br>**Changes** = no code edits itself; merges by checklist<br>**Skills** = dev-night or torony<br>**Budget class** = G3 for the night as a whole |

### 4.2 From the task type (layer 1 → layers 3–8)

| Rule | When | Then |
|---|---|---|
| R2-question | task = question / explain | **Permissions** = perm.read<br>**Permission mode** = plan (or default with no edits)<br>**Output form** = short<br>**Model** = haiku / sonnet (Előszűrő)<br>**Effort level / thinking depth** = low<br>**Worktree** = off<br>**Commit** = off |
| R2-fix | task = fix | **Scope** = rule.scope + rule.minimal<br>**Method** = meth.root + meth.tdd<br>**Verification** = check.tests + check.unverified<br>**Output form** = out.diff<br>**Effort level / thinking depth** = medium-high |
| R2-feature | task = feature | **Method** = meth.plan + meth.steps<br>**Verification** = check.tests + check.add + check.self<br>**Handoff** = hand.summary + hand.next + hand.log<br>**Guidelines** = guide.reuse<br>**Worktree** = on when another writer is active |
| R2-refactor | task = refactor | **Scope** = rule.style (not rule.minimal: soft conflict)<br>**Method** = meth.plan + meth.steps<br>**Verification** = check.tests after every step |
| R2-review | task = review | **Permissions** = perm.read<br>**Permission mode** = plan<br>**Role / persona** = role.reviewer<br>**Independent reviewer / red team** = agents.review<br>**Output form** = bullets by severity<br>**Anti-sycophancy** = on |
| R2-research | task = research | **Web access** = on<br>**Data fence** = on<br>**Method** = meth.options<br>**Output form** = table + report file<br>**Handoff** = hand.decisions |
| R2-plan | task = plan | **Permission mode** = plan<br>**Method** = meth.options + meth.plan + meth.approve<br>**Role / persona** = role.architect<br>**Commit** = off |

### 4.3 Cross-cutting rules

| Rule | When | Then |
|---|---|---|
| R3-prefilter | Előszűrő verdict = context | **Context start** = ctx.stack + the matching GO file + ctx.rules<br>**Retrieval / knowledge graph** = on (local only)<br>**Model** = its suggestion |
| R3-independent | Előszűrő verdict = independent | **Context start** = ctx.none<br>**Work root** = no repo context<br>**Memory** = no VRG memory |
| R4-surface-phone | surface = phone / remote | **Output form** = short<br>**Approval / ask-first** = on for delete / push<br>**Notifications** = on |
| R4-surface-web | surface = browser claude.ai | **Attachments** = no local paths, agents or skills; upload notes instead<br>**Hooks** = none apply<br>**MCP servers** = connectors only |
| R5-unattended | nobody will answer (night, driver, headless) | **Permission mode** = auto or dontAsk<br>**Approval / ask-first** = replaced by deny rules<br>**Stops** = stuck twice + deadline + budget + sentinel<br>**Fence** = on<br>**Andon** = on<br>**Worktree** = on for writers<br>**Flight rules** = on<br>**Notifications** = on, silent unless blocked<br>**Compaction** = fresh session per part instead<br>**Method** = meth.auto + meth.assume (write assumptions down) |
| R6-consistency | a text switch and an enforced setting disagree | **Conflicts** = enforced wins; the panel shows the text switch struck through (perm.edit text in plan mode; perm.push text with git push denied) |
| R7-workpoint | work point chosen | **Branch** = from the worktree or the current branch<br>**Working directory / folder** = its folder<br>**Fence** = writable = its folder + temp<br>**Backup copy guard** = a Backup\code path is refused, never chosen |
| R8-privacy | privacy on (job folder, client file attached) | **Connectors** = off<br>**Web access** = queries without client data<br>**Report** = localPath only, no published copy<br>**Artifact / published page** = not published |
| R9-budgetclass | model / effort / agents chosen | **Budget class** = opus/fable + max, workflows > 5 agents, agent teams, all-night -> G3; tier jump or worker web use -> G2; else G1 / G0 |
| R10-parallel | two writers could touch the same files | **Worktree** = one per writer, or refuse the second<br>**Side session** = use_worktree true |
| R11-untrusted | web on, links or pasted text attached, or a connector reads mail/docs | **Data fence** = tech.datafence on<br>**Permission mode** = not bypassPermissions; containment if code from outside runs |
| R12-cloud | surface = cloud session | **Retrieval / knowledge graph** = off (Stack not built)<br>**Handoff** = end with a copy-paste prompt for the H: session<br>**Machine / host** = no H: paths in the prompt |
| R13-long | long attended session (many turns) | **Compaction** = must-hold rules in CLAUDE.md or system prompt, Compact Instructions<br>**Context economy** = strong<br>**Handoff** = note at the end |
| R14-commit | commit on + worktree | **Pull request / merge** = offer at the end<br>**Push** = own branch only<br>**Changes** = merge checklist |
| R15-secrets | always | **Secrets** = on, locked<br>**Backup copy guard** = guard on, locked<br>**Permission rules** = deny --force push, reset --hard, Backup\code writes (the user's auto-mode list) |

### 4.4 Per-item derivations

The one-line rule of every derived item (also in `terms.json` → `derive`).

| Item | Layer | Rule |
|---|---|---|
| [Utility function](GLOSSARY.md#utility) | 1 | Write it as one priority line assembled from goal + success + budget + guideline set; the role supplies the default order (reviewer: correctness first; sketch: speed first). |
| [Work point](GLOSSARY.md#workpoint) | 2 | From harness role + codephrase/Prefilter anchors: Dev -> new worktree of main; Job -> repo + job folder; Personal -> Personal root. |
| [Environment](GLOSSARY.md#environment) | 2 | From machine + work root (toolchain paths); per-role env from the driver economy profiles. |
| [Work root](GLOSSARY.md#work-root) | 2 | Harness role personal -> Personal root; Prefilter independent -> no repo context. |
| [Repo](GLOSSARY.md#repo) | 2 | From codephrase / Prefilter anchors; a backup or copy path is refused, never chosen. |
| [Worktree](GLOSSARY.md#worktree) | 2 | On when: harness role dev / devline / night writer, or another writer is active on the same files, or the task edits and runs unattended. Off for questions, reviews, Ops and Job. |
| [Branch](GLOSSARY.md#branch) | 2 | Worktree on -> wt/<name> from main; off -> the current branch, push denied to main. |
| [Working directory / folder](GLOSSARY.md#cwd) | 2 | Repo root, worktree root, or a job folder by harness role. |
| [Additional directories](GLOSSARY.md#add-dir) | 2 | role job -> the chosen jobs\<job>; side session -> the notes folder. |
| [Fence](GLOSSARY.md#fence) | 2 | writable = the work point folder (+ temp); deny = git push to main/--force, Backup\code, Edit(.claude/**) for night roles. |
| [Work point file](GLOSSARY.md#workpoint-file) | 2 | Written once from the line's first accepted launch pack. |
| [Devline / work line](GLOSSARY.md#devline) | 2 | New devline -> worktree wt/<codename> from main, its own session, merge checklist. |
| [Backup copy guard](GLOSSARY.md#backup) | 2 | Always on. |
| [Scope](GLOSSARY.md#scope) | 3 | fix -> rule.scope + rule.minimal; refactor -> rule.style (not minimal); unattended -> scope + fence writable = the worktree. |
| [Sandbox](GLOSSARY.md#sandbox) | 3 | Unattended + shell + platform supports it -> on; else fence + karantén. |
| [Containment](GLOSSARY.md#containment) | 3 | Required for bypassPermissions or untrusted code; offered for risk = high. |
| [Permission rules](GLOSSARY.md#perm-rules) | 3 | From Kokpit perm switches: perm.read off-edit -> deny Edit/Write; no perm.push -> deny git push*; perm.ask -> ask Remove-Item/rm/git push; always deny --force, reset --hard, Backup\code writes. |
| [Auto mode](GLOSSARY.md#auto-mode) | 3 | Unattended writer -> auto; attended -> default. |
| [Plan mode](GLOSSARY.md#plan-mode) | 3 | task plan / review / question + perm.read -> plan mode; meth.approve -> plan mode. |
| [Approval / ask-first](GLOSSARY.md#approval) | 3 | Attended + any of delete/push/install -> on (ask rules); unattended -> replaced by deny rules (nobody to ask). |
| [Stops](GLOSSARY.md#stops) | 3 | Always: stuck twice -> stop and report. Unattended: + deadline + sentinel + budget cap + andon. Plan task: stop after the plan. |
| [Andon](GLOSSARY.md#andon) | 3 | Unattended or remote -> vrg-link on. |
| [Secrets](GLOSSARY.md#secrets) | 3 | Always on; the panel shows it, never offers to turn it off. |
| [Client data / privacy](GLOSSARY.md#privacy) | 3 | harness role job or a jobs\ path in the work point -> on and locked; connectors that send data out -> off. |
| [Data fence](GLOSSARY.md#prompt-injection) | 4 | perm.web on, a link or pasted text attached, or a connector reading mail -> on. |
| [Context start](GLOSSARY.md#ctx-start) | 4 | Előszűrő verdict context -> ctx.stack + GO file + ctx.rules; independent -> ctx.none; continuation words -> ctx.prev; attachments -> ctx.files. |
| [CLAUDE.md / AGENTS.md](GLOSSARY.md#claude-md) | 4 | Chosen by cwd; the panel shows which apply (Útvonal station). |
| [Compaction](GLOSSARY.md#compaction) | 4 | Long or unattended -> must-hold rules go to CLAUDE.md / system prompt, not the prompt; add Compact Instructions; drivers: fresh session per part instead. |
| [Context economy](GLOSSARY.md#token-budget) | 4 | Always a light version; strong version when budget small or run unattended. |
| [Retrieval / knowledge graph](GLOSSARY.md#retrieval) | 4 | Verdict context + local machine -> on; cloud -> off (not built). |
| [Agent](GLOSSARY.md#agent-def) | 5 | harness role job -> charlotte; control-room session -> bernard; otherwise none. |
| [Agent tier](GLOSSARY.md#worker-tier) | 5 | From the agent picked. |
| [Blocks](GLOSSARY.md#blocks) | 5 | Locked blocks always on; others on by default, off per pack only with a reason. |
| [Tools](GLOSSARY.md#tools) | 5 | perm.read -> no Edit/Write/NotebookEdit; no perm.web -> no WebSearch/WebFetch; agents.solo -> no Agent. |
| [MCP servers](GLOSSARY.md#mcp) | 5 | Task domain: parts / stock -> vrg-daniella; repo questions -> vrg-stack; else only what .mcp.json loads. |
| [Connectors](GLOSSARY.md#connectors) | 5 | privacy on -> off unless named; task names a service -> that one on; datafence on whenever one reads mail or docs. |
| [Skills](GLOSSARY.md#skills) | 5 | Task keyword -> skill: parts/stock -> daniella; Dev Night/devline -> dev-night or torony. |
| [Hooks](GLOSSARY.md#hooks) | 5 | Fence on -> PreToolUse fence hook; unattended -> Stop hook checks sentinel; VRG repo -> Prefilter + Stack hooks. |
| [Mods](GLOSSARY.md#mods) | 5 | Profile from harness role (founder-local, night, …); vrg-link on for unattended or remote. |
| [Status line / band](GLOSSARY.md#statusline) | 5 | From the terminal type (colour, band). |
| [Sentinel / done marker](GLOSSARY.md#sentinel) | 6 | headless / driver -> required, id from the part. |
| [Budget class](GLOSSARY.md#budget-class) | 6 | From model + effort + agents: opus/fable + max, workflows > 5 agents, agent teams, all-night runs -> G3; tier jump or worker web use -> G2; else G1/G0. |
| [Flight rules](GLOSSARY.md#flight-rules) | 6 | Unattended -> cost and refusal rules on with the role's thresholds. |
| [Model](GLOSSARY.md#model) | 6 | Előszűrő suggestion by default (question -> haiku/sonnet; build/review -> opus); the user overrides. |
| [Effort level / thinking depth](GLOSSARY.md#effort) | 6 | Task: question -> low; fix/feature -> medium-high; review/security -> high-max; max -> G3. |
| [Budget](GLOSSARY.md#budget) | 6 | Attended -> soft text; unattended -> hard cap from the role profile (quality 9 $, small 5 $). |
| [Deadline / timebox](GLOSSARY.md#timebox) | 6 | Night -> 07:00 with a closing run; attended -> none. |
| [Background work](GLOSSARY.md#background) | 6 | perm.run on -> background for anything over 2 minutes. |
| [Headless / print mode](GLOSSARY.md#headless) | 6 | Surface = night queue / driver -> headless, perm auto or dontAsk, --permission-prompts none, sentinel, caps. |
| [Notifications](GLOSSARY.md#notifications) | 6 | Unattended or remote -> on (silent at night unless blocked). |
| [Independent reviewer / red team](GLOSSARY.md#reviewer) | 7 | review task, unattended run or risk >= high -> on. |
| [Checkpoints / milestones](GLOSSARY.md#checkpoint) | 7 | Attended long task -> milestones on; remote -> on. |
| [Method](GLOSSARY.md#method) | 7 | fix -> root + tdd; feature -> plan + steps; plan -> options + approve; unattended -> auto + assume (no asking possible). |
| [Verification](GLOSSARY.md#verification) | 7 | Edits + perm.run -> check.tests + check.unverified; UI change -> check.browser; unattended -> + adversary + baseline. |
| [Anti-sycophancy](GLOSSARY.md#noyes) | 7 | review / plan / reviewer role -> on. |
| [Handoff](GLOSSARY.md#handoff) | 8 | Cloud session or work that continues elsewhere -> hand-over prompt; unattended -> handoff note + decisions list. |
| [Report](GLOSSARY.md#report) | 8 | Research / unattended -> report file; question -> none. |
| [Language](GLOSSARY.md#language) | 8 | Learned from the user's prompt language (Research 2); job -> Hungarian. |
| [Changes](GLOSSARY.md#changes) | 8 | Edits on -> change list at the end; worktree -> merge checklist. |
| [Pull request / merge](GLOSSARY.md#pr) | 8 | Worktree + push allowed -> offer a PR; never merge without the user. |
| [Instruction strength](GLOSSARY.md#imperative-strength) | 9 | Rules section = hard; guidelines = soft; derived from which section a line sits in. |
| [Placement](GLOSSARY.md#placement) | 9 | Automatic from the section. |
| [Prompt structure](GLOSSARY.md#structure) | 9 | Short -> plain; many sections -> headings; attachments and data -> XML. |

## 5. Three walk-throughs

**"Night runner" (the Founder picks: role = Night writer, task = feature, the driver spec).** Layer 2: a worktree per role
(`wt/<name>` from main), the fence writable = that worktree + temp. Layer 3: `auto` + `--permission-prompts none`; deny push to
main, `--force`, `reset --hard`, `Edit(.claude/**)`, `Backup\code`; approvals replaced by deny rules; stops = stuck twice,
deadline, STOP file, budget. Layer 4: fresh session per part instead of compaction; the role header as the never-compacted part.
Layer 5: vrg-guard + vrg-link (andon), fence hook. Layer 6: headless `claude -p`, model/effort/cap from `economy.json`'s
profile, sentinel `RUN-DONE <id>`, flight rules, notifications silent unless blocked; budget class G3 for the night. Layer 7:
`meth.auto` + `meth.assume`, tests against the baseline, adversarial check. Layer 8: report + decisions as NGT-Q rows, commit on
the role branch, no push. **Seven of those values were chosen by the user (role, task, spec, deadline, model profile, parts,
budget); everything else is derived.**

**"Quick question" (role = none / Master, task = question).** Layer 3: `perm.read`, plan mode. Layer 4: the Előszűrő verdict
decides context (independent -> `ctx.none`). Layer 6: Haiku or Sonnet, effort low. Layer 8: short answer. Nothing else is
shown.

**"Client job" (role = Job).** Layer 2: repo + `--add-dir jobs\<job>`. Layer 3: privacy locked on. Layer 5: Charlotte as the
agent, connectors off, web on without client data. Layer 8: Hungarian, tables, a report in the job folder (a `localPath`, never a
published copy).

## 6. What the panel emits

One launch: the **dressed prompt** (Kokpit engine, layers 1, 4, 7–9 as text), a **settings file** for `--settings` (layer 3
mode and rules, layer 6 effort, layer 5 MCP and mod options), a **command line** (`--model`, `--permission-mode`,
`--add-dir`, `--worktree`, `-p` and caps when headless), and the **fence file** (`vrg-fence` v1). Together they are a
`vrg-launch` v1 pack, so the panel needs no new format: it fills the one the Vezérlőmező already reads, refuses and measures
(pack revision = sha256 of the configuration).

## 7. What Research 2 may preset

Research 2 learns preference categories from the user's words. Its output should be allowed to act by layer:

| Layers | What a learned preference may do | Examples |
|---|---|---|
| 1–3 (who, where, how free) | **Suggest only**, never apply silently. A wrong habit here costs work or safety. | "You usually open a worktree for 'folytasd' requests"; "your night prompts are reviews". |
| 4–6 (context, capabilities, execution) | **Preset** as derived values, shown with "learned" as the reason. | ctx.stack on for repo prompts; Sonnet for short questions; web on for "nézd meg". |
| 7–9 (method, output, craft) | **Preset freely**; these are the guidelines and output habits the profile exists for. | concise, file:line, tables, Hungarian UI, BLUF, no summary at the end. |
| Locked items | **Never.** | secrets, backup guard, client privacy. |

The best learning signals already exist: the Stack's S layer (every prompt the Founder typed and every slash command), the
transcripts, the memory feedback entries, the Kokpit's "＋ Saját sor" lines (a custom line that keeps coming back is a missing
switch), the guard refusals and denied commands (a rule that is too tight), and the run verdicts (VM-14).

## 8. Open questions for the Founder

*A is recommended.*

| # | Question | A | B | C |
|---|---|---|---|---|
| PB-Q1 | Where does the setup panel live? | **The Vezérlőmező's Mit + Hogyan zones grow into the 9 layers; the Kokpit stays the layer 1/4/7–9 editor** | A new Kokpit level above Pro | A separate page |
| PB-Q2 | The first choice | **Operating role (terminal type) first, then task type** | Task type first, role suggested from it | Preset first |
| PB-Q3 | Kokpit permission switches | **Keep the text, but also emit the matching deny/ask rules (R6)** | Text only, as today | Replace them with the enforced mode |
| PB-Q4 | Derived items | **Shown as readouts with an override and the rule's name** | Hidden unless Pro | Always editable like user items |
| PB-Q5 | Research 2's reach | **As §7: suggest in 1–3, preset in 4–9, never locked** | Suggest everywhere | Preset everywhere except locked |
