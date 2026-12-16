---
name: ram
description: One-word RAM check and safe cleanup for this PC while coding. Use when the user says "ram", "memory", "slow PC", "free RAM", asks what eats memory, or when Dev Night / many Claude sessions run. Measures read-only, proves it with a screenshot, ranks what could be stopped, asks the Founder, stops only approved PIDs, measures again. Also has an unattended watchdog mode for nights.
---

# ram - measure, advise, ask, stop only what was approved

Drafted by devline Quill (Dev Night 2026-12-15/16). Tower installs it into `~/.claude/skills/ram/` after the Founder says yes.
Scripts live in the repo at `scratch/ram/` on branch `dn/quill` until installed; copy them next to this file when installing
(`ram-watch.ps1`, `morning.js`, `status.js`, `show-dry.js`).

## Hard rules (every mode)

1. **Never stop, ever:** this session and its whole process tree and its parent chain; Tower (`-n "Tower ("`, orchestration);
   every Dev Night devline that has **no** `archive.json` in `~/.claude/skills/dev-night/state/<night>/<Code>/`; any Claude
   session whose transcript (`~/.claude/projects/**/*.jsonl`, subagents too) was written in the last 10 minutes; the Claude
   Desktop app and every session it started (`WindowsApps\Claude_*`, `AppData\Roaming\Claude\claude-code\`); browsers
   (Edge, Opera, Chrome, Firefox...); system processes, services, Avast; anything not owned by the current user; anything the
   Founder did not approve (interactive mode) or that is not in class a / b (watchdog mode). **When unsure: do not stop.**
2. No system, service, startup-entry, registry, execution-policy or other settings changes. Process scope only.
3. Stop by PID, verified by creation time (PID reuse), graceful first (`CloseMainWindow`), force only after 10 s.
4. Write `approved.json` / `actions.jsonl` BEFORE stopping, every stop is logged with how to get it back.
5. Keep shell commands analysable: scripts written with the Write tool, run as files; no heredocs, no inline `node -e`.

## Interactive mode (the default: `ram`)

1. **MEASURE (read only).** One CIM pass over `Win32_Process` (no per-process owner calls, they are slow): total / free /
   *available* RAM (`Win32_PerfFormattedData_PerfOS_Memory.AvailableMBytes`, "In use" in Task Manager = total - available),
   commit charge (`Win32_OperatingSystem`), processes grouped by name (count, working set, private bytes), the process tree
   per Claude session (name from `-n '<Code> ('`, `--session-id`, `--resume`), node/MCP servers, Gradle/Kotlin daemons,
   Electron, browsers. Mark each group: coding work or not, and the never-stop items from the rules above.
   Tip: every Claude session carries its own MCP servers (context7, repomix, desktop-commander as npx -> cmd -> node),
   about 0.6-0.9 GB per live session.
2. **PROVE.** Screenshot of the desktop (`System.Drawing` `CopyFromScreen` on `SystemInformation.VirtualScreen`, scaled 0.6,
   into `<state>\shots\`); Task Manager's Memory view only if it is already open and not minimised (a minimised window has
   no content: say so, do not open or restore it). Read the PNG back and check it shows what the report says.
3. **ADVISE.** Ranked list, each with: expected MB freed (sum of the tree's working set), risk, how to get it back
   (`claude -r <name>` in the worktree, the browser restores tabs, restart the app). Order: orphaned MCP/node/java helpers,
   finished (archived) devline sessions, idle background Claude sessions (`--bg-pty-host`), background apps (NVIDIA
   overlay, Copilot, Spotify, Steam web helpers, Discord), then browsers (only by the Founder's choice). Lasting advice:
   16 GB carries ~5-6 live Claude sessions; register heavy MCP servers per project instead of per user; trim startup apps;
   Gradle `org.gradle.jvmargs=-Xmx1536m`, `kotlin.daemon.jvmargs=-Xmx1g`, `gradlew --stop` after builds.
4. **ASK.** Numbered list, multiSelect (AskUserQuestion). Nothing picked = nothing stopped. Re-measure first if the answer
   is "redo the check" (the picture changes within minutes).
5. **STOP only the approved items.** Write `approved.json` (items, PIDs, creation times) first; stop leaf processes first,
   then the session, then its launch host; then measure again, second screenshot, report before / after.

## Watchdog mode (unattended, `ram night`)

`powershell -NoProfile -ExecutionPolicy Bypass -File scratch/ram/ram-watch.ps1` (add `-DryRun` first, `-SelfTest` to check the
rules on a synthetic process list). Loops every 10 minutes until `-Until` (default 08:00 next morning):

- each pass appends one `dn-ram-pass` line to `<state>/ram/passes.jsonl` (RAM, commit, top groups, Claude sessions with the
  decision per session, candidates);
- only when used RAM (total - available) is **above 90 %** it frees memory until **below 80 %** or nothing allowed is left,
  one item at a time, re-measuring after each, lowest risk first. Allowed classes only:
  **a** background apps: NVIDIA Overlay, Microsoft Copilot app, Spotify, Steam web helpers (not while a game runs), Discord;
  **b** sessions of ARCHIVED devlines: `claude.exe` with `-n '<Code> ('` whose `<Code>` has `archive.json` in every state
  folder of that name, started before that archive, transcript quiet > 10 min, plus its MCP child tree (whitelisted process
  names) and its `launch.ps1` PowerShell host (only if the host runs nothing else). Back: `claude -r <Code>`;
- before every stop the never-stop set is rebuilt from a fresh process snapshot; each PID is checked again (same creation
  time, owned by this user, not protected);
- each stop is a `dn-ram-action` line in `ram/actions.jsonl` and a line in the devline's `log.md`;
- three errored passes in a row: it logs `FAILED:` and stops itself; `ram/STOP` (an empty file) ends it politely;
- at the end `morning.js` writes `ram/morning.md` (RAM over the night, every stop, what to reopen, advice).

Check it with `node scratch/ram/status.js`. Start it as a background process of the session and note its PID in the log.

## Before / after report

Always: RAM and commit before and after, the screenshots (`shots\`), the approved list, what was stopped (PIDs), what to reopen.
