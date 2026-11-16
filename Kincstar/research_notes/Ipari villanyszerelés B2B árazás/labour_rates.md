# Labour rates for industrial electrical installation work in Hungary, B2B (2025–2026)

Research notes for the first price set of the "Ipari (B2B)" commercial model.
Compiled 2026-11-16. Scope: Hungary only, labour only, industrial and commercial clients
(plants, warehouses, logistics halls, factory complexes) compared with private (lakossági) clients.
No client or job was searched.

**Legend for each number**
- **VAT basis:** `nettó` = without VAT; `bruttó` = including 27% VAT; `unknown` = the source does not say. The source never used "ÁAM" (VAT-exempt), so that label does not appear below.
- **Confidence:** `measured` = stated directly by the source; `derived` = calculated here from sourced numbers (the method is shown); `estimate` = the source's own estimate or forecast, or an assumption made here.
- **Proxy:** `no` = the same kind of work; `yes` = the nearest comparable only (for example industrial electronics or machine service, construction as a whole, or a general wage).

**Method note.** The deep-research `researcher.md` instructions could not be read: the session blocks reads outside the working directories. These notes follow ordinary sourced-research practice. I read the primary decrees (njt.jog.gov.hu) directly. Portal figures (JóSzaki, szakiweb, arlexikon and others) are self-reported or editorial and often do not say whether they include VAT. Treat them as indications of the market, not as statistics.

---

## 0. Headline: suggested seed values for the Ipari (B2B) model

All values are nettó, labour only, per person, for 2026. They are derived from the sections below and are not quoted from any single source.

| Parameter | Low | Typical | High | Basis |
|---|---|---|---|---|
| Legal reference floor (rezsióradíj) | 7 830 Ft/h | — | — | 4/2026 KBM decree, §1 |
| Bottom-up cost-plus at a market wage, 2–20% profit | 10 600 Ft/h | 11 400 Ft/h | 12 500 Ft/h | §3, using the decree's structure with the 2026 ÉVOSZ skilled-worker wage |
| Industrial weekday install / maintenance rate | 12 000 Ft/h | 15 000–18 500 Ft/h | 25 000 Ft/h | §4: JóSzaki/szakiweb, Alberti, Modul-Bake |
| Industrial fault-finding / service call rate | 15 000 Ft/h | 20 000 Ft/h | 27 000 Ft/h | §4: Alberti, iparielektronikajavitas, TST, ielectric |
| Live-line work (FAM) | — | 35 000 Ft/h | — | §4: Alberti |
| Day rate, one person, 8 h | 96 000 Ft | 120 000–148 000 Ft | 200 000 Ft | derived: 8 × the hourly band |
| Day rate, 2-person crew, 8 h | 192 000 Ft | 240 000–296 000 Ft | 400 000 Ft | derived: 2 × the day rate |
| Mileage (km díj), round trip | 200 Ft/km | 250–280 Ft/km | 350 Ft/km | §6 |
| Travel time | 50% of the hourly rate | 12 500–13 500 Ft/h | — | §6 |
| Minimum call-out | — | 25 000 Ft | — | §6: Modul-Bake, KAEV |
| Out-of-hours surcharge | +25% (weekend) | +50% (night) / +100% (Sunday or holiday) | +200% (holiday, Alberti) | §7 |
| Premium of industrial over private rates (net to net) | ×1.3 | ×1.5 | ×2.0 | §9, derived |

---

## 1. Official floor: the recommended construction rezsióradíj (ajánlott építőipari rezsióradíj)

The rezsióradíj is the full cost of one active labour hour: wage, supplements, contributions, site and admin overhead, unproductive time and a small profit. It excludes materials, transport, machinery and design (207/2008. (VIII. 27.) Korm. rendelet, 18. §, as summarised by SzabóGalambos).

**How it is set.** The Építőipari Ágazati Párbeszéd Bizottság (ÉÁPB, the construction sector dialogue committee) makes a recommendation; ÉVOSZ sits on the ÉÁPB and runs the annual cost survey of its member firms. The minister then sets the rate by decree.

**How it is used.** It is the benchmark in public procurement for spotting an abnormally low bid (aránytalanul alacsony ár), applied since 2013-07-01. ÉVOSZ also presents it to clients as a check on whether a quoted rate is realistic (ado.hu, 2026-07-16). It is a floor, not a market price.

### 1.1 Time series

| Year in force | Value | Unit | Decree / source | VAT | Confidence | Proxy | URL |
|---|---|---|---|---|---|---|---|
| 2019 | 3 696 | Ft/h | VG/adozona (Economx: 3 730) | nettó | measured (sources differ) | yes, all construction | https://adozona.hu/munkajog/Dragulnak_az_epitoipari_munkak_ennyi_lesz_a_GOVEDO |
| 2020 | 4 165 | Ft/h | ITM draft decree (2020-06-17) | nettó | measured | yes | same |
| 2021 | 4 530 | Ft/h | ITM | nettó | measured | yes | https://adozona.hu/altalanos/Ennyi_lesz_a_minimalis_epitoipari_rezsiorad_L7Q6XJ |
| 2022 | 5 070 | Ft/h | ÉVOSZ calculation (no decree issued) | nettó | measured | yes | same |
| 2023-10-10 → 2024-12-24 | 5 856 | Ft/h | 18/2023 ÉKM rendelet | nettó | measured | yes | https://njt.jog.gov.hu/jogszabaly/2023-18-20-8X |
| **2024-12-25 → 2026-07-14 (all of 2025)** | **6 764** | Ft/h | **44/2024. (XII. 20.) ÉKM rendelet** | nettó | measured | yes | https://njt.jog.gov.hu/jogszabaly/2024-44-20-8X |
| **from 2026-07-15** | **7 830** | Ft/h | **4/2026. (VII. 10.) KBM rendelet** | nettó | measured | yes | https://njt.jog.gov.hu/jogszabaly/2026-4-20-9J |

