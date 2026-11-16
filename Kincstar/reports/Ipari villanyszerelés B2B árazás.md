# Pricing labour-only B2B industrial electrical installation (ipari villanyszerelés) in Hungary: a first price set, late 2026

Research report, 2026-11-16. It brings together five research notes in
`Kincstar/research_notes/Ipari villanyszerelés B2B árazás/`: `labour_rates.md`, `unit_prices.md`,
`norm_times.md`, `height_work.md` and `commercial_model.md`. This is general market and legal research.
No client, job or location was looked up. The proposed values seed the *Ipari (B2B)* commercial model
(decisions KC-16 to KC-20 in `Calculator/DECISIONS_kincstar_2026-11-15.md`), and the first job's logged
hours are meant to correct them.

Method note: the deep-research report-writer instructions could not be read, because the session blocks
reads outside the working directories. The report follows the fallback structure in the brief.

**Confidence key.** Every value carries one of these:

- ●●● **measured**: stated in a primary or official source (a decree, a contractor's own price list, a published norm).
- ●●○ **derived**: calculated from sourced figures; the method is shown.
- ●○○ **estimate**: judgement where no direct source exists, or a weak source such as an AI price guide, a forum or a vendor blog.

Source keys such as [S7] point to the list in section 13. All money is **nettó (VAT excluded), HUF, 2026,
labour only, per person** unless the row says otherwise.

---

## 1. Executive summary

1. **Hourly rate.** For unit-price work, use **15,000 Ft/h nettó per person** as the base rate (*Ipari óradíj*, ●●○).
   - Use 18,500 Ft/h for time-and-material pótmunka and 20,000 Ft/h for fault-finding.
   - The legal reference floor is the **ajánlott építőipari rezsióradíj of 7,830 Ft/h** (4/2026. (VII. 10.) KBM rendelet) [S1]. That figure is cost only: about 2% of it is margin.
   - Published industrial rates for installation and maintenance cluster at 14,000–20,000 Ft/h [S7–S11].
   - Measured net to net, industrial B2B rates are about **1.3–2.0× private-customer rates, centred near 1.5×** (●●○).
2. **Build each price as our own norm hours × rate × factors.** Do not store fixed forint amounts. Each task gets its own *normaidő*: a single-person hour value that we set by triangulating public norms, market unit prices and escalated public budgets. Each value then carries its source and is corrected by logged actuals. The proposed price set is in section 8.
3. **Height is the main multiplier, and the access method comes second.** Proposed labour factors by band:

   | Band | Height | Linear work (tray, conduit, cable) | Point items (luminaires, boxes) |
   |---|---|---|---|
   | H0 | ≤ 2.6 m | 1.00 | 1.00 |
   | H1 | 2.6–3.5 m | 1.10 | 1.10 |
   | H2 | 3.5–6 m | 1.20 | 1.25 |
   | H3 | 6–9 m | 1.30 | 1.40 |
   | H4 | 9–12 m | 1.40 | 1.55 |
   | H5 | > 12 m | case by case | case by case |

   - The factor applies only to the quantity inside each band (the RSMeans rule).
   - All factors are ●○○, anchored on RSMeans [S39] and STEIGER 2025 [S38].
   - No Hungarian source publishes an electrical *magassági felár*.
4. **The plan to work large heights from the client's forklifts is legally fragile.** Hungarian law lets people be lifted only on equipment built for it, or *kivételesen* (exceptionally) under employer measures and supervision.
   - Sources: EBSZ I/8.1.7 [S46]; 10/2016 NGM 44. § (1)–(4) [S47].
   - EU and UK practice reads "exceptional" as occasional and unplanned work [S52, S53].
   - So plan a MEWP (*emelőkosaras gép / ollós emelő*) for a planned multi-day scope. If the client insists on a forklift basket, get its written munkavédelmi position first.
   - Either way, the forklift basket is no reason to lower the price.
5. **VAT.** The default is **nettó + 27% ÁFA**. Reverse charge (*fordított adózás*, Áfa tv. 142. § (1) b)) applies only when the work is tied to an official permit or notification, and the recipient must declare that in advance and in writing [S56, S57]. Ordinary plant retrofit and maintenance usually falls outside it.
6. **Compliance costs that must be priced in.**
   - Mandatory contractor liability insurance since 2025-01-15: at least 20M Ft per event and 40M Ft aggregate for annual net income up to 100M Ft (191/2009 § 21/B–E) [S59].
   - MKIK névjegyzék registration [S59].
   - Payment defaults to 30 days, and B2B terms over 60 days can be challenged [S61].
   - Late payment carries interest at the base rate + 8 percentage points [S62] plus a 40 EUR flat fee that cannot be excluded [S63].
7. **The margin is thin, and utilisation drives it.** A bottom-up cost check: a 2026 skilled wage at 65% billable utilisation costs about 13,360 Ft/h. At 15,000 Ft/h that leaves **about 11% margin**. At 70% utilisation it is 17%; at 60% it is 3.5% (●●○). In a labour-only model there is no material markup to absorb overhead, so charge for or explicitly include the *anyagigénylista* (needs-list) work, waiting time and induction time.
8. **Licence limits.** The TERC V.I.P. licence (clauses 16 and 19) forbids building a database from TERC data [S33]. The Ensign guide (section 3.1) forbids copying its times into software or databases [S34]. Use both only as per-job cross-checks. **Neither may be bulk-loaded into the Kincstár.**
9. **The biggest gaps.**
   - No public 2024–2026 priced industrial BoQ (*árazott költségvetés*).
   - No Hungarian height surcharge.
   - No sourced consumables percentage.
   - No insurance premium figures.
   - No source on whether contractors charge for the needs-list service.
   - Calibrating against the first job is not optional.

---

## 2. The commercial model and what it means for pricing

The model: the client company buys all material from our written needs list, we bring tools and consumables,
and the margin sits on the labour. Each part has a consequence for pricing.

- **No material margin (*anyagárrés*).** A turnkey contractor recovers part of its overhead (survey, take-off, material handling, the *anyagigazgatási* cost the ÉVOSZ study counts in the contract fee [S80]) through the material markup. In our model the labour rate has to carry everything: wages, contributions, travel, unproductive and idle time, management, insurance, tools, consumables, financing and profit (commercial_model §1).
  - The 2026 KBM decree's own cost build-up shows a cost-only construction hour already at 7,830 Ft, with just 154 Ft/h (about 2%) of expected margin in it [S1].
- **Lower risk, but not lower labour markup.** The client carries material financing, delivery, storage and product warranty. That justifies a lower *total* markup than a turnkey quote, but not a lower markup on labour (●○○, commercial_model §1).
- **The needs list is a deliverable.** Survey, quantity take-off and list compilation take real hours. No Hungarian source shows how contractors charge for an *anyagkiírás* (a gap). Choose one of these and say which in the quote (●○○):
  - (a) a fixed fee per list;
  - (b) engineer hours at the hourly rate;
  - (c) priced into the labour and stated as included.
- **Draw the material/consumable line in writing.**
  - Anything that becomes part of the installation is *material* and goes on the client's list: MÜ II clips, anchors, threaded rod, WAGO connectors, glands, labels, cable ties by quantity.
  - Anything that wears out is our *fogyóanyag* or tool cost: drill bits, blades, gas, gloves, PPE.
  - Disputes come from leaving this line vague (●○○, commercial_model §2).
- **Waiting is a cost the client causes.** Material not on site, a list item missing, the client's machine or operator unavailable, or a permit-to-work delay all stop the crew. Bill waiting time under a stated reservation.
  - The KBM decree carries a 6.5% idle-time row (*állásidő*, 417 Ft/h) even on an ordinary construction hour [S1].
  - Alberti Electric bills waiting at 50% of its rate [S9].
  - Prangl's operated-rental terms bill standing time to the customer [S54].

---

## 3. Hourly rates: the market, and B2B compared with private customers

### 3.1 The floor: the rezsióradíj

| Year | Ft/h nettó | Legal basis | Conf. | Source |
|---|---|---|---|---|
| 2021 | 4,530 | ITM | ●●● | [S75] |
| 2025 (from 2024-12-25) | 6,764 | 44/2024. (XII. 20.) ÉKM r. | ●●● | [S2] |
| 2026 (from 2026-07-15) | **7,830** | 4/2026. (VII. 10.) KBM r. § 1 | ●●● | [S1] |

- From 2021 to 2026 the rate rose 73%, about 11.6% a year (●●○).
- In public procurement the rate is the benchmark for spotting an *aránytalanul alacsony* (abnormally low) offer. It is a cost floor, not a market price [S76, S6].
- The decree's title calls it *ajánlott* (recommended). Check the decree text before quoting it to a client as a legal minimum (commercial_model §1).

How the 2026 rate is made up (Annex 1, per active hour, ●●● [S1]):

| Block | Ft/h | Main lines |
|---|---|---|
| Personnel | 3,276 | base wage 2,145 (guaranteed minimum wage 373,200 Ft ÷ 174 h), supplements 738, szocho 13% 393 |
| Administration and site management | 1,849 | — |
| Everything else | 1,287 | transport 500, consumables and site energy 110, depreciation 93, tool use 32, insurance 20, local business tax (HIPA) 113, … |
| **Subtotal** | **6,412** | — |
| Unproductive hours (13.22%) | 848 | — |
| Idle time (6.5%) | 417 | — |
| Profit (2%) | 154 | — |
| **Total** | **7,830** | — |

### 3.2 Bottom-up check at a market wage (●●○)

Method (labour_rates §3):

