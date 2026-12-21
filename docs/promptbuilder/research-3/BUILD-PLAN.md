# Research 3: Build plan for Körülírás (indirect recognition)

Each step is small, measured and reversible. The layer stays off (`rules.json → indirect.enabled: false`) until I3 shows a gain.

| Step | What | Size | Needs | Done when |
|---|---|---|---|---|
| **I0** | Measure and set the bar | S | H: Stack built | the share of real prompts that describe instead of name is known; the Taboo set is 150+ lines |
| **I1** | Mention finder | S | I0 set | ≥ 90 % of positive spans found on the Taboo set, ≤ 1 span per negative on average |
| **I2** | Profiles + T1 scorer, behind the flag | M | I1 | top-1 ≥ 70 % on positives, false anchors ≤ 5 % on negatives, seed eval unchanged. **Prototype built 2026-12-21 (`Prefilter/indirect/`), I1 included: held-out top-1 45.8 %, 58.3 % after learning, 0 wrong anchors — [RESULTS.md](RESULTS.md). Target not met; next gain = `aka.json` profiles.** |
| **I3** | Wire into `analyze()` / `dress()` + the hook | S | I2 | the `description` signal and „körülírva” anchor line appear; `node --test Prefilter/test` green |
| **I4** | Learning: `pb-aliases` v1, confirm/reject, Stack mining | M | I3, Research 2 L1 (`pb-events`) | a confirmed span is recognised next time; a twice-rejected one is muted; the mined list is reviewed once by the Founder |
| **I5** | Kokpit colour view + „Erre gondoltál?” | M | I3 | colours match the entity; a click writes an event |
| **I6** | T2 embeddings (only if I2 is short of its target) | M | I2 numbers | top-1 gain ≥ 10 points over T1 on unseen descriptions; warm latency ≤ 150 ms on this PC |
| **I7** | T3 resolver (optional) | S | I6 or I2 | used on ≤ 5 % of prompts; never in the hook's hot path; sends only the span + ≤ 5 candidate titles |
| **I8** | Generator side: Taboo self-play | S | I2 | per entity, 20 generated descriptions; those that retrieve their own entity join the test set (unseen split) |

## I0: Measure (first, before any code)

1. Rebuild the Stack (`node Stack/stack.js build`). It is 11 days stale, and its sources are on H:.
2. From the S layer, take the typed prompts where the Előszűrő finds **no** direct anchor, but whose session `led-to` exactly one
   pillar. Sample 100, read them, and label each as *describes the thing* / *continues* / *truly new*. That gives the size of the
   problem. It is also the first batch of real (private, uncommitted) test lines and mined alias candidates.
3. Extend `Prefilter/eval/taboo.jsonl` to 150+ lines. The Founder writes 2–3 descriptions for the ~20 entities used most. A description
   counts only if it does not contain the name (the Taboo rule).

**Stop rule:** if fewer than ~3 % of real prompts describe rather than name, build only I1–I3 with `aka.json` and skip I6–I8.

## I2 details

- Files: `Prefilter/indirect/finder.js`, `profiles.js`, `score.js`, `aka.json` (hand-written, `{ format: "pb-aka", version: 1 }`), and
  an `indirect` block in `rules.json` (`enabled`, `cap` 0.45, `minMargin`, the weights, `heads` with the synonym chains).
- Stemming stays the existing `stem()`. The tooling note suggests a vendored Snowball Hungarian stemmer only if the existing
  one-ending stripper measurably loses matches.
- Tests: `Prefilter/test/indirect.test.js` runs the Taboo set at the targets above, plus the existing seed eval.
  `node Prefilter/eval.js run --set taboo` reports top-1/top-3/false anchors.

## I6 details (conditional)

- Candidate model: paraphrase-multilingual-MiniLM-L12-v2 int8 (Apache-2.0, ~118 MB, 384-dim). Compare it against
  multilingual-e5-small and EmbeddingGemma on the Taboo set. See SOURCES-tooling.md for licences and sizes, and confirm them at
  the pinned tag.
- Runtime: Transformers.js on onnxruntime-node. This is the first native dependency in the Prefilter, so it goes through
  `vendor-manifest.json` with an exact version and integrity. The model is fetched by `tools/fetch-vendor.js`, never committed.
- Vectors for the profile sentences are cached with the index. Scoring is brute-force cosine.
- The hook uses T2 only when the model is already warm (a small local server), otherwise T1 alone.

## Registry and house rules touched

- No new tool page or server unless T2 needs a warm server. That would be a `start.servers` entry in `launcher/vrg-menu.json`,
  a catalog entry, `node tools/check-start.js`, `node tools/check-catalog.js` and the Kapu rebuild.
- New formats carry `{ format, version }`: `pb-aka` v1, `pb-aliases` v1 and `pb-taboo-set` v1 (the test set's header line).
- Privacy: no prompt text is stored, only spans of ≤ 8 words. Mined candidates are gitignored. Job codes and client words are
  filtered out of spans.

## Open questions for the Founder (PB-Q10…)

- **PB-Q10:** Should the colour view ask „Erre gondoltál?” inline, or only colour silently and learn from clicks? Proposed: colour
  silently, ask only when the margin is small.
- **PB-Q11:** Is T3 (a model call) allowed at all for this, and is a local model or Haiku preferred? Proposed: off; decide after I2 numbers.
- **PB-Q12:** Who writes `aka.json`? Proposed: the Founder dictates 2–3 descriptions per top entity in one sitting (I0.3); Claude
  drafts the rest for review.
- **PB-Q13:** Should an alias confirmed three times become a real name in the direct matcher (promotion)? Proposed: yes, and it is
  listed in the Kokpit's Tanult tab (Research 2 L4) so it can be undone.