- No separate decree was issued for 2025. The 6 764 rate covered the whole year (ado.hu: https://ado.hu/ado/2024-hez-kepest-16-szazalekkal-emelkedik-a-minimalis-epitoipari-rezsioradij/ ; ÉVOSZ-MAKÉSZ, 2025-02-02: https://evosz-makesz.hu/2025-evi-ajanlott-minimalis-epitoipari-rezsioradij-6-764-ft-ora-lett/).
- From 6 764 to 7 830 is +15.8%, which the sources round to +16%. The drivers named are the +14% guaranteed minimum wage (over two years), supplements, admin and site management, protective equipment, site setup, banking and liability insurance (ado.hu).

### 1.2 Composition of the 2026 rate: 4/2026 KBM, Annex 1 (built from firms' 2026 data)

Values in Ft per active hour, nettó, measured.

| Line | Item | Ft/h |
|---|---|---|
| 2 | Base wage (373 200 Ft guaranteed minimum wage ÷ 174 h) | 2 145 |
| 3 | Supplements, additional pay | 738 |
| 4 | Employer contribution (SZOCHO 13%) | 393 |
| 5 | Lodging | 40 |
| 6 | Group transport | 500 |
| 7 | Protective clothing and equipment | 30 |
| 8 | Workplace social services | 102 |
| 9 | Occupational health | 128 |
| 10 | Safety (munkavédelem) | 40 |
| 11 | Administration, site management | 1 849 |
| 12 | Consumables, site energy | 110 |
| 13 | Mobilisation, site setup, temporary facilities | 25 |
| 14 | Tool use | 32 |
| 15 | Depreciation | 93 |
| 16–18 | Forms, postage, telephone | 6 + 5 + 8 |
| 19 | Bank costs | 30 |
| 20 | Quality assurance, environment | 4 |
| 21 | Local business tax 2% / innovation levy 0.3% | 113 / 1 |
| 22 | Insurance | 20 |
| **23** | **Subtotal, lines 2–22** | **6 412** |
| 24 | Productivity | 86.78% |
| 25 | Unproductive hours (line 23 × 0.1322) | 848 |
| 26–27 | Downtime 6.50% (line 23 × 0.065) | 417 |
| 28–29 | Expected profit 2% of (23 + 25 + 27) | 154 |
| **30** | **Total** | **7 830** |

Breakdown of the 6 412 subtotal:
- Personnel (lines 2–4): 3 276
- Admin and management (line 11): 1 849
- Everything else (lines 5–10 and 12–22): 1 287

### 1.3 Composition of the 2025 rate: 44/2024 ÉKM, Annex (built from 2023 data)

All values measured, nettó.

| Line | Item | Ft/h |
|---|---|---|
| 2 | Base wage (326 000 Ft guaranteed minimum wage ÷ 174 h) | 1 874 |
| 3 | Supplements | 605 |
| 4 | SZOCHO 13% | 322 |
| 11 | Admin, site management | 1 580 |
| 23 | Subtotal | 5 489 |
| 25 | Unproductive hours | 785 |
| 27 | Downtime | 357 |
| 29 | Profit (2%) | 133 |
| 30 | **Total** | **6 764** |

The 2% profit built into both decrees is a minimum assumption. Market commentary puts a real cost-plus figure at 20% or more profit (§3).

---

## 2. Wage floor and wage market

### 2.1 Statutory minimums

| Item | Value | Unit | Date | VAT | Confidence | Source |
|---|---|---|---|---|---|---|
| Minimum wage 2025 | 290 800 | Ft/month, gross | from 2025-01-01 | n/a | measured | 394/2024. (XII. 12.) Korm. r. — https://njt.jog.gov.hu/jogszabaly/2024-394-20-22 |
| Guaranteed minimum wage 2025 | 348 800 | Ft/month, gross | from 2025-01-01 | n/a | measured | same |
| Minimum wage 2026 | 322 800 | Ft/month, gross (+11%) | from 2026-01-01 | n/a | measured | 426/2025. (XII. 23.) Korm. r. — https://njt.jog.gov.hu/jogszabaly/2025-426-20-22 |
| Guaranteed minimum wage 2026 | 373 200 | Ft/month, gross (+7%) | from 2026-01-01 | n/a | measured | same |
| Guaranteed minimum wage 2026, hourly | 2 145 | Ft/h | 2026 | n/a | measured | eduline / 4/2026 KBM line 2 |
| Guaranteed minimum wage 2025, hourly | 2 005 | Ft/h | 2025 | n/a | derived (348 800 ÷ 174) | — |
| Net pay, 2026 minimum / guaranteed minimum (no allowances) | 214 662 / 248 178 | Ft/month | 2026 | n/a | measured | search summary of the 2026 decree coverage |
| Employer contribution (szocho) | 13% | of gross | 2025, 2026 | n/a | measured | 4/2026 KBM line 4; 44/2024 ÉKM line 4 |
| Local business tax (HIPA), as modelled | 2% | — | 2026 | n/a | measured (decree assumption) | 4/2026 KBM line 21 |

The guaranteed minimum wage is the legal floor for jobs that need a secondary qualification, so it applies to a qualified electrician.

### 2.2 Labour-law supplements: the bottom-up cost of shift windows

Source: Mt. (2012. évi I. tv.) 139–143. §, as summarised by adozona.hu and penzcentrum. Measured as the statutory rule; check the primary text at njt.jog.gov.hu before relying on it.

| Situation | Supplement on the base wage |
|---|---|
| Night work, 22:00–06:00, more than 1 h | +15% |
| Shift supplement (műszakpótlék; does not stack with the night supplement) | +30% |
| Overtime (rendkívüli munkaidő) | +50% |
| Sunday in regular hours (eligible groups only) | +50% |
| Overtime on a weekly rest day | +100% (+50% if another rest day is given) |
| Public holiday (munkaszüneti nap) | +100% |

### 2.3 Market wages for electricians

| Value | Unit | Year | Region | Basis | Confidence | Proxy | Source |
|---|---|---|---|---|---|---|---|
| 597 301 | Ft/month, gross average | 2025 | national | KSH, full-time employed villanyszerelők | measured (KSH figure quoted by penzcentrum) | no | https://www.penzcentrum.hu/karrier/20260708/milliokat-erhet-ez-a-munkahelyvaltas-magyarorszagon-diploma-nem-kell-rengeteg-embert-keresnek-az-ai-sem-valtja-ki-1201705 |
| 3 433 | Ft/h, gross | 2025 | national | 597 301 ÷ 174 | derived | no | — |
| 400 000–850 000 | Ft/month, **net** | 2026 (job ads) | national | ads reviewed by the author | estimate | no | same |
| 635 500 (1 718 EUR) | Ft/month, gross base wage | 2026 | national | ÉVOSZ survey, construction skilled worker | measured | yes, all trades | https://www.economx.hu/ingatlan/kereset-epitoipar-magyar-berek-fizetes/ (2026-10-13) |
| about 5.8 | EUR/h, gross | 2026 | national | ÉVOSZ, minimum construction hourly wage | measured | yes | same |
| 535 094 average / 500 000 median; 80% band 350 000–700 000 | Ft/month, wage demand (probably gross) | 2026 | national | Profession.hu, villanyszerelő | measured (wage demands, not wages paid) | no | https://www.profession.hu/fizetesek/villanyszerelo |
| Pest 526 046 · Budapest 521 982 · Szabolcs 515 619 · Komárom-Esztergom 512 233 · Győr-Moson-Sopron 509 476 · … · Békés 420 286 | Ft/month, wage demand | 2026 | by county | Profession.hu | measured | no | same |
| 526 374 average / 500 000 median; Győr-Moson-Sopron 540 000 · Komárom-Esztergom 534 948 · Pest 528 052 · Budapest 518 731 | Ft/month, wage demand | 2026 | by county | Profession.hu, elektromos karbantartó | measured | no, closest to plant work | https://www.profession.hu/fizetesek/elektromos-karbantarto |
| 2 390 (Q1 2025: 2 250) | Ft/h, gross | Q1 2026 | national | Trenkwalder/RSM, skilled and semi-skilled physical workers | measured | yes | https://adozona.hu/altalanos/Trenkwalder_RSM_Hungary_oraber_fizikai_munk_DN67F0 |
| 3 200 / 2 020 / 2 110 | Ft/h, gross | Q1 2026 | Central Hungary with Budapest / North Hungary / Southern Transdanubia | Trenkwalder/RSM | measured | yes | same |
| 745 500 average; 618 200 median | Ft/month, gross | July 2026 | national, all sectors | KSH | measured | yes | https://adozona.hu/altalanos/KSH_a_brutto_atlagkereset_745_500_forint_vo_Z96QRJ |

Two regional observations:
- The plant-maintenance wage demand is highest in the west-Hungarian industrial belt (Győr, Komárom), above Budapest.
- Budapest and Pest county lead for electricians in general.

---

## 3. Bottom-up sanity check (derived)

Method: keep every line of the 4/2026 KBM structure, but replace the base wage with a market wage and scale supplements and szocho with it. Supplements are 34.4% of the base wage (738 ÷ 2 145, as in the decree) and szocho is 13% of wage plus supplements. All other lines (5–22, 3 136 Ft/h in total) stay at the decree's values. Unproductive time (13.22%) and downtime (6.5%) are applied as in the decree, and then several profit levels are tested.

| Scenario | Base wage Ft/h | Personnel (2–4) | Subtotal (23) | + unproductive + downtime | 2% profit | 10% profit | 20% profit |
|---|---|---|---|---|---|---|---|
| A. Decree: guaranteed minimum wage 2026 | 2 145 | 3 276 | 6 412 | 7 677 | **7 830** | 8 444 | 9 212 |
| B. KSH 2025 electrician average (597 301 ÷ 174) | 3 433 | 5 214 | 8 350 | 9 997 | 10 197 | 10 996 | 11 996 |
| C. ÉVOSZ 2026 skilled base wage (635 500 ÷ 174) | 3 652 | 5 547 | 8 683 | 10 395 | 10 603 | 11 435 | 12 474 |

Confidence: derived. Proxy: no, construction cost structure.

How this compares with the market:
- ÉVOSZ-MAKÉSZ (2025-02-02) and kp.hu (2026-03-15) say that a "real" construction rezsióradíj with at least 20% profit is about **10 000–11 000 Ft/h nettó**, and that some trades reach about **15 000 Ft/h** (estimate, proxy: all trades). Scenarios B and C fit this.
  - https://evosz-makesz.hu/2025-evi-ajanlott-minimalis-epitoipari-rezsioradij-6-764-ft-ora-lett/
  - https://kp.hu/mit-jelent-a-minimalis-epitoipari-rezsioradij/
- Published industrial rates (§4) start at about 12 000 Ft/h and cluster at 15 000–20 000 Ft/h. That is roughly 1.2–1.8× the bottom-up figure.
- The gap is the industrial premium (documentation, safety, availability, payment risk; see §9), plus the higher non-productive share of a small contractor. The decree's 86.78% productivity assumes a continuously staffed site; small call-out work bills far fewer hours per paid hour.

**Small-contractor utilisation check (estimate).** A one-person or two-person firm that bills only 60–70% of paid hours needs the subtotal divided by 0.6–0.7, not multiplied by 1.197.

Taking scenario C, a subtotal of 8 683 Ft/h:
- At 65% utilisation: 8 683 ÷ 0.65 ≈ 13 360 Ft/h
- With 10% profit on top: ≈ 14 700 Ft/h

This assumes the decree's overhead lines carry over unchanged. It lands inside the published band of industrial rates.

---

## 4. Market rates: industrial and commercial (B2B)

| # | Value | Unit | Date | Region | VAT | Confidence | Proxy | Source |
|---|---|---|---|---|---|---|---|---|
| 1 | 12 000 – **18 500 (typical)** – 25 000 (another place on the same page: 10 000–25 000) | Ft/h | 2026-10 update | national | unknown | measured (portal: "public industrial price lists 2026", sample not stated) | no | https://joszaki.hu/arak/ipari-villanyszereles |
| 2 | 12 000–25 000 | Ft/h | 2026 | national, "higher in big cities" | unknown | measured (portal: 100 small contractors) | no | https://szakiweb.hu/ipari-villanyszereles-arak |
| 3 | Industrial CEE socket (16 A, three-phase) connected to an existing network: 15 000 / **25 000 median** / 45 000 | Ft/unit, labour only | 2026-10 | national | unknown | measured (51 distinct prices; 89 placeholder answers of 50 000 dropped) | no | JóSzaki, as #1 |
| 4 | Complete industrial project: 200 000 / 1 100 000 / 2 000 000 | Ft/project | 2026 | national | unknown | measured (portal) | no | JóSzaki, szakiweb |
| 5 | "Ipari villamos munka" 20 000–35 000 | Ft/h | 2026-03-26 | national | unknown | estimate (editorial) | no | https://arlexikon.hu/mennyibe-kerul-a-villanyszerelo-oradija-2026-ban/ |
| 6 | Alberti Electric: general maintenance **14 000**; repair and fault clearance 06–20 h **20 000**; 20–06 h 30 000; rest day 40 000; public holiday 60 000; live-line work (FAM) **35 000**; renovation 10 000 per person; insulation resistance measurement 22 000 | Ft/h | valid from 2026-01-01 | not stated | **nettó** | measured | no (partly residential) | https://albertielectric.com/arlista/ |
| 7 | KAEV: general electrical labour **20 000 per person** | Ft/h | page © 2023 | Budapest and Pest county | unknown | measured | no (mixed clients; company jobs quoted individually) | https://www.kaevvillanyszereles.hu/ |
| 8 | VBF Letkés: call-out hourly rate 15 500 + ÁFA | Ft/h | about 2025 | Dunakanyar | nettó | measured (search snippet, page not opened) | no | https://villanyszereles-dunakanyar.hu/villanyszereles-erintesvedelem-vbf-letkes/ |
| 9 | Industrial electronics service, on site: **26 950 per person** | Ft/h | current page, no date | Peremarton (Veszprém county) | nettó | measured | **yes** (industrial electronics repair) | https://iparielektronikajavitas.hu/szolgaltatasaink/ |
| 10 | TST Machine: electrical technician **25 000**; engineer 25 000; external engineer 35 000; mechanical technician 19 500 | Ft/h | **from 2022-07-01** (older) | Budapest XXI | nettó | measured | **yes** (machine-tool service) | https://www.tstmachine.hu/elerhetoseg/cegtortenet/szolgaltatasok |
| 11 | Modul-Bake service: **15 000 per person** (weekdays 08–17); 20 000 after 17:00; engineer 25 000 | Ft/h | "2026 table" | national | nettó | measured | **yes** (food-industry machine service) | https://modulbake.hu/szerviz-bejelentes/ |
| 12 | ielectric framework template, on-site service: 32 000 list / **27 500 under a framework contract** (−14%); workshop 25 000 / 21 000 | Ft/h | undated template | Pest, Fejér, Komárom-Esztergom SLA | nettó | measured | **yes** (drives, PLC, HMI service) | https://ielectric.hu/dokumentumok/keretszerzodes-negyedeves |
| 13 | Axishub CNC/PLC service: **75 EUR per hour per team**, travel time included | EUR/h | current | from Budapest | nettó | measured (search snippet) | **yes** | https://www.axishub.hu/szerviz |

**Reading the B2B band**

| Kind of work | Band, nettó | Sources |
|---|---|---|
| Industrial electrical installation and maintenance | 14 000–20 000 Ft/h | #6, #7, #8, #11 |
| Industrial fault-finding and specialist service | 20 000–27 500 Ft/h | #6, #9, #10, #12 |
| Live-line work and engineer time | 25 000–35 000 Ft/h | — |

The portal medians (JóSzaki 18 500) sit in the middle of this band.

**Framework discount.** The ielectric template gives 14–16% off list prices to a client with a framework contract. Another template (temakft) recommends a lump sum (átalánydíj) for scheduled maintenance plus an hourly rate for corrective call-outs, and listing "materials, parts, call-out, out-of-hours rate" as separate lines. NAV's own 2026 maintenance contract (Per-Form Hungária) is structured the same way: a lump sum with the call-out included, plus a net engineer hourly rate for ad-hoc repair (search snippet).

---

## 5. Market rates: private customers (lakossági), for comparison

| Value | Unit | Date | Region | VAT | Confidence | Proxy | Source |
|---|---|---|---|---|---|---|---|
| General 5 000–16 000; registered electrician 6 500–12 000; master electrician 8 500–15 000; SOS work, middle half 12 000–15 000 (396 electricians) | Ft/h | 2026 | national | **bruttó** | measured (portal) | no | https://joszaki.hu/arak/villanyszereles |
| Call-out, survey and first hour: 6 000–24 000, **most common 10 000**, middle half 7 112–12 500 (958 electricians) | Ft per visit | 2026 | national | bruttó | measured | no | same |
| Registered electrician: typical 6 500–20 000, **most common 16 500** (48 electricians) | Ft/h | 2026 | national | unknown | measured | no | https://joszaki.hu/arak/regisztralt-villanyszerelo |
| Hoanderbau: **10 950** (13 907 bruttó); Budapest call-out 7 450 nettó; strong-current point 5 200 nettó | Ft/h | 2026-10-22 | Budapest XIV | nettó | measured | no | https://hoanderbau.hu/lakasfelujitas-arak/villanyszereles |
| Basic work 7 000–12 000; complex work 12 000–18 000; day rate 60 000–90 000 (2025 expected; 2024 year-end: 6–10k / 10–15k / 50–80k) | Ft/h; Ft/day | 2025-10-25 | Csongrád county | **nettó** | estimate (provider blog) | no | https://csaba-villszer.hu/hu/post/villanyszereles-arak |
| Same source: fast troubleshooting in big cities ≥ 20 000 in 2026; general rise of +5–15% from 2025 to 2026 | Ft/h | 2025-10 | big cities | nettó | estimate | no | same |
| Budapest 13 000–20 000; county seat 10 000–15 000; small town or village 8 000–12 000; simple fault 8–12k; complex 12–18k; urgent or night 18–25k | Ft/h | 2026-03-26 | by settlement type | unknown | estimate (editorial) | no | https://arlexikon.hu/mennyibe-kerul-a-villanyszerelo-oradija-2026-ban/ |
| 5 000–16 000 per hour; call-out 7 000–25 000 | Ft/h; Ft | 2026-01-06 | national | unknown | estimate (paid advertorial) | no | https://roadster.hu/villanyszereles-arak-2026-mire-szamitsunk-az-uj-evben |
| 5 000–16 000; service work 8 000–18 000 | Ft/h | 2026-02-18 | national | unknown | measured (portal) | no | https://www.daibau.hu/arak/villanyszerelo_villanyszereles |
| VinczElectric: weekday fault work 21 000; weekend 38 000; express within 24 h 44 000; 290 Ft/km | Ft/h | about 2024 | Vát (Vas county) | **bruttó** | measured | no | https://vinczelectric.hu/arlista/ |
| T-vill: from **10 000 per person per hour**; **2-person crew from 20 000 per hour**; Budapest call-out from 13 000 plus 1 h; agglomeration from 18 000 plus 1 h; VAT-registered companies get an individual quote | Ft/h | 2026-09-13 | Budapest and agglomeration | unknown | measured | no | https://www.t-vill.hu/arak/ |

Invoiced work costs 10–20% more than cash-in-hand work (arlexikon; estimate). This is part of why published private-customer rates look low.

---

## 6. Travel and mobilisation (kiszállás) in B2B

| Value | Unit | Date | Region | VAT | Confidence | Proxy | Source |
|---|---|---|---|---|---|---|---|
| 240 | Ft/km | 2026-01-01 | — | nettó | measured | no | Alberti |
| Waiting time = 50% of the rezsióradíj | — | 2026 | — | nettó | measured | no | Alberti |
| 250 Ft/km round trip from the Budapest border; call-out 25 000 per visit in Budapest and Pest county | Ft/km; Ft | © 2023 | Budapest and Pest county | unknown | measured | no | KAEV |
| 280 Ft/km (+150 Ft/km for each extra technician); minimum call-out 25 000; minimum service charge 25 000 per person per visit | — | 2026 | national | nettó | measured | yes | Modul-Bake |
| 200 Ft/km; travel time 6 750 per half hour (= 13 500 Ft/h) | — | current | Veszprém county | nettó | measured | yes | iparielektronikajavitas |
| 250 Ft/km; travel time 12 500 Ft/h (engineer or electrician), 11 500 (mechanic) | — | 2022-07 | Budapest | nettó | measured | yes | TST |
| 350 Ft/km list / 300 Ft/km under a framework | — | undated | Central Hungary | nettó | measured | yes | ielectric |
| Industrial call-out 0–30 000, typical 15 000; site survey 0–30 000, typical 15 000 | Ft per visit | 2026-10 | national | unknown | measured (portal) | no | JóSzaki ipari |
| ANEST: call-out 10 450 Ft/h + ÁFA; 160 Ft/km + ÁFA | — | current | — | nettó | measured (search snippet) | yes (woodworking-machine service) | https://anest.hu/service/araink/ |

B2B pattern: mileage charged per km for the round trip, usually 200–350 Ft/km nettó, plus either billed travel time (≈ 50–100% of the hourly rate) or a flat minimum call-out of about 25 000 Ft. Some providers charge each extra crew member separately on the km fee as well.

---

## 7. Surcharges: out-of-hours, urgency, shift windows

| Value | Basis | Date | VAT | Confidence | Source |
|---|---|---|---|---|---|
| Weekend +25% / typical +27.5% / +30% | industrial, portal | 2026 | unknown | measured | JóSzaki ipari; szakiweb |
| Night (20–06 h) +50%; rest day +100%; public holiday +200% (on a 20 000 base) | B2B and residential list | 2026 | nettó | derived from measured rates | Alberti |
| Weekend, public holiday and evening (after 20 h) +100%; after 17 h +33% | machine service | 2026 | nettó | measured / derived | Modul-Bake |
| Urgent within 48 h = 150%; within one week = 120% | machine service | 2022 | nettó | measured | TST |
| Express within 24 h ≈ 2.1× the weekday rate (44 000 vs 21 000) | residential | about 2024 | bruttó | derived | VinczElectric |
| Response time 4 h on working days; on-site within 24 h in Pest, Fejér and Komárom-Esztergom, 48 h nationally | B2B framework SLA | undated | — | measured | ielectric |
| Statutory wage cost: night +15%, shift +30%, overtime +50%, Sunday +50%, holiday +100% | Mt. 139–143. § | in force | n/a | measured | §2.2 |

---

## 8. Regional differences

| Evidence | Value | Date | Confidence | Proxy | Source |
|---|---|---|---|---|---|
| Mapei survey, average labour for finishing trades, by region | Közép-Dunántúl 10 402 · Budapest 10 072 · Közép-Magyarország 9 893 · Dél-Dunántúl 9 714 · Nyugat-Dunántúl 9 418 · Dél-Alföld 8 824 · Észak-Alföld 8 532 · national 9 596 Ft/m² (+1% year on year; 1 900 respondents) | 2026-02 | measured | **yes** (all finishing trades, per m²) | https://www.vg.hu/hirdetes/2026/04/megfordult-a-trend-ismet-nott-a-szakemberhiany |
| Regional index derived from the Mapei data (national = 1.00) | Közép-Dunántúl 1.08 · Budapest 1.05 · Közép-Magyarország 1.03 · Dél-Dunántúl 1.01 · Nyugat-Dunántúl 0.98 · Dél-Alföld 0.92 · Észak-Alföld 0.89; lowest county Békés 7 413 Ft/m² ≈ 0.77 | 2026-02 | derived | yes | same; Békés figure from the economx/adozona search snippet |
| Electrician rate by settlement type | Budapest 13–20k · county seat 10–15k · village 8–12k Ft/h | 2026-03 | estimate | no | arlexikon |
| Wage demand, electrician | Pest 526k ≈ Budapest 522k > Győr 509k … Békés 420k (spread ≈ 25%) | 2026 | measured | no | Profession |
| Physical-worker hourly wage | Central Hungary with Budapest 3 200 vs North Hungary 2 020 Ft/h (≈ 1.6×) | Q1 2026 | measured | yes | Trenkwalder/RSM |

Suggested regional multiplier for the model (estimate): Budapest and Pest 1.00; industrial counties of west and central Transdanubia (Győr, Komárom, Fejér, Veszprém) 0.95–1.00, because plant demand is strong there; the Great Plain and the north-east 0.85–0.90. No source gives industrial electrical labour by county directly.

---

## 9. How much higher are industrial / B2B rates than private ones, and why

**Net-to-net comparison (derived).** Private-customer portal figures are mostly bruttó (they include 27% VAT); B2B quotes are nettó. Compared on a like-for-like net basis:

| Basis | Private, nettó | Industrial, nettó | Ratio |
|---|---|---|---|
| JóSzaki general range (5 000–16 000 bruttó) | 3 900–12 600, mid ≈ 8 300 | typical 18 500 (VAT basis unknown) | ≈ 1.75× if 18 500 is bruttó (≈ 14 600 nettó); 2.2× if it is nettó |
| Hoanderbau 10 950 vs JóSzaki ipari 18 500 | 10 950 | 18 500 | 1.7× |
| arlexikon "complex work" vs "ipari villamos munka" | 12–18k | 20–35k | 1.7–1.9× |
| Alberti, same firm: renovation 10k / maintenance 14k / repair 20k / live-line 35k | — | — | 1.4× (maintenance vs renovation); 2.0× (repair vs renovation) |
| csaba-villszer complex work (12–18k nettó) vs JóSzaki ipari 18 500 | — | — | about 1.0–1.5× |

Conclusion: **about 1.3–2.0×, centred near 1.5×** (derived, medium confidence).

**Why (qualitative, from the sources plus standard practice):**
1. **Specialist knowledge and equipment.** Industrial work needs more specific knowledge and experience: high power, machinery, three-phase systems, drives (szakiweb). Live-line work (FAM) carries its own rate (Alberti 35 000).
2. **Documentation.** The industrial client expects documented work: handover packages, test records, logged maintenance (NovaVolt service description). Measurement and test reports are priced separately: Alberti insulation resistance 22 000 Ft/h; daibau measurement work 40 000–150 000 Ft. The KBM structure already allocates 1 849 Ft/h to admin and site management even for a basic construction hour.
3. **Safety and site access.** Safety coordination, inductions and work permits on the client's site (NovaVolt lists munkavédelmi koordináció). In the decree, safety, occupational health and protective equipment come to 198 Ft/h. On a plant site the real cost is higher: induction hours are unbilled, and escorts and permits cost waiting time. Alberti bills waiting at 50% of the rate.
4. **Shift windows and availability.** Work is pushed into shutdowns, nights and weekends (statutory supplements +15% to +100%, §2.2). Response-time SLAs (4 h response, 24 h on site) tie up crews (ielectric).
5. **Crew size.** Some work must be done by at least two people for safety reasons (T-vill; JóSzaki forum: always two people). In B2B the quote is per person.
6. **Payment terms and credit risk.** The ÉVOSZ 2025 survey found that 9 in 10 construction firms faced late payment and that chain debt (lánctartozás) was growing (economx, 2025). One unnamed expert put the average construction payment term at about 60 days (2023; low confidence). The framework template uses 15 days (ielectric). Financing cost of the term is an estimate: at an assumed 10% p.a. cost of capital, 60 days ≈ 1.6% of the invoice, plus a bad-debt allowance.
7. **Invoiced, compliant work.** B2B work is always invoiced. Arlexikon estimates invoiced private work at 10–20% above cash-in-hand work, so private benchmarks are partly depressed by informal pricing.

---

## 10. VAT basis for B2B quoting (context, verify with an accountant)

- B2B rates are quoted **nettó + ÁFA (27%)**. A VAT-registered client reclaims the VAT, so the net figure is the real price.
- **Domestic reverse charge (fordított adózás, Áfa tv. 142. § (1) b)).** It applies to construction-assembly and installation services on real estate when the work is subject to any official permit or notification; the scope was widened from 2023-01-01 (NAV adózási kérdés 2022/10). Under it the invoice carries no VAT and the recipient self-assesses. Routine maintenance and repair that needs no permit or notification is normally invoiced with 27% VAT.
  - https://nav.gov.hu/ado/adozasi_kerdes/2022_10._Adozasi_kerdes_-_A_belfoldi_forditott_adozas_ala_tartozo_epitoipari_szolgaltatasok_korenek_meghatarozasa_2023._januar_1-jetol
  - Whether TESZOR 43.21 (electrical installation) work falls in scope depends on the permit or notification test. The NAV page does not list TESZOR codes.
