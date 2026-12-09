# Inventory MCP — scope (not built)

*Written 2026-12-09 in a cloud session, against `Inventory/` at the commit that adds this file. It follows the
repo-level MCP step: `.mcp.json` and the shared core `shared/mcp-stdio.js`. This is a scope, not a build pack:
the Planner MCP (`Planner/projects/varler-planner/docs/mcp/`) comes first. This server is the Planner's
**price-side partner**, so it is shaped to read what the Planner hands over.*

## 1. Why the Inventory is the cheap one

- The logic is already headless: `src/core/` is plain ES modules with no DOM. The only exceptions are
  `persistence.js` (`localStorage`, which the server does not need) and `qr.js` (a canvas, which the server leaves out).
- 201 assertions guard that logic (`npm test`, all green on 2026-12-09).
- The catalogue is one file in git (`data/vrg-inventory.json`, schema `vrg-inventory` 2.1.0).
- `core/plannerimport.js` already reads a `.vplan.json` (`PLAN_FORMAT = 'varler-planner'`) and turns it into
  requirements: counts per kind of device and metres per build type. That makes it the natural bridge from the
  Planner MCP to prices.

So the server is a thin table of tools over existing functions. No new logic is needed, and none should be added
here: a capability an agent needs that the app lacks goes into `src/core/` first, with its test.

## 2. Tools (first cut, all read-only)

| Tool | Args | Over | Returns |
|---|---|---|---|
| `inv_search` | `q`, `category?`, `vendor?`, `limit?` | `store.js` query (accent-insensitive `fold`) | rows: `vrg_id`, name, brand, unit, net price, vendor |
| `inv_item` | `vrg_id` | store + `pricing.js` | the item card: every vendor block, net / gross (`gross()`), discount (`discountPct()`), last price change |
| `inv_price_history` | `vrg_id`, `limit?` | `data/vrg-price-history.csv` | the price points, newest first |
| `inv_categories` | — | `categories.js` | the category tree with item counts |
| `inv_plan_requirements` | `plan` (path to a `.vplan.json`) | `plannerimport.parsePlan` / `extractDrawing` | requirements per kind (`DEVICE_RULES`, `BUILD_RULES`), **plus the unknown device types, reported and never dropped** (the module's own rule) |
| `inv_plan_estimate` | `plan`, `list?` | `plannerimport.autofillPlan` + `pricing.estimate` | a priced bill of materials, every line with the item that answered it, and the requirements left unanswered |

Resources: `inventory://summary` (counts, vendors, schema version, `generated` date).

## 3. Rules it inherits

- **Read-only.** No tool writes the catalogue (`vrg-id-registry.json` is append-only and edited by `tools/` only)
  or the user's data. User lists and projects live in the browser's `localStorage`, out of the server's reach.
  The server may read a userdata export (`userdata.js`, a versioned document) given as a path.
- **Paths.** `plan` and any userdata path go through the same allowlist the Planner MCP-3 defines (Planner
  `docs/mcp/DECISIONS.md` Q-14): never `*.pdf`, never `H:\` itself, never `Planner/home|apps|data`. Until that
  allowlist exists in a shared module, `inv_plan_*` takes only paths inside the repo or the OS temp folder.
- **Prices are partner prices.** `data/vrg-inventory.json` holds discounted net prices. The tools may show them to
  the session that asked; the server writes them nowhere else and sends them to no other service.
- **Module type.** The Inventory is ESM (`"type": "module"`) and `shared/mcp-stdio.js` is CommonJS. Load it with
  `createRequire(import.meta.url)`. The entry is `Inventory/tools/inventory-mcp.js`, and its line in the
  repo `.mcp.json` lands in the same change.

## 4. The joint with the Planner

The Planner MCP answers "what is in the plan" with `inspect_plan` and `query_devices`, and later the wiring
passes. The Inventory MCP answers "what does it cost". The seam is the `.vplan.json` file: the Planner MCP-3
`save_project` writes it, and `inv_plan_requirements` reads it. Two consequences:

1. When the Planner gains device types (the CLA-ADD-001 extras, the wiring passes' boxes and conduits), the
   Inventory's `DEVICE_RULES` / `BUILD_RULES` must learn them. Otherwise `inv_plan_requirements` reports them as
   unknown, which is honest but not useful. The spec for the server checks the practice apartment
   (`Planner/projects/varler-planner/tools/practice/Gyakorlo_lakas.vplan.json`) leaves no unknown type.
   **Measured 2026-12-09, `parsePlan` on the practice apartment:**

   | Plan | Unknown kinds |
   |---|---|
   | `Gyakorlo_lakas.vplan.json` | 2: `ep` ×7, `board` ×1 |
   | `Gyakorlo_lakas_villany.vplan.json` | 9 kinds: `ep` ×32, `board`, `meter`, `entry`, `mdb`, `ssc`, `fire`, `eph`, and the run build `falon` (4.5 m) |

   The Villany Stack's endpoints (`ep`) are now the Planner's main device kind, and the import does not know
   them. This is drift in the Inventory, independent of the MCP. Fixing it, with the endpoint code mapped to
   categories, is the first item of the Inventory MCP WP.
2. The third wiring pass (conduits and containers, `GO-ROUTE.md` §0.5) is where the real metres come from.
   When it has an export format, `BUILD_RULES` reads that export instead of the drawn path lengths.

## 5. Open questions (A recommended)

- **INV-MCP-Q1, the server's place:** **A** its own server `vrg-inventory` · B tools inside the Planner MCP ·
  C both: the Planner MCP calls the Inventory core for `estimate`.
- **INV-MCP-Q2, the userdata export as input:** **A** yes, read-only, by path · B not in the first cut.
- **INV-MCP-Q3, the price check (`npm run pricecheck`, network):** **A** not an MCP tool; it stays a command the
  user runs · B a tool that only reads the newest `price-check-*.json`.

## 6. Size and tests

About 200 lines in `tools/inventory-mcp.js` and one spec, `test/mcp.test.js`. The spec spawns the server and
calls every tool over the wire. It also checks the practice-apartment estimate line by line against
`autofillPlan` called in process. Its schemas reuse `shared/mcp-stdio.js` validation.
