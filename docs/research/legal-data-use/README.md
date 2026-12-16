# Lawful use of second-hand data: personal vs work use

Research pack, Dev Night 2026-12-15 (devline Tundra). **This is research, not legal advice.** It maps the rules and
the primary sources so a question can be answered quickly and a lawyer can be briefed. Where a question turns on money,
a client contract, or publishing a product, a Hungarian IP lawyer should confirm it.

Scope: data we did not create ("second-hand"), meaning mathematics databases and datasets, and map/elevation data (Google Maps
elevation, open DEMs, OSM, Hungarian state data), used in the VRG toolset, VRG Mobile, the Planner and the Data Vault.
The primary sources, with the exact clauses, are in [sources.md](sources.md). Answers to the Founder's questions are in
[answers/](answers/). The Hungarian draft of VRG's own terms (Tervezet – ügyvédi ellenőrzés szükséges) is in
[drafts/vrg-felhasznalasi-feltetelek-tervezet.md](drafts/vrg-felhasznalasi-feltetelek-tervezet.md).

## 1. The frame: EU/Hungary first, the US second

The Founder works in Hungary, so **Hungarian law (implementing EU law)** governs what may be done with data here.

| | EU / Hungary | US |
|---|---|---|
| General flexibility | **No "fair use".** A *closed list* of exceptions (free uses, *szabad felhasználás*): InfoSoc Directive 2001/29/EC Art. 5; Szjt. 33-41. § | **Fair use** (17 U.S.C. § 107): open, four-factor test decided case by case |
| Facts, numbers, ideas | Not protected: Szjt. 1. § (6) names "matematikai művelet" (mathematical operations), ideas, principles, methods; 1. § (5) facts behind news | Not protected: *Feist v. Rural* (1991), facts are not copyrightable; a compilation is protected only for an original selection or arrangement |
| Databases | **Two rights.** (a) copyright in an original selection/arrangement (Szjt. 7. §, 1. § (2) p); (b) the **sui generis database right** (Directive 96/9/EC Art. 7; Szjt. 84/A-84/G. §): protects a *substantial investment in obtaining, verifying or presenting* the contents for 15 years, even when the data itself is free | **No database right.** Only the copyright in the selection/arrangement, and contract |
| Text and data mining | **Exceptions:** DSM Directive 2019/790 Art. 3 (research, cannot be opted out) and Art. 4 (anyone, any purpose, *unless the rightholder opted out*, machine-readably for online content); Szjt. 35/A. § and 84/D. § | Usually argued as fair use; unsettled |
| Government data | Re-use regimes: Open Data Directive 2019/1024, High-Value Datasets Regulation (EU) 2023/138; Copernicus is free and open by regulation | Federal government works have no copyright (17 U.S.C. § 105): NASA/USGS data are generally public domain |
| Personal data | GDPR applies whenever data relates to an identifiable person (an address, a house, a client) | Sector laws |

What this means in practice:

- Do not reason "it's fair use". In Hungary, either a listed exception covers the act, or a licence does, or the act
  needs permission.
- **The private-use exception is weaker than people expect for digital data.** Szjt. 35. § (1) (private copying) and
  84/C. § (1) (private copying of a substantial part of a database) both **exclude computer-operated databases**
  ("számítástechnikai eszközzel működtetett adatbázis"), and both require that the copy "jövedelemszerzés vagy
  jövedelemfokozás célját közvetve sem szolgálja" (serves no income-generating purpose, *not even indirectly*). For an
  online database, "it's just for me" is no defence for copying a substantial part.
- What a lawful user may always do, in Hungary, **for any purpose including business**:
  - extract or re-use **insubstantial parts** of a published database, even repeatedly, if it does not harm the maker's
    normal exploitation (Szjt. 84/B. §). **A contract clause that takes this right away is void** (84/B. § (5); Directive
    96/9/EC Art. 8 and 15).
  - **Text and data mining** (Szjt. 35/A. § (1), 84/D. § (2)): with lawful access, if the rightholder has not opted out,
    and keeping copies only as long as the mining needs them.
  - Use **facts** taken from the data: a single elevation value, a sequence's terms, a constant. The facts are free; the
    *collection* and the *licence* are what bind.
- Caveat from the CJEU, *Ryanair* C-30/14 (2015): where a database has **neither** copyright **nor** the sui generis
  right, the mandatory lawful-user rights do not apply, and the owner may restrict use freely by contract.
  So the ToS can bind harder than the law.
- Maps are databases: *Freistaat Bayern v Verlag Esterbauer* C-490/14 (2015) held that geographic information taken from
  a topographic map keeps independent informative value, so a map can be a protected database. Elevation grids almost
  certainly are too.
- Computed data: *British Horseracing Board* C-203/02 (2004) protects investment in **obtaining** (seeking out existing
  data), not in **creating** it. A database of values the maker *computed itself* (LMFDB-type data) may have weaker
  sui generis protection. This is uncertain; the licence still binds.

## 2. The three layers that decide most cases

Check all three, in order. **The strictest one wins.** Layer 2 is usually stricter than layer 1, and layer 3 stricter
than layer 2.

1. **The law: copyright and the database right in the data itself.**
   Is it a fact (free), an original work (copyright), or a collection with substantial investment (sui generis,
   15 years from publication, restarting on substantial change, Szjt. 84/F. §)? Which exception covers the act
   (insubstantial part, TDM, research, private)?