1. Keep the decree's structure and its non-wage lines.
2. Replace the base wage with the ÉVOSZ 2026 skilled-worker base wage of 635,500 Ft/month ÷ 174 h = 3,652 Ft/h [S4].
3. Scale supplements and szocho with it. The subtotal becomes 8,683 Ft/h.

What the subtotal turns into:

| Approach | Cost-plus rate |
|---|---|
| Decree factors (×1.197) + 2% profit | 10,603 Ft/h |
| Decree factors (×1.197) + 20% profit | 12,474 Ft/h |
| Small-contractor reality: 65% billable utilisation instead of the decree's 86.78% productivity | 8,683 ÷ 0.65 ≈ **13,360 Ft/h cost** |
| The same, + 10% profit | ≈ 14,700 Ft/h |

- For comparison, ÉVOSZ-MAKÉSZ (2025) and kp.hu (2026) put a "real" construction rate with at least 20% profit at about 10,000–11,000 Ft/h, and some trades near 15,000 Ft/h [S6] (●○○; all trades, no method stated).
- The 2025 KSH average for full-time electricians was 597,301 Ft/month gross [S5]. Plant-maintenance wage demands are highest in Győr-Moson-Sopron and Komárom-Esztergom [S71].

### 3.3 Published B2B / industrial rates

| Value (Ft/h) | What | VAT | Conf. | Source |
|---|---|---|---|---|
| 12,000 – **18,500 typical** – 25,000 | industrial electrician, portal | unknown | ●●● (weak portal) | JóSzaki [S7]; szakiweb shows the same figures and is probably the same dataset [S8] |
| **14,000** | general maintenance | nettó | ●●● | Alberti Electric, valid from 2026-01-01 [S9] |
| **20,000** | repair and fault clearance, 06–20 h | nettó | ●●● | Alberti [S9] |
| 30,000 / 40,000 / 60,000 | the same at night / on a rest day / on a public holiday | nettó | ●●● | Alberti [S9] |
| 35,000 | live-line work (FAM) | nettó | ●●● | Alberti [S9] |
| 20,000 per person | general labour | unknown | ●●● | KAEV, Budapest and Pest county, page © 2023 [S10] |
| 15,500 | call-out hourly rate | nettó | ●●● (snippet) | VBF Letkés [S77] |
| 15,000 weekdays / 20,000 after 17:00 | food-machine service (proxy) | nettó | ●●● | Modul-Bake [S11] |
| 26,950 | industrial electronics on site (proxy) | nettó | ●●● | iparielektronikajavitas [S12] |
| 27,500 framework / 32,000 list | drives and PLC service (proxy) | nettó | ●●● | ielectric [S14] |
| 12,500 | utility-sector settlement rate, power electrician | nettó | ●●● | BKSZTT works contract 2024 [S22] |

How the B2B band reads:

| Kind of work | Band, nettó |
|---|---|
| Installation and maintenance | **14,000–20,000 Ft/h** |
| Fault-finding and specialist service | 20,000–27,500 Ft/h |
| Live-line work and engineer time | 25,000–35,000 Ft/h |

A framework contract (*keretszerződés*) earns about 14–16% off list prices [S14].

### 3.4 Private customers (lakossági), for comparison

| Value | VAT | Conf. | Source |
|---|---|---|---|
| 5,000–16,000 Ft/h; registered electrician 6,500–12,000 | **bruttó** | ●●● (portal) | JóSzaki [S15] |
| 10,950 Ft/h (13,907 bruttó) | nettó | ●●● | Hoanderbau, Budapest [S16] |
| Basic work 7,000–12,000; complex work 12,000–18,000 Ft/h | nettó | ●○○ | csaba-villszer, Csongrád [S18] |
| Budapest 13,000–20,000; county seat 10,000–15,000; village 8,000–12,000 Ft/h | unknown | ●○○ | arlexikon [S17] |
| From 10,000 per person; 2-person crew from 20,000 Ft/h | unknown | ●●● | T-vill [S19] |

### 3.5 Why B2B costs more, and by how much

- Most private figures are bruttó and B2B quotes are nettó, so compare net to net. Several pairs give **1.3–2.0×, centred near 1.5×** (●●○, labour_rates §9):
  - JóSzaki general vs industrial: about 1.75–2.2×;
  - Hoanderbau vs JóSzaki industrial: 1.7×;
  - Alberti, same firm, renovation 10,000 vs maintenance 14,000 vs repair 20,000: 1.4–2.0×.
- What drives the premium:
  - documentation (test records, handover packages);
  - site safety and access: inductions, work permits, escorts, waiting;
  - shift windows and shutdown work;
  - two-person crews for safety;
  - payment terms and chain-debt risk: 9 in 10 construction firms reported late payment in the ÉVOSZ 2025 survey;
  - fully invoiced work. Arlexikon estimates invoiced private work at 10–20% above cash-in-hand work, which also pushes published private rates down.
- **Per-unit prices on quantity jobs can still be lower than one-off private prices,** even though the hourly rate is higher. Repetition cuts per-item time. Example: a CEE socket on a one-off job has a 25,000 Ft median [S7]; on a quantity job it is priced at about 9,000 Ft (section 8).

### 3.6 Proposed rates (Ipari model)

| Parameter | Value | Band | Conf. | Basis |
|---|---|---|---|---|
| Base rate for unit-price work (*Ipari óradíj*), per person | **15,000 Ft/h** | 14,000–18,500 | ●●○ | §3.2 (13,360 cost at 65% utilisation, +10% gives 14,700); low end of the §3.3 installation band [S9, S11, S77] |
| Time-and-material rate (*rezsióradíjas* pótmunka, undefined small work) | **18,500 Ft/h** | 15,000–20,000 | ●●○ | JóSzaki typical [S7]; KAEV 20,000 [S10] |
| Fault-finding / repair | **20,000 Ft/h** | 20,000–27,500 | ●●○ | Alberti [S9]; specialist proxies [S12, S14] |
| Live-line work (FAM), if ever in scope | 35,000 Ft/h | — | ●●● | Alberti [S9] |
| Day rate, 1 person, 8 h | 120,000 Ft | 112,000–148,000 | ●●○ | 8 × rate. No B2B source publishes a day rate (labour_rates §11) |
| Day rate, 2-person crew | 240,000 Ft | — | ●●○ | 2 × the day rate |
| Hard floor check | ≥ 7,830 Ft/h | — | ●●● | [S1] |

Why the low end of the band: these are quantity jobs (tens of identical items, long runs), it is a first
quote that needs to win, and volume cuts the share of non-productive time. Store the rate as a parameter.
Every unit price in section 8 is hours × rate, so moving the rate moves the whole set.

---

## 4. Norm times: what exists and how open it is

- **Hungary.** The reference is **TERC ÖN chapter 71 "Elektromosenergia-ellátás, villanyszerelés"**.
  - Format: *normaidő* per tétel, split into *villanyszerelő* and *betanított/segédmunkás* hours, with **Új** (new) and **Felújítás** (renovation) columns.
  - Price: the 2025 book edition is 27,000 Ft; the TERC V.I.P. software is 150,000–239,900 Ft + ÁFA; TERC-ETALON is 17,250 Ft + ÁFA and prints a "Normaidő (h)" column [S31, S33] (norm_times §2).
  - The older ÉN, ÉNK and ÉMIR collections are out of print.
  - No free Hungarian table of electrical norm times exists.
- **Free public TERC values found.**
  - The demolition norms printed in TERC's own IX/1 sample [S31], for example luminaire removal 0.20 + 0.05 h (●●●).
  - Norms recovered from the priced Mórahalom TERC budget (2023-01) by dividing each labour price by the inferred 4,500 Ft/h [S32] (●●○). The method was validated on one item: 0.11 h/m, which matches TERC's own ETALON print.
- **Abroad.** NECA MLU, RSMeans, Spon's, KFE and STEIGER/NPK all sell their tables. The most useful free set is the **Ensign Electrical Labour Times Guide 2024** (UK) [S34]: tray per metre by width, brackets, high-bay and low-bay luminaires, cable to tray. It carries a no-database clause (section 11).
- **Single-person hours per task at normal height, compared** (norm_times §3):

| Task | Range of published / derived norms | Sources |
|---|---|---|
| Wire-mesh tray ≤ 300 mm, per m, without supports | 0.15–0.46 h/m | TERC-derived 0.46 for any width [S32]; Ensign 0.15 / 0.30 / 0.35 by width [S34] |
| Medium-duty tray, per m | 0.20–0.60 h/m | Ensign [S34] |
| Ladder tray 150–600 mm | 0.90–1.44 h/m | TheProjectEstimate, origin unknown [S44] |
| Tray support / hanger | 0.20–0.50 h each | TERC-derived 0.20 [S32]; Ensign wall bracket 0.30–0.50, drop rod 0.45–0.50 [S34] |
| Rigid PVC conduit, surface, 16–32 mm | 0.15–0.29 h/m | TERC-derived MU-I surface 0.22–0.29 (clips separate, 0.01 h each) [S32]; NECA PVC ¾–1¼" 0.148–0.197 [S35]; Menlo 0.15–0.18 [S36] |
| Multi-core cable on tray, ≤ 2.5 mm² | 0.025–0.15 h/m | KFE 1.5–3.0 min/m [S37]; Ensign 0.04 [S34]; Methvin 0.08 [S36]; TERC-derived 0.15, which includes insulation measurement [S32] |
| Cable 4–35 mm² on tray | 0.06–0.30 h/m | KFE, Methvin, TERC-derived [S36, S37, S32] |
| High-bay luminaire | 1.0–1.35 h each | Ensign 1.33 (+0.45 per drop), low bay 1.00 [S34]; TERC-derived 1.35 for a closed LED surface luminaire [S32]; vendor 15–25 per crew-day ≈ 0.6–1.1 person-h [S45] |
| Linear / batten luminaire | 0.33–0.65 h each | Ensign [S34]; Field-PM [S78] |
| Luminaire removal | 0.25 h each | TERC 71-000-1.13: 0.20 + 0.05 [S31] |
| Surface IP junction box (placement) | 0.21 h each | TERC-derived 71-001-11.2.1 [S32] |
| Connecting 3–5 conductors into a device | 0.17–0.21 h | TERC-derived [S32]; KFE ≈ 1.5 min per terminal [S37] |

