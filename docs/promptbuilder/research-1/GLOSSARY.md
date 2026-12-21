# PromptBuilder Research 1 — Glossary

*Research 1 of two for the PromptBuilder (Kokpit, `PromptHarness/`), 2026-12-21. 143 terms in 12 groups. Generated from the same data as `terms.json`; body in English, VRG names in Hungarian.*

Each entry says **what it is**, **what it is used for**, **how much it matters** for prompts and AI workspace setup, **what VRG calls it** today, **who sets it**, and the **setting mechanism** it needs: is prompt text enough, or does it need CLAUDE.md / memory, a setting or flag, or a preconfigured script or hook? Scores and ranks are in [RANKING.md](RANKING.md); the panel order and derivation rules in [SETUP-ORDER.md](SETUP-ORDER.md).

## How to read the mechanism

| Level | Mechanism | What it means for a setup panel |
|---|---|---|
| 0 | none | Not set directly: the harness or the model decides. Shape it through neighbours; observe it. |
| 1 | prompt text | A Kokpit switch can do it today. It is a request: the model usually follows, nothing enforces. |
| 2 | CLAUDE.md / rules / memory / skill | Standing text loaded every session (or on demand). Survives compaction when at the root. Still not enforced. |
| 3 | settings / flag / slash command / app | Enforced by the harness (permission mode, deny rules, model, effort, add-dir, MCP). The panel must write a settings file or a command line. |
| 4 | script / hook / mod / driver | Needs something preconfigured: a hook, a mod, a driver, a launcher script. Deterministic; the model cannot forget it. |

"Who": **user** sets it directly · **derived** should be computed from earlier choices · **system** the harness decides · **admin** managed policy.

## The Founder's seed terms

