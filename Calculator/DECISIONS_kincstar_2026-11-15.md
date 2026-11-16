# Kincstár — decisions (2026-11-15)

The unified Calculator: a growing source of truth (the Kincstár) plus generators that make fresh tools from it.
Discussed in the `unified-calculator-design` session; nothing built yet. A = the answer given.

## Shape (agreed)

- **The Kincstár is the base, the source of truth.** Raw numbers, metrics and calculation principles, primarily from
  our own work, growing over time: items, norms and factors, our price books, market prices and the major actors,
  regional (county) labour and material prices, upstream material and commodity prices, grid operators' fees, other
  service providers, our own job history. Passive by nature, with its own tools to maintain, research and develop it.
- **Generators are the active side.** A **Recept** (recipe) plus a Kincstár snapshot produces a tool; the tool is
  disposable and regenerated, never kept as a dead copy. Results of a job flow back into the Kincstár as observations.
  - **Kalkulátor Műhely** — composes a custom calculator from simple settings.
  - **Kit Műhely** — composes a Workflow Kit from modules (sources, mainline steps, side lines and checks between
    steps, output format and document type, design, legal, analytics). A Kit is a manifest; it is regenerated, never
    edited, so it cannot drift.
- **One engine, two faces.** The Calculator's engine is also the Kit's price engine (Kit G2: L-22 catalogue, L-23
  generic engine, L-24 slots).
- **Pricing basis:** unit prices on the surface, norm-hours (and the faktorkönyvtár primitive classes) beneath.
- **Every number is an observation:** value · unit · date · source · region · confidence · visibility tier
  (`public` · `internal` · `confidential`). Append, never overwrite: the history is the financial graph.
- **Layouts:** phone and desk weighted equally — two shells over one state.
- **Golden references:** LED 250 000 Ft, panel labour ≈ 1 499 200 Ft, panel material ≈ 417 000 Ft, one Általános job,
  NV4 through the Kit — the unified tools must reproduce them.

## Decisions

- **KC-1 Names.** → **A**: Kincstár (vault) · Észlelés (observation) · Műhely (generator: Kalkulátor Műhely, Kit Műhely)
  · Recept (recipe) · Kalkulátor / Kit (generated tools) · Kit Gyár line + Esetlap keep their current meaning.
- **KC-2 Inventory.** → **A**: the Kincstár *references* Inventory (Inventory keeps item identity, the Kincstár holds
  the numbers about items). Inventory gets its own merging overhaul later, discussed in a separate session.
- **KC-3 Confidential tier.** → **A**: lives outside the repo (local folder). Git holds `public` and `internal` only.
  The Kit guard rail stands: contract-derived prices are never read into a Claude session; local tools compute them
  into totals.
- **KC-4 Kit Gyár G1.** → **A**: finish G1 (K4–K7) as planned, in its own session; it moves onto the Kit Műhely later
  (its three recipes become the first Kit manifests).
- **KC-5 Taxonomy.** → **A**: three axes — **work type** (own primitive vocabulary: LED, EV charger, metering point /
  capacity upgrade, PV AC side, A/C hookup, sub-distribution, temporary supply, smart home, data cabling, intercom /
  CCTV, garden lighting, bathroom, inspection, fault finding, home cinema, …) × **building type** (own price
  topology: panel, Kádár cube house, brick block condo, old tenement, new-build flat / house, office / shop, hotel, …)
  × **circumstances** (the K2–K6 factors). Which slices earn a template is decided by the job history.
- **KC-6 Client-facing calculators.** → out of scope for now. Later: custom generated price lists on request.

## Decisions, round 2 (2026-11-16)

- **KC-7 Repo place.** → **A**: a new top-level `Kincstar/` — `schema/` · `sources/` · `data/public/` ·
  `data/internal/` · `engine/` · `muhely/` (generator + recipes) · `tools/` (importers, review inbox, staleness) ·
  `out/` (compiled snapshot). The old tools stay in `Calculator/` until they are regenerated from it.
