Part {{NN}}/{{TOTAL}}: **{{PART_ID}}** — {{PART_TITLE}}
Paths in scope: {{PATHS}}
Test hint (verify it; find the real one if it is wrong): `{{TEST}}`
Attempt: {{ATTEMPT}}. If this is not attempt 1, an earlier run of this part was cut off: check
`git log --oneline main..HEAD --grep "night({{PART_ID}})"` and any existing report, and continue instead of redoing.

If `{{OBS_DIR}}\parts\{{NN}}-{{PART_ID}}.md` exists, the observer has planned this part: implement its actions tagged
`NIGHT-OK` that fall in your scope, and say in your report which OBS-ids you did, skipped (and why), or found wrong.

### The job

Go through the part thoroughly, file by file, and find, in this order of importance:

1. **Bugs and functional errors**: wrong logic, unhandled errors and edge cases, races, data loss, broken paths or
   references (moved files, old `H:\Dev-VRG\...` / `Planner\apps\...` paths), wrong encodings, Windows-specific traps.
2. **Overwritten or clobbered code**: duplicate definitions where a later one silently wins, merge leftovers, features
   a later commit undid by accident, dead code that shadows live code. Use `git log -L`, `git log -p --follow` and
   `git blame` on suspicious places to see what happened.
3. **Low-quality solutions**: copy-paste duplication, fragile string hacks, needless complexity, magic numbers,
   missing input validation at boundaries, inefficient hot paths, misleading names or comments.

Then fix, with a quality bar a senior reviewer would sign off on:

- If the part has modular sources that build into one file (Planner, Inventory, Dashboard, ...), check whether the
  built file is tracked; if it is, rebuild it with the project's build script and commit it with the fix.
- Rewrites are welcome when they are clearly more correct, simpler or more elegant and the behaviour is covered by tests
  or obviously identical. Add a focused test when you fix a bug in testable code and the suite makes that easy.
- Do NOT: change visual design or UI text, add features, rename or move files (the START registry points at them),
  change an existing file format, reformat whole files, touch `Vendor/`, or edit outside the part unless a fix needs a
  call-site change (then say so). A fix that is too large, too risky or needs a decision goes into "Proposed" with
  enough detail (files, steps, risk) to do it later.
- Prefer a dozen solid, verified fixes to many speculative ones. Aim to finish within about 75 minutes.

### Report

Write `docs\night-review\quality\{{NN}}-{{PART_ID}}.md` (create folders as needed) and commit it as the part's last
commit (`night({{PART_ID}}): report`). Sections:

- **Summary** (3-6 lines: state of the part, what changed, confidence)
- **Fixed**: per fix, the commit sha, `file:line`, the problem, the fix, how it was verified
- **Observer items**: OBS-ids done / skipped / disputed (or "no observer plan yet")
- **Proposed** (not done): problem, location, suggested change, risk, effort S/M/L
- **Needs the Founder**: decisions only the Founder can make
- **Tests**: command, baseline result, final result
