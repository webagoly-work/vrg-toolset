# Norm times (normaidő / labour units) for industrial electrical installation

Research notes, 2026-11-16. General research only; no client or job.
Goal: published labour-hours per unit for building an industrial price set bottom-up
(norm-hours × hourly rate), plus a map of which norm collections exist and how open they are.

Confidence labels used below:
- **published**: the number is printed in the source itself (sample page, free guide, public document).
- **derived**: computed by me from a public document (e.g. labour price ÷ inferred hourly rate). The method is stated.
- **second-hand**: a vendor, article or forum quoting another reference (often NECA).
- **illustrative / estimate**: the source itself says it is not from a norm book, or gives no method.

Unit conversions used: 1 ft = 0.3048 m, so h/100 ft × 0.0328 = h/m.

---

## 1. Bottom line

1. **The Hungarian reference is TERC's ÖN (Összevont Építőipari Normarendszer), chapter 71.** It is current (2025 print edition) and gives normaidő per tétel, split into villanyszerelő hours and betanított/segédmunkás hours, with separate Új and Felújítás columns. It is not free. Small excerpts can be found publicly in three ways: TERC's own sample pages, TERC-ETALON kiírások that print a "Normaidő (h)" column, and priced public budgets where the labour price divided by the rezsióradíj gives the norm back.
2. **Licence trap.** The TERC V.I.P. licence (2024-07-01, clauses 16 and 19) forbids "adatbázis- (adattár-) építési tevékenység" with the program and its data, and forbids passing on the database in any form. A Kincstár price set must not be filled by copying TERC norms wholesale. TERC can be used job by job, or as a cross-check for a few values. The free UK Ensign guide has a similar ban on copying into "any type of software or database" (section 3.1).
3. **International references** (NECA MLU, RSMeans, Spon's, KFE, STEIGER/NPK) all sell their unit tables. Free public numbers come only from sample pages, vendor or marketing pages, and forum quotes. The most useful free set for the target tasks is the **Ensign Electrical Labour Times Guide 2024** (UK). It covers tray and wire tray per metre, brackets, high bay and low bay luminaires, and cable to tray, but carries the licence restriction above.
4. **Height and condition rules are well published.** They are the part you can most safely adopt (section 4): STEIGER 2025 (CH) height surcharges, the NECA adjustment chart, and Craftsman's National Electrical Estimator conditions.
5. **Order-of-magnitude picture** for the target tasks (normal height, new work, single-person hours):
   - wire-mesh tray 0.15–0.5 h/m without supports (TERC-derived 0.46 h/m for any width; Ensign 0.15–0.75 h/m by width)
   - tray support / hanger 0.20–0.50 h each
   - surface rigid PVC conduit 16–32 mm 0.15–0.29 h/m
   - multicore cable on tray 0.04–0.6 h/m by size
   - high bay 1.0–1.35 h each
   - linear / surface luminaire 0.33–0.65 h (TERC-derived 1.35 h for a closed LED surface luminaire looks high)
   - luminaire removal 0.25 h each
   - surface IP junction box 0.21–0.75 h each
   - termination 0.03–0.04 h per conductor for small sizes

---

## 2. Hungarian norm collections

### 2.1 TERC ÖN — chapter 71 "Elektromosenergia-ellátás, villanyszerelés"
- **What it is.** TERC Kft.'s ÖN (Összevont Építőipari Normarendszer) series IX "Elektromos munkák":
  - IX/1 = 71 Villanyszerelés
  - IX/2 = 72 Épületautomatika (gyengeáram)
  - IX/3 = 74 Tűz- és füstvédelem
  - IX/4 = 75 Megújuló energia
  - IX/5 = 77 Felsővezetékek
  - IX/6 = 73 Vasúti (under development)
  - Volume page: https://www.terc.hu/oldal/kotetkiosztas-mintaoldalak
- **Edition, price, format.** 71 I–IV. kötet, **2025 edition, 1714 pages, 27 000 Ft**, A4, spiral bound, printed to order (https://www.terc.hu/konyv/71-elektromos-energia-ellatas-villanyszereles). The volume table still lists "2022 / 1714 p / 27 000 Ft". The whole IX series costs 80 000 Ft (https://www.terc.hu/konyv/elektromos-munkak-normakonysorozata). TERC itself recommends the software over the books, because the software carries the full, quarterly-updated database.
- **Chapter structure (tételcsoportok)**, from the public sample https://www.terc.hu/documents/IX_1.pdf (2015 printing):
  - 71-000 Bontási munkák
  - 71-001 Védőcsövek, vezetékcsatornák, sínek, szerelvénydobozok, kötődobozok (tray is here too: 71-001-45.x tray, 71-001-46.x tray supports)
  - 71-002 Vezetékek
  - 71-003 Szerelési anyagok
  - 71-004 Rögzítéstechnika
  - 71-005 Világítási és telekommunikációs szerelvények
  - 71-006 Vezérlés- és irányítástechnika
  - 71-007 Ipari kapcsolók és csatlakozók
  - 71-008 Biztosítók, kismegszakítók, védőkapcsolók
  - 71-009 Elosztók, mérőszekrények
  - 71-010 Lámpatestek
  - 71-011 Fényforrások
  - 71-012 Villamos berendezési tárgyak
  - 71-013 Villám- és érintésvédelem
  - 71-014 Műszerek
  - 71-015 Transzformátorok, UPS
  - 71-021/022 Elektromos felületfűtés
  - 71-051 Kábelátvezetések tűzgátló lezárása
  - 71-101 Köz- és térvilágítás
- **Item format.** Each item gives:
  - item code and text
  - Elszámolási egység (db, m)
  - "Munka részletezése" (the work steps included)
  - "Erőforrások" (resources): **villanyszerelő [óra]** and **betanított és segédmunkás [óra]**, in two columns, **Új** and **Felújítás**
  - Manufacturer items carry a 7-digit product suffix (e.g. 71-001-45.2.1-0534612). These items can have product-specific norms.
- **Pricing logic.** In ÖN, díj = normaidő × rezsióradíj, and the rezsióradíj is set per budget (https://www.terc.hu/termek/terc-vip-bronz-free). The norm hour unit is the "műszakóra" (labour hour) in the older ÉN/ÉNK tradition too.

### 2.2 TERC software (where the norm data actually lives)
Prices are from https://www.terc.hu/termek/terc-vip-bronz-free (2026):
- **TERC V.I.P. BRONZ FREE**: 150 000 Ft + ÁFA (currently "kifogyott"). Full ÖN unit-price database, updated quarterly. Normaidő is visible and editable. Comes with a hardware key.
- **TERC V.I.P. SILVER365**: 175 000 Ft + ÁFA.
- **TERC V.I.P. GOLD365**: 239 900 Ft + ÁFA.
- **TERC-ETALON** (online kiíró / költségvetés-készítő): 17 250 Ft + ÁFA per subscription period. Its kiírás printout shows a **"Normaidő (h)"** column per item (example: https://www.terc.hu/documents/uj_kiiras_QLRH.pdf, ÖN 2015.01.01 adattár). This is the cheapest way to look up individual 71 norms.
- **Licence** (https://terc.hu/documents/TERC_VIP_licencszerzodes_20240701.pdf):
  - clause 16: no copying beyond own backup; "adatbázis- (adattár-) építési tevékenységet nem végezhet"
  - clause 19: no reverse engineering, and the database may not be passed on "bármilyen formában"
  - **Consequence for Kincstár:** use TERC for per-job budgets and spot checks. Do not bulk-import its norms into our own price set.

### 2.3 Older and other Hungarian collections
- **ÉN** (Egységes Építőipari Normagyűjtemény, 1994; Új and Felújítás columns) and **ÉNK** (kisüzemi változat, no machine norms) are the "építőkockás" books.
- **ÉMIR** (1980s, 8 volumes; vol. 7 villanyszerelés) is still used in industry and maintenance. The KöVeT software uses ÉMIR data.
- These are out of print or second-hand only (e.g. https://www.antikvarium.hu/konyv/egyseges-epitoipari-normarendszer-kisuzemi-korulmenyek-kozott-vii-619596-0). Overview: Neszmélyi, *Költségvetés és árképzés az építőiparban*, BME 2016 (http://www.terc.hu/download/uploads/koltsegvetes_arkepzes.pdf). Not opened here; summary taken from the search engine.
- I found **no freely downloadable Hungarian table of electrical norm times.** The "Villanyszerelési normaidők" blog post (https://epitoanyagokjofogas.blogspot.com/2017/10/villanyszerelesi-normaidok.html) has only an empty table header.

### 2.4 How I derived norms from a public budget (method)
- **Source budget:** *Babos "kocka" – tanhotel, Mórahalom*, priced TERC budget dated 2023-01-31 (https://www.morahalom.hu/msite/200/tanhotel-befejezes.pdf).
- **Inferred rezsióradíj: 4 500 Ft/h.** Most labour unit prices in it are multiples of 45 Ft (180, 225, 495, 540, 675, 765, 810, 900, 945, 1350, 2070, 6075). That pattern means norm (0.01 h resolution) × 4 500 Ft/h.
- **Validation:** item 71-001-1.1.1.1.1 (MU-III 16 conduit in a ready chase) is 495 Ft/m here. That gives 0.11 h/m, and TERC's own ETALON kiírás prints **0.11 h/m** for the same item (QLRH sample, ÖN 2015.01.01).
- **Caveats:**
  - A few prices are not multiples of 45 (845, 1050, 1641, 7035 Ft). Those were probably edited by the estimator, and I flag them below.
  - The value is the total norm. The budget does not show the split between villanyszerelő and segédmunkás.
  - The column (Új or Felújítás) is not stated. It is a new building, so probably Új.
- **Not usable:** a second budget (Környe orvosi rendelő, 2017, https://kornye.hu/files/Documents/file/dcb62ef9-0552-44f5-8e0b-c9e0b16557e3.pdf) uses the contractor's own labour prices. For example, 180 Ft/m for the same 0.11 h item and 680 Ft per removed luminaire. It is not consistent with any single rate, so no norms can be derived from it.

---

## 3. Numbers by target task

Format: value · unit · conditions · source · edition/year · confidence.

### 3.1 Cable tray per m (perforated, ladder, wire mesh) and supports

| Value | Unit | Task / conditions | Source | Ed./year | Conf. |
|---|---|---|---|---|---|
| 0.46 | h/m | TERC 71-001-45.2.1 "Rácsos kábeltálca elhelyezése tartószerkezet nélkül, mennyezetre rögzítve, bármely szélességben" (Cablofil CF 30/50, 54/100, 54/200, all the same norm) | Mórahalom budget (2070 Ft/m ÷ 4500) https://www.morahalom.hu/msite/200/tanhotel-befejezes.pdf | ÖN adattár, budget 2023-01 | derived |
| 0.20 | h/each | TERC 71-001-46.2 "Rácsos kábeltálca tartószerkezetek elhelyezése mennyezeti rögzítéshez" (M6 threaded rod 1 m; CSNC 100/200 ceiling bracket) | same (900 Ft ÷ 4500) | same | derived |
| 1.48 | h/m | OBO RKS 35×200 FS perforated steel tray (0.75 mm sheet), from an unnamed costing program, quoted as "OBO: normaidő". Unclear whether supports are included | https://villanyszerelo.forum.hu/index.php?topic=2388.0 (post 2014-03-23) | ~2014 | second-hand |
| ~1.5 | h/m | Forum member's own estimate for brackets (2 × Ø10 holes in concrete, anchors) plus tray with joints | same thread | 2014 | estimate |
| 0.20 / 0.30 / 0.40 / 0.60 / 1.00 | h/m | **Medium-duty tray** length, width 50–75 / 100–150 / 225–300 / 450–600 / 750–900 mm. Normal working height from low scaffold or steps, clear area, single man-hours | Ensign *Electrical Labour Times Guide* https://ensignonline.co.uk/wp-content/uploads/2024/05/Ensign-Software_Electrical-Labour-Times-Guide-2024.pdf | 2024 | published (licence-restricted) |
| 0.15 / 0.30 / 0.35 / 0.50 / 0.75 | h/m | **Wire (mesh) cable tray**, same width bands and conditions | same | 2024 | published (licence-restricted) |
| 0.30 / 0.35 / 0.50 / 0.60 / 0.90 | h/each | Medium-duty tray bend (riser the same; tee 0.45 / 0.50 / 0.75 / 0.90 / 1.35; 4-way 0.60 / 1.00 / 1.00 / 1.20 / 1.80) | same | 2024 | published |
| 0.25 / 0.30 / 0.35 / 0.60 / 0.80 | h/each | Wire tray bend (riser the same; tee 0.33 / 0.40 / 0.45 / 0.65 / 1.00; 4-way 0.55 / 0.70 / 0.80 / 1.00 / 1.33) | same | 2024 | published |
| 0.30 / 0.35 / 0.35 / 0.45 / 0.50 | h/each | **Wall bracket** by tray width band (the same for medium-duty and wire tray) | same | 2024 | published |
| 0.45 / 0.45 / 0.45 / 0.50 / 0.50 | h/each | **Drop rod bracket** (hanger) by width band | same | 2024 | published |
| 0.90 / 1.08 / 1.19 / 1.26 / 1.44 / 1.62 / 1.98 | h/m | **Ladder tray**, 150 / 200 / 300 / 450 / 600 / 750 / 900 mm. No conditions or origin stated. Covers 0.43–2.71 h/m and fittings are separate (e.g. 300 mm 90° horizontal elbow 1.65 h) | TheProjectEstimate https://www.theprojectestimate.com/cable-tray-installation-man-hours/ | 2020 | second-hand (origin unknown) |
| 0.18 | mh/ft (≈0.59 h/m) | Small channel tray ("Snap Track") **including hanging, fittings and cable laying**, Gulf Coast refinery field data; compared with ¾" RMC at 0.40 mh/ft including pulling | TechLine https://www.techlinetoolkit.com/resources/cable-tray-vs-conduit-cost-comparison | 2025 rates (page © 2026) | vendor |
| n/a | | NECA MLU has a cable tray section (task and subtask), but no value was found in public. The B-Line/Eaton *Cable Tray Manual* compares costs "per NECA labor units" (200 ft run, 4 × 90° turns, trapezes at 8 ft spans) without printing the hours | https://www.manualsdir.com/manuals/61541/cooper-bussmann-ct02man.html?page=8 | CT02MAN | n/a |

### 3.2 Surface rigid PVC conduit with clips, per m (16–32 mm)

| Value | Unit | Task / conditions | Source | Ed./year | Conf. |
|---|---|---|---|---|---|
| 0.22 | h/m | TERC 71-001-1.2.2.1 MU-I heavy-wall rigid PVC, **surface, on a ready support** ("falon kívül, előre elkészített tartószerkezetre"), 9–16 mm (13.5 mm; one 16 mm line is priced 0.19) | Mórahalom (990 Ft ÷ 4500; 845 Ft line not round) | 2023-01 | derived |
| 0.22 / 0.29 | h/m | TERC 71-001-1.2.2.2, the same at 21–29 mm (21 mm 0.22; 29 mm 0.29) | same (990 / 1305 Ft) | 2023-01 | derived |
| 0.01 | h/each | TERC 71-004-6.2 plastic conduit clip "Mű.I. csőbilincs" 13–29 mm. **In TERC the clips are a separate item from the conduit metre** | same (45 Ft ÷ 4500) | 2023-01 | derived |
| 0.11 / 0.18 | h/m | For comparison: MU-III thin-wall conduit into a ready wall chase, 11–16 / 21–29 mm (TERC 71-001-1.1.1.1.1 / .2). The 0.11 is printed by TERC itself | TERC-ETALON sample https://www.terc.hu/documents/uj_kiiras_QLRH.pdf + Mórahalom | ÖN 2015.01.01 / 2023 | **published** (0.11) / derived |
| 0.15 / 0.18 / 0.22 | h/m | uPVC conduit fixed to masonry, height ≤4 m, 20 / 32 / 50 mm. Includes fittings and saddling to wiring rules | Menlo Academy labour factors https://menlo-academy.com/labour-factors/ | n.d. | second-hand (origin unknown, UK-style) |
| 4.5 / 5.25 / 6.0 | h/100 ft (= 0.148 / 0.172 / 0.197 h/m) | **NECA MLU 2025-2026**, PVC Sch 40, ¾" (≈20 mm) / 1" (≈25 mm) / 1¼" (≈32 mm), normal column. Reduce 10% for 20 ft lengths. PVC elbows 0.22 / 0.25 / 0.32 h each | Champion Fiberglass https://championfiberglass.com/neca-labor-rates/ | 2025-2026 | second-hand (vendor quoting NECA) |
| 0.169 / 0.207 / 0.212 / 0.213 | h/m | PVC conduit **exposed**, ½" / ¾" / 1" / 1¼" (concealed 0.195 / 0.239 / 0.245 / 0.246). Height ≤3 m, then +10% per 1.5 m. Includes hauling and layout | TheProjectEstimate https://www.theprojectestimate.com/electrical-installation-manhours/ | 2019/2020 | second-hand (origin unknown) |
| 3.5 / 4.5 | h/100 ft | PVC Sch 40 ¾" / 1". The site says these are "representative normal-condition starting points", **not** NECA | Field-PM https://www.field-pm.com/charts/electrical-labor-units | n.d. | illustrative |
| 3.75 / 4.00 / 4.50 | h/100 ft | For comparison: **EMT exposed** ½" / ¾" / 1" (concealed 3.50 / 3.75 / 4.25). One electrician, ≤12 ft, runs averaging 50 ft, includes bending. Couplings, straps and boxes are extra | Craftsman *National Electrical Estimator* preview https://craftsman-book.com/media/static/previews/2018_NEE_book_preview.pdf | 2018 | published (sample) |
| 0.07–0.15 | h/m | KFE: flexible corrugated conduit EN16–EN32 flush, ≤3 m height (03–09 min/m band). Shown only for the "Montagehöhe bis 3 m" logic; a surface rigid conduit row is not in the sample | KFE Buchausgabe sample https://www.kfe-service.de/downloads/downloadcenter/KFE-Buchausgabe/kfe_buch_muster_l.pdf | Stand 7/2014 | published (sample; column mapping uncertain) |

### 3.3 Cable pulling / laying in tray, per m by size

| Value | Unit | Task / conditions | Source | Ed./year | Conf. |
|---|---|---|---|---|---|
| 0.15 | h/m | TERC 71-002-21.1 NYM (kábelszerű vezeték) **on a ready support**, 1–12 cores, 0.5–2.5 mm², including insulation measurement, ends not connected | Mórahalom (675 ÷ 4500) | 2023-01 | derived |
| 0.17 / 0.30 | h/m | TERC 71-002-21.2 (4 mm², NYM 5×4) / 21.5 (16 mm², NYM 5×16), the same | same (765 / 1350) | 2023-01 | derived |
| 0.15 | h/m | TERC 71-002-17.1 control cable (YSLY-JZ) on a ready support, 3–48 cores, 1–2.5 mm² | same | 2023-01 | derived |
| 0.15 / 0.19 | h/m | TERC 71-002-20.1.1 / 20.1.2 NYM drawn into conduit or duct, ≤2.5 mm² / 4–6 mm² | same (675 / 855) | 2023-01 | derived |
| 0.04 / 0.05 / 0.12 | h/m | TERC 71-002-1.2 / 1.3 / 1.5 single-core H07V-K into conduit, 4–6 / 10–16 / 50–70 mm² | same (180 / 225 / 540) | 2023-01 | derived |
| 0.08 / 0.11 / 0.17 / 0.23 / 0.42 / 0.59 | h/m | 4-core + E PVC/PVC cable **on tray**, 2.5 / 6 / 16 / 35 / 95 / 150 mm². Fixed to the top of horizontal single-side-supported tray | Methvin https://methvin.co/production-rates/mechanical-electrical/cable/cabling-and-conduits/ and Menlo (same table) | n.d. | second-hand (origin unknown, UK-style) |
| 0.11–0.32 | h/m | MIMS single core 6–120 mm² on tray (4-core 4–25 mm²: 0.11–0.25) | same | n.d. | second-hand |
| 0.04 / 0.06 / 0.08 / 0.10 | h/m | 6242Y flat twin & earth **to tray**, 1–2.5 / 6 / 10 / 16 mm² (surface clipped 0.06–0.20; in void 0.03–0.20) | Ensign guide (URL above) | 2024 | published (licence-restricted) |
| 0.049 / 0.089 | h/m | Cable 3.5 mm² (AWG 12) 2-core / 4-core; 22 mm² 4-core 0.157; 50 mm² 4-core 0.239. Height ≤3 m. Not specific to tray | TheProjectEstimate electrical page (URL above) | 2020 | second-hand |
| 1.5 / 2.0 / 3.0 / 3.5 / 7.0 / 7.5 / 9.9 | **min/m** | KFE "Mantelleitung einziehen / auf vorhandene Pritschen und Wannen verlegen": NYM-J 3×1.5 / 3×2.5 / 5×2.5 / 5×4 / 4×16 / 4×25 / 4×35 (= 0.025–0.165 h/m) | KFE sample (URL above) | Stand 7/2014 | published (sample) |
| 4.25 | h/1000 ft (≈0.014 h/m per conductor) | NECA MLU, #12 THHN pulled into conduit | Mike Holt in EC&M https://www.ecmweb.com/content/article/20885941/let-labor-hours-lead-the-way | 2000 (edition not stated) | second-hand |
| 0.8 / 2.6 / 6.5 | h/100 ft per conductor | THHN #12 / #4 / 4/0 pulled in raceway | Field-PM (URL above) | n.d. | illustrative |
| 9 / 6.5 / 4.5 | h per 100 ft of run | Lapp Tray Calculator: THHN in conduit vs VNTC tray cable vs "Tray II" cable in tray (system totals) | http://www.lappusa.com/TrayCalculator/index.htm (page could not be opened, certificate error; figures from the search-engine summary) | n.d. | second-hand, unverified |
| 1–2 | min/m | "Kabel einziehen" (CH), new build; renovation 1.3–3 | Baunex https://baunex.ch/blog/kalkulation-elektroinstallation-leitfaden (own estimates, not NPK) | 2026 | estimate |

### 3.4 High-bay / industrial luminaire and linear / batten luminaire, per piece

| Value | Unit | Task / conditions | Source | Ed./year | Conf. |
|---|---|---|---|---|---|
| 1.35 | h/each | TERC 71-010-2.7 "Felületre szerelt lámpatest elhelyezése előre elkészített tartószerkezetre, zárt, LED-es kivitelben" (round LED panels 13–80 W; one line with inverter is 7035 Ft, not round). Probably includes connection; looks high for small panels | Mórahalom (6075 ÷ 4500) | 2023-01 | derived |
| 1.33 | h/each | **High bay luminaire**, plus 0.45 h per suspension drop. Wire guard 0.17 | Ensign guide | 2024 | published (licence-restricted) |
| 1.00 | h/each | **Low bay luminaire** (wire guard 0.17) | same | 2024 | published |
| 0.75 / 1.00 | h/each | Floodlight small / large | same | 2024 | published |
| 0.33–0.60 | h/each | Surface modular / linear fittings 600–1800 mm (recessed 600×600 2–4 tube 0.40–0.45). Column mapping in the PDF is partly garbled, so treat as a range | same | 2024 | published (range) |
| 0.65 | h/each | Strip / wrap fixture 4 ft; LED 2×4 lay-in 0.80 | Field-PM | n.d. | illustrative |
| ~2.0 | mh/each | T5 high bay replacement at 20 ft with a lift (1 h journeyman + 1 h helper), one contractor's figure | Mike Holt forum https://forums.mikeholt.com/threads/pricing-high-bay-t5-installation.59139/ (403 to fetch; from search summary) | old | second-hand |
| 15–25 | fixtures per crew-day | Experienced crew, new high bays (≈0.3–0.5 crew-h each) | vendor blog https://blog.1000bulbs.com/home/best-commercial-led-high-bay-fixtures (via search summary) | n.d. | vendor estimate |
| 20–30 | min/each | "Leuchte montieren, Standard" (CH new build); renovation 26–45 min | Baunex | 2026 | estimate |

### 3.5 Removal of existing luminaires / devices, per piece

| Value | Unit | Task / conditions | Source | Ed./year | Conf. |
|---|---|---|---|---|---|
| **0.20 + 0.05** | h/each (villanyszerelő + segédmunkás) | TERC 71-000-1.13 "mindennemű fényforrás és lámpatest leszerelése": lamp out, luminaire disconnected and removed, accessories gathered, debris stacked | TERC sample https://www.terc.hu/documents/IX_1.pdf | ÖN 71, printed 2015-10-20 | **published** |
| 0.10 + 0.05 | h/each | 71-000-1.11 switches, sockets, wall lampholders, bells, push buttons, thermostats, stair timers | same | 2015 | published |
| 0.36 + 0.04 | h/each | 71-000-1.12 industrial switches / industrial sockets | same | 2015 | published |
| 0.12 + 0.08 | h/each | 71-000-1.15 contactors, RCDs, motor protection switches | same | 2015 | published |
| 0.40 + 0.10 | h/each | 71-000-1.14 fuse / distribution boards (incl. enclosed), signalling equipment | same | 2015 | published |
| 0.04 + 0.04 | h/m | 71-000-2.4 earth conductor removed from clamps or **cable ladder** (no reinstatement) | same | 2015 | published |
| 0.10 + 0.20 | h/each | 71-000-3.1 transformer (open or closed) removal | same | 2015 | published |
| (scope) | | STEIGER 2025: luminaire removal positions include disposal, but not re-installation, storage or cleaning | STEIGER *Informationen zu den Kalkulationsdaten 2025* https://www.asteigerag.ch/userfiles/file/Download/PDF/Informationen%20zu%20den%20Kalkulationsunterlagen%202024.pdf | 2025 | published (scope only) |
| (none) | | KFE has chapters 11.71–11.75 (removal of cables, support systems, switchgear, luminaires), but the sample shows no values | KFE sample | 2014 | n/a |

Note on the TERC sample: each figure is printed under the Új / Felújítás column pair, and the layout puts it in the right-hand (Felújítás) position. That fits demolition, which is a renovation item, but check against the book before relying on the column.

### 3.6 Surface junction box (IP) install / replace; terminations per conductor

| Value | Unit | Task / conditions | Source | Ed./year | Conf. |
|---|---|---|---|---|---|
| 0.21 | h/each | TERC 71-001-11.2.1 "Elágazó doboz illetve szerelvénydoboz elhelyezése, falon kívül, bármely méretben, IP 66 védettségig" (Mdn 100 and Mdn 150, both the same) | Mórahalom (945 ÷ 4500) | 2023-01 | derived |
| 0.17 / 0.21 | h/each | TERC 71-002-71.1.2 / 71.1.3 "Vezeték összekötése és bekötése készülékbe, kábelsaru nélkül", 3–4 / 5 conductors (≈0.04–0.06 h per conductor) | same (765 / 945) | 2023-01 | derived |
| 0.08 | h/each | TERC 71-012-3 motor connection check with three test runs | same (360) | 2023-01 | derived |
| 7.5 / 7.5 / 12.0 / 18.0 / 37.5 / 51.0 | min/each | KFE 06.01.01–06: terminate ("verklemmen") an existing junction box: Abzweigdose (≤5 terminals); box 80×80 (≤5 push-in terminals) / 100×100 (≤8) / 150×150 (≤12) / 200×200 (≤25) / 250×250 (≤34). ≈1.5 min per terminal | KFE sample | Stand 7/2014 | published (sample) |
| 1.5–1.8 / 2.2 | min/each | KFE single push-in terminal fitted into an existing box (1.5–1.8); 3-pole luminaire terminal 2.2 | same | 2014 | published |
| 0.25 / 0.27 / 0.30–0.33 | h/each | Square steel box 4"×4"×1½" / 2⅛" deep / 4-11/16", connected to conduit, flush or surface, ≤12 ft | NEE 2018 preview (URL above) | 2018 | published (sample) |
| 0.75 | h/each | "Junction box, large, mount + cover" | Field-PM | n.d. | illustrative |
| 0.70 | h/each | Conductor lug 2/0, one electrician, includes stripping (4/0 similar) | NEE 2018 preview | 2018 | published (sample) |

---

## 4. Condition, height and quantity adjustment rules (published)

**STEIGER Kalkulation 2025 (CH, ~20 000 Leistungspositionen; A. Steiger AG / ELTEC AG)**, pp. 21.1, 21.18:
- Prices are calculated for normal conditions **up to 3.5 m** installation height.
- Height surcharge on the total price / on the labour share:
  - 3.5–5 m: **10% / 15%**
  - 5–8 m: **20% / 30%**
  - 8–12 m: **30% / 40%**
  - above 12 m: by agreement
- **Scaffold and lift rental are covered by the surcharge.**
- Worked example: a gym at 6.5 m, 40% of the scope affected, 20% on that part.
- P-price (small jobs) time = K-time **+20%**.
- Times include preparation and follow-up (AVOR to Rückschub). STEIGER says not to judge single positions, only whole sections.

**NECA labour adjustment chart** (electricalestimating101.com, 2022; https://electricalestimating101.com/wp-content/uploads/2022/03/Estimating-101-NECA-LABOR-ADJUSTMENT-CHART.pdf):
- **Working height:** Normal up to 10 ft, Difficult 10–20 ft, Very Difficult 20 ft and up.
- 24+ factors are each graded 1/2/3: hours/week, shifts, documents, conditions, crew density, floors, job size, safety, occupied site, repetition, construction type, conduit type, voltage, coordination, change orders, and so on.
- Total score: 30–40 → Normal column; 41–70 → Difficult; 71–90 → Very Difficult.
- **The columns step up by about 25% each** (Don Kiper, EC&M, 2018-08-17, https://www.ecmweb.com/construction/estimating/article/20903843/understanding-labor).
- Kiper's example: 2" GRC ranges from 6.60 to 28.31 h/100 ft across conditions.
- NECA base assumptions (Mike Holt, 2000): building ≤3 storeys and ≤100 000 sq ft, 8 h/day and 40 h/week, skilled crew.
- What a NECA unit is made of: install ≈50%, layout 15%, material handling and cleanup 10%, supervision 10%, tools 10%, non-productive ≤5%.
- Excluded from NECA units: hoisting above 3 floors, cutting holes, testing.
- The current edition is the **2025–2027 Manual of Labor Units**, available to NECA members (two-year subscription) and online.

**Craftsman National Electrical Estimator** (2018 preview; the 2026 edition sells for $117.95):
- "Good" conditions: ≤12 ft above floor, 50–85 °F, 8 h/day and 5 days/week, materials on hand, adequate supervision.
- Multiply labour by **×1.10** for minor departures and by **×1.50 or more** for very poor conditions.
- Conduit work at 18 ft: **+15%**.
- Mostly exposed work: **+20%**.
- Long parallel feeder runs on a common trapeze: **up to −40%**.
- Benchmark run length is 50 ft; shorter runs cost more per foot.
- Check union high-time clauses (1.5× pay at 20–50 ft, 2× above 50 ft).

**Other published factors:**
- Field-PM (illustrative): 10–15 ft ×1.10–1.15; 15–25 ft on a lift ×1.15–1.25; congested or occupied ×1.15–1.30; remodel ×1.20–1.50.
- TheProjectEstimate: **+10% for every 1.5 m above 3 m**.
- Sparkquote (company example): 10–14 ft 1.10, 14–20 ft 1.25, above 20 ft 1.40, occupied 1.15, large repetitive quantities **0.95**. Factors in the same area multiply.
- Ensign: base times assume normal working height from low scaffold or steps, so add for greater heights (no figure given).
- KFE: base "Montagehöhe bis 3 m", with height surcharges as a separate position (Nr. 02.08.81).
- TurboAngebot 2026 (DE, citing KFE/ZVEH):
  - realistic productive time is 300–330 min per 8 h day
  - Nebenzeiten (setup, travel) +30–40%
  - Altbau +15–25% light, +30–50% medium, +60–100% heavy
- Bürgerle Montagezeiten (DE, SHK trade, but the warning applies generally): manufacturer-quoted installation times assume ideal conditions and usually have to be **doubled or tripled** to be realistic.
- TERC: the separate Új / Felújítás norm columns are TERC's own renovation adjustment. Height is not a separate factor in the sample shown.

---

## 5. Reference landscape (what exists, access, edition)

| Reference | Country | What it gives | Access / price | Current edition |
|---|---|---|---|---|
| TERC ÖN 71 (book) + TERC V.I.P. / ETALON | HU | normaidő per tétel, villanyszerelő and segédmunkás split, Új / Felújítás | 27 000 Ft book; VIP 150 000–239 900 Ft + ÁFA; ETALON 17 250 Ft + ÁFA; **licence forbids building databases from it** | book 2025; database updated quarterly |
| ÉN / ÉNK / ÉMIR | HU | older norm books (ÉN 1994; ÉMIR 1980s, vol. 7 electrical) | second-hand only; ÉMIR via KöVeT software | historical |
| NECA Manual of Labor Units | US | labour units in Normal / Difficult / Very Difficult columns, plus a factor score sheet | NECA members; online database | 2025–2027 |
| Craftsman National Electrical Estimator (Tyler) | US | manhours per unit (Craft@Hrs), "good" conditions | ~$118; free preview PDF (2018) | 2026 |
| RSMeans Electrical Costs | US | daily output and labour-hours per unit (e.g. 26 05 36.10 ladder tray, 26 51 13 interior lighting) | subscription; no legitimate free sample found | annual |
| Spon's M&E Services Price Book (AECOM) | UK | labour constants and measured-work prices; electrical installations section | ~£200+; no public sample pages found | 2026 (57th ed.); 2027 ed. out Oct 2026 |
| Ensign Electrical Labour Times Guide | UK | free single-man-hour times (tray, wire tray, cable, luminaires, accessories) | free PDF; **no copying into software or databases** | 2024 |
| Page, *Estimator's Electrical Man-Hour Manual* | US (industrial) | industrial manhours including tray | book (Gulf/Elsevier) | 3rd ed. 1999 |
| KFE Kalkulationshilfe (ZVEH / Meta) | DE | minutes per Leistungsposition (>14 000 positions) | book / download / KFE\|CONNECT; price on request (2012: €140) | annual (sample Stand 7/2014) |
| STEIGER Kalkulation / NPK Elektro (EIT.swiss) | CH | minutes plus Akkordpreise (~20 000 positions); NPK ~14 000 positions | paid | STEIGER 2025 |
| WKO Elektro-Daten-Service (Kalkulationshilfe / Bauzeitenkatalog, LB-Haustechnik) | AT | calculation aids for Innung members | free for Innungsmitglieder, WKO login | 2025 |

---

## 6. Gaps and suggestions for the Kincstár price set

- **No free, licence-clean source covers all target tasks.** The best legal route is to build our own norm table from:
  - the published TERC demolition norms (cite them; they are a few values);
  - our own derived benchmarks from public budgets, with the method shown;
  - in-house time studies or recorded actuals, calibrated against the ranges above.
  Enter none of the Ensign or TERC tables wholesale.
- **Tray per metre:** sources differ in whether supports are included. TERC splits tray m (0.46 h) from supports (0.20 h each) and clips (0.01 h each). Ensign splits too (tray m plus brackets 0.30–0.50 h each). Keep the same split in Kincstár (per m + per support), with spacing as a parameter (1.5–2.25 m).
- **High bay:** values cluster at 1.0–1.35 h each at normal height, before any height factor. At 6–12 m, apply STEIGER 20–40% on labour (lift included) or NECA "Very Difficult" (~+50%). Do not stack both.
- **Removal:** TERC gives 0.25 h each for a luminaire and 0.15 h for a small device. Industrial removal at height should get the same height factor.
- **Terminations:** ≈0.03–0.04 h per small conductor (KFE ≈1.5 min per terminal; TERC 0.17 h for 3–4 conductors, which includes connecting into the device).
- **Still open:**
  - TERC norms for perforated tray (71-001-43/44.x?) and ladder tray. Get them via one ETALON lookup.
  - TERC norms for 71-010 high-bay / industrial luminaires (e.g. 71-010-4.x, -5.x).
  - NECA tray and high-bay units, which need a NECA member or the paid online MLU.
  - The Spon's electrical labour constants, which need the book.

---

## Sources consulted (main)

- TERC volume list and samples: https://www.terc.hu/oldal/kotetkiosztas-mintaoldalak ; sample IX/1 https://www.terc.hu/documents/IX_1.pdf ; ETALON kiírás sample https://www.terc.hu/documents/uj_kiiras_QLRH.pdf ; product pages https://www.terc.hu/konyv/71-elektromos-energia-ellatas-villanyszereles , https://www.terc.hu/konyv/elektromos-munkak-normakonysorozata , https://www.terc.hu/termek/terc-vip-bronz-free ; licence https://terc.hu/documents/TERC_VIP_licencszerzodes_20240701.pdf
- Public priced budget (derivation): https://www.morahalom.hu/msite/200/tanhotel-befejezes.pdf ; counter-example: https://kornye.hu/files/Documents/file/dcb62ef9-0552-44f5-8e0b-c9e0b16557e3.pdf
- Forum: https://villanyszerelo.forum.hu/index.php?topic=2388.0
- NECA via third parties: https://championfiberglass.com/neca-labor-rates/ ; https://www.ecmweb.com/construction/estimating/article/20903843/understanding-labor ; https://www.ecmweb.com/content/article/20885941/let-labor-hours-lead-the-way ; https://electricalestimating101.com/wp-content/uploads/2022/03/Estimating-101-NECA-LABOR-ADJUSTMENT-CHART.pdf
- Craftsman NEE preview: https://craftsman-book.com/media/static/previews/2018_NEE_book_preview.pdf
- UK: https://ensignonline.co.uk/wp-content/uploads/2024/05/Ensign-Software_Electrical-Labour-Times-Guide-2024.pdf ; https://menlo-academy.com/labour-factors/ ; https://methvin.co/production-rates/mechanical-electrical/cable/cabling-and-conduits/ ; Spon's listings https://www.professionalbooks.co.uk/spons-mechanical-and-electrical-services-price-book-2026-9781041079408
- Other: https://www.theprojectestimate.com/cable-tray-installation-man-hours/ ; https://www.theprojectestimate.com/electrical-installation-manhours/ ; https://www.field-pm.com/charts/electrical-labor-units ; https://www.techlinetoolkit.com/resources/cable-tray-vs-conduit-cost-comparison
- DE / CH / AT: https://www.kfe-service.de/downloads/downloadcenter/KFE-Buchausgabe/kfe_buch_muster_l.pdf ; https://turboangebot.de/ratgeber/montagezeiten-elektro-kalkulieren ; https://www.asteigerag.ch/userfiles/file/Download/PDF/Informationen%20zu%20den%20Kalkulationsunterlagen%202024.pdf ; https://baunex.ch/blog/kalkulation-elektroinstallation-leitfaden ; https://www.montagezeiten.de/Portals/0/PDF-Dokumente/Handb%C3%BCcher/Handbuch%20Arbeitszeiten.pdf ; https://www.wko.at/gewerbe-handwerk/elektro-gebaeude-alarm-kommunikation/elektro-daten-service
