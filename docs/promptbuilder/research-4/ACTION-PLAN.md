# Research 4 · General action plan

*From the private VRG toolset to a free, standalone PromptBuilder: phases, work packages and done-when tests. Nothing here has
been built. 2026-12-21.*

## The phases at a glance

| Phase | Name | Size | Depends on | Ships |
|---|---|---|---|---|
| **G0** | Decide | S | — | answers to PB-Q14…Q21; a one-page product brief |
| **G1** | Consolidate in VRG | M | G0 | Gear Up on `main`; Research 1–3 merged as specs; the R3 prototype behind its flag |
| **G2** | Cut the seams (still in this repo) | L | G1 | core / packs / providers / adapters split; i18n; all VRG tests still green |
| **G3** | Extract | M | G2 | a clean public repo, rehearsed; the denylist check; licence and notices |
| **G4** | Surface 1: page + PWA | S | G3 | the one-file board and Gear Up in English and Hungarian, installable |
| **G5** | Surface 2: Claude Code plugin + CLI | M | G3 | profiles → settings, the Előszűrő hook, `pb-guard`, marketplace |
| **G6** | Surface 3: MCP server + MCP App | M | G3 | tools, prompts, the inline board |
| **G7** | Surface 4: browser extension | M | G4 | side panel + site adapters (claude.ai, ChatGPT, Gemini) |
| **G8** | Read side goes public | M–L | G5, R2 L0–L3, R3 I0–I3 | Tanult and Körülírás on generic providers |

G4, G5 and G6 can run in parallel after G3, each in its own worktree, because they touch different folders of the new repo.

---

## G0 · Decide (before any code)

Write a one-page product brief from the answers to the questions in the last section: who it is for first, the name, the
licence, the languages and the first targets.
**Done when:** the brief exists and every PB-Q14…Q21 has an answer.

## G1 · Consolidate in VRG

Bring the scattered pieces to one place first, so the extraction starts from one truth.

- **G1.1** Merge Gear Up (`wt/gearup`, 2026-12-05) into `main`. Rebuild `dist/gearup-standalone.html` and run
  `test/gearup.test.js`. Check that the ServiceKit copy on `wt/technician-pack` is the same build.
- **G1.2** Merge the three research branches' `docs/promptbuilder/research-*` folders, plus Research 4, as specifications.
- **G1.3** Merge the R3 prototype (`Prefilter/indirect/`) with `indirect.enabled: false`.
- **G1.4** Rebuild the Stack, since R3's I0 measurement needs it.

**Done when:** `node --test PromptHarness/test/*.test.js Prefilter/test/*.test.js` is green on `main`; `node tools/check-start.js`
and `node tools/check-catalog.js` pass; Gear Up opens from START C → G.

## G2 · Cut the seams (still inside this repo)

Do the refactor where the tests already are, so VRG keeps working at every step. Each package below is one work package.

| WP | What | Done when |
|---|---|---|
| G2.1 **Formats** | Rename to `pb-*` v1 with readers that still accept `vrg-harness-*` / `vrg-launch` / `vrg-szotar`. | old files still load (fixture test); new files carry `pb-*` |
| G2.2 **Catalog as data** | `catalog.js` → `pb-catalog` JSON + loader; VRG presets (`p.term.*`, GO, Stack lines) into a `vrg` pack. | the engine test gives byte-identical prompts for every preset before and after |
| G2.3 **i18n** | String tables for the board, Műszerfal, Gear Up, Path and Szótár UI; English catalog and dictionary text (translated, then read by the Founder for meaning). | both languages render; a test fails on any hard-coded UI string |
| G2.4 **Vocabulary provider** | `buildIndex` split: the scoring core plus `VocabularyProvider`s. Generic: folder names/headings, `git ls-files`, branches, `CLAUDE.md` / `AGENTS.md`, `pb-aka`. VRG: catalog, menu, GO, Stack, features, jobs. | the seed eval gives the same verdicts with the VRG provider; a fixture repo gives sensible verdicts with the generic one |
| G2.5 **Language pack** | Stemmer, stopwords (`common-words.json`), intent stems, negation words, continuation words per language (hu, en). | the Hungarian results are unchanged; an English seed set (new, made up) reaches ≥ 85 % |
| G2.6 **Target adapters** | The three targets → `claude-code`, `claude-ai`, `chatgpt`, `gemini`, `generic-text`, each declaring its text rules and **which controls it enforces**. | every control shows "enforced" or "asked" per target (tested); R1 rule R6 never emits a contradiction |
| G2.7 **Storage provider** | memory / localStorage / IndexedDB / file / extension storage behind one interface. | the one-file build saves via download/load; the PWA via IndexedDB |
| G2.8 **Environment provider** | `env.js` and the Path stations read through an interface; the Claude Code reader is the first implementation. | the Path view draws "unknown" stations honestly when a provider is missing |
| G2.9 **Session profiles** | The terminal types → generic profiles (explore, build, review, unattended, ops) as `pb-session` v1, with the R1 layers 2, 3, 5 and 6. A writer produces `.claude/settings.json` fragments and CLI flags. | a profile's output passes `claude` settings validation; `bypassPermissions` is refused |
| G2.10 **Guard engine** | Split `vrg-guard` into a block engine (`pb-guard` v1: match → refuse / fix / warn / run) and the VRG rules as a pack. | the existing vrg-guard tests pass on the engine + VRG pack |

