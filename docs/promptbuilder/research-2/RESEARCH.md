# PromptBuilder Research 2 — Research

*A word-based system that learns, prompt by prompt, how the Founder uses prompts, and turns that into preference categories that
preset the PromptBuilder's (Kokpit) configuration. Built on Research 1 (`../research-1/`: 143 terms, 9 layers, 31 derivation
rules). 2026-12-21. Research only: no `PromptHarness/` code was changed.*

## 0. In one screen

- **We already have most of the parts.** The Előszűrő (`Prefilter/`) is an offline, word-based classifier: it tags *context vs
  independent*, an *intent* and a *model tier*, and it has a work-line memory (`prior`). The Stack's S layer holds 2 084 typed
  prompts and 88 slash commands (2026-09-15 → 12-11). The Kokpit has presets (`p.term.*`) and custom lines. Claude Code itself
  keeps `~/.claude/history.jsonl` (every prompt, with time and project) and auto-memory (`user` / `feedback` / `project` /
  `reference`).
- **What is missing is the learner:** an event log, a profile that counts decisions per context, and a gate that lets the profile
  act only where Research 1 allows it (suggest in layers 1–3, preset in 4–9, never locked).
- **The measured habits say the vocabulary comes first.** With today's Előszűrő intent words, **44 % of the Founder's prompts land
  in "other"**. Predicting the next prompt's type from the previous one barely beats guessing the most common type
  (**40.9 % vs 39.2 %**). The categories must be fixed before any learning is worth anything (WP-L0).
- **The prompts are mostly turns, not tasks.** A third of typed prompts are short reactions: approvals (6.5 %), git operations
  (6.4 %), option picks like `1a, 2b` (2.6 %), and continuations. The *session opener* is the prompt that decides the
  configuration, so the learner keys on openers, and on reactions only as feedback.
- **Machine-written prompts pollute the data.** 143 of 460 recorded session openers (31 %) are the unattended night driver's
  prompts ("You are the QUALITY session …"). Every event must carry its source (human / driver / session-to-session).
- **Outside:** the memory layers (Mem0, Letta, Graphiti, LangMem) all use an LLM to extract facts from conversations. We do not
  need that. A transparent counter over our own categories, plus an optional MIT-licensed naive Bayes classifier, fits the house
  rules (offline, explainable, zero or one dependency). Embeddings are a later, optional step.

## 1. What exists inside

| Piece | Where | What it gives the learner | Gap |
|---|---|---|---|
| **Előszűrő** | `Prefilter/prefilter.js`, `rules.json` | Offline word pipeline: accent folding, one Hungarian ending stripped, noisy-or weights, intent list (`continue`, `fix`, `review`, `plan`, `build`, `ask`, `research`), model tier, anchors (codephrase, job, branch, path, catalog …), `prior` work-line memory. ~10 ms per prompt. Runs as a `UserPromptSubmit` hook (`hook.js`). | Intent vocabulary covers 56 % of prompts. It has no turn acts (approve, pick, git op, steer). It stores nothing, and each prompt is judged alone. |
| **Kokpit** | `PromptHarness/catalog.js`, `engine.js` | Every switch the user picks is an **explicit label**: task type, role, context start, method, verification, output, model, effort. The presets `p.term.master/dev/job/remote/night/ops/personal` equal the operating roles of R1. Custom lines ("＋ Saját sor"). | The choices are not logged. A pick is the best training label we have, and it is thrown away. |
| **Stack S layer** | `Stack/out/asks-data.js` (`window.ASKS`, schema 2) | 2 172 rows: id `S:ask.<session8>.<n>`, kind (ask / command), date, committed?, text (cut at 120 characters), pillars. Also 271 clusters of repeated asks, and 225 asks no commit followed. | Text truncated (38 % of rows hit the 120-character cut). Last built 2026-12-11, so it is stale. Rebuild: `node Stack/stack.js build`. |
| **SessionWatch** | `SessionWatch/` (`watch.js`, `perm.js`, `stats.js`) | Live session state, permission prompts and their answers (`perm.js`), costs. Approvals and denials are preference signals for layer 3. | Not yet a stored event stream for learning. |
| **Terminal types** | `launcher/terminals/types.json`, `vrg-term.ps1` | The operating role is known at launch (Dev, Job, Remote, Night, Ops, Personal, Master). It is the best context key for conditioning a preference. | — |
| **Auto-memory** | `~/.claude/projects/<p>/memory/` | `feedback` entries are hand-confirmed procedural preferences, e.g. "resizable dividers with a toggle". They are the highest-trust layer 7–9 preferences. | Free text. Not linked to switches. |
| **Claude Code history** | `~/.claude/history.jsonl` | Every typed prompt with timestamp and project path: full text, not truncated. | Not read in this research: auto mode blocked reading it. See §5. |
| **Guards and run verdicts** | `ModKit/vrg-guard`, driver run records (VM-14), denied-command lists | A rule that keeps being refused or overridden is too tight. A run marked failed under a preset lowers that preset's weight. | — |

