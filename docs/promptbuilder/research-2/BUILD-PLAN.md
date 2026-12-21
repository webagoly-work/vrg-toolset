# PromptBuilder Research 2 — Build plan

*Work packages for the learned-preference system (Tanult), smallest and safest first. Each one ships on its own and leaves the
Kokpit working. Nothing here has been built. 2026-12-21.*

| WP | Name | Size | Depends on | Ships |
|---|---|---|---|---|
| **L0** | Vocabulary: turn acts + work classes | S | — | better Előszűrő categories, an eval set |
| **L1** | Event log | S | L0 | `pb-events` v1 from the hook and the Kokpit |
| **L2** | Learner | M | L1 | `pb-profile` v1, `pb-learn` CLI |
| **L3** | Suggestions in the Kokpit | M | L2 | chips (layers 1–3) and derived "tanult" values (4–9) |
| **L4** | Tanult tab: see / edit / forget / off | M | L2 | the user's control |
| **L5** | R16-learned in the setup panel | S | L3, R1 panel | the gate as part of the 9-layer panel |
| **L6** | Opener prediction: "Szokásos beállítás" | S | L3 | one-button usual setup |
| **L7** | Naive Bayes for work class (optional) | M | L1 + 1 month of labels | vendored `classificator` |
| **L8** | Embeddings (optional, deferred) | L | L7 measured | multilingual model |

## L0 — Vocabulary: turn acts + work classes (smallest, offline, no new files at runtime)

- Add `acts` and `workClasses` to `Prefilter/rules.json` (same shape as `intents`; Hungarian stems with `*`), per DESIGN §2.1–2.2.
- `analyze()` returns `act` and `wc[]`. `intent` stays as it is for existing callers.
- Build an **eval set**: 300 S-layer prompts, stratified by month and pillar, labelled by hand once (act + work class).
  Keep it in `Prefilter/eval/` with job codes and names removed. `node Prefilter/eval.js` already exists: extend it.
- **Done when:** "other" < 20 % on the S layer (today 43.9 %), act accuracy ≥ 90 % and work-class accuracy ≥ 75 % on the eval set,
  the existing Prefilter tests pass, and the hook stays < 20 ms.

## L1 — Event log

- `Prefilter/hook.js` appends one `pb-events` v1 line per prompt when learning is on (default **off** until the Founder turns it
  on). It writes `src`, role (from the terminal type's env var), act, wc, pillar, lexicon stems only, and the length.
- The Kokpit posts `pick` / `override` events to its own server (`serve.js`, port 8816), which appends them.
- Location: `<Full>\notes\promptbuilder\pb-events.jsonl`, fallback `%APPDATA%\VRG\promptbuilder\`. Rotate monthly.
- One-time cold start from `~/.claude/history.jsonl` (`pb-learn --import-history`), only after the Founder approves, through the
  same filter.
- **Done when:** a test feeds 20 synthetic prompts (with a fake job code and a name) and the log contains no raw text, no job
  code and no name. The reader refuses a wrong `format`.

## L2 — Learner (`pb-learn.js`)

- Folds events into `pb-profile` v1: decayed counts per `(role, wc[, pillar]) → dim → value`, share, `n`, `conf`, `why` lines,
  retire-on-override, `forgotten` respected, machine events in their own bucket.
- CLI: `--show` (a table), `--audit` (every stored word and its count), `--forget <id|dim|all>`, `--explain <id>`.
- Pure Node, zero dependencies, `node --test` suite with fixed event fixtures (decay, retirement, forgetting, machine split).
- **Done when:** the fixtures give the expected profile byte for byte, and `--audit` on real data shows no client names.

## L3 — Suggestions in the Kokpit

- The Kokpit loads `pb-profile` (through `serve.js`) and, after the role and the first words are known, shows:
  - layers 1–3: chips "Szokásod: munkafa (14/16)", one click applies;
  - layers 4–9: derived values with the reason **tanult** and a ⓘ to the card.
- Every accept / override goes back as an event (L1).
- **Done when:** the gate table of DESIGN §5 is a tested function (every layer × facing × direction case), and a browser check
  shows a chip and a derived value with their computed styles. Per CLAUDE.md, verify by computed style, not by screenshot.

## L4 — Tanult tab

- Cards per preference: see, edit (→ explicit), pin, widen context, forget; the three switches (learning / suggest / preset);
  per-role off; "fresh start" (archive, never delete); export.
- Uses the Mélyvíz look and the house resizable-divider rule if it has panes.
- **Done when:** forget survives a rebuild (the forgotten id does not come back), switching learning off stops the hook writing
  (tested), and the Job role shows "words off" by default.

## L5 — R16-learned in the 9-layer panel

- When the R1 setup panel exists (PB-Q1), the learned source becomes one more rule source with the precedence of DESIGN §5.
- **Done when:** the panel never emits a contradiction (R6), a learned value never loosens a permission, and locked items never
  show a learned value.

## L6 — Opener prediction: "Szokásos beállítás" (usual setup)

- Rank the work classes for the opener (L0 words + role + time + pillar, weighted by the profile's priors), pre-select the top
  one, and offer one button that applies all preset-reach values for that `(role, wc)`.
- **Done when:** on the last month of real openers the top-1 work class beats the L0 rules alone, and the button's applied set
  equals what the gate allows.

## L7 — Naive Bayes for work class (optional)

- Vendor `classificator` (MIT) at a **tag** through `vendor-manifest.json` and `tools/fetch-vendor.js`, with the MIT notice kept.
  Train only on **confirmed** labels (Kokpit picks). Features: Előszűrő stems + role + pillar tokens.
- **Done when:** it beats L0 + L6 on a held-out month by ≥ 5 points top-1, and `topInfluentialTokens` feeds the `why` lines.
  Otherwise it is not switched on.

## L8 — Embeddings (deferred)

- Only if L7 plateaus. A multilingual sentence model (e5 family) through an ONNX runtime, local. Cost: ~100–500 MB on disk, a
  warm-up per process. Needs the same held-out comparison.

## House-rule checklist for every WP

- New file formats carry `{ format, version }` (`pb-events`, `pb-profile`).
- Event and profile files live outside the repo and are never committed (privacy, CLAUDE.md "things that must not be committed").
- A new page or tool gets its `launcher/vrg-menu.json` and `vrg-catalog.json` entries in the same change, then
  `node tools/check-start.js` and `node tools/check-catalog.js`.
- Vendored code is pinned to a tag, with its licence notice copied.
- Browser checks serve the page over localhost (never `file://`), and colour behaviour is checked through computed styles.

## Open questions (in addition to R1's PB-Q1..Q5)

| # | Question | A (recommended) | B | C |
|---|---|---|---|---|
| PB-Q6 | Learning on by default? | **Off until the Founder switches it on once; then on for all roles except Job (counts only)** | On everywhere | Off; manual "learn from this session" |
| PB-Q7 | Cold start from `history.jsonl`? | **Yes, once, through the filter, after approval** | No, start empty | Use the Stack S layer only |
| PB-Q8 | Where do the files live? | **`<Full>\notes\promptbuilder\` with an `%APPDATA%` fallback** | Inside the repo, gitignored | OneDrive `Shared` |
| PB-Q9 | Night/driver prompts | **A separate machine profile that tunes the driver's presets** | Ignore them entirely | Mix them in |