- **KC-8 Confidential tier.** → **A**: `H:\VRG\Full\kincstar\`, local only, added to BACKUP's work-folder mirror.
  Not `Shared\` (OneDrive is a cloud copy).
- **KC-9 Storage format.** → **A**: append-only JSONL, one observation per line, one file per domain; a build step
  compiles the snapshot (as the Stack does). SQLite only if it outgrows that.
- **KC-10 Build order.** → **A**: P0 schema + taxonomy → P1 seed from what exists (the NV4 norms are contract-derived:
  straight into the confidential tier) + engine + golden tests → P2 Kalkulátor Műhely regenerates the three tools and
  the panel labour template → P3 maintenance tools → P4 Kit Műhely (after G1) → P5 taxonomy growth and outside feeds.

## Decisions, round 3 — P0 (2026-11-16, all as drafted)

- **KC-11 Észlelés fields.** → **A**: `id` · `domain` (item price, labour, norm, factor, market, commodity, FX, grid
  fee, wage, tax, job actual, offer outcome) · `subject` (primitive key, Inventory item id, provider, index code) ·
  `qualifiers` (work type, building type, wall type, phases …) · `value` or `band` {min, median, max} · `unit` ·
  `vatBasis` (net, gross, kata, ÁAM, unknown — stored as published, normalised to net at compile time) ·
  `observedAt` / `validFrom` / `validTo` · `region` · `source` + `ref` · `confidence` (●●● measured, ●●○ derived,
  ●○○ estimate) · `tier` · `proxy` · `status` (inbox → approved / superseded / rejected) + `supersedes`, `by`.
  A source registry holds each source once (kind, URL, tier, refresh cadence, terms).
- **KC-12 One primitive vocabulary.** → **A**: the Kit's market item keys, the calculator rows and the faktorkönyvtár
  primitives merge into one catalogue (English key, Hungarian label, unit, primitive class A–G, wall-type variants).
- **KC-13 Regions.** → **A**: `HU` + ISO 3166-2:HU county codes; Budapest districts later if the data supports it.
- **KC-14 Price books.** → **A**: a book is a saved selection over observations (sources, date range, tier), compiled;
  a job picks one book; several market sources for one primitive become a band, as the MKT block does. This settles
  the conflict question.
- **KC-15 Starter taxonomy.** → **A**: active — work types general, LED, flat renovation, sub-distribution, temporary
  supply, home cinema; building type panel. The rest are candidates until jobs fill them. Circumstances = K2–K6.

## Proposed — the Ipari line (first new line through the system)

Raised 2026-11-16. Industrial electrical work on a plant complex, with no own metrics yet. The example job's location
stays outside the repo (client data).
- Typical: surface mounting (MÜ II conduit, snap-in clips), cable tray, lamp installation in quantity in and around the
  complex, rewiring and reboxing existing lines, removing old fixtures. Quantity-based assignments.
- Commercial model: the client buys the material from our written needs list; we bring tools and consumables; the
  margin sits on the labour. Large heights are worked from the client's forklifts.
- **KC-16 Placement.** → the **commercial model** carries it: *Ipari (B2B)* is its own commercial model with its own
  general rates (they differ from the private-customer ones), not just a building type.
- **KC-17 Seed.** → a deep research run for the first version (market rates, norm sources, height practice); every
  value enters as ●○○ / ●●○ with its source, and the first job's actuals calibrate it.
- **KC-18 Quantities.** No order yet; the jobs are large in count and length (tens of lamps, long tray and conduit runs).
- **KC-19 Timing.** A quote is needed soon → a stopgap Ipari calculator first, folded into the Kincstár later as the
  Kalkulátor Műhely's first new recipe.
- **KC-20 Height.** → **height is the driver**: height bands act on every at-height primitive; how the height is reached
  (ladder, forklift, platform) is secondary. This revises the faktorkönyvtár rule "above 3.5 m = scaffold primitive"
  for the Ipari model.

## Done since

- **Ipari research** (2026-11-16): `Kincstar/reports/Ipari villanyszerelés B2B árazás.md`, notes in
  `Kincstar/research_notes/`. Base rate 15 000 Ft/h net (band 14 000–18 500), height bands H0–H5, a 41-row first
  price set stored as hours × rate. TERC and the Ensign guide may not be bulk-loaded (licence): the set holds our own
  rounded values with sources cited.
- **Stopgap Ipari kalkulátor** (KC-19): `Calculator/ipari_kalkulator.html`. The report's §8 set as data, height band
  per line, access / plant / time-window / region factors, travel and machine lines, a needs-list draft (anyagigénylista),
  quote text with the VAT, waiting and lifting clauses, JSON save/open. Golden check: the §8.7 example = 1 580 900 Ft
  net (`IPARI.selftest()`).

- **KC-21 START place.** → a **Kalkulátorok** submenu on START **2** (every top-level key was taken). Inside it the old
  keys stay: 2 panel, 3 általános, 8 LED, I ipari. START 3 and 8 are free now. Catalog acts `s:2/2`, `s:2/3`, `s:2/8`,
  `s:2/I`; the Kapu and the inventory list a tool group's pages as `<group>/<key>`.

## Still open

- Forklift work baskets: a written position from the client's safety officer, or a MEWP in the quote.
- Calibration: the first Ipari job's logged hours per band correct the set (MÜ II conduit, ladder tray and cable in
  tray have conflicting sources).
