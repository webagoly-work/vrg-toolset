# Set B: our own powerwords

*Devline Sage, Dev Night 2026-12-15. Batch S3. Words tailored to the Founder's habits, mined from what the Founder
actually asks Tower, plus the skills, memory, CLAUDE.md, the GO-*.md codephrases and the docs plans. The naming
question is in [README.md](README.md); the web words are in [set-a-web.md](set-a-web.md).*

## 1. The data and how it was counted

- **Tower transcripts** (`~/.claude/projects/C--VRG-rescue-VRG-Full/*.jsonl`, two files; the smaller one is an early
  fork of the larger, so duplicates were dropped): **37 requests** from the Founder, 2026-12-13 → 2026-12-15:
  34 typed messages, 2 typed while Tower was busy (queued), 1 quoted by a devline that relayed it (Heron). Tool
  results, notifications and harness text were left out. Plus **6 recorded AskUserQuestion answers** (2 rounds).
- **Method:** a script pulled the messages into the session scratchpad (never into the repo) and sorted them with one
  regular expression per request type; false hits were then removed by reading each one. Counts below are after
  that check. Quotes are short paraphrases; no names, addresses or job codes are copied.
- **Wider evidence** (repo + skill state): 19 devlines and 1 night pack over 4 Dev Nights (`state/2026-12-12` →
  `2026-12-15`); 2 link-review batches with 79 rated links (6 ADOPT, 18 BORROW, 32 WATCH, 23 SKIP) (`docs/research/link-review/INDEX.json`); 5 night programmes
  in the docs (`GO-PLANNER2-NIGHT.md`, `docs/desktop/ASZTAL2-NIGHT.md`, `docs/night-review`, `docs/nooro-night`,
  `docs/remote-night`); 15 live GO codephrases and 11 old ones in CLAUDE.md; 14 Delos roles in `.claude/agents`.
- **Small sample.** Three days of Tower. The counts show what recurs, not how often it will.

### Request types, counted

| Request type (paraphrase) | Count | Messages |
|---|---:|---|
| Open a new session / devline / helper for a task | **13** | a new devline for a project line; next devline; a remote session for guidelines; a one-prompt helper to find uploaded photos; a session that waits for another to finish and files its findings; a terminal side-window mod; a taskbar icon upgrade; two distribution-board design jobs (one "like the last one"); a RAM report side session; this research; a link-batch research session; a phone mirror feature |
| Merge a devline (or docs), push main, close it | **5** | always phrased "yes, merge X and push main (then close)"; once "push and merge the text file" |
| Status: ask or tell Tower where a line stands | **4** | "what is X doing"; "X is done"; "X is running"; "A and B are DEVLINE DONE" |
| Permissions: let sessions run harmlessly without stops | **4** | make devlines run batches uninterrupted; manage the child sessions' permissions; a night "without permission stops"; permission to stop approved items after review |
| Standing rule: change how every session behaves from now on | **3** | add clean exit + self-archive to the Dev Night rules; change the default rule set; every session title gets 1-3 keywords |
| Free memory or disk: report, propose, stop only what is approved | **3** (+1) | free space starting from the oldest sessions; close the browser; a RAM report with a screenshot and a stop list; +1 AskUserQuestion pick "free memory, stagger" |
| Overview: brief me on a workline and open it in the browser | **1** (3 messages) | open the overview document; open the file; try it in the other browser |
| Compose an unattended night pack | **1** (+5 in docs) | forks on worktrees, no permission stops, dynamic model and context, a logger that saves the Napló |
| Approve and go to sleep | **1** | "please do, goodnight" |
| Call in an expert to review and advise | **1** | an expert browser developer reviews the current state and guides the plan |
| Research a batch of links | **1** (+2 batches in docs) | review each URL, research it, rate its value for Work or Personal |
| Harvest a finished line's findings into the Data Vault | **1** | collect findings and sources "with the usual protocols" |
| Relay one message to running sessions | **1** | tell the sessions showing the Munkamenet to share one canvas |
| Snapshot Tower's own session into a file for later sessions | **1** | transcribe the whole Tower session to Markdown + JSON, push it |
| Turn a first run into a one-word skill | **1** | "turn this into a skill or protocol evoked with one word" |
| Fix a tool if broken | **1** | fix the launcher if something is wrong |
| Compact | **1** (2 messages) | typed `compact`, then `/compact` (the bare word did nothing) |

