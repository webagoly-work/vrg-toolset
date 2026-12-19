# vrg-daniella — Daniella stock lookup (private MCP server)

A local stdio MCP server for daniella.hu (electrical wholesaler): finds product pages by part number, reads stock,
delivery time and price, and checks whole material lists. Plain Node 18+, no dependencies; the protocol core is
`shared/mcp-stdio.js`. Every answer is compact JSON, never page HTML (a product ≈ 0.8-1.3 KB ≈ 200-320 tokens,
read from a ~860 KB page).

## Tools

- `daniella_search { query, limit? }` — part number, Daniella code or 2-3 words → `[{code, url, match}]`.
  Answers from a local index built from the daniella.hu sitemap (≈163k products); the query is never sent anywhere.
- `daniella_product { url | code | part, fresh?, shops? }` — name, `mpn`, EAN, maker/brand/series, gross price,
  `stock {central, delivery, status, meaning, days?, shops_total, shops_with_stock, overall, shops[]}`, docs
  (datasheets, manuals, certificates), `similar` codes. Cached for a day.
- `daniella_bom_check { text, alternatives?: none|list|check, max_lines? }` — "qty - name - (part)" lines → one row
  per line with a verdict (ok / short / shops_only / orderable / ask_staff / none / not_found / need_part_number /
  stock_unknown) and Daniella's similar products.

Stock wording: "N db, 24 óra" = central warehouse (`central`); "0 db, X munkanap" = orderable in X working days
(`orderable`); "Keresse kollégánkat!" = not orderable online (`ask_staff`); an empty stock list is retried once,
then reported as `unknown`.

## How it reads Daniella

- **Search:** `robots.txt` allows everything and names `https://daniella.hu/sitemap/siteindex.xml` (4 gz files,
  ~13 MB). Product URLs end in `-id-<code>`, where the code is a maker prefix + the part number
  (`scha9l15688` = Schneider A9L15688), so part numbers match exactly. The index is rebuilt after 7 days, or after
  1 day when a part number is not found.
- **Product page:** plain HTTPS is enough. The page is server-rendered (Nuxt 2); `window.__NUXT__` carries the
  stock of all 42 sites, the part number, price and documents. `lib/nuxt.js` reads it with a small literal parser
  (no eval, no vm); the rendered "N db. Központi raktár …" block is the cross-check and the fallback.
- **Politeness** (`lib/client.js`): daniella.hu only, https only, one request at a time, 1.2 s apart, robots.txt
  checked (cached 24 h), User-Agent `vrg-daniella-mcp/1.0 (private non-commercial stock lookup; one request at a
  time)` — no name, no e-mail. No cookies, no login, no basket, no ordering.

## Data (never in the repo)

`%LOCALAPPDATA%\vrg-daniella-mcp` (elsewhere `~/.cache/vrg-daniella-mcp`; `DANIELLA_MCP_DATA` overrides):
`index.tsv` (`# vrg-daniella-index 1 <builtAt> <count>`, then `code<TAB>slug`, ~13 MB) and `cache.json`
(`{format: "vrg-daniella-cache", version: 1, products, parts}`; products kept a day, dropped after a week; `parts`
maps part numbers to Daniella codes learnt from pages read before).

## Run, test

```bash
node --test tools/daniella-mcp/test/*.test.js        # offline: parsers, index, service, MCP (fixtures, fake fetch)
node tools/daniella-mcp/smoke.js                     # LIVE: the five test parts through the real server
node tools/daniella-mcp/smoke.js --data <tmpdir> --json out.json   # same, separate data folder, report as JSON
node tools/daniella-mcp/server.js --build-index      # fetch the sitemap once and exit
```

The fixtures (`test/fixtures/*.html.gz`, `sitemap-sample.xml`) were fetched on 2026-12-16; the tests pin the stock
numbers of that morning. When Daniella changes its page layout, fetch fresh pages and update `EXPECT` in
`test/parse.test.js`.

## The search page: VRG Alkatrész-kereső

```bash
node tools/daniella-mcp/web.js            # http://127.0.0.1:8141/   (--port <n> to change; Ctrl+C stops it)
```

One local page on **127.0.0.1 only** (requests with any other Host header get 421), in VRG's own look
(`shared/fekete`, skin *suit*, dark/light toggle). It is not a copy of daniella.hu: no Daniella logo, colours,
layout or text; it says the data comes from daniella.hu, and every row links out to the real product page.
`web.js` calls the same `lib/service.js` as the MCP server, so the page and the tools give the same answers and
share the same day cache.

- Search bar: results as you type (300 ms debounce), from the local index, with no request to Daniella. Each row:
  name (from the link until the page has been read), maker, part number, Daniella code, how it matched, link.
- Stock: the first 3 rows are read one after another when typing stops (the polite queue keeps 1.2 s between
  requests); the other rows have a *Készlet* button. Cached products show their stock at once, with how many
  minutes ago they were read. Central stock + delivery text, shops, "Készlet ismeretlen" when the retry rule says so.
- *Anyaglista ellenőrzése*: paste "qty - name - (part)" lines → the bom_check table with verdicts, Daniella's
  similar products, and candidates for lines without a part number.
- `?q=<text>` in the address runs a search at once (used for the screenshots).

Routes: `GET /`, `GET /fekete.css`, `GET /api/search?q=&limit=`, `GET /api/product?code=|url=|part=[&fresh=1]`,
`POST /api/bom {text, alternatives?, max_lines?}`. Tests: `test/web.test.js` (offline, on the fixtures).
Port 8141 is free in `launcher/vrg-menu.json`; the page is not in the START menu yet (see the report).

## Registration (not done here — Tower does it after the Founder's yes)

Project-wide, in the repo's `.mcp.json` (beside `vrg-stack` and `kodvaros`):

```json
"vrg-daniella": {
  "command": "node",
  "args": ["tools/daniella-mcp/server.js"]
}
```

Or for one user only, from the repo root:

```bash
claude mcp add vrg-daniella --scope user -- node "H:\VRG\Full\Planner_VRG_U100\tools\daniella-mcp\server.js"
```

The skill draft is `skills-draft/daniella/SKILL.md` (install: copy the folder to `~/.claude/skills/daniella/`).
