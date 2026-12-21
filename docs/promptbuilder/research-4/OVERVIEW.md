# Research 4 · Technical overview

*What we have, what it does, how much of it can leave VRG, and the shape it should take as a general tool. 2026-12-21.*

## 1. What the product is, in one paragraph

A person is about to give an AI model a job: in a chat window, in Claude Code or another coding agent, or as an unattended run.
Most of the result depends on choices made before the first word is read. These include what kind of job it is, where to start
reading, what the model may do without asking, how hard it should think, how it should check its work and what it should hand
back. Most people make none of these choices, or make them in prose that asks for a behaviour without guaranteeing it. **The
PromptBuilder turns those choices into controls and compiles them** into the prompt text, the session's settings and the guards
that enforce them. It also does the reverse: it reads a rough request, judges what it leans on (Előszűrő, Körülírás) and what this
person usually wants (Tanult), and proposes the setup.

## 2. Inventory: what we have

Grades: **A** = portable as is (pure logic or generic UI), **B** = portable after a seam is cut (a provider, i18n, a target),
**C** = the idea is portable, the code is VRG-shaped and is rewritten, **—** = stays private.

| # | Unit | Where | What it does | Size | Grade | The seam |
|---|---|---|---|---|---|---|
| 1 | **Kokpit engine** | `PromptHarness/engine.js` | switch rules (excludes, requires, soft conflicts, fixes), assembly into slots, exports, bookmarks, `vrg-harness-*` v1 formats | 21 KB | **A** | format names only |
| 2 | **Switch catalog** | `PromptHarness/catalog.js` | 10 sections, 135 switches, presets, slot order; text in Hungarian | 36 KB | **B** | language; ~20 VRG-specific lines (GO, Stack, terminal-type presets `p.term.*`) |
| 3 | **Kokpit board (Lista)** | `cockpit.js`, `cockpit.css` | the grid UI, levels, prompts in sequence, templates, file I/O, targets | 44 KB | **B** | Hungarian UI strings; Asztal host hooks |
| 4 | **Műszerfal (instruments)** | `instruments.js` | 14 instrument modules (rotary, breakers, fader, patch bay, scope …) with live readouts | 31 KB | **A** | strings |
| 5 | **Gear Up** | `gearup*.js/css/html`, `build-gearup.js` (branch `wt/gearup`) | the simple view: one Claude-style textbox that the settings deploy around as arms; `mount(root, hostHooks)`; one-file build with CSP and no network | ~800 lines + 3 KLOC build | **A/B** | not on `main`; strings |
| 6 | **Útvonal (Path view)** | `path.js`, `pathview.js`, `env.js` | the prompt's route through 9 stations (sections, conflicts, Előszűrő, CLAUDE.md, hooks, permissions, skills, memory, model) | 20 KB | **B** | stations 3–8 read VRG/Claude Code sources → providers |
| 7 | **Szótár (dictionary)** | `PromptHarness/szotar/` | every prompt word and setting with meaning, strength, pairs and clashes, evidence; standalone one-file build | json + lib | **B** | language; VRG examples |
| 8 | **Előszűrő (Prefilter)** | `Prefilter/prefilter.js`, `rules.json` | offline verdict *context / independent / unsure*, intent, model tier, the dressing header; noisy-or over weighted signals; ~10 ms | 35 KB + 10 KB | **B** | `buildIndex` reads VRG sources (catalog, menu, GO, Stack, jobs) → **vocabulary providers**; Hungarian stemmer and stopwords → language pack |
| 9 | **Előszűrő hook** | `Prefilter/hook.js` | the same verdict as a Claude Code `UserPromptSubmit` hook, with new-anchor notes later in the session | 9 KB | **B** | settings paths; it is already a plugin-shaped unit |
| 10 | **Eval harness** | `Prefilter/eval.js`, `eval/seed.jsonl` | labelling, fitting thresholds, weighted cost | 6 KB | **A** | — |
| 11 | **Research 1: setup layers** | branch `claude/bold-albattani-bc2d3d` | 143 terms, a 9-layer setup order, 31 derivation rules, the mechanism scale (prompt → memory → setting → hook) | spec + `terms.json` | **A** (spec) | becomes the **generic schema** of the setup panel |
| 12 | **Research 2: Tanult** | branch `claude/zen-wescoff-e2d63e` | word-based preference learner: turn acts, work classes, 21 preferences, `pb-events` / `pb-profile`, L0–L8 | spec + sample | **A** (spec) | role list is VRG's terminal types → generic roles |
| 13 | **Research 3: Körülírás** | branch `claude/stoic-sammet-1613be` | recognises a thing from a description that does not name it; T1 prototype `Prefilter/indirect/` | spec + 3 files | **B** | entity profiles come from VRG's catalog → the same vocabulary providers |
| 14 | **Vezérlőmező model** | `Vezerlomezo/model.js`, `control/launch/*.json` | launch packs (`vrg-launch` v1): work point, prompt, session (model, effort, permission mode), mods, fence; preflight GO / warning / NO-GO; the command line | — | **B** | work point kinds are VRG's (main checkout, worktrees, free folder) |
| 15 | **ModKit `vrg-guard`** | `ModKit/vrg-guard` | the rules of CLAUDE.md as hooks: refuse, fix or warn per rule; stable block ids (`vrg-modkit-blocks` v1); the launch fence | plugin | **C** | the rules are VRG's; the **block engine** and the "write your rules once, enforce them as hooks" idea are general |
| 16 | **Terminal types** | `launcher/terminals/types.json` | seven permission profiles (deny/ask lists, start mode) with colours and Kokpit presets | json | **C** | becomes generic **session profiles** (explore, build, review, unattended, ops) |
| 17 | **Driver** | `tools/driver/` | chains many fresh headless `claude -p` runs: specs, retries, limit waits, sentinel lines, write fence, run records | ~2 KLOC | **B** | PowerShell runner → a Node runner for other OSes |
| 18 | **SessionWatch** | `SessionWatch/` | live session cards from transcripts: tokens, cost, context fill, waiting permission prompt | — | **B** | price table; transcript location |
| 19 | **MCP core** | `shared/mcp-stdio.js` | zero-dependency MCP stdio server: tools, resources, argument checks | — | **A** | MCP Apps and prompts need adding; Q-02 C says switch to the official SDK when a client needs it |
| 20 | **Look** | `shared/melyviz.css`, `vrg-ui-kit`, Fényjel families | the instrument look, themes | — | **B** | the Varler logo and names stay private; the look can go public under a new name |
| — | Stack, GO codephrases, START/Kapu, jobs, Planner, backup, Delos personas | | the VRG world itself | | **—** | stays private; becomes one *provider* the public tool can load |

