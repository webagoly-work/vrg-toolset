# PROGRESS — devline Raven (Asztal 2.0 night, fork R: review and morning report)

**Done:** R0 every suite on main + Pike + Nova + Lumen (Maple pending) · red-team notes below.
**Next:** R0 for Maple at its final head · integration overlay in the scratchpad (P + L + M + N, no git merge) · R1 findings ·
R2 merge order · R3 `docs/desktop/ASZTAL2-NIGHT-REPORT.md` · `report.md`, clean exit.

**Contracts:** none built by R. R writes `docs/desktop/ASZTAL2-NIGHT-REPORT.md` only (pack §4), plus this file.

**Method:** `git switch --detach <branch>` in this worktree, run `scratchpad/run-suites.js` (every `*.test.js` per top folder)
and `scratchpad/gates.js` (shell `--selftest`, `--probe`, check-start, check-catalog), then `git switch dn/raven`. Portable
Node and Electron from `Full\tools`. Never `cd` the shell out of the worktree (the harness moves the primary directory).

**Baseline main 125d0393:** 1438 pass / 4 fail, all pre-existing: wp-58 (6 glyphs), Stack imports (PromptHarness/index.html
-> icons.js), Vezerlomezo p7 E9 x2 (tar / git apply). Selftest ok; check-catalog 0; check-start 1 (rescue copy + 8 unpinned START2
codes); WP-46 probe fails on main (threadboard now Stack/board.html).

**Gotchas:** `git worktree*` and `git merge*` (also `merge-tree`, `merge-base`) are denied: branch heads from `for-each-ref`,
file overlaps from `git diff --name-only`. Sage (fork S) never ran. Every fork added a root `PROGRESS.md`: merging four of them
is four add/add conflicts, resolve each by deleting the file.
