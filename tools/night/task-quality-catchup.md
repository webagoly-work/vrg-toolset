Part **catchup** (attempt {{ATTEMPT}}): the observer's plans, carried out.

The observer usually finishes a part after you have already passed it. Read `{{OBS_DIR}}\00-overview.md` and every
file in `{{OBS_DIR}}\parts\`, collect the actions tagged `NIGHT-OK`, and check your own reports in
`docs\night-review\quality\` for the ones already done. Implement the rest, highest priority first, under the same bar
as the part runs: verified, one commit each (`night(catchup): OBS-<id> <what>`), tests before and after, no UI/design
changes, no renames, no format changes. If an action turns out wrong or riskier than tagged, skip it and say why.
Stop starting new actions after about 90 minutes.

Write `docs\night-review\quality\98-catchup.md` (each OBS-id: done with sha / skipped with reason) and commit it.
