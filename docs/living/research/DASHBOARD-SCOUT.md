# Dashboard scout: panels around a live terminal (Control window)

Date: 2026-12-15. Scout: Akecheta. Nothing was installed, cloned or run.

How to read this. Licence, last push and stars come from the GitHub API read on 2026-12-15 (the "pushed_at" date, so it can include non-code pushes). "What it does" lines come from the README or doc page I opened on the same date; the URL is in each row. Anything marked (my reading) is my inference. Anything marked (not opened) I did not verify. Copyleft projects (GPL, AGPL, EUPL, MPL for files) are read-only for us: ideas only, no code copied.

Value is 1-5 for us. Effort is S/M/L to borrow the idea or use the part.

The project index was not built (`vrg-ctx.js` said "No index yet"), so I did not check what the repo already knows beyond seeing that `docs/living/` holds SIDE-WINDOW.md, WORKPLAN.md, EFFECTS-RESEARCH.md and PHONE-STREAM.md. Compare this file with those before adopting anything.

---

## 1. Terminal-centred apps with panels or blocks

| Name | URL | Licence | Last push | What to borrow | Value | Effort | Verdict |
|---|---|---|---|---|---|---|---|
| Wave Terminal | https://github.com/wavetermdev/waveterm | Apache-2.0 | 2026-12-11 | Everything is a "block" with a `meta.view` type (term, web, sysinfo, preview...). Widgets are declared in one `widgets.json`. A `wsh` CLI lets the terminal open/close/read other blocks. Drag-drop tiling. Windows build exists (cross-platform, per the repo description). | 5 | M | ADOPT (idea; Apache-2.0 so code can also be read and adapted with notices) |
| Warp | https://github.com/warpdotdev/Warp | AGPL-3.0 (UI crates `warpui_core`, `warpui` MIT) | 2026-12-14 | Command "blocks", agent-management dashboard idea. Client is Rust and native, so no code reuse for an Electron app. | 2 | L | WATCH (read-only) |
| Tabby | https://github.com/eugeny/tabby | MIT | 2026-12-14 | Electron + xterm.js terminal with a plugin system. Proof that the same stack as ours works on Windows. (Plugin API not opened.) | 3 | M | BORROW (reading its xterm/node-pty wiring) |
| Hyper | https://github.com/vercel/hyper | MIT | 2026-11-04, **archived** | Electron + xterm.js + plugin hooks. Archived, so only a reference. | 1 | S | SKIP |
| WezTerm | https://github.com/wezterm/wezterm | MIT (checked LICENSE.md; the API shows "NOASSERTION" only because of bundled fonts under OFL) | 2026-12-13 | Lua config as the layout/event language; multiplexer with domains. Native Rust, not embeddable in Electron. | 2 | L | WATCH |
| Zellij | https://github.com/zellij-org/zellij | MIT | 2026-12-14 | Layouts as a declarative KDL file: `pane`, `split_direction`, `size="70%"`, `pane_template`, command panes, plugin panes (https://zellij.dev/documentation/creating-a-layout.html). Closest model for "one layout file, many panes". | 4 | S (idea only) | BORROW |
| tmux | https://github.com/tmux/tmux | ISC | 2026-12-14 | Scriptable pane/window model; every tmux "dashboard" is a shell script that splits panes. Nothing to reuse in a GUI. | 1 | S | SKIP |

Alternatives for the Wave role: Tabby (terminal plus plugins), Nimbalyst (agent workspace, section 3).

