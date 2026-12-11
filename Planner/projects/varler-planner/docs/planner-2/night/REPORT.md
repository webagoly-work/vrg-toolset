# Planner 2.0 night run: the morning report

*`GO PLANNER2 NIGHT`, 2026-12-10 00:20–01:25, on the travel laptop. Worktree `.claude/worktrees/planner2-night`, branch
`planner2/night` (pushed to origin). Nothing in `src/`, `tests/`, `tools/baseline/` or `dist/` changed. Everything below
is provisional on the batch: every open question was taken as A.*

## Summary

**Every stage ran except N8 (the dig).** N8 is waiting for home, because account B's transcripts are only on the desktop's H:.
- Seven family reviews were done. Each was red-teamed by an independent agent with no project knowledge, and every red-team claim was then checked against the code.
- The synthesis, the god's view (published and archived), the P4 core design draft and the wave-1 wiring build pack are written.
- The batch holds **58 questions (D-1…D-58)**, all assumed A.

**Baseline (N0, at 60b65b5b):** `npm ci`, build of 92 modules, **4039 assertions in 122 suites, all green, golden 70/70**.
- Census: 92 modules · 22 928 lines · 2 609 globals · 317 actions · 122 specs.
- The wiring engine `tools/baseline` adds 25 files and 3 859 lines.

**Findings:** 171 in total (**9 blocker · 84 major · 78 minor**), none withdrawn.
- Red team: 134 claims, **129 confirmed · 3 refuted · 2 plausible**.
- 45 live defects in today's 1.x, 9 of them reproduced in jsdom against `dist/`. 10 are proposed for a 1.x hotfix pack.

### The three most important findings

1. **P-1 has no models yet.** Geometry is split between the document and globals outside it (R1-F1). The geometry↔topology link is a mix of loose fields, coordinate coincidence and three follow rules that disagree (R1-F2, R2-F1, R5-F6, R3-F3). The wiring workline must build the link records first (P4-core §1, W1 steps 1–5).
2. **Reloading a workspace never saved as a project wipes its walls and devices, and autosave then keeps the wipe** (R1-F24 = R6-F25, reproduced). Two more data faults were reproduced beside it:
   - the wall generator duplicates its walls after undo or reload (R1-F6)
   - an edited storey height is lost on reload (R1-F7)
3. **The money path double-counts cable** (MP-1, R2-F14 = R4-F19, reproduced): 50.3 m on the BOM against 27.8 m carried, plus a "Vezeték undefined mm²" row. The same mixed section shape breaks the circuits sidebar, labels and QR text (R2-F22).

Close behind:
- actions take no arguments, and 233 menu closures bypass the registry (R6-F1, R6-F2)
- the QR network fix was never committed, though its test exists (R6-F6)
- phone control over the relay is ungated by pairing (R6, Q7)
- a device has five identity keys and two stored circuit models (R4-F3, R4-F1)

## Stages

| Stage | State | Output | Time |
|---|---|---|---|
| N0 setup, baseline, census | done | PROGRESS.md, census at 60b65b5b | 00:20–00:35 |
| N1 R1 Core & model + Interaction | done | `review/R1-core-model.md` + red team: 3 · 12 · 12, RT 17/0/1 | 00:40–00:48 |
| N2 R3 wiring engine | done | `review/R3-wiring-engine.md` + red team: 0 · 7 · 12, RT 19/1/0 | 00:40–00:52 |
| N3 R2 wiring UI | done | `review/R2-wiring-ui.md` + red team: 2 · 16 · 12, RT 20/0/0 | 00:40–00:52 |
| N4 R4 Electrical | done | `review/R4-electrical.md` + red team: 2 · 13 · 7, RT 18/0/0 | 00:40–00:48 |
| N5 R6 command surface + links | done | `review/R6-command-surface.md` + red team: 2 · 15 · 9, RT 19/0/1 | 00:40–00:51 |
| N6 R5 render + editors | done | `review/R5-render-editors.md` + red team: 0 · 11 · 13, RT 17/1/0 | 00:40–00:46 |
| N7 R7 stack, cinema, sketch | done | `review/R7-stack-cinema-sketch.md` + red team: 0 · 10 · 13, RT 19/1/0 | 00:40–00:47 |
| N8 D1 account-B dig | **waiting for home** | `review/D1-account-b-dig.md` (what to run at home) | — |
| N9 P1 synthesis | done | `review/SYNTHESIS.md`, README §7 status + §8 | 00:53–00:57 |
| N10 P3 god's view | done | `tools/godsview.js` + `godsview.test.js` (5 pass) → `godsview/index.html` | 00:45–00:54 |
| N11 P4 core design draft | done | `design/P4-core.md` | 00:56–01:07 |
| N12 W1 build pack | done | `design/W1-wiring-editor.md` | 01:06–01:17 |
| N13 batch + report | done | `night/DECISIONS-BATCH.md`, this file | 01:17–01:25 |

