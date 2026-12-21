# PromptBuilder Research 1 — Sources

*Web research was bounded: three search rounds on 2026-12-21 (Parallel Search), no fetch agents. Repo sources were read in the worktree `claude/bold-albattani-bc2d3d` at `14afa95e`.*

## Web

| Key | Source | Used for |
|---|---|---|
| cc-hooks | [Claude Code Docs — Hooks reference](https://code.claude.com/docs/en/hooks) | Agent team / teammates, Worktree, Working directory / folder, Blocks, Hooks |
| cc-glossary | [Claude Code Docs — Glossary](https://code.claude.com/docs/en/glossary) | Permission rules, Data fence, CLAUDE.md / AGENTS.md, Rules files, Memory, Hooks, Turn, Agentic loop, Harness / prompt harness |
| cc-settings | [Claude Code Docs — Settings files and precedence](https://code.claude.com/docs/en/settings) | Environment, Managed settings / policy, Settings layers / precedence, Folder trust |
| cc-perm | [Claude Code Docs — Choose a permission mode](https://code.claude.com/docs/en/permission-modes) | Permissions, Permission mode, Auto mode, Plan mode, Protected paths |
| cc-subagents | [Claude Code Docs — Create custom subagents](https://code.claude.com/docs/en/subagents) | Agent, Subagent, Tools |
| cc-cli | [Claude Code Docs — CLI reference](https://code.claude.com/docs/en/cli-reference) | Advisor model, Fork, Additional directories, System prompt, Tools, Budget, Headless / print mode, Resume / continue |
| cc-model | [Claude Code Docs — Model configuration (effort levels)](https://code.claude.com/docs/en/model-config) | Model, Effort level / thinking depth, Thinking triggers |
| cc-sandbox | [Claude Code Docs — Bash sandboxing reference](https://code.claude.com/docs/en/sandbox-reference) | Sandbox |
| cc-ctxwin | [Claude Code Docs — Explore the context window](https://code.claude.com/docs/en/context-window) | Context, Compaction, Git status snapshot |
| cc-claudedir | [Claude Code Docs — Explore the .claude directory](https://code.claude.com/docs/en/claude-directory) | Instructions, MCP servers, Plugins, Skills, Slash commands, Workflows |
| cc-steer | [Claude blog — Steering Claude Code: CLAUDE.md, skills, hooks, subagents (2026-06-18)](https://claude.com/blog/steering-claude-code-skills-hooks-rules-subagents-and-more) | Subagent, Instructions, System prompt, CLAUDE.md / AGENTS.md, Output style, Skills |
| cc-how | [Claude Code Docs — How Claude Code works](https://code.claude.com/docs/en/how-claude-code-works) | background |
| cc-managed | [Claude Code Docs — Deploy managed settings](https://code.claude.com/docs/en/managed-settings) | background |
| anth-ctx | [Anthropic Engineering — Effective context engineering for AI agents (2025-09-29)](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) | Goal, Context, Context engineering, Memory, Compaction |
| codex-sec | [OpenAI Codex — Agent approvals & security (sandbox mode, approval policy)](https://developers.openai.com/codex/agent-approvals-security) | Sandbox, Permission mode |
| codex-cfg | [OpenAI Codex — Configuration reference](https://developers.openai.com/codex/config-reference) | background |
| cursor-rules | [Cursor Docs — Rules (Always / Intelligently / Specific files / Manually)](http://cursor.com/docs/rules) | Rules files |
| cursor-modes | [Cursor Docs — Run Modes (Auto-review, Allowlist, Run Everything)](https://cursor.com/docs/agent/security/run-modes) | Permission mode |
| harness-aie | [The AI Engineering — What is an agent harness? (2026-12-09)](https://theaiengineering.com/articles/agent-harness) | Harness / prompt harness |
| harness-vsc | [VS Code Docs — Understand agent harnesses](http://code.visualstudio.com/docs/agents/concepts/agent-harnesses) | Agentic loop, Harness / prompt harness |
| harness-arize | [Arize — What is an agent harness? (2026-04)](https://arize.com/blog/what-is-an-agent-harness) | Harness / prompt harness |
| harness-or | [OpenRouter — What is an agent harness? (2026-12-01)](https://openrouter.ai/blog/what-is-an-agent-harness) | background |
| instr-conv | [Ailerondaily glossary — Instrumental convergence (Omohundro 2008, Bostrom 2012/2014)](https://ailerondaily.com/glossary/instrumental-convergence/) | Goal, Instrumental goal, Utility function |

## Repo and local

| Key | Source | Used for |
|---|---|---|
| repo-catalog | Repo — PromptHarness/catalog.js (Kokpit switches and presets) — `PromptHarness/catalog.js` | Task type / intent, Constraints / hard rules, Guidelines, Role / persona, Independent reviewer / red team, Permissions, Approval / ask-first, Stops, Client data / privacy, Context start, Context economy, Web access, Parallelism, Background work, Method, Verification, Output form, Language, Changes, Commit, Delete / irreversible actions, Preset / template, Switch, Instruction strength, Anti-sycophancy |
| repo-readme | Repo — PromptHarness/README.md (Kokpit board, Útvonal, targets, sequence) — `PromptHarness/README.md` | Target surface, Attachments, Thread, Prompt sequence, Conflicts, Placement, Custom line |
| repo-env | Repo — PromptHarness/env.js (hooks, permission mode, accounts from settings) — `PromptHarness/env.js` | Working directory / folder, Settings layers / precedence, Account / usage window |
| repo-szotar | Repo — PromptHarness/szotar/szotar.json (105 prompt words, families, strengths) — `PromptHarness/szotar/szotar.json` | Success criteria / definition of done, Scope, Commander's intent, Source of truth, Report, Powerword, Brevity codes |
| repo-prefilter | Repo — Prefilter/README.md (Előszűrő verdict, intent, model, dressing) — `Prefilter/README.md` | Task type / intent, Context start, Prefilter verdict |
| repo-mlc | Repo — docs/control/MULTI-LEVEL-CONTROL.md (levels L0–L5) — `docs/control/MULTI-LEVEL-CONTROL.md` | Work point, Session, Driver run, Programme |
| repo-vm | Repo — docs/control/VEZERLOMEZO.md (launch pack, fence, mods, flight rules, VM-01…38) — `docs/control/VEZERLOMEZO.md` | Work point, Environment, Fence, Containment, Work point file, Andon, Blocks, Flight rules, Mods, Status line / band, Model, Budget, Account / usage window, Devline / work line, Launch pack, Pull request / merge, Cost and telemetry, Run record and verdict, Evals / measured packs, Divergence signals and refusals, Notifications |
| repo-terminals | Repo — launcher/terminals/types.json (seven terminal types) — `launcher/terminals/types.json` | Operating role, Agent, Worktree, Permission rules, Remote control / phone session |
| repo-driver | Repo — tools/driver/README.md (driver protocol, spec, fence) — `tools/driver/README.md` | Operating role, Fence, Stops, Sentinel / done marker, Deadline / timebox, Headless / print mode, Driver run |
| repo-council | Repo — docs/council/03_COUNCIL-CHARTER.md (budget classes G0–G3, tiers) — `docs/council/03_COUNCIL-CHARTER.md` | Agent tier, Agent team / teammates, Budget class |
| repo-devnight | Skills — dev-night / torony (Tower, devlines, worktree per line) — `~/.claude skills dev-night, torony` | Orchestrator, Devline / work line |
| repo-claudemd | Repo — CLAUDE.md (work root, backup, codephrases, hand-over rule) — `CLAUDE.md` | Machine / host, Work root, Repo, Branch, Local vs cloud session, Secrets, Retrieval / knowledge graph, MCP servers, Status line / band, Handoff, Codephrase, Artifact / published page, Push, Dependencies / install, Backup copy guard |

## Notes on the web sources

- Claude Code docs were read as of the search date; they describe Claude Code v2.1.3xx (hook events such as `PreModelSwitch`, `PostToolBatch`, `WorktreeCreate`; permission modes default/Manual, acceptEdits, plan, auto, dontAsk, bypassPermissions; effort levels low…max and `ultracode`).
- Codex and Cursor are cited only for vocabulary (approval policy vs sandbox mode; rule types; run modes). Nothing here configures them.
- "Instrumental goal" and "utility function" come from AI alignment writing (Omohundro 2008, Bostrom 2012/2014), cited through a glossary page; they are lenses, not settings.
- "Agent harness" definitions agree across Anthropic, VS Code, OpenRouter, Arize and The AI Engineering: model + loop + tools + context management + permissions + hooks + session state.
