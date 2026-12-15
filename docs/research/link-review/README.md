# Link review: outside ideas, sorted by what they touch

Started on Dev Night 2026-12-13 by devline Ember. This is research for later effect: it looks at outside software,
techniques and products early and broadly, and records for each one what it could give the VRG toolset (Work) or the
Data Vault and personal projects (Personal). Each item is checked at its source (licence, activity, platform) and
rated: value 0-5, effort S/M/L, and a verdict (ADOPT / BORROW / WATCH / SKIP). GPL/AGPL means ideas only.

## Asking from another session

Every item has a stable id (`LR-001` …) and tags for the products and lines it touches. Any session can ask what in
this research relates to its work:

```bash
node docs/research/link-review/find.js planner           # everything that touches the Planner, ADOPT/BORROW first
node docs/research/link-review/find.js --top 5 dev-night # the five best for Dev Night
node docs/research/link-review/find.js dxf               # free words: every word must match
node docs/research/link-review/find.js --tags            # the tags, with counts
node docs/research/link-review/find.js --json mobile     # machine-readable
```

Tags (fixed list): `planner` `inventory` `money-path` `calculators` `mobile` `sketcher` `console` `start` `asztal`
`browser` `kodvaros` `stack` `dev-night` `agents` `bridge-esp` `network` `kapu` `data-vault` `personal` `nooro` `lab`
`mapping` `terminal` `local-ai` `voice`.

Then read the batch file the item names. Its sources are in `notes/<batch>/`.

## Files

| File | What |
|---|---|
| `INDEX.json` | **The single source** (`{ "format": "vrg-link-review", "version": 1 }`): batches and items with id, url, tags, value, effort, verdict, note, batch file and screenshot names |
| `INDEX.md` | Generated from it (`node find.js --md`): the by-product table and every item |
| `find.js` | The lookup, `--md` and `--check` (schema, tags, ids, files; exit 1 on error) |
| `2026-12-14-1-independent.md` | Batch 1: independent research on four topics |
| `2026-12-15-2-screenshots.md` | Batch 2: the Founder's phone screenshots of 2026-12-09 to 2026-12-14 |
| `notes/` | The scouts' full notes per batch, with every source and date |
| `vault/` | Staged for the Data Vault: a seed cell and a side note to Vault Futures |

To add an item: add it to `INDEX.json` with the next id, then run `node find.js --check` and `node find.js --md`.
