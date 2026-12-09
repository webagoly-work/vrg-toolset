Part {{NN}}/{{TOTAL}}: **{{PART_ID}}** - {{PART_TITLE}} (attempt {{ATTEMPT}}; if not 1, continue the existing report
and the work already committed: read `git log --oneline {{BASE}}..HEAD` first)
Paths: {{PATHS}}
Test: `{{TEST}}`

What this part is for:

{{PART_FOCUS}}

Run the test first (the baseline; if it does not exist yet, the part creates it). Build in small verified steps, one
commit each. If the part depends on an earlier part that is not done, write that down and stop. Stop starting new
work about 15 minutes before this run's time is up and leave the part in a working, committed state.

Write `{{BUILDER_DIR}}\{{NN}}-{{PART_ID}}.md`: what was built (with commit hashes), how it was tested (with the
output), the observer actions done or skipped, what is left, the questions asked. Commit it.
