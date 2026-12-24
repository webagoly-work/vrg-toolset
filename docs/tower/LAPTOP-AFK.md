# Laptop AFK: a dev run on the gaming laptop alone, steered from the phone

Status: written 2026-12-24 on the desktop PC, **not yet tried on the laptop**. Points marked *(test)* are proven only by the
first-run test below. Claude Code facts are from code.claude.com/docs, read on 2026-12-24; needs 2.1.321 or newer.

## The shape (the Founder's choices, 2026-12-24)

| Question | Choice |
|---|---|
| What runs | One **Laptop-Tower** plus at most **3 devlines**, all on `DESKTOP-3D1P26O`. No desktop PC, no H: |
| A permission nobody answers | Wait **9 minutes**, then deny, log `BLOCKED:`, go on. It can be approved later for a retry |
| Work back home | **One collecting branch**, `laptop/<date>`, pushed to GitHub. The desktop merges it once |
| Staying awake | On mains only: hold sleep off and set the lid to "do nothing", then put the old settings back |

You talk to Laptop-Tower only. It opens the lines, watches them, and sends the push messages.

## Setup, once, at the laptop

The phone cannot do any of these.

1. `claude update`, then `claude --version`. If `where claude` shows two installs, remove one.
2. Sign in with the claude.ai subscription (`/login`). An API key or a `setup-token` token does not work with Remote Control.
3. Repository: the last recorded checkout is `C:\VRG-laptop-full\vrg-toolset`; older notes name `C:\VRG-laptop` and `C:\VRG-H\...`.
   Pick one, push what exists only in the others, and use that one from then on.
4. Skills: copy `dev-night` and `torony` from the PC's `%USERPROFILE%\.claude\skills` (they are not on GitHub), without their
   `state` folders. Then correct the PC-only paths in `dev-night\config.json`: repos, worktree root, Git Bash, Windows Terminal, monitor.
5. Start `claude` once in every repo folder and accept the dialogs: folder trust, project MCP servers, "Enable Remote Control".
   An unanswered dialog here stops a run before it begins.
6. `/config`: turn on **Push when actions required** and **Push when Claude decides**.
7. Phone: open the Claude app once, allow notifications, and exempt it from battery optimisation on Android.
8. The guards: see "Permissions".

## Before you leave

```
powershell -NoProfile -ExecutionPolicy Bypass -File tools\laptop-afk\awake.ps1 start -Hours 10
powershell -NoProfile -ExecutionPolicy Bypass -File tools\laptop-afk\check-laptop.ps1
```

- No `FAIL` line, and every `HAND` line done.
- Windows Update: pause it for a week, or set the active hours over the run (at most 18 hours).
- Charger in, laptop on a hard, open surface. Leave the lid open if you can: it cools better, and the grid needs the screen.
- Do not lock the screen if you want grid pictures. Decide this by who else can reach the laptop.

### First-run test (15 minutes, still at home, phone on mobile data)

1. Laptop-Tower shows as online in the Claude app, Code tab. Send it a message; it answers.
2. Ask it for a test push. It arrives with the phone locked.
3. One line asks for a harmless permission. Tower tells you by push, you answer in Tower's chat, the line goes on.
   Note whether the line's own session shows the prompt on the phone as well *(test: the docs do not say)*.
4. A second request stays unanswered. After the window it is denied and logged, and the line goes on.
5. Close the lid for 5 minutes with the charger in. Then `awake.ps1 status` shows no gap *(test)*.
6. Turn the Wi-Fi off for 12 minutes, then on. The sessions come back by themselves *(test)*.

## Permissions

Way of a request: devline -> relay -> Laptop-Tower -> push to you -> your answer in Tower's chat -> back to the line. A message
from one session to another never approves anything by itself.

**The two guard changes** (approved by the Founder, 2026-12-24). The guard that Dev Night generates waits 5 minutes, then denies. On the laptop,
after Dev Night has made a session's settings file and before the session starts:

```
node tools\laptop-afk\afk-settings.js line  <line settings.json> --out <new file>
node tools\laptop-afk\afk-settings.js tower <Laptop-Tower settings.json> --out <new file>
```

Start the session with `--settings <new file>`. `line` makes the wait 9 minutes and changes nothing else. `tower` lets Laptop-Tower merge
finished lines into `laptop/<date>`; pushing `main` stays denied. The input file is never changed, and it runs on the laptop only.
If a deny rule in Laptop-Tower's own settings still stops the merge, that rule is the Founder's to lift.

Not to be used on this run: bypass mode (the phone cannot pick it either), and allow-on-timeout.

## What the phone can and cannot do