- **Where the sources disagree:**
  - **Cable on tray.** TERC's 0.15 h/m for light NYM is 3–5× the KFE and Ensign figures. The TERC item includes insulation measurement and seems aimed at short building runs. For long tray runs we follow KFE and Ensign.
  - **Escalated public-budget prices are not norms.** The 2021 HKT-022 BoQ [S21] has been escalated ×1.7285 (4,530 → 7,830) in unit_prices.md. Dividing its labour prices by the TERC-derived norms gives implied hourly rates of about **800 Ft/h** (NYM cable, 125 Ft ÷ 0.15 h) up to **8,700 Ft/h** (tray, 3,995 Ft ÷ 0.46 h). The bidder clearly moved labour between lines, so an escalated HKT figure is one bidder's line price, not a time standard (●●○, derived here). Use those figures only for orientation.

---

## 5. Height: bands, multipliers and the access method

### 5.1 What the references say

| Reference | Base covers | Labour adders above the base | Access included? | Conf. |
|---|---|---|---|---|
| RSMeans 2016 (conduit and cable tray) [S39] | up to about 4.6 m (15 ft) | 4.6–6.1 m +10%; 6.1–7.6 m +20%; 7.6–9.1 m +25%; 9.1–10.7 m +30%; 10.7–12.2 m +35%; > 12.2 m +40%; **applied only to the quantity above each threshold** | no | ●●○ (bands matched by position in the extraction) |
| STEIGER Kalkulation 2025 (CH) [S38] | 3.5 m | on the labour share: 3.5–5 m +15%; 5–8 m +30%; 8–12 m +40%; > 12 m by agreement | **yes**: scaffold and lift rental are covered | ●●● |
| Mike Holt, EC&M 2000 (ladder) [S40] | 3.4 m | +3% at 3.7 m, rising to +25% at 6.1 m; fixed scaffold +40% plus erection labour | no | ●●● |
| NECA adjustment chart [S81, S82] | ≤ 10 ft (3 m) | Difficult (3–6 m) and Very Difficult (> 6 m) columns, each about +25% | no | ●●○ |
| TheProjectEstimate [S44] | 3 m | +10% per 1.5 m | no | ●○○ |
| Austrian LB-HT, German Bürgerle, KFE [S69, S68, S37] | 4 m / 4 m / 3 m | height priced into the unit rate or as a separate position | — | ●●● (structure only) |
| JóSzaki, luminaires [S24] | — | "> 2.5 m / high ceiling" moves a fitting from about 4,000–8,000 to 7,500–18,000 Ft (about ×1.8–2.2) | — | ●●● (a residential one-off effect: the ladder has to be brought in) |
| Hungarian electrical *magassági felár* | — | **none found** | — | gap |
| Repo factor library [S70] | — | +0.15 at 2.6–3.5 m (ladder), marked ⚑ estimate | — | ●○○ |

The sources agree on these points (height_work §2.2):

- Base units cover work up to about 3–4 m.
- Above that, labour rises about +4% to +9% per metre.
- Ladder curves climb fastest; MEWP curves are flatter but add repositioning per point.
- The access method sits on top of the height curve: hire, mobilisation, repositioning, waiting for an operator.

### 5.2 Proposed height model for the Ipari price set (●○○)

| Band | Working height (top of work) | Linear (tray, conduit, cable per m) | Point (luminaires, boxes, sockets, removals) | Typical access | Anchors |
|---|---|---|---|---|---|
| H0 | ≤ 2.6 m | 1.00 | 1.00 | floor, step ladder | NSCA "Normal" ≤ 2.4 m [S41] |
| H1 | 2.6–3.5 m | 1.10 | 1.10 | ladder, podium | repo +0.15 [S70]; NSCA "Difficult" ≤ 3.7 m [S41] |
| H2 | 3.5–6 m | 1.20 | 1.25 | tower to about 4.5 m, then scissor lift | RSMeans +10% → STEIGER +15–30% |
| H3 | 6–9 m | 1.30 | 1.40 | scissor lift (RT where the slab is poor) | RSMeans +20–25%; STEIGER +30% |
| H4 | 9–12 m | 1.40 | 1.55 | large scissor or boom lift | RSMeans +30–35%; STEIGER +40% |
| H5 | > 12 m | ≥ 1.50, quoted case by case | ≥ 1.60, quoted case by case | boom lift, method statement, rescue plan | RSMeans +40%; STEIGER "by agreement" |

Rules:

1. **Apply the factor per band to the quantity inside that band.** Take a drop from a 9 m tray to a 1.2 m box: the high run gets the H3/H4 factor, the drop gets H0/H1 [S39].
2. **The point column is higher because repositioning dominates point items.** Moving a scissor lift between points takes about 1–1.5 min when it can drive raised and 2.5–3.5 min when it must lower, drive and raise. With a client operator driven by signals, add 0.5–1 min per move (●○○ derived from Genie spec times; height_work §3).
   - On a 0.8 h high-bay, 3–4.5 min is about 6–9% of the item, which is the gap between the two columns.
3. **The factors cover slower work at height, material lifting and repositioning.** They do not cover:
   - machine hire;
   - machine delivery;
   - an operator we hire;
   - fixed scaffold erection;
   - waiting for the client's machine or operator.

   These go on their own lines (section 6).
4. **Access modifiers (the secondary driver), added in the same family as the height factor:**
   - Client forklift or MEWP driven by a client operator, point items: +0.05 (signals, waiting between moves) ●○○.
   - Ladder above H2: not priced. Ladders are a work position only where a risk assessment shows nothing safer is justified (10/2016 NGM 57. §) [S47], and the Holt ladder table stops at 6.1 m [S40].
   - Fixed scaffold: +0.40 labour plus erection and dismantling as their own line [S40].
5. **Fit with the factor library.** Express each factor as `f = factor − 1` in the K2 *Hozzáférés* family. H4 point plus the forklift modifier gives f = 0.60, under the family maximum of 0.80 and the 2.2 cap [S70]. This revises the library's "above 3.5 m = scaffold primitive" rule for the Ipari model, as KC-20 already decided.
6. **Calibrate.** Log hours per band on the first job. The H2–H4 values sit between RSMeans (access excluded) and STEIGER (access included), so they are deliberately mid-range.

### 5.3 Time elements at height (separate lines)

| Element | Value | Conf. | Source |
|---|---|---|---|
| Site induction / EHS briefing, first day | 0.5–2 h per person, billable | ●○○ | height_work §5.5 |
| Daily pre-use machine check (when we operate the machine) | 0.1–0.25 h per day | ●○○ | Prangl bills the operator's check as work time [S54] |
| Harness on and check (boom lifts only) | 2–5 min per person per ascent | ●○○ | IPAF H1 2025 [S55] |
| Waiting for a client machine or operator | billed at 50% of the rate | ●●○ | Alberti waiting at 50% [S9]; Prangl bills standing time [S54] |
| Fixed scaffold erection and dismantling | own line, hours | ●●● (rule) / ●○○ (hours) | Holt [S40] |

---

## 6. Access equipment, and lifting people on forklifts (legal)

### 6.1 The rules (all ●●● unless marked)

- **EBSZ (47/1999. (VIII. 4.) GM r.) I/8.1.7.** Unless other law provides otherwise, people may be lifted with lifting equipment only "with a supplementary device designed and certified for that purpose", or with equipment made suitable for that mode [S46].
- **10/2016. (IV. 5.) NGM r. 44. §** [S47]:
  - (1) Workers may be lifted only with equipment intended for that purpose.
  - (2) *Kivételesen* (exceptionally), for technological or damage-prevention reasons, another lifting method may be used, if the employer takes the appropriate measures and supervises.
  - (3) The operator may not leave the controls while anyone is in the carrier.
  - (4) Rescue must be planned before lifting starts.
- **EBSZ conditions when people are lifted** (●●○, from the extraction summary) [S46]:
  - an agreed signal system, including an emergency signal (III/3.3.2.3);
  - nobody under the raised carrier (III/3.3.2.6);
  - no lifting with a faulty machine (III/5.4.2);
  - no ladders inside the carrier (III/5.4.7).
- **How "exceptional" is read abroad.** The EU inspectors' SLIC guide (2018) sets a baseline: a purpose-built platform, controls manned, rescue means, inspection [S52] (●●○). UK HSE PM28 limits non-integrated forklift cages to *exceptional, occasional, unplanned* use and excludes planned work [S53] (●●○; not Hungarian law, but a useful reading of the same EU directive).
- **Who answers for what when the client provides the machine and operator.**
  - The client is the EBSZ ***üzemeltető*** (I/2.2). It answers for the machine's condition, inspections, logbook and the operator's qualification (I/3.1–3.12) [S46].
  - The operator needs a *gépkezelői jogosítvány* for the machine group (54/2021. (XI. 5.) ITM r.) [S49]:
    - 33xx: forklifts;
    - 4211: scissor lifts;
    - 4223: mobile baskets;
    - 4224: truck-mounted platforms.
  - Where employees of several employers work at once, the work must be coordinated in writing, first by the employer named in the contract (Mvt 40. § (2)) [S50].