## 2. What the Founder's prompts show (measured)

Source: the Stack S layer, 2 084 typed prompts, 2026-09-15 → 2026-12-11. The script is `measure-asks.js` in this folder. All
counts are aggregate. No prompt text is reproduced beyond short generic phrases, and no client names appear.

### 2.1 Prompt types (turn acts plus Előszűrő intents)

| Type | Share | What it is |
|---|---|---|
| other (Előszűrő has no word for it) | **43.9 %** | Mostly instructions about the harness itself (sessions, folders, the Stack), design talk, and long multi-part briefs |
| build | 12.0 % | create, add, make, update |
| ask (question) | 7.4 % | how / what / could |
| *machine:* night driver | 7.2 % | unattended review prompts written by the driver, not typed |
| reply: approve | 6.5 % | `yes`, `proceed`, `go ahead`, `igen`, `kész` |
| git operation | 6.4 % | `commit`, `push`, `merge`, `commit and push` |
| review | 3.2 % | check, audit, look over |
| continue | 2.9 % | `folytasd`, `continue`, `tovább` |
| reply: pick option | 2.6 % | `1a, 2a, 3b …`: answers to a decisions table |
| plan | 2.4 % | |
| fix | 1.9 % | |
| codephrase (`GO X`) | 1.3 % | |
| research | 1.2 % | |
| pasted link | 1.0 % | |

### 2.2 Recurring themes (share of prompts containing the word family)

sessions / fork / side session **12.4 %** · night / overnight **8.8 %** · review **8.4 %** · commit **6.0 %** · `GO` codephrases
4.4 % · push 4.4 % · tests / checks 3.8 % · merge 1.9 % · HTML page / artifact 1.8 % · "don't / never" constraints 1.5 % ·
agents / workflows / parallel 1.5 % · worktree 0.8 % · model / effort 0.5 % · browser (Opera) 0.4 % · ask-first wording 0.2 %.

**Reading:** the Founder talks a lot about *sessions and orchestration* (layer 1 role, layer 6 parallelism) and *git cadence*
(layer 8 commit/push). They rarely say "worktree", "model" or "ask me first" in words, so those are set by tools (terminal
type, Kokpit sliders), not by text. The learner must read **choices** as well as words.

### 2.3 Language and form

- About 90 % of prompts are in English without Hungarian accents, about 7 % Hungarian, and 3.5 % mixed. Hungarian appears mostly
  in short replies (`igen`, `tovább`, `kész`) and in client/job work. Keep both lexicons, and key the output-language preference to
  the operating role (R1-job → Hungarian), not to the prompt's language.
- Slash commands: `/compact` 50, `/clear` 17, `/login` 5, `/design` 4, `/auto-mode-setup` 4, then single uses (`/model`,
  `/effort`, `/add-dir`, `/statusline`). Compaction habit → layer 4 (compaction) and R13-long.

