# Working height in electrical installation: labour factors and Hungarian rules

Research notes, 2026-11-16. General research only, no client or job.
Topic: (1) how working height changes labour on at-height tasks (tray, conduit, cable,
luminaires, boxes) and which height bands and multipliers estimating references use;
(2) the Hungarian legal and safety rules that affect cost and feasibility of hall work.

Confidence scale: **H** = read in the primary source this session; **M** = read in a
secondary source, or the primary only through an extraction summary with some ambiguity;
**L** = search-snippet only, vendor claim, forum anecdote, or my own inference.

Note on method: the deep-research `researcher.md` instruction file could not be opened
(it is outside the directories this session may read), so normal sourced-research
practice was used. Paywalled references (NECA MLU, Spon's, RSMeans current, ZVEH/KFE,
ÉNGY/TERC) could not be read in full. What they say is recorded only where a readable
copy or quote was found. Everything else is marked as a gap.

---

## 1. Key findings (short)

1. **No reference uses the 3.5 / 6 / 9 / 12 m bands exactly.** US references work in feet
   (10, 12, 15, 20, 25, 30, 35, 40 ft). The Austrian standard tender text (LB-HT) and the
   German HVAC time book put the "normal" ceiling at **4 m**. The NSCA uses **8 / 12 / 16 ft**
   (2.4 / 3.7 / 4.9 m) difficulty columns. The bands proposed for the calculator below are a
   metric mapping of these sources, not a quoted standard.
2. **Published height adders are modest, about +10 % to +40 % on labour (RSMeans), and
   apply only to the part of the work above each threshold.** RSMeans (2016 Electrical
   Change Order Cost Data, conduit and cable tray): 15–20 ft +10 %, 20–25 ft +20 %,
   25–30 ft +25 %, 30–35 ft +30 %, 35–40 ft +35 %, over 40 ft +40 %. Ladder-only tables
   climb faster: Mike Holt / EC&M 2000 gives +3 % at 12 ft rising to +25 % at 20 ft.
   A fixed scaffold is +40 % plus its own erection labour.
3. **The access means sits on top of the height factor.** Machine hire, mobilisation,
   repositioning per point, waiting for a client operator, induction and daily machine
   checks are separate time or cost elements. The published percentages mostly assume
   access is already on site. Put the access means in its own lines, not inside the
   multiplier.
4. **Hungary: I found no public numeric "magassági felár" for electrical work.** Public
   Hungarian price lists do not show one. The only public Hungarian height surcharge found
   is outside the trade: a VELUX window-service fee above 3 m. The repo's own factor library
   has 2.6–3.5 m ladder work at +0.15, flagged as an estimate.
5. **Forklift work basket (targonca + munkakosár), my reading of the law:** lifting people
   with a forklift is lawful only with a purpose-designed and certified accessory
   (EBSZ I/8.1.7; 10/2016 NGM 44. § (1)). Otherwise it is allowed only *exceptionally*,
   for technological or damage-prevention reasons, with employer measures and supervision
   (44. § (2)). The operator must stay at the controls (44. § (3)) and rescue must be
   planned before the lift (44. § (4)). EU inspectors' (SLIC 2018) and UK HSE (PM28)
   practice limits this to occasional, unplanned work. A planned installation scope is a
   poor fit for "kivételesen", so it should be done from a MEWP.
6. **When the client provides the machine and operator,** the client is the EBSZ
   *üzemeltető*: it answers for the machine's safe condition, its inspections and the
   operator's qualification (EBSZ I/2.2, I/3.10, I/3.12). Under Mvt 40. § (2), coordination
   falls on the employer named in the contract. Our firm remains the employer of the
   electricians in the basket: risk assessment (Mvt 54. §), training (55. §), PPE, and
   medical fitness for work above 2 m (33/1998 NM).

---

## 2. Height bands and labour multipliers in estimating references

### 2.1 Number register

Columns: value | unit | conditions | source (URL) | year | confidence.
Conversions: 10 ft = 3.05 m, 12 ft = 3.66 m, 15 ft = 4.57 m, 16 ft = 4.88 m, 20 ft = 6.10 m,
25 ft = 7.62 m, 30 ft = 9.14 m, 35 ft = 10.67 m, 40 ft = 12.19 m.

**RSMeans: "Add to labor for higher elevated installation"** (Electrical Change Order Cost
Data, 28th ed., © 2015, "2016 Bare Costs"). Source: readable copy at
https://pdfcoffee.com/rsmeans-electrical-change-order-5-pdf-free.html

| Value | Unit | Conditions | Year | Conf. |
|---|---|---|---|---|
| +10 % | labour | 15–20 ft (4.6–6.1 m); conduit, 26 05 33.13 lines 9880–9950 | 2016 | M |
| +20 % | labour | 20–25 ft (6.1–7.6 m); same | 2016 | M |
| +25 % | labour | 25–30 ft (7.6–9.1 m); same | 2016 | M |
| +30 % | labour | 30–35 ft (9.1–10.7 m); same | 2016 | M |
| +35 % | labour | 35–40 ft (10.7–12.2 m); same | 2016 | M |
| +40 % | labour | over 40 ft (>12.2 m); same | 2016 | M |
| same pattern | labour | cable tray, 26 05 36.40 lines 9900–9960 ("10% 20% 25% 30% … 40%") | 2016 | M |
| rule | — | Div. 26 Estimating Tips: add the percentages "only to the quantities exceeding the different height levels, not to the total conduit quantities" | 2016 | H |