2. **The licence or terms of the source (contract).**
   CC BY / CC BY-SA / ODbL / CC0 / public domain / "free licence" (Copernicus) / "non-commercial only" (NIST DLMF,
   MathWorld) / paid (Lechner DDM5 and DDM10). This is where **personal vs business** usually gets decided: an NC licence
   or a "research and teaching only" notice shuts out work use, whatever the law allows.
3. **The API or service terms (how you get it).**
   Separate from the data licence. These rules cover caching and storage limits, bulk-download bans, "display only on
   our map", key sharing, rate limits and attribution placement. Google Maps Platform is the strictest example. Even
   open data fetched through an API can come with API terms (OpenTopography: API keys may not be embedded in a product
   without an Enterprise key).

## 3. Personal vs work: where the line actually falls

- **Personal** = a natural person, no income, not even indirect (Szjt. 35. § (1)). A private hobby map is personal.
  **Anything used for a client job, a quote, a Planner project, or a tool sold or shown to customers is work use**, even
  when it runs only on the Founder's own laptop. The internal use of a business is business use.
- Most open licences (CC BY, CC BY-SA, ODbL, CC0, Copernicus, US public domain) **do not distinguish personal from
  business use**. What changes with work use is usually **publication**: attribution, share-alike, and liability
  notices bite when a work is *distributed or shown to the public*, not while it stays internal (OSM: "attribution is
  only necessary when a Produced Work is used Publicly"; "This guideline does not concern internal uses").
- The terms that **do** draw the line: CC **NC** licences (some arXiv papers), NIST DLMF ("Reproduction, copying, or
  distribution for any commercial purpose is strictly prohibited"), MathWorld ("Reproduction for commercial purposes
  is not permitted"), OpenTopography API keys (for-profit integration needs an Enterprise key), and Google's
  **consumer** Maps terms (no "new product or service based on Google Maps").
- Google Maps Platform makes **no** personal/business split. Its restrictions apply to everyone with an API key,
  hobbyist or company.

## 4. Decision checklist

Answer these for each dataset before it goes into a VRG tool. Record the answers in the tool's data notes.

1. **What is it?** A single fact or value / a whole collection or grid / an original text or figure (a review, an
   article, a map *image*).
2. **Who made it and where is it hosted?** EU maker (sui generis right possible) / US federal government (public domain)
   / US private (contract plus copyright in the arrangement) / a mix (Copernicus DEM is infilled with SRTM and ASTER).
3. **Which licence or ToS?** Link and version date. CC0/PD / CC BY / CC BY-SA or ODbL (share-alike) / NC / "free licence
   with notices" / paid / "no commercial use".
4. **Which API terms, if fetched through an API?** Caching limits, bulk ban, key rules, map-display rules, rate limits.
5. **Personal or work?** Any income, even indirect, makes it work. Planner, client jobs and VRG Mobile for work count as
   work.
6. **Stored or only displayed?** Kept on disk or in the Data Vault, or fetched on the fly and shown? Kept how long?
7. **Shared, published or derived?** Kept internal / shown to a client / shipped inside an app / turned into a new
   dataset (a DEM tile set, a terrain model, a contour layer, an ML training set).
8. **How much?** An insubstantial part (free under Szjt. 84/B) or a substantial part or the whole (needs the licence)?
9. **Attribution and notices?** The exact text, where it must appear, and any liability sentence (Copernicus
   Art. 6 (c)).
10. **Personal data?** Do addresses, houses, names or client locations travel with it? Then GDPR applies, and it stays
    out of the repo (the anonymise rule).
11. **Opt-out for TDM?** If mining relies on Szjt. 35/A, check robots.txt, the ToS and machine-readable reservations.

**Traffic-light defaults for VRG:**

- 🟢 **Use freely, credit the source:** Copernicus DEM GLO-30/90 (free licence, commercial OK, fixed notices), SRTM / USGS
  (US public domain), arXiv *metadata* (CC0), facts and formulas themselves.
- 🟡 **Use with conditions:** OSM (ODbL: attribution; share-alike for derived databases used publicly), OEIS, zbMATH Open
  API data, LMFDB? (CC BY-SA: attribution plus share-alike on adapted data; LMFDB's licence is not yet verified),
  OpenTopography (dataset licence plus citation; for-profit API use needs an Enterprise key), arXiv papers (per-paper
  licence), Lechner DDM5 (paid; terms per order).
- 🔴 **Not for building our own data or products:** the Google Maps Platform Elevation API (no bulk download, no caching,
  no terrain models; global terms: no use with non-Google maps), Google consumer Maps (no products based on it), NIST
  DLMF and MathWorld content (no commercial reproduction, no bulk copying).

## 5. Open points (to verify before relying on them)

- The EU directive texts are cited from memory of the articles because EUR-Lex refused automated fetches this session.
  The Hungarian implementation (Szjt.) **was** read verbatim and is what binds here.
- LMFDB data licence: the licence page could not be read.
- The EEA Service Specific Terms of Google Maps Platform could not be read. The EEA main ToS was read.
- The EU-DEM v1.1 licence and the ASTER GDEM terms could not be read (503/403).
- Whether Hungarian state elevation data (DDM) falls under the High-Value Datasets Regulation (free, CC BY 4.0) is
  open. Lechner's price list (2026) shows 25 m DDM free of charge and 5 m and 10 m paid.
