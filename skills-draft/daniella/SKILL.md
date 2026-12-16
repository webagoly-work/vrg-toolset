---
name: daniella
description: Check stock, delivery time and price of electrical parts at Daniella (daniella.hu, the wholesaler) through the private vrg-daniella MCP tools. Use when the user asks whether a part is in stock at Daniella, wants a Daniella link or product page, asks "van a Daniellán", "készlet", "raktáron", "mennyi idő alatt jön", or hands over a material list (anyaglista, BOM) to check at Daniella. Not for other wholesalers.
---

# Daniella stock lookup

daniella.hu's own search box finds nothing, not even by part number. Do not use it, and do not fetch Daniella pages
with a web tool: one page is ~880 KB, and a research agent once spent 206k tokens and 2 h 20 min on 12 items that
way. The `vrg-daniella` MCP server reads the pages for you and answers in compact JSON (a product is about 300 tokens).

## The three tools

| Tool | Give it | You get |
|---|---|---|
| `daniella_search` | `query`: a manufacturer part number (best: `A9L15688`, `069715L`) or 2-3 plain words | `[{code, url, match}]`; `match: "code"` = exact part number |
| `daniella_product` | exactly one of `url`, `code` (Daniella code, e.g. `SCHA9L15688`) or `part` | name, `mpn`, EAN, gross price, `stock` (central, delivery, status, shops_total, top shops), docs, `similar` |
| `daniella_bom_check` | `text`: one line per item, `quantity - name - (part number)` | one row per line with a `verdict`, plus Daniella's own similar products |

Search runs on a local index built from the daniella.hu sitemap: the query never leaves the machine. The first
call of a fresh install builds the index (about 10 s). Product answers are cached for a day; pass `fresh: true`
only when the user needs the stock of this minute.

## Reading the stock

| On the page | `stock.status` | Means |
|---|---|---|
| "N db, 24 óra" | `central` | N pieces in the central warehouse (Nagytarcsa), delivery in 24 hours |
| "0 db, X munkanap" | `orderable` (`days: X`) | not in stock, orderable, arrives in X working days |
| "Keresse kollégánkat!" | `ask_staff` | not orderable online; a Daniella colleague has to be asked |
| 0 db, no time given | `none` | not in stock and no delivery time |
| no stock list | `unknown` | the page showed no stock twice: say "stock unknown", never guess |

`shops_total` and `shops` are units in Daniella's shops, not in the central warehouse: they can be picked up or
transferred, so report them separately ("0 a központban, 13 boltokban"). `overall` is Daniella's own total and may
include warehouses that are not listed; quote it only together with the central and shop numbers.

`bom_check` verdicts: `ok` (central ≥ quantity), `short` (some in central), `shops_only`, `orderable`, `ask_staff`,
`none`, `not_found`, `need_part_number` (the line had no part number: it gets candidates, not a guess),
`stock_unknown`.

## Step limit

- Per item: at most **2 searches + 1 product read**. If the part number is not found, try once without spaces and
  dashes or with 2-3 words, then report "not on Daniella" with the closest candidates.
- A list of more than 3 items goes to `daniella_bom_check` in one call, not item by item. It reads at most 60 pages;
  use `alternatives: "check"` only when the user wants the alternatives' stock too (2 extra reads per short line).
- Never start an open-ended research agent for Daniella lookups.

## Privacy

Queries carry part numbers and product words only: never a client's name, address, job name or anything from a
quote. (Search stays local anyway, but keep the habit for every tool.) The server only reads public product pages:
no login, no account, no ordering, no basket.

## Showing a page to the Founder

When the user wants to see a product page, open the `url` from the answer in Opera GX:

```
& "H:\VRG\Full\programs\opera-gx\opera.exe" "<url>"
```

(START → Programs → Opera GX is the same program.) Give the link in the reply as well.

## Reporting

A short table per item: part number, name, central stock + delivery, shops, verdict, link. Say when the numbers
were read (`checked`, or `cached_min` minutes ago): stock at Daniella changes within a day.