Confidence is M because the extraction lists the percentages as one row after the band
labels, so each value is matched to its band by position. The cable tray copy also seems to
lack a 35–40 ft label. The conduit list starts at 15 ft, so RSMeans base units appear to
cover work up to about 15 ft (4.6 m).

**Mike Holt, "Adjusting Labor Units the Smart Way", EC&M, 2000-09-01.**
Source: https://www.ecmweb.com/content/adjusting-labor-units-smart-way

| Value | Unit | Conditions | Year | Conf. |
|---|---|---|---|---|
| +3 % | labour | ladder work, 12 ft working height (3.7 m) | 2000 | H |
| +5 % | labour | ladder, 13 ft (4.0 m) | 2000 | H |
| +8 % | labour | ladder, 14 ft (4.3 m) | 2000 | H |
| +10 % | labour | ladder, 15 ft (4.6 m) | 2000 | H |
| +13 % | labour | ladder, 16 ft (4.9 m) | 2000 | H |
| +16 % | labour | ladder, 17 ft (5.2 m) | 2000 | H |
| +19 % | labour | ladder, 18 ft (5.5 m) | 2000 | H |
| +22 % | labour | ladder, 19 ft (5.8 m) | 2000 | H |
| +25 % | labour | ladder, 20 ft (6.1 m); "use … until you develop your own units" | 2000 | H |
| +40 % | labour | fixed scaffold, plus separate labour for pickup, set-up, moving, take-down, return | 2000 | H |
| (lower, no figure) | — | "Motorized scaffolds don't require as much increase in labor" | 2000 | H |
| 1–2 floors 0 %, 3–6 +1 %, 7–8 +2 %, 9–14 +5 %, 15–19 +7 %, 20–30 +13 % | total building labour | multi-storey (not working height) | 2000 | H |

The multi-storey rows are recorded for completeness. Elsewhere the same article gives a
"+1 % per floor above the third" rule of thumb, which does not match its own table.

**Other US estimating sources**

| Value | Unit | Conditions | Source (URL) | Year | Conf. |
|---|---|---|---|---|---|
| +5 % | labour | mounting elevation over 10 ft | ECMag "Understanding labor units" (403, quoted via search) https://www.ecmag.com/section/your-business/understanding-labor-units | n/a | L |
| +10 % | labour | installations of 16–20 ft | same | n/a | L |
| +5 % per ft above 10 ft | labour | rolling staging; one ground man to one top-side electrician; G. Hague, EC&M (quoted via search) | https://www.ecmag.com/section/your-business/understanding-labor-units | ~2000 | L |
| +10 % per 1.5 m | manhours | base = work at 3 m, conduit and wire tables | TheProjectEstimate "Electrical installation manhours" https://theprojectestimate.com/?p=319 | 2019/2020 | M |
| ≈ +25 % | labour vs. ladder units | one contractor's 15–20 ft scaffold job (anecdote) | Mike Holt forum https://forums.mikeholt.com/threads/labor-adjustment-for-working-heights-10-20.98629/ | n/a | L |
| 85 % / 110 % | unclear basis | "over 10 ft" / "16–20 ft"; unclear whether a total or an adder; treat as outlier | bestbidestimating.com/?p=5370 (404 now) | n/a | L |
| 1 %/floor (cumulative) | labour | multi-storey above 3 floors (Factor 11) | D. Kiper, EC&M https://www.ecmweb.com/construction/estimating/article/21173400/understanding-project-labor-factors | 2021 | H |
| 1–3 %/floor | labour | buildings over 4 storeys | L. Candels, EC&M https://www.ecmweb.com/maintenance-repair-operations/article/20892029/the-secret-to-estimating-labor-more-effectively | 2009 | H |

**NSCA Labor Installation Standard 2022** (low-voltage and AV integrators; the column
definitions match the 2018 edition). Source:
https://assets.noviams.com/novi-file-uploads/nsca/pdfs-and-documents/Industry-Research/311-2022-LIS-Labor-Installation-Standard-100722-FNL.pdf

| Value | Unit | Conditions | Year | Conf. |
|---|---|---|---|---|
| ≤ 8 ft (2.4 m) | height | "Normal" column, "above a smooth, hard floor" | 2022 | H |
| ≤ 12 ft (3.7 m) | height | "Difficult" column; also "heights exceeding 10 feet", extension ladder | 2022 | H |
| ≤ 16 ft (4.9 m) | height | "Very Difficult" column | 2022 | H |
| qualitative | — | "Challenging" = "requirement of a lift" (some sections); columns named STEP LADDER / EXT. LADDER / LIFT | 2022 | H |

