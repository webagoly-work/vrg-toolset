# Staged for the Data Vault

Dev Night devline Ember may write only inside its worktree, so what the Founder asked to go into the Data Vault waits
here. Tower or the Founder copies it into `data-vault` and then runs `node tools/harvest.js`, `node tools/catalogue.js`
and `node tools/check.js` there.

| File here | Goes to (in data-vault) | What it is |
|---|---|---|
| `seed-cells.json` | merge each object into `genome/seeds.json` → `cells` | The research paper as a cell: `research.link-review-2026-12`, linked to Vault Futures and its paths |
| `vault-futures-sidenote.md` | `docs/research/2026-11-21_vault-futures/E-sidenote-2026-12-14.md` + a line in that README's notes table | What the link review changes, path by path |
| `../2026-12-14-*.md`, `../INDEX.md`, `../notes/` | `docs/research/2026-12-14_link-review/` (copy as-is) | The research paper itself: one file per batch, the index, the scout notes |

The seed's `origin` points at the toolset path on `dn/ember`. After Tower merges, the path is the same on `main`.
