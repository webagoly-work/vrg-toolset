Final part: **synthesis** (attempt {{ATTEMPT}}): the morning briefing.

Read your `docs\night-review\observer\00-overview.md`, every file in `docs\night-review\observer\parts\`, and QUALITY's
reports in `{{QUAL_DIR}}` (its `00-SUMMARY.md` may not exist yet; then use its part reports and
`git log --oneline --stat main..wt/night-quality`).

Write `docs\night-review\observer\99-MORNING.md`, for the Founder to read over coffee:

1. The night in five lines.
2. What QUALITY changed, grouped by program, and which commits to review before merging (and why).
3. The top 15 open actions across all parts, ranked by value for effort, with their OBS-ids and links to the part files.
4. A roadmap: this week / this month / later.
5. Decisions only the Founder can make: each as a question with the options and your recommendation.
6. How to merge: the exact commands to review `wt/night-quality` (`git log -p main..wt/night-quality`, the test
   commands) and merge both branches into `main` in the main checkout.

Keep it skimmable: headings, short lines, tables.

Then write `docs\night-review\observer\99-META-PROTOCOLS.md`: every reusable way of working from tonight, merged
and de-duplicated from `tools\night\PROTOCOLS.md` (the setup session's), your `META-LOG.md` and QUALITY's
`{{QUAL_DIR}}\META-LOG.md`. Keep the entry format (when to use · steps · why it works · traps · source). End it with
a short section on which protocols should become tooling (for example in `tools\driver\` or the Kokpit) and which
should go into CLAUDE.md or GO-MAIN.md as standing rules. Commit both files.
