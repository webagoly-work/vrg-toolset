Closing run **summary** (attempt {{ATTEMPT}}). Change no code in this run except the records rebuild below.

1. Run every test the night created or touched (`node nooro/creation/test.js`, `node nooro/land/test.js`, if they
   exist) and `node nooro/records/build.js --check`. If the records are stale, rebuild and commit them
   (`nooro-night(summary): Akashic Records rebuilt`).
2. Read the reports in `{{BUILDER_DIR}}`, `{{OBSERVER_DIR}}` and `git log --oneline {{BASE}}..HEAD`.
3. Write `{{BUILDER_DIR}}\00-SUMMARY.md`: the night in five lines; per part: done / partial / not reached, with
   commits; the test results; what the Founder should look at first in the browser (with the key to press); what is
   left. Commit it.
