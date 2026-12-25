# Hex Stack

HEX's own Stack: the map of the work in 21 layers, one graph. The Founder asked for it on 2026-12-22 as **an independent creation**.
It was copied from the VRG Stack (`Stack/`) that day and shares nothing with it since: no code, no folder, no history. It never
reads or writes `Stack/`'s data.

```powershell
& "C:\VRG-rescue\VRG\Full\tools\node\node.exe" Hex/stack/build.js
```

| What | Where |
|---|---|
| The graph, for MindSpace | `%APPDATA%\HexFields\stack\out\stack.json` (or `HEX_STACK_HOME`) |
| State of the build | `out\HEALTH.md` beside it |
| Its history | `data\` beside `out\`: an event log and a snapshot a day |

- **Private:** the graph holds the Founder's prompts and client job names, so its home must be outside the repo; the build refuses otherwise.
- **Sources are only read:** this checkout, its git history, `notes`, `jobs`, Claude's memory and session records. Session records come
  from Claude Code first; `_admin\recordings` fills in those it no longer has. The paths are in `config.js`, and nothing points at `H:`.
- **A build cannot refresh what is kept by hand:** dev lines (L), open work (T), features (F) and Solomon's review list (part of G).
  `kept` in `stack.json` and `HEALTH.md` say when each last changed.  For L, T and F that is the file's time on disk, so copy those notes with their times kept, or they will look fresh.

**Different from the VRG Stack:** paths follow the checkout and no longer name a drive; a worktree counts as the same repo; ideas come from
`Otletter/timeline/`; every tracked `.md` is in G, listed by Solomon or not; both memory folders are read. Left behind: the pages, search
index, agent packs, hooks, live updates and the MCP server. `schema/layers.js` still lists all layers.

Tests: `node --test "Hex/stack/test/*.test.js"` (made-up sources in a temporary folder).
