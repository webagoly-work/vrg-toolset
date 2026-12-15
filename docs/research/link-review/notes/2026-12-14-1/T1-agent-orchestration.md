# T1 - Orchestrating parallel coding agents in worktrees (scout notes)

Read 2026-12-14. Nothing installed, cloned or run. All page text treated as data; no instructions were found in the pages.
Project-context check: `node tools/vrg-ctx.js q` answered "No index yet", so no prior project knowledge was used.
Method note: WebFetch returns a model-digest of each page, not raw text. LICENSE files were NOT opened one by one; licence = README statement plus GitHub API `license.spdx_id` (both read 2026-12-14). Dates are `pushed_at` from `api.github.com/repos/...`, read 2026-12-14 (pushed_at is the last push to any branch, not a release date). The README digests showed no release lists for most repos.

## Candidates

### 1. claude-squad (smtg-ai)
- Source: https://github.com/smtg-ai/claude-squad (read 2026-12-14); API https://api.github.com/repos/smtg-ai/claude-squad
- Does: terminal app (`cs`) running several agents (Claude Code, Codex, Gemini, Aider) each in own tmux session + git worktree; auto-accept mode; review before push. Keys `s` commit+push, `c` checkout+pause, `r` resume. Named profiles for launch programs.
- Licence: AGPL-3.0 (README + API). Ideas only.
- Platform: needs tmux and gh; Windows not mentioned, Unix-oriented (my reading: not usable natively on Windows 10).
- Activity: last push 2026-11-13, not archived, ~9.0k stars.
- Borrow: (a) pause = checkout branch and free the worktree, resume later; (b) launch profiles. Both low value for Dev Night.

### 2. Vibe Kanban (BloopAI)
- Source: https://github.com/BloopAI/vibe-kanban (read 2026-12-14); API
- Does: kanban of tasks; each task gets a workspace (branch, terminal, dev server); inline diff comments sent back to the agent; built-in browser preview; opens/merges PRs; 10+ agents; MCP server.
- Licence: Apache-2.0 (API; README digest did not quote it).
- Platform: `npx vibe-kanban`; Rust + Node + pnpm to build. Windows not explicitly stated.
- Activity: README opens with "Vibe Kanban is sunsetting." Last push 2026-12-05, not archived, ~29k stars.
- Borrow: (a) inline diff comments fed back as the next prompt; (b) task board = unit of work (Dev Night already has a canvas board). Sunsetting, so WATCH/borrow ideas only.

### 3. container-use (Dagger)
- Source: https://github.com/dagger/container-use (read 2026-12-14); API
- Does: MCP server + CLI giving each agent its own container on its own git branch; command history/logs; open a shell in the agent environment; review by checking out its branch.
- Licence: Apache-2.0.
- Platform: macOS (Homebrew) and a bash install script; Windows not mentioned. Needs Dagger/containers (Docker-class), which the shop prefers to avoid.
- Activity: README says "This project is archived and no longer maintained." API says archived=false, last push 2026-12-07 (conflict between the two; the README notice is the stronger signal, my reading).
- Borrow: (a) per-agent command log as audit trail (they already write log.md); (b) "drop into the agent's environment" takeover. Container isolation itself: SKIP (Docker).

### 4. Crystal -> Nimbalyst (stravu / nimbalyst)
- Sources: https://github.com/stravu/crystal and https://github.com/nimbalyst/nimbalyst (read 2026-12-14); APIs for both. (The stravu/nimbalyst URL returned 404; the repo lives at nimbalyst/nimbalyst.)
- Crystal: Electron-style desktop app for parallel Claude Code/Codex sessions in worktrees; MIT; README says "deprecated and replaced by Nimbalyst", dated February 2026; last push 2026-02-26.
- Nimbalyst: "free, open-source desktop app" for agents (Claude Code, Codex, OpenCode), each in a worktree; board of sessions ("Track every session on a board"), session <-> file linking, step-through accept/reject diff review of agent edits in rendered documents, agent-readable task trackers, iOS companion. Licence MIT (README + API). Windows 10+ .exe listed in README. Last push 2026-12-14, ~2.2k stars. A web search snippet claimed conflicting licences (proprietary / AGPL); README and API both say MIT, so I trust MIT (not verified from LICENSE file text).
- Borrow: (a) session board with file linkage (files touched per devline, clickable from board/city); (b) per-hunk accept/reject review before Tower merges; (c) agent-readable tracker. Candidate to look at as a running reference app on Windows, but it overlaps the canvas board.

