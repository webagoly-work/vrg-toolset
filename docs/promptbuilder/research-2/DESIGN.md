# PromptBuilder Research 2 — Design: Tanult preferenciák (learned preferences)

*How the PromptBuilder learns the Founder's prompt habits and turns them into configuration. Working name: **Tanult** (learned).
Builds on Research 1: layers 1–9, facing (user / advanced / derived / locked / info), derivation rules R1–R15. 2026-12-21.*

## 1. The loop in one picture

```
 prompt typed ──► Előszűrő (words) ──► categories: act · work class · pillar · signals
      │                                          │
      │                       Kokpit / panel shows suggestions ◄── profile (pb-profile v1)
      │                                          │                        ▲
      ▼                                          ▼                        │
 user picks / overrides / answers ──► event log (pb-events v1) ──► pb-learn (fold, decay, gate)
      │
      ▼
 vrg-launch v1 pack (dressed prompt + settings + command line + fence)  ── unchanged R1 output
```

Three parts are new: **the event log**, **the learner**, and **the gate** that decides what a learned value may do. Everything
else (the Előszűrő, the Kokpit, the launch pack) exists.

## 2. The vocabulary: four axes

### 2.1 Axis A — Turn act (every prompt)

What the prompt *does* in the conversation. Detected by words and shape; extends `Prefilter/rules.json`.

| Act | id | Word / shape cues (HU · EN) | Learner uses it as |
|---|---|---|---|
| Open a task | `act.open` | first prompt of a session; imperative + object; a codephrase | **the key event**: config is chosen here |
| Continue | `act.continue` | `folytasd`, `tovább`, `ahol abbahagytuk` · `continue`, `keep going` | thread link (R1 Thread, Előszűrő `prior`) |
| Steer / correct | `act.steer` | `ne`, `inkább`, `nem így`, `állj` · `no,`, `instead`, `don't`, `stop`, `actually` | **negative feedback** on the last preset |
| Approve | `act.approve` | `igen`, `mehet`, `kész`, `oké` · `yes`, `proceed`, `go ahead`, `do it` | positive feedback; autonomy signal |
| Pick option | `act.pick` | `1a, 2b, 3a`; a single letter; `A` | answers a decisions table; records the chosen option |
| Git operation | `act.git` | `commit`, `push`, `merge`, `feltölt*`, `PR` | layer-8 cadence signal (who triggers commit/push) |
| Question | `act.ask` | `?`, `miért`, `hogyan`, `mi a` · `how`, `what`, `why`, `can you` | work class `explain` if it opens a session |
| Orchestrate | `act.meta` | `session`, `munkamenet`, `fork`, `archive`, `Tower`, `worktree`, `párhuzam*` · `start a session`, `in parallel` | layer 1 role = orchestrator; layer 6 parallelism |
| Paste / attach | `act.paste` | starts with a URL, a pasted block, an attachment only | context (layer 4), web on (R11) |
| Slash command | `act.slash` | `/compact`, `/clear`, `/model` … | direct settings evidence (compaction, model) |

### 2.2 Axis B — Work class (per session, from the opener)

What the session is *for*. Maps one-to-one onto R1's task-type rules (R2-*) and adds the ones the measurements showed.

| Work class | id | Main R1 rule it feeds | Cues (examples) |
|---|---|---|---|
| Build / feature | `wc.build` | R2-feature | create, add, make, építsd, csináld, add hozzá |
| Fix | `wc.fix` | R2-fix | fix, bug, nem működik, javítsd |
| Refactor / tidy | `wc.refactor` | R2-refactor | refactor, rendbe tenni, clean up, átszervez |
| Review / audit | `wc.review` | R2-review | review, audit, nézd át, ellenőrizd, red team |
| Research | `wc.research` | R2-research | research, kutass, compare, search the web, nézz utána |
| Plan / design | `wc.plan` | R2-plan | plan, tervezd, architecture, options, döntés |
| Explain / question | `wc.explain` | R2-question | how does, mit jelent, explain, miért |
| Orchestrate | `wc.orchestrate` | R1-tower | sessions, fork, devline, Tower, archive, run in parallel |
| Ops / housekeeping | `wc.ops` | R1-ops | drive, backup, mappák, move, disk, git housekeeping |
| Client job | `wc.job` | R1-job + R8-privacy | job code, árajánlat, ügyfél, felmérés, Workflow Kit |
| Personal | `wc.personal` | R1-personal | Personal root projects (no VRG anchor) |
| Page / artifact | `wc.page` | layer 8 output form | html, page, oldal, artifact, mockup, dashboard |

