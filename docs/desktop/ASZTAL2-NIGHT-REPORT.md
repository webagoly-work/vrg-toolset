# Asztal 2.0 night: the morning report

> Written 2026-12-15 by devline **Raven** (fork R of `ASZTAL2-NIGHT.md`), Dev Night 2026-12-14, branch `dn/raven`.
> Read-only review: Raven changed no fork's code. Every number below was run on this machine (DESKTOP-EE24ALH, the rescue
> copy under `C:\VRG-rescue`), on Node v24.19.0 and Electron from `Full\tools`. What was only read, not run, says so.

## 1. Look at this first

1. **Open Pike's Session view spike** (two clicks, section 3). It is the only part of the night you can see, and it works.
2. **There is no proper Session view.** Fork S (Sage) never ran: the watcher saw Lumen and Maple unfinished at 06:00 and skipped
   it. L's Lapok 2 and tile catalogue and M's session model are finished and tested, but **nothing calls them yet** (`main.js`,
   `ipc.js` and the page are S's). So tonight's yield is: a spike to look at, two engine libraries, a logger.
3. **Decide the Lapok document version (F2).** Lumen's change writes a v2 document the first time a sheet is edited, and v2 is
   refused by every 1.x reader, including the phone app's `Sheets.kt`. It is one way. Merge Lumen last, or change the phone
   code in the same step.
4. **The session model misses the commonest "waiting for you" (F1).** A pending Bash / PowerShell call reads as *running*
   forever; that is the kind of prompt that froze Lumen and Maple from about 03:35 to 06:31 tonight (Lumen's report names a
   heredoc prompt; Pike hit one too). Fix before S draws it.
5. **Pike's tiles are not tied to the terminal's session (F4).** They show the shell's own checkout, and Changes has live
   Commit and Push buttons. Fix in S, on M's `where`.

## 2. The four forks

| Fork | Branch, head | What it built | Verdict |
|---|---|---|---|
| **N** Nova | `dn/nova` `1f494aa8` | Napló logger: `tools/naplo/` recorder, saved `vrg-naplo` v1 files, viewer `naplo.html`, 10 tests | merge; zero risk (only adds files) |
| **P** Pike | `dn/pike` `0cd1fd62` | A2-3 spike: preset `session-default`, Environment tile, grey borderless look, 8 tests + a real-Electron probe + screenshot | merge; the visible result |
| **L** Lumen | `dn/lumen` `f183e136` | A2-1 Lapok 2 (N x M grid, `sheet.face`, `own` run/view, v1 -> v2 migration, shipped presets `vrg-sheet-presets` v1) and A2-2 (`vrg-tile` v1 reader, 17 tiles, `check-catalog` learns tiles); 25 tests | merge **last**, after F2 |
| **M** Maple | `dn/maple` `90ae3342` | A2-4 the session model: one store in `sessions.js`, feeds for vrg-link (8820), SessionCanvas SSE client (8810), status line drops; state / activity / step; 38 new tests | merge; additive, unused until S |
| **S** Sage | none | the proper Session view | **did not run** |
| **R** Raven | `dn/raven` | this report | docs only |

All four branches are pushed and equal to their `origin`. Fork reports: `state/2026-12-14/<Code>/report.md`.

## 3. How to see the spike (Pike's report, checked against its probe)

Close a running VRG Asztal first (it allows one instance), then in PowerShell:

```powershell
$env:VRG_FULL = 'C:\VRG-rescue\VRG\Full'
& 'C:\VRG-rescue\VRG\Full\tools\electron\electron.exe' '<worktree>\Dashboard\shell'    # <worktree> = the pike worktree, or the main checkout after the merge
```

In the Asztal: level **FEJLESZTŐ**, then **＋** in the top strip, then **Munkamenet**. Screenshot, 1600 x 1000:
`C:\Users\webag\.claude\skills\dev-night\state\2026-12-14\Pike\shots\session-view.png` (the middle terminal shows a Node prompt
there because the test stands it in for Claude Code).

## 4. Test results

Runner: every `*.test.js` (not `Dashboard/test/run.js --all`, which only globs `wp-NN.test.js` and so never runs the `a2-*`
tests), one `node --test` per top folder, plus the shell `--selftest`, `--probe`, `check-start`, `check-catalog`.

| Tree | Dashboard | tools | Other | Selftest and checks |
|---|---|---|---|---|
| **main** `125d0393` (baseline, all 20 folders) | 572 pass / 1 fail | 68 / 0 | 1438 pass / 4 fail in total | selftest ok (399 ids); check-catalog 0; check-start 1 |
| Nova | - | 78 / 0 (`tools/naplo/` 10/10) | SessionCanvas 1/0 | - |
| Pike | 580 / 1 | - | - | selftest ok; probe `a2-3-spike` ok; check-catalog 0 |
| Lumen | 597 / 1 | 68 / 0 | - | selftest ok; check-catalog 0 (17 tiles); WP-46 probe = main's failure |
| Maple | 610 / 1 | 68 / 0 | SessionWatch 5/0; Vezerlomezo 94 / 2 | selftest ok; check-catalog 0 |
| **All four together** (throwaway tree) | **643 / 1** | 78 / 0 | SessionCanvas 1/0; SessionWatch 5/0 | selftest ok; probes `a2-3-spike`, `wp-51`, `wp-67` ok; `wp-46` = main's failure; check-catalog 0 |

The combined tree was a clone in the scratchpad with each fork's changed files written in from its branch (no `git merge`,
nothing committed, no ref touched). The forks share **no file** except the root `PROGRESS.md`. Pike's real-Electron probe
passes on Lumen's v2 `sheets.js`: P and L work together.