The per-item hour values could not be aligned to their columns from the extracted text, so
no column ratio is given here.

**Europe (Austria and Germany)**

| Value | Unit | Conditions | Source (URL) | Year | Conf. |
|---|---|---|---|---|---|
| ≤ 4 m | working height (Arbeitshöhe) | Austrian LB-HT version 014, LG11 Beleuchtung: the optional preamble "Arbeitshöhe (ü.4m)" covers scaffolds above 4 m "including increased effort for material transport and other difficulties" (erhöhtem Aufwand für den Materialtransport), priced into the unit rates; the height is stated per position. Same structure in LG12, LG19, LG26. | https://www.bmwet.gv.at/dam/jcr:80426870-6ee6-4cb8-a7ef-7fca8a073a08/HT-014-LG11%20-%20Beleuchtung.pdf | 2025 | H |
| ≤ 4 m | room height | German Bürgerle "Handbuch Montagezeiten" (HVAC ducts): all times assume max. 4 m room height and free access | https://www.montagezeiten.de/Portals/0/PDF-Dokumente/Handb%C3%BCcher/Handbuch%20Arbeitszeiten.pdf | n/a (current site) | H |
| ×1.40–1.90 | site factor | same book: renovation and alteration (not height, shown for scale) | same | n/a | H |
| ×0.85–0.92 | site factor | same book: large, well-organised sites | same | n/a | H |
| (none found) | — | German electrical "Höhenzuschlag" percentages (ZVEH/KFE, StLB-HT Kalkulationshilfe, NPK Elektro): paywalled, no readable figure | — | — | gap |
| (none found) | — | Spon's M&E Services Price Book height notes: not readable online | — | — | gap |
| (none found) | — | NECA Manual of Labor Units height factors: not readable online; secondary sources point to its labour-factor score sheet | — | — | gap |

**Productivity and time studies (vendor or industry, not peer-reviewed)**

| Value | Unit | Conditions | Source (URL) | Year | Conf. |
|---|---|---|---|---|---|
| up to 25 | ladder climbs per hour | mechanical contractors working at height (MCAA figure) | S. Vincent (JLG), Construction Business Owner https://www.constructionbusinessowner.com/construction-safety/how-does-ladder-use-cost-your-company | 2023 | L–M (vendor) |
| > 25 | min/day | time spent climbing ladders (MCAA) | same | 2023 | L–M |
| ~100 | reaches per hour | same (MCAA) | same | 2023 | L–M |
| +42 % | productivity | Imtech, 600 m cable containment, switch from podiums to Pecolift | vendor account via search (issuu/Vertikal) | n/a | L |
| +20 % | speed | ISG, low-level lifts vs. podiums | same | n/a | L |
| qualitative | — | Crown House Technologies 2008 review, M&E work up to 4.5 m: MEWPs "more productive, ergonomic" than towers and podiums; no figure | https://www.khl.com/news/research-proves-mewps-are-most-effective-tool-report-from-europlatform/1044498.article | 2009 | H (that no figure exists) |
| (none found) | — | peer-reviewed study giving % productivity loss vs. working height for electricians; Moselhi & Khan (2012) is cited second-hand as "productivity decreases as working height increases" | Walden dissertation (search) | — | gap |

### 2.2 What the sources agree on

- Base units cover work from the floor or a step ladder up to about 3–4 m. US references put
  the base at about 10 ft (3.0 m) for ladder work and about 15 ft (4.6 m) for RSMeans;
  Austria and Germany use 4 m. The repo's own factor library already starts at 2.6 m.
- Above the base, published adders rise roughly linearly at about **+5 % to +7 % per metre**.
  RSMeans goes from +10 % at about 5 m to +40 % above 12 m, about +4 % per metre. The ladder
  tables are steeper: Holt is about +9 % per metre between 3.7 and 6.1 m, and
  TheProjectEstimate is about +6.7 % per metre.
- **The access means changes the curve.** Ladders get steep quickly; Holt stops at 20 ft
  because ladders stop being sensible. A fixed scaffold is a flat +40 % plus its own
  erection labour. A MEWP has a flatter curve but adds positioning time per point and
  machine cost.
- **RSMeans adds only to the quantity above each threshold.** A drop from a 9 m tray down
  to a 1.2 m box takes the factor only on the high run, not on the whole quantity.

---

## 3. Time elements specific to height work

These belong in separate lines (time or cost) beside the height multiplier.

