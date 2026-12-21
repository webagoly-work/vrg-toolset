# Research 3: T1 prototype results (2026-12-21)

Code: `Prefilter/indirect/` (`indirect.js`, `heads.json`, `eval.js`), tests: `Prefilter/test/indirect.test.js`.
Sets: `Prefilter/eval/taboo.jsonl` (dev, 35 positives and 5 negatives) and `Prefilter/eval/taboo-holdout.jsonl` (24 and 8).
Both are made up by Claude, not taken from the Founder's prompts. T1 is **not wired into `analyze()`** (BUILD-PLAN I3).

```bash
node Prefilter/indirect/indirect.js "a réteges térkép keresője üres"     # one prompt: spans, ranking, anchor
node Prefilter/indirect/eval.js --misses                               # dev set
node Prefilter/indirect/eval.js --set holdout --learn-from dev         # held-out, after the simulated corrections
node --test Prefilter/test/indirect.test.js
```

## Numbers

| Run | top-1 | top-3 | anchored right | anchored wrong | false anchors (negatives) |
|---|---|---|---|---|---|
| dev, no learning | 42.9 % | 74.3 % | 22.9 % | 2.9 % (1) | 0 / 5 |
| **held-out, no learning** | **45.8 %** | **66.7 %** | **33.3 %** | **0 %** | **1 / 8** |
| **held-out, after 27 corrections learnt from dev** | **58.3 %** | **79.2 %** | **45.8 %** | **0 %** | **1 / 8** |

How to read the columns:
- **top-1:** the best-ranked thing is the right one.
- **anchored:** the layer was sure enough to emit an anchor. An anchor needs ≥ 2 evidence words and a 25 % margin over the
  runner-up.
- **Latency:** 3–6 ms median per prompt, ≤ 12 ms max, with ~175 entities in pure JS. No dependencies.

**Two caveats:**
- The sets are small. One line is 4 points on the held-out set, so read the rates as rough.
- The held-out lines were written by the same author who wrote the lexicon. They were written after the scorer was frozen and
  before any score was seen, but they are not the Founder's words.

## What the numbers say

1. **Precision is good, recall is low.** When T1 anchors, it is almost always right: 0 wrong anchors on the held-out set, 1 on
   dev. It is silent on about two thirds of descriptions. That fits the design: a wrong anchor adds wrong context to a session,
   while silence just leaves the direct matcher's verdict.
2. **Learning works and transfers.** The 27 corrections from the dev set were never shown the held-out wordings, yet held-out
   top-1 rose 12.5 points and anchored-right rose 12.5 points, with no new wrong anchors. Learning is the simulated „nem ez,
   hanem…” click: the missed description's spans become an alias of the right entity. This is the strongest finding: the system
   gets better from use.
3. **The bottleneck is the profiles, not the matcher.** 137 of 175 entities have no README paragraph. Their only description is
   the catalog qualifier plus the desktop inventory's one-line note.

## Why the held-out misses missed (16 lines)

| Cause | Lines | What would fix it |
|---|---|---|
| Profile in one language, prompt in the other (HU prompt, EN-only qualifier, or the reverse) | ho-06 kapu, ho-10 kisokos, ho-11 inventory, ho-15 backup, ho-16 kokpit, ho-20 console | `aka.json` (2–3 Founder descriptions per entity, both languages), learning, or T2 embeddings (multilingual) |
| Right at top-1, but not sure enough to anchor (one evidence word, or small margin) | ho-12 weather, ho-17 mindmap, ho-21 valena | learning, or a T3 resolver / „Erre gondoltál?” |
| Hungarian compound with the head at the end (parancs*menü*, kód*térkép*, villany*tervező*) | ho-03, ho-05, ho-09 | a compound splitter. Matching any 4-letter class word inside a word was **tried and dropped**: no top-1 gain, one more wrong anchor. |
| A one-word description („többrétegű”, „terepen”) | ho-01, ho-07 | none needed: one word should not anchor |
| Close neighbours (isometric campus view → the Tablet launcher; the graph → the commit view) | ho-19, ho-02 | richer profiles; T2 |
| **False anchor:** „a good Android app for measuring light” → VRG Mobile | ho-n8 | a generic phrase that is also the entity's whole profile. Fix by negative learning (a reject event), and by running T1 only when the direct matcher already sees some VRG pull. |

## What this means for the build plan

- **I2 (T1) is shown to be useful as a high-precision, learn-from-use layer.** It is not yet a high-recall recogniser.
- The cheapest next gain is not T2 but **profiles**: `aka.json` with the Founder's own 2–3 descriptions for the ~20 most-used
  entities (PB-Q12), plus wiring the learning loop to real corrections (I4).
- **T2 (embeddings) is justified only for the cross-language misses.** Measure it after `aka.json` exists, so its gain is not just
  making up for empty profiles.
- Before I3 (wiring into `analyze()`), add the rule from the false anchor: a description anchor counts only in a prompt that
  already has some VRG signal, or when the description is a learned alias.
