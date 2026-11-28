# Munkamenet-figyelő (SessionWatch)

The running Claude Code sessions as cards. It is a standalone tool first: `node SessionWatch/serve.js` (port 8814, START O → F).
The VRG Asztal's Vezérlő shows the same cards as its section 3.

There is one card per session that wrote to its transcript in the last 15 minutes, plus any session running in one of the Asztal's
terminals. Each card is the size of 2 × 2 cells of the Asztal's 4 × 4 Lap, and is split in two:

- **Left: the spec list.** Model, effort, tokens so far, the estimated cost in HUF and USD, the price per million tokens, the
  economics (Ft per prompt, Ft per hour, cache hit rate), the environment (account, app, version, permission mode), the folder, the
  branch and worktree, the context fill (used / window, %) and what fills it.
  - Every row carries `data-field`. A later step will let you click a row to set it.
- **Right: the last 2–3 lines it wrote,** or the tool it is waiting on.
  - When a permission prompt is up, the right side shows the question and its buttons instead.

| File | What it is |
|---|---|
| `stats.js` | A transcript turned into the card's facts. It is incremental: only the appended bytes are read. Usage is counted once per API message. |
| `perm.js` | Finds the permission prompt (the question, then the numbered choices) on the end of a terminal's output. |
| `watch.js` | The scanner. It returns cards with no absolute path in them, and the answer that goes into the session's terminal. |
| `cards.js`, `cards.css` | The card renderer. Both the standalone page and the Vezérlő use it. |
| `prices.json` | `{ format: "vrg-session-prices", version: 1 }`: the API list prices and the USD → HUF rate. Edit `usdHuf` when the rate moves. |

## Limits

- **The cost is an estimate at API list prices.** A subscription is not billed per token.
- **The context composition is an estimate.** It counts characters / 4 per kind since the last compaction. The rest of the fill is
  "Rendszer + eszközök" (the system prompt and the tool definitions).
- **Effort comes from the account's `settings.json` (`effortLevel`).** The transcript does not record an effort that was changed
  inside the session.
- **Answering a permission prompt only works for a session running in a VRG Asztal terminal.**
  - The Asztal links its terminals to transcripts: a Vezérlő send starts with `--session-id`, a Munkamenetek resume with its own id.
  - A session in another program (the Claude app, a separate CLI) shows its pending tool, but the card cannot answer it.
- **The prompt reader is matched to the CLI's current layout:** a question ending in "?", then "1. …", "2. …" lines.

Tests: `node --test SessionWatch/test/watch.test.js`, and `Dashboard/test/wp-63.test.js` for the Asztal side.