| Element | Value | Unit | Conditions | Source (URL) | Year | Conf. |
|---|---|---|---|---|---|---|
| Scissor lift raise time | 53–57 | s | Genie GS-3246, about 11.75 m working height | spec sheets via search (codeready.org, colle.eu) | current | M |
| Scissor lift lower time | 34–35 | s | same | same | current | M |
| Drive speed, platform raised | 0.8 | km/h | same (about 13 m/min) | same | current | M |
| Drive speed, stowed | 3.0–3.5 | km/h | same | same | current | M |
| Drive speed raised (bigger RT scissors) | 0.5–1.1 | km/h | GS-4069 RT 14 m / GS-5390 RT 18 m | Genie spec sheets via search | current | M |
| Operated rental, start of billing | depot departure | — | billing starts when machine and crew leave the Prangl depot; delivery and collection days count as full days | Prangl HU, "Emelőkosarakra, targoncákra … kezelőszemélyzettel" terms, §II.3 https://www.prangl.hu/fileadmin/content/AGBs/HU/Prangl_AGBs_Arbeitsbuehnen__Stapler_und_andere_selbstfahrende_Geraete_MIT_Bedienungspersonal_Stand_04_2019_HU.pdf | 2018 (Apr) | H |
| Operated rental, hourly granularity | 0.5 | h | every started half-hour is billed | same §II.3 | 2018 | H |
| Operated rental, minimum | 1 | day | truck-mounted platforms, all other platforms and forklifts | same §II.7 | 2018 | H |
| Operated rental, normal hours | Mon–Fri 07:00–17:00 | — | overtime, weekend and night work billed extra | same §II.2, §II.4 | 2018 | H |
| Standing and waiting time | billed to customer | — | if the work cannot start at the agreed time (§III.9); idle days and interruptions (§II.5) | same | 2018 | H |
| Operator's pre-work safety check | billed as work time | — | SCC rules; documented check of machine and surroundings | same §III.10 | 2018 | H |
| Customer duties | — | — | access route and set-up ground (§III), first aider on site (§III.14), PPE incl. harness for its own staff (§III.17); pulling cables with the machine is strictly forbidden (§III.16) | same | 2018 | H |
| Ground man | 1 per top-side electrician | crew | rolling staging (Hague via EC&M) | ecmag.com (snippet) | ~2000 | L |
| Two people within call range | crew rule | — | German toolbox talk on Hubarbeitsbühne use | vinci-energies.de toolbox (search) | 2022 | L |

**Derived (my estimate, for the calculator, not from a source):** one reposition of a
scissor lift between luminaire points 6 m apart, at 8 m working height:

- Drive while raised, where allowed (flat slab, no obstructions): 6 m at about 13 m/min is
  about 0.5 min, plus about 0.5–1 min to align and stabilise. **About 1–1.5 min per point.**
- Lower, drive, raise (obstacles such as racking or machines in the way): 35 s + about
  30 s + 55 s + about 0.5–1 min alignment. **About 2.5–3.5 min per point.**
- With a client-provided operator (forklift or MEWP driven from the ground), add the radio
  or hand-signal exchange for each move. EBSZ III/3.3.2.3 requires an agreed signal system.
  Plan about +0.5–1 min per move and a waiting allowance for operator availability.
  Confidence L.

For point items (luminaires, boxes, detectors) repositioning dominates, so the factor
should be per point. For linear items (tray, cable pulls) the platform moves once per few
metres, so the per-metre multiplier dominates.

**Material handling up and down.** Holt adds handling labour where vertical transport is
restricted. Kiper lists "access to work area" and "staging location" as separate factors.
The Austrian LB-HT preamble prices "increased effort for material transport" together with
the height. Practical rule: on a MEWP, take a full run of tray or a box of fittings up per
lift cycle. Every extra trip down costs one lower-and-raise cycle, about 1.5 min plus
loading.

**Harness and tie-off.** IPAF H1 "Fall protection" (June 2025): occupants of boom-type
MEWPs (1b/3b) should wear a harness with a *restraint* lanyard short enough to keep them in
the basket. On scissor lifts (3a) this is not normally necessary unless the risk assessment
says so. Source:
https://www.ipaf.org/sites/default/files/2025-06/IPAF%2042021%20-%20H1%20Fall%20Protection%20%28H1%20TE-19-0425-2-en%29_0.pdf
(2025, M, content read via a search summary.) Time cost: put on and check the harness at
each start, about 2–5 min per person (my estimate, L). Clipping on is once per ascent in a
boom lift.

---

## 4. Hungarian pricing practice

| Item | Value | Unit | Conditions | Source (URL) | Year | Conf. |
|---|---|---|---|---|---|---|
| Electrical "magassági felár" in a public price list | none found | — | searched Hungarian price lists, ÉNGY/TERC hints, contractor sites | — | 2026 | gap |
| Repo factor library | +0.15 | labour factor | "Munkamagasság 2,6–3,5 m (létra)", marked ⚑ estimate | `Calculator/komplexitas_faktorkonyvtar_v1.md` line 71 | 2026 | (internal) |
| VELUX service height surcharge (other trade, scale only) | 9,449 / 12,000 | HUF net / gross | windows with lower frame edge above 3 m, once per location | https://cdn-marketing.velux.com/-/media/marketing/hu/dokumentumok/szerviz/szervizszolgaltatasok_dija_20220901.pdf | 2022 | M |
| same, newer list | 11,811 / 15,000 | HUF net / gross | above 3 m, extension-ladder work, once per room | contenthub.velux.com (search summary) | ~2024–25 | L |
| Client supplies lifting platforms and scaffolds | contractual practice | — | a German–Hungarian maintenance contract makes the client supply "emelőállványokat, állványokat" at its own cost | lawinsider.com HU contracts (search) | n/a | L |
| Operated MEWP and forklift rental terms (Hungary) | see §3 | — | Prangl Hungária | prangl.hu | 2018 | H |
| Hungarian MEWP daily rental rates | not published | HUF/day | Boels HU: "price on application" | boels.com/en-hu | 2026 | gap |