**By size** (the 245 KB of `.js` in `PromptHarness/`, `PromptHarness/szotar/` and `Prefilter/` on `main`, measured 2026-12-21):

| Share | Bytes | Files | What it needs |
|---|---|---|---|
| ~39 % | ~95 KB | engine, instruments, pathview, lists, eval, szotar-lib / build / standalone | nothing beyond renaming formats |
| ~35 % | ~85 KB | catalog, cockpit, cli, serve | translation and string extraction (i18n); the VRG presets moved to a VRG pack |
| ~26 % | ~64 KB | prefilter, path, env, hook | a provider cut (vocabulary, environment) |

So about three quarters carries over after an i18n pass, and a quarter needs real redesign at one seam each. Gear Up (branch only)
belongs to the second row. Research 1–3 are specifications, so they carry over whole.

### Where the outputs of each unit land

| Output | Produced by today | What it is |
|---|---|---|
| **Dressed prompt** (text) | engine + catalog, Gear Up, Előszűrő `dress()`, driver task templates | words that *ask* for a behaviour |
| **Session setup** (settings) | Vezérlőmező packs, terminal types, Research 1's layers 2, 3, 5 and 6 | model, effort, permission mode, allow/deny lists, folder, flags; these *enforce* |
| **Guards** (hooks) | vrg-guard, the fence, the Előszűrő hook | code that runs on every prompt or tool call |
| **Verdicts** (read side) | Előszűrő, Körülírás, Tanult | context or not; which thing; the usual setup |

Research 1's principle 3 ("say how strong each setting is") is the product's honesty rule. A general tool must show, for every
control, whether its target can *enforce* it or the tool can only *ask* for it in the prompt. For example, the claude.ai text
box cannot enforce "do not push"; Claude Code can, through deny rules.

## 3. Target architecture

```
                    ┌────────────────────────── surfaces (thin, replaceable) ───────────────────────────┐
                    │ one-file page / PWA │ Claude Code plugin │ MCP server + MCP App │ browser ext │ (desktop) │
                    └──────────┬──────────┴─────────┬──────────┴──────────┬───────────┴─────┬───────┴─────┬─────┘
                               │        UI kit (board, Műszerfal, Gear Up, Path, Szótár)   │             │
                    ┌──────────┴────────────────────┴─────────────────────┴─────────────────┴─────────────┴─────┐
   core (pure JS)   │ harness: catalog schema · rules · assemble · setup layers (R1) · targets                  │
   no DOM, no I/O   │ read side: prefilter (score, dress) · describe (R3) · learner (R2)                        │
                    │ formats: {format, version} readers/writers · i18n                                          │
                    └──────────┬───────────────────────────────┬───────────────────────────────┬─────────────────┘
                               │ packs (data)                  │ providers (interfaces)        │ adapters (targets)
                    catalog-en, catalog-hu,            vocabulary: folder, git, markdown,  claude-code, claude-ai,
                    dictionary-en/hu, rules,           CLAUDE.md/AGENTS.md;                chatgpt, gemini, cursor,
                    profiles, presets                  storage: memory, localStorage,      codex-cli, generic-text
                                                       IndexedDB, file, extension
                                                       (VRG: Stack, GO, catalog, jobs: private)
```

