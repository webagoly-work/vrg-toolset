# Multi-level control — decisions (CTL)

The open questions of [MULTI-LEVEL-CONTROL.md](MULTI-LEVEL-CONTROL.md) §7, kept here so the Stack's Q layer, the
Döntésnapló and the phone (WP M74 Átnézés) can answer them: `node tools/review/push.js docs/control/DECISIONS.md`
puts this file on the phone, each row below becomes a decision card, and `node tools/review/apply.js` writes an
answer given there back under its row (through the Stack's write gateway, one file, one commit).

**Built on the recommended answers (2026-12-04, Vezérlőmező P10).** The M74 build had to start before the Founder
answered CTL-Q1, CTL-Q2, CTL-Q6 and CTL-Q7, so it follows the recommended column of each: phone answers are held for
a PC confirm (Q1 B-first), items live in `H:\VRG\Full\inbox\review` behind the relay (Q2 A), the names are Hajtómű /
Ütemterv / Átnézés / Vezérlőterem (Q6 A), and anything internal may be pushed while `privacy: client` items are held
(Q7 A). An answer that differs changes the build; the rows stay open until answered.

## Open

| # | Question | A | B | C |
|---|---|---|---|---|
| CTL-Q1 | Is an answer given on the phone final? | **B first, then A**: week 1–2 held until a one-tap PC confirm in the Döntésnapló; then final, written through the gateway at once | Always held for the PC | Phone is read-only |
| CTL-Q2 | Where do review items live? | **A**: `H:\VRG\Full\inbox\review` via the relay, cached on the phone | A `vrg-review` git branch (readable away from the PC, like `vrg-notes`) | Both, mirrored |
| CTL-Q3 | Who owns the programme level? | Seat **Lee** (Narrative) as a new agent | **B (recommended)**: Bernard routes, the scheduler is a script; Lee stays vacant | No agent, the Founder schedules by hand |
| CTL-Q4 | Budget class of an all-night run | **A**: G3, each run approved by the Founder (a Q row, answerable on the phone) | G3 once per programme | G2, Bernard approves |
| CTL-Q5 | Where does the driver editor live? | **A**: a Hajtómű tab in the Kokpit (Pro level) | A separate page sharing `engine.js` | CLI only (`new-driver.js`) |
| CTL-Q6 | Names | **A**: Hajtómű / Ütemterv / Átnézés / Vezérlőterem; START C → N renamed "Hajtómű" (key N kept) | Keep "Éjszakai munka" for L3 | English names |
| CTL-Q7 | What may be pushed to the phone? | **A**: anything internal; items marked `privacy: client` held unless overridden per item | Everything, with the hotspot rule | Only `docs/night-review` and `docs/control` |
| CTL-Q8 | Shell writes in unattended runs | **A**: a heuristic shell fence hook + auto mode | Auto mode only | Run sessions under a restricted Windows user (strongest, more setup) |
| CTL-Q9 | How do night drivers run? | **A**: visible WT tabs + the supervisor (today) until M4, then a hidden logged process started by START | Stay in tabs | A Windows scheduled task from the start |
