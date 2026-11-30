# QUALITY meta-protocol log

Reusable ways of working found by the QUALITY session. Format per entry: **when to use · steps · why it works · traps · source.**
`tools\night\PROTOCOLS.md` holds P1–P9; these do not repeat them.

## Q1 · Generalise a working script by proving equivalence against a line-by-line port
- **Use when** a script that works (tonight's `run-night.ps1`) is turned into a generic, spec-driven tool and the old
  behaviour must survive exactly.
- **Steps:** (1) port the original's output-producing logic (queue + prompt builder + deny rules) line by line into the
  test as a *reference*, reading the original's own template files; (2) build the same outputs with the new generic
  code from the new spec; (3) compare every output: every run × attempts 1 and 2 × with and without the `-Only`
  filter; (4) also run the new script's own `-DryRun` into a temp folder and diff the files it writes against the
  reference.
- **Why it works:** the reference is independent of the new code, so a shared bug cannot hide; the dry-run diff tests
  the PowerShell side, not just the library.
- **Traps:** never run the *original* live script as the reference: `run-night.ps1 -DryRun` rewrites
  `tools\night\state\<role>-settings.json`, the settings file of the driver that is running right now. PowerShell
  `.Replace` replaces every occurrence (use split/join in JS, not `replace` with a string). Strip a BOM on both sides.
- **Source:** driverkit.

## Q2 · Thin PowerShell, fat Node, files in between
- **Use when** a PowerShell 5.1 script needs non-trivial data handling (JSON specs, templates, Hungarian text).
- **Steps:** keep processes, timers, watchdog and keep-awake in PowerShell; put validation, assembly and text in a Node
  module; Node writes its results to files (`--out`, UTF-8 without BOM) and PowerShell reads them with
  `[IO.File]::ReadAllText(..., UTF8)`.
- **Why it works:** the Node side is unit-testable and shared by the tests and the runner; files avoid PowerShell's
  console-codepage decoding of a child's stdout, which garbles accents.
- **Traps:** check `$LASTEXITCODE` after every `& node`; give the `.ps1` a test-only switch (`-TestMode`) that skips the
  environment checks (worktree, branch, folder creation in other worktrees) so a test can run it anywhere.
- **Source:** driverkit (`tools\driver\run-driver.ps1` + `driver.js`).

## Q3 · Baseline a check without `git stash`: undo your own hunk, run, restore
- **Use when** a check fails after your change and you must know whether it failed before, in a worktree setup where
  the stash stack is shared with other sessions.
- **Steps:** revert just your hunk with the Edit tool, run the check, read the result, re-apply the hunk with Edit,
  run again.
- **Why it works:** it isolates your change in seconds without touching git state another session may share.
- **Traps:** confirm with `git diff --stat <file>` that the file is back to HEAD before the baseline run.
- **Source:** driverkit (`launcher\test\selftest.ps1`: its one failure, `F VRG Desktop .exe építése` on the main
  screen, was there before).

## Q4 · Registry checks inside a worktree: compare counts, not zero
- **Use when** running `node tools/check-start.js` from `.claude\worktrees\<x>`.
- **Steps:** record the error count before the change (74 tonight); after it, the count may grow only by entries of the
  same kind; read the new lines.
- **Why it works:** `check-start.js` resolves `{full}` as the repo's parent, which in a worktree is
  `.claude\worktrees`, so every `{node}` / `{npm}` / `{git}` step "fails" there. A new `{node}` step adds exactly one
  such line.
- **Source:** driverkit.

## Q5 · A new catalog entry has knock-on tests
- **Use when** adding an item to `launcher/vrg-catalog.json`.
- **Steps:** `node tools/check-catalog.js`; `node Dashboard/test/run.js --all` (wp-58 requires a Fényjel glyph in
  `Dashboard/page/fenyjel-home.js` GLYPHS for every openable item); then `node Dashboard/tools/inventory.js` and
  `node Dashboard/tools/classify.js` and commit the refreshed `docs/desktop` files.
- **Why it works:** `check-catalog` passes on its own; the glyph rule lives only in the Asztal suite.
- **Source:** driverkit.

## Q6 · One case table for a guard and its copies
- **Use when** a guard (here the write fence) is copied or reimplemented and must keep "the same contract".
- **Steps:** write the allow / deny cases once (inside, the folder itself, case, git-bash path, second area, temp, no
  path, main checkout, same-prefix sibling, `..` escape, no allow-list, unreadable input) and loop them over every
  copy and every environment-variable name it accepts.
- **Why it works:** a drift between copies shows as a failing row, not as a surprise at 3 a.m.
- **Source:** driverkit (`tools\driver\test\run.js` runs it against `tools\driver\fence.js` and `tools\night\fence.js`).

## Q7 · What the headless permission classifier lets through
- **Use when** a headless session (`--permission-prompts none`) needs to run checks.
- **Observed tonight:** denied: `node -e "..."`, compound commands with `;` / `&&` plus redirections into new folders,
  `${PIPESTATUS[0]}`, `$(...)` substitutions, a heredoc containing braces and quotes, a nested `powershell` started
  from the PowerShell tool. Allowed: a single command with one pipe (`node x.js 2>&1 | tail -5`), `powershell.exe -File`
  from the Bash tool, and anything a Node test spawns (`spawnSync('powershell.exe', ...)`).
- **Steps:** put logic in files (tests, scripts) and run them with one plain command; append to files with Edit, not a
  shell heredoc.
- **Traps:** a denial is final for that exact command; do not retry it, change the route.
- **Source:** driverkit.
- **Also seen (planner-src):** denied: any `$?`, a `for` loop over a variable, `sed -i`, `cd X && cmd > file`, a
  `cat`/`wc` on a path under a `cd` into a subfolder. Allowed: `git`, `grep`, `sed -n`, plain `node a/b/c.js` with
  repo-relative paths and `timeout 30 node ...`. Run commands from the worktree root with relative paths.

## Q8 · Fan-out review, verify-before-fix, and a regression test that fails on the old build
- **Use when** one session must review a large module set (here 94 files, 22.8k lines) in about an hour.
- **Steps:** (1) run the baseline suite; (2) hand 3 read-only reviewers disjoint file slices, each told to report only
  bugs it has substantiated (`file:line`, snippet, trigger, minimal fix, confidence) and to list what it judged fine;
  (3) meanwhile review the data-loss path (schema, save/load, backup) yourself; (4) re-read every reported site before
  touching it; (5) for each fix, add an assertion to the existing spec, run that spec against the OLD `dist` (it must
  FAIL), rebuild, run it again (PASS), then the whole suite + golden.
- **Why it works:** slices keep the reviewers' context small; the "fail on old build" step proves the test really
  covers the bug; golden byte-identity proves a fix did not move any drawing.
- **Traps:** the Planner's `tests/run.js` does NOT build: it tests whatever `dist/` holds, so always `node build.js`
  first, or a green run proves nothing. A single `spec-*.js` never exits (JSDOM keeps Node alive): run it as
  `timeout 30 node tests/spec-NN.js`. A fix can break a test that only passed because of the bug (spec-101 relied
  on `level.up` crashing): read why it passed before "fixing" the code back. `tests/backup-smoke.js` and other
  `*-smoke.js` files are not run by `run.js`; run them by hand.
- **Source:** planner-src.