- **Our firm stays the employer of the electricians in the basket.** Its duties:
  - risk assessment (Mvt 54. §) [S50];
  - training (Mvt 55. §) [S50];
  - PPE;
  - medical fitness for work above 2 m (33/1998 NM r.; ●●○) [S51].
- **Other thresholds:**
  - "temporary work at height" means more than 1 m of level difference (10/2016 NGM 2. § d)) [S47];
  - full edge protection on construction sites above 2 m (4/2002 SzCsM–EüM r., 4. melléklet III. 5.6) [S48].

### 6.2 Reading for the Ipari model (●○○; a written legal or munkavédelmi position is needed)

The Ipari line in the decisions file assumes large heights will be worked from the client's forklifts. Read against the law above, a **forklift work basket is defensible only if all of these hold**:

1. the basket is purpose-designed, certified and compatible with that truck;
2. the truck's manufacturer allows personnel platforms;
3. the 44. § (3)–(4) and EBSZ conditions are met: operator at the controls, signal system, rescue plan, nobody underneath;
4. on the stricter reading of 44. § (1)–(2), the use is exceptional. **A planned installation programme of tens of luminaires is a poor fit for *kivételesen*.**

What this means for the quote:

- For a planned scope, **plan a MEWP.** Accept the forklift basket only for isolated, unplanned points, and only once the client's munkavédelmi szakember confirms it in writing.
- **Assume no price advantage from the forklift.** Signals, operator waiting and the separate rescue plan add time (the +0.05 point modifier in §5.2).
- Contract wording (practice, not law):
  - name the client as *üzemeltető*;
  - state the operator's licence group;
  - state the signal method and the rescue plan;
  - state who coordinates under Mvt 40. § (2);
  - reserve waiting time as billable.

### 6.3 MEWP hire, if we have to provide the machine

| Machine | Ft/day | VAT | Conf. | Source |
|---|---|---|---|---|
| Electric scissor lift, 10 / 12 / 14 m working height | 16,000 / 18,000 / 20,000 | unknown | ●●● | rentime.hu, Budapest [S30] |
| Diesel rough-terrain scissor lift, 12 / 15 / 18 m | 28,000 / 35,000 / 40,000 | unknown | ●●● | rentime.hu [S30] |
| Operated rental terms | minimum 1 day; every started half-hour billed; billing starts at depot departure; overtime, weekends and nights extra | — | ●●● | Prangl (2018 terms) [S54] |

Pass the hire through as its own line: hire + delivery and collection + a handling markup (●○○). The client
must provide the access route and set-up ground, a first aider and its own PPE [S54]. **Pulling cable with
the machine is forbidden** under those terms.

---

## 7. Surcharges, condition factors and travel

### 7.1 Time-window surcharges (on labour)

| Window | Proposed | Conf. | Evidence |
|---|---|---|---|
| Saturday / weekend | **+30%** | ●●○ | JóSzaki and szakiweb industrial +25–30% [S7, S8] |
| Weekday evening (17–22 h) | **+33%** | ●●○ | Modul-Bake 15,000 → 20,000 after 17:00 [S11] |
| Night (22–06 h) | **+50%** | ●●○ | Alberti 20,000 → 30,000 [S9]. Statutory wage cost: night +15%, shift +30%, overtime +50% (Mt. 139–143. §) [S83] |
| Sunday / public holiday | **+100%** | ●●○ | Alberti rest day +100%, public holiday +200% [S9]; Modul-Bake +100% [S11]; statutory holiday +100% [S83] |
| Urgent: within 1 week / within 48 h | +20% / +50% | ●●○ | TST 120% / 150% (2022) [S13] |

### 7.2 Condition factors (multiply with the height factor; these are separate families)

| Condition | Factor | Conf. | Evidence |
|---|---|---|---|
| Running plant, occupied or congested floor (racking, machines, traffic) | ×1.10–1.15 | ●●○ | Craftsman: minor departures ×1.10 [S42]; Sparkquote: occupied 1.15 (norm_times §4); Field-PM: 1.15–1.30 [S78] |
| Work on existing lines (rewiring, re-pulling, working around live or occupied circuits) | ×1.30–1.50 | ●○○ | unit_prices §7; Bürgerle renovation ×1.40–1.90 [S68]; TurboAngebot Altbau +15–100% [S79]; TERC's Felújítás column [S31] |
| Large repetitive quantity (about 30 or more identical points, or long straight runs) | ×0.90–0.95 | ●○○ | Sparkquote 0.95; Craftsman up to −40% on long parallel feeders [S42]; vendor 15–25 high-bays per crew-day [S45]; unit_prices §4 (10–25%) |
| Small-job uplift (P-price) | +20% | ●●● (CH) | STEIGER [S38] |
| Lump-sum contingency (*tartalékkeret*) | 5–15% of the net price | ●●● (textbook) | BME 2018 [S65]; 191/2009 § 3 (2) p) needs written rules for using it [S59] |
| Regional: Budapest and Pest / W and central Transdanubia / Great Plain and NE | 1.00 / 0.95–1.00 / 0.85–0.90 | ●○○ | Mapei regional labour index [S73]; Profession.hu county wage demands [S71]; Trenkwalder regional wages [S72] |

### 7.3 Travel and mobilisation (kiszállás)

| Line | Proposed | Band | Conf. | Evidence |
|---|---|---|---|---|
| Mileage, round trip, per vehicle | **250 Ft/km** | 200–350 | ●●● (band) / ●●○ (pick) | Alberti 240 [S9]; KAEV 250 [S10]; Modul-Bake 280, +150 per extra technician [S11]; iparielektronikajavitas 200 [S12]; TST 250 [S13]; ielectric 350 list / 300 framework [S14] |
| Travel time | **50% of the rate** (7,500 Ft/h) | 50–100% | ●●○ | iparielektronikajavitas 13,500 travel vs 26,950 work [S12]; TST 12,500 vs 25,000 [S13] |
| Minimum call-out (small follow-up visits) | 25,000 Ft | 15,000–30,000 | ●●● | Modul-Bake [S11]; KAEV [S10]; JóSzaki industrial typical 15,000 [S7] |
| Site survey for the needs list | engineer hours at the rate, or a fixed fee | — | ●○○ | no market source (commercial_model §6) |

On a multi-day plant job, bill mileage and travel time per day actually travelled, or agree a daily
mobilisation flat fee. Lodging, where needed, is a pass-through line.

---

## 8. Proposed first price set (labour only, nettó, 2026)

Conventions:

- **Base = H0 height, new work, free floor, single-person hours.** Apply the §5.2 height factor per band, the §7.2 condition factors and the §7.1 time windows.
- Ft = norm hours × 15,000 Ft/h. If the rate changes, the hours stay.
- Material is on the client's list: clips, anchors, rod, glands, connectors.
- Consumables and tool wear are **inside** these prices (§9).
- Terminations are separate unless the row says otherwise.
- "Evidence" names the sources the value was triangulated from. The value is our own synthesis: **none of the rows is a copied TERC or Ensign figure** (section 11).

### 8.1 Containment: tray and conduit

| # | Item | Unit | Our norm h | **Ft (at 15,000)** | Band Ft | Conf. | Evidence |
|---|---|---|---|---|---|---|---|
| 1 | Wire-mesh or perforated tray ≤ 200 mm, straight run, supports separate | m | 0.37 | **5,500** | 4,500–7,000 | ●●○ | kulmelectric 4,500–8,500 [S20]; norms 0.30–0.46 h [S32, S34]; HKT escalated 6,905 [S21] |
| 2 | Tray 300–600 mm | m | 0.50 | **7,500** | 5,500–10,000 | ●○○ | Ensign width bands 0.35–0.60 h [S34]; unit_prices +20–50% |
| 3 | Ladder tray (kábellétra), 200–600 mm | m | 0.80 | **12,000** | 7,500–21,500 | ●○○ | TheProjectEstimate 1.08–1.44 h [S44] vs unit_prices 5,500–10,000; **conflicting sources, quote per job until calibrated** |
| 4 | Tray fitting (bend, tee, riser), if itemised | db | 0.33 | **5,000** | 3,750–6,750 | ●●○ | Ensign wire-tray bend 0.25–0.35 h, tee 0.33–0.45 h [S34]; unit_prices 4,000–6,000 |
| 5 | Tray support: anchor + threaded rod + bracket, or wall bracket (spacing 1.5–2.25 m as a parameter) | db | 0.30 | **4,500** | 3,000–6,750 | ●●○ | TERC-derived 0.20 h [S32]; Ensign 0.30–0.50 h [S34]; HKT escalated 3,846 [S21] |
| 6 | MÜ II rigid conduit 16–25 mm, surface, snap-in clips every 0.5–0.8 m, bends included | m | 0.12 | **1,800** | 1,100–3,300 | ●●○ | JóSzaki 1,100–1,450 [S25]; norms 0.15–0.22 h (TERC-derived, NECA, Menlo) [S32, S35, S36]; set low because the runs are long and repetitive |
| 7 | MÜ II rigid conduit 32–50 mm, surface | m | 0.19 | **2,800** | 2,000–4,350 | ●○○ | TERC-derived 0.29 at 29 mm [S32]; NECA 0.197 at 1¼" [S35]; Menlo 0.22 at 50 mm [S36] |

