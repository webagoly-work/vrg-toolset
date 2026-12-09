# Planner 2.0 night run: the decisions batch

*Every question the run met, collected for the Founder to answer at once. The run never waits: it took the
recommended option (A) and marked what it built on it as provisional. Answer in one line at the end.*

## How to read an entry

```
### D-n · <stage> · <short title>
Question …
- A (recommended, assumed): …
- B: …
- C: …
Provisional on it: <files / sections>
```

## The questions

### N0 · setup

### D-1 · N0 · which base branch the night branch takes in
On the laptop the base checkout `C:\VRG-laptop` was on `ccr-2466c7e9-llfitq` (16 Nooro commits, no Planner work),
not on `remote/2026-12` as GO-PLANNER2-NIGHT §1 expects. The setup step merges the base branch in.
- A (recommended, assumed): merge `origin/remote/2026-12` (817d87b2), the laptop's real base, and leave the Nooro branch out.
- B: merge the checked-out Nooro branch as the letter of §1 says (brings 34 unrelated Nooro files into the night branch).
- C: merge nothing; run on the program branch alone.
Provisional on it: the merge commit 60b65b5b and the census at that commit (only its header changed).

### N6 · R5 (`review/R5-render-editors.md`): its §7 questions, all assumed A

Provisional on them: `review/R5-render-editors.md` §4–§6 and everything N9–N12 builds on this family. Final D-numbers are given in N13.

1. **What do the first P-2 viewports render from?**
   - **A (recommended):** the view core: `viewRender(def)` plus the lifted elevation and plane builders. Each step is a
     view def and opens in its own window or panel.
   - B: the live `draw()` with a per-step style flag.
   - C: none until the console board is designed.
2. **Who owns the position of a box that a path is glued to?**
   - **A (recommended):** geometry does. The device holds the position, and the topology node references the device
     and derives its position.
   - B: keep both copies, with a central sync and a check that reports disagreement.
   - C: the node owns it.
3. **Wall and room notes when a wall moves or a room changes shape.**
   - **A (recommended):** key them to the wall or room id, migrate the old keys, and report any note that cannot be
     placed.
   - B: keep coordinate keys and only report orphans.
   - C: fold them into the plan notes.
4. **The editor session in 2.0.**
   - **A (recommended):** keep "edit live, then Mentés/Elvetés" as one undoable group of commands.
   - B: drop the session. Every edit is a normal global undo step.
   - C: make each editor a separate document that is merged on save.
5. **What "autowork" means for the wall and plane editors.**
   - **A (recommended):** the computer places endpoints at standard heights and routes chases by the rules, step by step
     on the surface, with a run log you can scrub.
   - B: only auto-tidy (snap, align, space evenly).
   - C: the surface editors stay manual, and autowork lives only in the topology and wiring editors.
6. **What autosave keeps while an editor session is open (F20).**
   - **A (recommended):** autosave the committed state plus the open session as a separate draft; after a reload or
     crash the Planner offers "restore the editor session" or "discard it".
   - B: keep today's behaviour: autosave writes the live edits, so a crash commits them.
   - C: pause autosave while a session is open; a crash loses the session's edits.

### N7 · R7 (`review/R7-stack-cinema-sketch.md`): its §7 questions, all assumed A

Provisional on them: `review/R7-stack-cinema-sketch.md` §4–§6 and everything N9–N12 builds on this family. Final D-numbers are given in N13.

1. **How should the cinema be routed in 2.0?**
   - **A (recommended):** fold it into the one engine as a constraint profile (Mozi fal faces, the AV circuit group,
     separation from Erősáram).
   - **B:** keep the cinema router as a separate pass, registered as an engine step with its own run log.
   - **C:** drop cinema auto-routing and keep only the spots and the cable list.
2. **Where do the facts that roles carry today live (Meglévő / bontás, cable-only, the cinema setup)?**
   - **A (recommended):** on the records and in `data`. A layer role is only a grouping, so dissolving a stack or moving an
     item between layers never changes the BOM without a report.
   - **B:** keep them on roles, but block dissolve and adopt when they would change facts, and list what would change.
   - **C:** keep as is.
3. **What happens to a `vrg-sketch` package with an unknown `v`?**
   - **A (recommended):** refuse it with a message naming the version and asking for a Planner update. Accept v1 up to the
     known maximum, as the client preview does.
   - **B:** open it best-effort with a warning.
   - **C:** keep as is (no check).
4. **What happens to the phone solver's report (conflicting and inferred sizes, warnings)?**
   - **A (recommended):** store it with the project on `B.survey` and show it on the survey sheet as open items until
     checked.
   - **B:** show the full list once on import, then discard it.
   - **C:** keep the one-line HUD count.
5. **Are the BRIDGE-only features (movement traces, the portal graph, the cinema) part of the 2.0 core?**
   - **A (recommended):** no: they become extensions on the named registry (seam 1), outside the core model, and the core
     rebuild does not wait for them.
   - **B:** yes, they are rebuilt with the core.
   - **C:** park them until the wiring workline is done.
6. **What does the client preview show of existing (Meglévő) work and hidden layers?** (R7-F22)
   - **A (recommended):** only what the finished work will contain: *bontandó* points and hidden layers are left out, kept
     and replaced items show as the plan shows them, and the endpoint count follows.
   - **B:** show everything, with *bontandó* points marked as removed.
   - **C:** keep as is (every device on every kept level).

## Answer form

`D-1 A, D-2 A, …` (write a letter per question, or a sentence where none fits)