### 2.4 Predictability

- 460 sessions, **median 2 prompts per recorded session** (recordings are partial; many sessions are short).
- Session openers: other 166, night driver 143, build 55, ask 36, approve 16 (resuming), plan 11, `GO` 10, continue 7.
- **Next-type prediction from the previous type (bigram), top-1 accuracy 40.9 %, against 39.2 % for always guessing the most
  common type.** With today's categories there is almost no sequential signal. Two patterns stand out: after
  `research` comes `research` again (41 %), and after `approve` comes `approve` again (32 %), i.e. runs of decisions.
- Conclusion: what is predictable is **which configuration a session opener wants** (role × pillar × time × wording), and
  **that a question from Claude will be answered by approve / pick / git op**. The second is already served by the app's
  wrap-up buttons. The learner should do the first.

### 2.5 Caveats

The S layer is 10 days stale and its text is cut at 120 characters. The categoriser is a regex prototype of WP-L0, not a
validated classifier. Night-driver prompts were detected by wording. Counts are per prompt, not per session. Before WP-L2 the
numbers should be redone on `history.jsonl` (full text, timestamps) with the Founder's approval.

## 3. What exists outside, and what we could adapt

### 3.1 Memory and preference layers for LLM agents

| System | Licence | How it learns preferences | Fit for us |
|---|---|---|---|
| **Mem0** | Apache-2.0 | An LLM extracts short facts ("prefers X") from each conversation, deduplicates them, embeds them, and searches them before the next answer. Updates are additive (ADD-only), and the app must delete stale facts. | **Idea, not code.** The fact-and-search loop needs an LLM call per prompt and a vector store. We take the *additive, dated* fact model and the *scoping by user / agent / run*. |
| **Letta (MemGPT)** | Apache-2.0 | The agent edits its own memory: Markdown files in a git repo (MemFS); root files load into every prompt; background "dreaming" consolidates. | **Closest to what we already do**: Claude Code auto-memory is the same pattern (MEMORY.md index + topic files). Confirms: keep the profile as a readable, diffable file. |
| **Graphiti / Zep** | Graphiti Apache-2.0; Zep cloud closed | Temporal knowledge graph: a fact has a validity window and is closed, not deleted, when contradicted. | **Take the time model:** a preference has `since`, `lastSeen`, and is *retired* (kept with an end date) when the user overrides it repeatedly. No graph DB. |
| **LangMem** | MIT | Separates semantic (facts), episodic (examples) and **procedural** memory (rules in the prompt, rewritten by a prompt optimiser from scored conversations). | **Take the vocabulary:** our layers 7–9 learned presets are procedural memory, and the Kokpit custom lines are its rule text. The optimiser itself is out of scope. |
| Hindsight, Cognee, MemOS, Memori | MIT / Apache-2.0 | Hybrid retrieval (BM25 + vectors + graph), consolidation into "observations". | Not needed at our scale (a few thousand prompts). |
| Honcho | AGPL-3.0 | Peer representations. | **Excluded:** AGPL. |

### 3.2 Offline text classification (Node / browser, no network)

