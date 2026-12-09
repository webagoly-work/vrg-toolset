Closing run **summary** (attempt {{ATTEMPT}}). Change no code in this run except the records rebuild below.

1. Run every test the night created or touched (`node nooro/creation/test.js`, `node nooro/land/test.js`, if they
   exist) and `node nooro/records/build.js --check`. If the records are stale, rebuild and commit them
   (`nooro-night(summary): Akashic Records rebuilt`).
2. Read your reports in `{{BUILDER_DIR}}` and `git log --oneline {{BASE}}..HEAD`. Look over the night's whole diff once
   more with fresh eyes (`git diff {{BASE}}..HEAD -- nooro`) and note anything doubtful; do not fix it now.
3. Write `{{BUILDER_DIR}}\00-SUMMARY.md`, the Founder's morning briefing, readable on the phone: the night in five
   lines; per part: done / partial / not reached, with commits; the test results; what to open first in the browser
   and which key to press; the doubtful spots from step 2; the decisions only the Founder can make (each with options
   and a recommendation); whether the branch is fit to merge into `remote/2026-12`; and at the end every question
   asked tonight (`{{BUILDER_DIR}}\questions.json`). Commit it.