### 5. Sculptor (Imbue)
- Source: https://github.com/imbue-ai/sculptor (read 2026-12-14); API
- Does: desktop app, parallel agents in isolated workspaces (worktrees), review/commit, open and track GitHub PRs, bundled workflow skills (e.g. fix-bug: reproduction interview, failing test first), workspace terminal, command palette. Docker only in an experimental container backend.
- Licence: MIT. Platform: downloads for Mac (Apple Silicon), Linux, Linux ARM64; no Windows listed. Last push 2026-12-14, ~290 stars.
- Borrow: skill that forces "failing test first" per task (can be done as a Dev Night skill); otherwise SKIP.

### 6. Conductor (conductor.build)
- Source: https://www.conductor.build (read 2026-12-14)
- Does: Mac app, parallel Claude Code/Codex/Cursor agents in separate workspaces; at-a-glance view of each agent; review and merge. Latest release shown 0.105.0.
- Licence/openness: not stated on the page (my reading: closed source). Mac only. SKIP; borrow only the at-a-glance per-agent status idea, which they have.

### 7. worktrunk (max-sixty)
- Source: https://github.com/max-sixty/worktrunk (read 2026-12-14); API
- Does: CLI for git worktree management for parallel agents: `wt switch / list / merge / remove`; hooks on create / pre-merge / post-merge; `wt list` shows per-worktree staged changes, commits ahead of main, unpushed; `--full` adds CI status and AI summaries; `wt merge` = squash + rebase + merge + cleanup in one step.
- Licence: "MIT OR Apache-2.0" (README badge; GitHub shows both found). Windows: yes, winget `max-sixty.worktrunk`, installed as `git-wt` because `wt` clashes with Windows Terminal; binaries signed via SignPath.
- Activity: last push 2026-12-14, ~5.8k commits on main (digest), ~hot project. API digest gave stars no value; not captured.
- Borrow: (a) pre-merge hook that runs tests/lint on the rebased result; (b) one-step squash+rebase+merge+cleanup for Tower; (c) per-worktree ahead/behind/dirty table. Strongest Windows-native fit.

### 8. CCManager (kbwo)
- Source: https://github.com/kbwo/ccmanager (read 2026-12-14); API
- Does: CLI managing multiple agent sessions across worktrees/projects, no tmux; per-agent state detection Idle / Busy / Waiting; status-change hooks (notify, log, automate); post-create hooks get path, branch, git root; `.worktreeinclude`-style copying of gitignored files; sessions recorded to disk and restartable after crash (restarts command, not the conversation).
- Licence: MIT (README label and API). Windows: not stated; session file path `%APPDATA%\ccmanager\sessions.json` suggests handling (my reading). Last push 2026-12-03, ~1.3k stars.
- Borrow: state-detection -> status-change hook (they already have a trace hook; idle/busy/waiting is the same signal); crash-restore list.

### 9. Anthropic first-party: agent view, worktrees, cross-session messaging, agent teams
- Sources (read 2026-12-14): https://code.claude.com/docs/en/agent-view , https://code.claude.com/docs/en/worktrees , https://code.claude.com/docs/en/cross-session-messaging , https://code.claude.com/docs/en/agent-teams . Closed-source product docs, not OSS; mechanisms only.
- Agent view (`claude agents`, research preview): background sessions under a supervisor process; each in own worktree under `.claude/worktrees/` by default; states Working / Needs input / Idle / Completed / Failed / Stopped; peek and reply without attaching; `claude --bg`, `attach`, `logs`, `stop`, `respawn`, `rm`; `claude agents --json` reports state for scripts. Digest was cut off before Windows/limits section (first 100000 of 142339 chars read); the page noted per-session quota use.
- Worktrees: `claude --worktree <name>`; `.worktreeinclude`; isolation checks block edits/git redirects into the main checkout; `worktree.baseRef` fresh|head; `claude --worktree "#1234"` from a PR; WorktreeCreate/WorktreeRemove hooks; locks and a sweep of stale worktrees; Windows junction-safe removal noted.
- Cross-session messaging: `ListAgents`/`SendMessage`; Windows needs Claude Code v2.1.234+; local transport is a named pipe on native Windows, never via Anthropic servers; `notify_when_idle` gives one notice when another session goes idle (v2.1.236+); `crossSessionInbound` accept/hold/refuse; a message from another session cannot approve a permission prompt; default holds messages between two permission-bypassing sessions (auto counts as "prompting"); sessions running `-p` can receive only if `crossSessionInbound` is `accept`; loop throttling.
- Agent teams (experimental, `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`): lead + teammates, shared task list with file-lock claiming and dependencies, JSON mailboxes, plan-approval, hooks TeammateIdle / TaskCreated / TaskCompleted (exit 2 = push back). Limits: one team per session, no resume of in-process teammates, split panes need tmux/iTerm2, spawning teammates needs an interactive session (not `-p`), teammates inherit the lead's permission mode. Docs advise "Letting a team run unattended for too long increases the risk of wasted effort" and that teams use significantly more tokens.
- Fit for Dev Night (my reading): Dev Night's own model (Tower + independent sessions + files) is the "manual parallel sessions" pattern; agent teams are a poor fit for unattended auto-mode devlines and do not run in `-p`. Agent view / `claude agents --json` and the TaskCompleted hook are the parts to test.

