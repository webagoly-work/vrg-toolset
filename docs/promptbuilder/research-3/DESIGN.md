# Research 3: Design of Körülírás, the indirect (description-based) recognition layer

*PromptBuilder research program, 2026-12-21. Builds on the Előszűrő (`Prefilter/`), Research 1 (the configuration vocabulary) and
Research 2 (axis C "target", the `pb-events` log). Working name: **Körülírás** (periphrasis). In code: `Prefilter/indirect/`.*

## 0. BLUF

Put a second recogniser beside the Előszűrő's name matcher. It finds **descriptive phrases** in a prompt, scores them against a
**profile of every known entity** (what kind of thing it is, its attributes, what it does, how it has been described before), and
emits a new signal, `description`. That signal is **capped below a real name's weight** and goes into the same noisy-or score.

The layer **learns** in two ways:
- a description the Founder confirms becomes a learned alias of that entity;
- a prompt that named nothing, but whose session went on to work on one entity, becomes a candidate alias mined from the Stack.

It runs in **three tiers**, so it stays offline and fast by default:

| Tier | What it uses | Dependencies |
|---|---|---|
| T1 | lexical profiles in pure JS | none |
| T2 | one small multilingual embedding model | one vendored model, only if T1 measurably misses |
| T3 | a model call, only for the ambiguous few | optional, off by default |

It is proven on a **Taboo test set**: descriptions written by the article's rule (never the name, a new wording every time).

## 1. Where it sits

```
prompt ─► tokenize/stem (existing) ─► direct signals (existing: codephrase, job, path, catalog name, lexicon word …)
                     │
                     └─► Körülírás: mention finder ─► candidate spans ─► scorer T1 (+T2) ─► ranked entities
                                                                              │ margin small? ─► T3 resolver (optional)
                                                                              ▼
                         signal { kind: 'description', text: span, weight ≤ cap, ref: entityId, via: 'K1'…'K7' }
                                                                              ▼
                                           noisy-or score (existing) ─► verdict ─► dress (anchor marked „körülírva”)
```

Nothing in `analyze()`'s output shape breaks. A new signal kind is added, and anchors gain an optional `via: 'description'`.
`rules.json → indirect` holds every number. The layer is off unless `indirect.enabled` is set, so the existing seed eval is the
regression guard.

## 2. Parts

### 2.1 Mention finder (which spans could be descriptions)

The finder uses rules, Hungarian first and English second, and runs over the existing tokens:

- **Definite noun phrase with a modifier.** `a/az` + 1–4 modifiers + head noun: „a réteges térkép”, „a fekete menü”. In English,
  `the` + modifiers + noun.
- **Relative clause.** „az a(z) X, ami/amivel/ahol/amiben …” and „amivel … -ok”: „amivel a telefonon rajzolok”. In English,
  „the X that/where/which …”.
- **Placeholder noun.** *izé, cucc, program, oldal, menü, app, ablak, gép, futás, tool, thing, page*. A vague head is a strong hint
  that a description follows.
- **Anaphor.** „az előbbi / a fenti / ez a / az említett X”, „said X”, „the X in question”. These are resolved against the
  session's anchors (K4), not against the profiles.
- Spans inside a direct match are skipped. A name was already found there.

**Output:** spans with their head noun, modifiers, verbs and kind guess (K1–K7).

### 2.2 Entity profiles (what a description is matched against)

There is one profile per entity, **built offline**. It goes into the existing index cache when the sources change.

| Field | Meaning | Built from |
|---|---|---|
| `types` | the head nouns that fit (térkép, gráf, verem, menü, launcher, város, app …) | catalog `type` + `qualifier`, a hand-kept head-noun lexicon (`indirect.heads`, ~80 words with synonyms: the K2 chains) |
| `attrs` | distinguishing words (réteges, 3D, fekete, 8-bites, telefonos, éjszakai) | catalog `qualifier`, Stack node briefs, README first paragraph, GLOSSARY entries |
| `does` | function verbs (rajzol, keres, indít, ment, árat ad) | README first paragraph, catalog group, Stack F-layer text |
| `rel` | part-of / runs-on / opened-from (START → P → B) | menu tree, catalog `parent`, Stack links |
| `aka` | **hand-written descriptions**, the Founder's own words | `Prefilter/indirect/aka.json` (versioned, reviewed) |
| `learned` | confirmed and mined aliases, with counts and dates | `pb-aliases` v1 (§4) |

The catalog itself is **not** changed. Profiles are derived from it, so the catalog stays the one registry.

### 2.3 Scorer T1: lexical, pure JS (the default)

For a span *s* and an entity *e*:

```
type   = 1 if s.head ∈ e.types (via the synonym chain), 0.5 if the head is a placeholder noun, else 0
attr   = Σ idf(w) for the words of s found in e.attrs ∪ e.does, normalised    (an attribute rare across entities counts more)
alias  = max similarity of s to e.aka ∪ e.learned  (stemmed token overlap; exact learned phrase = 1)
sal    = 1 if e is among the session's anchors / prior (K4), decaying with turns
score  = w_alias·alias + w_type·type·attr + w_sal·sal          (weights in rules.json)
```

These are the rules the domain trap needs:
- `type` alone never fires;
- `attr` alone fires only when the word is unique to one entity (idf above a floor);
- `sal` alone resolves only an anaphor span.

Implementation: BM25-style weighting over the profile fields with the existing `stem()`. Target ≤ 5 ms with ~150 entities.

### 2.4 Scorer T2: embeddings (only if T1 is measured short)

