Part {{NN}}/{{TOTAL}}: **{{PART_ID}}** - {{PART_TITLE}} (attempt {{ATTEMPT}}; if not 1, continue the existing report)
Paths: {{PATHS}}
Test: `{{TEST}}`

What the builder is asked to do in this part:

{{PART_FOCUS}}

Your job, independent of the builder's choices:
1. Read the part's paths as they are on `{{BASE}}` and the sources the focus names. Judge the approach: what will go
   wrong, what is the simplest version that is still true to the Founder's direction and weights, what to test.
2. If the builder has already committed for this part (`git log {{BASE}}..wt/nooro-night-builder --grep "nooro-night({{PART_ID}})"`),
   review those commits: correctness, the offline single-file rule, reduced motion, the Akashic Records rebuilt.
3. Write each finding that needs work as an action: id `OBS-{{PART_ID}}-<n>`, priority, effort, where, problem, plan,
   done when. Tag the safe small ones `NIGHT-OK` so the builder's catch-up does them tonight.

Write `{{OBSERVER_DIR}}\{{NN}}-{{PART_ID}}.md` and commit it (`git add` that file only).
