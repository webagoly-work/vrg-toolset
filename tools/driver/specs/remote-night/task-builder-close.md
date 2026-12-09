Closing run (attempt {{ATTEMPT}}): the summary. Do not change code in this run.

Read the reports in `{{BUILDER_DIR}}` and `git log --oneline remote/2026-12..HEAD`.
Write `{{BUILDER_DIR}}\00-SUMMARY.md`: the night in five lines, what changed per part (with commits), which parts did
not finish and why, what is left, and the decisions only the Founder can make (each with options and a recommendation).
End with how to take the work: `git merge wt/remote-night-builder` into `remote/2026-12` from the main checkout, after
review; nothing has been pushed. Keep it skimmable. Commit it.