**Failures that are on `main` already, none from a fork** (each reproduced on `main`):

- `wp-58`: six catalogue items have no Fényjel glyph in `page/fenyjel-home.js` (`mobile.kezjel.tester`, `mobile.kezjel.lab`,
  `elo-konzol`, `elo-prompt`, `devnight-kronika`, `devnight-kronika-web`). Answers Pike's open question.
- `Stack/test/imports.test.js`: `PromptHarness/index.html` imports `icons.js`, which is not a tracked file.
- `Vezerlomezo/test/p7.test.js` E9 x2 (`tar` and `git apply` in the sandbox stage); also fails from PowerShell.
- WP-46 selftest probe: `threadboard` now opens `vrg-app://threadboard/Stack/board.html` ("VRG Füzértábla"), the probe expects
  `BOARD.html`.
- `check-start` exits 1: the rescue copy's `{full}` / `{vrg}` / `{node}` / `{npm}` tokens do not resolve, and 8 START2 codes from
  the Tablet merge are unpinned in `launcher/vrg-keys2.json`. Not touched tonight (`launcher/` was off limits).

Not run: the PowerShell selftests (`launcher`, `Containment`, `tools/night`; no fork touches those folders), the Kotlin build.

## 5. Merge order

1. `dn/nova`: only adds `tools/naplo/**`, `docs/naplo/**`.
2. `dn/maple`: additive; only `sessions.js` grew, `createSessions` keeps its API (`wp-50` unchanged).
3. `dn/pike`: adds a preset to `config/sheets.json` (level dev) and two load lines in `page/vrg-desktop.html`.
4. `dn/lumen` **last**: the only branch that changes what a running Asztal writes to disk (F2). It can wait without holding the
   others up.

Textually any order merges, with one nuisance: **every fork added a root `PROGRESS.md`**, so merging four of them is add/add
conflicts. Resolve each by deleting the file (Pike and Nova say the same). Conflicts were judged from the file lists, not
simulated (`git merge-tree` is under the `git merge*` deny rule). After all four, expect Dashboard 643 pass / 1 fail (`wp-58`),
tools 78 / 0.

## 6. The red team against ARCHITECTURE-2