**AskUserQuestion:** in **6 of 6** recorded answers the Founder picked the option marked *(Recommended)*. Approvals
come as "yes, <the action>" (5 times, plus one "please do").

## 2. Words already in use (keep them)

| Word | Where it is defined | Works? |
|---|---|---|
| **GO <X>** (GO MAIN, GO PLANNER, GO PLANNER2, GO PLANNER2 NIGHT, GO ROUTE, GO CLA, GO HUB, GO CITY, GO MOBILE, GO LOGO, GO VARIANT, GO KAPOCS, GO OPENWRT; GO HOME / GO REMOTE done) | CLAUDE.md *Codephrases* → `GO-<X>.md` | Yes: CLAUDE.md is loaded in every repo session, and each file is a full brief. The model's best example. |
| Old phrases R1010, R1018, FRAME, SUI, WIRE, V2, ADAT, LIVE, ALL, STRICT, HK | CLAUDE.md → mapped to the new GO words | Yes, kept as aliases. |
| **Dev Night**, **Tower**, **devline**, codename | `~/.claude/skills/dev-night/SKILL.md` (its description names them, so the skill loads itself) | Yes. |
| **DEVLINE DONE** → **clean exit** → **ARCHIVED** | dev-night brief rules 6-7, `DN done` | Yes, since 2026-12-13 (the Founder's own request). |
| **merge <Code>**, **close <Code>**, **what's <Code> doing** | dev-night §4-5 | Yes. |
| **DECIDED / BLOCKED / FAILED**, **To confirm** | dev-night brief rule 4 | Yes. |
| **Gear Up** and its four arms (↑ → ↓ ←) | dev-night §2, Kokpit | Yes. |
| **REDTEAM** | Planner 2.0 P2; Theresa (Ellenőr) in `.claude/agents` | Yes: also a public anchor (Set A). |
| **Advisor** | the Founder's word; Claude Code's persona pattern | Partly: not written down anywhere, works only because the model guesses it. Define it (§3). |
| **census**, **god's view**, **strangle** | Planner 2.0 program (`docs/planner-2/README.md`) | Yes, inside that program. |
| **Archive** (one-shot pages) | CLAUDE.md *One-shot pages go into the Archive* | Yes. |
| **START / START2 / BACKUP / OTG** and the menu keys | `launcher/vrg-menu.json` | Yes (keys never move). |
| **The Founder's ruling** | CLAUDE.md, docs | Yes: marks a decision as final. |
| **PROJECT <NAME>\*** (e.g. LIVING-CODE\*) | memory note `living-code-devline` | Yes: the asterisk means "the whole family of work under this name". |
| **compact**, **ultrareview** | Claude Code built-ins | Only with the slash: `/compact`; `ultrareview` is now `/code-review ultra`. |

## 3. Proposed words

Each word is one capital word, typed first in a message to Tower, then the subject. Short, distinct first letters,
no clash with the GO words or the START keys. Steps are what Tower expands it to.

### LINE <task> — open a devline (13 requests; 19 devlines so far)
1. Read the task; recall the matching GO file and the Stack for its line.
2. Fill the four Gear Up arms; ask the open questions in one batched AskUserQuestion round, recommended first.
3. Pick codename, repo, base, quarter, model and effort; 1-3 keywords as tags.
4. `DN new ... -Tags "<keywords>"`; tell the Founder codename (keywords) and quarter.

### SIDE <task> — a one-prompt helper window (4 of the 13)
A small remote-controlled session with no plan and no merge: name `<Code> (keywords)`, its own state folder, read-only
by default, stops when its one job is done. For "find the photos I just uploaded", "a RAM report", "a session for
guidelines".

### LIKE <Code>: <new subject> — clone a finished devline's brief (1; the job pattern)
Copy that devline's brief arms and plan, swap in the new subject and criteria, show the diff of the brief, then LINE.

### LAND <Code> — merge, push, close (5 requests, the most uniform phrasing)
1. Read `report.md`, list its *To confirm* lines.
2. `git diff <base>...dn/<code>`, run the repo's tests (and `check-start` / `check-catalog` if the registry changed).
3. Merge into the base, push the base (never `--force`; `backup` stays a bare remote).
4. `DN close -Code <Code> -RemoveWorktree`; one line in the night report.
LAND takes several codes: `LAND Ember Tablet`.

### SITREP [Code] — where things stand (4)
`DN list` + each devline's last log line + what waits for the Founder (questions, *To confirm*, devlines DONE but not
landed) + free memory. One screen, BLUF first. With a codename: only that line.

