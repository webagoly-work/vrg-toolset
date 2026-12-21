# Research 4 · Form factors: does it need its own shell?

*An examination of the forms software takes on a person's machine, judged for this product. 2026-12-21.*

## 1. Step back: the kinds of software

How a piece of software reaches people decides more than its features do. It sets who can install it, what it can touch and what
it costs to keep alive. For a tool like this, the forms fall into four families:

| Family | Examples | Lives in | Touches |
|---|---|---|---|
| **Document-like** | a single HTML file, a hosted page, a PWA | a browser tab | only its own page; clipboard; files the user picks |
| **Guest in a host** | browser extension, IDE extension, MCP server / MCP App, Claude Code plugin, chat app | someone else's program, by its rules | what the host lends it: a side panel, a text box, hooks, the conversation |
| **Own process** | CLI / npm package, local server, background service | the OS, started by the user | files, processes, network: anything the user can do |
| **Own window** | Electron / Tauri app, desktop overlay | the OS desktop | everything a process can do, plus its own UI over other apps |

Three trends since 2024 change the balance for a prompt tool:

1. **The hosts opened up.** Claude Code has plugins (hooks, commands, skills, status line) and marketplaces that are plain git
   repos. MCP is supported by Claude, ChatGPT, VS Code, Cursor, Goose and others. Its **MCP Apps** extension (stable 2026-01-26)
   lets a server show interactive HTML inside the conversation, in Claude (web and desktop), ChatGPT, VS Code and Goose. MCP
   prompts show up as slash commands in Claude Code. A guest can now do what used to need an own window.
2. **Browsers became app platforms.** MV3 extensions have a persistent side panel (`chrome.sidePanel`, Chrome 114+), and a PWA
   installs, works offline and keeps its storage.
3. **Own windows got heavier to justify.** An Electron installer is about 115 MB. Code signing, auto-update, antivirus friction
   (the Avast trouble in CLAUDE.md is an example) and a security surface (the VRG Asztal's WP-35 pass found 89 IPC channels to
   fuzz) are a standing cost for a free tool with no support staff.

## 2. What this product needs from its form

From the overview, the product has three outputs (prompt text, session setup, guards) and one input (the user's rough request,
plus the context it leans on). The form has to answer these questions:

| # | Criterion | Why it matters here |
|---|---|---|
| K1 | **Reach**: who can get it, with what install friction | it is free; nobody will fight an installer for it |
| K2 | **Next to the text box**: can it sit where the user types? | the whole point is the moment before sending |
| K3 | **Delivers the prompt** without copy-paste | copy-paste is the tax every surface after the first must remove |
| K4 | **Enforces setup** (model, permissions, deny lists, folder) | "asked, not enforced" is the honest limit of text |
| K5 | **Sees context** (repo files, CLAUDE.md, git) for the Előszűrő and Körülírás | without it the read side has only the user's words |
| K6 | **Watches the session** (hooks per prompt and tool call, cost, state) | the Előszűrő hook, guards, SessionWatch |
| K7 | **Model-neutral**: works for Claude, ChatGPT, Gemini, local models | general use means not only Claude |
| K8 | **Offline and private by construction** | Tanult stores habits; it must never leave the machine |
| K9 | **Cost to build from what we have** | |
| K10 | **Cost to keep alive** (host changes, store reviews, signing, updates) | a free tool dies from upkeep, not from build cost |
| K11 | **Security surface** | anything that writes settings or starts processes is a target |
| K12 | **Composability**: can parts be taken one by one? | the brief: "connecting parts into their local or web setup" |

## 3. The nine candidates

Scores: ●●● strong, ●● partial, ● weak, ○ none.