| Library | Licence | Use | Verdict |
|---|---|---|---|
| **classificator** (Wozacosta) | MIT | Naive Bayes with Laplace smoothing, explainable predictions (`topInfluentialTokens`), JSON export/import, dual CJS/ESM, TypeScript. | **First choice for WP-L7.** Small, explainable, model is a JSON file we can inspect. Vendor at a tag per `vendor-manifest.json`; keep the MIT notice. |
| wink-naive-bayes-text-classifier + wink-nlp | MIT | NB with cross-validation, confusion matrix; reported 99 % on a chatbot intent corpus with stemming and negation. | Good, but its preprocessing model is English-only (`wink-eng-lite-web-model`); our own Hungarian folding/stemming from the Előszűrő is better. Take its **cross-validation idea**. |
| natural (NaturalNode) | MIT | BayesClassifier, LogisticRegression, TF-IDF. | Large package; use only as a reference. |
| node-tfidf | MIT, zero dependencies | TF-IDF scoring. | Useful to find a session opener's **distinctive words** per category (for the "why" readout). Can also be written in ~40 lines. |
| ml-naivebayes (mljs) | MIT | Gaussian / Multinomial NB over numeric features. | Only if we add numeric features (time of day, length). |
| fastembed-js / transformers.js + all-MiniLM-L6-v2 or multilingual-e5 | MIT / Apache-2.0 (model licences: Apache-2.0 / MIT) | Sentence embeddings on CPU (ONNX). | **Deferred (WP-L8).** Hungarian needs a multilingual model of ~100–500 MB, and the gain over a good word list is unproven at this size. |

### 3.3 Claude Code's own mechanisms (the parts we plug into)

- **`UserPromptSubmit` hook**: receives the full `prompt` (pasted text expanded and marked) before Claude sees it. It can add
  context or block. The Előszűrő already runs here, so it is the natural event source.
- **`~/.claude/history.jsonl`**: prompts with timestamp and project path (used for up-arrow / Ctrl+R). This is the cold-start
  corpus.
- **Auto memory**: typed notes (`user`, `feedback`, `project`, `reference`), MEMORY.md loads the first 200 lines / 25 KB. Our
  profile should *not* write into it. It should **read** `feedback` entries as high-trust layer 7–9 preferences.
- **Settings layers**: `--settings` file, `--permission-mode`, `--model`, `--add-dir`, worktree: the panel's emitted `vrg-launch`
  v1 pack (R1 §6) is where learned presets land. The learner never writes settings directly.

### 3.4 Research on preference learning

- **REALPREF** (EMNLP Findings 2026): LLMs follow stated preferences worse as context grows and as preferences become *implicit*.
  → Learned preferences should be **turned into explicit switches and lines** in the dressed prompt, not left for the model to
  infer from history.
- **PersonaLens** (ACL Findings 2025): separates *explicit* preferences (stated) from *implicit* ones (inferred from habits) and
  measures *user control*. → Our profile marks every entry `explicit` (the user set it) or `inferred` (counted), and shows both.
- **USER-LLM** (Google, 2024) and **RecGPT** (TOIS 2026): user history → compact profile → predict the next item / intent tags. The
  RecGPT split ("mine interests, then predict tags") maps to ours: mine categories, then predict the switch set.
- **ReCAP** (ACL Findings 2026): useful profiles are *context-dependent*, not one static summary. → Condition every preference
  on the operating role (and optionally pillar), never one global profile.

## 4. Conclusions for the design

1. **Categories before learning.** Extend the Előszűrő vocabulary with turn acts and work classes; target < 20 % "other" on the
   S-layer set (WP-L0).
2. **Count choices, not just words.** The Kokpit pick, a preset override, a permission answer and a git op after a prompt are
   labels. Words only *propose* a category; choices *confirm* it.
3. **Key on the session opener, condition on the role.** Profile entries are `(role, work class[, pillar]) → setting value`.
4. **Transparent counting first** (decayed counts with confidence), naive Bayes second, embeddings last.
5. **Source-tag everything.** Drop machine-written prompts (driver, session-to-session briefs) from learning, or learn them
   into a separate profile.
6. **Respect R1's reach.** Suggest in 1–3, preset in 4–9, never locked, and never loosen a permission silently (stricter wins).

## 5. What could not be done here

- `~/.claude/history.jsonl` was not read: auto mode blocked the access. Measuring on full text with timestamps (time-of-day
  habits, true session openers, project split) needs the Founder's go-ahead. It is the first step of WP-L1.
- The Stack was not rebuilt (`node Stack/stack.js build`). The S layer is from 2026-12-11.
- No classifier was trained. The measured accuracy is for the current word list and a regex prototype only.