### RULE: <rule> — a standing order from now on (3)
1. Write the rule where it takes effect: the dev-night skill or its brief template (sessions), CLAUDE.md (the repo), or
   a feedback memory (how Claude works); one place, the others link to it.
2. Update any script that enforces it (e.g. `DN new -Tags`).
3. RELAY it to the running sessions that it affects.

### GUARD — check and fix the sessions' permissions (4)
Review the devline guard settings and the running sessions' prompts waiting for permission; propose allow / deny
changes so the batches run without stops and without risk; apply after "yes"; record in the skill.

### FREE — free memory and disk (3 + 1)
1. Report RAM and disk with a screenshot (go and see).
2. List what holds it: oldest sessions first, browsers, servers, by size.
3. Propose a stop list; **stop only what the Founder approves** (Chesterton's fence: nothing unknown).
4. Record the run in the Munkamenet. (The RAM side session of 2026-12-15 is meant to become this skill.)

### OVERVIEW <line> — brief me on a workline (1 request, 3 messages)
Collect every plan doc of the line, write or refresh one overview page (BLUF, MECE), open it in the Founder's browser
of choice, enter it in `Archive/`.

### NIGHT <topic> — compose an unattended night pack (1 + 5 packs in the docs)
Forks on their own worktrees, file ownership table, no permission stops (guard settings), dynamic model and context,
a Napló logger, a red-team fork and a morning report; ends with the paste-ready `-Plan` lines.

### GOODNIGHT — approve and go (1)
Take the recommended answers to anything pending, start what was planned, make sure nothing will wait on the Founder,
and promise the morning SITREP.

### ADVISOR <topic> — call in an expert (1, and the Founder's own word)
A subagent with an expert persona reads the current state and gives a pro review plus a guided plan; its findings
land in the plan, not only in chat. Pairs with REDTEAM (attack) — ADVISOR builds up, REDTEAM tears down.

### LINKS — research a batch of links (1 + 2 batches, 79 rated links)
Open a research session: review each URL, verdict ADOPT / BORROW / WATCH / SKIP per product tag, entries in
`docs/research/link-review/INDEX.json`, regenerate the index; licence noted (GPL/AGPL = ideas only).

### HARVEST <Code> — file a finished line's findings (1)
After a devline or helper ends: collect its findings and sources into the Data Vault by its usual protocol, link them
from the report. Can be armed in advance: "HARVEST Ember when done".

### RELAY <Codes>: <message> — one message to running sessions (1)
SendMessage to each named session (full name with keywords), collect the replies into one line each.

### SNAPSHOT — save Tower's session (1)
Transcribe the Tower session so far into Markdown + JSON (`{format, version}`), commit, push so later sessions can read
it; private data paraphrased, never copied.

### CODIFY <run> — make a first run into a one-word skill (1; the reason for this research)
Record the run, write its SKILL.md (a description that names the word), add the word to `powerwords.json`, and test
that the word alone triggers it in a new session.

### REC — take the recommended options (6 of 6 answers)
When Tower asks a question round, REC means "take every option you marked *(Recommended)*". Saves a click round; the
Founder can still answer any one question by hand.

### Not proposed

- **FIX <tool>** (1): plain words work already.
- **compact** (1): use `/compact`; a bare word cannot run a built-in command.
- **Job words** (2 distribution-board requests): the domain belongs in the job's own brief; `LIKE <Code>` covers the
  pattern without putting job details into a word.