One small multilingual sentence-embedding model runs in-process. Each profile becomes 5–20 short sentences: the `aka` entries,
the qualifier, the README line. Their vectors are pre-computed, and brute-force cosine is enough at this size. This catches the
K2/K5/K7 wordings the lexicon has never seen. The model choice and its numbers are in the tooling notes ([SOURCES.md](SOURCES.md),
§Tooling). It is vendored with a pinned version and licence by `vendor-manifest.json`, as the house rule requires.

### 2.5 Resolver T3 (optional, off by default)

T3 runs only when the top-2 margin is small and the prompt is about to be dressed. The candidate list (≤ 5 entity titles + their
`aka` lines) and the span go to a small model, which returns an id or "none". The model is never sent the whole prompt or any job
or client data. The answer is cached per span. **Kokpit alternative:** ask the Founder in one line, „Erre gondoltál: VRG Rétegverem?”,
which is also the best labelled example the learner can get.

### 2.6 The signal

```
{ kind: 'description', text: 'a réteges térkép', weight, ref: 'stack', via: 'K1', score, margin }
weight = min(indirect.cap, calibrated(score))         indirect.cap = 0.45 (below a catalog name's 0.6)
```

- Only the best entity per span becomes an anchor, and only when `margin ≥ indirect.minMargin`.
- Negation (the existing `negation` ranges) applies unchanged.
- In the dressing, the anchor line says „(körülírva: „a réteges térkép”)”. The session can then see why the anchor was chosen.

## 3. Showing it: the colour view (the article's own idea)

In the Kokpit's prompt box, colour each recognised description by its entity, as the article colours its descriptions, with a
hover that says which entity and why (K-kind, matched attributes). A click opens a small menu:

- *igen*: a confirm event;
- *nem ez, hanem…*: a correction event;
- *ne jelöld*: a reject event.

Every click is a labelled example. The resolver needs no extra UI.

## 4. Learning

### 4.1 Explicit (high trust)

Confirm, correct and reject events from the colour view and the „Erre gondoltál?” line go to the Research 2 event log
(`pb-events` v1) as `alias.confirm` / `alias.reject`, with the **span only** (≤ 8 words), never the prompt.

### 4.2 Implicit (mined, low trust)

The Stack already links a prompt (S layer) to its session (U) and to what the session touched (C, L, the pillar: `led-to`). Take
the prompts that the Előszűrő found **no** direct anchor in, but whose session went on to work on exactly one pillar. Their
descriptive spans are **candidate aliases** of that pillar. This is query-log synonym mining. A candidate becomes `learned` only
after it recurs, or after one explicit confirmation.

### 4.3 The alias store: `pb-aliases` v1

```json
{ "format": "pb-aliases", "version": 1,
  "aliases": [ { "entity": "stack", "span": "réteges térkép", "stem": "reteg terkep", "kind": "K1",
                 "confirm": 3, "reject": 0, "mined": 2, "first": "2026-12-21", "last": "2026-12-28", "state": "active" } ] }
```

| From | To | When |
|---|---|---|
| `candidate` | `active` | (confirm ≥ 1 and reject = 0) or mined ≥ 3 |
| `active` | `lexicon` | confirm ≥ 3. The alias is promoted into the direct matcher at a feature-name weight, so a description used often becomes a name. |
| any | `muted` | reject ≥ 2, or reject > confirm |

Aliases decay after 90 days without use. The reader refuses an unknown `format`. The file lives beside the profile (gitignored
cache for mined entries; `aka.json` stays committed for the hand-written ones).

### 4.4 How this ties to Research 2

Research 2's axis C ("target") is the entity. Körülírás makes axis C fill in when the Founder describes rather than names, which is
when the direct matcher returns "other". Research 2 measured 43.9 % "other" for Prefilter *intents*. That is a different axis, but it
is the same symptom: a vocabulary that only knows names.

## 5. Proof: the Taboo test set

- **Positives.** For each of ~40 entities, 5 descriptions written by the article's rule: no word of the entity's name, a different
  wording each time, and the kinds mixed (K1, K2, K4 with a prior, K5, K7). Hungarian first and some English.
- **Hard negatives.** Electrical-work sentences using the same nouns („a doboz a fal mögött”, „a kör a konyhában”, „a második
  réteg a terven”). These must stay independent or unsure.
- **Seed regression.** The existing `Prefilter/eval/seed.jsonl` must not get worse.
- **Metrics.** Top-1 and top-3 entity accuracy on positives; false-anchor rate on negatives; verdict accuracy on the seed set.
  Report T1 alone, then T1+T2, so T2 is added only for a measured gain.

The sets are `Prefilter/eval/taboo.jsonl` (dev) and `taboo-holdout.jsonl`. Their examples are made up. They are not taken from real
prompts. The first T1 numbers are in [RESULTS.md](RESULTS.md).

## 6. Risks and guards

| Risk | Guard |
|---|---|
| Electrical words light up VRG entities (the domain trap) | type + unique attribute required; the cap; hard-negative tests |
| A learned alias drifts or is wrong | trust levels, rejects mute, decay, the Kokpit shows why |
| Privacy: spans are the Founder's text | spans only (≤ 8 words), never the prompt; no client or job words (the job-code list filters them); mined cache gitignored |
| Latency | T1 in the hot path; T2 loads lazily and is skipped in the hook if it is not warm; T3 never in the hook |
| A model dependency rots | T2 pinned and vendored; T1 is enough to run; T3 optional |
| Over-dressing: wrong context added to a session | the cap keeps one description below "context" on its own unless something else agrees; unsure → one cheap Stack check (existing) |