- Private-customer prices are bruttó (27% VAT included) unless a subject-to-tax exemption applies (alanyi adómentesség, i.e. "ÁAM"; no source in this set used it).

---

## 11. Gaps and caveats

- **No published industrial B2B price list states a day rate or a team rate directly.** Both are derived above as 8 × hourly and 2 × per person. The only measured day rate is residential (csaba-villszer: 60–90k nettó, Csongrád, 2025 expected).
- **No regional (county) breakdown of industrial electrical rates exists** in public sources. The regional figures in §8 are proxies.
- **JóSzaki and szakiweb industrial pages show the same figures** (12–25k, 0–30k, +25–30%, 200k–2M). They are probably one dataset and should be counted once.
- **Many portal figures have no VAT basis.** JóSzaki's industrial page itself warns that this can mean a 27% difference.
- **The TST price list dates from 2022.** At about +6–8% a year in wages it would be roughly 30 000 Ft/h in 2026 (estimate).
- **ÉVOSZ does not publish a separate "market" rezsióradíj.** Its 10–15k "real rate" comment comes via ÉVOSZ-MAKÉSZ (2025) and kp.hu, with no stated method.
- **Not read:**
  - the KSH STADAT table by occupation (the KSH figure is taken from penzcentrum);
  - Villanyszerelők Lapja;
  - MesterGuru and Qjob price pages (Qjob returned 403);
  - fizetesek.hu.