**How Hungarian contractors appear to price high-bay work** (inference from contract and
rental practice, confidence L):

- The height difficulty sits inside the unit rate, as in the Austrian LB-HT model and the
  repo's factor library.
- The lifting machine is either supplied by the client (and named as a client obligation in
  the offer) or quoted as a separate line: daily rental, delivery and collection, operator.
- Waiting time for a client machine is a stated reservation in the offer.

No public evidence of a fixed percentage was found.

**Practical consequence for the calculator:** a height factor on labour per task, plus
separate lines for access-machine days, mobilisation, induction, and a waiting or
coordination allowance when the client provides the machine.

---

## 5. Hungarian legal and safety rules (in force 2025–2026)

### 5.1 Thresholds that create obligations

| Rule | Value | Legal source, section | Version shown | Conf. |
|---|---|---|---|---|
| "Temporary work at height" definition | > 1 m level difference, short, non-permanent work | 10/2016. (IV. 5.) NGM rendelet 2. § d) | 2023.12.31 consolidated | H |
| Full edge protection on construction sites | working height > 2 m | 4/2002. (II. 20.) SzCsM–EüM rendelet, 4. melléklet III. rész 5.6 a) (roofs: 5.6 d) | 2026.01.01 | H |
| Medical fitness category "magasban végzett munka" | > 2 m | 33/1998. (VI. 24.) NM rendelet, 1. melléklet (fokozott baleseti veszéllyel járó munkák), via 36/2024 KIM text | current | M |
| Ladder rungs as a work position | only if a risk assessment shows a safer device is not justified (low risk, short use, or fixed site conditions) | 10/2016 NGM 57. § | 2023.12.31 | H |
| Ladder projection / angle | ≥ 1 m above the landing level (where no other handhold); 60–75° | 10/2016 NGM 58. § (3), (7) | 2023.12.31 | H |
| Rolling scaffold | locked against movement; nobody on it while it is moved | 10/2016 NGM 61. § (1) | 2023.12.31 | H |
| Construction site: aerial platform ("emelő-plató") as accepted collective protection | — | 4/2002 4. melléklet III. 5.2 | 2026.01.01 | H |
| Construction site: ladder use limited to minimal risk and time | — | 4/2002 4. melléklet III. 6.4.1 | 2026.01.01 | H |
| Lifting equipment only by trained, experienced worker | — | 4/2002 4. melléklet III. 7.1 e) | 2026.01.01 | H |

Whether 4/2002 applies depends on whether the job counts as building or construction work
(építőipari kivitelezés). Installing a new system in a hall usually does; maintenance in a
running plant may not. 10/2016 NGM and the EBSZ apply either way.

### 5.2 Lifting people with a forklift work basket (targonca munkakosár)

- **General rule.** 47/1999. (VIII. 4.) GM rendelet (Emelőgép Biztonsági Szabályzat, EBSZ)
  **I/8.1.7**: unless other law provides otherwise, people may be lifted with lifting
  equipment "only with a supplementary device designed and certified for that purpose"
  (csak erre a célra tervezett és tanúsított kiegészítő felszereléssel), or with equipment
  made suitable for that mode. Version 2023.12.31. Source:
  https://njt.jog.gov.hu/jogszabaly/1999-47-20-83 (H)
- **Work-equipment decree.** 10/2016 NGM **44. § (1)**: workers may be lifted only with
  equipment built for that purpose. **44. § (2)**: *exceptionally*, for technological or
  damage-prevention reasons, a worker may be lifted otherwise if the employer takes the
  appropriate measures and supervises. **44. § (3)**: the operator may not leave the control
  position while a worker is in the carrier. **44. § (4)**: rescue must be planned before
  lifting starts. **36. § (1)**: equipment used to lift workers must prevent falls from the
  carrier, crushing, and similar hazards. Source:
  https://njt.jog.gov.hu/jogszabaly/2016-10-20-2X (H)
- **EBSZ definitions.** III/2.8 forklift (gépi hajtású emelővillás targonca, defined by the
  relevant standard). III/2.9 "Ideiglenesen személyemelésre használt emelőberendezés": not
  built for lifting people but temporarily made suitable. III/2.16 "Személytartó": the
  person-carrying part. (H)
- **EBSZ conditions when people are lifted:**
  - III/3.3.2.3: an agreed signal system, including an emergency signal, known to everyone
    involved.
  - III/3.3.2.4: the operator checks all movements before the lift.
  - III/3.3.2.6: nobody under a raised personnel carrier.
  - III/5.4.2: no lifting of people with a faulty machine.
  - III/5.4.6: checks recorded in the logbook.
  - III/5.4.7: no ladders or extensions inside the carrier.
  - III/3.2.2 (forklifts): no standing or walking under a raised fork.
  - Confidence M (from the extraction summary of the EBSZ text).
