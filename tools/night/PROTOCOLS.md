# Meta-protocols — the reusable ways of working found while setting up and running the night review

Started 2026-11-30 by the setup session (the one that built `tools\night\`). The night sessions add theirs to
`docs\night-review\<role>\META-LOG.md`; the observer's closing run merges everything into
`docs\night-review\observer\99-META-PROTOCOLS.md`. Format per entry: **when to use · steps · why it works · traps.**

## P1 · The night driver (long unattended work)
- **Use when** a job is bigger than one context window or must run without a human (overnight, weekend).
- **Steps:** split the work into parts (`parts.json`, most important first) → one fresh headless `claude -p` per
  part → the prompt is assembled from a fixed rules header + a task template + placeholders → the run must end with
  a sentinel line (`NIGHT-DONE <id>`) → a done mark per part → retry up to 3 times, wait 20 min on usage limits →
  stop starting new parts at the deadline, then always run the closing part (summary / briefing).
- **Why it works:** a crash, a stuck run (watchdog kill) or a full context costs one part, not the night. Done marks
  make it resumable: start it again the next night and it continues.
- **Traps:** a summary-type run must be marked per night, or the next night skips it.

## P2 · Builder + observer with a tagged hand-off
- **Use when** you want fixes AND an independent view in the same window of time.
- **Steps:** two roles in two worktrees; the observer is read-only and writes plans with an action format (priority,
  effort, risk, files, steps, "done when"); safe small actions get a tag (`NIGHT-OK`); the builder picks tagged items
  up per part and in a final catch-up run; the observer's closing run waits for the builder and writes the briefing.
- **Why it works:** the reviewer is not anchored on the fixer's choices, and the plans are precise enough to act on.

## P3 · One worktree per unattended session
- Each session gets its own branch and worktree from `main`; nothing is pushed or merged at night; the morning
  review merges. A night of bad work is one `git branch -D` away from gone.

## P4 · Headless never waits on a permission
- `claude -p --permission-mode auto --permission-prompts none`: the auto-mode classifier decides; anything that would
  prompt is denied and the model is told, so it moves on instead of hanging. Hard limits go into a `--settings` file
  (deny rules + hooks) merged over the repo's settings. No `--dangerously-skip-permissions` needed.

## P5 · Smoke-test the pipeline before leaving it alone
- `-DryRun` (prompts and command lines only) then `-Smoke` (the real `claude -p` path with a one-line prompt and the
  sentinel). Costs cents and minutes; proves the flags, the settings file, result parsing and done marks.

## P6 · Probe the guard rails with harmless attempts
- Ask a headless run, with the night's settings, to try exactly the forbidden things (a `git push --dry-run`, a write
  into the main checkout, a write into another worktree) and report ALLOWED / DENIED; then check the disk.
- **Found tonight:** `Write(path)` deny rules are never matched (only `Edit(path)` rules cover file writes); a root
  `Edit(.../*)` rule matches the `.claude` folder too and so fenced off the worktrees themselves; deny rules on
  existing folders miss newly created ones. **Fix:** an allow-list PreToolUse hook (`fence.js`) that permits writes
  only inside the session's area. Allow-list beats deny-list for "only here".

## P7 · Prompt = rules header + task template + placeholders
- One header per role holds what never changes (where you are, never-do list, commit rules, the sentinel); a task file
  per kind of run holds the job; the driver fills `{{WORKTREE}}`, `{{PART_ID}}`, `{{PATHS}}`, `{{ATTEMPT}}` …
  Attempt > 1 tells the run to continue the cut-off work instead of redoing it.

## P8 · Keep the PC awake only while the work runs
- `SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED)` from the driver, refreshed every minute, released at
  the end. No power-plan change to undo in the morning.

## P9 · Edits to files full of backslashes go through Edit/Write, never inline JS
- Bash-quoted `node -e` scripts lose backslashes; tonight a patch script failed on exactly that and was redone with
  the Edit tool (also in memory: no-inline-js-for-backslash-files).

## P10 · Design in the Founder's grammar
- **Use when** designing anything new for the VRG toolset.
- **Steps:** before the design, ask the Stack for the decision layer and read the charter, `DECISIONS.md` rows, the
  relevant WPs and `CLAUDE.md` rulings; list the patterns found (A/B/C with default, levels and switches, START as the
  front door, `{format, version}`, nothing lost, WP ids, Council owners) in a short table with their sources; then
  design so each choice can be judged by one of those rules.
- **Why it works:** the Founder reviews against rules he already holds, so the review is fast and disagreements are
  about substance, not style. Source: `docs/control/MULTI-LEVEL-CONTROL.md` §0.

## P11 · Reuse-before-build table
- For each new level or feature, add a column "what exists already" naming the module it extends (M12 board, M69
  reader, Döntésnapló write gateway, …). A row with nothing in that column is the real new work; everything else is
  integration. Keeps designs small and stops parallel re-implementations.

## P12 · A quick death is a usage limit
- A headless run that dies within 5 minutes with no result line is treated as an exhausted usage window (wait 20 min,
  not counted as an attempt), whatever the error wording. Otherwise one limit burns every remaining part as "failed".
  (`run-night.ps1`)
- **Night 1 showed the gap (2026-11-30 23:50):** the limit came back *with* a result line (`is_error`,
  `api_error_status` 429, `api_error_type` rate_limit_error, text "You've hit your 5-hour limit · resets 1:30am"),
  which neither rule caught, so 4 parts per role burnt their attempts in seconds. Now (`night-lib.ps1`): the 429
  fields decide first, the text pattern applies only to an error result, and the driver sleeps until 2 min past the
  named reset time (20 min polling when it names none or a date). `test\night-selftest.ps1` replays that line.

## P13 · Attempt numbers come from the logs
- The attempt counter is derived from earlier prompt logs (the first night's too), so a restarted or resumed part is
  told "continue, do not redo" even after the driver itself was restarted.

## P14 · State outside the repo
- `<work root>\night` holds state, logs and the generated settings, so every checkout (main via START, any worktree)
  shares one progress record; old marks are imported idempotently (copy what is missing, never overwrite).
- **No drive in the scripts (2026-12-03, after the H: dropout):** `night-lib.ps1` finds the main checkout from the
  scripts' own folder (a worktree's `.git` file names it) and takes its parent as the work root, so the same files
  run from `C:\VRG-rescue\VRG\Full` today and from `H:\VRG\Full` again later. Prompts get `{{MAIN}}`, `{{FULL}}`,
  `{{VRG}}`. In PowerShell, `$P` and `$p` are one variable: the paths object is `$NP` in the driver.

## P15 · Hourly supervisor task
- `start-night.ps1` registers `VRG night supervisor` (wake-to-run, hourly from an hour after the start until the
  closing time) running `night-supervisor.ps1`: it restarts a driver only if that driver is gone and its night is
  unfinished; once both closing runs are done, STOP is set or the closing time is under 30 min away, it deletes its
  own task. Night 1 had a single check at 01:38 whose log sat on the failing drive, so nobody could tell what it did.

## P16 · Test against a throwaway server instance
- To test something that talks to a real local service (the phone push to the relay), run the real server on a spare
  port (47298) with its data folder redirected (`RELAY_BOARD_DIR` in the scratchpad), from the checkout that has
  `node_modules`. The real board stays clean; stop the instance and delete the folder afterwards.
