# The guess-flag protocol

The Founder's one condition for the autonomous build: **every solution based on a guess is flagged for later,
independent review.** A guess is anything decided without evidence you could point to: an untested assumption about
hardware, an API's behaviour taken from memory, a number picked because nothing said otherwise, a workaround for an
error whose cause was never found.

## Two places, always both

1. **In the code or document**, at the exact spot:

   ```
   // KAPOCS-GUESS(G-0042): NCM driver assumed present on Windows 10 1903+; verify on the Win 8 laptop
   ```
   (`#` in scripts and YAML, `<!-- -->` in HTML and Markdown.)

2. **In the register** `Kapocs/ops/GUESSES.jsonl`, one JSON object per line. The first line is the header
   `{"format":"kapocs-guesses","version":1}`. Fields:

   | Field | Meaning |
   |---|---|
   | `id` | `G-0001` …, never reused |
   | `date` | ISO date |
   | `line` | workline (TOWER, FW, AND, PC, PROTO, QA, MOD, RES) |
   | `where` | `path:line` or `path` (or `doc` for a planning guess) |
   | `guess` | what was assumed or chosen |
   | `why` | why a guess was needed (what evidence was missing) |
   | `alternatives` | what else could have been chosen |
   | `confidence` | `low` / `medium` / `high` |
   | `verify` | how to check it: a test, a measurement, a hands-on item id, a source to read |
   | `status` | `open` → `verified` / `replaced` / `wrong` |
   | `resolution` | filled when closed: evidence, date, commit |

## Rules

- A session that makes a guess writes **both** places in the **same commit**.
- `node Kapocs/tools/guesses.js check` (built in P1 by the QA line) fails when a code marker has no register entry or an
  open entry has no marker; it is part of every line's verification.
- Each phase gate lists the guesses still open and which of them the gate itself depends on. A gate that rests on a
  low-confidence guess is reported as **"passed on a guess"**, never as plainly passed.
- Closing a guess needs evidence (a test, a measurement, a cited source). The closer is never the session that made the
  guess.
- A review page (P10, or earlier on request) renders the register for the Founder: open guesses by line and
  confidence, each with its verify step.