| Seed word | Entry | Sense used here |
|---|---|---|
| Utility functions | [Utility function (objective function)](#utility) | In decision theory, the function an agent maximises. |
| instrumental goal | [Instrumental goal](#instrumental-goal) | A goal pursued only because it helps reach the terminal goal: read more files, gain a permission, keep running, add a dependency, retry. |
| Threads | [Thread](#thread) | Overloaded word. |
| Context | [Context (context window)](#context) | Everything in the model's window for this turn: system prompt, CLAUDE.md, memory, skill and tool descriptions, the conversation, file reads, tool output. |
| Environment | [Environment (runtime)](#environment) | What the session runs inside: OS, shell, toolchain on PATH, environment variables, Node version, JDK. |
| Instructions | [Instructions](#instructions) | Umbrella for the standing text that tells the model how to behave, by persistence: system prompt (harness), output style, CLAUDE.md / AGENTS.md / rules (project), skills (on demand), the prompt (this turn). |
| Memories | [Memory (auto memory)](#memory) | Facts the agent saves across sessions (user, feedback, project, reference), indexed in MEMORY.md and loaded at start; subagents can have their own memory scope. |
| Tools | [Tools](#tools) | The actions the model can request: Read, Edit, Write, Bash, PowerShell, Grep, WebSearch, WebFetch, Agent, plus every MCP tool. |
| Hooks | [Hooks](#hooks) | Handlers (command, HTTP, MCP tool, prompt, subagent) that run at fixed lifecycle events; they can block, add context or change behaviour deterministically, regardless of what the model decides. |
| Handoffs | [Handoff](#handoff) | What a session leaves so another (or a person) can continue: state, files, traps, next step; between environments, a self-contained copy-paste prompt. |
| Transcripts | [Transcript](#transcript) | The full record of a session (prompts, tool calls, results), kept as JSONL by the harness. |
| Skills | [Skills](#skills) | Folders with a SKILL.md (+ files); the description loads at start, the body when invoked by the user (/name) or chosen by the model. |
| MCPs | [MCP servers](#mcp) | External tool servers the session connects to over the Model Context Protocol; each adds tools (and their descriptions to context). |
| Powerwords | [Powerword](#powerword) | A short word or phrase with an outsized, reliable effect because the model knows its meaning well (YAGNI, BLUF, RED/GREEN, PREMORTEM) or the harness treats it specially (ultrathink). |
| Repo | [Repo (repository)](#repo) | The git repository the session works in, as opposed to a copy or a bare backup. |
| Worktree | [Worktree](#worktree) | A second checkout of the same repo on its own branch, so a session can change files without touching the main checkout. |
| Stops | [Stops (stop conditions)](#stops) | The conditions under which the agent must stop: stuck twice, budget hit, plan needs approval, deadline passed, sentinel written, STOP file, andon pulled, max turns reached. |
| Blocks | [Blocks](#blocks) | Three senses: (1) a tool call the harness refused (deny rule, hook exit 2, classifier); (2) a switchable rule unit of a mod (vrg-guard ps1-ascii, crlf; locked: backup-cd, commit-secrets, fence); (3) the report word BLOCKED when the agent cannot go on without the user. |
| Secrets | [Secrets](#secrets) | Credentials and keys that must never be read into context, printed, committed or sent out. |
| Permissions | [Permissions](#permissions) | The umbrella for what a session may do without asking: read, edit, run, install, delete, commit, push, use the web. |
| Changes | [Changes](#changes) | What the session modified: the diff, its size, where it sits (uncommitted, committed, pushed) and how it is reported. |
| Connectors | [Connectors](#connectors) | Account-level remote MCP servers (Google Drive, Microsoft 365, Cloudflare, …) enabled per session in the app. |
| Harnesses | [Harness / prompt harness](#harness) | Two senses. |
| Roles | [Operating role (terminal type, Tower, devline worker)](#harness-role) | The job a session holds in the system, as opposed to its persona: Master, Dev, Job, Remote, Night, Ops, Personal; Tower (orchestrator); devline worker; night quality / observer role. |

The seed words that are **overloaded** and need a sense picked before they can be a setting: *Thread* (conversation / work line / parallel lane), *Blocks* (refused call / mod rule unit / BLOCKED status), *Harness* (agent harness / prompt harness), *Roles* (persona / operating role), *Context* (window / where to start). *Utility function* and *instrumental goal* are not settings at all: they are lenses, approximated by goal + success + priorities, and fenced by scope, stops and permissions.

## Contents

- [Purpose and intent](#group-purpose) — Goal, Success criteria, Instrumental goal, Utility function, Priorities, Task type, Scope, Commander's intent, Constraints, Guidelines
- [Roles and agents](#group-role) — Role, Operating role, Agent, Subagent, Orchestrator, Agent tier, Agent team, Independent reviewer, Advisor model, Fork
- [Place (the work point)](#group-place) — Work point, Machine, Target surface, Environment, Work root, Repo, Worktree, Branch, Working directory, Additional directories, Fence, Sandbox, Containment, Work point file, Local vs cloud session
- [Autonomy and safety](#group-autonomy) — Permissions, Permission mode, Permission rules, Auto mode, Plan mode, Approval, Protected paths, Stops, Sentinel, Andon, Blocks, Secrets, Client data, Budget class, Flight rules, Managed settings, Settings layers, Folder trust, Data fence
- [Context, instructions and memory](#group-context) — Context, Context engineering, Context start, Instructions, System prompt, CLAUDE.md, Rules files, Memory, Compaction, Context economy, Prompt caching, Attachments, Retrieval, Git status snapshot, Output style, Source of truth
- [Capabilities](#group-capability) — Tools, MCP servers, Connectors, Plugins, Skills, Slash commands, Hooks, Mods, Workflows, Web access, Browser and computer control, Status line
- [Execution and effort](#group-execution) — Model, Effort level, Fast mode, Budget, Deadline, Parallelism, Background work, Headless, Account
- [Sessions, threads and hand-offs](#group-lifecycle) — Session, Thread, Turn, Agentic loop, Devline, Side session, Handoff, Transcript, Resume, Checkpoints, Driver run, Programme, Scheduled tasks, Remote control, Launch pack, Codephrase, Prompt sequence
- [Method, verification and output](#group-output) — Method, Verification, Output form, Report, Artifact, Language
- [Change control](#group-changes) — Changes, Commit, Push, Pull request, Delete, Dependencies, Backup copy guard
- [Prompt craft and powerwords](#group-craft) — Harness, Preset, Switch, Conflicts, Prefilter verdict, Powerword, Brevity codes, Instruction strength, Placement, Prompt structure, Examples, Restate, Thinking triggers, Anti-sycophancy, Custom line, Prefill
- [Observability and learning](#group-observe) — Cost and telemetry, Run record and verdict, Evals, Divergence signals and refusals, Notifications, Preference profile

<a id="group-purpose"></a>
## Purpose and intent

What the work is for and what counts as done.

<a id="goal"></a>
### Goal (terminal goal)

*Also:* objective · outcome · cél

- **What:** The outcome the user actually wants, valued for its own sake: "the wiring editor saves", not "edit save.js".
- **Used for:** Anchors every other choice; lets the agent judge when a step stops serving the work.
- **How much it matters:** The single biggest lever on result quality. A goal stated as an outcome beats a goal stated as an action.
- **In VRG:** Kokpit tech.goal (asks the model to restate goal + success); GO-*.md files state programme goals; vrg-launch title.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 5 · change 5 · risk 3 · Kokpit today: partly (tech.goal)
- **Panel:** layer 1, user
- **Neighbours:** [Success criteria / definition of done](#success) · [Instrumental goal](#instrumental-goal) · [Utility function](#utility) · [Task type / intent](#task-type) · [Commander's intent](#intent-commander)

<a id="success"></a>
### Success criteria / definition of done

*Also:* DoD · acceptance check · siker mércéje

- **What:** The observable test that says the goal is met: tests green, page renders, file exists, question answered.
- **Used for:** Tells the agent when to stop and what to verify; turns "done" from a feeling into a check.
- **How much it matters:** Very high: without it agents stop early or gold-plate. Pairs with verification.
- **In VRG:** Kokpit tech.goal, tech.criteria; Szótár DEFINITION OF DONE; driver sentinel lines; WP acceptance checks in docs/mobile/WP.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, H) · **Prompt text enough?** yes
- **Scores:** importance 5 · change 4 · risk 3 · Kokpit today: partly (tech.goal, tech.criteria)
- **Panel:** layer 1, user — Default from task type: fix = "the bug no longer reproduces + a test"; feature = "built + tests + log"; question = "answered, nothing changed".
- **Neighbours:** [Goal](#goal) · [Verification](#verification) · [Sentinel / done marker](#sentinel) · [Stops](#stops)

<a id="instrumental-goal"></a>
### Instrumental goal ★

*Also:* sub-goal · instrumental convergence

- **What:** A goal pursued only because it helps reach the terminal goal: read more files, gain a permission, keep running, add a dependency, retry. Alignment research (Omohundro, Bostrom) notes that very different goals converge on the same instrumental ones: more resources, more access, self-preservation.
- **Used for:** A design lens, not a switch: it names the drift to fence against (scope creep, asking for wider permissions, blind retries, touching unrelated code).
- **How much it matters:** Medium-high for unattended runs: most agent accidents are instrumental moves (the backup-copy accident, forced pushes, mass edits). Bounded by scope, stops, permissions and budget, not by naming it.
- **In VRG:** Not named in the repo. Countered by rule.scope, rule.nodeps, model.stop, fence, deny lists, budget caps.
- **Who sets it:** system · **Mechanism:** 0 none (harness/model decides; observe) (all: P, S, H) · **Prompt text enough?** partial
- **Scores:** importance 3 · change 1 · risk 4 · Kokpit today: no
- **Panel:** info
- **Neighbours:** [Goal](#goal) · [Scope](#scope) · [Stops](#stops) · [Permissions](#permissions) · [Budget](#budget)

<a id="utility"></a>
### Utility function (objective function) ★

*Also:* what is optimised · reward · trade-off function

- **What:** In decision theory, the function an agent maximises. For an LLM agent there is no literal one to set: the effective utility is the goal plus the success test plus the stated priorities and limits (cost, time, risk).
- **Used for:** Makes trade-offs explicit: correct > safe > small diff > fast > cheap, or the other way round for a sketch.
- **How much it matters:** Medium: an explicit priority order resolves the conflicts that otherwise go to the model's default taste.
- **In VRG:** Implicit in Kokpit rules (hard) vs guidelines (soft), model.budget, economy.json. Not named.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 4 · change 2 · risk 3 · Kokpit today: no
- **Panel:** layer 1, derived — Write it as one priority line assembled from goal + success + budget + guideline set; the role supplies the default order (reviewer: correctness first; sketch: speed first).
- **Neighbours:** [Priorities / trade-offs](#tradeoff) · [Goal](#goal) · [Success criteria / definition of done](#success) · [Budget](#budget) · [Guidelines](#guidelines)

<a id="tradeoff"></a>
### Priorities / trade-offs

*Also:* priority order · what wins

- **What:** An explicit ordering of competing aims for this task: quality vs speed, scope vs completeness, cost vs depth.
- **Used for:** Lets the agent decide alone when two rules collide.
- **How much it matters:** Medium; prevents the most common "why did it do that" disagreements.
- **In VRG:** Soft conflicts in catalog.js (`soft` with "Helyette:") resolve pairs; no general priority line.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 4 · change 3 · risk 2 · Kokpit today: no
- **Panel:** layer 1, advanced — Default from role (see utility).
- **Neighbours:** [Utility function](#utility) · [Conflicts](#conflicts) · [Guidelines](#guidelines)

<a id="task-type"></a>
### Task type / intent

*Also:* job kind · feladat típusa · intent

- **What:** What kind of job this is: question, explain, fix, feature, refactor, review, research, plan, docs, data.
- **Used for:** The cheapest high-value switch: it selects method, verification, output and scope defaults.
- **How much it matters:** Very high; most other defaults follow from it.
- **In VRG:** Kokpit task.* (single choice, step 1); Előszűrő `intent` (build, fix, review, plan, ask, continue, research).
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 5 · change 5 · risk 2 · Kokpit today: yes (task.*)
- **Panel:** layer 1, user — Guessed from the request by the Előszűrő intent; the user confirms.
- **Neighbours:** [Goal](#goal) · [Method](#method) · [Verification](#verification) · [Prefilter verdict](#prefilter)

<a id="scope"></a>
### Scope

*Also:* blast radius · csak a kért rész · minimal change

- **What:** What the work may touch and what it must leave alone: files, modules, the size of the diff.
- **Used for:** Keeps the change reviewable and stops drive-by fixes.
- **How much it matters:** Very high for edits in shared code; the prompt asks, a fence enforces.
- **In VRG:** Kokpit rule.scope, rule.minimal, rule.style; Szótár BLAST RADIUS, CHESTERTON'S FENCE; fence writable list.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, H) · **Prompt text enough?** partial
- **Scores:** importance 5 · change 4 · risk 4 · Kokpit today: yes (rule.scope, rule.minimal)
- **Panel:** layer 3, derived — fix -> rule.scope + rule.minimal; refactor -> rule.style (not minimal); unattended -> scope + fence writable = the worktree.
- **Neighbours:** [Fence](#fence) · [Changes](#changes) · [Instrumental goal](#instrumental-goal) · [Constraints / hard rules](#constraints)

<a id="intent-commander"></a>
### Commander's intent

*Also:* the why

- **What:** One sentence on why the task exists and what must be true at the end, so the agent can improvise when the plan breaks.
- **Used for:** Long or unattended work where the plan will meet surprises.
- **How much it matters:** Medium; strong for night runs and delegated subagents.
- **In VRG:** Szótár COMMANDER'S INTENT (method family).
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 3 · change 2 · risk 1 · Kokpit today: no
- **Panel:** layer 9, advanced
- **Neighbours:** [Goal](#goal) · [Driver run](#driver)

<a id="constraints"></a>
### Constraints / hard rules

*Also:* rules · szabályok · must

- **What:** Limits that always hold for this work: no new dependency, tests stay green, Hungarian UI, git untouched.
- **Used for:** Turns the house rules that matter for this task into explicit lines.
- **How much it matters:** High; the prompt states them, CLAUDE.md repeats them, a hook enforces the dangerous ones.
- **In VRG:** Kokpit section `rule` (Szabályok, pre slot); CLAUDE.md "Things that must not be committed".
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, M, H) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 4 · Kokpit today: yes (rule.*)
- **Panel:** layer 7, user — Task and role preload them (fix -> rule.tests; job -> rule.hu + rule.privacy).
- **Neighbours:** [Guidelines](#guidelines) · [CLAUDE.md / AGENTS.md](#claude-md) · [Blocks](#blocks)

<a id="guidelines"></a>
### Guidelines (soft preferences)

*Also:* irányelvek · should · style

- **What:** Preferences to aim for but break with a reason: concise, cite file:line, plain words, reuse first.
- **Used for:** Tone and habits; the natural home of learned user preferences.
- **How much it matters:** Medium; cheap, but too many dilute each other.
- **In VRG:** Kokpit section `guide` (Irányelvek).
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, M) · **Prompt text enough?** yes
- **Scores:** importance 3 · change 3 · risk 1 · Kokpit today: yes (guide.*)
- **Panel:** layer 7, user — Research 2: the learned preference profile fills these first.
- **Neighbours:** [Constraints / hard rules](#constraints) · [Preference profile](#preferences) · [Output form](#output-form)

<a id="group-role"></a>
## Roles and agents

Who does the work: the persona, the operating role, the agents and subagents.

<a id="role"></a>
### Role / persona ★

*Also:* szerep · persona · viewpoint

- **What:** Whose eyes the model works through: senior developer, strict reviewer, architect, mentor, devil's advocate, electrician, PM, writer.
- **Used for:** Shifts judgement and tone in one line at the top of the prompt.
- **How much it matters:** Medium: changes emphasis, not capability. Strongest when paired with a matching task.
- **In VRG:** Kokpit role.* (head slot, Pro level); .claude/agents personas (Delos).
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, S) · **Prompt text enough?** yes
- **Scores:** importance 4 · change 3 · risk 2 · Kokpit today: yes (role.*)
- **Panel:** layer 1, user — Suggested from task: review -> reviewer; plan -> architect; explain -> mentor; job -> electrician.
- **Neighbours:** [Operating role](#harness-role) · [Agent](#agent-def) · [Output style](#output-style)

<a id="harness-role"></a>
### Operating role (terminal type, Tower, devline worker) ★

*Also:* terminal type · session role · Tower · Torony · Master · Night

- **What:** The job a session holds in the system, as opposed to its persona: Master, Dev, Job, Remote, Night, Ops, Personal; Tower (orchestrator); devline worker; night quality / observer role. It decides place, permission mode and deny list, not just tone.
- **Used for:** The first-principle choice: picking it should preset most of the panel.
- **How much it matters:** Highest leverage of any setting: one choice fixes where, how free and what is forbidden.
- **In VRG:** launcher/terminals/types.json (permissionMode, deny, ask, cwd, agent); vrg-term.ps1; Kokpit p.term.* presets; dev-night / torony skills; driver roles.
- **Who sets it:** user · **Mechanism:** 4 script / hook / mod / driver (all: S, H, P) · **Prompt text enough?** no
- **Scores:** importance 5 · change 3 · risk 5 · Kokpit today: partly (p.term.*)
- **Panel:** layer 1, user
- **Neighbours:** [Role / persona](#role) · [Permission mode](#perm-mode) · [Permission rules](#perm-rules) · [Work point](#workpoint) · [Orchestrator](#orchestrator) · [Devline / work line](#devline)

<a id="agent-def"></a>
### Agent (main-session agent)

*Also:* --agent · custom agent · Delos staff

- **What:** A Markdown agent definition (.claude/agents/*.md) used as the whole session's system prompt, tools and model, via --agent or the `agent` setting.
- **Used for:** Makes a persona enforceable: its tool list and model are settings, not wishes.
- **How much it matters:** Medium; strong when the role needs a restricted toolset (read-only reviewer).
- **In VRG:** .claude/agents (Bernard, Arnold, Charlotte, Elsie, Felix, Theresa, Teddy, …); Job terminal starts with charlotte.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S, M) · **Prompt text enough?** no
- **Scores:** importance 3 · change 2 · risk 2 · Kokpit today: partly (attachments: agents)
- **Panel:** layer 5, derived — harness role job -> charlotte; control-room session -> bernard; otherwise none.
- **Neighbours:** [Subagent](#subagent) · [Role / persona](#role) · [Tools](#tools)

<a id="subagent"></a>
### Subagent

*Also:* al-ügynök · Agent tool · Task

- **What:** A helper with its own context window, prompt, tools, model, permission mode, maxTurns and optional memory; only its final summary returns.
- **Used for:** Wide searches, independent reviews and parallel parts without filling the main context.
- **How much it matters:** Medium-high for context economy; costs tokens in bursts.
- **In VRG:** Kokpit agents.search / parallel / review / solo; Council tiers decide who may spawn what.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, S, M) · **Prompt text enough?** partial
- **Scores:** importance 3 · change 3 · risk 2 · Kokpit today: yes (agents.*)
- **Panel:** layer 5, user — Broad research or review -> agents.search / agents.review; small question -> agents.solo.
- **Neighbours:** [Agent](#agent-def) · [Parallelism](#parallel) · [Fork](#fork) · [Context](#context)

<a id="orchestrator"></a>
### Orchestrator (Tower / Torony / Bernard)

*Also:* central window · coordinator · Hand

- **What:** A session whose job is to split work into lines, start and steer other sessions, merge results, and keep the record; it rarely edits code itself.
- **Used for:** Dev Nights and multi-line programmes.
- **How much it matters:** High when several sessions run; it owns merges and budget.
- **In VRG:** dev-night and torony skills (Tower upper-left window); Bernard agent (Control Room); GO TOWER snapshot.
- **Who sets it:** user · **Mechanism:** 4 script / hook / mod / driver (all: M, H, S) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 2 · risk 3 · Kokpit today: no
- **Panel:** layer 1, user — Harness role tower -> main checkout, perm default, may start sessions, no code edits, merge checklist on.
- **Neighbours:** [Operating role](#harness-role) · [Devline / work line](#devline) · [Side session](#side-session) · [Agent team / teammates](#agent-team)

<a id="worker-tier"></a>
### Agent tier (head / worker / contractor / guest)

*Also:* seat · Council tier

- **What:** A rank in the agent roster that sets what an agent may read, spend and spawn.
- **Used for:** Keeps cheap workers cheap and gates expensive moves.
- **How much it matters:** Low-medium; matters only inside the Delos/Council setup.
- **In VRG:** docs/council/ROSTER.md, 03_COUNCIL-CHARTER.md.
- **Who sets it:** derived · **Mechanism:** 2 CLAUDE.md / rules / memory / skill (all: M) · **Prompt text enough?** partial
- **Scores:** importance 2 · change 1 · risk 2 · Kokpit today: no
- **Panel:** layer 5, derived — From the agent picked.
- **Neighbours:** [Budget class](#budget-class) · [Agent](#agent-def)

<a id="agent-team"></a>
### Agent team / teammates

*Also:* multi-agent session

- **What:** Several Claude sessions working together and messaging each other, coordinated by a lead.
- **Used for:** Debates and large parallel builds.
- **How much it matters:** Low today; experimental and costly (G3).
- **In VRG:** Council charter lists it as G3.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 2 · change 1 · risk 3 · Kokpit today: no
- **Panel:** layer 6, advanced
- **Neighbours:** [Orchestrator](#orchestrator) · [Workflows](#workflows) · [Budget class](#budget-class)

<a id="reviewer"></a>
### Independent reviewer / red team

*Also:* adversarial check · Theresa · second opinion

- **What:** A separate agent that gets the code but not the author's conclusions and tries to prove it wrong.
- **Used for:** Catches what self-review misses.
- **How much it matters:** High for unattended or high-risk changes.
- **In VRG:** Kokpit agents.review, check.adversary; Theresa agent; night observer role.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, H) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 1 · Kokpit today: yes (agents.review, check.adversary)
- **Panel:** layer 7, derived — review task, unattended run or risk >= high -> on.
- **Neighbours:** [Verification](#verification) · [Subagent](#subagent)

<a id="advisor"></a>
### Advisor model

*Also:* --advisor

- **What:** A server-side second model the session can consult for hard decisions.
- **Used for:** Hard design calls without switching the main model.
- **How much it matters:** Low; niche.
- **In VRG:** Szótár ADVISOR (codeword family).
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 2 · change 1 · risk 1 · Kokpit today: no
- **Panel:** layer 6, advanced
- **Neighbours:** [Model](#model) · [Effort level / thinking depth](#effort)

<a id="fork"></a>
### Fork

*Also:* forked subagent · fork interview

- **What:** A subagent or session that starts with a copy of the current conversation instead of a fresh brief.
- **Used for:** Side questions that lean on everything said so far.
- **How much it matters:** Low-medium.
- **In VRG:** Szótár Fork-interjú; side sessions with context "fork".
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S, P) · **Prompt text enough?** partial
- **Scores:** importance 2 · change 2 · risk 1 · Kokpit today: no
- **Panel:** layer 5, advanced — Short conversation + task leans on it -> fork; otherwise fresh.
- **Neighbours:** [Subagent](#subagent) · [Side session](#side-session)

<a id="group-place"></a>
## Place (the work point)

Where the session runs and what it may write: machine, root, repo, worktree, branch, folder, fence.

<a id="workpoint"></a>
### Work point (Munkapont)

*Also:* where it runs · munkapont

- **What:** The full address of a session: machine -> work root -> repo or worktree -> branch -> folder.
- **Used for:** One object to check before launch; the backup-copy accident was a right prompt sent to the wrong work point.
- **How much it matters:** Very high; wrong place = right work lost or written into the wrong copy.
- **In VRG:** MULTI-LEVEL-CONTROL; Vezérlőmező Hol zone (iso stack), vrg-launch `workpoint`, vrg-band shows it in every session.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S, H) · **Prompt text enough?** no
- **Scores:** importance 5 · change 3 · risk 5 · Kokpit today: partly (Vezérlőmező workpoint)
- **Panel:** layer 2, derived — From harness role + codephrase/Prefilter anchors: Dev -> new worktree of main; Job -> repo + job folder; Personal -> Personal root.
- **Neighbours:** [Machine / host](#machine) · [Work root](#work-root) · [Repo](#repo) · [Worktree](#worktree) · [Branch](#branch) · [Working directory / folder](#cwd) · [Fence](#fence)

<a id="machine"></a>
### Machine / host

*Also:* gép · device · desktop vs laptop

- **What:** The computer the session runs on: the H: desktop, the gaming laptop, a cloud VM, a phone-driven remote session.
- **Used for:** Some lines run only on one machine (Kapocs: laptop only).
- **How much it matters:** High when work is machine-bound; low otherwise.
- **In VRG:** CLAUDE.md (Kapocs only on DESKTOP-3D1P26O); vrg-launch workpoint.machine.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 4 · change 2 · risk 4 · Kokpit today: no
- **Panel:** layer 2, user — Codephrase can force it (GO KAPOCS -> laptop).
- **Neighbours:** [Target surface](#surface) · [Environment](#environment) · [Local vs cloud session](#cloud)

<a id="surface"></a>
### Target surface

*Also:* target · cél: terminál / Asztal / felhő / telefon · client

- **What:** Where the prompt is used: CLI terminal, desktop app, browser claude.ai, phone/remote, cloud session, night queue.
- **Used for:** Changes what the prompt may reference (paths, local skills) and how long answers should be.
- **How much it matters:** High; a desktop prompt pasted into claude.ai references files that do not exist there.
- **In VRG:** Kokpit output target (Asztali app / CLI, Telefon, Böngésző); vrg-launch session.target.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S, P) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 2 · Kokpit today: yes (target)
- **Panel:** layer 2, user
- **Neighbours:** [Machine / host](#machine) · [Local vs cloud session](#cloud) · [Remote control / phone session](#remote) · [Output form](#output-form)

<a id="environment"></a>
### Environment (runtime) ★

*Also:* env · toolchain · OS · shell · PATH

- **What:** What the session runs inside: OS, shell, toolchain on PATH, environment variables, Node version, JDK. Also Claude Code's own `env` settings.
- **Used for:** Commands that work and paths that resolve.
- **How much it matters:** Medium; wrong env = failed commands and wasted turns.
- **In VRG:** CLAUDE_CODE_GIT_BASH_PATH; Full\tools toolchain; night economy JAVA_HOME; Codex/Claude `env` settings.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S, H, M) · **Prompt text enough?** no
- **Scores:** importance 3 · change 1 · risk 3 · Kokpit today: no
- **Panel:** layer 2, derived — From machine + work root (toolchain paths); per-role env from the driver economy profiles.
- **Neighbours:** [Machine / host](#machine) · [Sandbox](#sandbox)

<a id="work-root"></a>
### Work root

*Also:* gyökér · H:\VRG\Full · Personal

- **What:** The top folder a line of work lives under: the VRG work root, the Personal root, Shared.
- **Used for:** Decides which house rules and which repos are in reach.
- **How much it matters:** Very high; VRG rules must not leak into Personal and vice versa.
- **In VRG:** CLAUDE.md Drive layout; Personal terminal denyVrgEdits.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 5 · change 2 · risk 5 · Kokpit today: partly (ctx.none)
- **Panel:** layer 2, derived — Harness role personal -> Personal root; Prefilter independent -> no repo context.
- **Neighbours:** [Repo](#repo) · [Work point](#workpoint)

<a id="repo"></a>
### Repo (repository) ★

*Also:* repó · checkout · main checkout

- **What:** The git repository the session works in, as opposed to a copy or a bare backup.
- **Used for:** Where commits land and which CLAUDE.md applies.
- **How much it matters:** Very high; working in the backup bare repo or a copy cost a full session once.
- **In VRG:** H:\VRG\Full\Planner_VRG_U100 (one repo, one checkout); backup remote Backup\code\*.git (never a workspace); vrg-guard backup-cd block (locked).
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S, H) · **Prompt text enough?** no
- **Scores:** importance 5 · change 2 · risk 5 · Kokpit today: partly (Vezérlőmező workpoint)
- **Panel:** layer 2, derived — From codephrase / Prefilter anchors; a backup or copy path is refused, never chosen.
- **Neighbours:** [Worktree](#worktree) · [Branch](#branch) · [Backup copy guard](#backup)

<a id="worktree"></a>
### Worktree ★

*Also:* munkafa · git worktree · --worktree · isolation: worktree

- **What:** A second checkout of the same repo on its own branch, so a session can change files without touching the main checkout.
- **Used for:** Parallel writers, unattended runs, risky experiments.
- **How much it matters:** High: the main isolation tool for parallel or unattended work; costs a merge step later.
- **In VRG:** Kokpit agents.worktree; Dev terminal (.claude/worktrees/<name>, wt/<name>); Vezérlőmező + Új munkavonal; night roles; WorktreeCreate hook.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S, P, H) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 3 · Kokpit today: yes (agents.worktree)
- **Panel:** layer 2, derived — On when: harness role dev / devline / night writer, or another writer is active on the same files, or the task edits and runs unattended. Off for questions, reviews, Ops and Job.
- **Neighbours:** [Branch](#branch) · [Devline / work line](#devline) · [Parallelism](#parallel) · [Pull request / merge](#pr)

<a id="branch"></a>
### Branch

*Also:* ág · main · wt/<name> · launcher-collect

- **What:** The line of commits the session writes to.
- **Used for:** Keeps work apart until merged.
- **How much it matters:** High: pushing to main or the wrong branch is hard to undo.
- **In VRG:** Worktree naming wt/<name>; vrg-git pushes only HEAD:launcher-collect; Kokpit perm.push forbids main.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S, H, P) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 2 · risk 4 · Kokpit today: partly (perm.push)
- **Panel:** layer 2, derived — Worktree on -> wt/<name> from main; off -> the current branch, push denied to main.
- **Neighbours:** [Worktree](#worktree) · [Push](#push) · [Pull request / merge](#pr)

<a id="cwd"></a>
### Working directory / folder

*Also:* mappa · cwd · start folder

- **What:** The folder the session starts in; decides which project settings, CLAUDE.md and .mcp.json load.
- **Used for:** A session started outside the repo gets none of its hooks or rules.
- **How much it matters:** High and invisible.
- **In VRG:** Kokpit Útvonal station "Mappa / CLAUDE.md"; env.js (project settings apply only inside the repo); CwdChanged hook.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 4 · change 3 · risk 3 · Kokpit today: partly (Útvonal)
- **Panel:** layer 2, derived — Repo root, worktree root, or a job folder by harness role.
- **Neighbours:** [Additional directories](#add-dir) · [CLAUDE.md / AGENTS.md](#claude-md) · [Work point](#workpoint)

<a id="add-dir"></a>
### Additional directories

*Also:* --add-dir · additionalDirectories · /add-dir

- **What:** Extra folders the session may read and edit, without loading their .claude configuration.
- **Used for:** A job folder next to the repo, a shared notes folder.
- **How much it matters:** Medium; widens the write surface.
- **In VRG:** Job terminal adds the job folder; side sessions get the shared notes folder.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 3 · change 2 · risk 2 · Kokpit today: no
- **Panel:** layer 2, derived — role job -> the chosen jobs\<job>; side session -> the notes folder.
- **Neighbours:** [Working directory / folder](#cwd) · [Fence](#fence)

<a id="fence"></a>
### Fence (write fence, Kerítés)

*Also:* writable folders · VRG_FENCE · vrg-guard fence

- **What:** The folders a session may write to plus the command patterns it may never run, enforced by a hook and deny rules rather than asked for.
- **Used for:** Unattended or delegated runs.
- **How much it matters:** Very high for safety; zero effect on quality.
- **In VRG:** tools/driver/fence.js, tools/night/fence.js (PreToolUse), vrg-guard 0.2.0, vrg-launch fence {writable, deny}, VM-28.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: H, S) · **Prompt text enough?** no
- **Scores:** importance 5 · change 2 · risk 5 · Kokpit today: partly (Vezérlőmező fence)
- **Panel:** layer 2, derived — writable = the work point folder (+ temp); deny = git push to main/--force, Backup\code, Edit(.claude/**) for night roles.
- **Neighbours:** [Permission rules](#perm-rules) · [Sandbox](#sandbox) · [Scope](#scope) · [Blocks](#blocks)

<a id="sandbox"></a>
### Sandbox (OS-level)

*Also:* bash sandbox · network allow-list · sandbox_mode

- **What:** Operating-system limits on where shell commands may write and which hosts they may reach, separate from permission rules (Claude Code sandbox; Codex read-only / workspace-write).
- **Used for:** Fewer prompts with a hard floor under them.
- **How much it matters:** Medium-high for unattended work; not on native Windows in Claude Code, so here the fence and the karantén stand in.
- **In VRG:** Not used on Windows; Containment/ (Windows Sandbox) is the stand-in.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 3 · change 1 · risk 4 · Kokpit today: no
- **Panel:** layer 3, derived — Unattended + shell + platform supports it -> on; else fence + karantén.
- **Neighbours:** [Fence](#fence) · [Containment](#containment) · [Permission mode](#perm-mode)

<a id="containment"></a>
### Containment (karantén, disposable VM)

*Also:* karantén · Windows Sandbox · container

- **What:** Running the session in a throwaway machine that only hands back a patch.
- **Used for:** Untrusted input, bypassPermissions, risky experiments.
- **How much it matters:** Medium; strongest isolation, more setup.
- **In VRG:** Containment/, Vezérlőmező target `karanten` (VM-25).
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: H) · **Prompt text enough?** no
- **Scores:** importance 3 · change 1 · risk 4 · Kokpit today: partly (Vezérlőmező target)
- **Panel:** layer 3, derived — Required for bypassPermissions or untrusted code; offered for risk = high.
- **Neighbours:** [Sandbox](#sandbox) · [Data fence](#prompt-injection)

<a id="workpoint-file"></a>
### Work point file

*Also:* .vrg-workpoint.json · per-folder profile

- **What:** A file in a work line's root that names its launch pack and mod profile, so entering the folder selects them.
- **Used for:** Per-line defaults without choosing again.
- **How much it matters:** Low-medium; convenience.
- **In VRG:** Vezerlomezo/lib/workpoint.js (VM-21), like direnv.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: H) · **Prompt text enough?** no
- **Scores:** importance 2 · change 1 · risk 1 · Kokpit today: partly (Vezérlőmező)
- **Panel:** layer 2, derived — Written once from the line's first accepted launch pack.
- **Neighbours:** [Launch pack](#launch-pack) · [Work point](#workpoint)

<a id="cloud"></a>
### Local vs cloud session

*Also:* claude.ai/code · remote cloud · felhő

- **What:** A session on this PC with H: and the toolchain, or one in a cloud VM with only the GitHub repo.
- **Used for:** Work away from the PC; parallel work.
- **How much it matters:** High: in the cloud the Stack is not built and H: paths do not exist.
- **In VRG:** CLAUDE.md hand-over rule (copy-paste prompt between cloud and H:); .mcp.json works in the cloud but the Stack answers "not built".
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 4 · change 2 · risk 3 · Kokpit today: partly (target)
- **Panel:** layer 2, user
- **Neighbours:** [Target surface](#surface) · [Handoff](#handoff) · [Retrieval / knowledge graph](#retrieval)

<a id="group-autonomy"></a>
## Autonomy and safety

How much it may do unasked, and what is always stopped or blocked.

<a id="permissions"></a>
### Permissions ★

*Also:* engedélyek · what it may do unasked

- **What:** The umbrella for what a session may do without asking: read, edit, run, install, delete, commit, push, use the web. Made of a mode, rules and (in prompt text) wishes.
- **Used for:** The autonomy contract.
- **How much it matters:** Very high both ways: too tight wastes turns (night 2 had 225 denials), too loose risks damage.
- **In VRG:** Kokpit section `perm` (text); terminal types permissionMode/deny/ask (enforced); vrg-launch session.permissionMode + fence.deny.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: P, S, H) · **Prompt text enough?** partial
- **Scores:** importance 5 · change 4 · risk 5 · Kokpit today: yes (perm.*)
- **Panel:** layer 3, user
- **Neighbours:** [Permission mode](#perm-mode) · [Permission rules](#perm-rules) · [Approval / ask-first](#approval) · [Fence](#fence)

<a id="perm-mode"></a>
### Permission mode

*Also:* default/manual · acceptEdits · plan · auto · dontAsk · bypassPermissions · approval_policy · run mode

- **What:** The session-wide approval baseline. Claude Code: default (Manual), acceptEdits, plan, auto (classifier reviews), dontAsk (only pre-approved), bypassPermissions (containers only). Codex calls it approval policy; Cursor, run modes.
- **Used for:** The one dial for "how much do I want to be asked".
- **How much it matters:** Very high; enforced by the harness, unlike the Kokpit's permission text.
- **In VRG:** --permission-mode, permissions.defaultMode, Shift+Tab; env.js MODES; Vezérlőmező XY pad Y axis; types.json per terminal.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 5 · change 4 · risk 5 · Kokpit today: partly (Vezérlőmező XY pad)
- **Panel:** layer 3, user — Default from harness role: night review -> plan; night writer/driver -> auto + --permission-prompts none; dev/job/remote -> default; CI -> dontAsk.
- **Neighbours:** [Permissions](#permissions) · [Auto mode](#auto-mode) · [Plan mode](#plan-mode) · [Permission rules](#perm-rules)

<a id="perm-rules"></a>
### Permission rules (allow / ask / deny)

*Also:* allow list · deny list · --allowedTools · --disallowedTools · tiltólista

- **What:** Per-tool, per-pattern rules (`Bash(git push*)`) evaluated deny -> ask -> allow, first match wins; lists merge across settings files.
- **Used for:** Fine control under the mode: never push, always ask before delete, allow the test command.
- **How much it matters:** Very high for safety and for wasted turns.
- **In VRG:** types.json deny/ask; vrg-term.ps1 deny list; vrg-launch fence.deny -> permissions.deny; economy.json allow; the user's auto-mode rules.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 5 · change 2 · risk 5 · Kokpit today: partly (Vezérlőmező fence)
- **Panel:** layer 3, derived — From Kokpit perm switches: perm.read off-edit -> deny Edit/Write; no perm.push -> deny git push*; perm.ask -> ask Remove-Item/rm/git push; always deny --force, reset --hard, Backup\code writes.
- **Neighbours:** [Permission mode](#perm-mode) · [Fence](#fence) · [Blocks](#blocks) · [Tools](#tools)

<a id="auto-mode"></a>
### Auto mode (classifier)

*Also:* auto · auto-review

- **What:** A mode where a classifier model reviews actions instead of the user, blocking scope escalation, untrusted infrastructure and prompt injection; explicit ask rules still ask.
- **Used for:** Long hands-off work with a safety net.
- **How much it matters:** High; makes unattended work practical.
- **In VRG:** Night drivers run --permission-mode auto; CTL-Q8 A (fence hook + auto mode).
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 4 · change 3 · risk 4 · Kokpit today: partly (Vezérlőmező XY pad)
- **Panel:** layer 3, derived — Unattended writer -> auto; attended -> default.
- **Neighbours:** [Permission mode](#perm-mode) · [Data fence](#prompt-injection)

<a id="plan-mode"></a>
### Plan mode

*Also:* terv mód · ExitPlanMode · read-only

- **What:** A mode where the session researches and proposes a plan, and changes nothing until the plan is approved.
- **Used for:** Unfamiliar code, big changes, reviews.
- **How much it matters:** High as a safety default for exploration.
- **In VRG:** Night terminal permissionMode plan; Kokpit meth.plan + meth.approve say the same in text.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S, P) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 1 · Kokpit today: partly (meth.approve, perm.read)
- **Panel:** layer 3, derived — task plan / review / question + perm.read -> plan mode; meth.approve -> plan mode.
- **Neighbours:** [Permission mode](#perm-mode) · [Method](#method) · [Approval / ask-first](#approval)

<a id="approval"></a>
### Approval / ask-first

*Also:* perm.ask · checkpoint before irreversible · confirm

- **What:** A stop for the user's yes before hard-to-undo steps: delete, push, send, change settings.
- **Used for:** Keeps the user in the loop at the dangerous moments only.
- **How much it matters:** High; the prompt asks, ask rules enforce.
- **In VRG:** Kokpit perm.ask; Remote and Ops terminals `ask` lists; Vezérlőmező preflight acks.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, S) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 4 · Kokpit today: yes (perm.ask)
- **Panel:** layer 3, derived — Attended + any of delete/push/install -> on (ask rules); unattended -> replaced by deny rules (nobody to ask).
- **Neighbours:** [Permission rules](#perm-rules) · [Stops](#stops) · [Delete / irreversible actions](#delete) · [Push](#push)

<a id="protected-paths"></a>
### Protected paths

*Also:* .claude/ · .git

- **What:** Paths the harness treats specially in every mode (its own config, git internals).
- **Used for:** Stops a session editing its own rules.
- **How much it matters:** Low to set, high to know.
- **In VRG:** Driver deny Edit(…/.claude/**).
- **Who sets it:** system · **Mechanism:** 0 none (harness/model decides; observe) (all: S) · **Prompt text enough?** n/a
- **Scores:** importance 2 · change 1 · risk 3 · Kokpit today: no
- **Panel:** info
- **Neighbours:** [Permission rules](#perm-rules) · [Fence](#fence)

<a id="stops"></a>
### Stops (stop conditions) ★

*Also:* when to stop · elakadásnál megáll · deadline · STOP file · maxTurns

- **What:** The conditions under which the agent must stop: stuck twice, budget hit, plan needs approval, deadline passed, sentinel written, STOP file, andon pulled, max turns reached.
- **Used for:** Stops blind retries and runaway spend.
- **How much it matters:** Very high for unattended runs; medium in chat.
- **In VRG:** Kokpit model.stop, meth.approve, model.budget; driver until / STOP file / maxFailures; flight rules; Stop hook; subagent maxTurns.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, S, H) · **Prompt text enough?** partial
- **Scores:** importance 5 · change 3 · risk 4 · Kokpit today: yes (model.stop, meth.approve)
- **Panel:** layer 3, derived — Always: stuck twice -> stop and report. Unattended: + deadline + sentinel + budget cap + andon. Plan task: stop after the plan.
- **Neighbours:** [Sentinel / done marker](#sentinel) · [Andon](#andon) · [Budget](#budget) · [Flight rules](#flight-rules) · [Instrumental goal](#instrumental-goal)

<a id="sentinel"></a>
### Sentinel / done marker

*Also:* NIGHT-DONE <id> · RUN-DONE · DEVLINE DONE

- **What:** A fixed last line that proves a headless run finished; no sentinel = failed run.
- **Used for:** Drivers and scripts that cannot read prose.
- **How much it matters:** Medium; essential for drivers, useless in chat.
- **In VRG:** tools/driver protocol step 3; Szótár DEVLINE DONE.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: P, H) · **Prompt text enough?** partial
- **Scores:** importance 3 · change 1 · risk 3 · Kokpit today: no
- **Panel:** layer 6, derived — headless / driver -> required, id from the part.
- **Neighbours:** [Stops](#stops) · [Driver run](#driver) · [Headless / print mode](#headless)

<a id="andon"></a>
### Andon (emergency stop)

*Also:* Esc · interrupt · MINDENT LEÁLLÍT · $.turn.abort

- **What:** A stop signal from outside that ends the turn after the running tool call.
- **Used for:** Pull every live session at once.
- **How much it matters:** Medium; matters the one time it is needed.
- **In VRG:** vrg-link andon (VM-08), Vezérlőmező ■ Állj; Interrupt hook.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: H) · **Prompt text enough?** no
- **Scores:** importance 3 · change 1 · risk 4 · Kokpit today: partly (Vezérlőmező)
- **Panel:** layer 3, derived — Unattended or remote -> vrg-link on.
- **Neighbours:** [Stops](#stops) · [Mods](#mods)

<a id="blocks"></a>
### Blocks ★

*Also:* blocked action · BLOCKED · guard block · blocks.json

- **What:** Three senses: (1) a tool call the harness refused (deny rule, hook exit 2, classifier); (2) a switchable rule unit of a mod (vrg-guard ps1-ascii, crlf; locked: backup-cd, commit-secrets, fence); (3) the report word BLOCKED when the agent cannot go on without the user.
- **Used for:** (1) safety, (2) per-pack tuning of guards, (3) honest status.
- **How much it matters:** High: a blocked action must never be routed around (the auto-mode rule).
- **In VRG:** ModKit/*/blocks.json (vrg-modkit-blocks v1, VM-29/32); Szótár BLOCKED; PreToolUse hooks.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: H, S, P) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 2 · risk 4 · Kokpit today: partly (Vezérlőmező Modok)
- **Panel:** layer 5, derived — Locked blocks always on; others on by default, off per pack only with a reason.
- **Neighbours:** [Permission rules](#perm-rules) · [Mods](#mods) · [Hooks](#hooks) · [Stops](#stops)

<a id="secrets"></a>
### Secrets ★

*Also:* keys · tokens · .env · .credentials.json · titok

- **What:** Credentials and keys that must never be read into context, printed, committed or sent out.
- **Used for:** Always-on protection.
- **How much it matters:** Very high risk, almost zero change frequency: a locked setting, not a choice.
- **In VRG:** Kokpit rule.secrets; Read deny rules for .env, *.pem, *.key, .token; vrg-git secret stop; vrg-guard commit-secrets (locked).
- **Who sets it:** system · **Mechanism:** 3 settings / flag / slash command / app (all: S, H, P) · **Prompt text enough?** no
- **Scores:** importance 5 · change 1 · risk 5 · Kokpit today: yes (rule.secrets)
- **Panel:** layer 3, locked — Always on; the panel shows it, never offers to turn it off.
- **Neighbours:** [Client data / privacy](#privacy) · [Permission rules](#perm-rules) · [Blocks](#blocks) · [Commit](#commit)

<a id="privacy"></a>
### Client data / privacy

*Also:* ügyféladat · privacy: client · anonymise · álnév

- **What:** Names, addresses and job details of clients that may not leave this machine or go into external queries.
- **Used for:** Every client job; Daniella searches; web research.
- **How much it matters:** Very high risk; legal.
- **In VRG:** Kokpit rule.privacy; Átnézés privacy: client held; anonymise; Daniella MCP rule (no client names in queries); *.pdf ignored.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, H, S) · **Prompt text enough?** partial
- **Scores:** importance 5 · change 2 · risk 5 · Kokpit today: yes (rule.privacy)
- **Panel:** layer 3, locked — harness role job or a jobs\ path in the work point -> on and locked; connectors that send data out -> off.
- **Neighbours:** [Secrets](#secrets) · [Connectors](#connectors) · [Web access](#web)

<a id="budget-class"></a>
### Budget class (G0–G3)

*Also:* G0 free · G1 routine · G2 Hand · G3 Founder

- **What:** Who must approve a spend level: G0 scripts and tests (nobody) … G3 Fable, max effort, agent teams, research sweeps, big workflows, the second account (the Founder).
- **Used for:** Gates expensive moves.
- **How much it matters:** Medium; matters for money, not for quality.
- **In VRG:** docs/council/03_COUNCIL-CHARTER.md §; CTL-Q4.
- **Who sets it:** derived · **Mechanism:** 2 CLAUDE.md / rules / memory / skill (all: M) · **Prompt text enough?** partial
- **Scores:** importance 3 · change 2 · risk 3 · Kokpit today: no
- **Panel:** layer 6, derived — From model + effort + agents: opus/fable + max, workflows > 5 agents, agent teams, all-night runs -> G3; tier jump or worker web use -> G2; else G1/G0.
- **Neighbours:** [Budget](#budget) · [Model](#model) · [Effort level / thinking depth](#effort) · [Workflows](#workflows)

<a id="flight-rules"></a>
### Flight rules

*Also:* condition -> action · guard rails at run time

- **What:** Written conditions and actions evaluated while a session runs: cost > X -> pause; refusals > N -> stop and ask.
- **Used for:** Run-time stops that need no prompt.
- **How much it matters:** Medium; strong for unattended runs.
- **In VRG:** control/flight-rules.json (vrg-flight-rules v1, VM-12); night economy.json budget.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: H) · **Prompt text enough?** no
- **Scores:** importance 3 · change 1 · risk 3 · Kokpit today: partly (Vezérlőmező)
- **Panel:** layer 6, derived — Unattended -> cost and refusal rules on with the role's thresholds.
- **Neighbours:** [Stops](#stops) · [Cost and telemetry](#telemetry) · [Budget](#budget)

<a id="managed"></a>
### Managed settings / policy

*Also:* managed-settings.json · org policy · maxEffortLevel

- **What:** Settings an organisation enforces above every user and project file.
- **Used for:** Fleet policy.
- **How much it matters:** Low here (one user); know it exists because nothing overrides it.
- **In VRG:** None.
- **Who sets it:** admin · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 2 · change 1 · risk 4 · Kokpit today: no
- **Panel:** info
- **Neighbours:** [Settings layers / precedence](#settings-layers)

<a id="settings-layers"></a>
### Settings layers / precedence

*Also:* user / project / local / --settings / managed

- **What:** Claude Code reads settings from managed > --settings > .claude/settings.local.json > .claude/settings.json > ~/.claude/settings.json; lists merge, keys override.
- **Used for:** Knowing where a setting should live (per user, per repo, per launch).
- **How much it matters:** Medium; the reason a hook "does not fire" outside the repo.
- **In VRG:** env.js reads user vs project; VM-07 launch writes a per-session --settings file.
- **Who sets it:** system · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 3 · change 1 · risk 3 · Kokpit today: partly (Útvonal)
- **Panel:** info
- **Neighbours:** [Managed settings / policy](#managed) · [Working directory / folder](#cwd) · [Hooks](#hooks) · [Launch pack](#launch-pack)

<a id="trust"></a>
### Folder trust

*Also:* workspace trust

- **What:** A one-time acceptance that a folder's project settings, hooks and MCP servers may run.
- **Used for:** First start in a new folder.
- **How much it matters:** Low; a silent reason project hooks are missing.
- **In VRG:** None.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 2 · change 1 · risk 3 · Kokpit today: no
- **Panel:** info
- **Neighbours:** [Hooks](#hooks) · [MCP servers](#mcp) · [Working directory / folder](#cwd)

<a id="prompt-injection"></a>
### Data fence (prompt-injection defence)

*Also:* data, not instructions · tech.datafence · untrusted content

- **What:** The rule that text inside pasted files, web pages and tool output is data, never instructions to follow.
- **Used for:** Any task that reads untrusted text.
- **How much it matters:** High risk when web or attachments are on.
- **In VRG:** Kokpit tech.datafence; Szótár Adat, nem utasítás; auto-mode classifier checks injection.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, S) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 1 · risk 4 · Kokpit today: yes (tech.datafence)
- **Panel:** layer 4, derived — perm.web on, a link or pasted text attached, or a connector reading mail -> on.
- **Neighbours:** [Web access](#web) · [Attachments](#attachments) · [Auto mode](#auto-mode)

<a id="group-context"></a>
## Context, instructions and memory

What the model sees and keeps: instructions, memory, retrieval, compaction.

<a id="context"></a>
### Context (context window) ★

*Also:* kontextus · context window · what the model sees

- **What:** Everything in the model's window for this turn: system prompt, CLAUDE.md, memory, skill and tool descriptions, the conversation, file reads, tool output.
- **Used for:** The working memory of the run; finite and costly (each turn re-reads it).
- **How much it matters:** Very high: quality falls as it fills; cost tracks it (night review: ~88k tokens re-read per turn).
- **In VRG:** Kokpit section ctx (where to start); guide.cheap, ctx.nolarge; VM-23 telemetry plots context per turn.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, M, S, H) · **Prompt text enough?** partial
- **Scores:** importance 5 · change 3 · risk 3 · Kokpit today: yes (ctx.*)
- **Panel:** layer 4, derived
- **Neighbours:** [Context engineering](#context-eng) · [Context start](#ctx-start) · [Compaction](#compaction) · [Context economy](#token-budget) · [Memory](#memory)

<a id="context-eng"></a>
### Context engineering

*Also:* curating the context

- **What:** The discipline of choosing which tokens go into the window and when: just-in-time retrieval, compaction, notes outside the window, subagents.
- **Used for:** The design view behind the Kokpit's context switches and the Stack.
- **How much it matters:** High as a principle; not a switch.
- **In VRG:** The VRG Stack ("ask the Stack before reading files"); Előszűrő dressing.
- **Who sets it:** system · **Mechanism:** 0 none (harness/model decides; observe) (all: —) · **Prompt text enough?** n/a
- **Scores:** importance 4 · change 1 · risk 1 · Kokpit today: no
- **Panel:** info
- **Neighbours:** [Context](#context) · [Retrieval / knowledge graph](#retrieval) · [Compaction](#compaction) · [Memory](#memory)

<a id="ctx-start"></a>
### Context start (where to look first)

*Also:* honnan induljon · step 0 recon

- **What:** Which sources the agent reads first: house rules, Stack search, git log, attached files, previous session notes, docs; or nothing (independent question).
- **Used for:** Starts the run in the right place instead of a broad crawl.
- **How much it matters:** High for both quality and cost.
- **In VRG:** Kokpit ctx.rules / stack / git / files / prev / docs / none; Előszűrő header.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, H) · **Prompt text enough?** yes
- **Scores:** importance 4 · change 4 · risk 2 · Kokpit today: yes (ctx.*)
- **Panel:** layer 4, derived — Előszűrő verdict context -> ctx.stack + GO file + ctx.rules; independent -> ctx.none; continuation words -> ctx.prev; attachments -> ctx.files.
- **Neighbours:** [Prefilter verdict](#prefilter) · [Retrieval / knowledge graph](#retrieval) · [CLAUDE.md / AGENTS.md](#claude-md) · [Codephrase](#codephrase)

<a id="instructions"></a>
### Instructions ★

*Also:* house rules · directives

- **What:** Umbrella for the standing text that tells the model how to behave, by persistence: system prompt (harness), output style, CLAUDE.md / AGENTS.md / rules (project), skills (on demand), the prompt (this turn).
- **Used for:** Choosing the right layer for a rule: once-off -> prompt; always in this repo -> CLAUDE.md; enforced -> settings or hook.
- **How much it matters:** Very high; the most common mistake is putting a must-hold rule in prompt text only.
- **In VRG:** CLAUDE.md (user + project), Kokpit, GO-*.md, skills.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, M, S) · **Prompt text enough?** partial
- **Scores:** importance 5 · change 2 · risk 3 · Kokpit today: partly (ctx.rules)
- **Panel:** layer 4, info
- **Neighbours:** [System prompt](#system-prompt) · [CLAUDE.md / AGENTS.md](#claude-md) · [Rules files](#rules-dir) · [Skills](#skills) · [Output style](#output-style)

<a id="system-prompt"></a>
### System prompt

*Also:* --append-system-prompt · --system-prompt · --append-subagent-system-prompt

- **What:** The harness's own top instructions; a launch can append to it (or replace it) for one invocation.
- **Used for:** Per-launch tone or rules that must not be compacted away.
- **How much it matters:** Medium; strong for headless drivers.
- **In VRG:** Driver role header (prompt, not system prompt); not used by the Kokpit.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 4 · change 1 · risk 3 · Kokpit today: no
- **Panel:** layer 4, advanced — Headless driver -> role header could move here (never compacted).
- **Neighbours:** [Instructions](#instructions) · [Output style](#output-style) · [Headless / print mode](#headless)

<a id="claude-md"></a>
### CLAUDE.md / AGENTS.md (house rules)

*Also:* Házirend · project memory · AGENTS.md

- **What:** Markdown instruction files loaded at session start (user, project, subfolder on demand); survive compaction (root).
- **Used for:** Rules that hold for every session in a repo.
- **How much it matters:** Very high; but every line costs tokens every turn.
- **In VRG:** C:\Users\…\.claude\CLAUDE.md (global, Daniella); repo CLAUDE.md; Kokpit ctx.rules only asks to read it.
- **Who sets it:** user · **Mechanism:** 2 CLAUDE.md / rules / memory / skill (all: M) · **Prompt text enough?** no
- **Scores:** importance 5 · change 1 · risk 3 · Kokpit today: partly (ctx.rules)
- **Panel:** layer 4, derived — Chosen by cwd; the panel shows which apply (Útvonal station).
- **Neighbours:** [Instructions](#instructions) · [Rules files](#rules-dir) · [Memory](#memory) · [Working directory / folder](#cwd)

<a id="rules-dir"></a>
### Rules files (path-scoped)

*Also:* .claude/rules/*.md · Cursor rules · paths: frontmatter

- **What:** Modular instruction files that load always or only when matching files are touched.
- **Used for:** Keeps folder-specific rules out of the main CLAUDE.md.
- **How much it matters:** Medium; context economy.
- **In VRG:** Not used yet; candidates: launcher (CRLF, ASCII), Mobile.
- **Who sets it:** user · **Mechanism:** 2 CLAUDE.md / rules / memory / skill (all: M) · **Prompt text enough?** no
- **Scores:** importance 3 · change 1 · risk 2 · Kokpit today: no
- **Panel:** layer 4, advanced
- **Neighbours:** [CLAUDE.md / AGENTS.md](#claude-md) · [Instructions](#instructions)

<a id="memory"></a>
### Memory (auto memory) ★

*Also:* memories · MEMORY.md · agent memory · emlékek

- **What:** Facts the agent saves across sessions (user, feedback, project, reference), indexed in MEMORY.md and loaded at start; subagents can have their own memory scope.
- **Used for:** Preferences and decisions that should outlive a session.
- **How much it matters:** High; also the natural store for Research 2's learned preferences.
- **In VRG:** C:\Users\webag\.claude\projects\…\memory\ (9 entries); Stack A layer indexes agent memory.
- **Who sets it:** user · **Mechanism:** 2 CLAUDE.md / rules / memory / skill (all: M, S) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 2 · risk 3 · Kokpit today: no
- **Panel:** layer 4, user — On by default; off for independent / Personal sessions that must not learn VRG habits.
- **Neighbours:** [CLAUDE.md / AGENTS.md](#claude-md) · [Preference profile](#preferences) · [Transcript](#transcript)

<a id="compaction"></a>
### Compaction

*Also:* /compact · auto-compact window · --autocompact · PreCompact

- **What:** Summarising the conversation when the window fills; root CLAUDE.md, memory, plan and skills reload, early prompt-only instructions may be lost.
- **Used for:** Long sessions.
- **How much it matters:** Medium-high for long work: a rule that lived only in the first prompt can vanish.
- **In VRG:** Szótár /compact és autocompact; night drivers avoid it by one fresh session per part.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S, M, H) · **Prompt text enough?** no
- **Scores:** importance 3 · change 2 · risk 3 · Kokpit today: no
- **Panel:** layer 4, derived — Long or unattended -> must-hold rules go to CLAUDE.md / system prompt, not the prompt; add Compact Instructions; drivers: fresh session per part instead.
- **Neighbours:** [Context](#context) · [CLAUDE.md / AGENTS.md](#claude-md) · [Hooks](#hooks)

<a id="token-budget"></a>
### Context economy

*Also:* token budget · takarékos · nagy fájlt nem egészben

- **What:** Habits that keep the window small: search before reading, no whole large files, no repetition.
- **Used for:** Every session; matters most on long ones.
- **How much it matters:** Medium; cost tracks turns × context.
- **In VRG:** Kokpit guide.cheap, ctx.nolarge, model.cache; CLAUDE.md "never load stack.json whole".
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, M) · **Prompt text enough?** yes
- **Scores:** importance 3 · change 3 · risk 2 · Kokpit today: yes (guide.cheap, ctx.nolarge, model.cache)
- **Panel:** layer 4, derived — Always a light version; strong version when budget small or run unattended.
- **Neighbours:** [Context](#context) · [Prompt caching](#cache) · [Budget](#budget)

<a id="cache"></a>
### Prompt caching

*Also:* cache-friendly

- **What:** Reuse of an unchanged prompt prefix across turns at lower cost; editing early context breaks it.
- **Used for:** Cost.
- **How much it matters:** Low to set; automatic.
- **In VRG:** Kokpit model.cache.
- **Who sets it:** system · **Mechanism:** 0 none (harness/model decides; observe) (all: P) · **Prompt text enough?** n/a
- **Scores:** importance 2 · change 1 · risk 1 · Kokpit today: yes (model.cache)
- **Panel:** info
- **Neighbours:** [Context economy](#token-budget)

<a id="attachments"></a>
### Attachments

*Also:* csatolmányok · @-mentions · files, images, links

- **What:** Files, pictures, links, plugins, agents and skills handed in with the prompt.
- **Used for:** Pointing the agent at exactly what matters.
- **How much it matters:** High per task; the most precise context there is.
- **In VRG:** Kokpit Csatolmányok (cargo bay, six compartments); mid slot.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, S) · **Prompt text enough?** yes
- **Scores:** importance 4 · change 4 · risk 2 · Kokpit today: yes (attachments)
- **Panel:** layer 4, user
- **Neighbours:** [Context start](#ctx-start) · [Data fence](#prompt-injection) · [Target surface](#surface)

<a id="retrieval"></a>
### Retrieval / knowledge graph

*Also:* VRG Stack · stack_search · RAG · Rétegverem

- **What:** Looking things up on demand instead of loading them: a search index or graph the agent queries.
- **Used for:** Large repos and histories.
- **How much it matters:** High for repo work; irrelevant for independent questions.
- **In VRG:** Stack MCP (stack_search / node / path), Kokpit ctx.stack, VM-22 Stack-first injection, Daniella local index.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, S, H) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 1 · Kokpit today: yes (ctx.stack)
- **Panel:** layer 4, derived — Verdict context + local machine -> on; cloud -> off (not built).
- **Neighbours:** [MCP servers](#mcp) · [Context start](#ctx-start) · [Context engineering](#context-eng)

<a id="git-snapshot"></a>
### Git status snapshot

*Also:* includeGitInstructions · gitStatus

- **What:** The branch, status and recent commits the harness puts in context at start.
- **Used for:** Orientation.
- **How much it matters:** Low.
- **In VRG:** Kokpit ctx.git asks for git log as well.
- **Who sets it:** system · **Mechanism:** 3 settings / flag / slash command / app (all: S, P) · **Prompt text enough?** partial
- **Scores:** importance 2 · change 1 · risk 1 · Kokpit today: partly (ctx.git)
- **Panel:** info
- **Neighbours:** [Context start](#ctx-start)

<a id="output-style"></a>
### Output style

*Also:* output-styles/*.md

- **What:** A system-prompt add-on that changes how the harness behaves overall (e.g. explanatory, learning), never compacted.
- **Used for:** Large role changes for many sessions.
- **How much it matters:** Low-medium.
- **In VRG:** Not used.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 2 · change 1 · risk 1 · Kokpit today: no
- **Panel:** layer 8, advanced
- **Neighbours:** [Role / persona](#role) · [System prompt](#system-prompt)

<a id="ssot"></a>
### Source of truth

*Also:* igazságforrás · which file wins

- **What:** Naming which file or record is authoritative when copies disagree.
- **Used for:** Avoids editing a generated file or a stale copy.
- **How much it matters:** Medium; prevents silent divergence.
- **In VRG:** Szótár Igazságforrás; Planner 2 dual source of truth.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, M) · **Prompt text enough?** yes
- **Scores:** importance 3 · change 2 · risk 3 · Kokpit today: no
- **Panel:** layer 4, advanced
- **Neighbours:** [Repo](#repo) · [Context start](#ctx-start)

<a id="group-capability"></a>
## Capabilities

What it can use: tools, MCP, connectors, skills, plugins, hooks, mods.

<a id="tools"></a>
### Tools ★

*Also:* built-in tools · --tools · allowedTools · tool list

- **What:** The actions the model can request: Read, Edit, Write, Bash, PowerShell, Grep, WebSearch, WebFetch, Agent, plus every MCP tool. The available set and the auto-approved set are separate settings.
- **Used for:** Shrinking the toolset is the most reliable way to make a role read-only.
- **How much it matters:** High; also token cost (every tool definition is in context).
- **In VRG:** Night terminal denies Edit/Write/NotebookEdit; agent `tools` frontmatter; Kokpit perm.* only asks.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 4 · change 2 · risk 4 · Kokpit today: partly (perm.*)
- **Panel:** layer 5, derived — perm.read -> no Edit/Write/NotebookEdit; no perm.web -> no WebSearch/WebFetch; agents.solo -> no Agent.
- **Neighbours:** [Permission rules](#perm-rules) · [MCP servers](#mcp) · [Subagent](#subagent)

<a id="mcp"></a>
### MCP servers ★

*Also:* MCPs · .mcp.json · Model Context Protocol · --mcp-config

- **What:** External tool servers the session connects to over the Model Context Protocol; each adds tools (and their descriptions to context).
- **Used for:** Domain tools: the Stack, Kódváros, Daniella stock, Cloudflare.
- **How much it matters:** High when the task needs the domain; pure overhead otherwise.
- **In VRG:** .mcp.json registers vrg-stack, kodvaros (+ vrg-daniella); shared/mcp-stdio.js core.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 4 · change 2 · risk 3 · Kokpit today: no
- **Panel:** layer 5, derived — Task domain: parts / stock -> vrg-daniella; repo questions -> vrg-stack; else only what .mcp.json loads.
- **Neighbours:** [Connectors](#connectors) · [Tools](#tools) · [Plugins](#plugins) · [Retrieval / knowledge graph](#retrieval)

<a id="connectors"></a>
### Connectors ★

*Also:* claude.ai connectors · remote MCP · Drive, M365, Slack

- **What:** Account-level remote MCP servers (Google Drive, Microsoft 365, Cloudflare, …) enabled per session in the app.
- **Used for:** Reaching the user's cloud data.
- **How much it matters:** Medium; high privacy risk (data leaves the machine, and mail/doc content is untrusted input).
- **In VRG:** Session connector toggles in the desktop app; not in the Kokpit.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 3 · change 2 · risk 4 · Kokpit today: no
- **Panel:** layer 5, derived — privacy on -> off unless named; task names a service -> that one on; datafence on whenever one reads mail or docs.
- **Neighbours:** [MCP servers](#mcp) · [Client data / privacy](#privacy) · [Data fence](#prompt-injection)

<a id="plugins"></a>
### Plugins

*Also:* marketplace · plugin:name

- **What:** Installable bundles of skills, agents, hooks, MCP servers and commands.
- **Used for:** Adding a whole capability at once.
- **How much it matters:** Medium; each adds context and possibly hooks.
- **In VRG:** Kokpit attachments plugin:name; ModKit mods are plugins.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 3 · change 1 · risk 3 · Kokpit today: partly (attachments)
- **Panel:** layer 5, advanced
- **Neighbours:** [Skills](#skills) · [Mods](#mods) · [Hooks](#hooks) · [MCP servers](#mcp)

<a id="skills"></a>
### Skills ★

*Also:* SKILL.md · /skill-name

- **What:** Folders with a SKILL.md (+ files); the description loads at start, the body when invoked by the user (/name) or chosen by the model.
- **Used for:** Procedures that should load only when needed (Daniella lookup, Dev Night, deploy checklist).
- **How much it matters:** High for repeatable procedures; cheap in context.
- **In VRG:** daniella, dev-night, torony skills; Kokpit attachments skills.
- **Who sets it:** derived · **Mechanism:** 2 CLAUDE.md / rules / memory / skill (all: M, S, P) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 2 · Kokpit today: yes (attachments: skills)
- **Panel:** layer 5, derived — Task keyword -> skill: parts/stock -> daniella; Dev Night/devline -> dev-night or torony.
- **Neighbours:** [Slash commands](#slash-commands) · [Plugins](#plugins) · [Codephrase](#codephrase)

<a id="slash-commands"></a>
### Slash commands

*Also:* /compact · /model · /effort · custom commands

- **What:** Typed commands that change the session (/model, /effort, /permissions) or expand into a prompt (skills, custom commands).
- **Used for:** Quick mid-session changes.
- **How much it matters:** Medium.
- **In VRG:** Codephrases are the VRG equivalent typed as text.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 3 · change 3 · risk 2 · Kokpit today: no
- **Panel:** info
- **Neighbours:** [Skills](#skills) · [Codephrase](#codephrase)

<a id="hooks"></a>
### Hooks ★

*Also:* SessionStart · UserPromptSubmit · PreToolUse · PostToolUse · Stop · PreCompact · WorktreeCreate

- **What:** Handlers (command, HTTP, MCP tool, prompt, subagent) that run at fixed lifecycle events; they can block, add context or change behaviour deterministically, regardless of what the model decides.
- **Used for:** Anything that must happen every time: the Előszűrő dressing, the Stack banner, the fence, a test gate on Stop.
- **How much it matters:** Very high for enforcement; zero chance the model forgets.
- **In VRG:** Prefilter/hook.js (UserPromptSubmit), Stack/hook.js (SessionStart), fence.js (PreToolUse); Kokpit Útvonal "Hookok" station shows them.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: H, S) · **Prompt text enough?** no
- **Scores:** importance 5 · change 1 · risk 4 · Kokpit today: partly (Útvonal Hookok)
- **Panel:** layer 5, derived — Fence on -> PreToolUse fence hook; unattended -> Stop hook checks sentinel; VRG repo -> Prefilter + Stack hooks.
- **Neighbours:** [Mods](#mods) · [Fence](#fence) · [Blocks](#blocks) · [Settings layers / precedence](#settings-layers)

<a id="mods"></a>
### Mods (ModKit)

*Also:* vrg-guard · vrg-band · vrg-link · mod profile

- **What:** Claude Code plugins built as sensors and actuators inside each session: guard (rules), band (status), link (reports, andon); grouped in profiles, with switchable blocks.
- **Used for:** Per-session enforcement and live state.
- **How much it matters:** High for unattended and multi-session work.
- **In VRG:** ModKit/, ModKit/profiles (vrg-mod-profile v1), Vezérlőmező Modok station.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: H) · **Prompt text enough?** no
- **Scores:** importance 4 · change 1 · risk 3 · Kokpit today: partly (Vezérlőmező Modok)
- **Panel:** layer 5, derived — Profile from harness role (founder-local, night, …); vrg-link on for unattended or remote.
- **Neighbours:** [Hooks](#hooks) · [Blocks](#blocks) · [Plugins](#plugins) · [Status line / band](#statusline)

<a id="workflows"></a>
### Workflows (dynamic multi-agent scripts)

*Also:* ultracode · .claude/workflows

- **What:** Scripts that orchestrate many subagents deterministically.
- **Used for:** Big fan-out reviews and builds.
- **How much it matters:** Medium; costly (G3 above five agents).
- **In VRG:** Council charter (workflows over five agents = G3).
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 3 · change 1 · risk 3 · Kokpit today: no
- **Panel:** layer 6, advanced
- **Neighbours:** [Subagent](#subagent) · [Agent team / teammates](#agent-team) · [Budget class](#budget-class)

<a id="web"></a>
### Web access

*Also:* WebSearch · WebFetch · perm.web

- **What:** Searching and reading the web from the session.
- **Used for:** Research, current docs.
- **How much it matters:** Medium; injection and privacy risk.
- **In VRG:** Kokpit perm.web; CLAUDE.md Daniella fallback rule; Council G2 for worker web use.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, S) · **Prompt text enough?** partial
- **Scores:** importance 3 · change 3 · risk 3 · Kokpit today: yes (perm.web)
- **Panel:** layer 5, user — task research -> on; privacy on -> on only without client data in queries.
- **Neighbours:** [Data fence](#prompt-injection) · [Client data / privacy](#privacy) · [Tools](#tools)

<a id="browser"></a>
### Browser and computer control

*Also:* built-in browser · Claude in Chrome · computer use · preview

- **What:** Driving a browser pane, the user's Chrome or the desktop.
- **Used for:** Checking a UI change, filling a form.
- **How much it matters:** Medium; high risk on real accounts.
- **In VRG:** Kokpit check.browser; CLAUDE.md "serve the folder, read computed styles".
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S, P) · **Prompt text enough?** partial
- **Scores:** importance 2 · change 2 · risk 4 · Kokpit today: partly (check.browser)
- **Panel:** layer 5, advanced — UI change + verification on -> built-in browser on localhost.
- **Neighbours:** [Verification](#verification) · [Web access](#web)

<a id="statusline"></a>
### Status line / band

*Also:* vrg-band · claude-hud · terminal colour

- **What:** A line under the prompt that shows the work point, branch, changes, context fill, cost.
- **Used for:** Seeing where you are at a glance.
- **How much it matters:** Low to set; high in preventing wrong-place work.
- **In VRG:** vrg-band (backup-alarm, copy-alarm locked), terminals band.js.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: S, H) · **Prompt text enough?** no
- **Scores:** importance 2 · change 1 · risk 1 · Kokpit today: no
- **Panel:** layer 5, derived — From the terminal type (colour, band).
- **Neighbours:** [Mods](#mods) · [Work point](#workpoint)

<a id="group-execution"></a>
## Execution and effort

Which model, how hard, how long, how parallel, how much money.

<a id="model"></a>
### Model

*Also:* --model · /model · haiku / sonnet / opus / fable

- **What:** Which model runs the session (and each subagent).
- **Used for:** Capability against cost.
- **How much it matters:** Very high for hard work; Sonnet was only 12 % cheaper on the night review because it took more turns.
- **In VRG:** Kokpit model.tier (also as --model); Előszűrő model suggestion; economy.json profiles; vrg-launch session.model.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 5 · change 3 · risk 2 · Kokpit today: yes (model.tier)
- **Panel:** layer 6, derived — Előszűrő suggestion by default (question -> haiku/sonnet; build/review -> opus); the user overrides.
- **Neighbours:** [Effort level / thinking depth](#effort) · [Budget class](#budget-class) · [Prefilter verdict](#prefilter)

<a id="effort"></a>
### Effort level / thinking depth

*Also:* --effort · /effort · low … max · ultrathink · gondolkodás mélysége

- **What:** How much the model reasons per step (low, medium, high, xhigh, max); prompt words like "think hard" nudge it, the setting sets it.
- **Used for:** Depth against cost and latency.
- **How much it matters:** High; max can overthink.
- **In VRG:** Kokpit model.effort (prompt text only); vrg-launch session.effort via a --settings file (VM-07); economy profiles.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S, P) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 2 · Kokpit today: partly (model.effort)
- **Panel:** layer 6, derived — Task: question -> low; fix/feature -> medium-high; review/security -> high-max; max -> G3.
- **Neighbours:** [Model](#model) · [Thinking triggers](#thinking-words) · [Budget class](#budget-class)

<a id="fast-mode"></a>
### Fast mode

*Also:* /fast

- **What:** Faster output on the same model.
- **Used for:** Interactive speed.
- **How much it matters:** Low.
- **In VRG:** None.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 1 · change 1 · risk 1 · Kokpit today: no
- **Panel:** layer 6, advanced
- **Neighbours:** [Model](#model)

<a id="budget"></a>
### Budget (cost, turns, keret)

*Also:* --max-budget-usd · --max-turns · maxTurns · keret

- **What:** How much work the run may spend: soft (prompt: small/medium/large) or hard (flags in headless runs, flight rules, usage-window budget).
- **Used for:** Prevents runaway runs.
- **How much it matters:** High for unattended; medium in chat.
- **In VRG:** Kokpit model.budget (text); economy.json budget + profiles (--max-budget-usd 5-9); Szótár Mérés dollárban.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, S, H) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 3 · Kokpit today: yes (model.budget)
- **Panel:** layer 6, derived — Attended -> soft text; unattended -> hard cap from the role profile (quality 9 $, small 5 $).
- **Neighbours:** [Stops](#stops) · [Flight rules](#flight-rules) · [Budget class](#budget-class) · [Deadline / timebox](#timebox)

<a id="timebox"></a>
### Deadline / timebox

*Also:* until · TIMEBOX · idő az órából

- **What:** A wall-clock limit for a run or a night.
- **Used for:** Unattended runs that must end by morning.
- **How much it matters:** Medium.
- **In VRG:** Driver `until`, partsDeadlineOffsetMin, finalGraceMin; Szótár TIMEBOX.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: P, H) · **Prompt text enough?** partial
- **Scores:** importance 3 · change 2 · risk 2 · Kokpit today: no
- **Panel:** layer 6, derived — Night -> 07:00 with a closing run; attended -> none.
- **Neighbours:** [Budget](#budget) · [Stops](#stops) · [Driver run](#driver)

<a id="parallel"></a>
### Parallelism

*Also:* párhuzamos részek · concurrent sessions · fan-out

- **What:** Running independent parts at the same time: subagents, side sessions, several devlines.
- **Used for:** Speed on independent work.
- **How much it matters:** Medium; costs bursts of tokens and needs one writer per file set.
- **In VRG:** Kokpit agents.parallel; Dev Night devlines; side sessions.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, S) · **Prompt text enough?** partial
- **Scores:** importance 3 · change 3 · risk 3 · Kokpit today: yes (agents.parallel)
- **Panel:** layer 6, user — Two writers on overlapping files -> separate worktrees, else refuse.
- **Neighbours:** [Subagent](#subagent) · [Side session](#side-session) · [Worktree](#worktree) · [Devline / work line](#devline)

<a id="background"></a>
### Background work

*Also:* run_in_background · background session · claude agents

- **What:** Commands or sessions that run detached and report when done.
- **Used for:** Long builds and tests; parallel sessions.
- **How much it matters:** Low-medium.
- **In VRG:** Kokpit agents.background; VM-24 lists `claude agents`.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, S) · **Prompt text enough?** partial
- **Scores:** importance 2 · change 2 · risk 1 · Kokpit today: yes (agents.background)
- **Panel:** layer 6, derived — perm.run on -> background for anything over 2 minutes.
- **Neighbours:** [Parallelism](#parallel)

<a id="headless"></a>
### Headless / print mode

*Also:* claude -p · --output-format json · Agent SDK · driver run

- **What:** A non-interactive run that takes one prompt and returns a result, with no one to answer prompts.
- **Used for:** Drivers, CI, scripts.
- **How much it matters:** High in that it changes many other settings (no approvals possible).
- **In VRG:** tools/driver run-driver.ps1; Kokpit "Driver-feladatsablon" export.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: S, H) · **Prompt text enough?** no
- **Scores:** importance 3 · change 1 · risk 3 · Kokpit today: partly (driver template export)
- **Panel:** layer 6, derived — Surface = night queue / driver -> headless, perm auto or dontAsk, --permission-prompts none, sentinel, caps.
- **Neighbours:** [Driver run](#driver) · [Sentinel / done marker](#sentinel) · [Permission mode](#perm-mode)

<a id="account"></a>
### Account / usage window

*Also:* A / B account · 5-hour window · rate limit

- **What:** Which signed-in account pays, and its usage window (e.g. 5 hours) after which runs are refused until reset.
- **Used for:** Spreading load; planning nights.
- **How much it matters:** Medium; a limit kills unattended runs mid-way.
- **In VRG:** env.js accounts A/B; VM-17 stop cleanly at the limit; vrg-launch session.account; G3 for the second account.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 3 · change 2 · risk 2 · Kokpit today: partly (Vezérlőmező)
- **Panel:** layer 6, advanced
- **Neighbours:** [Budget](#budget) · [Budget class](#budget-class)

<a id="group-lifecycle"></a>
## Sessions, threads and hand-offs

How work is cut into sessions, runs and lines, and carried between them.

<a id="session"></a>
### Session

*Also:* munkamenet · L2

- **What:** One Claude Code run with its own context, settings and transcript.
- **Used for:** The unit you configure and launch.
- **How much it matters:** Very high as the unit of configuration.
- **In VRG:** MULTI-LEVEL-CONTROL L2; SessionWatch; ccd sessions.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** n/a
- **Scores:** importance 5 · change 5 · risk 2 · Kokpit today: partly (Vezérlőmező)
- **Panel:** info
- **Neighbours:** [Thread](#thread) · [Turn](#turn) · [Transcript](#transcript) · [Launch pack](#launch-pack)

<a id="thread"></a>
### Thread ★

*Also:* conversation · work thread · szál · string

- **What:** Overloaded word. (1) A conversation; (2) a line of work followed across sessions (devline, String Board thread); (3) a parallel lane of agents in one session (the Kokpit "thread lanes").
- **Used for:** Pick the sense: continue a conversation, carry a work line, or split into lanes.
- **How much it matters:** Medium-high: "which thread is this" decides context and place.
- **In VRG:** Kokpit agents section (thread lanes); Stack T layer Füzértábla (String Board); GO codephrases name work threads.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, S) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 2 · Kokpit today: partly (agents.*)
- **Panel:** layer 1, user — Continuation words / codephrase -> existing work thread (ctx.prev, its work point); new topic -> new thread.
- **Neighbours:** [Devline / work line](#devline) · [Session](#session) · [Side session](#side-session) · [Handoff](#handoff)

<a id="turn"></a>
### Turn

*Also:* agentic turn

- **What:** One user message and everything the model does until it stops.
- **Used for:** The unit hooks (Stop) and limits act on.
- **How much it matters:** Low to set; cost tracks turns.
- **In VRG:** Night cost review: cost tracks turns.
- **Who sets it:** system · **Mechanism:** 0 none (harness/model decides; observe) (all: —) · **Prompt text enough?** n/a
- **Scores:** importance 3 · change 1 · risk 1 · Kokpit today: no
- **Panel:** info
- **Neighbours:** [Agentic loop](#loop) · [Stops](#stops)

<a id="loop"></a>
### Agentic loop

*Also:* gather -> act -> verify

- **What:** The cycle of gathering context, acting and verifying until done; most extension points plug into its phases.
- **Used for:** Explains where each setting acts.
- **How much it matters:** Concept.
- **In VRG:** Kokpit Útvonal draws the stations a prompt passes.
- **Who sets it:** system · **Mechanism:** 0 none (harness/model decides; observe) (all: —) · **Prompt text enough?** n/a
- **Scores:** importance 3 · change 1 · risk 1 · Kokpit today: no
- **Panel:** info
- **Neighbours:** [Harness / prompt harness](#harness) · [Hooks](#hooks) · [Turn](#turn)

<a id="devline"></a>
### Devline / work line

*Also:* munkavonal · lane · Dev Night line

- **What:** One line of development with its own branch, worktree and session, steered from the Tower and merged at the end.
- **Used for:** Parallel development.
- **How much it matters:** High in Dev Nights.
- **In VRG:** dev-night skill; Vezérlőmező work lanes (VM-13); DevLog L layer.
- **Who sets it:** user · **Mechanism:** 4 script / hook / mod / driver (all: H, S) · **Prompt text enough?** no
- **Scores:** importance 4 · change 2 · risk 3 · Kokpit today: partly (Vezérlőmező lanes)
- **Panel:** layer 2, derived — New devline -> worktree wt/<codename> from main, its own session, merge checklist.
- **Neighbours:** [Worktree](#worktree) · [Orchestrator](#orchestrator) · [Thread](#thread)

<a id="side-session"></a>
### Side session

*Also:* start_session · hand_off_to_session · linked session

- **What:** A separate session started from this one for a task of its own; reports back when it ends.
- **Used for:** Splitting off unrelated or parallel work.
- **How much it matters:** Medium.
- **In VRG:** Kokpit agents.session; this research is one.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S, P) · **Prompt text enough?** partial
- **Scores:** importance 3 · change 2 · risk 2 · Kokpit today: yes (agents.session)
- **Panel:** layer 6, user — Unrelated work found mid-task -> propose one.
- **Neighbours:** [Handoff](#handoff) · [Fork](#fork) · [Parallelism](#parallel)

<a id="handoff"></a>
### Handoff ★

*Also:* hand-off note · ATADAS.md · hand-over prompt · átadás

- **What:** What a session leaves so another (or a person) can continue: state, files, traps, next step; between environments, a self-contained copy-paste prompt.
- **Used for:** Every end of session; every cloud <-> H: move.
- **How much it matters:** High for continuity; cheap.
- **In VRG:** Kokpit hand.handoff, hand.next, hand.summary; CLAUDE.md "Handing a workline" rule; _handoff folder; GO-*.md.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, M) · **Prompt text enough?** yes
- **Scores:** importance 4 · change 3 · risk 2 · Kokpit today: yes (hand.*)
- **Panel:** layer 8, derived — Cloud session or work that continues elsewhere -> hand-over prompt; unattended -> handoff note + decisions list.
- **Neighbours:** [Report](#report) · [Transcript](#transcript) · [Side session](#side-session) · [Local vs cloud session](#cloud)

<a id="transcript"></a>
### Transcript ★

*Also:* session log · JSONL · recording

- **What:** The full record of a session (prompts, tool calls, results), kept as JSONL by the harness.
- **Used for:** Replay, search, cost analysis, and learning the user's habits.
- **How much it matters:** Not a setting for the run; the main raw input for Research 2. Contains secrets and client data risk.
- **In VRG:** SessionWatch, Munkavászon timeline, Stack S layer (every prompt the Founder typed), export_transcript.
- **Who sets it:** system · **Mechanism:** 0 none (harness/model decides; observe) (all: S) · **Prompt text enough?** n/a
- **Scores:** importance 3 · change 1 · risk 3 · Kokpit today: no
- **Panel:** info
- **Neighbours:** [Preference profile](#preferences) · [Cost and telemetry](#telemetry) · [Memory](#memory)

<a id="resume"></a>
### Resume / continue

*Also:* --resume · --continue

- **What:** Reopening a previous session with its context.
- **Used for:** Picking up where you left off.
- **How much it matters:** Low-medium; a fresh session with a handoff is often better.
- **In VRG:** Kokpit ctx.prev (asks to read the previous notes instead).
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 2 · change 2 · risk 2 · Kokpit today: partly (ctx.prev)
- **Panel:** layer 4, advanced
- **Neighbours:** [Handoff](#handoff) · [Thread](#thread)

<a id="checkpoint"></a>
### Checkpoints / milestones

*Also:* /rewind · mérföldkövek · status line per step

- **What:** Points to report or roll back to: the harness's file checkpoints (rewind), or one-line status at each milestone.
- **Used for:** Stepping in mid-run.
- **How much it matters:** Medium.
- **In VRG:** Kokpit meth.checkpoint.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, S) · **Prompt text enough?** partial
- **Scores:** importance 3 · change 2 · risk 2 · Kokpit today: yes (meth.checkpoint)
- **Panel:** layer 7, derived — Attended long task -> milestones on; remote -> on.
- **Neighbours:** [Method](#method) · [Approval / ask-first](#approval)

<a id="driver"></a>
### Driver run (Hajtómű)

*Also:* vrg-driver spec · night run · L3

- **What:** A queue of fresh headless sessions in roles, over worktrees, to a deadline, with retries and a closing run.
- **Used for:** Night and weekend work.
- **How much it matters:** High for unattended throughput.
- **In VRG:** tools/driver, tools/night, Hajtómű server 8817.
- **Who sets it:** user · **Mechanism:** 4 script / hook / mod / driver (all: H) · **Prompt text enough?** no
- **Scores:** importance 4 · change 1 · risk 4 · Kokpit today: partly (driver template export)
- **Panel:** layer 6, user
- **Neighbours:** [Headless / print mode](#headless) · [Sentinel / done marker](#sentinel) · [Deadline / timebox](#timebox) · [Programme](#programme)

<a id="programme"></a>
### Programme (Ütemterv)

*Also:* L4 · vrg-programme

- **What:** Which driver runs on which nights in what order within what budget.
- **Used for:** Multi-night plans.
- **How much it matters:** Low today (not built).
- **In VRG:** MULTI-LEVEL-CONTROL L4.
- **Who sets it:** user · **Mechanism:** 4 script / hook / mod / driver (all: H) · **Prompt text enough?** no
- **Scores:** importance 2 · change 1 · risk 3 · Kokpit today: no
- **Panel:** layer 6, advanced
- **Neighbours:** [Driver run](#driver) · [Scheduled tasks / loops](#schedule)

<a id="schedule"></a>
### Scheduled tasks / loops

*Also:* /loop · /schedule · cron · routines

- **What:** Runs that start on a timer, locally or in the cloud.
- **Used for:** Recurring checks.
- **How much it matters:** Low-medium.
- **In VRG:** VRG night anchor task (Windows scheduler).
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S, H) · **Prompt text enough?** no
- **Scores:** importance 2 · change 1 · risk 3 · Kokpit today: no
- **Panel:** layer 6, advanced
- **Neighbours:** [Programme](#programme) · [Headless / print mode](#headless)

<a id="remote"></a>
### Remote control / phone session

*Also:* Remote Control · VRG Remote · M22

- **What:** A local session steered from the phone or claude.ai.
- **Used for:** Work away from the desk.
- **How much it matters:** Medium; short answers and ask-before-delete matter.
- **In VRG:** Remote terminal (ask rules), Kokpit p.term.remote, target Telefon.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** no
- **Scores:** importance 3 · change 2 · risk 3 · Kokpit today: partly (p.term.remote, target)
- **Panel:** layer 2, user
- **Neighbours:** [Target surface](#surface) · [Approval / ask-first](#approval)

<a id="launch-pack"></a>
### Launch pack (Indítócsomag)

*Also:* vrg-launch v1 · saved launch

- **What:** One object holding prompt preset, work point, session settings, mod profile, fence and preflight: everything to start a session.
- **Used for:** The saved, measurable unit of configuration.
- **How much it matters:** High: the natural output format of a setup panel.
- **In VRG:** Vezérlőmező §1, control/launch/*.json, revisions measured (VM-14).
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: H) · **Prompt text enough?** no
- **Scores:** importance 4 · change 2 · risk 3 · Kokpit today: partly (Vezérlőmező packs)
- **Panel:** info — The panel's result.
- **Neighbours:** [Preset / template](#preset) · [Work point](#workpoint) · [Fence](#fence) · [Session](#session)

<a id="codephrase"></a>
### Codephrase (GO X)

*Also:* GO MAIN · GO PLANNER · brevity code · kódszó

- **What:** A short typed phrase that means "read GO-X.md and do what it says": a whole programme in two words.
- **Used for:** Resuming a known work line.
- **How much it matters:** High in this repo: one phrase selects context, place and plan.
- **In VRG:** CLAUDE.md Codephrases; Előszűrő detects them (signal kind codephrase).
- **Who sets it:** user · **Mechanism:** 2 CLAUDE.md / rules / memory / skill (all: M, P) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 2 · Kokpit today: no
- **Panel:** layer 1, user — Codephrase -> work point, ctx-start (its GO file), machine (GO KAPOCS -> laptop).
- **Neighbours:** [Brevity codes](#brevity-code) · [Skills](#skills) · [Context start](#ctx-start) · [Prefilter verdict](#prefilter)

<a id="sequence"></a>
### Prompt sequence

*Also:* közbeszúrt prompt · utóprompt · follow-up

- **What:** Prompts queued to send while the first runs or after it finishes.
- **Used for:** Planned corrections and follow-ups.
- **How much it matters:** Low-medium.
- **In VRG:** Kokpit Prompts in sequence.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** n/a
- **Scores:** importance 2 · change 2 · risk 1 · Kokpit today: yes (sequence)
- **Panel:** layer 9, advanced
- **Neighbours:** [Turn](#turn)

<a id="group-output"></a>
## Method, verification and output

How it works, how it checks, what comes back.

<a id="method"></a>
### Method

*Also:* munkamódszer · plan first · small steps · TDD · root cause

- **What:** How to proceed: plan first, plan for approval, small steps, test first, root cause, 2–3 options, assume and go, milestones, all the way without asking.
- **Used for:** Shapes the run more than any persona.
- **How much it matters:** High.
- **In VRG:** Kokpit meth.*; Szótár method family.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 4 · change 3 · risk 2 · Kokpit today: yes (meth.*)
- **Panel:** layer 7, derived — fix -> root + tdd; feature -> plan + steps; plan -> options + approve; unattended -> auto + assume (no asking possible).
- **Neighbours:** [Verification](#verification) · [Plan mode](#plan-mode) · [Task type / intent](#task-type)

<a id="verification"></a>
### Verification

*Also:* ellenőrzés · tests · lint · browser check · self-review

- **What:** How the result is proven: run tests, add a test, lint, check in a browser, self-review, try to refute, edge cases, say what was not checked.
- **Used for:** Separates built from verified.
- **How much it matters:** Very high; the prompt asks, a Stop hook or CI can enforce.
- **In VRG:** Kokpit check.*; Szótár BASELINE / KNOWN-RED; driver baselines (VM-20).
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, H) · **Prompt text enough?** partial
- **Scores:** importance 5 · change 3 · risk 3 · Kokpit today: yes (check.*)
- **Panel:** layer 7, derived — Edits + perm.run -> check.tests + check.unverified; UI change -> check.browser; unattended -> + adversary + baseline.
- **Neighbours:** [Success criteria / definition of done](#success) · [Independent reviewer / red team](#reviewer) · [Method](#method)

<a id="output-form"></a>
### Output form

*Also:* kimenet formája · length · bullets · table · code only

- **What:** The shape of the answer: length, bullets, table, code only, change list, file report, page, language.
- **Used for:** Getting a usable result.
- **How much it matters:** Medium-high for usability, low for correctness.
- **In VRG:** Kokpit out.* (tail slot: read last, kept best).
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, S) · **Prompt text enough?** yes
- **Scores:** importance 4 · change 4 · risk 1 · Kokpit today: yes (out.*)
- **Panel:** layer 8, user — Surface phone -> short; review -> bullets by severity; research -> table + report.
- **Neighbours:** [Report](#report) · [Language](#language) · [Prompt structure](#structure)

<a id="report"></a>
### Report

*Also:* report.md · SITREP · BLUF · AAR · jelentés

- **What:** A written result kept beside or instead of the chat answer.
- **Used for:** Work that someone reads later.
- **How much it matters:** Medium.
- **In VRG:** Kokpit out.report, hand.log; Szótár report.md, SITREP, AAR.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 3 · change 3 · risk 1 · Kokpit today: yes (out.report, hand.log)
- **Panel:** layer 8, derived — Research / unattended -> report file; question -> none.
- **Neighbours:** [Handoff](#handoff) · [Output form](#output-form)

<a id="artifact"></a>
### Artifact / published page

*Also:* claude.ai artifact · out.page · Archive

- **What:** A page the work produces for viewing or sharing.
- **Used for:** Explainers, boards, mockups.
- **How much it matters:** Low-medium; publishing is outward-facing.
- **In VRG:** Kokpit out.page; CLAUDE.md Archive rule.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, M) · **Prompt text enough?** partial
- **Scores:** importance 2 · change 2 · risk 3 · Kokpit today: partly (out.page)
- **Panel:** layer 8, advanced — Any one-shot page -> Archive entry (house rule).
- **Neighbours:** [Output form](#output-form)

<a id="language"></a>
### Language

*Also:* magyar felület · angol válasz · rule.hu

- **What:** The language of answers and of user-facing text versus code and commits.
- **Used for:** Every task.
- **How much it matters:** Medium.
- **In VRG:** Kokpit rule.hu, out.en; repo convention: body English, UI names Hungarian.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, M) · **Prompt text enough?** yes
- **Scores:** importance 3 · change 2 · risk 1 · Kokpit today: yes (rule.hu, out.en)
- **Panel:** layer 8, derived — Learned from the user's prompt language (Research 2); job -> Hungarian.
- **Neighbours:** [Output form](#output-form) · [Preference profile](#preferences)

<a id="group-changes"></a>
## Change control

What happens to the changes: diff, commit, push, PR, delete, backup.

<a id="changes"></a>
### Changes ★

*Also:* diff · working tree changes · uncommitted work · változások

- **What:** What the session modified: the diff, its size, where it sits (uncommitted, committed, pushed) and how it is reported.
- **Used for:** Review and recovery.
- **How much it matters:** High: uncommitted work in the wrong place is the most common loss.
- **In VRG:** Kokpit out.diff, rule.minimal; vrg-git status counts; Vezérlőmező preflight (uncommitted warning); vrg-band counts.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P, H) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 4 · Kokpit today: yes (out.diff, rule.minimal)
- **Panel:** layer 8, derived — Edits on -> change list at the end; worktree -> merge checklist.
- **Neighbours:** [Commit](#commit) · [Scope](#scope) · [Checkpoints / milestones](#checkpoint)

<a id="commit"></a>
### Commit

*Also:* perm.commit · commit message · attribution

- **What:** Recording the change on the current branch.
- **Used for:** Saving work in a reviewable step.
- **How much it matters:** High.
- **In VRG:** Kokpit perm.commit, rule.nogit, hand.commitmsg; vrg-git S; commit trailer.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, S, H) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 3 · risk 3 · Kokpit today: yes (perm.commit, rule.nogit)
- **Panel:** layer 8, user — Worktree -> commit on; main checkout question -> off.
- **Neighbours:** [Push](#push) · [Changes](#changes) · [Secrets](#secrets)

<a id="push"></a>
### Push

*Also:* perm.push · never --force

- **What:** Sending commits to a remote.
- **Used for:** Sharing and backup.
- **How much it matters:** Very high risk (outward-facing, hard to undo).
- **In VRG:** Kokpit perm.push (never main, never --force); deny rules; vrg-git launcher-collect.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S, P, H) · **Prompt text enough?** no
- **Scores:** importance 4 · change 2 · risk 5 · Kokpit today: yes (perm.push)
- **Panel:** layer 8, user — Default off; on only to the worktree's own branch; --force always denied.
- **Neighbours:** [Branch](#branch) · [Pull request / merge](#pr) · [Approval / ask-first](#approval)

<a id="pr"></a>
### Pull request / merge

*Also:* PR · merge checklist

- **What:** Proposing and merging a branch into main.
- **Used for:** Bringing worktree work home.
- **How much it matters:** Medium-high.
- **In VRG:** Vezérlőmező merge checklist (VM-13); Dev Night merge rules.
- **Who sets it:** derived · **Mechanism:** 3 settings / flag / slash command / app (all: S, P) · **Prompt text enough?** partial
- **Scores:** importance 3 · change 2 · risk 3 · Kokpit today: no
- **Panel:** layer 8, derived — Worktree + push allowed -> offer a PR; never merge without the user.
- **Neighbours:** [Worktree](#worktree) · [Push](#push)

<a id="delete"></a>
### Delete / irreversible actions

*Also:* perm.delete · rm · Remove-Item

- **What:** Removing files or data; any step that cannot be undone.
- **Used for:** Cleanup.
- **How much it matters:** Very high risk.
- **In VRG:** Kokpit perm.delete, perm.ask; Ops/Remote ask rules; BACKUP "nothing is lost" archive.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: P, S) · **Prompt text enough?** partial
- **Scores:** importance 4 · change 2 · risk 5 · Kokpit today: yes (perm.delete, perm.ask)
- **Panel:** layer 3, user — Default ask; unattended -> deny.
- **Neighbours:** [Approval / ask-first](#approval) · [Permission rules](#perm-rules) · [Backup copy guard](#backup)

<a id="install"></a>
### Dependencies / install

*Also:* perm.install · rule.nodeps

- **What:** Adding packages or tools.
- **Used for:** When the task needs a library.
- **How much it matters:** Medium; supply-chain and reproducibility risk.
- **In VRG:** Kokpit perm.install / rule.nodeps; Vendor pins (tags, sha512).
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, S) · **Prompt text enough?** partial
- **Scores:** importance 3 · change 2 · risk 3 · Kokpit today: yes (perm.install, rule.nodeps)
- **Panel:** layer 3, user — Default off (rule.nodeps); research spikes may allow.
- **Neighbours:** [Permission rules](#perm-rules) · [Scope](#scope)

<a id="backup"></a>
### Backup copy guard

*Also:* backup remote · bare repo · backup-cd

- **What:** The rule that the backup is pushed to, never worked in.
- **Used for:** Avoiding the backup-copy accident.
- **How much it matters:** Very high risk, never changed.
- **In VRG:** CLAUDE.md; vrg-guard backup-cd (locked); vrg-band backup-alarm (locked).
- **Who sets it:** system · **Mechanism:** 4 script / hook / mod / driver (all: H, M) · **Prompt text enough?** no
- **Scores:** importance 3 · change 1 · risk 5 · Kokpit today: no
- **Panel:** layer 2, locked — Always on.
- **Neighbours:** [Repo](#repo) · [Blocks](#blocks)

<a id="group-craft"></a>
## Prompt craft and powerwords

The words and the shape of the prompt itself.

<a id="harness"></a>
### Harness / prompt harness ★

*Also:* agent harness · scaffolding · Kokpit

- **What:** Two senses. (1) Agent harness: the software around the model that runs the loop, tools, context, permissions, hooks and session state (Claude Code itself). (2) Prompt harness: the configured wrapping a builder puts around one request (the Kokpit's dressed prompt + settings).
- **Used for:** Naming the whole thing the panel configures.
- **How much it matters:** The umbrella; agent = model + harness.
- **In VRG:** PromptHarness/ (Kokpit) builds sense 2; the Vezérlőmező joins it with place and session (sense 1 settings).
- **Who sets it:** derived · **Mechanism:** 0 none (harness/model decides; observe) (all: P, M, S, H) · **Prompt text enough?** n/a
- **Scores:** importance 5 · change 1 · risk 2 · Kokpit today: yes (all)
- **Panel:** info
- **Neighbours:** [Agentic loop](#loop) · [Launch pack](#launch-pack) · [Preset / template](#preset)

<a id="preset"></a>
### Preset / template

*Also:* sablon · p.* · vrg-harness-preset · L1

- **What:** A saved switch combination (Promptlap) for an everyday job.
- **Used for:** One click instead of twenty.
- **How much it matters:** High: the unit Research 2 should learn and propose.
- **In VRG:** catalog.js PRESETS (9 + 7 terminal ones), user templates, URL #k=.
- **Who sets it:** user · **Mechanism:** 3 settings / flag / slash command / app (all: S) · **Prompt text enough?** n/a
- **Scores:** importance 4 · change 4 · risk 2 · Kokpit today: yes (p.*)
- **Panel:** layer 1, user — Research 2: suggest from the learned preference profile and the request.
- **Neighbours:** [Switch](#switch) · [Launch pack](#launch-pack) · [Preference profile](#preferences)

<a id="switch"></a>
### Switch (Kapcsoló)

*Also:* L0 · option

- **What:** One rule or method line the user toggles; each writes a fixed text into a slot.
- **Used for:** The atom of the Kokpit.
- **How much it matters:** Concept.
- **In VRG:** catalog.js options.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 3 · change 4 · risk 1 · Kokpit today: yes (all)
- **Panel:** info
- **Neighbours:** [Preset / template](#preset) · [Conflicts](#conflicts) · [Placement](#placement)

<a id="conflicts"></a>
### Conflicts (excludes / requires / soft)

*Also:* ütközések · Helyette

- **What:** Rules between switches: opposites block each other, some need others, some combinations work against each other.
- **Used for:** Keeps the dressed prompt self-consistent.
- **How much it matters:** Medium.
- **In VRG:** engine.js; catalog excludes / requires / soft.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** n/a
- **Scores:** importance 3 · change 1 · risk 2 · Kokpit today: yes (engine)
- **Panel:** info — Also needed across levels: a text switch must not contradict the enforced mode (perm.edit text with plan mode).
- **Neighbours:** [Switch](#switch) · [Priorities / trade-offs](#tradeoff)

<a id="prefilter"></a>
### Prefilter verdict (Előszűrő)

*Also:* context / independent / unsure · dressing header

- **What:** An offline judgement before a session starts: does the request lean on the VRG world or not; its intent; a model tier; a short header and expected-output line around the user's text.
- **Used for:** Every prompt in the repo, automatically.
- **How much it matters:** High: it is the existing automatic deriver for context, model and intent.
- **In VRG:** Prefilter/ (UserPromptSubmit hook), shown as an Útvonal station.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: H) · **Prompt text enough?** no
- **Scores:** importance 4 · change 5 · risk 2 · Kokpit today: partly (Útvonal Előszűrő)
- **Panel:** layer 4, derived
- **Neighbours:** [Context start](#ctx-start) · [Task type / intent](#task-type) · [Model](#model) · [Codephrase](#codephrase)

<a id="powerword"></a>
### Powerword ★

*Also:* strong word · ultrathink · BLUF · DECIDED · YAGNI

- **What:** A short word or phrase with an outsized, reliable effect because the model knows its meaning well (YAGNI, BLUF, RED/GREEN, PREMORTEM) or the harness treats it specially (ultrathink).
- **Used for:** Packing a method into one token.
- **How much it matters:** Medium; strong when well known, noise when invented.
- **In VRG:** Szótár (105 entries, strength powerword / strong / weak).
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 3 · change 3 · risk 2 · Kokpit today: partly (Szótár)
- **Panel:** layer 9, advanced
- **Neighbours:** [Brevity codes](#brevity-code) · [Thinking triggers](#thinking-words) · [Instruction strength](#imperative-strength)

<a id="brevity-code"></a>
### Brevity codes (Tower words)

*Also:* LINE · LAND · SITREP · GUARD · FREE · REC

- **What:** House words defined once (in a skill or CLAUDE.md) that stand for a protocol step.
- **Used for:** Fast steering of many sessions.
- **How much it matters:** Low-medium; only works where defined.
- **In VRG:** Szótár codeword family.
- **Who sets it:** user · **Mechanism:** 2 CLAUDE.md / rules / memory / skill (all: M, P) · **Prompt text enough?** partial
- **Scores:** importance 2 · change 2 · risk 2 · Kokpit today: no
- **Panel:** layer 9, advanced
- **Neighbours:** [Codephrase](#codephrase) · [Powerword](#powerword)

<a id="imperative-strength"></a>
### Instruction strength

*Also:* must / should / prefer · csak · kezdd · over-harnessing

- **What:** How hard a line is worded; hard words everywhere over-harness the model and make it brittle.
- **Used for:** Rules hard, guidelines soft.
- **How much it matters:** Medium.
- **In VRG:** catalog.js header ("Kezdd", "javasolt" where a hard "csak" would over-harness).
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 3 · change 2 · risk 2 · Kokpit today: partly (rule vs guide)
- **Panel:** layer 9, derived — Rules section = hard; guidelines = soft; derived from which section a line sits in.
- **Neighbours:** [Constraints / hard rules](#constraints) · [Guidelines](#guidelines)

<a id="placement"></a>
### Placement (slot order)

*Also:* head / pre / mid / post / tail · recency

- **What:** Where a line sits in the prompt: role first, context and rules before the request, method after, output and hand-off last (read last, kept best).
- **Used for:** Same words, better adherence.
- **How much it matters:** Low-medium.
- **In VRG:** catalog.js SLOTS; Pro level can move sections.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 3 · change 1 · risk 1 · Kokpit today: yes (slots)
- **Panel:** layer 9, derived — Automatic from the section.
- **Neighbours:** [Prompt structure](#structure)

<a id="structure"></a>
### Prompt structure

*Also:* plain / headings / XML tags · tech.structure

- **What:** The layout of the finished prompt.
- **Used for:** Long prompts with many parts.
- **How much it matters:** Low-medium; XML helps long, mixed prompts.
- **In VRG:** Kokpit tech.structure slider.
- **Who sets it:** derived · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 3 · change 2 · risk 1 · Kokpit today: yes (tech.structure)
- **Panel:** layer 9, derived — Short -> plain; many sections -> headings; attachments and data -> XML.
- **Neighbours:** [Placement](#placement)

<a id="examples"></a>
### Examples (few-shot)

*Also:* tech.examples

- **What:** Samples in the prompt that show the wanted form.
- **Used for:** Formats that are easier shown than described.
- **How much it matters:** Medium; the model copies form and sometimes content.
- **In VRG:** Kokpit tech.examples.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 3 · change 2 · risk 1 · Kokpit today: yes (tech.examples)
- **Panel:** layer 9, advanced
- **Neighbours:** [Prompt structure](#structure)

<a id="restate"></a>
### Restate / goal-first / BLUF

*Also:* tech.restate · tech.first

- **What:** Asking the model to restate the task first, or to put the result in its first line.
- **Used for:** Catching misunderstandings early; scannable answers.
- **How much it matters:** Low-medium.
- **In VRG:** Kokpit tech.restate, tech.first; Szótár BLUF.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 2 · change 2 · risk 1 · Kokpit today: yes (tech.restate, tech.first)
- **Panel:** layer 9, advanced
- **Neighbours:** [Goal](#goal) · [Output form](#output-form)

<a id="thinking-words"></a>
### Thinking triggers

*Also:* think hard · ultrathink · gondold végig alaposan

- **What:** Prompt words that ask for deeper reasoning; the effort setting is the real control.
- **Used for:** One hard step inside an easy task.
- **How much it matters:** Low-medium.
- **In VRG:** Kokpit model.effort texts; Szótár ultrathink.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, S) · **Prompt text enough?** partial
- **Scores:** importance 2 · change 2 · risk 1 · Kokpit today: partly (model.effort)
- **Panel:** layer 9, advanced
- **Neighbours:** [Effort level / thinking depth](#effort) · [Powerword](#powerword)

<a id="noyes"></a>
### Anti-sycophancy

*Also:* ne bólogass · tech.noyes · say when I am wrong

- **What:** Telling the model to disagree when the request or assumption is wrong.
- **Used for:** Reviews, plans, decisions.
- **How much it matters:** Medium.
- **In VRG:** Kokpit tech.noyes, guide.honest.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P, M) · **Prompt text enough?** yes
- **Scores:** importance 3 · change 2 · risk 1 · Kokpit today: yes (tech.noyes)
- **Panel:** layer 7, derived — review / plan / reviewer role -> on.
- **Neighbours:** [Guidelines](#guidelines) · [Independent reviewer / red team](#reviewer)

<a id="custom-line"></a>
### Custom line

*Also:* ＋ Saját sor

- **What:** The user's own text added to any section.
- **Used for:** Anything the catalog lacks.
- **How much it matters:** Medium; also the best signal of missing switches for Research 2.
- **In VRG:** Kokpit ＋ Saját sor.
- **Who sets it:** user · **Mechanism:** 1 prompt text (all: P) · **Prompt text enough?** yes
- **Scores:** importance 2 · change 3 · risk 1 · Kokpit today: yes (custom)
- **Panel:** layer 9, user
- **Neighbours:** [Switch](#switch) · [Preference profile](#preferences)

<a id="prefill"></a>
### Prefill (response start)

*Also:* assistant prefill

- **What:** In the raw API, starting the model's reply with fixed text. Not available in Claude Code sessions.
- **Used for:** API apps only.
- **How much it matters:** None here.
- **In VRG:** None.
- **Who sets it:** system · **Mechanism:** 0 none (harness/model decides; observe) (all: —) · **Prompt text enough?** n/a
- **Scores:** importance 1 · change 1 · risk 1 · Kokpit today: no
- **Panel:** info
- **Neighbours:** [Prompt structure](#structure)

<a id="group-observe"></a>
## Observability and learning

What is measured afterwards and fed back; the bridge to Research 2.

<a id="telemetry"></a>
### Cost and telemetry

*Also:* tokens · cost · context fill · SessionWatch

- **What:** Measured tokens, money, turns and context per run.
- **Used for:** Tuning budgets and models.
- **How much it matters:** Medium; the evidence for every budget rule.
- **In VRG:** SessionWatch/prices.json, VM-23 telemetry, economy spend.tsv.
- **Who sets it:** system · **Mechanism:** 0 none (harness/model decides; observe) (all: H) · **Prompt text enough?** n/a
- **Scores:** importance 3 · change 1 · risk 1 · Kokpit today: partly (Vezérlőmező)
- **Panel:** info
- **Neighbours:** [Budget](#budget) · [Run record and verdict](#run-record)

<a id="run-record"></a>
### Run record and verdict

*Also:* vrg-run · vrg-launch-run · verdict

- **What:** A record per run (turns, refusals, stops, cost) with the user's verdict (tests pass, rework).
- **Used for:** Comparing preset revisions; feeding Research 2 with labelled outcomes.
- **How much it matters:** Medium now, high for learning.
- **In VRG:** VM-14, VM-36.
- **Who sets it:** system · **Mechanism:** 4 script / hook / mod / driver (all: H) · **Prompt text enough?** n/a
- **Scores:** importance 3 · change 1 · risk 1 · Kokpit today: partly (Vezérlőmező)
- **Panel:** info
- **Neighbours:** [Evals / measured packs](#evals) · [Preference profile](#preferences) · [Cost and telemetry](#telemetry)

<a id="evals"></a>
### Evals / measured packs

*Also:* pack revisions · A/B of presets

- **What:** Running the same task under two configurations and comparing outcomes.
- **Used for:** Proving a switch helps.
- **How much it matters:** Medium.
- **In VRG:** VM-14 (rev = sha256 of the configuration), VM-15 learn proposals.
- **Who sets it:** user · **Mechanism:** 4 script / hook / mod / driver (all: H) · **Prompt text enough?** n/a
- **Scores:** importance 3 · change 1 · risk 1 · Kokpit today: partly (Vezérlőmező)
- **Panel:** info
- **Neighbours:** [Run record and verdict](#run-record) · [Preset / template](#preset)

<a id="signals"></a>
### Divergence signals and refusals

*Also:* guard refusals · permission_denials · Divergencia

- **What:** Counted events that show a config is wrong: denied commands, guard refusals, drift between plan and result.
- **Used for:** Loosening or tightening rules from evidence.
- **How much it matters:** Medium (night 2: 225 denials).
- **In VRG:** Divergence/, economy.js denied, vrg-guard counter.
- **Who sets it:** system · **Mechanism:** 0 none (harness/model decides; observe) (all: H) · **Prompt text enough?** n/a
- **Scores:** importance 2 · change 1 · risk 1 · Kokpit today: partly (Vezérlőmező)
- **Panel:** info
- **Neighbours:** [Run record and verdict](#run-record) · [Permission rules](#perm-rules)

<a id="notifications"></a>
### Notifications

*Also:* Notification hook · push · toast

- **What:** Telling the user that a session waits, finished or failed.
- **Used for:** Unattended and remote work.
- **How much it matters:** Low-medium.
- **In VRG:** vrg-link toasts; M75 phone notifications.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: S, H) · **Prompt text enough?** no
- **Scores:** importance 2 · change 1 · risk 1 · Kokpit today: no
- **Panel:** layer 6, derived — Unattended or remote -> on (silent at night unless blocked).
- **Neighbours:** [Andon](#andon) · [Remote control / phone session](#remote)

<a id="preferences"></a>
### Preference profile

*Also:* learned habits · user model · Research 2

- **What:** Categories learned from how the user writes and corrects prompts, used to preset the panel (permissions, worktree, output, language).
- **Used for:** Fewer choices per launch.
- **How much it matters:** High once it exists; risk: a wrong habit silently becomes a default.
- **In VRG:** Not built (Research 2). Inputs: Stack S layer, transcripts, memory feedback entries, custom lines, run verdicts.
- **Who sets it:** derived · **Mechanism:** 4 script / hook / mod / driver (all: H, M) · **Prompt text enough?** n/a
- **Scores:** importance 4 · change 1 · risk 3 · Kokpit today: no
- **Panel:** info — May preset user-facing and derived items in layers 4–9 freely; in layers 1–3 it may only suggest; never locked items.
- **Neighbours:** [Memory](#memory) · [Transcript](#transcript) · [Preset / template](#preset) · [Guidelines](#guidelines) · [Run record and verdict](#run-record)

