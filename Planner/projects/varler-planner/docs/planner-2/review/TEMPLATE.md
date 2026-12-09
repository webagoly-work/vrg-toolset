# R<n> — <family>: review (P1) · template

*Copy this file to `R<n>-<slug>.md` and fill it. Read-only on the code: nothing in `src/` or `tools/baseline/` changes
during P1 (PL2-Q2 A). Every claim carries a `file:line` from the commit named in the header. Figures come from
`docs/planner-2/census/census.json`, never from memory.*

**Family:** <name> · **Modules:** <list from census, with lines> · **Commit:** <short hash> · **Date:** <yyyy-mm-dd> ·
**Reviewer:** <window id, e.g. R3>

## 1. What the family is responsible for
Five to ten lines, in plain words. Then the entry points: the actions it registers (ids), the tools it starts, the
functions other families call (fan-in from the census, top names).

## 2. The model it touches
| collection / state | reads | writes | invariants it relies on | invariants it enforces |
|---|---|---|---|---|
Name every write site (`file:line`). Say whether undo, save, ids and migration cover each write.

## 3. Findings against the principles
One row per finding. Severity: **blocker** (2.0 cannot be built on it) · **major** (must be redesigned) · **minor**.

| id | principle | severity | finding | evidence (`file:line`) |
|---|---|---|---|---|
| R<n>-F1 | P-1 … P-6, or "structure" | | | |

The principles (README §1): P-1 dual source of truth · P-2 a viewport per process step · P-3 autowork with a visible
trail · P-4 one command surface · P-5 nothing silent · P-6 `{format, version}`.
"Structure" covers what the 1.0 review (`docs/planner_1.0_review.md` §2) names: overlapping taxonomies, open-bag
records, duplicated programs, scattered constants, global-scope hazards. Cite its section when a finding confirms it,
and say so when the code has since moved on.

## 4. Keep · merge · drop for 2.0
| part | verdict | why | where it goes in 2.0 |
|---|---|---|---|

## 5. What pins the behaviour today
The specs and golden fixtures that cover this family (census `specs`), what they do **not** cover, and the parity
checks a strangler wave must pass before 1.x code here can be removed.

## 6. Seams for the strangler
Where a 2.0 core could take over this family with the fewest touch points: the functions to wrap, the state to move,
the order.

## 7. Open questions
Numbered, A/B/C, A recommended. Only questions the Founder must answer; everything else is a finding.

---

# R<n> — red team (P2): `R<n>-redteam.md`

Run an independent agent that has **no project knowledge**: give it only this review, the module list and read access
to the code, and ask it to prove findings wrong, find what the review missed, and attack the keep/merge/drop verdicts.
Then verify every point it makes against the code yourself, and record:

| id | red-team claim | verdict | evidence | effect on the review |
|---|---|---|---|---|
| RT<n>-1 | | CONFIRMED · REFUTED · PLAUSIBLE | `file:line` | the finding added / changed / dropped |

Update the review with what was confirmed, and note at its top: `red-teamed: <date>, <n> confirmed, <n> refuted`.
