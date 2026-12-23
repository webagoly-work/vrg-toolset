# The multi-session view: design

*Devline Zinc, 23 December 2026. A design with a clickable mockup; nothing in `Hex/` was changed. HexTower decides and merges.
Built the same night by Kelp, with Q1 answered "Yes, two-id note": `reports/hexmulti.md`, which also says where the real page differs.*

**The Founder's words:** one orchestrator session as main, several sub-sessions running under it; a click on one opens the single-session
page that already exists.

**The answer in short:** there is no second screen. The orchestrator's page is today's session page with one more part, *Munkamenetek
alatta*: a tile for each sub-session. A tile opens that sub-session's page, which is today's page with one more line, the way back.

**Try it:** open `docs/hex/mockups/sessions-multi.html` with a double click. The bar on top switches the cases and the phone width, and
*Outline what is new* marks the added parts. All sessions in it are invented.

![Five sub-sessions](mockups/sessions-multi/shots/2-five.png)

## 1. How it works

**The orchestrator's page**, from top to bottom: title and state, its own question if it has one, what happened since you last looked, what it
runs, its latest result, **its sub-sessions**, then the actions and facts. Only a long result changes: it is cut to six lines, with *Teljes szöveg*
under it, so the tiles stay in sight.

**A tile is a row of today's list with a frame.** It has the same mark, name, folder, age and "what it does now", in the same groups and
order: *Rád vár*, *Talán rád vár*, *Dolgozik*, *Végzett, te jössz*, *Lezárult*. It adds one text: the question if it waits, the start of the
latest result if it has finished.

**The way back** is a line above the title: `‹ Karmester: a térképes kiadás`. It returns to the orchestrator, to the tile you left.

**The list on the left** shows a family as one row, with its totals: *5 alatta · 1 vár rád · 3 dolgozik*. A sub-session gets a row of its own
there in two cases: when it waits for you, and when its family is open.

| Case | What you see | Picture |
|---|---|---|
| **One** | the same page with one tile | `1-one` |
| **Five** | tiles in up to three columns | `2-five`, opened: `3-opened` |
| **Thirty** | waiting ones first, then running; at most 12 finished and 8 ended, the rest behind "+ n", as in today's list | `4-thirty`, `5-thirty-below`, `6-thirty-opened` |
| **Under a sub-session** | its tile says *3 alatta*; its own page has the same part again. If one down there waits for you, it also shows on the top page, with the name of its own orchestrator | `7-nested`, `8-nested-opened`, `9-nested-middle` |
| **Waits for you** | amber, with the question on the tile; dashed if it is only a guess. You answer on its page | `11-waiting`, opened: `10-waiting-opened` |
| **Ended** | a tile without fill, with its last result; *Folytatás* is on its page | `12-ended`, `13-ended-opened` |
| **Orchestrator ended, others still work** | its row stays in the list, never behind "+ n" | `12-ended` |
| **Orchestrator runs in Hex** | its terminal is below, as today. Its page keeps a height of its own above the terminal (560 px at first), so the tiles have room; the divider moves it | `18-in-hex` |
| **Phone** | list, orchestrator, sub-session, each a page. *‹ Lista* always goes to the list, the line above the title one level up | `14` to `17` |
| **Nobody under it** | exactly today's page | `0-none` |

The pictures are in `mockups/sessions-multi/shots/`.

## 2. One page, not two

The mockup is not a drawing. It is the real `features/sessions/`, changed by a short list of replacements (`mockups/sessions-multi/patch.mjs`):
16 places in `sessions.mjs` (52 lines more), 5 texts, about 20 style rules and a 30-line `family.mjs`.

`shots.mjs` compares ten session pages with today's unchanged page, letter for letter. **Apart from the way back they are the same**, on the
desktop and on the phone. It also clicks through each case, answers a question with a real click, and takes the pictures.

The later build needs one new field on a session: `parent`, the id of the session that started it. A parent that is not on the list, or that leads
back to the session itself, counts as none; then the session stands on its own, as today. A wrong link can never hide a session.

## 3. Where the link comes from