| Form | K1 reach | K2 next to box | K3 delivers | K4 enforces | K5 context | K6 watches | K7 neutral | K8 private | K9 build | K10 upkeep | K11 surface | K12 parts |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **F1 Single-file page** | ●●● | ○ | ● clipboard | ○ | ● picked files | ○ | ●●● | ●●● | ●●● exists | ●●● | ●●● | ● |
| **F2 PWA (hosted, installable)** | ●●● | ○ | ● | ○ | ●● File System Access | ○ | ●●● | ●●● | ●●● | ●● hosting | ●●● | ● |
| **F3 Browser extension (side panel)** | ●● store | ●●● | ●●● writes into the box | ○ | ● page only | ● sees the chat page | ●●● | ●● | ●● | ● site DOMs change | ●● | ●● |
| **F4 MCP server + MCP App** | ●● | ●● inside the chat | ●● as a prompt / message | ○ | ●●● (local stdio) | ● only when called | ●●● many hosts | ●●● local | ●● | ●● spec moves | ●● | ●●● |
| **F5 Claude Code plugin** | ● CC users | ●● slash commands, hooks | ●●● the hook adds context | ●●● hooks, settings | ●●● | ●●● | ○ Claude only | ●●● | ●●● ModKit shape exists | ●● | ●● | ●●● |
| **F6 CLI / npm package** | ●● devs | ○ | ●● writes files, prints | ●●● writes `settings.json`, flags | ●●● | ● | ●●● | ●●● | ●●● | ●●● | ●● | ●●● |
| **F7 IDE extension (VS Code webview)** | ●● | ●●● beside Claude Code / Copilot chat | ●● | ●● workspace settings | ●●● | ●● | ●● | ●●● | ●● | ●● | ●● | ● |
| **F8 Desktop overlay (hotkey over any app)** | ● installer | ●●● any app | ●● paste / type into focus | ○ | ● | ○ | ●●● | ●●● | ● native input | ● per-OS, AV | ● keystroke injection | ● |
| **F9 Own app (Electron / Tauri)** | ● | ● own window | ●●● starts sessions itself | ●●● it launches them | ●●● | ●●● embedded terminal | ●● | ●●● | ● (the Asztal shows the size) | ● signing, updates | ● the largest | ● |

### Notes per form

**F1 · Single-file page.** Already proven by `build-gearup.js`: everything inlined, CSP with no network, opens from `file://`. Its
weak spot is storage. `file://` has a null origin, so saving fails silently, and the build uses a memory store. A download / load
workspace button, or IndexedDB in F2, solves it. This is the **reference surface**: if a feature does not work here, it is in the
wrong layer.

**F2 · PWA.** The same build, hosted for free on a static host, with a manifest and a service worker. It installs like an app,
works offline and keeps storage. In Chromium, the File System Access API lets it read a folder the user picks, which is enough for
a generic vocabulary provider (file names, headings, `CLAUDE.md`). It is the **default download** for people who want "a program".

**F3 · Browser extension.** This is the only form that meets people where most of them type, in claude.ai, ChatGPT and Gemini. The
side panel holds Gear Up or the board. A content script fills the site's text box and can watch the send button, so the Előszűrő
can judge the prompt as it is typed. Its cost is upkeep: every site's DOM changes without notice, so each site is a small adapter
with a selector test that runs on a schedule. A permission request for each site keeps the install prompt honest. It cannot enforce
anything, since a web chat's settings are the site's, so every control it shows is "asked".

**F4 · MCP server + MCP App.** This one form works in many hosts. Its tools are `analyze`, `dress`, `check`, `suggest_setup` and
`describe`. Its prompts (for example `/pb:review`, `/pb:fix`) become slash commands in Claude Code. Its UI resource (`ui://`) is the
board, rendered inline in Claude, ChatGPT and VS Code. Locally over stdio it sees the repo. Hosted remotely, it reaches claude.ai
users but then must not see private files. Its limit is timing: it acts *inside* a conversation that has already started, so it
shapes the next message, not the session's own settings. `shared/mcp-stdio.js` covers tools and resources. MCP Apps and prompts
are the trigger the Q-02 C decision named for moving to the official SDK.

**F5 · Claude Code plugin.** This is the **enforcement surface**. A `UserPromptSubmit` hook is the Előszűrő hook as it is today.
`PreToolUse` hooks are `vrg-guard` turned general ("write your rules once in `pb-guard`, enforce them as hooks"). Commands open the
board or apply a profile, and a skill teaches the model the dictionary. Distribution is a git repo with
`.claude-plugin/marketplace.json`. Its limit is that it serves only Claude Code. Codex CLI, Cursor and others have their own hook
systems, so this form gets one adapter per agent host if demand shows.