**Done when:** every existing VRG test is green, and the core folders import nothing from VRG paths (a lint rule).

## G3 · Extract

- **G3.1** A new repository (public when the Founder says so; private until the first release). Layout: `core/`, `packs/`,
  `providers/`, `surfaces/{page,plugin,mcp,extension}`, `docs/`.
- **G3.2** **Rehearsal script** (the Ötlettér `rehearse-move.js` pattern): copy the public parts into a temp folder, run every
  suite there, and fail on any reach back into the VRG repo.
- **G3.3** **Denylist check** in CI: `VRG`, `Varler`, `H:\`, `GO-`, job-code patterns, real names, private hostnames.
- **G3.4** **Licence**: one licence for the whole repo (PB-Q17), with a `NOTICE` of every third-party component and its notice
  carried along (CLAUDE.md "Vendored third-party code").
- **G3.5** **VRG consumes it back**: this repo vendors the public core at a **tag** through `vendor-manifest.json`, so it is not
  maintained twice.
- **G3.6** Docs: a README for each surface, a privacy statement ("nothing leaves your machine; no telemetry"), and a pack-authoring
  guide.

**Done when:** a fresh clone on a machine without H: passes every suite; the denylist finds nothing; VRG's Kokpit runs on the
vendored core with its tests green.

## G4 · Surface 1: page + PWA

- The one-file build (from `build-gearup.js`) for the board and Gear Up together; tabs for the board, Gear Up and the Szótár.
- PWA manifest, service worker, IndexedDB storage, File System Access "open a folder" for the generic vocabulary provider.
- Static hosting (for example GitHub Pages) plus the one file as a release download.

**Done when:** the file opens from `file://` with no network requests (CSP); the PWA installs and works offline; a browser check
(served over localhost, never `file://`) verifies computed styles, per the house testing rule.

## G5 · Surface 2: Claude Code plugin + CLI

- **Plugin:** `.claude-plugin/plugin.json` + `marketplace.json`; hooks: `UserPromptSubmit` (the Előszűrő with the generic
  provider), `PreToolUse` (`pb-guard`); commands: open the board, apply a profile, explain the current setup; a skill that carries
  the dictionary's short form.
- **CLI:** `npx promptbuilder serve | profile <name> | settings | dress "<text>" | analyze "<text>" | drive <spec>`.
- The driver's runner moves from PowerShell to Node, so it runs on every OS. The PowerShell runner stays for VRG.

**Done when:** `claude plugin validate .` passes; a test repo shows the hook's context on the first prompt; a guard refuses a
denied write; `npx promptbuilder profile review` writes settings that Claude Code accepts.

## G6 · Surface 3: MCP server + MCP App

- Tools: `analyze`, `dress`, `check`, `suggest_setup`, `describe`. Prompts: one per preset. A UI resource (`ui://pb/board`) with
  Gear Up as the MCP App view; `visibility: ["app"]` for UI-only tools.
- Move from `shared/mcp-stdio.js` to the official MCP SDK (pinned version + integrity), since MCP Apps and prompts are exactly the
  trigger named in decision Q-02 C.
- Local stdio first; a hosted remote server later, with **no file access**, only for chat hosts.

**Done when:** the server lists in Claude Code with its prompts as `/pb:…` commands; the board renders in at least two MCP Apps
hosts (for example Claude and VS Code); the tools work in a host without UI support.