| Rule | P | L | M | N |
|---|---|---|---|---|
| **A2-D1** grow the shell in place | kept (`Dashboard/shell`, `page`) | kept | kept | n/a (`tools/`) |
| **A2-D2** Lapok grown into the one tile engine | uses 1.x Lapok as is | **kept**: grown, pure functions, every op validated | n/a | n/a |
| **A2-D3** skin and typography are separate axes | **not used**: own colours (`#6f7276`, `#15171a`); `shared/fekete` with the `dot` skin *is* on `main` (Pike's report says it is not) | n/a | n/a | n/a |
| **A2-D4** tiles read the session model, never a feed | **not held** (F3, F4): tiles read the page's channels directly (Pike says so) | channel names do not match M's (F3) | **held by design**: page-safe views, no absolute path, feeds only write | n/a |
| **S1** one window, one server, never a second `serve.js`, no browser tabs | held | held | held: loopback-only clients, never start `serve.js` | held: reads transcripts, no server |

S1 was also checked mechanically: in every line the four forks added, `listen` / `createServer` appear only in tests, on
`127.0.0.1:0`; nothing opens a page.

### Findings, in the order to fix them

**F1 (important, M): a pending Bash / PowerShell call is never "waiting".** `LONG_TOOLS` exempts Bash, PowerShell, Agent,
Web* and `mcp__*` from the permission guess, because they can run long. Reproduced on the model: Bash pending after 10 s, 5 min
and 3 h reads `running/tool`; Edit pending reads `waiting/permission?` after 8 s. A Bash permission prompt is the commonest ask,
and tonight's stall was one (Lumen's report: a heredoc the permission parser could not analyse; Maple was silent over the same
hours). Maple's own note says only shell-owned
terminals can feed `ask` from `SessionWatch/perm.js`; a Dev Night devline is *outside* the shell. Options: a pending long tool
with no new transcript line for a set time (say 60-90 s) reads `waiting 'permission?'`; or the hooks mod posts the ask.

**F2 (important, L): the Lapok document v2 is one way.** Reproduced: main's 1.x `validate` answers `{ ok:false, err:'doc' }` for a
v2 document, `settings.get('desk.sheets')` then falls back to `null` (the sheets look gone) and the next save writes v1 over
them. The phone's `Mobile/android/kit-core/.../Sheets.kt` requires `v == 1` (`validate`, line 176) and `SheetsCodec.encode` drops
`face`, `cols`, `rows` and `own` (read, Kotlin not built). The night pack asked for the bump; its consumers (an older checkout,
the phone) were not in the pack. Options: merge Lumen last and teach `Sheets.kt` v2 in the same change; or keep writing v1 until
a sheet actually uses a v2-only field (non-4x4 grid, a face, a session).

**F3 (medium, L x M): the tile channels and the session-model channels do not match.** `tiles.json` names `session.cwd`,
`session.where`, `sessions.list`; M has `sessions`, and `session.where` is inside `session.who`; `cwd` is deliberately never
page-visible (main resolves it). It also names `git.status`, `fs.roots`, `board.lanes`, `feeds.items`, which are not session
model channels at all (A2-D4). `readTiles` warns about nothing because L's `CHANNELS` list is its own guess. Fix at S: align
`tiles.js` `CHANNELS` with M's, rename the three, and either add the others to the model (A2-8) or relax A2-D4 for the existing
panes in writing.

**F4 (medium, P): the three tiles are not session-scoped.** The preset hard-codes repo `planner` and root `repo`, so Changes,
Files and Environment describe the shell's checkout, not the worktree of the terminal in the middle. The screenshot shows
`dn/pike` only because the shell was started from Pike's worktree. Changes is the Git pane, so its **Commit** and **Push** are live:
in a session on another worktree they act on the wrong checkout. S binds the tiles to M's `where` (and L's `when: session.cwd`);
until then, treat the spike as a look, not a tool.