- **EU practice.**
  - Directive 2009/104/EC Annex II 3.1.2 (transposed by 10/2016 NGM 44. §) allows the
    exception.
  - The SLIC guide "Load lifting equipment used to lift workers: national practices when
    using a forklift truck" (June 2018) sets the common baseline: a purpose-built platform
    on the forklift, controls manned at all times, reliable communication, an evacuation
    means, a suitability and capacity check, guardrails, training, PPE, pre-use checks,
    and third-party inspection.
    https://osha.europa.eu/en/legislation/guidelines/load-lifting-equipment-used-lift-workers-national-practices-when-using-forklift-truck
    (2018, M; the Hungary-specific annex was not readable.)
- **UK HSE PM28** (4th ed., 2013): non-integrated forklift cages are for *exceptional,
  occasional, unplanned* use only; planned or periodic maintenance is excluded.
  https://www.hse.gov.uk/pubns/pm28.htm (2013, M). This is not Hungarian law, but it is a
  useful reference for reading what "exceptional" means.
- **My interpretation (L, needs a written position).** A forklift basket is lawful in
  Hungary only if:
  1. the basket is purpose-designed, certified and compatible with that truck (capacity,
     locking to the forks);
  2. the truck's manufacturer permits personnel platforms;
  3. the use is exceptional, not a planned installation programme;
  4. the 44. § (3)–(4) and EBSZ conditions above are met.

  For a planned multi-day installation, price and plan a MEWP. Accept the forklift basket
  only for isolated, unplanned points, and get the client's munkavédelmi szakember to
  confirm it in writing.

### 5.3 Operator qualifications

- **EBSZ I/5.1** (lifting equipment operator): at least 18 years old or a skilled worker;
  medically fit on pre-employment and periodic examination; holds the "gépkezelői
  jogosítvány" (operator licence) for the equipment. **I/3.10**: the üzemeltető ensures
  the operator is qualified. (H)
- **EBSZ I/6** (training): occupational-safety training before starting work and after at
  least 6 months' absence; repeated at least yearly; also before operating a type not
  operated before. Content is set by a person with safety qualifications (6.3), and
  learning must be verified (6.4). (H)
- **54/2021. (XI. 5.) ITM rendelet**, version 2026.01.01: machine-operator training,
  examination and the gépkezelői jogosítvány, valid for a machine group (gépcsoport).
  Relevant groups in 1. melléklet:
  - **33xx targoncák**: 3312 pedestrian-controlled, 3313 stand-on, 3324 sit-on, 3327
    tow/carrier, 3336 autonomous order pickers;
  - **4211** ollós emelőállványok (scissor lifts);
  - **4221** mobil szerelő állványok;
  - **4223** mobil szerelő kosarak (mobile baskets, boom lifts);
  - **4224** hidraulikus szerelőkosaras gépjárművek és utánfutók (truck- and
    trailer-mounted);
  - 4227 / 4228 suspended and mast-climbing platforms.

  The route is a training course plus the exam at the vizsgaközpont (7. § (1)). Source:
  https://njt.jog.gov.hu/jogszabaly/2021-54-20-7Q (H)
- **10/2016 NGM 37. § (1)**: self-propelled work equipment only by a worker with the
  prescribed driver or operator licence. Where none is prescribed, the worker must be
  trained, in writing if needed (23–24. §). (H)
- **IPAF PAL card.** Not a Hungarian legal licence. It is useful as proof of competence
  (ISO 18878 training basis) but does not replace the 54/2021 licence. (Inference; M.)
- **Gap.** Validity and periodic renewal of the gépkezelői jogosítvány for 4211/4223 was
  not confirmed.

### 5.4 Who is responsible when the client provides the machine and operator

- **EBSZ I/2.2 "Üzemeltető"**: the owner or lessee of the lifting equipment who is the
  employer or principal of its operator and slinger. If the client owns or hires the
  machine and employs the operator, **the client is the üzemeltető**. Its duties (I/3.1–3.12)
  include:
  - safe condition, periodic inspections and logbooks (3.2–3.4);
  - the manual available to the operator (3.5);
  - a qualified operator (3.10);
  - the owner answers for the safe technical condition unless agreed otherwise in writing
    (3.12).

  (H)
- **Periodic safety review**: at least every 5 years, or on a change of environment,
  unless the manufacturer requires more often (EBSZ I/7.2.2). Work-equipment periodic
  inspection: at most 5 years (10/2016 NGM 18. § (2)). (H)
- **Mvt (1993. évi XCIII. törvény) 40. § (2)**, version 2026.10.01: where workers of
  several employers work at once, the work must be coordinated, and the parties informed in
  writing of the risks and preventive measures. Coordination falls first on the employer
  named in the contract. Failing that, it falls on whoever directs the work, then on whoever
  bears main responsibility for the workplace, then on whoever controls the area. Source:
  https://njt.jog.gov.hu/jogszabaly/1993-93-00-00 (H)