Cross-check: rows 1 + 5 at 1.5 m spacing give 5,500 + 3,000 = **8,500 Ft/m**, which matches the top of the
Kecskemét tray range [S20]. That range probably includes supports.

**Conflict on MÜ II conduit:** the norms (0.15–0.22 h/m ≈ 2,250–3,300 Ft) sit above the market
(1,100–1,450 Ft). The first job's logged metres per hour decide which is right.

### 8.2 Cable

| # | Item | Unit | Our norm h | **Ft** | Band Ft | Conf. | Evidence |
|---|---|---|---|---|---|---|---|
| 8 | Cable laid in open tray, ≤ 5×2.5 mm², ties included | m | 0.047 | **700** | 450–1,200 | ●●○ | KFE 0.025–0.05 h [S37]; Ensign 0.04 [S34]; Methvin 0.08 [S36]; TERC-derived 0.15 is an outlier [S32] |
| 9 | Cable in tray, 5×4 … 5×10 | m | 0.093 | **1,400** | 900–2,550 | ●●○ | KFE 5×4 0.058 h [S37]; Methvin 6 mm² 0.11 [S36]; TERC-derived 5×4 0.17 [S32] |
| 10 | Cable in tray, 5×16 … 5×35 (crew of 2–3) | m | 0.20 | **3,000** | 1,800–4,500 | ●●○ | KFE 0.117–0.165 [S37]; Methvin 0.17–0.23 [S36]; TERC-derived 0.30 [S32]; kulmelectric 2,800–4,200 [S20] |
| 11 | Single-core wires drawn into conduit, ≤ 6 mm² | conductor-m | 0.013 | **200** | 150–600 | ●●○ | JóSzaki 100–200 [S25]; NECA #12 0.014 h [S35, S84]; TERC-derived H07V-K 0.04 [S32] |
| 12 | Multi-core cable ≤ 5×2.5 pulled into conduit | m | 0.08 | **1,200** | 900–2,250 | ●●○ | TERC-derived NYM in conduit 0.15 [S32]; unit_prices 400–900 |
| 13 | Multi-core 5×4 … 5×10 pulled into conduit | m | 0.127 | **1,900** | 1,300–2,850 | ●○○ | TERC-derived 0.19 at 4–6 mm² [S32] |
| 14 | Cable clipped directly to wall or ceiling | m | 0.12 | **1,800** | 900–3,000 | ●○○ | Ensign surface-clipped 0.06–0.20 h [S34]; unit_prices 1,000–2,500 |
| 15 | Set-up per pull (drum handling, draw wire, labelling) | run | 0.25 (light) / 0.5–1.0 (heavy) | **3,750 / 7,500–15,000** | — | ●○○ | unit_prices §3 |
| 16 | Cable-end termination, 3–5 conductors ≤ 16 mm², into a device or terminal | cable end | 0.17 | **2,500** | 1,500–3,150 | ●●○ | TERC-derived 0.17–0.21 [S32]; KFE ≈ 1.5 min per terminal [S37]; HKT escalated 1,473 [S21] |

### 8.3 Luminaires

| # | Item | Unit | Our norm h | **Ft** | Band Ft | Conf. | Evidence |
|---|---|---|---|---|---|---|---|
| 17 | High-bay LED (UFO or linear), hung from an existing hook, chain or rod, plug or short pendant connection | db | 0.80 | **12,000** | 9,000–20,000 | ●●○ | norms 1.0–1.35 h [S34, S32]; vendor 0.6–1.1 person-h [S45]; JóSzaki high-ceiling 7,500–18,000, typical 14,000 [S24]; szakiweb 14,000–16,500 [S86] |
| 18 | New suspension point (anchor + rod or wire rope + hook) | db | 0.30 | **4,500** | 3,000–6,750 | ●●○ | Ensign 0.45 per drop [S34]; same as row 5 |
| 19 | Batten / linear IP65 (*por- és páramentes*) | db | 0.40 | **6,000** | 4,500–9,000 | ●●○ | Ensign 0.33–0.60 h [S34]; daibau ≤ 3 m 5,000–15,000 [S23]; HKT escalated 3,820 [S21] |
| 20 | Continuous-row trunking: rail / insert | m / db | 0.25 / 0.20 | **3,750 / 3,000** | 2,500–5,000 / 2,000–4,000 | ●○○ | unit_prices §4 (no source) |
| 21 | Outdoor floodlight on a wall or pole bracket (around the complex) | db | 0.80 | **12,000** | 11,250–15,000 | ●○○ | Ensign floodlight 0.75–1.00 h [S34] |

Height check for row 17 at H3 (7 m, point ×1.40) with the volume factor ×0.90: 12,000 × 1.40 × 0.90 =
**15,120 Ft/db**, about 1.0 person-h. That sits in the upper half of the market's "high ceiling" range
[S24] and inside the vendor's crew-day rate [S45].

### 8.4 Removal (bontás)

| # | Item | Unit | Our norm h | **Ft** | Band Ft | Conf. | Evidence |
|---|---|---|---|---|---|---|---|
| 22 | Remove old luminaire (batten or HID high-bay), make safe, lower; same lift position as the new fitting | db | 0.23 | **3,500** | 2,000–5,000 | ●●○ | TERC 71-000-1.13: 0.20 + 0.05 h, published [S31]; residential 500–4,000 [S24, S87] |
| 23 | Remove old luminaire as a separate campaign | db | 0.33 | **5,000** | 3,500–7,000 | ●●○ | as row 22 + repositioning; street-light removal 7,629–9,500 as an upper proxy [S27] |
| 24 | Remove switch or socket (small device) | db | 0.13 | **2,000** | 1,500–2,500 | ●●○ | TERC 71-000-1.11: 0.10 + 0.05 h [S31] |
| 25 | Remove industrial switch or industrial socket | db | 0.37 | **5,500** | 4,500–6,000 | ●●○ | TERC 71-000-1.12: 0.36 + 0.04 h [S31] |
| 26 | Remove small distribution or fuse board | db | 0.50 | **7,500** | — | ●●○ | TERC 71-000-1.14: 0.40 + 0.10 h [S31] |
| 27 | Remove old cable or conduit from clamps or tray | m | 0.067 | **1,000** | 600–1,500 | ●●○ | TERC 71-000-2.4: 0.04 + 0.04 h [S31]; munkadijak 600–2,500 [S26] |
| 28 | Remove old tray, supports included | m | 0.17 | **2,500** | — | ●○○ | the kulmelectric "removal = 50% of new" rule [S20] |
| 29 | Waste handling: fluorescent tubes and HID lamps are hazardous waste | lump sum | — | pass-through | — | ●○○ | removed-fitting transport ≈ 1,075 Ft/db in D.571/27/2025 [S27] |

### 8.5 Boxes, rewiring, sockets, circuits

| # | Item | Unit | Our norm h | **Ft** | Band Ft | Conf. | Evidence |
|---|---|---|---|---|---|---|---|
| 30 | New surface IP box (placement only) | db | 0.20 | **3,000** | 2,250–4,000 | ●●○ | TERC-derived 71-001-11.2.1: 0.21 h [S32] |
| 31 | Surface IP box replacement (*reboxing*): remove old box, fix new IP55/65, glands, re-terminate up to 4 cables, label | db | 0.47 | **7,000** | 5,000–9,000 | ●●○ | rows 24 + 30 + terminations [S31, S32, S37]; munkadijak 1,500–7,000 [S26]; kulmelectric 6,000–9,000 (flush) [S20] |
| 32 | Each cable entry above 4 on row 31 | db | 0.10 | **1,500** | 1,000–1,500 | ●○○ | unit_prices §6 |
| 33 | Rewire or extend an existing line | m | new-laying norm × 1.30–1.50 | rows 8–14 × 1.30–1.50 | — | ●○○ | unit_prices §7. Quote by the hour (18,500) when the extent is unknown |
| 34 | CEE socket 16/32 A, surface, cable already laid to it | db | 0.60 | **9,000** | 6,000–12,000 | ●○○ | JóSzaki one-off median 25,000 includes call-out and small cable work [S7]; munkadijak 8,000–30,000 [S26] |
| 35 | Outgoing circuit at a sub-board (gland, dress, terminate L/N/PE, breaker, label) | circuit | 0.30 | **4,500** | 3,000–6,000 | ●○○ | TERC-derived termination 0.21 h [S32]; unit_prices §8 |

### 8.6 Testing and documentation

| # | Item | Unit | **Ft** | Band Ft | Conf. | Evidence |
|---|---|---|---|---|---|---|
| 36 | First test of the new circuits plus record (*szabványossági felülvizsgálat / mérési jegyzőkönyv*), site base fee | site | **45,000** | 38,000–60,000 | ●●○ | erintes-vedelem 38,000 nettó [S28]; vbfmeres 45,000 [S29] |
| 37 | The same, per circuit | circuit | **1,500** | 800–2,000 | ●○○ | vbfmeres 600–800 (offices) [S29]; unit_prices §8 |
| 38 | Alternative: per inspection point | point | **300** | 280–300 | ●●● | erintes-vedelem [S28] |
| 39 | Method statement (*munkautasítás*) / risk assessment (*kockázatértékelés*) for site access | job | engineer hours at 18,500 | — | ●○○ | no price source (commercial_model §5) |
| 40 | As-built marked-up drawing (*megvalósulási terv*) | job | hours at the rate, scope stated | — | ●○○ | no price source |
| 41 | Needs list (*anyagigénylista / anyagkiírás*): survey + take-off + list | job | hours at the rate, or a fixed fee | — | ●○○ | no market source (commercial_model §6) |

