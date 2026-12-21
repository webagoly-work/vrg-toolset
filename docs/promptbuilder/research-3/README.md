# PromptBuilder Research 3: Körülírás, recognising a thing from its description

*2026-12-21. The Founder's brief: take the writing method of SCP "Taboo" (a thing that may never be named, only described, and
differently every time), and build on the word recognition we have an "elevated" layer that recognises and learns indirect,
description-based references.*

**BLUF.** The Előszűrő today knows things only by their names. Add **Körülírás** beside it, in three parts:

1. a **mention finder** for descriptive phrases;
2. a **profile per entity**: what kind of thing it is, its attributes, what it does, and how it has been described before;
3. a **scorer** in three tiers: pure-JS lexical first, a small multilingual embedding model only if measured short, and an
   optional model call for the few ambiguous cases.

It emits a capped `description` signal into the existing noisy-or score. It learns from the Founder's confirmations and from
Stack-mined prompt → session → pillar links. Confirmed descriptions graduate into real names.

The first step is a **measurement**, not code: how often do real prompts describe instead of name?

| File | What |
|---|---|
| [TABOO-METHOD.md](TABOO-METHOD.md) | the article's technique read as a recognition task: 7 kinds of description (K1–K7), the cues a reader uses, VRG examples, the electrical-word trap |
| [DESIGN.md](DESIGN.md) | the layer: finder, profiles, T1/T2/T3 scorers, the signal, the colour view, learning (`pb-aliases` v1), the test set, risks |
| [BUILD-PLAN.md](BUILD-PLAN.md) | steps I0–I8 with done-when targets, a stop rule, open questions PB-Q10…Q13 |
| [taboo-testset.jsonl](taboo-testset.jsonl) | 40 made-up seed lines (35 positive, 5 hard negative) written by the Taboo rule (`pb-taboo-set` v1) |
| [SOURCES.md](SOURCES.md), [SOURCES-methods.md](SOURCES-methods.md), [SOURCES-tooling.md](SOURCES-tooling.md) | literature and software, with URLs and verification marks |

**Not done here:**
- No Prefilter code was changed.
- The real-prompt measurement (I0) needs the Stack rebuilt on H:.
- Some test-set labels for entities outside the catalog (Dev Night, Kokpit, BACKUP) are marked in their `note` to be checked
  against the Stack's pillar ids.
