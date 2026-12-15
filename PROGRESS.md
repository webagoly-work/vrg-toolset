# PROGRESS — devline Pike (Asztal 2.0 night, fork P: the A2-3 spike)

**Done:** P0 read · P1 `session-default` preset · P2 Environment tile · P3 Changes + Files · P4 grey ground, borderless
tiles · P5 tests, Electron probe, screenshot. **Next:** nothing; the proper Session view is fork S.

**Contracts (for S):** preset id `session-default` in `Dashboard/config/sheets.json`; the Environment tile is the `empty`
pane with state `{ tile: 'env' }`; `VRGEnvTile.collect(window.vrg)` → `[{ id, hu, en, lines[] }]` (ids: worktree,
instructions, agents, mods, tools, outputs, memory); look scoped by `:has(.env-tile)` in `page/a2-session.css`.

**Gotchas:** fs root ids are `root:<id>` (`root:repo`), not `repo`. xterm paints its own background. In a pane opened by
profile (not through claudeterm), `VRG_CLAUDE_BIN` gives a bare Node prompt. `wp-58` fails on six catalog glyphs
(not from this line). `tools/` in the sheets doc: `config/presets.json` is the data feeds, not the sheet presets.
