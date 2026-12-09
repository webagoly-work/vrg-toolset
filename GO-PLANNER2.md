# GO PLANNER2: Varler Planner 2.0 (examination, red team, god's view, core rebuild)

*You were started with the codephrase **GO PLANNER2**. The program lives in
`Planner/projects/varler-planner/docs/planner-2/README.md`. Read it whole first: the Founder's ruling (§0), the
principles P-1…P-6 (§1), the phases (§3), the review order (§4) and the answers (§6).*

## Night form

For one unattended run that goes through every stage without stopping and asks all questions at the end, use
**`GO PLANNER2 NIGHT`** (`GO-PLANNER2-NIGHT.md`). Its state is `docs/planner-2/night/PROGRESS.md`; a day session that
follows it starts by reading `night/REPORT.md` and the answered `night/DECISIONS-BATCH.md`.

## Where

- **Local:** the main checkout `H:\VRG\Full\Planner_VRG_U100`, branch `main`, project folder
  `Planner\projects\varler-planner`.
- **Cloud:** the repo `webagoly-work/vrg-toolset` on the branch the session gives you. In the project folder run
  `npm ci` once; then `node tests/run.js` must report all suites green and golden 70/70 identical before your first edit.

## The loop for each phase

1. Regenerate the facts: `node tools/census.js` (after `node build.js`). Quote figures from `census.json`, never
   from memory.
2. Do the phase's next item from README §3–§4. P1: one subsystem family per session, filed as
   `docs/planner-2/review/R<n>-<family>.md`. The review answers the four questions of §4 and names the specs that
   pin the family's behaviour.
3. P2: hand the review to an independent agent with no project knowledge, and verify each of its findings against
   the code before recording it in `R<n>-redteam.md`.
4. Stop at the phase's ⏸. Show the result and ask the open questions as numbered A/B/C options, with A recommended.

## Rules

- Strangler (PL2-Q2 A): until a P5 wave says otherwise, **nothing in `src/` changes** for this program. The review
  phases are read-only on the code.
- The Planner's own `CLAUDE.md` and `docs/PRIMER.md` still apply: one shared scope, order-dependent modules, golden
  renders.
- Client data stays out of git; quote counts, metres and code locations only.
- The wiring workline's lost sessions (README §2a) may exist in account B's local transcripts on H:. A local session
  may look there; anything found is input, not code to restore.