---

## 12. Sources (all accessed 2026-11-16)

Decrees and official sources
- 4/2026. (VII. 10.) KBM rendelet: https://njt.jog.gov.hu/jogszabaly/2026-4-20-9J
- 44/2024. (XII. 20.) ÉKM rendelet: https://njt.jog.gov.hu/jogszabaly/2024-44-20-8X
- 18/2023 ÉKM rendelet: https://njt.jog.gov.hu/jogszabaly/2023-18-20-8X
- 394/2024. (XII. 12.) Korm. r. (minimum wages 2025): https://njt.jog.gov.hu/jogszabaly/2024-394-20-22
- 426/2025. (XII. 23.) Korm. r. (minimum wages 2026): https://njt.jog.gov.hu/jogszabaly/2025-426-20-22
- NAV adózási kérdés 2022/10 (reverse charge from 2023): https://nav.gov.hu/ado/adozasi_kerdes/2022_10._Adozasi_kerdes_-_A_belfoldi_forditott_adozas_ala_tartozo_epitoipari_szolgaltatasok_korenek_meghatarozasa_2023._januar_1-jetol

Trade bodies and press
- ÉVOSZ-MAKÉSZ, 2025 rate: https://evosz-makesz.hu/2025-evi-ajanlott-minimalis-epitoipari-rezsioradij-6-764-ft-ora-lett/
- ado.hu, 2026 rate: https://ado.hu/ado/2024-hez-kepest-16-szazalekkal-emelkedik-a-minimalis-epitoipari-rezsioradij/
- SzabóGalambos, 2025 rules: https://szabo-galambos.hu/minimalis-epitoipari-rezsioradij-mit-kell-alkalmazni-2025-ben/
- kp.hu: https://kp.hu/mit-jelent-a-minimalis-epitoipari-rezsioradij/
- adozona.hu, 2020 and 2022 rates:
  - https://adozona.hu/munkajog/Dragulnak_az_epitoipari_munkak_ennyi_lesz_a_GOVEDO
  - https://adozona.hu/altalanos/Ennyi_lesz_a_minimalis_epitoipari_rezsiorad_L7Q6XJ
