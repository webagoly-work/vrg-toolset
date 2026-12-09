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

## Answer form

`D-1 A, D-2 A, …` (write a letter per question, or a sentence where none fits)