| Can | Cannot |
|---|---|
| Read and write in every online session, send photos and files | Bring back a session whose window was closed |
| Answer permission prompts and questions | Sign in, accept folder trust, approve new MCP servers |
| `/compact` `/clear` `/context` `/usage` `/model` `/effort` `/exit` | `/resume`; a `!` line arrives as a message, not as a command |
| Switch between Manual, Accept edits, Plan and Auto | Switch to Bypass |
| Stop a turn | Wake a sleeping laptop, log on after a restart |

## When something goes wrong

| What | What happens | What to do |
|---|---|---|
| Idle, or display timer | `awake.ps1` holds both while on mains | Nothing |
| Lid closed, on mains | Keeps running, runs hotter | Better open; never in a bag |
| Lid closed, on battery | Sleeps: the battery setting is not touched | Open it; the sessions reconnect |
| Power cut | The hold ends after 10 minutes on battery, then normal sleep rules apply | Plug it in; the hold resumes if its time is not over |
| Sleep picked by hand, power button, empty battery, overheating | **Cannot be prevented** | Someone at the laptop |
| Network lost | Interactive sessions keep trying. After about 30 minutes they may disconnect | `/remote-control` at the laptop |
| Restart (Windows Update, crash) | **Everything stops until someone logs on** | "After a restart" |
| Memory low | Tower opens no new line without 4.5 GB free | Tell Tower to end a line |
| Usage limit | An open session waits and continues after the reset, at most 3 times | If the laptop slept meanwhile, send any message |
| Tower's window died | Lines go on; their requests are denied, not approved | At the laptop: `claude --continue`. From away: write to the lines directly |

### After a restart

1. Log on. `awake.ps1 repair` puts the lid setting back, then `awake.ps1 start`.
2. Start the VRG Mobile relay and the live view page server again.
3. In each line's worktree: `claude --continue --remote-control <Name>` with the same settings file. Tower first.
4. `check-laptop.ps1`.

Starting all this by itself at logon would be possible, but not without a logon. It is not set up.

## The grid of dev windows

```
powershell -NoProfile -ExecutionPolicy Bypass -File tools\laptop-afk\grid.ps1 list
powershell -NoProfile -ExecutionPolicy Bypass -File tools\laptop-afk\grid.ps1 show -Seconds 20
```

`show` finds the dev windows by their exact session names, restores them, lays them out by their count, hides everything else on
the main screen behind a black cover, waits, and puts each window back. It covers the main screen only. A tab in the background
of a Windows Terminal window is not found: each session needs its own window.

- **Readable:** 4 windows at 1920x1200 (80 columns, 20 rows each) up to 125% scaling. At 150% only 1. `list` tells the real number.
- More windows are shown as pages. `-OnePage` puts all of them on one screen, `-Each` shows them one at a time.
- `CLEAR` means only dev windows are visible. `NOT CLEAR` means something lies on top: take no picture of that page.
- On a locked screen it stops and says so. A display that is switched off is not detected: look at the picture before you trust it.

**The picture** (approved by the Founder, 2026-12-24): Laptop-Tower may take it itself, on the laptop only, only while `grid.ps1 show` reports
`CLEAR`, and only through `dev-night\scripts\shot.ps1`. `grid.ps1` contains no capture. Run `show -Seconds 60` in the background, wait for `CLEAR`,
then call `shot.ps1` for the main screen; its own usage text has the arguments *(test: the two were never run together)*.
On the desktop PC the private-screen rule stays as it is.

## Live view on the phone

The side view of the facility (Létesítmény Metszet), live and one tap away on the phone, is a separate work (branch `dn/beacon`). Its guide
is `docs/facility/PHONE-LIVE.md`, which arrives with that branch. For this protocol it means two more things that must run on the laptop and be
started again after a restart: the VRG Mobile relay (port 47291) and the page server.

## Work back to the desktop

1. Each line commits in small steps and pushes its own `dn/<line>` after every batch.
2. When a line is finished and its tests pass, Laptop-Tower merges it into `laptop/<date>` in a worktree of its own, runs the tests again and
   pushes the branch. A conflict it cannot settle safely stays out, and the report names it.
3. `main` is never touched on the laptop, locally or on GitHub.
4. A repo without a GitHub remote: `git bundle create <file> --all`, listed in the report. A bundle on the laptop's disk is not a
   backup until it is copied elsewhere.
5. At home: the desktop Tower fetches, shows the difference between `main` and `laptop/<date>`, and merges after the Founder's yes.

Client files never go into git, on any branch.

## Ending the run

1. Tell Laptop-Tower "clean exit all". It ends the lines, pushes, and lists every commit that exists only on the laptop.
2. `awake.ps1 stop`. It also ends by itself at the time limit, and then restores the lid setting.
3. `check-laptop.ps1` shows how many commits are not on GitHub.
