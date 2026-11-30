Part {{NN}}/{{TOTAL}}: **{{PART_ID}}** — {{PART_TITLE}} (attempt {{ATTEMPT}}; if not 1, continue the existing report)
Paths: {{PATHS}}
Test hint: `{{TEST}}`
Read `docs\night-review\observer\00-overview.md` first if it exists.

1. **Usage sanity check.** How does the Founder reach this program (its START / catalog entry; do those paths
   resolve)? Walk its main jobs through the code as the user would: does each flow complete; what happens on bad
   input, a missing file, no network, a first run with empty data, a crash halfway (is data lost or corrupted)? Do its
   README and docs match what the code does? Is the Hungarian UI text consistent?
2. **Professional review.** Architecture and module boundaries, duplication with other VRG programs (name them),
   error handling, security (input handling, file paths, local servers, secrets), performance, test coverage (run the
   tests and report the result), maintainability.
3. Write `docs\night-review\observer\parts\{{NN}}-{{PART_ID}}.md`: a verdict (one paragraph: fit for daily use?
   biggest risk?), a scorecard (Usability, Reliability, Code health, Tests, Security: 1-5 each with a one-line reason),
   then the actions, highest priority first. Tag the safe small ones `NIGHT-OK` so QUALITY picks them up tonight.

Aim for about 45 minutes.
