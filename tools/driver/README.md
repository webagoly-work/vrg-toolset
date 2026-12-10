# VRG driver: long unattended Claude work, run by run

A **driver** chains many headless `claude -p` runs into one unattended job (a night, a weekend). Each run is fresh,
so a crash, a usage limit, a stuck run or a full context costs one run, not the job. The Kokpit (`PromptHarness\`)
dresses **one** prompt; a driver runs **many**, and can use the Kokpit's presets to dress its task templates.

This folder is the generic form of `tools\night\` (the 2026-11-30 overnight review). Everything that was
night-specific is now a **spec file**; `specs\night-review.json` reproduces that night exactly (the tests prove
it prompt by prompt).

| File | What it is |
|---|---|
| `run-driver.ps1` | Runs one role of a spec: processes, watchdog, retries, limit waits, deadline, done marks, keep-awake. ASCII, PowerShell 5.1. |
| `driver.js`, `lib.js` | The spec: validation, the queue, the prompts, the settings file, the plan the `.ps1` reads. |
| `fence.js` | The write fence (PreToolUse hook): writes only inside the role's `writable` folders and the temp folder. Same contract as `tools\night\fence.js`. |
| `new-driver.js` | The creator: "make your own driver" (START C → D). |
| `specs\` | Spec files and spec folders. |
| `test\run.js` | `node tools\driver\test\run.js` |
| `runrec.js` | Run records (`vrg-run` v1): `<work root>\night\runs\<runId>\run.json`, runId = the night's date + driver. `node tools\driver\runrec.js <event> --driver .. --role .. --until yyyy-MM-ddTHH:mm [--part ..]` (the drivers call it; it never fails a run), `show [id]` to read. |
| `control.js` | Reads and steers runs: the drivers in `Mobile\catalogue\drivers.json` (`vrg-drivers` v1) only; start = the driver's own `.cmd`, detached; stop = its STOP file. `VRG_DRIVER_DRY=1` starts nothing. |
| `serve.js` | The Hajtómű server, `http://127.0.0.1:8817` (START O → D): `GET /api/drivers`, `/api/runs`, `/api/runs/<id>`, `POST /api/runs`, `POST /api/runs/<id>/stop`; local only. The phone reaches the same module through the relay (`driver.*`). |
| `test\runs.js` | `node tools\driver\test\runs.js` (runrec, control, serve, nightq) |

## The protocol

1. **Split** the work into parts (a parts file, most important first), plus opening runs (an overview) and closing
   runs (a summary, a briefing).
2. **One fresh `claude -p` per run.** Its prompt = the role's **header** (what never changes: where you are, the
   never-do list, commit rules) with the run's **task template** put in at `{{TASK}}`, then the `{{PLACEHOLDERS}}`
   filled in.
3. **The run must end with the sentinel line** (`NIGHT-DONE <id>`, `RUN-DONE <id>`, …). No sentinel = failed.
4. **Done marks** per run: parts and `once` runs stay done (start it again and it continues); other opening and
   closing runs are per night.