- **Our firm (employer of the electricians in the basket):**
  - Mvt 54. §: risk assessment before the activity starts, repeated when justified and at
    least every 5 years.
  - Mvt 55. §: training at hiring, on a change of job or equipment, or for new technology;
    no independent work until trained; documented with the syllabus and signatures.
  - Mvt 50–51. §: fitness and qualification.
  - PPE and the harness rule per the machine manufacturer and the risk assessment.
  - 33/1998 NM fitness for work above 2 m.

  (H, except 33/1998, which is M.)
- **Rental practice confirms the split.** Prangl's operated-rental terms put access-route
  and ground conditions, the first aider, and staff PPE (incl. harness) on the customer.
  Liability for damage the customer causes to third parties stays with the customer
  (§V.9). (H)
- **Recommended offer and contract wording (practice, not law):**
  - name the client as üzemeltető;
  - state the operator's licence group (4211/4223 or 33xx);
  - state the signal method and the rescue plan (44. § (4));
  - state who coordinates under Mvt 40. § (2);
  - bill waiting time for the machine or operator as a reservation.

### 5.5 Safety briefing for contractors on an industrial site

- **Legal basis.** Our own employer's duty is Mvt 55. §. The host's duty to inform and
  coordinate is Mvt 40. § (2), in writing. The machine operator's training under EBSZ I/6
  is the üzemeltető's duty. (H)
- **Practice, not law.** Site entry induction, work-permit systems (munkavégzési
  engedély), SCC certificates and hot-work permits are plant-specific and set by the
  host's rules.
- **Time cost:** none found in a source. Estimate 0.5–2 h per person on the first day,
  plus repeat inductions when the site requires them (L).

### 5.6 Standards (informative; not verified line by line this session)

| Standard | Content | Conf. |
|---|---|---|
| MSZ EN 280-1:2022 | MEWP design, calculation, safety requirements | M |
| ISO 18893 | MEWP safety principles, inspection, maintenance, operation | M |
| ISO 18878 | MEWP operator (driver) training | M |
| MSZ EN ISO 3691-1 / EN 16307 | industrial truck (forklift) safety requirements; regional supplements in EN 16307-2 and ISO/TS 3691-8 | M (BSI summary) |
| EN 14502-1 | crane-suspended personnel baskets (not forklift) | M |

Source for the BSI summaries: https://knowledge.bsigroup.com (search results).

---

## 6. Proposed height-factor model for the calculator (derived)

Derived from §2 and §3; the band edges follow the brief. **This is a proposal, not a
quoted standard (L–M).** It applies to **labour only**, per task, on the quantity above the
band floor (RSMeans rule).

| Band | Working height (top of work) | Labour factor (proposed) | Typical access | Anchors |
|---|---|---|---|---|
| H0 | ≤ 2.6 m | 1.00 | floor, step ladder | NSCA Normal ≤ 2.4 m |
| H1 | 2.6–3.5 m | 1.10–1.15 | ladder, podium | repo +0.15 (estimate); Holt +3 % at 3.7 m (ladder); NSCA Difficult ≤ 3.7 m |
| H2 | 3.5–6 m | 1.15–1.25 | podium or tower to about 4.5 m, scissor lift above | Holt +10 % at 4.6 m to +25 % at 6.1 m (ladder); RSMeans +10 % at 4.6–6.1 m; TheProjectEstimate +10 % at 4.5 m, +20 % at 6 m; LB-HT and Bürgerle base 4 m |
| H3 | 6–9 m | 1.25–1.35 | scissor lift (RT if slab is poor) | RSMeans +20 % (6.1–7.6 m), +25 % (7.6–9.1 m); TheProjectEstimate +30 %/+40 % at 7.5/9 m |
| H4 | 9–12 m | 1.35–1.45 | large scissor or boom lift | RSMeans +30 % (9.1–10.7 m), +35 % (10.7–12.2 m) |
| H5 | > 12 m | ≥ 1.45, case by case | boom lift | RSMeans +40 % over 12.2 m; plan a method statement |

Separate lines, not folded into the factor:

1. **Access machine:** rental days (machine-hire minimum 1 day), delivery and collection,
   operator (if hired with one).
2. **Repositioning per point** for point items: about 1–1.5 min when driving raised is
   possible, about 2.5–3.5 min when the platform must be lowered (H2–H4).
3. **Client-provided operator:** a coordination allowance per move and a waiting allowance
   per day (the Prangl terms show the market bills waiting time).
4. **Induction and daily checks:** first-day induction 0.5–2 h per person; daily pre-use
   machine check (billed as work time in operated rental).
5. **Harness put-on and check** for boom lifts: about 2–5 min per person per ascent cycle.
6. **Fixed scaffold instead of a MEWP:** +40 % labour (Holt) plus scaffold erection and
   dismantling as their own line.
7. **Forklift basket:** no price advantage should be assumed. The legal limits in §5.2 make
   it unsuitable for a planned scope.

Factor choice inside a band: take the low end for linear runs on a free floor, and the high
end for point items or a cluttered floor (racking, machines, a running plant).