## G7 · Surface 4: browser extension

- MV3, side panel with Gear Up, site adapters (claude.ai, ChatGPT, Gemini) as small modules: find the text box, insert, read on
  input for a live Előszűrő verdict. Each site is optional and asks for its own host permission.
- A scheduled selector test per site (headless, against the live sites, run by the maintainer) and a graceful fallback (copy to the
  clipboard) when a selector breaks.
- Chrome Web Store first; Firefox (`sidebar_action`) and Edge after.

**Done when:** on each supported site the dressed prompt lands in the text box unchanged; breaking a selector on purpose falls back
to the clipboard with a notice; store review passes.

## G8 · The read side goes public

- Research 2 L0–L4 (Tanult) and Research 3 I0–I5 (Körülírás) are built **against the provider interfaces of G2**, so they work in
  VRG and in the public tool from the start.
- The learner's files stay on the user's machine: no telemetry, a visible "what I learnt" tab and one-click forgetting (R2 L4).
- The optional model tiers (R2 L8 embeddings, R3 T2/T3) stay off by default in the public tool. They are offered only as a
  separate download, never bundled.

**Done when:** the R2 and R3 done-when targets are met on the VRG data, and an English fixture shows the same mechanisms working
with the generic providers.

---

## How Research 1–3 slot in

| Research | Becomes | Phase |
|---|---|---|
| R1 · 143 terms, 9 layers, 31 rules, the mechanism scale | the **schema** of the setup panel and of `pb-session`; the enforced/asked marking | G2.6, G2.9, G5 |
| R2 · Tanult (preference learner) | an optional **core module** with its own formats; local only | G8 |
| R3 · Körülírás (indirect recognition) | a **core module** on the vocabulary providers; `pb-aka` lets any team write its own aliases | G2.4, G8 |
| R4 · this plan | the order of the work | all |

## Risks

| Risk | Effect | Answer |
|---|---|---|
| **Private data leaks into the public repo** | client names, job codes or paths published | denylist CI + rehearsal + made-up eval sets only; the Founder's real prompts never leave the private cache |
| **Hosts change under us** (site DOMs, Claude Code hook schema, MCP Apps spec) | silent breakage | one adapter per host, a smoke test per adapter, clipboard fallback everywhere |
| **Two codebases drift** | double maintenance | VRG vendors the public core at a tag (G3.5); VRG-only code lives only in providers and packs |
| **"Asked" read as "enforced"** | users trust a prompt line as a guard | every control shows its strength per target (R1 rule R6), in every surface |
| **Hungarian-first text** | a poor English first impression | G2.3 translates by meaning, not word for word; the Szótár entries are written for English readers |
| **Trademarks** | using "Claude", "ChatGPT" or logos in the product name or store listing | a neutral name; host names appear only as "works with …" |
| **Free-tool upkeep** | issues pile up | small surface set, automatic checks, packs let users fix their own vocabulary |
| **Store rejections** | the extension stays unpublished | minimal permissions (per-site, optional), no remote code, a clear privacy statement |

## Open questions for the Founder (PB-Q14…)

| # | Question | A (recommended) | B | C |
|---|---|---|---|---|
| **PB-Q14** | Who is it for first? | **People who use AI coding agents (Claude Code first), then web-chat users** | web-chat users first | teams / companies |
| **PB-Q15** | Model-neutral from day one? | **Neutral core and adapters; Claude Code and claude.ai adapters first, ChatGPT/Gemini text adapters in the same release** | Claude only | all major hosts equally |
| **PB-Q16** | Gear Up on `main` before extraction? | **Yes (G1.1)** | extract from the branch | leave Gear Up out |
| **PB-Q17** | Licence | **MIT** (simplest; matches most vendored code) | Apache-2.0 (patent grant) | GPL-3.0 (forks stay open) |
| **PB-Q18** | Name | **a new neutral name (not Kokpit, not VRG, no host name); Kokpit / Gear Up stay as view names** | "Kokpit" | "PromptBuilder" |
| **PB-Q19** | Languages at launch | **English + Hungarian** | English only | Hungarian only |
| **PB-Q20** | Where it lives | **a new repo under the Founder's GitHub account, private until the first release** | inside `vrg-toolset` | a new organisation |
| **PB-Q21** | Own desktop app | **No; revisit after the extension's first months** | Tauri companion in the first release | Electron (reuse the Asztal shell) |
