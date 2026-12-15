# Vault Futures · side note from the link review of 2026-12-14

*A side note to `data-vault/docs/research/2026-11-21_vault-futures/README.md` (research round 2). Written by Dev Night
devline Ember from [`../2026-12-14-1-independent.md`](../2026-12-14-1-independent.md). Staged here because the devline
may not write into the Data Vault. To file it: copy it next to that README as `E-sidenote-2026-12-14.md` and add a
line to its notes table.*

What the independent research of 2026-12-14 changes or adds, path by path:

| Path | Cell | What changed | Source |
|---|---|---|---|
| 6 · Search by meaning, AI on the device | `dv.path.semantic` | **Correction:** "ML Kit GenAI in the Kotlin host" does not cover Hungarian speech. ML Kit GenAI speech recognition lists no Hungarian (Basic or Advanced, read 2026-12-14). Offline Hungarian speech → Whisper-family models through sherpa-onnx (Apache-2.0, weights MIT). Gemini Nano runs only on S25/S26-class phones: an optional extra, never a core flow. For search, SQLite FTS5 with accent folding comes before embeddings. | T3 |
| 5 · Local-first sync without a server | `dv.path.sync` | **Addition:** the personal pages get their data through **doors**, not syncs. Android Health Connect for the body (watch, phone, scale); Home Assistant REST or MQTT for the house. Each door writes one append-only cell per day, which fits the per-device inbox. Rule borrowed from HPI: dumb exporter → local file → thin typed reader. | T4 |
| 3 · A host with a permission broker | `dv.path.broker` | **Addition:** the `needs` map gains two capabilities to name: `health.read` (Health Connect record types) and `home.read` (HA states). Both are high-privacy and deny-by-default. | T4 (my reading) |
| 4 · The request loop, screens as data | `dv.path.request-loop` | **Addition:** a sensor cell describes itself the way Home Assistant's MQTT discovery does (`unique_id`, `device`, `unit_of_measurement`, `device_class`). A screen can then be generated from the cell without per-sensor code. | T4 |
| 1 · The vault speaks to agents | `dv.path.agent-seam` | No change. Note: Claude Code now has `claude agents --json` (session states) and cross-session messaging on Windows. A Vault MCP server would be read by sessions that already coordinate this way. | T1 |
| 2 · Signed, mirrored, restorable | `dv.path.trust` | No change. **New risk to decide:** health and family data in a git repo, even a private one. Options: (A) keep health cells out of git, in a local encrypted store with only summaries in git; (B) encrypt those cells in git; (C) accept a private repo. | T4 (my reading) |

**Batch 2 (2026-12-15, the screenshots) adds:** Parakeet-TDT-0.6B-v3 (CC-BY-4.0) as a second Hungarian speech candidate beside Whisper for path 6 (LR-059); for path 4, PhoneBox's widget = small HTML + a JSON endpoint (LR-067), which is the shape a generated screen could take; for path 1, the "goldfish pass" (LR-060): a fresh agent that reads only the plan, never the conversation, as a check on any agent-written cell.

**Licence pattern seen across the personal tools:** the best of them (Gadgetbridge, Firefly III, Monica, OpenHaystack,
macless-haystack) are AGPL. The Vault takes their fields and ideas, runs Gadgetbridge as a separate app, and never
copies their code.