---

## 7. Gaps and open questions

1. NECA MLU labour-factor score sheet (height, condition): not read. Get a copy to replace
   the secondary US figures.
2. Spon's M&E (2026/2027) labour notes on working height: not read.
3. German Höhenzuschlag figures (ZVEH KFE, StLB-HT Kalkulationshilfe, NPK Elektro): not read.
4. ÉNGY/TERC electrical chapter "szerelési magasság" modifiers: not found online. TERC
   licence needed.
5. Hungarian market: no public electrical height surcharge. Best source would be the repo's
   own past jobs and the vrg-piacmero price dataset (no height column known).
6. 33/1998 NM: confirm the exact annex point text for "magasban végzett munka > 2 m".
7. 54/2021 ITM: confirm licence validity and renewal for groups 4211, 4223 and 33xx.
8. SLIC 2018 guide: the Hungary-specific national-practice annex was not readable.
9. RSMeans: check the band-to-value mapping against a current edition (2025/2026); some
   editions start at 10–14.5 ft.
10. Peer-reviewed productivity-loss study for electricians at height: none found. Repo time
    studies would be the best evidence.

---

## 8. Sources

US and UK estimating:
- RSMeans Electrical Change Order Cost Data 2016 (readable copy): https://pdfcoffee.com/rsmeans-electrical-change-order-5-pdf-free.html
- Mike Holt, EC&M 2000: https://www.ecmweb.com/content/adjusting-labor-units-smart-way
- D. Kiper, EC&M 2021: https://www.ecmweb.com/construction/estimating/article/21173400/understanding-project-labor-factors
- D. Kiper, EC&M 2018: https://www.ecmweb.com/construction/estimating/article/20903843/understanding-labor
- L. Candels, EC&M 2009: https://www.ecmweb.com/maintenance-repair-operations/article/20892029/the-secret-to-estimating-labor-more-effectively
- ECMag "Understanding labor units" (403): https://www.ecmag.com/section/your-business/understanding-labor-units
- NSCA LIS 2022: https://assets.noviams.com/novi-file-uploads/nsca/pdfs-and-documents/Industry-Research/311-2022-LIS-Labor-Installation-Standard-100722-FNL.pdf
- TheProjectEstimate: https://theprojectestimate.com/?p=319
- Mike Holt forum: https://forums.mikeholt.com/threads/labor-adjustment-for-working-heights-10-20.98629/
- Construction Business Owner (JLG / MCAA), 2023: https://www.constructionbusinessowner.com/construction-safety/how-does-ladder-use-cost-your-company
- KHL / Europlatform (CHt), 2009: https://www.khl.com/news/research-proves-mewps-are-most-effective-tool-report-from-europlatform/1044498.article
- HSE PM28: https://www.hse.gov.uk/pubns/pm28.htm
- IPAF H1 (2025): https://www.ipaf.org/sites/default/files/2025-06/IPAF%2042021%20-%20H1%20Fall%20Protection%20%28H1%20TE-19-0425-2-en%29_0.pdf

Europe:
- LB-HT 014 LG11 (AT), 2025: https://www.bmwet.gv.at/dam/jcr:80426870-6ee6-4cb8-a7ef-7fca8a073a08/HT-014-LG11%20-%20Beleuchtung.pdf
- Bürgerle Montagezeiten (DE): https://www.montagezeiten.de/Portals/0/PDF-Dokumente/Handb%C3%BCcher/Handbuch%20Arbeitszeiten.pdf
- SLIC 2018 via EU-OSHA: https://osha.europa.eu/en/legislation/guidelines/load-lifting-equipment-used-lift-workers-national-practices-when-using-forklift-truck

Hungarian law:
- 1993. évi XCIII. tv. (Mvt): https://njt.jog.gov.hu/jogszabaly/1993-93-00-00
- 47/1999. (VIII. 4.) GM r. (EBSZ): https://njt.jog.gov.hu/jogszabaly/1999-47-20-83
- 10/2016. (IV. 5.) NGM r.: https://njt.jog.gov.hu/jogszabaly/2016-10-20-2X (it replaced 14/2004 FMM r. from 2016-05-05)
- 4/2002. (II. 20.) SzCsM–EüM r.: https://njt.jog.gov.hu/jogszabaly/2002-4-20-85
- 54/2021. (XI. 5.) ITM r.: https://njt.jog.gov.hu/jogszabaly/2021-54-20-7Q
- 33/1998. (VI. 24.) NM r. (via 36/2024 KIM): https://njt.jog.gov.hu/jogszabaly/2024-36-20-8O

Hungarian market:
- Prangl operated-rental terms (2018): https://www.prangl.hu/fileadmin/content/AGBs/HU/Prangl_AGBs_Arbeitsbuehnen__Stapler_und_andere_selbstfahrende_Geraete_MIT_Bedienungspersonal_Stand_04_2019_HU.pdf
- VELUX HU service fees (2022): https://cdn-marketing.velux.com/-/media/marketing/hu/dokumentumok/szerviz/szervizszolgaltatasok_dija_20220901.pdf
