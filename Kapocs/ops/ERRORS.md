# Known errors (look here first)

The self-repair loop's memory: `symptom → cause → fix → test`. Seeded 2026-12-14 with the traps the VRG toolset
already met (from `CLAUDE.md` and the M13 work), because Kapocs runs on the same machines. Add one entry for every
non-trivial error you solve. Newest at the bottom of each section.

## Windows / shell

| Symptom | Cause | Fix | Source |
|---|---|---|---|
| A `.cmd` menu renders but nothing can be selected; `for (...)` blocks silently stop matching | LF line endings in a batch file | Write `.cmd` with CRLF (`.gitattributes` enforces it on checkout; files written to disk need converting) | CLAUDE.md |
| cmd fails on a label that exists | `goto` out of a `for (...)` block | set a flag, jump after the block | CLAUDE.md |
| A name with brackets breaks a parenthesised block | argument substitution before parsing | echo via `!delayed!` | CLAUDE.md |
| `timeout /t` errors | stdin redirected | `ping -n N 127.0.0.1 >nul` | CLAUDE.md |
| A PowerShell child dies after ~9.8 s, exit code 0 | `-EncodedCommand` children killed (most likely Avast) | use `-Command`; pass source through an environment variable; better, a native helper | WP M13 |
| "Access is denied" on a fresh `powershell -File` that renames folders | Avast blocks freshly started script processes | run in-process (`& script.ps1`) | CLAUDE.md |
| Accented Hungarian garbled in a script or console | PowerShell 5.1 reads BOM-less scripts as ANSI; console codepage | scripts ASCII-only, Hungarian in JSON; console output ASCII | CLAUDE.md |
| A file list piped into git gets a stray BOM | PowerShell 5.1 piping | pass lists through files | CLAUDE.md |
| `Move-Item` fails on long paths | path > 260 characters | `MoveFileEx` with `\\?\` | CLAUDE.md |
| `python` not found (a Microsoft Store stub message) | no Python on the rescue machine | use Node (`H:\VRG\Full\tools\node\node.exe` or the PATH node) | session 2026-12-14 |

## Node / browser

| Symptom | Cause | Fix | Source |
|---|---|---|---|
| `Uint8Array.prototype.toHex is not a function` | Node v24.18 lacks it; modern pdf.js uses it | load `legacy/build/pdf.mjs` | CLAUDE.md |
| `localStorage` saves silently fail | `file://` / `data:` has a null origin | serve the folder over http | CLAUDE.md |
| Colours look right in tests but wrong on screen | CSS specificity; screenshots mislead | check *computed* styles | CLAUDE.md |

## Git / repo

| Symptom | Cause | Fix | Source |
|---|---|---|---|
| A whole session's work ended up in the backup | worked in the bare backup repo by mistake | `git rev-parse --show-toplevel` before starting | CLAUDE.md |
| Someone else's stash popped | the stash is shared by all worktrees | WIP commits, never bare `git stash` | environment rule |

## Kapocs (add below)

| Symptom | Cause | Fix | Test |
|---|---|---|---|