- economx, ÉVOSZ wage survey 2026: https://www.economx.hu/ingatlan/kereset-epitoipar-magyar-berek-fizetes/
- VG / Mapei, regional survey 2026: https://www.vg.hu/hirdetes/2026/04/megfordult-a-trend-ismet-nott-a-szakemberhiany
- penzcentrum, KSH electrician wage 2025: https://www.penzcentrum.hu/karrier/20260708/milliokat-erhet-ez-a-munkahelyvaltas-magyarorszagon-diploma-nem-kell-rengeteg-embert-keresnek-az-ai-sem-valtja-ki-1201705
- adozona, Trenkwalder/RSM hourly wages: https://adozona.hu/altalanos/Trenkwalder_RSM_Hungary_oraber_fizikai_munk_DN67F0
- adozona, KSH July 2026 earnings: https://adozona.hu/altalanos/KSH_a_brutto_atlagkereset_745_500_forint_vo_Z96QRJ

Salary portals
- https://www.profession.hu/fizetesek/villanyszerelo
- https://www.profession.hu/fizetesek/elektromos-karbantarto

Price portals and contractor price lists
- JóSzaki:
  - https://joszaki.hu/arak/ipari-villanyszereles
  - https://joszaki.hu/arak/villanyszereles
  - https://joszaki.hu/arak/regisztralt-villanyszerelo
