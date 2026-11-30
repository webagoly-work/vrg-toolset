Part **driverkit** (attempt {{ATTEMPT}}): a BUILD run, not a review. The Founder asked for this one explicitly.
Here the "no features" rule of the part runs does not apply; the commit rules, the fence and the CLAUDE.md rules do.

### What exists

`tools\night\` is tonight's overnight driver, and it works (it is what started you): `run-night.ps1` runs one fresh
headless `claude -p` per part from `parts.json`, with prompts assembled from `prompt-<role>.md` + `task-*.md` and
`{{PLACEHOLDERS}}`, an allow-list write fence (`fence.js`, a PreToolUse hook), extra deny rules, per-part done marks,
retries, a 20-minute wait on usage limits, a deadline and a closing run, plus keep-awake. `tools\night\PROTOCOLS.md`
explains why each piece is there. Read all of it first. Do not edit `tools\night\` itself: it stays as tonight's record.

The Kokpit (`PromptHarness\`, START O -> P, port 8816) is the dev-side modular prompt builder: switches and sections
that dress ONE prompt. A driver chains MANY prompts into an unattended run. They belong together.

### What to build

1. **A generic driver, `tools\driver\`**: the night driver with everything VRG-night-specific moved into a spec file.
   - Spec format `{ "format": "vrg-driver", "version": 1, ... }` (refuse unknown formats): roles (each with worktree
     and branch, writable area, prompt header, deny rules, model / effort), a queue (opening runs, the parts list, closing
     runs, each naming its task template), placeholders, timeouts, deadline policy, retry and limit-wait policy, and
     which role waits for which before its closing run.
   - `run-driver.ps1 -Spec <file> -Role <name>` (ASCII, PowerShell 5.1) plus `-DryRun` and `-Smoke`, behaving like
     run-night.ps1 does today. Reuse fence.js unchanged or as a copy with the same contract.
   - `specs\night-review.json` reproduces tonight's setup exactly; `-DryRun` with it must produce the same prompts
     (compare against the files in `tools\night\` with a test).
2. **The creator, "make your own driver"**: `node tools\driver\new-driver.js` scaffolds a spec folder (spec, header
   and task templates, a launcher .cmd in CRLF) from a few answers or flags: the goal, the roles, how the work is split
   (folders, a list, a parts file), the night's end time. Write a short `tools\driver\README.md` covering the protocol,
   the spec fields and how to make a new driver.
3. **Kokpit link**: let the Kokpit export what it dresses as a driver task template (the section texts with
   `{{PLACEHOLDERS}}` kept) and let a driver spec name Kokpit presets. Do the smallest version that works and is
   tested, follow the existing Kokpit code style and UI kit, and keep visual changes minimal. Write the fuller design as
   a proposal in your report.
4. Tests: `tools\driver\test\` (spec validation, prompt assembly, the night-review equivalence, the fence's allow and
   deny paths) runnable with `node`. Add the creator to `launcher/vrg-menu.json` (a dev item, a free key, existing keys
   untouched) and to `launcher/vrg-catalog.json`, then run `node tools/check-start.js` and `node tools/check-catalog.js`.

Never actually launch an unattended run from here (no `claude -p` calls); `-DryRun` and the tests are the checks.
Budget: about 2 hours. Report in `docs\night-review\quality\DK-driverkit.md` (what was built, how to use it, test
results, the Kokpit proposal, open questions for the Founder), committed.