A session can carry a primary and a secondary class (e.g. `wc.research` + `wc.page`, exactly this task's shape).

### 2.3 Axis C — Target (pillar / anchor)

Reuses what exists: the Stack pillars (`planner`, `mobile`, `start`, `kit`, `city` …) and the Előszűrő anchors (codephrase, job
code, branch, path). The pillar is a **conditioning key** (preferences can differ for Mobile vs Planner), never a preference itself.
A job code is replaced by `job:*`: the profile never stores which client.

### 2.4 Axis D — Preference dimensions (what is learned)

Each dimension is a Research 1 term (its glossary id in brackets) with a small value set. These are the "recognisable categories"
the Founder asked for.

| Dimension | R1 term | Layer | Values | Learned from |
|---|---|---|---|---|
| Operating role | `harness-role` | 1 | master · dev · job · remote · night · ops · personal · tower | terminal type at launch; Kokpit preset; `act.meta` |
| Task type default | `task-type` | 1 | the work classes | opener words, confirmed by the Kokpit pick |
| Isolation | `worktree` | 2 | off · on · on-when-another-writer | worktree chosen at launch; `act.meta` words |
| Autonomy | `perm-mode` | 3 | plan · default · acceptEdits · auto | the chosen mode; rate of `act.approve` vs `act.steer`; permission answers (SessionWatch) |
| Ask-first list | `approval` | 3 | per action: delete · push · move · install | permission prompts always answered "yes" (suggest loosening) or "no" (suggest a deny rule) |
| Context start | `ctx-start` | 4 | stack · go-file · rules · none | Kokpit context pick; Előszűrő verdict acceptance |
| Memory | `memory` | 4 | on · VRG-off | role personal / independent verdicts |
| Compaction habit | `compaction` | 4 | early · late · fresh session | `/compact` and `/clear` counts per session length |
| Subagents / parallel | `parallel`, `subagent`, `side-session` | 5–6 | none · subagents · sessions · workflow | `act.meta`, sessions started |
| Web | `web` | 5 | off · on · on-with-datafence | research openers; pasted links |
| Model tier | `model` | 6 | haiku · sonnet · opus · fable | Kokpit pick; `/model`; Előszűrő suggestion accepted or overridden |
| Effort | `effort` | 6 | low · medium · high · xhigh · max | Kokpit slider; `/effort` |
| Verification appetite | `verification` | 7 | none · tests · tests+self-check · independent reviewer | Kokpit picks; "test it" / "check" in follow-ups |
| Method | `method` | 7 | direct · plan-first · options-first · TDD | picks; `act.pick` on options tables (the Founder likes A/B/C decision tables) |
| Output form | `output-form` | 8 | short · bullets · table · report file · html page | picks; page requests; "rövidebben" steers |
| Language | `language` | 8 | hu · en · hu-ui-en-code | role; replies' language |
| Commit cadence | `commit` | 8 | never · at end · per step | `act.git` after a build turn; Kokpit commit switch |
| Push cadence | `push` | 8 | never · ask · own branch at end | `act.git push` |
| Hand-off | `handoff` | 8 | summary · next steps · copy-paste prompt · decisions list | picks; CLAUDE.md hand-off rule |
| Browser to open results | (custom line) | 9 | Opera GX · in-app · none | the Founder's own words ("open it in Opera GX") |
| Recurring own lines | `custom-line` | 9 | text | the same "＋ Saját sor" text used ≥ 3 times → propose a new switch |

## 3. Signals and their strength

A word only *proposes*. A choice *confirms*. A correction *subtracts*.

| Signal | Source | Weight | Notes |
|---|---|---|---|
| Explicit pick in the Kokpit / panel | Kokpit event | **1.0** (label) | The user set it. `explicit: true` |
| Learned suggestion accepted unchanged | Kokpit event | 0.5 | Discounted: acceptance can be inertia (feedback-loop guard, §8) |
| Learned suggestion overridden | Kokpit event | −1.0 to the old value, +1.0 to the new | The strongest learning event |
| `act.steer` within 2 turns of a preset taking effect | hook | −0.5 to that preset | e.g. "shorter" after a long report |
| `act.git` after a build turn | hook | +0.3 to commit/push cadence "per user ask" | |
| Permission prompt answer | SessionWatch `perm.js` | ±0.3 per action | ≥ 10 identical answers → a suggestion (never an auto change) |
| Guard refusal / denied command | guard log | flag only | "this rule bites": shown, never auto-loosened |
| Run verdict (VM-14) | driver | ±0.5 to the preset set used | night/driver profile only |
| Opener words matching a work class | Előszűrő | 0.2 (proposal) | Becomes a label only when the user confirms the task type |
| Auto-memory `feedback` entry | memory folder | pinned, explicit | Read-only import, shown with its source |
| Machine-written prompt | driver / session brief | **0** to the human profile | Kept in a separate `source: machine` bucket |

## 4. Storage: two formats

Both follow the house rule (`{ format, version }`, readers refuse an unknown format). Both live **outside the repo**, in the
private notes area: `<Full>\notes\promptbuilder\` (H:) or `%APPDATA%\VRG\promptbuilder\` when H: is absent. Neither file is ever
committed.

### 4.1 `pb-events` v1 (append-only JSON Lines)

The first line is a header: `{"format":"pb-events","version":1,"created":"…"}`. One event per line after it.

```json
{"t":"2026-12-21T19:40:12Z","src":"human","sess":"a82f055a","role":"dev","ev":"open",
 "act":"act.open","wc":["wc.research","wc.page"],"pillar":"promptharness","verdict":"context",
 "words":["research","promptbuilder","session","html"],"len":812}
{"t":"…","src":"human","sess":"a82f055a","ev":"pick","dim":"worktree","value":"on","by":"user"}
{"t":"…","src":"human","sess":"a82f055a","ev":"override","dim":"output-form","from":"short","to":"report","learned":true}
{"t":"…","src":"human","sess":"a82f055a","ev":"steer","target":"output-form","cue":"shorter"}
```

- **No raw prompt text.** Only category ids, folded word stems that are in the lexicon (the Előszűrő's own words; general words
  and anything not in the lexicon are dropped), the length, and a pillar. A job code becomes `job:*`.
- `src`: `human` · `driver` · `session` (a brief one session wrote for another) · `remote`.

### 4.2 `pb-profile` v1 (one JSON file, rebuilt by `pb-learn`)

A complete sample is in `sample-profile.json`. Shape:

```json
{ "format": "pb-profile", "version": 1, "built": "…", "events": 2311, "halfLifeDays": 45,
  "switch": { "learning": true, "suggest": true, "preset": true },
  "prefs": [
    { "id": "pref.dev.research.worktree", "when": { "role": "dev", "wc": "wc.research" },
      "dim": "worktree", "layer": 2, "value": "on", "share": 0.86, "n": 14.2, "conf": "high",
      "explicit": false, "reach": "suggest", "since": "…", "lastSeen": "…",
      "why": ["14 of 16 research sessions in a Dev terminal ran in a worktree"], "pinned": false, "retired": null }
  ],
  "forgotten": [ { "id": "…", "at": "…" } ],
  "machine": { "events": 640, "prefs": [] } }
```

- `share` = decayed count of the value / decayed count of all values for that `(when, dim)`.
- `n` = decayed evidence count. `conf`: low (< 5), medium (5–12), high (> 12 and share ≥ 0.75).
- `reach` is computed by the gate (§5), never stored as a wish.
- `retired` is set when overrides make another value win; the entry stays with an end date (Graphiti's time model).

## 5. The gate: what a learned value may do

Research 1 §7 sets the reach. Applied as code:

| Layer | Facing | Reach | Rule |
|---|---|---|---|
| 1–3 | any | **suggest** | Shown as a chip "Szokásod: …" with its `why`. One click applies it. Never applied silently. |
| 4–9 | derived / advanced | **preset** | Filled in as a derived value, reason **"tanult"** (learned) with its evidence. Overridable like any derived value (R1 PB-Q4 A). |
| 4–9 | user | **preset if conf = high**, else suggest | The user-facing items in these layers (attachments, memory, output form, commit, push …) |
| any | locked | **never** | secrets, backup guard, client privacy |
| any | permission-loosening | **suggest only, always** | "Stricter wins" (R1 principle 5): a learned value may tighten silently (e.g. add an ask-before), never loosen |

**Precedence** when the panel resolves a value: explicit user choice > locked > R1 rule from role/task (R1–R15) > **learned preset** >
R1 default. In layers 7–9 a learned preset with `conf: high` may outrank an R1 *default* (not a rule). When a learned value and an
R1 rule disagree, the panel shows both and keeps the rule (R6-consistency).

**New rule for the R1 table, R16-learned:** *When* a `pb-profile` entry exists for `(role, work class[, pillar])` with `conf ≥
medium`, *then* its value is offered at the reach above, with reason "tanult", and an override is logged as an `override` event.

## 6. Predicting the next prompt

Two predictions, both cheap:

1. **The opener's configuration** (the main one). Given role (known at launch), the time, the pillar and the first words typed,
   rank the work classes. Then for each dimension take the profile's value for `(role, wc)`. The Kokpit shows the top
   work class as a pre-selected task type, plus "Szokásos beállítás" (usual setup) as one button that applies all
   *preset*-reach values and lists the *suggest*-reach ones. Measured baseline to beat: the regex categoriser (§2 of RESEARCH).
2. **The next turn act** (secondary). After Claude ends with a question, the likely acts are `approve` / `pick` / `git`. The app's
   own wrap-up buttons already do this. The learner only records which buttons the Founder uses, for the profile's autonomy
   dimension.

Method by stage: decayed counts (WP-L2) → naive Bayes over opener words + role + pillar, trained only on **confirmed** labels
(WP-L7) → optional embeddings (WP-L8). Each stage must beat the previous on a held-out month before it replaces it.

## 7. The user's control

On a **Tanult** tab in the Kokpit (and the same data in the Vezérlőmező when PB-Q1 = A):

- **See:** every preference as a card: the dimension, the value, the context (`Dev · research`), its share and evidence count,
  the `why` lines, explicit vs inferred, since / last seen, and the reach (suggest / preset).
- **Edit:** change the value (becomes `explicit`), **pin** (never decays), or change its context (e.g. widen from `Dev · research`
  to `Dev · *`).
- **Forget:** one card, one dimension, or everything. Forgetting writes the id to `forgotten` so `pb-learn` does not rebuild it
  from old events. "Forget everything" also truncates `pb-events`, after a confirmation.
- **Switch off:** three switches. `learning` (stop recording), `suggest` (stop showing chips), `preset` (stop filling derived
  values). Off is also per role: the Job role defaults to **learning counts only, no words** (R8-privacy).
- **Export / import:** `pb-profile` is a plain file; a "fresh start" moves the old one to an archive folder, never deletes it.
- **Explain at the point of use:** every learned value in the panel has a ⓘ that opens its card.

## 8. Privacy

- Local only: no network, no model call, no connector. The learner is a Node script and a page served on localhost, like the
  Kokpit.
- No raw text is stored: stems from the VRG lexicon only. General words, names, numbers and anything unknown are dropped
  before writing. Job codes become `job:*`. Paths are reduced to their top folder.
- The Job role records categories and choices, not words (R8). A prompt the Előszűrő marks `independent` records no words.
- The files live outside the repo, so they never reach GitHub, the backup bundle, or a published page. The R2 review page shows
  aggregates only.
- `history.jsonl` is read only for a one-time cold start, with the Founder's go-ahead, through the same filter. No text is copied.

## 9. Failure modes and guards

| Failure | What happens | Guard |
|---|---|---|
| **Feedback loop** | A suggestion is accepted out of inertia and reinforces itself | Accepted-unchanged counts 0.5, explicit picks 1.0. Every ~10th suggestion of a `medium`-confidence value is shown without pre-selection (light exploration). |
| **Machine pollution** | Driver prompts (31 % of openers) look like the Founder's habits | `src` tag; machine events build a separate profile |
| **Context collapse** | One global profile mixes night review with client jobs | Every preference is conditioned on the role; global entries only when all roles agree |
| **Drift** | Habits change (Planner in Oct → Mobile in Nov → review in Dec) | Half-life decay (45 days default), `lastSeen`, retire on repeated override |
| **Overconfidence from few events** | 3 events make a "habit" | `conf` thresholds; below `medium` nothing is offered |
| **Short replies dominate** | `yes` / `commit` swamp the counts | Only `act.open` creates config preferences; other acts are feedback |
| **Silent loosening** | A learned "auto" lets a session do more | Permission-loosening is suggest-only, always |
| **Hungarian morphology** | `javítsd`, `javítás`, `javításokat` split | Reuse the Előszűrő's folding and stem rules; add lexicon stems with `*` |
| **Vocabulary gap** | 44 % "other" today | WP-L0 first, with an eval set and a target |
| **Privacy leak** | A client name ends up in a profile card | Lexicon-only words; job codes masked; Job role words off; `pb-learn --audit` lists every stored word |
| **Wrong suggestion in layers 1–3** | A worktree for a quick question | Suggest-only there, and the R1 rule (R2-question: worktree off) outranks it |
| **Stale profile** | H: missing, wrong copy | The profile records `built` and the source path; the Kokpit shows its age |

## 10. How it plugs into what exists (no new runtime)

| Existing | Change |
|---|---|
| `Prefilter/rules.json` | + `acts` and `workClasses` lists (same shape as `intents`) |
| `Prefilter/prefilter.js` | `analyze()` returns `act` and `wc[]` alongside `intent` (intent stays for compatibility) |
| `Prefilter/hook.js` (`UserPromptSubmit`) | appends one `pb-events` line (when `learning` is on) |
| `PromptHarness/` (Kokpit) | logs picks / overrides; reads `pb-profile` for chips and derived values; a **Tanult** tab |
| `SessionWatch/perm.js` | appends permission answers as events |
| new `PromptHarness/learn/` or `Prefilter/learn/` | `pb-learn.js` (fold, decay, gate), `pb-learn --show / --audit / --forget` |
| Research 1 rules | + R16-learned |
| `launcher/vrg-menu.json` + catalog | a START entry for the Tanult page when it ships (house rule) |