Who may do the testing: industrial érintésvédelem testing needs a *villamos biztonsági felülvizsgáló*, and
lightning protection needs a separate *villámvédelmi felülvizsgáló* (10/2016 and 40/2017 NGM r.)
[S67]. If we do not hold the qualification, subcontract the testing and pass it through with a handling
markup. Industrial clients often bundle ÉV + EBF + VV inspections into one package [S66].

### 8.7 Worked example (illustrative, no real job)

Scope: 30 high-bays at 7 m replacing 30 old fittings (same lift position); 150 m of MÜ II 20 at 4.5 m with
NYM 3×1.5 pulled in; 10 IP boxes replaced at 4.5 m; a 2-person crew; 60 km away. Volume factor ×0.90 on the
luminaire lines.

| Line | Calculation | Ft |
|---|---|---|
| High-bay install (row 17) | 12,000 × 1.40 × 0.90 × 30 | 453,600 |
| Removal (row 22) | 3,500 × 1.40 × 0.90 × 30 | 132,300 |
| MÜ II 20 (row 6) | 1,800 × 1.20 × 150 | 324,000 |
| NYM pulled into conduit (row 12) | 1,200 × 1.20 × 150 | 216,000 |
| Box replacement (row 31) | 7,000 × 1.25 × 10 | 87,500 |
| **Labour subtotal** | ≈ 81 person-hours, about 5 crew-days | **1,213,400** |
| Testing (rows 36–37) | 45,000 + 10 × 1,500 | 60,000 |
| Induction (§5.3) | 2 persons × 1.5 h × 15,000 | 45,000 |
| Mileage (§7.3) | 5 days × 120 km × 250 | 150,000 |
| Travel time (§7.3) | 5 days × 2 persons × 1.5 h × 7,500 | 112,500 |
| **Total, nettó** | VAT per §10 | **1,580,900** |

Mileage, travel time and induction make up about a fifth of this total (307,500 of 1,580,900 Ft). On a remote plant they move the result more than
any single unit price does.

---

## 9. Margin and consumables

- **Keep three layers visible in the calculator** (●○○, commercial_model §1):
  - (a) a cost rate per hour, using the KBM structure;
  - (b) a profit percentage on top;
  - (c) separate lines for consumables, documentation and mobilisation.

  Do not hide (b) inside (a).
- **Margin at the proposed rate** (●●○; cost = 8,683 Ft/h subtotal ÷ utilisation, from scenario C in §3.2):

| Billable utilisation | Cost Ft/h | Margin at 15,000 | Margin at 18,500 |
|---|---|---|---|
| 60% | 14,472 | 3.5% | 21.8% |
| 65% | 13,360 | 10.9% | 27.8% |
| 70% | 12,404 | 17.3% | 33.0% |

  - The lever is billable hours, more than the rate itself. This is why waiting time, induction time, needs-list hours and travel time must be billed, not absorbed.
  - The 8,683 subtotal uses the decree's large-firm overhead lines (1,849 Ft/h for administration). An owner-operator's real overhead will differ, so redo this calculation with the firm's own books.
- **Consumables and tool wear.** No Hungarian source states a typical percentage for electrical work (a gap). The only sourced figure is the KBM annex: consumables and site energy 110 + tool use 32 + depreciation 93 = **235 Ft/h, ≈ 3.0% of the 7,830 rate** (●●○ derived from [S1]). Construction-wide averages likely understate an electrician who drills overhead all day.
  - Proposed allowance: **3–5% of labour, built into the unit prices and stated in the quote** (●○○), for example: *"az egységárak a szereléshez szükséges fogyóanyagot és szerszámhasználatot tartalmazzák; a beépülő anyag (bilincs, dűbel, menetes szál, tömszelence, összekötő) a Megrendelő anyaglistáján szerepel"*.
  - Calibrate from purchase records.
- **Financing cost of payment terms** (●○○; assumes a 10% annual cost of money):
  - 30 days ≈ 0.8% of the invoice;
  - 60 days ≈ 1.6%;
  - a 5% retention held 12 months ≈ 0.5% of the contract.

---

## 10. VAT, contract, insurance, payment terms and other legal points

### 10.1 VAT: 27% or reverse charge (fordított adózás)

- **Rule.** Áfa tv. 142. § (1) b): reverse charge applies to construction-installation work (*építési-szerelési munka*; electrical installation included since 2023-01-01) aimed at creating, extending, altering or demolishing a property, **only where that work is tied to an official permit or a notification to an authority** [S56, S57] (●●●).
- **Conditions.**
  - Both parties are domestic taxable persons, and neither is *alanyi adómentes* (142. § (3); ●●○ via a summary, not checked against the statute).
  - The **recipient declares the permit status in advance and in writing**, and carries the liability for that declaration (NAV 2026/4, published 2026-03-30) [S56] (●●●).
- **Scope details (NAV 2026/4)** [S56]:
  - The permit need not be a building permit; a *településképi engedély* counts, for example.
  - Permits for related matters do not count (waste handling, occupational safety, skills certification), and neither do permits issued after the work, such as the *használatbavételi engedély*.
  - A permit covering **part** of the project is enough. Reverse charge then runs along the subcontracting chain for that part.
  - The treatment is decided per performance, partial performances included. The parties may apply reverse charge to the whole transaction.
  - Maintenance and repair are not mentioned.
- **Practice.** A VAT-registered electrical company doing non-permit work for companies "always invoiced with 27%" (Adózóna reader question, 2023) [S58] (●●○; the expert answer is paywalled).
- **For the Ipari model:**
  - Default the quote to **nettó + 27% ÁFA**. Add a clause: *"Amennyiben a munka hatósági engedélyhez vagy bejelentéshez kötött, a Megrendelő ezt a szerződéskötés előtt írásban nyilatkozza; ebben az esetben a számlázás az Áfa tv. 142. § (1) b) szerint fordított adózással történik."*
  - Expect reverse charge when we subcontract on a permit-bound new hall or extension.
  - A labour-only scope does not change the test.
  - Reverse charge improves our cash flow: we do not pre-finance VAT on unpaid invoices (●○○).
  - The needs-list or design service, if invoiced on its own, is probably 27% either way (●○○, not verified).

### 10.2 Contract form and pótmunka (191/2009. (IX. 15.) Korm. r., version 2026-04-01) [S59]

- **The written contract must state how pótmunka and többletmunka are settled** (§ 3 (2) j)). These are defined by reference to Ptk. 6:244 (§ 2 (6)–(7)). A claim is raised and justified in the e-napló where one is kept (§ 7 (2) k)). (●●●)
- **The recommended hybrid** (●○○):
  - an ***egységáras*** (unit-price) base scope taken from our needs list, settled on measured quantities (*felmérési napló*);
  - a ***rezsióradíjas*** hourly rate (18,500) for pótmunka and items that cannot be planned;
  - an ***átalányáras*** (lump sum) only for tightly defined scopes, with a 5–15% contingency.
- **Subcontracting.** The subcontract names the main contractor and the contract number (§ 3 (3)). The performance certificate (*teljesítésigazolás*) is due within 15 working days of our performance notice (§ 13 (3) m)). (●●●)
- **e-napló and kivitelezési dokumentáció.** The *kivitelezési dokumentáció* is required for permit- or notification-based works (§ 22 (1)). The e-napló threshold for non-permit electrical work was **not verified** (a gap).
- **Registration.** A contractor may take on construction work only if the **MKIK névjegyzék** lists that activity for it (§ 12 (1)). The insurer's certificate in the application may be at most 30 days old (§ 21/F). (●●●)

### 10.3 Mandatory contractor liability insurance (kivitelezői felelősségbiztosítás)

- In force since **2025-01-15**, for TEÁOR 41.00 / 42.00 / 43.00 contractors, egyéni vállalkozók included; it covers employees and subcontractors [S60, S59] (●●●).
- It covers personal injury and property damage, *sérelemdíj* included (§ 21/C), on a claims-made basis (§ 21/E).

| Annual net income (previous year) | Minimum per event | Minimum aggregate |
|---|---|---|
| ≤ 100M Ft (a new contractor also starts here) | 20M Ft | 40M Ft |
| 100M–500M Ft | 50M Ft | 100M Ft |
| 500M–2bn Ft | 100M Ft | 200M Ft |

- **Premium: no figure found** (a gap). Spread the premium and the registration cost over annual billable hours, not over one quote.
- Industrial clients may ask for higher limits than the statutory minimum (practice, ●○○).

### 10.4 Payment terms and retention

- Default due date: **30 days** from receipt of the invoice (Ptk. 6:130 (1)). B2B terms **over 60 days can be challenged** [S61] (●●○; 2013-era summaries, current wording not checked).
- Late payment: interest at the central bank base rate + **8 percentage points** [S62], plus a **40 EUR** *behajtási költségátalány* that cannot be excluded in advance (Ptk. 6:155) [S63] (●●○).
- Retention: **5% of net partial invoices** is a common practice example [S64]; a court case shows 10% [S85] (●●○, practice, not law).
- Proposed terms (●○○):
  - 15–30-day payment;
  - partial invoices on measured progress, weekly or every two weeks, so a crew does not pre-finance a whole hall;
  - no retention, or at most 5% with a written release date;
  - framework clients: list rate −10–15%, matching the ielectric pattern [S14].

### 10.5 Safety and site paperwork that costs time