**F5 (low, P): the look is lost when a tile is maximised.** `page/sheets.js:180` hides covered windows and the CSS scope is
`:has(> [data-role="sh-win"]:not([hidden]) .env-tile)`, so maximising the terminal drops the grey ground, the black override and
the tile names (read, not run). Environment says "Skillek: nincs" because it only reads `<repo>/.claude/skills` (user skills live
in `~/.claude`), and "Memória: innen még nem olvasható".

**F6 (low, L): `"root": "repo"` in L's `session-default`.** The real id is `root:repo` (Pike's gotcha). It works today only
because the Files pane falls back to the first root. And two presets now share the id `session-default` (P's in `sheets.json`,
L's in `presets-2.json`); S serves one.

**F7 (low, L): the engine is not used by the page yet.** `page/sheets.js` draws `lib.N` (4x4), `newSheet` never passes a face, and
`closePlan` (K6, "closing a run tile asks, then stops it") is not called. All four shipped presets are 4x4, so nothing breaks.

**F8 (info, M): the cost of replaying transcripts in main is small.** Measured: Maple's reader parses a real 2.7 MB transcript in
17 ms (about 6 ms/MB); eight followed sessions are about 0.15 s once.

**F9 (info, N): the Napló stops at 08:00 and carries invented clock times.** The recorder stopped as set (`stopped (08:00)`,
240 entries), so Raven's work after that is not in it. Nova's report has the catch-up command (`naplo.js --once ...`); it writes
`naplo-all.*` outside Raven's state folder, so Raven did not run it. Lumen's `log.md` clock times (04:25 to 05:10) are not real:
the work was done 06:31-06:53 after the stall, so Lumen's `naplo.md` batch headings sit in the wrong place. A scan of
`naplo-all.*` found no key-like strings.

## 7. What is not built, and the next night

- **S, the proper Session view**: Lapok 2 + `tiles.json` + the session model, the three tiles reading the model, "Start a New
  Session" with the quick setup. It needs L and M merged first (pack section 3), and F1, F3, F4 settled.
- **Wiring (S only, `main.js` / `ipc.js` / page):** Maple's report has the exact wiring lines (`createSessionHub`, the IPC
  channels, `claim` / `release`); Lumen's report lists what the page must do (`lib.dims`, serve `presets-2.json` and `tiles.json`,
  call `closePlan`).
- **Not installed anywhere** (and not Raven's to install): `statusline-post.js` (a Claude Code settings change, the Founder's),
  the `hooks` mod for a real ask feed.
- **No START or catalogue entry** for `naplo.html` (the pack forbids touching `vrg-menu.json` / `vrg-catalog.json` tonight; A2-9).
- **Phases still open:** A2-5 Overview, A2-6 faces and gesture, A2-7 skin and typography axes, A2-8 new tiles, A2-9 rollout.

## 8. Every DECIDED / BLOCKED / FAILED line, by fork (verbatim from each `log.md`)

A2-Q3..Q6 were taken at their proposed defaults: Q3 by Lumen, Q5 by Pike, Q6 by Maple, Q4 by nobody (no Overview tonight).
**FAILED: none, in any fork.** The branches are lowercase (`dn/nova`, ...) although the briefs say `dn/Nova`: the worktrees
already had the lowercase branch.

### Nova

- BLOCKED: git worktree list 2>&1 - to see the sibling worktrees at the start (deny rule); not needed, used the folder paths.
- DECIDED: branch is dn/nova (lowercase) - that is the branch the worktree already has - renaming to dn/Nova.
- DECIDED: also write naplo-all.jsonl beside naplo-all.md - the viewer draws a lane per fork from one file - only naplo-all.md.
- DECIDED: entries follow the Napló panel (main session, failed calls, images; no subagent talk) - "as the panel shows them" - include subagents.
- DECIDED: obvious credentials are replaced in saved text - transcripts can hold keys - save verbatim.
- DECIDED: tools/naplo/index.js added - Node 24 does not run tests from a folder argument without it - change the pack's command.
- DECIDED: ?f= works over http only, file:// uses drop / file picker - browsers block file:// fetch - write a data .js beside each jsonl.

