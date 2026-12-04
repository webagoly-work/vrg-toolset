# ModKit — Claude Code mods for the VRG work

Mods are plugins that change Claude Code itself: hooks on tool calls, prompts and the screen (`on(event, matcher?, ($, e, next) => …)`).
Each folder here is one mod: `.claude-plugin/plugin.json`, `hooks/hooks.json`, the hooks module, its tests.

| Mod | What it does |
|---|---|
| `vrg-guard` | The rules of `CLAUDE.md` as hooks, so they hold without Claude remembering them (table below). |
| `vrg-band` | One row above the prompt: `Planner_VRG_U100 · main · ↑2 nem pusholt · 5 változás · GO MOBILE`. **Red** in a bare backup repo, **amber ▲ MÁSOLAT** in a VRG checkout that is not the work root (a worktree is fine), `nincs repo` outside git. ↻ refreshes; it also refreshes at start, after each turn and after a shell command that ran git. |
| `vrg-link` | The session's line to the Vezérlőmező board (`127.0.0.1:8820`): reports start, prompts, turns and tool calls; submits a launch ticket's prompt once; the board's andon (stop) aborts the running turn. See `vrg-link/README.md`. |

### vrg-guard's rules

| Does | When | From CLAUDE.md |
|---|---|---|
| refuses | a BOM-less `.ps1` would gain non-ASCII text (accents already there, e.g. in a comment, don't block other edits) | `vrg-ui.ps1` must stay ASCII; PS 5.1 misreads accents |
| refuses | a write adds `H:\Dev-VRG`, `H:\cwebuser`, `H:\_desktop\Git` or `Planner\apps\` (not in `.md` or `.gitignore`; old mentions are left alone) | "Older paths … do not write them into new files" |
| refuses | a `cd` / `pushd` / `Set-Location` into `H:\VRG\Backup\code` (both `H:\` and Git Bash `/h/` spellings); `git -C <repo>.git …` stays allowed | the backup remote is "a bare repo, not a workspace" |
| refuses | a `git commit` that would carry a secret-looking name, a token / private key in the text, or a file over 5 MB (`git add -A` / `commit -a` in the same command are counted in) | the lists of `launcher/vrg-git.ps1` |
| fixes | a `.cmd` / `.bat` written with LF: rewritten with CRLF after the write, and Claude is told | "Batch files must be written with CRLF" |
| runs | `tools/check-start.js` after `launcher/vrg-menu.json` changes, `tools/check-catalog.js` after `vrg-catalog.json`; the output goes to Claude, the verdict to the status line | "update vrg-menu.json in the same change and run check-start" |
| warns | a move / rename of a folder that holds the session's own directory | "never cd the Bash tool into a folder that is about to move" |
| refuses | a Write / Edit / NotebookEdit outside the launch pack's writable folders, and a shell command matching its deny patterns, when the session was started with a fence (`VRG_FENCE`, written by the Vezérlőmező's launch; TEMP stays writable; an unreadable fence file refuses writes) | the pack's Kerítés (Vezérlőmező P8) |

**Blocks.** Each row above is a block with a stable id (`blocks.json`, `vrg-modkit-blocks` v1): `ps1-ascii`, `dead-paths`,
`backup-cd` 🔒, `commit-secrets` 🔒, `crlf`, `registry-checks`, `move-warn`, `fence` 🔒. The option `off` (a comma list) switches
unlocked blocks off; the locked ones ignore it. A launch pack or a profile sets it (`mods.off` / `off`), the Vezérlőmező passes it
as `pluginConfigs["<mod>"].options.off`. Since Vezérlőmező P9 every mod has blocks:

| Mod | Blocks (🔒 = locked) |
|---|---|
| `vrg-guard` | 🔒 `backup-cd`, 🔒 `commit-secrets`, 🔒 `fence`, `ps1-ascii`, `dead-paths`, `crlf`, `registry-checks`, `move-warn` |
| `vrg-band` | 🔒 `backup-alarm`, 🔒 `copy-alarm`, `git-counts` (the two git calls per refresh), `go-line` |
| `vrg-link` | 🔒 `sensor`, 🔒 `ticket`, 🔒 `andon`, `prompt-text` (the prompt's first 160 characters to the board), `tools`, `stack` |

`Vezerlomezo/test/p9.test.js` keeps each mod's `blocks.json` naming the same ids and locks as its hooks (`BLOCK_IDS`, `LOCKED`).

The repo rules act only inside a VRG checkout (a folder with `launcher/vrg-menu.json`); the backup rule acts everywhere. If a check
itself throws, the call goes on unchecked and a toast says so: a bug in the guard never stops the work.

Settings (Claude Code's config menu, or `pluginConfigs` in settings): `vrg-guard.backupRoot`, `vrg-guard.registryChecks`, `vrg-guard.off`,
`vrg-band.workRoot`, `vrg-band.backupRoot`, `vrg-band.off`, `vrg-link.boardUrl`, `vrg-link.off`.

## Install on H: (once)

The repo root holds a marketplace (`.claude-plugin/marketplace.json`, name `vrg`) whose entries point into this folder, so Claude
Code reads the mods **from the working copy itself**: edit, then `/reload-plugins`, no reinstall.

```
claude plugin marketplace add H:\VRG\Full\Planner_VRG_U100
claude plugin install vrg-guard@vrg
claude plugin install vrg-band@vrg
```

For one session only, without installing: `claude --plugin-dir ModKit\vrg-guard --plugin-dir ModKit\vrg-band`.

## Check and test (any machine with `claude`)

```
claude plugin validate ModKit/vrg-guard     # what the engine would refuse
claude plugin test ModKit/vrg-guard         # test/*.test.ts against the engine itself
claude plugin validate ModKit/vrg-band
claude plugin test ModKit/vrg-band
```

The API is early access: the types the engine writes into `<mod>/.claude-plugin/types/` on load are the authority for the running
build (that folder is gitignored by the engine). The tests use POSIX paths: on Linux the engine reads `H:/…` as a relative path.

## Next

Step 2 adds `/go`, `/handoff`, `/archive`. Step 3, the builder, started in Vezérlőmező P8 as blocks without code generation:
`profiles/` + each mod's `blocks.json`, picked in the Modok station; every mod has blocks since P9.