**Today nothing in Hex knows it.** The connector has no such field. Claude Code's own list, `claude agents --json`, has none either
([documentation](https://code.claude.com/docs/en/agent-view.md), *List sessions as JSON*, read 22 December).

| Source | How sure | New private data in Hex | Verdict |
|---|---|---|---|
| **A. Started from Hex.** *Új munkamenet* on an orchestrator's page notes who the parent is | certain | none: two ids in Hex's own file | **first** |
| **B. A note from the orchestrator.** Whoever opens a session writes one line, child and parent, into an agreed file that Hex reads | certain | two ids and a time | **first**, needs the Founder's yes (Q1) |
| **C. The Dev Night registry** (`devlines.json`) | the devlines are certain. The Tower is not in it: Quartz's board finds it by its name and the time | code name, keywords, repo, branch, machine, worktree path, session id. Hex would keep only the id and code name | if B is not wanted (Q1) |
| **D. Set by hand** on a session's page | certain, but slow for thirty | none | later, if A and B leave gaps |
| E. Commands in the orchestrator's record | a guess: every script starts sessions its own way | the text of commands, also other people's paths | no |
| F. Messages between sessions | shows who talks to whom, not who started whom | names of the partners | no |
| G. A fork's origin | certain, but it means "copied from" | an id | no, a copy is not a sub-session |
| H. Same worktree or folder, or the process tree | a guess; a new terminal window may break the process link | paths, program list | no |

**No guessing:** a wrong parent would put a session in the wrong place, and unlike a state it could not correct itself a minute later. An unknown
parent is simply not shown.

B is better than C because the note holds only what the view needs, it works for any orchestrator, and it names the Tower exactly. It needs a small
change in the Dev Night scripts, which is Tower's work, and the Tower has to know its own session id. Whether its scripts can get that id
was not tested.

**What the view itself shows is not new.** Titles, questions, commands and results of all sessions are already on today's page. The tiles
put more of them on one screen, which matters when someone looks over your shoulder or for a screenshot. Nothing leaves the PC.

**Limits that stay:** Hex reads the last 7 days and at most 80 records, one Claude account, this PC only. A sub-session outside that, for
example on the laptop, is missing from the family and from its count. At most 12 sessions run in Hex itself, so a family of thirty lives mostly in other terminals and is answered there.

## 4. What to take from Quartz's board

`SessionCanvas/board.js` on `dn/quartz` builds a graph for a picture of the whole night. The board is about *when* and *who talked to whom*; this
view is about *what needs me now*.

| Part | For Hex |
|---|---|
| "No orphans, no loops" in `buildGraph` | **taken over**, rewritten in `family.mjs` with its origin noted |
| The registry reader and the code-name check | take over only if source C is chosen, with fewer fields |
| Building each record from an allowed list of fields | the same rule for sources B and C |
| `safe()`, which drops paths, addresses and keys from labels | for the code name in C; titles are already shown by Hex |
| Its record reader and its 11 states | no: Hex has its own reader and 5 states. Two readers would disagree on one screen |
| Running Torony's `watch.js` from the user's skill folder | no: Hex would run code from outside itself (`CHARTER.md` §3, rule 3) |
| Messages, forks, merges, the wiring picture | not in this view. It could later be a second way to look at the same family |

## 5. Choices

The recommended option is in bold; the mockup shows it.

| # | Question | Options | Why |
|---|---|---|---|
| 1 | Where does the view live? | **a part of the orchestrator's page** · a page of its own · Quartz's picture | One page to learn and maintain. A page of its own would show the orchestrator twice |
| 2 | Where on that page? | **under the latest result** · a column on the right · on top | "Under it", as asked. A third column leaves about 490 px each in a 1280 px window, and the phone needs one column anyway |
| 3 | What is an orchestrator? | **any session with one under it** · a mark set by hand | Nothing to set, and every level works the same way |
| 4 | Answer on the tile? | **no, open its page** · buttons on the tile | One place for answers, where the whole question is visible. It costs one click |
| 5 | The list on the left | **one row per family, plus whoever waits** · every session, as today · a full tree | Thirty rows would bury the rest, and a waiting one must never be hidden |
| 6 | Going from one sub-session to the next | **the open family unfolds in the list** · only through the way back · next and previous buttons | One click instead of two, and you see where you are going |
| 7 | The orchestrator's state when others work under it | **its own state, plus the totals** · "Dolgozik" while anything runs under it | A state keeps one meaning: *Te jössz* on the Tower is true even while others work |
| 8 | Waiting two levels down | **also on the top page, with its orchestrator's name** · only a number | Otherwise you would have to look for it |
| 9 | Subagents (*segédek*) | **as today, one line on their session** · tiles | They have no page to open and take no answers |
| 10 | *Leállítás* on an orchestrator | **stops only that one, as today** · offers to stop all | Stopping thirty by one click is not something to add unasked |
| 11 | Does opening the orchestrator's page mark its sub-sessions as seen? | **no, only opening their own page** · yes | The green *új* should mean you have not read it |

**Word:** the parent is *irányító* (*Irányítója: …*). *Ág* already means the git branch here, and *segéd* means a subagent.

## 6. For the Founder

- **Q1. May Hex learn who started whom from outside itself?** Recommended: yes, by B, the two-id note. If the Dev Night scripts should stay as
  they are: C, as a connector of its own, off until switched on. If neither: only sessions started from Hex get a family.
- **Q2. Should the Tower be shown as "Te jössz" while its devlines work?** Recommended: yes, with the totals beside it (choice 7).
- **Q3. Is one more click for an answer all right** (choice 4)? Recommended: yes. Buttons on tiles can be added later; taking them away is harder.
- **Q4. The laptop's sessions:** should they belong to the family one day? They are not on this PC, so that waits for the link between devices.

## 7. Building it, if the answer is yes

1. **The page:** the changes in `patch.mjs`, `family.mjs`, the styles, tests for the family rules, and two cases in the self-test. Without a
   source for `parent` nothing changes on screen, so it can go in first.
2. **Source A:** one line in the start form (*Irányítója: … ×*). The connector's own file gets a `parent` field, which means version 2 of
   `hex-claude-sessions`, with version 1 still readable.
3. **Source B or C**, after Q1.

**Not checked:** real sessions (none were read), a real phone, a screen reader, and how thirty live terminals behave. In the mockup, HEX,
the connector and the terminal are stand-ins, and *Új munkamenet* opens the form but starts nothing.
