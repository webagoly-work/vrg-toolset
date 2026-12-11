Part {{NN}}/{{TOTAL}}: **{{PART_ID}}** - {{PART_TITLE}} (attempt {{ATTEMPT}}; if not 1, continue the existing report and commits: check `git log --oneline remote/2026-12..HEAD` first, do not redo finished work)
Paths: {{PATHS}}
Test hint: `{{TEST}}`

## The brief (composed from the laptop-setup chat; the facts in it were checked on the laptop that night)

{{PART_FOCUS}}

## How

Run the test hint first (the baseline) when there is one, and after each change; never leave it worse than before.
One commit per logical change. When a fact in the brief turns out wrong, trust what you see and say so in the report.

Write `{{BUILDER_DIR}}\{{NN}}-{{PART_ID}}.md` (what was done, with commit hashes; the test results before and after;
what is left; what needs the Founder, each with options and a recommendation) and commit it.