- Mvt 40. § (2): written coordination where several employers work at once [S50] (●●●).
- Our own risk assessment (Mvt 54. §) and training (Mvt 55. §) [S50] (●●●).
- Plant-specific inductions, work permits (*munkavégzési engedély*) and hot-work permits come from the host's rules (practice).
- Bill induction and permit waiting as in §5.3.

---

## 11. Licence limits on norm sources (TERC, Ensign)

- **TERC V.I.P. licence (2024-07-01)** [S33]:
  - clause 16: no copying beyond one's own backup, and *"adatbázis- (adattár-) építési tevékenységet nem végezhet"* (no database-building);
  - clause 19: no reverse engineering, and the database may not be passed on "bármilyen formában" (in any form).

  The TERC book and ETALON print the same norms.
- **Ensign Electrical Labour Times Guide 2024** [S34], section 3.1: no copying into "any type of software or database".
- **Consequences for the Kincstár** (●○○; a reading of the licence, not legal advice):
  1. **Do not bulk-load TERC or Ensign tables into the Kincstár.** This includes the norms recovered from the Mórahalom budget, which are TERC norms underneath, and the Ensign width tables.
  2. The price set in section 8 stores **our own synthesised hours**. Each is a rounded value triangulated from several sources and cited with its evidence. A few TERC or Ensign values appear in this report as **cross-check citations**, which is ordinary quotation. Keep it to that: one value per task as evidence, not a mirrored table.
  3. Use TERC (a single ETALON subscription, 17,250 Ft + ÁFA) **job by job** to spot-check a few critical items: perforated tray, ladder tray, 71-010 high-bay luminaires. Do not load the results as observation rows.
  4. The TERC demolition values from the free IX/1 sample page [S31] are published by TERC itself. They are still TERC data: cite them, do not mirror them.
  5. **The first job's logged hours are the licence-clean source** that should replace the external anchors over time.

---

## 12. Gaps and what would close them

| Gap | Effect on the price set | How to close it |
|---|---|---|
| No public 2024–2026 priced industrial BoQ (hall lighting, warehouse electrical) | unit prices rest on norms, residential-leaning lists and a 2021 BoQ | EKR document search with a login ("csarnok világítás korszerűsítés", "LED csarnokvilágítás", "kábeltálca" + "árazott költségvetés") |
| No Hungarian electrical height surcharge, and no peer-reviewed productivity-at-height study | the H2–H5 factors are ●○○ | log hours per band on the first job; NECA MLU score sheet; KFE / StLB-HT Höhenzuschlag (paywalled) |
| Ladder tray, perforated tray and high-bay norms in TERC 71-001-43/44 and 71-010 | rows 1, 3 and 17 | one ETALON lookup (spot check only, §11) |
| Market vs norm conflicts (MÜ II conduit, ladder tray, cable on tray) | bands are wide | first-job metres per hour |
| No sourced consumables percentage or tool-wear charge | the 3–5% is an estimate | the firm's own purchase records |
| No contractor liability insurance premiums | overhead line unknown | an insurer quote |
| Whether and how contractors charge for the needs list | row 41 | ask peers; record our own hours |
| No B2B day or team rate published; no county breakdown of industrial rates | day rate and regional factor derived | the vrg-piacmero dataset, peer quotes |
| e-napló duty for non-permit electrical work (191/2009, later sections not read) | contract admin time | read 191/2009 in full on njt |
| Statute wording of Áfa tv. 142. § (3), Ptk. 6:130 (2)–(3) and 6:155 not checked against njt | legal clauses | check on njt.jog.gov.hu |
| Whether a given plant retrofit needs a permit or notification under the 2023. évi C. tv. framework | VAT regime | ask the client's engineer for the permit status in writing, per job |
| Forklift-basket legality for planned work | the access plan | a written munkavédelmi position (client and our own advisor) |
| Validity and renewal of 54/2021 licences (4211, 4223, 33xx); 33/1998 annex wording | operator checks | read the decrees on njt |
| JóSzaki and szakiweb share one dataset; many portal figures have no VAT basis | market bands may be off by 27% | count them once; prefer nettó-stated lists (Alberti, Modul-Bake) |

---

## 13. Sources

All were accessed for the underlying notes on or before 2026-11-16. Each row says which note holds the detail.

**Hungarian law and official sources**
- [S1] 4/2026. (VII. 10.) KBM rendelet (rezsióradíj 7,830 Ft/h and Annex 1) — https://njt.jog.gov.hu/jogszabaly/2026-4-20-9J (labour_rates, commercial_model)
- [S2] 44/2024. (XII. 20.) ÉKM rendelet (6,764 Ft/h) — https://njt.jog.gov.hu/jogszabaly/2024-44-20-8X
- [S3] 426/2025. (XII. 23.) Korm. r. (minimum wages 2026) — https://njt.jog.gov.hu/jogszabaly/2025-426-20-22
- [S46] 47/1999. (VIII. 4.) GM r. (EBSZ) — https://njt.jog.gov.hu/jogszabaly/1999-47-20-83 (height_work)
- [S47] 10/2016. (IV. 5.) NGM r. (work equipment) — https://njt.jog.gov.hu/jogszabaly/2016-10-20-2X
- [S48] 4/2002. (II. 20.) SzCsM–EüM r. — https://njt.jog.gov.hu/jogszabaly/2002-4-20-85
- [S49] 54/2021. (XI. 5.) ITM r. (operator licences) — https://njt.jog.gov.hu/jogszabaly/2021-54-20-7Q
- [S50] 1993. évi XCIII. tv. (Mvt) — https://njt.jog.gov.hu/jogszabaly/1993-93-00-00
- [S51] 33/1998. (VI. 24.) NM r., via 36/2024 KIM — https://njt.jog.gov.hu/jogszabaly/2024-36-20-8O
- [S56] NAV adózási kérdés 2026/4 — https://nav.gov.hu/ado/adozasi_kerdes/20264.-adozasi-kerdes---hatosagi-engedelyhez-es-bejelenteshez-kotottsegre-vonatkozo-feltetel-a-belfoldi-forditott-adozas-ala-tartozo-ugyletek-eseteben
- [S57] NAV adózási kérdés 2022/10 — https://nav.gov.hu/ado/adozasi_kerdes/2022_10._Adozasi_kerdes_-_A_belfoldi_forditott_adozas_ala_tartozo_epitoipari_szolgaltatasok_korenek_meghatarozasa_2023._januar_1-jetol
- [S59] 191/2009. (IX. 15.) Korm. r. (version 2026-04-01) — https://njt.jog.gov.hu/jogszabaly/2009-191-20-22
- [S83] Mt. (2012. évi I. tv.) 139–143. §, as summarised by adozona.hu and penzcentrum (labour_rates §2.2)

**Trade bodies, press, wages**
- [S4] economx, ÉVOSZ wage survey 2026 — https://www.economx.hu/ingatlan/kereset-epitoipar-magyar-berek-fizetes/
- [S5] penzcentrum (KSH electrician wage 2025) — https://www.penzcentrum.hu/karrier/20260708/milliokat-erhet-ez-a-munkahelyvaltas-magyarorszagon-diploma-nem-kell-rengeteg-embert-keresnek-az-ai-sem-valtja-ki-1201705
- [S6] ÉVOSZ-MAKÉSZ 2025 — https://evosz-makesz.hu/2025-evi-ajanlott-minimalis-epitoipari-rezsioradij-6-764-ft-ora-lett/ ; kp.hu — https://kp.hu/mit-jelent-a-minimalis-epitoipari-rezsioradij/
- [S71] Profession.hu — https://www.profession.hu/fizetesek/villanyszerelo ; https://www.profession.hu/fizetesek/elektromos-karbantarto
- [S72] Trenkwalder/RSM via adozona — https://adozona.hu/altalanos/Trenkwalder_RSM_Hungary_oraber_fizikai_munk_DN67F0
- [S73] VG / Mapei regional survey — https://www.vg.hu/hirdetes/2026/04/megfordult-a-trend-ismet-nott-a-szakemberhiany
- [S75] Adózóna 2022 (the 2021 rate of 4,530) — https://adozona.hu/altalanos/Ennyi_lesz_a_minimalis_epitoipari_rezsiorad_L7Q6XJ
- [S76] ado.hu, 2026 rate — https://ado.hu/ado/2024-hez-kepest-16-szazalekkal-emelkedik-a-minimalis-epitoipari-rezsioradij/
- [S80] ÉVOSZ EKTR study — https://evosz.hu/data/dokument/EKTR-epit-ber-koltsegtervezesi-folyamata-tanulmany.pdf
- [S65] BME, Az építési ár és a költségvetés, 2018 — http://www.ekt.bme.hu/Ujkiv1/Epitesi-ar2018-10-25.pdf

