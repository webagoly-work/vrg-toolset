# Research 4 · Sources

## External (checked 2026-12-21)

| Fact used | Source |
|---|---|
| MCP Apps (SEP-1865) is an official MCP extension, status **Stable**, spec version 2026-01-26; UI resources via `ui://`, `text/html;profile=mcp-app`, sandboxed iframe, `visibility: ["app"]` tools | https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx |
| MCP Apps clients: Claude (web, desktop), ChatGPT, VS Code, Goose, Postman, MCPJam … | https://apps.extensions.modelcontextprotocol.io/api · https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps |
| Host support varies by extension | https://modelcontextprotocol.io/extensions/client-matrix |
| ChatGPT implements MCP Apps; `window.openai` only for extras | http://developers.openai.com/plugins/build/chatgpt-ui |
| Claude Code: MCP prompts become `/server:prompt` commands; MCP Apps UI resources are not listed as resources | https://code.claude.com/docs/en/mcp |
| Claude Code plugin distribution: folder/zip, own marketplace (`.claude-plugin/marketplace.json` in a git repo), Anthropic's directory; `claude plugin validate .` | https://code.claude.com/docs/en/plugins/publish · https://code.claude.com/docs/en/plugins/create-marketplace |
| `chrome.sidePanel`: Chrome 114+, MV3, per-site enabling, `open()` on user gesture (Chrome 116) | https://developer.chrome.com/docs/extensions/reference/api/sidePanel |
| Installer size Tauri ≈ 1.07 MB vs Electron 45 ≈ 115.6 MB; idle memory ≈ 142 vs 143 MB on Windows 11 (one benchmark, one laptop) | https://dawloom.com/blog/tauri-vs-electron-vs-wpf-benchmark |

Not verified here: usage shares of web chat vs IDE vs CLI. The surface order rests on reach and upkeep, not on a market survey.

## Internal (read for this research)

| What | Where |
|---|---|
| Kokpit | `PromptHarness/README.md`, `engine.js` / `catalog.js` headers, file sizes |
| Gear Up | commits `964ed180`, `7f8bc52f`, `96ed552c` (branch `wt/gearup`), `8222b46e` (branch `wt/technician-pack`); `PromptHarness/README.md` on `wt/gearup` |
| Előszűrő | `Prefilter/README.md` |
| Research 1 | `docs/promptbuilder/research-1/SETUP-ORDER.md` on `claude/bold-albattani-bc2d3d` |
| Research 2 | `docs/promptbuilder/research-2/BUILD-PLAN.md` on `claude/zen-wescoff-e2d63e` |
| Research 3 | `docs/promptbuilder/research-3/README.md`, `BUILD-PLAN.md` on `claude/stoic-sammet-1613be` |
| Vezérlőmező | `Vezerlomezo/README.md` |
| Driver | `tools/driver/README.md` |
| Terminal types | `launcher/terminals/README.md` |
| ModKit | `ModKit/README.md` |
| SessionWatch, Voice, Kapocs, Ötlettér, Kapu | their `README.md` / `CHARTER.md` heads |
| Asztal shell and its security cost | `Dashboard/SECURITY.md`, `Dashboard/shell/` |
| MCP core | `shared/mcp-stdio.js` header, `.mcp.json` |