5. **Retries:** up to `maxFailures`, `failWaitMin` apart; a usage limit waits `limitWaitMin` and does not count.
6. **Deadline:** after `until` (plus the role's `partsDeadlineOffsetMin`) no new runs start, except `final` closing
   runs, which still get `finalGraceMin`. A `STOP` file in the state folder stops it gently.
7. **Two roles** may work side by side in their own worktrees; a role with `waitFor` holds its final run until the
   other one has signalled done (`signalsDone`), so a briefing sees everything.
8. **Guard rails:** `--permission-mode auto --permission-prompts none` (nothing waits for a click), deny rules for
   git commands that leave the branch, an `Edit(…/.claude/**)` deny, and the allow-list fence.

`tools\night\PROTOCOLS.md` explains why each piece is there.

## Running a spec

```
powershell -NoProfile -ExecutionPolicy Bypass -File tools\driver\run-driver.ps1 -Spec <spec> -Role <role> [-Until 07:00]
  -DryRun      prompts + settings + the command lines in the log, nothing runs
  -Smoke       the real claude path with a one-line prompt (costs cents): proves the flags and the result parsing
  -Only a,b    just these parts
  -StateDir    state, logs and marks elsewhere (default tools\driver\state\<name>, logs under it)
node tools\driver\driver.js validate --spec <spec>          check a spec
node tools\driver\driver.js list --spec <spec> --role <r>   the queue
node tools\driver\driver.js prompt --spec <spec> --role <r> --item <id> [--attempt 2]   one prompt
```

Always `-DryRun`, then `-Smoke`, before leaving a driver alone. A spec folder made by the creator has a `start.cmd`
that creates the worktrees and opens one window per role.

## The spec (`{ "format": "vrg-driver", "version": 1 }`)

Any other `format` or `version` is refused.

| Field | Meaning |
|---|---|
| `name`, `title`, `about` | Lower-case name (state folder, session names), window title, a note. |
| `templates` | Folder of the header and task files, relative to the spec file. |
| `vars` | Path tokens: `{main}`, `{wtRoot}`, … Built in: `{repo}` `{driver}` `{specDir}` `{templates}` `{name}`, per role `{role}` `{worktree}` `{branch}`. |
| `placeholders` | `{{NAME}}` values for the templates (UPPER_CASE; may use path tokens). Also usable as `{NAME}` in paths. |
| `parts` | `{ file, formats?, testDefault? }`: a `vrg-driver-parts` (or `vrg-night-parts`) file: `{ id, title, paths[], test, … }`. A part may set its own `effort` (low, medium, high, xhigh, max), `model` and `timeoutMin`, e.g. to run cheap document parts at lower effort. |
| `sentinel`, `smokePrompt` | The last-line word; the `-Smoke` prompt. |
| `deadline` | `{ until: "HH:mm" }` (the `-Until` switch overrides). |
| `retry` | `{ maxFailures, failWaitMin, limitWaitMin, finalGraceMin, limitPattern }`. A usage limit is detected by `tools\night\night-lib.ps1` (the 429 fields, "hit your … limit"; `limitPattern` only for a run that did not end normally); the driver waits until just past the named reset (`limitWaitMin` when none is named), never counts a refusal as an attempt, and stops the parts when the reset falls after their time. |
| `claude` | `{ permissionMode, model, effort, fallbackModel, partTimeoutMin, sessionName, extraArgs }`; a role may override model, effort, fallbackModel, partTimeoutMin, permissionMode. |
| `economy` | `{ file, roles?, ledger?, baselineRoles? }`: hand each run's model, effort and spending cap to the night economy's rules (a `vrg-night-economy` file, e.g. `tools/night/economy.json`; `file` is relative to the spec). `tools/night/economy.js` picks the profile exactly as `run-night.ps1` asks it (a part's own `profile`, then the run's, then the part's, then the role's default); `roles` maps a spec role to the file's role when the names differ. The cap becomes `--max-budget-usd`; a run already on the fallback model gets no `--fallback-model`. A `model` or `effort` written on the run or the part still wins. The driver window logs each run's profile and cap. The rest of the economy comes along: the allow-list goes into the run settings (`permissions.allow`); the role's environment and PATH additions are set (only when the tool they point at, e.g. the JDK, is there; the spec's own `env` wins); before each part the **budget gate** (`economy.js gate`: the usage window's `perWindowUsd` and the hourly `perHourUsd`) holds the run until there is room, or skips it when the wait would pass the parts deadline (closing runs are never held); each finished run's cost goes into the **spend ledger** (`vrg-night-spend` v1; by default `<Full>\night\state\spend.tsv`, the one `run-night.ps1` writes, so every driver counts against one budget; `ledger` names another, a `-StateDir` keeps its own); a run stopped at its cap is marked `<id>.capped` and not retried; and for the roles in `baselineRoles` (default: all) a part's `test` hint that is a command line runs once per worktree state, its exit code and last lines appended to the prompt as a **test baseline** (cached in `<state>\baselines`). |
| `guard` | `{ shells, denyCommands, denyEditPaths, fence }`; a role may add `denyCommands` / `denyEditPaths`. |
| `env` | Environment variables for the runs (path tokens allowed). |
| `roles.<r>` | `worktree`, `branch`, `header`, `writable[]` (the fence), `addDirs[]`, `ensureDirs[]`, `signalsDone`, `waitFor`, `partsDeadlineOffsetMin`, `queue`. |
| `roles.<r>.queue` | `{ open: [run], parts: { task, kokpit?, timeoutMin? }, close: [run] }`; a run is `{ id, nn, task, once?, final?, timeoutMin?, skipWhenOnly?, kokpit?, effort?, model? }` (its own effort and model override the role's for that run only). `final` only in `close`. |

Built-in placeholders: `{{TASK}}` (header only) `{{WORKTREE}}` `{{ROLE}}` `{{SENTINEL}}` `{{PART_ID}}` `{{NN}}`
`{{TOTAL}}` `{{ATTEMPT}}` `{{PART_TITLE}}` `{{PATHS}}` `{{TEST}}`, and `{{PART_<FIELD>}}` for a part's other text
fields (a `focus` field becomes `{{PART_FOCUS}}`). The work-root ones, as `run-night.ps1` fills them: `{{MAIN}}` (the spec's `main`
var, else the checkout the driver runs from), `{{FULL}}` and `{{VRG}}` above it, and `{{COAUTHOR}}` (the co-author name for
the model the run uses: Claude Opus / Sonnet / Haiku 5.5); a spec's own placeholder of the same name wins.

### Kokpit presets

A run or the `parts` entry may name a Kokpit preset: `"kokpit": "p.review"` (built-in) or
`"kokpit": { "preset": "<id or name>", "file": "kokpit-sablonok.json", "target": "desktop" }` (a file saved from the
Kokpit's ⇅ menu). The preset's switches dress the task template (the template is the request) before the
placeholders are filled, so `{{PART_ID}}` and friends survive. The other way round: the Kokpit's ⇅ menu →
**Driver-feladatsablon letöltése (.md)** saves the dressed prompt as a task template, placeholders kept.

## Making a new driver

```
node tools\driver\new-driver.js                     (asks: name, goal, roles, split, end time, Kokpit preset)
node tools\driver\new-driver.js --name docs-sweep --goal "Bring every README in line with its code" ^
     --roles builder,reviewer:ro --split folders:Planner/projects --until 06:30 [--kokpit p.review]
```

- `--roles`: `:ro` = read-only reviewer (writes only its report folder, waits for the first writable role, then
  writes the closing briefing).
- `--split`: `folders:<dir>` (one part per sub-folder), `list:<a,b,c>`, `parts:<file>`, `none` (one "work" run).
- Output: `tools\driver\specs\<name>\` with `driver.json`, `prompt-<role>.md`, `task-<role>-*.md`, `parts.json`,
  `start.cmd` (CRLF). Read and sharpen the texts, then `validate`, `-DryRun`, `-Smoke`, `start.cmd`.