How panels talk to the terminal in these:
- Wave: a CLI (`wsh`) inside the shell sends commands to the app: `wsh edit`, `wsh view`, `wsh web open`, `wsh run`, `wsh getmeta`, `wsh ai` (https://docs.waveterm.dev/wsh, read 2026-12-15). The page does not say how the CLI reaches the app (RPC not confirmed).
- Zellij: panes are separate processes; plugin panes are plugins loaded by location (https://zellij.dev/documentation/creating-a-layout.html).
- Others: the panel and the terminal do not talk; they only share the window.

Wave's `widgets.json` (https://docs.waveterm.dev/customwidgets, read 2026-12-15): top-level object, unique name per widget; each has `icon`, `color`, `label`, `description`, `display:order`, `magnified`, and a required `blockdef.meta` holding `view` (`term`, `web`, `sysinfo`, preview not covered) plus view-specific keys (`cmd`, `url`, `sysinfo:type`, `graph:numpoints`...). Default widgets can be removed by setting the key to null. This is the best single example of a panel manifest for us.

---

## 2. Terminal and CLI dashboards (module model)

| Name | URL | Licence | Last push | What to borrow | Value | Effort | Verdict |
|---|---|---|---|---|---|---|---|
| wtfutil (WTF) | https://github.com/wtfutil/wtf | MPL-2.0 (file-level copyleft) | 2026-12-03 | Each module is switched on in `config.yml`; docs say modules are "added and configured by including their configuration values" there. I could not read the YAML keys (refresh, position) from the pages I opened. | 3 | S | BORROW (idea) |
| sampler | https://github.com/sqshq/sampler | GPL-3.0 | 2024-02-22 | Config = shell command + refresh rate + visual type (sparkline, gauge, etc.), per component. Stale for 2+ years. Read-only. | 2 | S | WATCH |
| btop | https://github.com/aristocratos/btop | Apache-2.0 | 2026-12-13 | Fixed boxes that can be toggled and reordered by a preset string. Native C++. | 2 | S | SKIP (look only) |
| Glances | https://github.com/nicolargo/glances | LGPL (API said NOASSERTION; not opened) | 2026-12-14 | Exposes the same stats over a REST/JSON API; a good model for "the data source is a service, the UI is a client". Python. | 2 | M | WATCH |
| k9s | https://github.com/derailed/k9s | Apache-2.0 | 2026-12-12 | Views are "resources" with column definitions and hotkeys in YAML; `:command` jump bar. Fits our "list of one-word commands". | 3 | S | BORROW (idea) |
| lazygit | https://github.com/jesseduffield/lazygit | MIT | 2026-12-13 | Fixed panel set with one focused panel and context-specific key hints in a footer. UX reference for Changes/diff. | 3 | S | BORROW (idea) |
| gotop | https://github.com/xxxserxxx/gotop | NOASSERTION (not opened) | 2026-05-07 | Nothing new beyond btop. | 1 | S | SKIP |
| termdash | https://github.com/mum4k/termdash | Apache-2.0 | 2026-12-14 | Go library: a container tree with `split` and percentage sizes, widgets inside leaf containers. Same shape as a layout tree we would serialize. | 2 | S | WATCH |
| Textual | https://github.com/Textualize/textual | MIT | 2026-12-14 | Layout in CSS, widgets as classes, reactive attributes that re-render. (my reading) The reactive model is the point to copy: a panel only declares what state it reads. | 3 | S | BORROW (idea) |

Pattern across them (my reading): a module is a name, a type, a data source (command, URL or API) and a refresh rate; the placement is separate (grid, columns, split tree).

---

## 3. Agent and Claude Code session GUIs and dashboards

| Name | URL | Licence | Last push | What it shows / how it gets state | Value | Effort | Verdict |
|---|---|---|---|---|---|---|---|
| Nimbalyst (was Crystal) | https://github.com/Nimbalyst/nimbalyst (old: stravu/crystal, MIT, last push 2026-02-26) | MIT (README says so; LICENSING.md not opened) | 2026-12-14 | Electron, TypeScript, pnpm, Node 24. Diff review with accept/reject per edit, Files linked to sessions, Kanban of sessions, editors (Markdown, Mermaid, Excalidraw, CSV, Monaco). Windows 10+ supported. Sessions run in isolated git worktrees. State store: README says plain markdown files in the repo; the mechanism for session state is not explained. | 5 | M | ADOPT (study, MIT, same stack as ours) |
| opcode (ex-Claudia) | https://github.com/winfunc/opcode | AGPL-3.0 | 2026-11-06 | Tauri 2 + Rust + React. Session browser over `~/.claude/projects/`, usage dashboard (cost/tokens by model, project, time), checkpoints with timeline, fork and diff viewer, CLAUDE.md editor with preview, MCP manager, background agents. Windows 10/11 build documented; no prebuilt releases at read time. Read-only for us. | 4 | n/a | WATCH (read-only; panel list is a useful checklist) |
| Vibe Kanban | https://github.com/BloopAI/vibe-kanban | Apache-2.0 | 2026-12-05 | Kanban, workspaces (branch + terminal + dev server), diff review with inline comments sent to the agent, preview browser with devtools/inspect/device emulation. **README says it is sunsetting.** Rust + Node. Windows not listed. | 3 | M | WATCH (panel ideas only; project is ending) |
| CloudCLI / claudecodeui | https://github.com/siteboon/claudecodeui | AGPL-3.0-or-later | 2026-12-10 | Web UI: shell terminal, file tree with editor, git panel (stage, commit, branch). Auto-discovers sessions from `~/.claude`. React + Vite + CodeMirror. Read-only for us. | 3 | n/a | WATCH |
| Emdash | https://github.com/generalaction/emdash | Apache-2.0 | 2026-12-13 | Desktop app running several coding agents in parallel (from the repo description only; README not opened). | 3 | M | WATCH |
| Paradev (repo superset-sh/superset renamed) | https://github.com/superset-sh/superset | MIT | 2026-12-15 | Described as an open-source alternative to Codex App and Conductor, orchestrating agents (description only; not opened). | 2 | M | WATCH |
| Conductor | (not opened) | Not confirmed (I believe closed source) | not checked | Mac multi-agent workspace app. Could not verify anything. | ? | ? | SKIP until confirmed |
| ccusage | https://github.com/ccusage/ccusage (moved from ryoppippi/ccusage) | MIT | 2026-12-15 | Usage reports from local Claude data. The README fetch returned only a file path, so what it reads and whether it has JSON output is not confirmed. | 3 | S | BORROW (as a check against our own token numbers) |
| agentapi (coder) | https://github.com/coder/agentapi | MIT | 2026-09-13, **archived** | HTTP API that drives an agent TUI by screen-scraping. Archived. | 1 | M | SKIP |

### How they get session state: the first-party options (the best sources for us)

These come from Claude Code's own docs, so they are the stable route. Read 2026-12-15.

- **Status line command** (https://code.claude.com/docs/en/statusline): Claude Code runs a command you configure and passes JSON on stdin. Fields include `session_id`, `transcript_path`, `cost.total_cost_usd`, `context_window.used_percentage`, `context_window.context_window_size`, `context_window.total_input_tokens` / `total_output_tokens`, and `rate_limits.five_hour` / `seven_day` (`used_percentage`, `resets_at`). The `rate_limits` block appears only for Pro/Max/Ultra subscribers and only after the first API response; each window may be absent. Updates are event-driven and debounced at 300 ms; an optional `refreshInterval` (minimum 1 s) re-runs it on a timer. So our shim can forward that JSON to the Control window for the token/usage and context panels. The `cost` figure is a client-side estimate at list price, not the bill.
- **Hooks** (https://code.claude.com/docs/en/hooks): 35 events listed (SessionStart, SessionEnd, UserPromptSubmit, Stop, PreToolUse, PostToolUse, SubagentStart/Stop, PermissionRequest, InstructionsLoaded, ConfigChange, CwdChanged, FileChanged, WorktreeCreate/Remove, PreCompact/PostCompact, Notification, ...). Payload has `session_id`, `transcript_path` (written asynchronously, may lag), `cwd`, `hook_event_name`, `permission_mode`, plus tool fields. Handlers can be `command`, `http`, `mcp_tool`, `prompt` or `agent`; configured in `~/.claude/settings.json`, `.claude/settings.json`, `.claude/settings.local.json`, plugin `hooks/hooks.json`, or skill/agent frontmatter. An `http` hook POSTs the event to a URL, which a local Control window could listen on. The page was long; I read only its first 100,000 of ~305,000 characters.
- **Transcript JSONL** at `transcript_path`: the tools above (opcode, claudecodeui) read the session folder under `~/.claude`; the README text only says they browse/discover it. I did not confirm the file format from those pages.

---

## 4. Building blocks for the Electron window

### 4a. Terminal

| Name | URL | Licence | Last push | What to borrow | Value | Effort | Verdict |
|---|---|---|---|---|---|---|---|
| xterm.js | https://github.com/xtermjs/xterm.js | MIT | 2026-12-07 | The terminal widget. Addons (not opened here) cover fit/webgl. Our black box. | 5 | S | ADOPT |
| node-pty | https://github.com/microsoft/node-pty | MIT (copyright Jeffrey, Imms, Microsoft; API said NOASSERTION) | 2026-12-11 | Windows uses ConPTY; README says Windows 10 build 18309 (1809) or later is required and winpty support is removed. Building needs Python, a C++ compiler, Windows SDK and Spectre-mitigated libs (the README mentions no prebuilt binaries; not confirmed either way). Electron 19+. We run Windows 10 Pro 19045, so ConPTY is fine. | 5 | M (native build step) | ADOPT |

Alternative if the native build hurts: let `claude` run in an external Windows Terminal and only mirror state (no embedded terminal). That loses the "terminal in the centre" goal. (my reading)

### 4b. Layout (framework-free preferred)

| Name | URL | Licence | Last push | What to borrow | Value | Effort | Verdict |
|---|---|---|---|---|---|---|---|
| dockview | https://github.com/dockview/dockview (was mathuo/dockview) | MIT for the main packages; `dockview-enterprise` is proprietary (README, read 2026-12-15). API showed NOASSERTION. Check each package's LICENCE.md. | 2026-12-14 | Core `dockview` package is vanilla TypeScript with zero dependencies (also React/Vue/Angular bindings). Tabs, grid, floating groups, popout windows, serialise/restore whole layout. Best match for "composed panels + saved layouts" without React. | 5 | M | ADOPT (pin the version; use only the MIT core) |
| golden-layout | https://github.com/golden-layout/golden-layout | MIT | 2026-09-12 | Framework-free, serialisable layouts, popouts. Older design. | 3 | M | WATCH (fallback) |
| FlexLayout | https://github.com/caplin/FlexLayout | MIT | 2026-11-18 | React only. Model-as-JSON is a good pattern. | 2 | M | SKIP (needs React) |
| react-mosaic | https://github.com/nomcopter/react-mosaic | NOASSERTION (Apache-2.0 I think; not verified) | 2026-09-28 | React only; binary-tree layout. | 1 | M | SKIP |
| allotment | https://github.com/johnwalley/allotment | MIT | 2026-12-14 | React split panes derived from VS Code. | 1 | S | SKIP (React) |
| Split.js | https://github.com/nathancahill/split | MIT | 2024-05-06 | Tiny splitter, no layout model. Fits our "resizable dividers with a toggle" rule only for simple splits. | 2 | S | WATCH |

Note for our rule on resizable dividers (user memory): dockview covers drag-resize for all splits.

### 4c. Embedding browsers and our own pages in Electron

Electron `WebContentsView` (https://www.electronjs.org/docs/latest/api/web-contents-view, read 2026-12-15): a main-process View that shows a WebContents. Create with `new WebContentsView({webPreferences})`, attach with `win.contentView.addChildView(view)` (the page's example uses `BaseWindow`), position with `setBounds({x,y,width,height})` relative to the parent. Cannot be used before the `ready` event. BrowserView is listed as deprecated. Each WebContents can sit in only one view at a time.

(my reading) Design consequence: a native view floats above the page's DOM and ignores CSS z-index, so a docking library will not place a WebContentsView by itself. Plan a small bridge: the panel in the dock reports its rectangle to the main process, which calls `setBounds`. Use WebContentsView only for panels that need isolation (our Browser panel, third-party pages). For our own simplified tools, an `<iframe>` or a plain in-page element is simpler. I did not test any of this.

### 4d. Panel/plugin manifest models

| Name | URL | Licence | Last push | What to borrow | Value | Effort | Verdict |
|---|---|---|---|---|---|---|---|
| VS Code contribution points | https://code.visualstudio.com/api/references/contribution-points | docs (editor is MIT) | n/a | A panel is declared as data: a container (`viewsContainers.panel` with id/title/icon), views inside it (`views.<containerId>` with id/name), and a `when` clause that decides visibility from named context keys. Webview views are filled by a provider registered in code. Matches "each view has its own set of available panels". | 5 | S | ADOPT (idea) |
| Home Assistant custom cards | https://contributors.home-assistant.io/frontend/custom-ui/card/ | Apache-2.0 (frontend repo) | 2026-12-14 | Minimal panel contract: a custom element; `setConfig(config)` called rarely with the YAML; `set hass(hass)` called often with new state; optional `getCardSize()` (1 = 50 px). The page did not mention `window.customCards`. Very small and framework-free. | 5 | S | ADOPT (idea) |
| Glance | https://github.com/glanceapp/glance | AGPL-3.0 | 2026-12-12 | `pages` -> `columns` (small = 300 px, full) -> `widgets` with `type`, `title`, `cache: 30m`. `custom-api` widget: URL + template + options. `$include` and `${ENV}` in config (https://raw.githubusercontent.com/glanceapp/glance/main/docs/configuration.md). Read-only for us. | 3 | S | BORROW (idea only) |
| Homepage | https://github.com/gethomepage/homepage | GPL-3.0 | 2026-12-15 | YAML service/widget dashboards (not opened). Read-only. | 2 | S | WATCH |
| Dashy | https://github.com/Lissy93/dashy | MIT | 2026-12-14 | YAML dashboard with status checks (description only; not opened). MIT, so code could be read freely. | 2 | S | WATCH |
| Grafana panel plugins | https://github.com/grafana/grafana | AGPL-3.0 | 2026-12-15 | The doc URL I tried returned 404, so panel props (data, options, width, height) are not confirmed here. (my reading, from general knowledge) a panel gets data, options and size as props and declares its options in a schema. Read-only. | 3 | S | WATCH |

Most useful combination (my reading): VS Code's declarative manifest with `when` for "which panels exist in which view", Home Assistant's two-call contract (`setConfig` once, `set state` often) for the panel itself, Wave's block meta for the saved per-panel config.

---

## 5. Windows Wi-Fi and Bluetooth status from Node (short note)

Not verified by running anything and not sourced from a page I opened (my reading, from general knowledge; test before trusting):
- Wi-Fi: `netsh wlan show interfaces` (state, SSID, signal %, radio type) and `netsh wlan show networks mode=bssid` from `child_process`. Output is localised, so parse by the line order or force the language; on a Hungarian Windows the labels will be Hungarian. Needs no install.
- Bluetooth: PowerShell `Get-PnpDevice -Class Bluetooth` lists adapters and paired devices with `Status`. Connected state and battery are not in that list; they need WinRT (`Windows.Devices.Bluetooth`) which PowerShell 5.1 can call only with extra plumbing. Treat "connected/battery" as a later step.
- Spawn PowerShell with `-NoProfile`, poll every 5-10 s, and cache, because each PowerShell start is slow (about a second or more). (my reading)

---

## Top 10 for the Control window (ranked)

1. **dockview (vanilla core, MIT)** for the canvas: tabs, floating groups, popout, saved layouts. One layout object per view (Session / Overview).
2. **xterm.js + node-pty (ConPTY)** for the real terminal in the centre. Needs the native build step on Windows.
3. **Claude Code status line JSON + hooks (first-party)** as the state feed: context, cost, rate limits, session id, transcript path, tool events. Stable and documented.
4. **Home Assistant card contract** (`setConfig` once, `set state` often) as our panel interface.
5. **VS Code `contributes.views` + `when`** as the panel manifest and the "which panels in which view" rule.
6. **Wave Terminal `widgets.json` and `wsh`**: block meta as saved config; a small CLI from inside the terminal that opens/closes panels. Apache-2.0.
7. **Nimbalyst** (Electron, MIT, Windows): study its diff, files and session-kanban panels and its worktree handling.
8. **Zellij KDL layouts**: a human-readable preset file for layouts ("session default", "overview") with templates.
9. **Electron WebContentsView** for the Browser panel and third-party pages, with a bounds bridge to the dock.
10. **opcode / claudecodeui as a panel checklist only** (usage dashboard, checkpoints/timeline, CLAUDE.md editor, git panel). AGPL, so ideas only.

---

## Architecture lessons

- **Panels are data first.** Wave (`widgets.json`), Zellij (KDL), Glance (YAML), VS Code (package.json) all declare a panel as a small record: type, label/icon, source, options. Code is looked up by `type`. (read in sources above)
- **Layout is separate from panels.** Zellij and Glance keep a tree or columns of references to panel types; Wave keeps layout in the app and the panel list in config. Keeping two files (what exists vs where it sits) is what lets one architecture serve both Session and Overview views. (my reading)
- **Visibility is a rule, not a list.** VS Code's `when` clause shows or hides a view from context keys. The overview-only versus session-only grouping can be a `scope` field plus an optional `when`. (my reading)
- **State flows one way, in small pushes.** Home Assistant cards get one config call and many state updates; Claude Code's status line is already debounced at 300 ms with an optional timer. A panel should never read files itself; the main process owns the feeds and pushes state. (my reading, built on both docs)
- **The terminal stays real.** In Wave, Tabby and Zellij the terminal is a genuine PTY and panels never sit between the user and it. Panels get at the session through side channels (hooks, status line, transcript file), not by parsing terminal output. coder/agentapi shows the opposite route (scraping the screen) and is archived.
- **A side channel from inside the terminal is cheap and valuable.** Wave's `wsh` lets a command in the shell open a panel. We could do the same through a tiny local HTTP endpoint that the Claude Code `http` hooks and a `vrg` command both call. (my reading)
- **Native views break the stacking model.** WebContentsView ignores DOM layering, so any browser panel needs the bounds bridge and a plan for hidden/floating states. (my reading, from the API page)
- **Cache and failure are per panel.** Glance gives every widget its own `cache`; missing data (like the `rate_limits` block that can be absent) must render as "no data", not as an error.

---

## Could not confirm

- wtfutil's actual YAML keys for refresh and position (the pages I opened did not show them).
- How Wave's `wsh` reaches the app (RPC or other), and the preview block's meta keys.
- How opcode and claudecodeui parse sessions (JSONL fields); neither README says.
- ccusage's inputs, outputs and Windows behaviour (README fetch returned only a path).
- Conductor: licence, platform, anything.
- Grafana panel plugin props (doc page 404); `window.customCards` in the HA docs.
- Licences marked NOASSERTION: react-mosaic, gotop, Glances (LGPL by my memory), and dockview's per-package licences (README says MIT except dockview-enterprise).
- Tabby's plugin API, and whether Tabby/Wave/Nimbalyst work well with Claude Code specifically (not tested).
- Emdash and Paradev: only repo descriptions read.
- Whether node-pty has prebuilt Windows binaries; the README does not say.
- Wi-Fi/Bluetooth commands in section 5 are from general knowledge, not from a source or a test.
- The 35-event hook list was read only from the first third of a very long page; later sections (e.g. exact `http` hook behaviour) not read.
- GitHub API calls hit the rate limit partway; renamed repos were followed by hand, and Electron's own repo licence was not queried (Electron is MIT by my memory).