### Pike

- DECIDED: preset in `config/sheets.json`, not `config/presets.json` - that file is the data feeds - none that works.
- DECIDED: Environment tile = `empty` pane with `{tile:'env'}` - no edits to L's sheets.js/layout.js - a real kind in S.
- DECIDED: two load lines in `page/vrg-desktop.html` - the new files would not load - S wires it.
- DECIDED: new `shell/selftest/a2-3-spike.js`, outside the ownership table - screenshot and window check - unit tests only.
- DECIDED: Changes left, Files right, Environment below, top free - three tiles - Environment on top.
- DECIDED: A2-Q5 default (no border, hairline on hover).
- DECIDED: Changes hides branches/worktrees, Files shows one side - narrow columns - show all and scroll.
- DECIDED: PROGRESS.md committed - clean exit needs an empty status - Tower drops it at merge.

### Lumen

- DECIDED: v1 docs stay valid and are migrated lazily inside sheets.js (every op takes v1, returns v2; a no-op returns the same v1 object) - settings.js, main.js and page/sheets.js are not mine and must keep working - alternative: an eager migration in main.js at load (S owns main.js).
- DECIDED: the grid is per sheet (sheet.cols / sheet.rows, 1..12, default 4x4); lib.N stays 4 for the 1.x page, which still draws 4x4 only - page/sheets.js is not mine - alternative: the page reads lib.dims(sheet) (S / A2-3 should do that before a non-4x4 preset is offered in the + menu).
- DECIDED: own defaults to 'run' only for kind 'term' (ownOf); a cat: app that starts a server is made 'run' by its caller (openWin own / preset own) - the lib is pure and cannot know - alternative: read it from the catalogue's launch.server in main.
- DECIDED: no 'split' tile kind tonight (ARCHITECTURE-2 §3 bullet) - a new pane kind breaks wp-59 (KIND_GLYPH must name exactly the KINDS, page/fenyjel-chrome.js is not mine) and the plan's L1 does not list it - alternative: add 'split' with its glyph in one change by whoever owns the chrome.
- DECIDED: a session sheet may exist unbound (session optional, at most one sheet per session id) - "Start a New Session" shows the quick setup before the id exists - alternative: require the id at creation.
- DECIDED: the shipped presets file is a new format `vrg-sheet-presets` v1 (CLAUDE.md format rule), read by sheets.js readShipped() which refuses another format or version - presets-2.json is new - alternative: reuse sheets.json's unversioned shape.
- DECIDED: session-default mirrors Pike's A2-3 spike layout (Changes 1x4 left, Files 1x4 right, terminal middle 2x2, Environment band 2x1 below, top middle free) and only the three tiles S7 names - S replaces P's preset with this one, so the morning look stays the same - alternative: fill all twelve cells as in the S2 sketch.
- DECIDED: A2-Q3 taken at its default (launches land on the current sheet): session-default leaves the top middle two cells free so a launch has a place - per the night pack.
- DECIDED: all four shipped presets are 4x4 and dev level - the 1.x page draws 4x4 only and the Session view is a dev surface - alternative: overview-night on a 6x4 grid once the page reads lib.dims().
- DECIDED: overview-night's "devlines large" is cat:munkavaszon (the Session Canvas on the one 8810 server, S1) - devnight-kronika does not open as a window - alternative: the chronicle once it has a window form.
- DECIDED: scope may also be a list of faces (['overview','tablet']) besides the four words - ARCHITECTURE-2 §4's table gives Programs "tablet, overview" - alternative: one word only and two tile ids.
- DECIDED: feed channels are checked by shape, and an unknown channel is a warning, not an error - the session model (fork M) names its channels tonight in parallel - alternative: a closed list (would make M's names an error until merged).
- DECIDED: a tile may carry a default state, and tileOfWin picks the most specific match - Pike's Environment tile is pane:empty + { tile: 'env' } - alternative: a new pane kind 'env' (breaks wp-59 tonight).
- DECIDED: tiles.json carries the existing panes only (plus the Environment tile and two catalogue window items, munkavaszon and vezerlomezo); the new tiles of §4 (token use, Bluetooth, programs, management commands, LIVING strip, quick setup) are not declared - they have no pane or window yet (A2-8) - alternative: declare them as planned entries.
- DECIDED: session tiles (terminal, Changes, Environment, Side Chat) are level dev, general tools user - the Session view presets are dev - alternative: all user.
- DECIDED: check-catalog takes VRG_TILES_FILE (process env, test-only) to point at a fixture - needed to test exit 1 without touching the real file - alternative: no negative test.
- DECIDED: tileOfWin(tiles, win, face) prefers the tiles of the sheet's face (pane:git = Changes on a session sheet, Repositories on the overview) - found by the test - alternative: unique open per tile.
- BLOCKED: `... git stash list >/dev/null ...` (in an L1 test command, a leftover, not needed) - denied by the git stash* rule; reran the check without it.

### Maple

- DECIDED: main.js wiring is left to S (pack §4: main.js/ipc.js are S's); the store and feeds export everything S needs and report.md gives the exact wiring lines - alternative: wire IPC channels myself (breaks file ownership).
- DECIDED: "ended" from the board = reported in the last 20 s but not live (the board's view hides its `ended` flag) - alternative: add `ended` to the board's view (Vezerlomezo is not my file).
- DECIDED: status line -> session model through a file drop (VRG_STATUSLINE_DIR or %LOCALAPPDATA%\VRG\statusline), not an HTTP POST to 127.0.0.1 - a POST needs a server in main (main.js is S's, and a new port), a file drop needs neither - alternative: a loopback POST endpoint in main later.
- DECIDED: the script is not installed anywhere (that is a Claude Code settings change, the Founder's) - alternative: wire it into a ModKit profile / launch pack.
- DECIDED: a quick tool (Edit, Read, ...) pending > 8 s reads as waiting 'permission?' (the transcript cannot see the pty prompt); long tools (Bash, Agent, Web*, mcp__*) never do - alternative: only explicit asks (needs the hooks mod or the pty screen, later).
- DECIDED: Claude Code's own context % (status line) wins over used/window for 60 s - alternative: always the newest of the two.
- DECIDED: A2-Q6 at its proposed default - outside sessions are read-only members (`outside: true`, no take-over call in the store) - alternative: a take-over (--resume) call.

### Raven (this fork)

- DECIDED: only the folders a fork touches were re-run on each fork branch (Dashboard, tools, SessionCanvas, plus SessionWatch and Vezerlomezo for Maple); the other folders ran once on `main` - no fork changes a file outside `Dashboard`, `tools/naplo`, `tools/check-catalog.js`, docs, `PROGRESS.md` (checked with `git diff --stat`) - alternative: the full run per branch.
- DECIDED: the PowerShell selftests were not run - no fork touches `launcher/`, `Containment/` or `tools/night` - alternative: run them once on `main`.
- DECIDED: the suite runner globs every `*.test.js` instead of `run.js --all` - that one only runs `wp-NN.test.js` - alternative: `run.js --all` (would miss every `a2-*` test).
- DECIDED: the four forks were tested together in a throwaway clone in the scratchpad (files written from each branch with `git show`, no `git merge`, nothing committed) - alternative: leave the combined run to Tower after the merge.
- DECIDED: merge conflicts were judged from file lists, not simulated (`git merge-tree` / `merge-base` are under the `git merge*` deny rule) - alternative: Tower tries the merges.
- DECIDED: Raven pushes `dn/raven` (the branch the worktree has), not `dn/Raven` as the brief says.
- BLOCKED: `git worktree list` (first orientation command; deny rule `git worktree*`) - not needed, branch heads came from `git for-each-ref`.
