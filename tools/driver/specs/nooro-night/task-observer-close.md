Closing run **briefing** (attempt {{ATTEMPT}}). It starts after the builder has finished.

1. Read every report in `{{BUILDER_DIR}}` and `{{OBSERVER_DIR}}` and `git log --oneline {{BASE}}..wt/nooro-night-builder`.
2. Review the builder's catch-up and summary against your actions: which were done, which are still open.
3. Write `{{OBSERVER_DIR}}\00-BRIEFING.md` for the Founder's morning, readable on the phone: the night in five lines;
   what to open first and what to press; the open actions by priority; the decisions only the Founder can make (each
   with options and a recommendation; also ask each through nightq.js); whether the builder branch is fit to merge into
   `remote/2026-12`, and the exact merge commands. Commit it.
4. List every question asked tonight (the `questions.json` files in both report folders) at the end of the briefing.
   Do not collect them: the morning session does (`nightq.js collect`), outside the fence.
