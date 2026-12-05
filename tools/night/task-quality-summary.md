Part **summary** (attempt {{ATTEMPT}}): close the night. Do not change code in this run.

1. `git log --stat main..HEAD` and the reports in `docs\night-review\quality\`.
2. Re-run the test suites of every part that got fixes, once, and record the results.
3. Write `docs\night-review\quality\00-SUMMARY.md`:
   - the night in five lines (parts done, fixes made, tests state);
   - a table of every fix commit: sha, part, one line, review risk (low / medium / high);
   - the commits to read first before merging, and why;
   - any part whose tests are worse than its baseline (should be none; say so plainly either way);
   - the best "Proposed" items across all reports, ranked by value for effort;
   - every "Needs the Founder" item, collected. Each one that is a real choice also goes to the Founder's phone, one
     command per question (2 to 4 options, `--default` = your recommendation):
     `node tools\review\nightq.js ask --dir "{{QUAL_DIR}}" --q "<question>" --a "<option>" --b "<option>" [--c ..] --default <A-D> --part <part id>`
     (the driver collects them into `docs\night-review\DECISIONS.md` at the closing; do not write that file yourself).
4. Commit it (`night(summary): report`).
