# The VRG terminal family

Seven desktop terminals, one look, one launcher. `types.json` (`vrg-terminal-types` v1) is the only list.

| Type | /color | Starts in | Claude | Access |
|---|---|---|---|---|
| **Master** | cyan | repo | as you start it (`vclaude`, `vremote`, ...) | **the only elevated one**; `C:\VRG-master\vrg-master.ps1` |
| Dev | green | a new worktree from `main` (`.claude/worktrees/<name>`, `wt/<name>`) | default mode | deny list |
| Job | orange | repo + the chosen `jobs\` folder (`--add-dir`) | Charlotte | deny list |
| Remote | purple | repo | Remote Control "VRG Remote" | deny list; asks before delete / push |
| Night | blue | repo | plan mode | deny list + no Edit/Write/commit/push/delete |
| Ops | red | repo, shell first (`vops`) | only on `vc` | deny list; asks before move / delete / robocopy |
| Personal | yellow | the Personal root | default mode | deny list + no edits under any VRG root |

**Access, by layers.** (1) Windows: only the Master shortcut has "Run as administrator"; `vrg-term.ps1` refuses an elevated
token, and Master's `vterm <type>` opens a type through Explorer, so it does not inherit the admin token. (2) Claude: every non-Master
session gets `--settings` with `denyAll` (no RunAs, registry, disk, scheduled-task or machine-env changes, no force push, no
push to main) plus the type's own `deny` / `ask`, and `disableBypassPermissionsMode`. Deny rules match the command as Claude
writes it; they are guard rails, not an OS sandbox. The real line is the Windows token.

**Looks.** `/color <type colour>` is the first input of each new session; `band.js` is the status line: a coloured
`■ VRG DEV · wt/name` band above your own status line (the claude-hud, run unchanged). After the band sits the living strip (`tools/living/strip.js`): this session's last 8 minutes as a fire, one 20 s column each, newest on the right, then the age of the last event and `+N` other live sessions; a cold right end means a stalled session. While a living-console recording plays (START C > V or C > T) every band shows the replay instead, marked `▶ x<speed> <clock>`, and goes back to its own session within 5 s of the player stopping. `VRG_LIVE_BAND=0` turns it off. Window title and banner carry the type.
Icons: `node launcher/terminals/make-icons.js` draws `icons/<type>.ico` and `icons/preview.png` (32x32 pixel art: one shared
frame, a per-type sign and accent). The Master's desktop shortcuts use a copy in `C:\VRG-master\icons`.

**Templates.** Each type has a Kokpit template (`p.term.<type>` in `PromptHarness/catalog.js`, the "Terminál-típusok" group of
the Sablonok menu); `vkokpit` in a typed terminal opens the Kokpit with it switched on (`#k=`).

**Shortcuts.** The desktop block's `Terminálok` group in `launcher/vrg-menu.json`; `launcher\desktop-shortcuts.cmd` makes them
(`"admin": true` sets the Run-as-administrator box). Test: `node --test launcher/test/terminals.test.js`;
`vrg-term.ps1 -Type <id> -DryRun` prints the folder, the Claude arguments and the settings without starting anything.
