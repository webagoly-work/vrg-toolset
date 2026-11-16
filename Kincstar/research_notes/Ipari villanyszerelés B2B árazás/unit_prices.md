# Unit prices for industrial / commercial electrical installation in Hungary, 2024–2026

Research date: 2026-11-16. Scope: per-unit prices (Ft/m, Ft/db) for typical industrial electrical tasks, **labour-only first** (the client buys the material), with material prices kept separate and used only as context. General market research. No client or job was searched for.

Confidence labels (as in `commercial_model.md`): **measured** = stated in a primary source; **derived** = calculated by me from a sourced figure; **estimate** = my judgement, no direct source. **Proxy** = the figure is for a neighbouring task, sector or year, not the target itself.

VAT abbreviations: **nettó** = VAT not included; **bruttó** = VAT included; **ÁAM** = the seller is VAT-exempt (alanyi adómentes), so the price has no VAT; **unknown** = the source does not say.

## Source quality: read this first

1. **There are no public 2024–2026 priced BoQs (árazott költségvetés) for hall-lighting or industrial electrical work in the search index.** I tried many angles: EKR, the KH CoRe dokumentumtár (`kereso-core.kozbeszerzes.hu`), municipal sites, Döntőbizottság decisions and state-company tenders. What I found was either:
   - priced, but older: a 2021 public building BoQ (HKT-022/2021), which has the best line-item detail;
   - priced and in the window, but a different sector: public street lighting in Döntőbizottság decision D.571/27/2025, with bids from 2021–2023; or
   - 2024 and priced, but mostly low-voltage / fibre work: the BKSZTT works contract of 2024.

   The search engine barely indexes EKR attachments. Getting a real 2024–2026 industrial BoQ means pulling tender documents straight from EKR, which needs a login. That is a gap. Nothing below fills it with invented numbers.
2. The **2025–2026 market figures** come from residential-leaning contractor price lists and aggregator pages (JóSzaki, daibau, szakiweb, Kristófvill, Kecskemét/kulmelectric). They are real published prices, but few are industrial. Where a figure is from a residential context it is marked as a proxy.
3. **munkadijak.hu describes itself as "AI-piaci irányár"** (AI-generated market guide price, 2026-09). It is listed for completeness, with low confidence.
4. **No height-banded unit prices or official height multipliers were found.** Only coarse thresholds exist; see §9.
5. Prompt-injection note (corrected 2026-11-16): one case is confirmed. A legrady.hu search result's title carried the site's own leftover AI article template (meta description, headline, image-search fields), a sign of mass-produced SEO content; its scissor-lift price table is treated as low-trust and not used. villgeneral.hu (a parked domain) and vbfmeres.hu were flagged only by the fetch tool's summariser, which most likely mistook the research prompt for page content: probable false alarms, raw text never seen. Nothing on any page changed what was done; only prices actually on the pages were used.
6. Process note: the researcher instruction file named in the brief (`…/deep-research/references/researcher.md`) could not be read, because the session's permission setting blocks reads outside the working directories. This note follows the format of the sibling `commercial_model.md` instead.

### How the 2021 BoQ is brought forward (escalation proxy)
The HKT-022/2021 labour unit prices (díj egységár) are escalated with the official construction rezsióradíj series: **4,530 Ft/h (2021)** → **7,830 Ft/h net (2026, 4/2026. (VII. 10.) KBM rendelet)**. The factor is **×1.7285**. Confidence: derived; proxy, because the bidder's own 2021 hourly rate is unknown. Sources: [njt 4/2026 KBM r.](https://njt.jog.gov.hu/jogszabaly/2026-4-20-9J), [Adózóna 2022 (2021 = 4,530)](https://adozona.hu/altalanos/Ennyi_lesz_a_minimalis_epitoipari_rezsiorad_L7Q6XJ).

---

## 0. Hourly anchors (used to sanity-check the unit prices)