**Core.** It never touches the DOM, the disk or the network. `engine.js` already follows this rule, and `prefilter.js` follows it
everywhere except `loadIndex` / `buildIndex`. Every surface runs the same core, so a prompt built in the extension equals the same
prompt built in the plugin, byte for byte. That equality is the first test.

**Packs.** Data only, each with a `{ format, version }` header (the house rule): the switch catalog per language, the dictionary,
the Előszűrő rules (weights, thresholds, word lists), the session profiles and the presets. Users and teams can write their own
packs. "Connecting parts of the program into their setup" mostly means this: a team brings its own vocabulary pack and its own
rules pack.

**Providers.** These are the seams that hold the code to VRG today, turned into interfaces:
- `VocabularyProvider.entities()` / `.terms()`. The generic providers read a folder's file names and headings, `git ls-files`,
  branch names, `CLAUDE.md` / `AGENTS.md`, README headings and a user-written aliases file (Research 3's `pb-aka`). VRG's
  provider (Stack, GO, catalog, jobs) stays in this repo.
- `StorageProvider`: memory, localStorage, IndexedDB, a file through the File System Access API, extension storage, a plain file
  in Node. This also fixes the `file://` localStorage trap the house rules warn about.
- `EnvironmentProvider`: what the Path view's stations read (hooks, permissions, skills, memory). Today that is `env.js` on
  Claude Code settings.

**Adapters (targets).** A target adapter decides two things: what text form a target accepts (paths or no paths, length limits,
markdown or XML), and which controls it can enforce. The Kokpit's three targets (desktop/CLI, phone/remote, browser) become
adapters such as `claude-code`, `claude-ai`, `chatgpt`, `gemini`, `cursor`, `codex-cli` and `generic-text`. A control the target
cannot enforce is shown with the amber "asked, not enforced" mark.

**Surfaces.** A surface owns three things only: where the controls appear, how the output is delivered (clipboard, writing into
a text box, writing `settings.json`, starting a process) and which storage provider it uses. All logic stays in the core.

## 4. Contracts and formats

| Format | Today | Public form | Notes |
|---|---|---|---|
| preset / presets / workspace | `vrg-harness-*` v1 | `pb-preset` / `pb-workspace` v1 | the reader keeps accepting the `vrg-` names, so the Founder's own files still open |
| launch pack | `vrg-launch` v1 | `pb-session` v1 | tokens, never paths; `bypassPermissions` never accepted (keep) |
| catalog pack | JS module | `pb-catalog` v1 (JSON) | sections, switches, rules, slots, per-language text |
| dictionary | `vrg-szotar` v1 | `pb-dictionary` v1 | |
| rules pack | `rules.json` (no header) | `pb-rules` v1 | weights, thresholds, word lists, templates |
| events / profile | `pb-events` / `pb-profile` v1 (R2, planned) | same | stays on the user's machine; no telemetry |
| aliases | `pb-aka` / `pb-aliases` v1 (R3, planned) | same | |
| guard blocks | `vrg-modkit-blocks` v1 | `pb-guard` v1 | rule → hook action (refuse / fix / warn / run) |

Every reader refuses a format it does not know, which is the house rule and also the main safety property for shared packs.

## 5. What stays private, and how the line is kept

- **Never leaves:** Stack contents, `jobs`, client names, the job register, `H:` paths, the Kapu allowed list, Delos personas, GO
  file texts, prompt history (`history.jsonl`), the Founder's real prompts in eval sets. The `anonymise` step and Research 2's
  privacy filter are the tools for this.
- **The line in code:** the public repo has no VRG provider. This private repo imports the public core as a vendored dependency
  (pinned to a tag through `vendor-manifest.json`, like any other vendored code) and adds its own providers. The VRG Kokpit then
  becomes "the public PromptBuilder plus the VRG pack" and does not have to be maintained twice.
- **The test that keeps it:** a CI check in the public repo greps for a denylist (`VRG`, `Varler`, `H:\`, `GO-`, job-code
  patterns, the Founder's names). An extraction rehearsal (copy into a temp folder, run all suites there, as Ötlettér's
  `rehearse-move.js` does) must pass before every release.
