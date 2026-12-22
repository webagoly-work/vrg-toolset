# HexSessions: the session view (2026-12-22)

Branch `claude/hex-sessions-4554f3`, cut from `worktree-hextower`. Hex's first real feature works: one screen for the Claude Code sessions on
this PC, with answers and new sessions. **It has not been tried on the PC's real session records yet** (see "Checked and not checked").

## What it does

- **List:** title, folder, state, age and what it is doing. Waiting sessions first, the longest wait on top; then running, finished, ended.
- **One session:** its question, what happened since the person last looked (turns, commits, files, errors), the latest result, the facts.
- **Guesses are marked** "maybe" with a dashed line. The session records alone cannot always tell waiting from working.
- **Start form:** folder, first message, name, model, permission mode. It opens in the normal mode every time. "Bypass" is not offered, and
  the connector refuses it. Values go to `claude.exe` as an argument list; no shell reads them.
- **Answers:** only for sessions Hex started, by a button or in the terminal under the question. For the others it says where to answer.
  A click made by a script, or within half a second of the question appearing, does nothing. The question is read again from the screen
  before the key is sent.
- **Phone page:** the list, then the session as a page of its own.

The connector ("Claude Code") is off until it is switched on in the settings. It reads only while the page is open.

## Decisions

**How the state is known**, best source first: the screen of Hex's own terminal; `claude agents --json`, which the documentation names as the
supported way to read states; the record files under `~/.claude/projects`, whose format is internal to Claude Code and may change.

**The waiting Bash call that read as running** (HARVEST): the fault is real, and is described as F1 in `docs/desktop/ASZTAL2-NIGHT-REPORT.md`.
A record looks the same for a command that waits and one that works. Here Claude Code's list decides. Without the list, a call silent for
over a minute becomes "maybe waiting", and one past its own time limit "late", both marked as guesses.

**When Hex closes** and sessions run in it, it names them and asks: stay, or stop them and close. Nothing goes on unseen. The conversation
stays in Claude Code's own record, and next time Hex offers to continue it. After a crash or power cut it is the same, without the question.
The connector cannot be switched off while a session runs in it. Handing sessions to `claude --bg` instead was left for later.

## Changes to the shell

Each is general, not about sessions:

| Change | Files |
|---|---|
| A connector can send news to the features that name it and ask: `hex.onConnector(id, fn)` | `main/main.mjs`, `main/preload.cjs`, `ui/bridge.mjs`, `ui/shell.mjs`, `ui/client/client.mjs` |
| A connector gets a folder of its own, `emit` and a folder picker at start | `core/connectors.mjs`, `main/main.mjs` |
| A connector may say what closing would cut off (`holds`); Hex then asks before closing, and refuses to switch it off | the same, `ui/index.html`, `ui/shell.css`, `ui/settings.mjs`, `ui/text.mjs` |
| The divider moved to `ui/client/`, so features can use it | `ui/client/divider.mjs`, `ui/phone.mjs`, `ui/shell.mjs` |
| The self-test runs three windows side by side, always with a stand-in CLI and an empty Claude folder | `tools/selftest.mjs`, `main/selftest.mjs`, `main/selftest-sessions.mjs` |

## Checked and not checked

- **One short real session was run by hand**, with Claude Code 2.1.353 and Haiku, in a throw-away folder: three starts through the
  connector's terminal process, not through the window. Name, mode and a first message beginning with `-` arrived correctly. A permission
  question was declined with Esc, and a choice was answered with its number. The first start showed that the command was missing from the
  question and that a long choice was cut short; both are fixed and tested. The three starts are in the Founder's Claude history.
- **Not read: the real records and the real list.** Auto mode refused to let this session look into `~/.claude`, and it was not worked
  around. The record reader is tested only on made-up records. Expect small faults in titles, results and states at the first real use.
- **Not known:** whether sessions of the Claude desktop app appear in `claude agents`. If not, their states are guesses more often.
- **Not seen:** the "do you trust this folder" question; it did not come up. If it is not recognised, it can be answered in the terminal.
- Not tried: resuming with the real program, a real phone, high DPI, many hundred records.

## Limits

- `claude agents --json` took about 5 seconds on an empty folder. It is asked again 12 seconds after each answer, only while the page is
  open. Hex writes nothing in Claude's folder, but the CLI itself did write its usual small files there.
- Reading the question depends on Claude Code's screen layout. If that changes, the buttons go away and the terminal still works.
- Claude Code itself may offer "Yes, and switch to auto mode" as an answer. Hex shows it like any other.
- Shown: the last 7 days, at most 80 records. At most 12 sessions run in Hex at once. Only one Claude folder is read (`CLAUDE_CONFIG_DIR` or
  `~/.claude`), so a second account is not shown.
- Left out of the mockup: the timeline picture (`Hex/sessions/` is another session's), making a copy of a session, cost and context.

## Verify

From the repo root, in PowerShell:

```powershell
$node = "C:\VRG-rescue\VRG\Full\tools\node\node.exe"
& $node --test "Hex/desktop/test/*.test.mjs"
& $node Hex/desktop/tools/selftest.mjs
& $node Hex/desktop/tools/selftest.mjs sessions --shots <folder>
& $node Hex/desktop/tools/start.mjs
```

Results: 49 of 49 unit tests, self-test PASS. The third line runs only this feature and saves ten pictures; they were looked at in the
default mix. The last line opens the real window: settings (Ctrl+,), switch on "Claude Code", then open Munkamenetek. That is the first look at real data.

## Merge

- It changes shell files (table above), so a branch that also changes `ui/shell.mjs`, `ui/bridge.mjs` or `main/main.mjs` can conflict.
  Imports of `ui/divider.mjs` must become `ui/client/divider.mjs`.
- `Hex/sessions/` was not touched.
- **Third-party code is committed:** node-pty 1.1.0 (0.5 MB, two Windows x64 binaries) and xterm.js 6.0.0 (0.4 MB), both MIT, copied from this
  PC, each with its licence and `ORIGIN.md`. The folders are called `third-party` because `.gitignore`'s `Vendor/` also matches `vendor/` on Windows.
- `docs/hex/ARCHITECTURE.md` is not this session's file and needs four corrections: eleven named calls, not ten (line 10); `hex.onConnector`
  (§3); the connector list is no longer empty, and `start(host)` / `holds()` exist (§5). `FEATURES.md`: the state of feature 1.

## To confirm

1. **Closing Hex stops its sessions** after asking. Is that right, or should they go on in the background, where Hex does not show them running?
2. **Interface words are Hungarian**, all in `features/sessions/text.mjs`.
3. **Which permission modes to offer:** normal, plan, accept edits, auto. Should auto stay on the form?
4. **A second Claude account:** should its sessions be on the same screen?