**F6 · CLI / npm package.** `npx promptbuilder` serves the board on localhost (as `serve.js` does now). It writes
`.claude/settings.json`, an `AGENTS.md` block or a launch command from a session profile, and runs the driver. It is the **glue**
the other surfaces call, and the form developers expect.

**F7 · IDE extension.** A webview beside the coding agent's chat. It is useful, but it serves the same people as F5 and F6, and
the MCP App already reaches VS Code. Defer it.

**F8 · Desktop overlay.** A hotkey summons Gear Up over any app, and the result is pasted into the focused text box. It is
universal but crude. It cannot read the target, so it has no context and no enforcement. It needs native input injection
per OS, which antivirus tools flag and macOS gates behind accessibility permissions. The VRG Asztal already has the HUD overlay and
voice overlay patterns, so it can serve as a private test bed. For the public tool, it is worth building only after F3 shows people
want the board *outside* the browser.

**F9 · Own app.** It wins on one thing only: it can **start the session itself**, with the dressed prompt, the enforced settings,
the folder and an embedded terminal, as the Vezérlőmező plans and the Asztal does with node-pty. That role is real, but it is a
launcher's role, not a prompt builder's, and F6 covers most of it with one command line. If it is ever built, use **Tauri**: about
a 1 MB installer against Electron's 115 MB, with about the same memory on Windows, because both use a Chromium engine
(WebView2). The Rust side stays tiny when the core is JS in the webview and only process spawning lives in Rust.

## 4. The shell question, answered

**No, not first, and maybe never for the public tool.** A shell is the right answer when a product must own the whole loop (start
the process, own the window, hold secrets, run in the background). This product's loop already belongs to a host: the chat site,
Claude Code or the IDE. What the product adds is the moment *before* the host acts. Guests do that best, and the hosts now offer
real guest slots (side panels, hooks, MCP Apps). An own shell would compete with those hosts for the user's attention.

The shell stays a VRG matter: the Asztal and the Vezérlőmező already are the Founder's shell, and they become one more host of the
same core.

## 5. Recommended combination

One core, then surfaces in order of **new reach per unit of upkeep**:

| Order | Surface | New people it reaches | Why at this point |
|---|---|---|---|
| 1 | **F1 + F2** page / PWA | everyone with a browser | nearly free (it exists); proves the core is host-free; the demo and the docs |
| 2 | **F5 + F6** Claude Code plugin + CLI | coding-agent users | the only *enforcing* surface; the Előszűrő hook and the guard are already plugin-shaped |
| 3 | **F4** MCP server + MCP App | users of Claude, ChatGPT and VS Code inside their chat | one build, many hosts; the board inline |
| 4 | **F3** browser extension | web-chat users, the largest group | the biggest reach, but the highest upkeep (site adapters), so it comes after the core has settled |
| 5 | F7 / F8 / F9 | only on measured demand | each serves people the first four already reach |

**By audience:**

| Person | What they install | What they get |
|---|---|---|
| Uses claude.ai / ChatGPT in a browser | the extension (or the PWA) | Gear Up beside the chat, the prompt written into the box, the read side on what they type |
| Uses Claude Code | the plugin (+ `npx` CLI) | the board, profiles written as settings, the Előszűrő per prompt, guards as hooks |
| Uses any MCP host | the MCP server | slash commands, the inline board, `analyze` / `dress` as tools |
| A team | a packs repo | their own catalog, vocabulary, rules and guards, loaded by every surface above |
| Builds their own tool | the core package | the engine, the prefilter and the formats, no UI |

## 6. Decision rules for later

- **Add a surface only when** it reaches people the existing ones do not, **and** its upkeep has an automatic check: a DOM selector
  test per site, a host-version smoke test, or a signed-build pipeline.
- **Move logic down, never up.** A surface that grows logic is a fork of the product.
- **Every control shows its strength in every surface**: enforced by the target, or asked in the text. This is Research 1's
  principle 3 and rule R6, and the product's main honesty rule.