| Value | Unit | Year | Source | Region | VAT | Basis | Confidence | Proxy? |
|---|---|---|---|---|---|---|---|---|
| 7,830 | Ft/óra | 2026 | [4/2026 KBM r.](https://njt.jog.gov.hu/jogszabaly/2026-4-20-9J) | national | nettó | recommended construction rezsióradíj (cost rate, ~2% profit inside) | measured | no |
| 12,500 | Ft/óra | 2024 | [BKSZTT works contract, FV Zrt. settlement prices](https://kereso-core.kozbeszerzes.hu/data/dokumentumtar/136118/cbaf73ba-9abc-4c52-8030-6a55a7a91dda.pdf) | Budapest | nettó | "szennyvízágazati erősáramú villamossági szerelő" settlement rate; includes overhead + "reasonable profit" | measured | partly (utility sector) |
| 12,000 | Ft/óra | 2024 | same contract | Budapest | nettó | low-voltage electrician / mechanical fitter | measured | partly |
| 12,000 – 18,500 (typ.) – 25,000 | Ft/óra | 2026 | [JóSzaki ipari villanyszerelés](https://joszaki.hu/arak/ipari-villanyszereles) | national | unknown | industrial electrician hourly rate (unnamed "public list") | measured (weak source) | no |
| +25 – 30% | % | 2026 | same | national | – | weekend surcharge | measured (weak) | no |
| 8,000 – 14,000 | Ft/óra | 2025-12-29 list | [kulmelectric (Kecskemét)](https://kulmelectric.hu/villanyszerelo-kecskemet-hibaelharitas-villanyszerelo-kecskemet-arak-kulcsar-mihaly/) | Kecskemét | unknown (travel "+ÁFA") | labour only | measured | residential-leaning |

Derived: at 12,500 Ft/h, the market range of 4,500–8,500 Ft/m for cable tray (see §1) means about **0.36–0.68 h per metre**. A high-bay fitting at 8,000–18,000 Ft/db means about **0.6–1.4 h per fitting**. Confidence: derived.

---

## 1. Cable tray (kábeltálca) and supports (tartókonzol, menetes szál)

### Takeaway
The only labour-only market figure for tray installation is **4,500–8,500 Ft/fm** (Kecskemét, end-2025). The 2021 public BoQ, escalated, gives about **6,900 Ft/m** for a 200 mm perforated tray (ceiling-fixed, supports and fittings counted separately) and about **3,850 Ft/db** for each ceiling hanger. The two agree reasonably well. No source splits perforated, wire-mesh and ladder tray in labour terms. The "ladder" figure from the AI aggregator looks implausibly low.

| Value | Unit | Year | Source | Region | VAT | Basis | Confidence | Proxy? |
|---|---|---|---|---|---|---|---|---|
| 4,500 – 8,500 | Ft/fm | 2025 (list dated 2025-12-29) | [kulmelectric](https://kulmelectric.hu/villanyszerelo-kecskemet-hibaelharitas-villanyszerelo-kecskemet-arak-kulcsar-mihaly/) | Kecskemét | unknown | labour only, "kábeltálca szerelés" | measured | no |
| 3,995 | Ft/m | 2021 | [HKT-022/2021 priced BoQ](https://kereso-core.kozbeszerzes.hu/data/dokumentumtar/64768/304c5e4c-26dc-4565-a326-cf624231a4d9.pdf), item 71/7 "Kábeltálca elhelyezése, tartószerkezet nélkül, … mennyezetre rögzítve, szélesség: 200 mm-ig, oldalmagasság: 60 mm" (OBO RKSM 620, 60 m) | unknown (public building) | nettó | labour unit price (díj) | measured | yes (2021, not industrial) |
| **6,905** | Ft/m | 2026-equivalent | derived from the 3,995 above ×1.7285 | – | nettó | labour | derived | yes |
| 2,878 | Ft/m | 2021 | same BoQ, material for the same item | – | nettó | material only | measured | yes |
| 2,225 | Ft/db | 2021 | same BoQ, item 71/8 "Kábeltálca tartószerkezetek elhelyezése, mennyezetre rögzítéshez" (OBO TPD/245 ceiling hanger, 40 db) | – | nettó | labour | measured | yes (2021) |
| **3,846** | Ft/db | 2026-equivalent | derived ×1.7285 | – | nettó | labour per hanger | derived | yes |
| 2,365 | Ft/db | 2021 | same item, material | – | nettó | material | measured | yes |
| 4,000 – 20,000 | Ft/fm | 2026-09 | [munkadijak.hu](https://munkadijak.hu/epitoipar/villanyszereles) "Fém kábeltálca felszerelése" | national | unknown | "munkadíj"; self-described AI guide price | estimate (source's own) | no |
| 1,200 – 4,500 | Ft/fm | 2026-09 | same, "Kábellétra felszerelése" | national | unknown | AI guide price; looks too low next to the tray figure | estimate (low confidence) | no |
| 3,524.50 | Ft/fm | ~2019 (search snippet; file not opened) | [Balaton Museum BoQ](https://balatonimuzeum.hu/wp-content/uploads/kozbesz_4_6_villamossag_osszesitett.pdf) "kábeltálca … tartószerkezettel, idomokkal … 200 mm" | Keszthely | unknown | unknown whether material or labour; garbled extract | measured (unverified) | yes (old) |

**Material context only (not labour):**

| Value | Unit | Year | Source | VAT | Note |
|---|---|---|---|---|---|
| 2,007 / 2,872 / 3,679 | Ft/fm | undated (live webshop, read 2026-11) | [onlinevill.hu](https://www.onlinevill.hu/termekkategoria/fem-kabeltalcak-es-tartozekaik) | nettó | Vergokan KBSCL 60×100 / 60×200 / 60×300 perforated, galvanised |
| 562 – 1,291 | Ft/db | same | same | nettó | wall brackets (konzol) 100–300 mm (Vergokan WSUN, Basor SCR) |
| 12,000 | Ft/fm | 2024 | [BKSZTT contract](https://kereso-core.kozbeszerzes.hu/data/dokumentumtar/136118/cbaf73ba-9abc-4c52-8030-6a55a7a91dda.pdf) | nettó | tray with cover 200×60, material line |

### Inferences
- **Proposed labour-only range (estimate), perforated or wire-mesh tray ≤200 mm, ≤4 m height, straight runs, supports counted separately: 4,500–7,000 Ft/m. Hangers or brackets (anchor + threaded rod + cross-member, or wall bracket): 2,500–5,000 Ft/db.** Both sources sit inside this. The upper end of the Kecskemét range probably includes supports.
- For 300–600 mm trays and for ladder tray, add about +20–50% per metre (heavier sections, two people). For bends, tees and cut-to-fit, either add per fitting (about 0.3–0.5 h each, i.e. 4,000–6,000 Ft) or add +15–25% on runs with many direction changes. All estimates; no source.
- Wire-mesh tray is usually faster per metre than perforated sheet tray (clip joints, cut with bolt cutters). It is reasonable to price it at or slightly below the perforated rate. Estimate.

### Gaps
- No priced 2024–2026 BoQ line for tray, threaded rod or hangers in an industrial setting.
- No labour split by tray type (perforated, mesh, ladder).

---

## 2. Surface-mounted rigid conduit (MÜ II / merev PVC védőcső) with snap-in clips

### Takeaway
Published labour-only prices for rigid conduit mounted on the wall surface cluster at **about 1,100–1,450 Ft/m** (JóSzaki, from public price lists, 2026). The 2021 BoQ has only conduit laid into chases or into dry-lining (250 Ft/m labour, about 430 Ft/m escalated). That item is cheaper because there is no clip fixing, so it is a lower bound rather than a match.

| Value | Unit | Year | Source | Region | VAT | Basis | Confidence | Proxy? |
|---|---|---|---|---|---|---|---|---|
| 1,100 (typ.) – 1,450 | Ft/m | 2026 | [JóSzaki falon kívüli villanyszerelés](https://joszaki.hu/arak/falon-kivuli-villanyszereles) "Merev falú cső elhelyezése falon kívülre (11–35 mm)" | national | unknown | public electrician price list; reads as labour | measured | residential-leaning |
| 800 – 2,500 | Ft/fm | 2026-09 | [munkadijak.hu](https://munkadijak.hu/epitoipar/villanyszereles) "Merev műanyag védőcső szerelése falon kívül" | national | unknown | AI guide price | estimate | no |
| 650 (D16–D25), 1,000 (D32–D40) | Ft/m "-tól" (from) | ~2025 (search snippet; page later 404) | lanhalozat.hu "védőcső bilinccsel falon kívül" | Budapest? | unknown | from-price | measured (unverified, page gone) | no |
| 250 | Ft/m | 2021 | [HKT-022/2021](https://kereso-core.kozbeszerzes.hu/data/dokumentumtar/64768/304c5e4c-26dc-4565-a326-cf624231a4d9.pdf) "Merev, simafalú műanyag védőcső elhelyezése … falhoronyba / szerelt falszerkezetbe", MÜ II 16–40 mm (all sizes the same) | – | nettó | labour | measured | yes (in-wall, 2021) |
| 432 | Ft/m | 2026-equivalent | derived ×1.7285 | – | nettó | labour | derived | yes |

Material context: MÜ II 20 rigid conduit about **191–396 Ft/m**; KOPOS 5320 20 mm clip about **182 Ft** (argep.hu aggregator, undated, VAT unknown; search summary, not verified per listing). [argep MÜ II](https://www.argep.hu/trend/MUE2/Mue-20-vedoecsoe.html?mehr=3). 2021 BoQ material for MÜ II 16 / 25 / 40 mm: 168 / 198 / 475 Ft/m nettó.

### Inferences
- **Proposed labour-only range (estimate), MÜ II 16–25 mm surface-mounted with snap-in clips every 0.5–0.8 m, ≤4 m: 1,000–1,800 Ft/m. For 32–50 mm: 1,400–2,500 Ft/m.** Bends, heat-forming and fittings are inside the rate on straight runs. Count boxes separately (§6).
- A ceiling run at height costs more than a wall run; apply the height factor from §9.

---

## 3. Cable laying in tray / pulling into conduit, by cable size

### Takeaway
This is the most size-sensitive item, and the sources disagree the most. The HKT-022/2021 BoQ gives TERC-style norms by method and cross-section, but it uses different norm families for NYM (on a support structure, very cheap) and NYY/YSLY ("in a trench or cable channel", much dearer). The market gives cable pulled into conduit at **100–200 Ft/m** (1.5–6 mm² single cores) and cable laid in tray at **700–2,500 Ft/m** (AI aggregator). A Kecskemét list gives **2,800–4,200 Ft/m** for a main supply run laid in tray or clamped to the wall.

| Value | Unit | Year | Source | Region | VAT | Basis | Confidence | Proxy? |
|---|---|---|---|---|---|---|---|---|
| 125 | Ft/m | 2021 | [HKT-022/2021](https://kereso-core.kozbeszerzes.hu/data/dokumentumtar/64768/304c5e4c-26dc-4565-a326-cf624231a4d9.pdf) "Kábelszerű vezeték elhelyezése előre elkészített tartószerkezetre … szigetelési ellenállás méréssel", NYM 3×1.5 (1,135 m) | – | nettó | labour; terminations excluded | measured | yes (2021) |
| 115 | Ft/m | 2021 | same, NYM 3×2.5 (915 m) | – | nettó | labour | measured | yes |
| 287 | Ft/m | 2021 | same, NYM 5×2.5 (20 m) | – | nettó | labour | measured | yes |
| 216 / 199 / 496 | Ft/m | 2026-equiv. | derived ×1.7285 from the three rows above | – | nettó | labour | derived | yes |
| 225 → 389 | Ft/m | 2021 → 2026-equiv. | same BoQ, H07V-U 1×6 pulled into conduit | – | nettó | labour | measured → derived | yes |
| 505 → 873 | Ft/m | 2021 → 2026-equiv. | same BoQ, H07V-K 1×25 pulled into conduit | – | nettó | labour | measured → derived | yes |
| 915 → 1,582 | Ft/m | 2021 → 2026-equiv. | same BoQ, NYY-J 3×1.5 "kábel fektetése kézi erővel, kábelárokba vagy kábelcsatornába" (tömeghatár ≤0.35 kg/m) | – | nettó | labour | measured → derived | yes (trench/channel norm) |
| 1,425 → 2,463 | Ft/m | 2021 → 2026-equiv. | same, YSLY-J 3×6 and 5×6 (0.36–0.65 kg/m) | – | nettó | labour | measured → derived | yes |
| 2,314 → 4,000 | Ft/m | 2021 → 2026-equiv. | same, NYY-J 5×16 (0.66–1.00 kg/m) | – | nettó | labour | measured → derived | yes |
| 100 (typ.) – 200 | Ft/m | 2026 | [JóSzaki falon kívüli](https://joszaki.hu/arak/falon-kivuli-villanyszereles) "Szigetelt vezeték behúzása védőcsőbe (1,5–6 mm²)" | national | unknown | public price list | measured | residential |
| 700 – 2,500 | Ft/fm | 2026-09 | [munkadijak.hu](https://munkadijak.hu/epitoipar/villanyszereles) "Kábel elhelyezése kábeltálcán" | national | unknown | AI guide price | estimate | no |
| 800 – 4,000 | Ft/fm | 2026-09 | same, "Falon kívüli erősáramú kábel rögzítése" | national | unknown | AI guide price | estimate | no |
| 2,800 – 4,200 | Ft/fm | 2025-12 | [kulmelectric](https://kulmelectric.hu/villanyszerelo-kecskemet-hibaelharitas-villanyszerelo-kecskemet-arak-kulcsar-mihaly/) "kábeltálcán vagy falon bilincselve" (new main supply line section) | Kecskemét | unknown | labour | measured | yes (main feeder, residential) |
| 3,500 – 5,500 | Ft/fm | 2025-12 | same, "vezetékcsere meglévő védőcsőben" | Kecskemét | unknown | labour | measured | yes (main feeder) |

**Material context (VAT as stated):** NYY-J 3×1.5 **367 Ft/fm bruttó**, NYY-J 5×10 **3,761 Ft/fm bruttó**, NYY-J 5×25 **10,562 Ft/fm bruttó** ([elektrikstore.hu](https://elektrikstore.hu/nyy-j-5x10-mm2-eroatviteli-foldkabel-fekete-pvc-szigetelesu-tomor-rez-0-6-1kv), undated, read 2026-11). MT 3×1.5 **500 Ft/fm nettó** (BKSZTT 2024). The 2021 BoQ materials: NYM 3×1.5 155, NYM 3×2.5 269, NYM 5×2.5 711, NYY-J 3×1.5 295, NYY-J 5×16 3,895 Ft/m nettó.

### Inferences: proposed labour-only bands (estimate, ≤4 m, open tray, ties included, terminations priced separately)

| Cable class | Examples | In open tray | Pulled into conduit |
|---|---|---|---|
| ≤ 5×2.5 mm² (light) | NYM/NYY 3×1.5 … 5×2.5 | 300 – 700 Ft/m | 400 – 900 Ft/m |
| 5×4 … 5×10 mm² (medium) | NYY/YKY 5×6, 5×10 | 700 – 1,500 Ft/m | 900 – 2,000 Ft/m |
| 5×16 … 5×35 mm² (heavy, ≥0.66 kg/m) | NYY 5×16, 5×25 | 1,500 – 3,500 Ft/m | 2,000 – 4,000 Ft/m |
| Cable clipped direct to wall/ceiling | any small | 1,000 – 2,500 Ft/m (fixing included) | – |

Basis: the 2021 BoQ, escalated, brackets the light class (about 200–500 Ft/m). The NYY/YSLY trench/channel norms, escalated (about 1,600–4,000 Ft/m), act as the upper bound for medium and heavy cable. The market figures (700–2,500 tray, 2,800–4,200 for main feeders) fall between. Pulling into conduit costs more than laying in tray for multi-core cable, because of friction and draw-wire handling. Long pulls with several bends take a 2–3-person crew for heavy sizes. Price per metre, plus a **per-run setup** (drum handling, pulling, labelling) of about 0.5–1 h. All estimates.

### Gaps
- No 2024–2026 BoQ with cable-laying lines by cross-section in an industrial building.
- The market sources do not split by cross-section at all.

---

## 4. Industrial / high-bay LED luminaires; batten and linear luminaires

### Takeaway
No source prices a high-bay luminaire for an industrial hall. The closest are the "high ceiling or hard to reach" items at **7,500–18,000 Ft/db** (typical 14,000, JóSzaki 2026), "large luminaire" at **10,000–25,000 Ft/db** (Kecskemét 2025), and "hard-to-reach surfaces" at **14,000–16,500 Ft/db** (szakiweb 2026). Standard fittings mounted up to 3 m are **5,000–15,000 Ft/db** (daibau, explicitly ≤3 m, one worker). In the 2021 public BoQ, IP65/IP20 LED fittings were installed for **2,200–3,250 Ft/db** of labour, about **3,800–5,600 Ft/db** escalated to 2026.

| Value | Unit | Year | Source | Region | VAT | Basis | Confidence | Proxy? |
|---|---|---|---|---|---|---|---|---|
| 7,500 – 14,000 (typ.) – 18,000 | Ft/db | 2026-10 | [JóSzaki lámpa felszerelés](https://joszaki.hu/arak/lampa-felszereles) "Lámpa felszerelése magas mennyezeten vagy nehezen elérhető helyen" (also quoted as ">2.5 m") | national | unknown | labour | measured | residential high ceiling |
| 4,750 – 7,000 | Ft/db | 2026 | [JóSzaki villanyszerelés](https://joszaki.hu/arak/villanyszereles) "Lámpa felszerelése", middle half of 741 pros | national | unknown | labour | measured | residential |
| 4,000 – 8,500 (typ.) – 15,000 | Ft/db | 2026 | same, "Lámpatest bekötése" | national | unknown | labour | measured | residential |
| 5,000 – 15,000 | Ft/db | 2026-02-18 | [daibau](https://www.daibau.hu/arak/villanyszerelo_villanyszereles) "Lámpatest felszerelése": removal + mounting, **up to 3 m**, one worker, luminaire and extra wiring excluded | national | unknown | labour | measured | general |
| 5,000 – 10,000 | Ft/db | 2025-12 | [kulmelectric](https://kulmelectric.hu/villanyszerelo-kecskemet-hibaelharitas-villanyszerelo-kecskemet-arak-kulcsar-mihaly/) normal luminaire | Kecskemét | unknown | labour | measured | residential |
| 10,000 – 25,000 | Ft/db | 2025-12 | same, "Csillár vagy nagy lámpa" | Kecskemét | unknown | labour | measured | proxy for large fittings |
| 14,000 – 16,500 | Ft/? (unit not stated, per piece implied) | 2026 | [szakiweb](https://szakiweb.hu/lampa-szereles-arak) "Lámpatestek felszerelése – nehezen elérhető felületek" | national | unknown | labour | measured | proxy |
| 3,800 – 6,500 | Ft/? | 2026 | same, "Falon kívüli, LED-es lámpatestek elhelyezése – mennyezetre" | national | unknown | labour | measured | proxy for batten |
| 19,000 – 30,500 | Ft/? | 2026 | same, "Por- és páramentes fénycsöves lámpatest (anyag + munkadíj)" | national | unknown | **all-in** (material + labour) | measured | proxy for IP65 batten, all-in |
| 5,000 "-tól" (from) / 15,000 "-tól" | Ft/db | 2026 (valid to 2026-03-31) | [Kristófvill](https://kristofvill.hu/arlista) general / "komplex szerelést igénylő" lamps | Budapest + agglomeration | ÁAM | labour | measured | residential |
| 3,251 / 2,351 / 2,210 | Ft/db | 2021 | [HKT-022/2021](https://kereso-core.kozbeszerzes.hu/data/dokumentumtar/64768/304c5e4c-26dc-4565-a326-cf624231a4d9.pdf): 37 W recessed LED panel (L1) / 22.7 W IP44 (L2) / 20 W IP65 ceiling (L3) | – | nettó | labour | measured | yes (2021, office-type) |
| 5,619 / 4,064 / 3,820 | Ft/db | 2026-equiv. | derived ×1.7285 | – | nettó | labour | derived | yes |
| 3,500 – 12,000 / 6,000 – 22,000 | Ft/db | 2026-09 | [munkadijak.hu](https://munkadijak.hu/epitoipar/villanyszereles) ceiling / suspended luminaire | national | unknown | AI guide price | estimate | no |

**All-in, public street lighting (proxy only; LED luminaire supplied and fitted from a bucket truck):** **94,861–199,100 Ft/db nettó** per luminaire for BGP281 LED30/45/60-class fittings, in bids of 2021–2023 to four municipalities (Jánkmajtis, Füzesabony, Békésszentandrás, Pilisvörösvár), quoted in Döntőbizottság decision D.571/27/2025. Example: one joint bid priced 542 db LED30 at 173,899 Ft/db (94,253,258 Ft in total). Confidence: measured; proxy (different sector; the price includes the luminaire). [D.571/27/2025 (atlatszo copy)](https://atlatszo.hu/wp-content/uploads/2026/02/D.571-27-2025._hatarozat.pdf)

Material context: LED high-bay 100–150 W at about **10,000–48,000 Ft/db** in webshops, up to **75,000 Ft** with sensor and dimming (search summary of vilagitascenter, onlinevill, ledbau, s-lightled; VAT mostly bruttó, undated). Not verified per listing.

### Inferences: proposed labour-only bands (estimate)
- **High-bay LED (UFO or linear high-bay), hung from an existing hook, chain or threaded rod, connected with a short pendant cable or plug, lift on site: 8,000–15,000 Ft/db at 4–8 m; 12,000–20,000 Ft/db at 8–12 m.** Lift rental goes on a separate line (§9). The market high-ceiling figures (7,500–18,000) and an implied time of about 0.6–1.4 h at 12,500 Ft/h support this.
- **New suspension points** (anchor + threaded rod or wire rope + hook), where needed: 2,500–5,000 Ft per point, as for tray hangers (§1).
- **Batten / linear IP65 (por- és páramentes) at ≤4 m: 4,000–8,000 Ft/db**, from the 2021 BoQ escalated (about 3,800) and the market (3,800–7,000). **Continuous-row (trunking) systems:** price per metre of rail plus per insert. No source; estimate 2,500–5,000 Ft/m rail plus 2,000–4,000 Ft per insert.
- Volume effect: on a hall with 50+ identical fittings, the per-piece cost falls (same lift position, repetitive work). A 10–25% volume discount against the single-fitting market rates is plausible. Estimate.

---

## 5. Removal of old fixtures and fittings (bontás, leszerelés)

### Takeaway
Residential removal is cheap: **500–4,000 Ft/db**. The Kecskemét list prices "removal only" at **50% of the new-installation fee**. Public street-light removal from a bucket truck was priced at **7,629–9,500 Ft/db** (2021–2023 bids), the only "removal at height" figure found.

| Value | Unit | Year | Source | Region | VAT | Basis | Confidence | Proxy? |
|---|---|---|---|---|---|---|---|---|
| 500 – 1,000 | Ft/? (per piece implied) | 2026 | [szakiweb](https://szakiweb.hu/lampa-szereles-arak) "Lámpatest bontása" | national | unknown | labour | measured | residential |
| 500 "-tól" (from) | Ft/db | 2026 | [Kristófvill](https://kristofvill.hu/arlista) "Lámpa bontása"; "Szerelvény bontása" 500 Ft/db | Budapest | ÁAM | labour | measured | residential |
| 1,000 and 4,000 | Ft/db (two offers) | 2026 | [JóSzaki lámpa](https://joszaki.hu/arak/lampa-felszereles) | national | unknown | labour, travel extra | measured | residential |
| 800 – 4,000 | Ft/db | 2026-09 | [munkadijak.hu](https://munkadijak.hu/epitoipar/villanyszereles) "Meglévő lámpatest bontása"; sockets and switches 800–3,500/4,000 | national | unknown | AI guide price | estimate | no |
| 600 – 2,500 | Ft/fm | 2026-09 | same, "Falon kívüli villamos vezeték bontása" | national | unknown | AI guide price | estimate | no |
| 50% of new-install fee | ratio | 2025-12 | [kulmelectric](https://kulmelectric.hu/villanyszerelo-kecskemet-hibaelharitas-villanyszerelo-kecskemet-arak-kulcsar-mihaly/) "Régi berendezés leszerelése (csak)" | Kecskemét | – | labour | measured | general rule |
| 7,000 – 12,000 | Ft/db | 2025-12 | same, "Lámpatest csere (le- és felszerelés)" | Kecskemét | unknown | labour, removal + refit | measured | residential |
| 8,500 / 9,500 / 7,629 | Ft/db | bids 2021–2023, decision 2025 | [D.571/27/2025](https://atlatszo.hu/wp-content/uploads/2026/02/D.571-27-2025._hatarozat.pdf) "Bontási tevékenység (régi lámpatestek leszerelése)", 287 / 490 / 612 db | Szabolcs / Heves / Békés / Pest municipalities | nettó | labour (removal from mast) | measured | yes (street lighting) |
| 1,670,980 | Ft/klt (lump sum) | same | same decision, "Leszerelt lámpatestek szállítása" (transport of removed fittings, 1,554 db) | – | nettó | lump sum, about 1,075 Ft/db derived | measured / derived | yes |

### Inferences
- **Proposed: removal of an old hall luminaire (fluorescent batten / HID high-bay), disconnect and make safe, lower to floor, at the same lift position as the new fitting: 2,000–5,000 Ft/db. If done as a separate campaign: 3,500–7,000 Ft/db. Removing old tray or conduit: 600–1,500 Ft/m.** Waste handling and disposal (fluorescent tubes are hazardous waste) is a separate line. Estimate, between the residential figures and the street-light figure.

---

## 6. Surface IP junction box replacement / reboxing (falon kívüli IP kötődoboz csere)

### Takeaway
There is no direct price. The 2021 BoQ places a surface box (OBO A11) for **521 Ft/db** labour (about **900 Ft** escalated), but that is placement only, without stripping and re-terminating. "Junction box connection with connectors" is **1,500–7,000 Ft/db** (AI aggregator). A flush box replacement in a domestic setting is **6,000–9,000 Ft/db** (Kecskemét).

| Value | Unit | Year | Source | Region | VAT | Basis | Confidence | Proxy? |
|---|---|---|---|---|---|---|---|---|
| 521 → 901 | Ft/db | 2021 → 2026-equiv. | [HKT-022/2021](https://kereso-core.kozbeszerzes.hu/data/dokumentumtar/64768/304c5e4c-26dc-4565-a326-cf624231a4d9.pdf) "Elágazó doboz … elhelyezése, falon kívül, bármely méretben", OBO A11 (230 db); material 278 | – | nettó | labour, placement only | measured → derived | yes |
| 852 → 1,473 | Ft/db | 2021 → 2026-equiv. | same BoQ, "Kábelcsatlakozás kialakítása bekötéssel, sorkapocsra, keresztmetszet: 16 mm²-ig" | – | nettó | labour per cable termination | measured → derived | yes |
| 48 | Ft/db | 2021 | same, "Vezetékösszekötők elhelyezése" (1,000 db) | – | nettó | labour per connector | measured | yes |
| 1,500 – 7,000 | Ft/db | 2026-09 | [munkadijak.hu](https://munkadijak.hu/epitoipar/villanyszereles) "Kötődoboz bekötése vezeték-összekötőkkel" | national | unknown | AI guide price | estimate | no |
| 6,000 – 9,000 | Ft/db | 2025-12 | [kulmelectric](https://kulmelectric.hu/villanyszerelo-kecskemet-hibaelharitas-villanyszerelo-kecskemet-arak-kulcsar-mihaly/) "Doboz csere mélyebbre (vésés)" | Kecskemét | unknown | labour, flush box with chasing | measured | yes (flush, domestic) |

### Inferences
- **Proposed: surface IP box replacement (remove old box, fix new IP55/65 box, fit glands, re-terminate up to 4 cables with connectors or terminals, label): 3,500–7,000 Ft/db at ≤4 m.** Add about 1,000–1,500 Ft per extra cable entry above 4, which matches the escalated per-termination figure. Estimate.

---

## 7. Rewiring / reconnecting existing lines (meglévő vezeték átkötése, áthúzása)

| Value | Unit | Year | Source | Region | VAT | Basis | Confidence | Proxy? |
|---|---|---|---|---|---|---|---|---|
| 3,500 – 5,500 | Ft/fm | 2025-12 | [kulmelectric](https://kulmelectric.hu/villanyszerelo-kecskemet-hibaelharitas-villanyszerelo-kecskemet-arak-kulcsar-mihaly/) "vezetékcsere meglévő védőcsőben" | Kecskemét | unknown | labour | measured | yes (main feeder) |
| 8,000 – 14,000 | Ft/kiállás (per outlet point) | 2025-12 | same, "Nullvezeték behúzása meglévő védőcsőbe" | Kecskemét | unknown | labour | measured | residential |
| 800 – 3,500 | Ft/fm | 2026-09 | [munkadijak.hu](https://munkadijak.hu/epitoipar/villanyszereles) "Falban vezetett villamos vezeték kihúzása" | national | unknown | AI guide price | estimate | no |
| 852 → 1,473 | Ft/db | 2021 → 2026-equiv. | HKT-022/2021 cable termination on terminal ≤16 mm² (see §6) | – | nettó | labour | measured → derived | yes |

### Inferences
- **Proposed: reconnect an existing cable at a new device or box (strip, terminate, test): 1,000–2,500 Ft per cable end. Re-pull or extend an existing line: price as new laying (§3) plus 30–50% for working around live or occupied installations.** If the extent is unknown at quote time, quote it hourly. Estimate.

---

## 8. Industrial sockets (CEE), sub-distribution connections, testing per circuit

### Takeaway
CEE socket mounting and connection, labour only: **15,000–45,000 Ft/db, median 25,000** (51 JóSzaki pros; "3-fázisú 16 A CEE, anyag nélkül", 2026). That likely includes some small cable work. Testing is mostly priced **per site plus per measuring point**: **38,000 Ft base + 280–300 Ft/point nettó**, or **45,000 Ft base + 600–800 Ft/circuit**.

| Value | Unit | Year | Source | Region | VAT | Basis | Confidence | Proxy? |
|---|---|---|---|---|---|---|---|---|
| 15,000 – 25,000 (median) – 45,000 | Ft/db | 2026 | [JóSzaki ipari](https://joszaki.hu/arak/ipari-villanyszereles) "Ipari dugalj/aljzat bekötése meglévő hálózatra (pl. 3 fázisú 16 A CEE, anyag nélkül)" | national | unknown | labour | measured | no |
| 55,000 | Ft (total) | 2026 (case) | same page, 32 A pendant CEE socket mounted, cable already present (mostly load measurement) | – | unknown | job total | measured (single case) | – |
| 8,000 – 30,000 | Ft/db | 2026-09 | [munkadijak.hu](https://munkadijak.hu/epitoipar/villanyszereles) "Háromfázisú ipari csatlakozóaljzat felszerelése" | national | unknown | AI guide price | estimate | no |
| 1,599 → 2,764 | Ft/db | 2021 → 2026-equiv. | HKT-022/2021 surface IP44 16 A double socket | – | nettó | labour | measured → derived | yes (domestic socket) |
| 2,025 → 3,500 | Ft/db | 2021 → 2026-equiv. | same, 3-pole load switch ≤63 A (Siemens Sentron) | – | nettó | labour | measured → derived | yes |
| 155,847 → 269,383 | Ft/klt | 2021 → 2026-equiv. | same, main distribution board ≤160 A, IP55, assembled on site (material 816,998) | – | nettó | labour | measured → derived | yes |
| 14,400 – 58,582 | Ft/klt | 2021 | same, small boards ≤63 A, IP30 (material 124,585–371,122) | – | nettó | labour | measured | yes |
| 3,500 – 5,000 | Ft/db | 2025-12 | [kulmelectric](https://kulmelectric.hu/villanyszerelo-kecskemet-hibaelharitas-villanyszerelo-kecskemet-arak-kulcsar-mihaly/) "Kismegszakító bővítése" (add a breaker) | Kecskemét | unknown | labour | measured | residential |
| 35,000 – 50,000 | Ft | 2025-12 | same, sub-board 4–8 modules | Kecskemét | unknown | labour | measured | residential |
| 100,000 – 250,000 | Ft/db | 2026-02 | [daibau](https://www.daibau.hu/arak/villanyszerelo_villanyszereles) "Alelosztószekrény" | national | unknown | **all-in** (device + installation) | measured | – |
| 38,000 base + 280 – 300 per point | Ft/site + Ft/felülvizsgálati pont | undated (read 2026-11) | [erintes-vedelem.hu](https://erintes-vedelem.hu/index.php/arak) | Budapest (call-out 4,000) / rural 250 Ft/km | **nettó** (stated) | inspection + report | measured | no |
| 45,000 base + 600 – 800 per circuit | Ft + Ft/fogyasztói áramkör | ©2025 | [vbfmeres.hu](https://vbfmeres.hu/villamos-biztonsagi-felulvizsgalat-arak-reszletes-dijszabas/) (apartment blocks / offices) | Budapest (Pest county 10,000 call-out) | unknown | inspection + report | measured | yes (office) |
| 45,000 base + 2,500 per circuit | Ft + Ft/áramkör | ©2025 | same, thermography survey | Budapest | unknown | – | measured | – |
| 45,000 – 60,000 | Ft per flat / unit | 2025-12 | [kulmelectric](https://kulmelectric.hu/villanyszerelo-kecskemet-hibaelharitas-villanyszerelo-kecskemet-arak-kulcsar-mihaly/) VBF protocol | Kecskemét | unknown | – | measured | residential |
| 2,000 – 8,000 / 6,000 – 25,000 | Ft/kör | 2026-09 | [munkadijak.hu](https://munkadijak.hu/epitoipar/villanyszereles) voltage + polarity / loop impedance per circuit | national | unknown | AI guide price (high) | estimate | no |
| 4,000 – 12,000 | Ft/db | 2026-09 | same, RCD instrument test | national | unknown | AI guide price | estimate | no |
| 120 – 200 per point + 50,000 – 80,000 base (industrial); "ipari csarnok 150,000 – 350,000" | Ft | 2025–2026 | search summary of qjob / szakiweb / smartvolt pages, **not opened** | – | unknown | – | measured (unverified) | – |

### Inferences
- **Proposed: CEE socket (16/32 A, surface), mount and connect to a cable already laid to it: 6,000–12,000 Ft/db labour.** This is lower than the JóSzaki median, because that median bundles call-out and small cable work into one-off jobs. On a quantity job, the cable is priced under §3. **Per outgoing circuit at a sub-distribution board** (gland, dress, terminate L/N/PE, label, breaker): **3,000–6,000 Ft/circuit**. Estimate.
- **Testing:** for a quantity-based industrial price set, use **a per-site base of 38,000–60,000 Ft plus 800–2,000 Ft per circuit** (insulation resistance, loop impedance, RCD trip time, recorded in the protocol), or 300 Ft per inspection point if priced the inspector's way. Estimate. The per-circuit figures from the AI aggregator (6,000–25,000) look like one-off residential pricing.

---

## 9. Height: how prices scale

### Takeaway
**No Hungarian source found gives height bands or a height multiplier for electrical unit prices.** That includes the norms. Only thresholds exist:
- **≤3 m** is the baseline of the daibau luminaire item;
- **>2.5 m / "high ceiling"** moves a luminaire from about 4,000–8,000 to **7,500–18,000 Ft/db** (JóSzaki), about ×1.8–2.2;
- **4–6 m** is where "an elevating platform or scaffold is needed, which raises the fee" (JóSzaki ipari, no figure).

Lift rental is the measurable height cost.

| Value | Unit | Year | Source | Region | VAT | Basis | Confidence | Proxy? |
|---|---|---|---|---|---|---|---|---|
| 16,000 | Ft/nap | undated (read 2026-11) | [rentime.hu](https://rentime.hu/ollos-emelok) electric scissor lift, 8 m platform / 10 m working height | Budapest | unknown | rental, no operator | measured | – |
| 18,000 | Ft/nap | same | same, electric, 10 m / 12 m | Budapest | unknown | rental | measured | – |
| 20,000 | Ft/nap | same | same, electric, 12 m / 14 m | Budapest | unknown | rental | measured | – |
| 28,000 / 35,000 / 40,000 | Ft/nap | same | same, diesel rough-terrain, 12 / 15 / 18 m working height | Budapest | unknown | rental | measured | – |
| 16,510 / 20,320 | Ft/nap | undated | renteasy.hu (search summary): self-propelled 8/10 m and 12 m; 300,000 Ft deposit | Budapest | bruttó | rental | measured (unverified) | – |
| 7,500 – 18,000 | Ft/db | 2026 | [JóSzaki lámpa](https://joszaki.hu/arak/lampa-felszereles) ">2.5 m / high ceiling" luminaire | national | unknown | labour | measured | – |

### Inferences: proposed height factors (estimate; apply to labour unit prices for work done overhead)

| Working height | Labour factor | Access |
|---|---|---|
| ≤ 4 m | ×1.00 | ladder / mobile tower |
| 4 – 8 m | ×1.25 – 1.40 | scissor lift (≈16,000–18,000 Ft/day + delivery) |
| 8 – 12 m | ×1.50 – 1.80 | scissor lift 12–14 m (≈18,000–20,000 Ft/day) or boom |
| > 12 m | individual quote | boom / diesel unit (≈35,000–40,000 Ft/day), rescue plan |

Reasoning: lift repositioning, carrying material up, and slower work at height. The market ×1.8–2.2 jump at ">2.5 m" is a residential one-off effect (a ladder has to be brought in); on a quantity job on a lift, the per-piece increment is smaller. Show lift rental and delivery as **separate lines**, not inside the factor. Calibrate the factors from the contractor's own logged hours on the first jobs.

---

## 10. Proposed starting price set (labour-only, nettó, 2026, ≤4 m unless stated)

Every row is an **estimate** built from the sourced figures above. Section references point to the evidence.

| Item | Unit | Low | High | Main evidence |
|---|---|---|---|---|
| Perforated / mesh tray ≤200 mm, run | m | 4,500 | 7,000 | §1: kulmelectric 4,500–8,500; HKT escalated 6,905 |
| Tray 300–600 mm or ladder | m | 5,500 | 10,000 | §1: +20–50% |
| Tray fitting (bend/tee), if itemised | db | 4,000 | 6,000 | §1, estimate |
| Hanger / bracket (anchor + rod / konzol) | db | 2,500 | 5,000 | §1: HKT escalated 3,846 |
| MÜ II 16–25 surface conduit + clips | m | 1,000 | 1,800 | §2: JóSzaki 1,100–1,450 |
| MÜ II 32–50 surface conduit + clips | m | 1,400 | 2,500 | §2 |
| Cable in tray, ≤5×2.5 | m | 300 | 700 | §3 |
| Cable in tray, 5×4 … 5×10 | m | 700 | 1,500 | §3 |
| Cable in tray, 5×16 … 5×35 | m | 1,500 | 3,500 | §3 |
| Pull into conduit, ≤5×2.5 | m | 400 | 900 | §3 |
| Pull into conduit, 5×4 … 5×10 | m | 900 | 2,000 | §3 |
| Cable clipped to wall/ceiling | m | 1,000 | 2,500 | §3 |
| High-bay LED, existing suspension, 4–8 m | db | 8,000 | 15,000 | §4 |
| High-bay LED, 8–12 m | db | 12,000 | 20,000 | §4, §9 |
| New suspension point | db | 2,500 | 5,000 | §4 |
| Batten / linear IP65 | db | 4,000 | 8,000 | §4: HKT escalated 3,820; market 3,800–7,000 |
| Remove old luminaire (with new install) | db | 2,000 | 5,000 | §5 |
| Remove old luminaire (separate campaign) | db | 3,500 | 7,000 | §5: street-light 7,629–9,500 as upper proxy |
| Remove old tray / conduit / cable | m | 600 | 1,500 | §5 |
| Surface IP box replace (≤4 cables) | db | 3,500 | 7,000 | §6 |
| Reconnect existing cable end | db | 1,000 | 2,500 | §6–7: HKT escalated 1,473 |
| CEE socket 16/32 A, mount + connect | db | 6,000 | 12,000 | §8 (JóSzaki one-off median 25,000) |
| Outgoing circuit at sub-board | circuit | 3,000 | 6,000 | §8 |
| Testing / protocol, per site | site | 38,000 | 60,000 | §8: erintes-vedelem 38,000 nettó; vbfmeres 45,000 |
| Testing, per circuit | circuit | 800 | 2,000 | §8: 280–300/point; 600–800/circuit |
| Height factor 4–8 m / 8–12 m | × | 1.25–1.40 | 1.50–1.80 | §9 |
| Scissor lift rental 10–14 m working height | day | 16,000 | 20,000 | §9 (VAT unknown; delivery extra) |

## Open gaps (for a follow-up with EKR access)
1. A 2024–2026 **priced BoQ for a hall-lighting retrofit or a warehouse/industrial electrical job**: the EKR attachments of the winning bid, or Kbt. 43. § contract publications that include the priced budget. Search terms for the EKR document search: "csarnok világítás korszerűsítés", "LED csarnokvilágítás", "raktár villamos", "kábeltálca", plus "árazott költségvetés".
2. **TERC / ÉNORM 2025–2026 labour norms** (norm-hours per unit, with height factors). These are commercial databases (TERC-VIP / ÉTK); a licence would fix §3, §6 and §9 at the source.
3. B2B industrial contractor price lists. None are published openly; industrial firms quote per job.