- szakiweb: https://szakiweb.hu/ipari-villanyszereles-arak
- arlexikon: https://arlexikon.hu/mennyibe-kerul-a-villanyszerelo-oradija-2026-ban/
- roadster: https://roadster.hu/villanyszereles-arak-2026-mire-szamitsunk-az-uj-evben
- daibau: https://www.daibau.hu/arak/villanyszerelo_villanyszereles
- Alberti Electric: https://albertielectric.com/arlista/
- KAEV: https://www.kaevvillanyszereles.hu/
- Hoanderbau: https://hoanderbau.hu/lakasfelujitas-arak/villanyszereles
- csaba-villszer: https://csaba-villszer.hu/hu/post/villanyszereles-arak
- T-vill: https://www.t-vill.hu/arak/
- VinczElectric: https://vinczelectric.hu/arlista/
- VBF Letkés: https://villanyszereles-dunakanyar.hu/villanyszereles-erintesvedelem-vbf-letkes/
- Industrial and machine-service proxies:
  - https://iparielektronikajavitas.hu/szolgaltatasaink/
  - https://www.tstmachine.hu/elerhetoseg/cegtortenet/szolgaltatasok
  - https://modulbake.hu/szerviz-bejelentes/
  - https://ielectric.hu/dokumentumok/keretszerzodes-negyedeves
  - https://www.axishub.hu/szerviz
  - https://anest.hu/service/araink/
- NovaVolt (industrial service description, no prices): https://novavolt.hu/szolgaltatasaink
