Closing run **catchup** (attempt {{ATTEMPT}}): the observer's plans, carried out.

Read every file in `{{OBSERVER_DIR}}`, collect the actions tagged `NIGHT-OK`, and check your own reports in
`{{BUILDER_DIR}}` for the ones already done. Do the rest, highest priority first, under the same bar as the parts:
verified, one commit each (`nooro-night(catchup): <action id> <what>`), tests before and after, the Akashic Records
rebuilt after any change under `nooro/`. If an action turns out wrong or riskier than tagged, skip it and say why.
Stop starting new actions after about 60 minutes.

Write `{{BUILDER_DIR}}\98-catchup.md` (each action: done with hash, or skipped with reason) and commit it.