### 10. GitHub merge queue (pattern, not a tool to install)
- Source: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue (read 2026-12-14)
- Does: PRs merge FIFO; each is tested on a temporary `merge_group` branch = latest base + PRs ahead of it; merges only if checks pass; a failing/conflicting PR is dropped and the rest rebuilt; group size and build concurrency tunable.
- Borrow (my reading): Tower can do the same locally with no GitHub: for each finished dn/<code> in order, make a throwaway branch from main + that branch, run the check suite, merge only if green, else mark "conflict/red" and rebuild the rest.

## Ranked mechanisms

| # | Mechanism | From | Value 0-5 | Effort | Verdict | Why |
|---|---|---|---|---|---|---|
| 1 | Pre-merge dry run: temp branch = main + devline, run tests, merge only if green; conflict pre-check (`git merge-tree`) before Tower tries | GitHub merge queue; worktrunk pre-merge hook | 5 | M | BORROW | Only Tower merges, so this is the highest-leverage safety net; pure git + Node, no deps (my reading) |
| 2 | Per-worktree status table: ahead/behind main, dirty, unpushed, last report time | worktrunk `wt list`; claude-squad | 4 | S | BORROW | Cheap, fits status band/board, shows stale or diverged devlines |
| 3 | Agent state feed Idle/Busy/Needs-input/Failed as JSON for scripts | Claude Code agent view `--json`; CCManager states | 4 | S | BORROW | Replaces guessing from logs; they already have a trace hook, feed the board/city |
| 4 | Quality-gate hook that rejects "done" until checks pass (exit 2 pushes feedback) | agent teams TaskCompleted/TeammateIdle; worktrunk hooks | 4 | S | BORROW | A `Stop`/completion hook that runs tests before a devline may write report.md; check exact hook names for plain sessions (not verified) |
| 5 | One-shot "notify me when session X idles" and idle-notice subscription | cross-session messaging `notify_when_idle` | 3 | S | WATCH | Tower learns of completions without polling; but only main conversation can subscribe and only to local interactive sessions; they already ping the phone |
| 6 | Per-hunk accept/reject review and inline comments sent back as a prompt | Nimbalyst; Vibe Kanban | 3 | L | WATCH | Good for Tower review, but heavy UI; a "review comments file" that a devline reads on respawn is the S version (my reading) |
| 7 | Session <-> files-touched linkage on the board/city | Nimbalyst | 3 | M | BORROW | They have the city and board; link devline to touched files from git diff --name-only |
| 8 | Cost/usage per devline | Claude Code docs note per-session quota use; no tool above has a meter I confirmed | 3 | M | WATCH | Not found in any candidate's page; would be built from Claude Code usage data (unverified) |
| 9 | `.worktreeinclude` copy of gitignored env files, base ref fresh vs head, stale-worktree sweep | Claude Code worktrees; CCManager | 3 | S | ADOPT (if not already used) | First-party, free; fixes missing .env in devline worktrees; sweeps leftovers |
| 10 | Crash-restore list of open sessions | CCManager; Claude Code `respawn` | 2 | S | BORROW | Resume overnight run after a reboot |
| 11 | Pause = free the worktree, branch stays | claude-squad | 1 | S | SKIP | AGPL, and little value unattended |
| 12 | Container-per-agent isolation | container-use | 2 | L | SKIP | Needs Docker-class tooling, project archived per README |
| 13 | Failing-test-first skill for bug tasks | Sculptor | 2 | S | BORROW | Write as a Dev Night prompt template, no code reuse needed |
| 14 | Agent teams (lead + teammates) in place of devlines | Anthropic | 1 | - | SKIP | Experimental, interactive-only, teammates inherit bypass mode, advised against unattended; Dev Night's file-based model fits better |

AGPL (claude-squad) = ideas only. Everything else here is MIT / Apache-2.0 / dual MIT-Apache, but nothing needs vendoring.

## Could not confirm
- LICENSE file text of every repo (used README statement + GitHub API spdx_id).
- Windows support of claude-squad, Vibe Kanban, container-use, CCManager (pages silent); Sculptor shows no Windows build.
- Release dates/versions (README digests showed empty release lists); only last-push dates from the API.
- Whether container-use is archived: README says yes, API says no.
- Whether worktrunk star count and agent-view limitations/Windows section (page digest cut off at 100000 of 142339 chars).
- Any candidate with a real cost/usage meter; none found.
- Exact hook name for "refuse completion until tests pass" in a plain (non-team) session; not read from the hooks page.
- Nothing was run on this machine; all claims are from pages as digested by the fetch tool.
