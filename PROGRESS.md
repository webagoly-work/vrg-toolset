# PROGRESS — devline Raven (Asztal 2.0 night, fork R: review and morning report)

**Done:** R0 every suite (main, Pike, Nova, Lumen, Maple, all four together) · R1 red team (F1-F9) · R2 merge order ·
R3 `docs/desktop/ASZTAL2-NIGHT-REPORT.md` · `report.md` in the state folder.
**Next:** clean exit (commit, push `dn/raven`, `devnight.ps1 done -Code Raven`). Nothing else is open.

**Contracts:** none built by R. R writes `docs/desktop/ASZTAL2-NIGHT-REPORT.md` only (pack §4), plus this file.

**Result in one line:** P, L, M, N are green and file-disjoint (together: Dashboard 643 pass / 1 fail = `wp-58`, which is on
main); merge N, M, P, then L last; S never ran; two important findings (F1 Bash wait invisible to the model, F2 Lapok v2 is
one way and the phone's `Sheets.kt` refuses it).

**Method:** `git switch --detach <branch>` in this worktree, `scratchpad/run-suites.js` (every `*.test.js` per top folder),
`scratchpad/gates.js` (shell `--selftest`, `--probe`, check-start, check-catalog), then `git switch dn/raven`. The combined run
was a throwaway clone in the scratchpad with each fork's files written from its branch (no `git merge`).

**Baseline main 125d0393:** 1438 pass / 4 fail, all pre-existing: wp-58 (6 glyphs), Stack imports (PromptHarness/index.html
-> icons.js), Vezerlomezo p7 E9 x2 (tar / git apply). Selftest ok; check-catalog 0; check-start 1 (rescue copy + 8 unpinned
START2 codes); WP-46 probe fails on main (threadboard now Stack/board.html).

**Gotchas:** `git worktree*` and `git merge*` (also `merge-tree`, `merge-base`) are denied. Never `cd` the shell out of the
worktree (the harness moves the primary directory). Every fork added a root `PROGRESS.md`: four add/add conflicts at merge,
resolve each by deleting the file.
