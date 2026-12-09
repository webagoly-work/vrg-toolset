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

## Answer form

`D-1 A, D-2 A, …` (write a letter per question, or a sentence where none fits)