Severity triples are blocker · major · minor; RT is confirmed/refuted/plausible. The commit lines of N2 and N3 count R3 as 0 · 8 · 12 and R2 as 2 · 17 · 12. That script counted a cell like "blocker (was major)" twice. The table uses the synthesis's row count.

**God's view:** https://claude.ai/artifact/SWf1xrgf7xFv8x545oorDY (private). It is also in the Archive as `planner-god-s-view`. Regenerate it with `node tools/godsview.js`.

## What differed from GO-PLANNER2-NIGHT.md

- **Base branch (D-1).** The laptop's base checkout was on `ccr-2466c7e9-llfitq` (Nooro work), not `remote/2026-12`. The run merged `origin/remote/2026-12` (817d87b2) instead. The base checkout was not touched.
- **The seven reviews ran in parallel,** not one after another, and each stage was committed when its verification finished. So the commit order is N0, N6, N7, N4, N1, N5, N2, N3. The reviewers had the other reviews' paths for seams, but not their finished text.
- **The R3 reviewer hit its turn limit after writing a complete file.** Its red team and verifier then corrected 24 line citations (RT3-1).
- **The red-team verifiers were fresh general-purpose agents,** not `theresa`, because they also applied the confirmed points to the review. Each review carries its `red-teamed:` line.
- **The god's-view page template is at `docs/planner-2/godsview/template.html`.** It stays under `docs/planner-2`, as rule 3 asks. The Archive entry changed `Archive/index.json`, `index.js` and `files/planner-god-s-view.html`, as N10 requires.

## Blocked or waiting

- **N8 is waiting for home.** On the desktop, run `GO PLANNER2 NIGHT` once more. It does N8 and then refreshes `SYNTHESIS.md` §7 "the dig".
- **Nothing else is blocked.** Every push succeeded.

## Commits (planner2/night)

```
8e461552 N12  wave-1 build pack, the dual-source-of-truth wiring editor
43d3f730 N11  P4 core design draft
3b375a0d N9   P1 synthesis + README §8
0cb74b60 N10  the god's view, published and archived
a184aab6 N8   waiting for home
58cbc61b N3   R2 review + red team
234f0f30 N2   R3 review + red team
4241610b N5   R6 review + red team
5881313c N1   R1 review + red team
23a9bee6 N4   R4 review + red team
9830453f N7   R7 review + red team
b3b7980b N6   R5 review + red team
4c487d3b N0   baseline + census
60b65b5b      merge origin/remote/2026-12 into planner2/night
```

Plus the N13 commit that adds this file.

## In the morning

1. **Answer the batch:** the quick list at the top of `night/DECISIONS-BATCH.md`, in one line.
2. **Decide on the hotfix pack, and do it first** (D-8, R1-Q7). These are live data-loss and money faults in 1.x today. See `SYNTHESIS.md` §3, rows marked H.
3. **At home:**
   - run `GO PLANNER2 NIGHT` for N8;
   - merge with `git merge --no-ff origin/planner2/night` into `main`, in the same session that merges `remote/2026-12` (GO-REMOTE §4);
   - then say `GO PLANNER2` to apply the answers.