**Price portals and contractor price lists**
- [S7] JóSzaki ipari villanyszerelés — https://joszaki.hu/arak/ipari-villanyszereles
- [S8] szakiweb ipari — https://szakiweb.hu/ipari-villanyszereles-arak
- [S9] Alberti Electric (nettó, from 2026-01-01) — https://albertielectric.com/arlista/
- [S10] KAEV — https://www.kaevvillanyszereles.hu/
- [S11] Modul-Bake — https://modulbake.hu/szerviz-bejelentes/
- [S12] iparielektronikajavitas — https://iparielektronikajavitas.hu/szolgaltatasaink/
- [S13] TST Machine (2022) — https://www.tstmachine.hu/elerhetoseg/cegtortenet/szolgaltatasok
- [S14] ielectric framework template — https://ielectric.hu/dokumentumok/keretszerzodes-negyedeves
- [S15] JóSzaki villanyszerelés — https://joszaki.hu/arak/villanyszereles
- [S16] Hoanderbau — https://hoanderbau.hu/lakasfelujitas-arak/villanyszereles
- [S17] arlexikon — https://arlexikon.hu/mennyibe-kerul-a-villanyszerelo-oradija-2026-ban/
- [S18] csaba-villszer — https://csaba-villszer.hu/hu/post/villanyszereles-arak
- [S19] T-vill — https://www.t-vill.hu/arak/
- [S20] kulmelectric (Kecskemét, 2025-12) — https://kulmelectric.hu/villanyszerelo-kecskemet-hibaelharitas-villanyszerelo-kecskemet-arak-kulcsar-mihaly/
- [S23] daibau — https://www.daibau.hu/arak/villanyszerelo_villanyszereles
- [S24] JóSzaki lámpa felszerelés — https://joszaki.hu/arak/lampa-felszereles
- [S25] JóSzaki falon kívüli villanyszerelés — https://joszaki.hu/arak/falon-kivuli-villanyszereles
- [S26] munkadijak.hu (self-described AI guide price; low confidence) — https://munkadijak.hu/epitoipar/villanyszereles
- [S28] erintes-vedelem.hu — https://erintes-vedelem.hu/index.php/arak
- [S29] vbfmeres.hu — https://vbfmeres.hu/villamos-biztonsagi-felulvizsgalat-arak-reszletes-dijszabas/
- [S30] rentime.hu scissor lifts — https://rentime.hu/ollos-emelok
- [S54] Prangl operated-rental terms (2018) — https://www.prangl.hu/fileadmin/content/AGBs/HU/Prangl_AGBs_Arbeitsbuehnen__Stapler_und_andere_selbstfahrende_Geraete_MIT_Bedienungspersonal_Stand_04_2019_HU.pdf
- [S74] VinczElectric — https://vinczelectric.hu/arlista/
- [S77] VBF Letkés — https://villanyszereles-dunakanyar.hu/villanyszereles-erintesvedelem-vbf-letkes/
- [S86] szakiweb lámpa szerelés — https://szakiweb.hu/lampa-szereles-arak
- [S87] Kristófvill — https://kristofvill.hu/arlista

**Public budgets and decisions**
- [S21] HKT-022/2021 priced BoQ — https://kereso-core.kozbeszerzes.hu/data/dokumentumtar/64768/304c5e4c-26dc-4565-a326-cf624231a4d9.pdf
- [S22] BKSZTT works contract 2024 — https://kereso-core.kozbeszerzes.hu/data/dokumentumtar/136118/cbaf73ba-9abc-4c52-8030-6a55a7a91dda.pdf
- [S27] Döntőbizottság D.571/27/2025 (street lighting) — https://atlatszo.hu/wp-content/uploads/2026/02/D.571-27-2025._hatarozat.pdf
- [S32] Mórahalom tanhotel priced TERC budget (2023-01), the norm derivation — https://www.morahalom.hu/msite/200/tanhotel-befejezes.pdf
- [S66] MÁV ÉV + EBF + VV procurement — https://beszerzes.mavcsoport.hu/sites/default/files/upload/public-procurement/document/public/13548-12020mav_puspokladany_evebfvv_felulvizsgalat-ajanlatteteli_felhivas_mellekletek.pdf

**Norm collections and estimating references**
- [S31] TERC ÖN IX/1 sample (71-000 demolition norms) — https://www.terc.hu/documents/IX_1.pdf ; volume list https://www.terc.hu/oldal/kotetkiosztas-mintaoldalak
- [S33] TERC V.I.P. licence 2024-07-01 — https://terc.hu/documents/TERC_VIP_licencszerzodes_20240701.pdf ; products https://www.terc.hu/termek/terc-vip-bronz-free
- [S34] Ensign Electrical Labour Times Guide 2024 (licence-restricted) — https://ensignonline.co.uk/wp-content/uploads/2024/05/Ensign-Software_Electrical-Labour-Times-Guide-2024.pdf
- [S35] NECA MLU 2025–2026 via Champion Fiberglass — https://championfiberglass.com/neca-labor-rates/
- [S36] Methvin — https://methvin.co/production-rates/mechanical-electrical/cable/cabling-and-conduits/ ; Menlo — https://menlo-academy.com/labour-factors/
- [S37] KFE Buchausgabe sample (Stand 7/2014) — https://www.kfe-service.de/downloads/downloadcenter/KFE-Buchausgabe/kfe_buch_muster_l.pdf
- [S38] STEIGER Kalkulation 2025 — https://www.asteigerag.ch/userfiles/file/Download/PDF/Informationen%20zu%20den%20Kalkulationsunterlagen%202024.pdf
- [S39] RSMeans Electrical Change Order Cost Data 2016 (readable copy) — https://pdfcoffee.com/rsmeans-electrical-change-order-5-pdf-free.html
- [S40] Mike Holt, "Adjusting Labor Units the Smart Way", EC&M 2000 — https://www.ecmweb.com/content/adjusting-labor-units-smart-way
- [S41] NSCA Labor Installation Standard 2022 — https://assets.noviams.com/novi-file-uploads/nsca/pdfs-and-documents/Industry-Research/311-2022-LIS-Labor-Installation-Standard-100722-FNL.pdf
- [S42] Craftsman National Electrical Estimator, 2018 preview — https://craftsman-book.com/media/static/previews/2018_NEE_book_preview.pdf
- [S44] TheProjectEstimate — https://www.theprojectestimate.com/cable-tray-installation-man-hours/ ; https://www.theprojectestimate.com/electrical-installation-manhours/
- [S45] 1000bulbs blog (vendor) — https://blog.1000bulbs.com/home/best-commercial-led-high-bay-fixtures
- [S68] Bürgerle Handbuch Montagezeiten — https://www.montagezeiten.de/Portals/0/PDF-Dokumente/Handb%C3%BCcher/Handbuch%20Arbeitszeiten.pdf
- [S69] Austrian LB-HT 014 LG11 Beleuchtung — https://www.bmwet.gv.at/dam/jcr:80426870-6ee6-4cb8-a7ef-7fca8a073a08/HT-014-LG11%20-%20Beleuchtung.pdf
- [S78] Field-PM (illustrative) — https://www.field-pm.com/charts/electrical-labor-units
- [S79] TurboAngebot 2026 — https://turboangebot.de/ratgeber/montagezeiten-elektro-kalkulieren
- [S81] NECA labour adjustment chart — https://electricalestimating101.com/wp-content/uploads/2022/03/Estimating-101-NECA-LABOR-ADJUSTMENT-CHART.pdf
- [S82] D. Kiper, EC&M 2018 — https://www.ecmweb.com/construction/estimating/article/20903843/understanding-labor
- [S84] Mike Holt, EC&M (NECA #12 THHN) — https://www.ecmweb.com/content/article/20885941/let-labor-hours-lead-the-way
- Sparkquote height and quantity factors: a company example quoted in norm_times §4, no URL in the notes.

**Safety practice abroad**
- [S52] SLIC 2018 guide, via EU-OSHA — https://osha.europa.eu/en/legislation/guidelines/load-lifting-equipment-used-lift-workers-national-practices-when-using-forklift-truck
- [S53] HSE PM28 — https://www.hse.gov.uk/pubns/pm28.htm
- [S55] IPAF H1 Fall protection (2025) — https://www.ipaf.org/sites/default/files/2025-06/IPAF%2042021%20-%20H1%20Fall%20Protection%20%28H1%20TE-19-0425-2-en%29_0.pdf

**Tax, contract and payment practice**
- [S58] Adózóna reader question, 2023-02-17 — https://adozona.hu/kerdesek/2023_2_17_Villanyszerelesi_ceg_szamlazasa_edb
- [S60] Bankmonitor, mandatory contractor insurance — https://bankmonitor.hu/mediatar/cikk/uj-kotelezettseg-az-epitoiparban-kotelezo-kivitelezoi-felelossegbiztositas
- [S61] Nemzeti Cégtár, Ptk. changes — https://www.nemzeticegtar.hu/hirek/ptk-valtozas-tajekoztato-2 ; Economx 2013 — https://www.economx.hu/vallalatok/2013/03/16/csuszik_a_hatarido_mennyit_lehet_kesni_a_szamlak_fizetesevel-547955/
- [S62] WTS Klient newsletter 2014/1 — https://wtsklient.hu/wp-content/uploads/2016/12/hu_wts-newsletter-1-2014-hu-20140204-2.pdf
- [S63] Adózóna, the 40 EUR flat fee — https://adozona.hu/altalanos/Le_lehet_mondani_a_40_euros_koltsegatalanyr_NXJU3O
- [S64] Adózóna, retention practice — https://adozona.hu/cimke/j%c3%b3l+teljes%c3%adt%c3%a9s
- [S85] Adózóna jogtár IH 2024.28 — https://adozona.hu/jogtar/599255_IH_202428_BANKGARANCIA_LEHIVASANAK
- [S67] MEE VET, A felülvizsgálatok rendje — https://www.meevet.mee.hu/kcfinder/upload/files/fam-es-biztonsag-felulvizsgaloi-tagozat/A-felulvizsgalatok-rendje.pdf

**Internal**
- [S70] `Calculator/komplexitas_faktorkonyvtar_v1.md`, K2 Hozzáférés, line 71 (+0.15 at 2.6–3.5 m, marked ⚑ estimate; family maximum 0.80; cap 2.2)
- Decisions KC-16 to KC-20: `Calculator/DECISIONS_kincstar_2026-11-15.md`
