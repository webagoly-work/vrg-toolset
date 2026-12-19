# Q2 (2026-12-15): what we learnt, turned into VRG's own fine print

Research, not legal advice. Every clause below is a **draft for a lawyer to review**, not text to publish as it stands.
The sources are in [../sources.md](../sources.md) and at the end of this file.

## The question

Use what Q1 taught as inspiration for a later process of protecting the VRG software ("copyrighting"): take over the
clever wording and the useful legal mechanisms, and build our own set of rules for the fine print.

## 1. What "copyrighting" VRG actually means in Hungary

There is no copyright registration to apply for. Protection arises **automatically when the work is created**:
"Copyright arises when the work is created, no official action or registration is required" (SZTNH). Software is a
protected work: "a számítógépi programalkotás és a hozzá tartozó dokumentáció (a továbbiakban: szoftver)" (Szjt. 1. §
(2) c)). The real process is to **stack protections**, the way Google does. Google leans on contract far more than on
copyright.

| Layer | What it protects for VRG | What it does **not** protect | What to do |
|---|---|---|---|
| **Copyright** (Szjt.) | The code and its documentation as written (the expression); original texts, drawings, UI artwork | Ideas, methods, functions, "matematikai művelet" (1. § (6)); the ideas behind interfaces (58. § (1)); per the CJEU, functionality, the programming language and file formats (*SAS Institute* C-406/10, paraphrase) | Keep proof of authorship and date (below) |
| **Database right** (Szjt. 84/A-84/G) | VRG's own datasets if obtaining, verifying or presenting them took "jelentős ráfordítás": Kisokos content, price lists and price-check runs, catalogues, material and labour tables | Data we *create* rather than *collect* (*BHB* C-203/02: investment in obtaining ≠ creating, paraphrase) | Document the **collecting and verifying** effort (dates, sources, hours) |
| **Contract** (licence / ÁSZF) | **Everything else**: what users may do, what they may not do, and how they may use outputs | Rights the law makes mandatory (section 3) | Write the terms (section 2) |
| **Trade secret** (2018. évi LIV.) | Unpublished code, the method of the router, price logic and know-how, as long as we keep them secret | What we publish; independent re-invention; analysis of a product bought lawfully, *unless* the buyer is bound by confidentiality (5. § (1) a)-b)) | Private repo, NDAs for testers and helpers, confidentiality in the terms |
| **Trademark** (SZTNH / EUIPO) | The names and logos (VRG, Varler, product names) | The software itself | Search existing marks, then register in the right Nice classes (e.g. 9 software, 42 software services, 37 electrical installation) |

**Proof of authorship and date.** The SZTNH voluntary register of works ("önkéntes műnyilvántartás") issues a
certificate. "The certificate grants neither copyright nor any other title of protection", but it is evidence that
the work "existed with the same contents … on the date of issue" (fee HUF 6750; 26/2010. (XII. 28.) KIM rendelet).
Together with git history, signed tags and the dated off-site bundles BACKUP already makes, this gives a strong
evidence chain.

**The AI-assistance caveat. This matters for VRG, because much of the code is written with Claude.**
- Szjt. 1. § (3) protects a work for its "egyéni, eredeti jelleg", arising from "a szerző szellemi tevékenységé[ből]".
  The author has to be a human.
- The US Copyright Office's Part 2 report (29 Jan 2025) and *Thaler v. Perlmutter* (D.C. Cir. 2025) take the same line.
  Paraphrased (the PDFs could not be read): prompts alone do not make you the author; human selection, arrangement and
  modification of AI output can be protected.
- Anthropic passes over whatever rights it has in outputs. Consumer Terms §4: "we assign to you all our right, title,
  and interest (if any) in Outputs". Commercial Terms B: "assigns to Customer its right, title and interest (if any)".
  The words "(if any)" are the point: the assignment cannot create copyright that does not exist.
- **Consequence:** the copyright in AI-heavy modules may be thin. The Founder's own creative layer is protectable: the
  design, the architecture, the selection and arrangement, the specs, the review and rewriting. That layer, plus the
  contract, the database right and secrecy, carries the protection. **Record the human part**: design docs, decisions
  and the Founder's rulings (the repo already keeps these, which is useful).

## 2. The clause toolkit: borrowed mechanisms, our wording

Each item gives the **source of the idea**, a **draft clause** (English; Hungarian key terms in brackets), and **what
Hungarian law allows**.

### K1. Define the content broadly
*From:* Google's single defined term "Google Maps Content", which every restriction then refers to.
> "**VRG Content**" means the VRG software, its documentation, its data (including price lists, catalogues,
> reference tables and Kisokos content) and everything the software generates from them: calculations, plans,
> drawings, wiring geometry, layouts, quotes and exports (**VRG-tartalom**).

*Law:* allowed. One defined term keeps every later clause short and gap-free.

### K2. One rule for everyone, unless the split is chosen on purpose
*From:* Google's "the entity or person agreeing to these terms ("Customer")". The terms bind whoever accepts them,
whatever the purpose. That is exactly why "personal use" did not help in Q1.
> These terms apply to every natural or legal person who installs, opens or uses VRG Content ("**User**"
> / **Felhasználó**), whatever the purpose of the use.

If a free personal tier is wanted later, make the split **explicit**: a separate grant "for purposes that serve no
income generation, not even indirectly", reusing the Szjt. 35. § wording, so that the line is the one the law already
uses.

### K3. Grant only the rights you mean, named by the Szjt. 17. § list
*From:* Copernicus Art. 4, which names each right: (a) reproduction, (b) distribution, (c) communication to the public,
(d) adaptation.
> VRG grants the User a non-exclusive, non-transferable right to **reproduce** (többszörözés) the software only to
> the extent needed to install and run it on [N] devices, for [purpose]. No right of **distribution** (terjesztés),
> **communication to the public** (nyilvánossághoz közvetítés) or **adaptation** (átdolgozás) is granted unless this
> agreement says so expressly.

*Law (helps us):* a licence is exclusive only "kifejezett kikötés esetén" (43. § (1)). Where the modes of use are not
specified, the licence reaches only what is "a szerződés céljának megvalósításához elengedhetetlenül szükséges"
(43. § (5)). A non-exclusive software licence need not be in writing (45. § (2) c)), so click-through acceptance works.
**Keep a record of who accepted which version.**

### K4. Restrict the act, not the result (the anti-randomiser clause)
*From:* Google 3.2.3, which bans the *acts* of scraping, caching, creating content and re-creating. Map Tiles adds
"extracted, traced, or otherwise derived **by hand or machine**". The consumer terms add "(or let anyone else do so)".
This is the mechanism that caught the Q1 scheme.
> The User shall not, directly or indirectly, nor let anyone else:
> (a) bulk-export, scrape, mirror or systematically copy VRG Content;
> (b) store VRG Content outside the software beyond what normal use requires;
> (c) create a dataset, model or product from VRG Content, **whether extracted, traced, measured or otherwise derived
> by hand or by machine, and in any form, including transformed, perturbed, randomised, sampled, aggregated or
> re-labelled form**;
> (d) use VRG Content to build a product that substitutes for the VRG software.

*Law:* allowed against licensees, within the mandatory limits in section 3. For VRG's databases, Szjt. 84/A. § (1)
and (3) already ban taking a substantial part, or systematically taking insubstantial parts. The clause restates
this and extends it to the software outputs.

### K5. No AI training, and a machine-readable TDM opt-out
*From:* Google 3.2.3(c)(vii), which bars use "to train, test, validate or fine-tune" models. Szjt. 35/A. § (1) b) lets
the rightholder object to text and data mining in advance; for online content the objection must be machine-readable.
> The User shall not use VRG Content to train, test, validate or fine-tune machine-learning or AI models, or to build
> datasets for that purpose. VRG reserves all text and data mining rights under Szjt. 35/A. § (1) and Article 4(3) of
> Directive (EU) 2019/790.

*Also do:* on every public VRG page or download, publish the reservation in machine-readable form. Options: robots.txt
rules for AI crawlers, and the W3C TDM Reservation Protocol (`tdm-reservation` header / `/.well-known/tdmrep.json`).
The protocol is named from memory; check the current spec before use. *Limit:* TDM for **scientific research** by
research organisations (35/A. § (2)) cannot be opted out.

### K6. The account holder answers for everyone using the access, agents included
*From:* Google 1.2: "Customer is responsible for ensuring that only authorized domains and applications use the
Services." Q1 showed why this matters: a blind agent's acts are the principal's acts.
> The User is responsible for every use made through the User's access, licence key or account, including use by
> employees, contractors, **software agents and AI systems acting on the User's behalf or with the User's
> credentials**.

### K7. Notices travel with the content
*From:* Google 3.2.2(b) "will not modify, obscure, or delete such attribution". zbMATH: notices "are not removed or
altered and are included in any extraction of data from this database".
> The User shall not remove, alter or obscure any copyright, licence, attribution or source notice in VRG Content, and
> shall keep such notices in every permitted copy or extract.

### K8. Flow-down to the next recipient
*From:* Copernicus Art. 6(e): where the user passes the data on, "he shall ensure that its Subsequent Users are bound by
the above obligations".
> Where this agreement allows the User to pass VRG Content (for example a plan or an export) to a third party, the
> User shall bind that party to clauses K4, K5 and K7.

### K9. No implied endorsement
*From:* Copernicus Art. 6(d). arXiv: do not "Represent your project as endorsed or supported by arXiv.org".
> The User shall not suggest that VRG or Varler endorses, certifies or checked the User's work, product or design,
> unless VRG has said so in writing.

### K10. Our rights stay ours; the client's work stays theirs
*From:* Copernicus Art. 9: the user receives no IPR title, **and** the licensor "will not claim any IPRs … obtained by
the User through his own work". This is the fair half, and it makes the terms easier to accept.
> All rights in VRG Content remain with VRG; this agreement transfers no ownership. VRG claims no rights in the User's
> own data and work (for example the User's project data and the User's own drawings), which remain the User's.

### K11. Liability: "as is", within the Hungarian floor, and a safety line for electrical plans
*From:* Copernicus Art. 7 ('as is'; the user indemnifies the licensor) and the Copernicus liability sentence that must
pass down (Art. 6(c)).
> VRG Content is provided "as is". **Plans, cable sizes, protection values and calculations produced with VRG are
> design aids. A qualified electrician must check them against the applicable standards (MSZ HD 60364) before
> installation.** VRG's liability for damage caused by breach of contract is limited to [amount / the fee paid in the
> last 12 months], except where the law does not allow limitation.

*Law (hard limit):* Ptk. 6:152. § makes void any clause that excludes or limits liability for a breach **caused
intentionally** or one that **harms life, bodily integrity or health**. The verbatim text was not read this session
(literature and Kúria sources confirm it). For an electrical design tool this is central: the safety disclaimer and
"check by a qualified person" help, but **they cannot exclude liability for injury**.
*Unusual terms:* under Ptk. 6:78. §, a general term that departs substantially from usual practice, such as a strong
liability cap, becomes part of the contract only after **separate notice and express acceptance** (Kúria BH
2025.1.17). So put the cap in **bold**, before acceptance, with its own checkbox. For consumers the stricter
unfair-terms rules apply (Ptk. 6:102-6:104; Directive 93/13/EEC).

### K12. Termination on breach
*From:* Copernicus Art. 9 "Termination": on breach the licensor may terminate, "with the immediate result of the User
losing all the rights granted".
> If the User breaches K4-K9, VRG may terminate the licence with immediate effect; the User must then stop using VRG
> Content and delete copies, except copies the law requires the User to keep.

### K13. Our law, our court (with the consumer exception)
*From:* Google 18.11(c): California law, Santa Clara courts. The mirror for us is Hungarian law and our court.
> This agreement is governed by Hungarian law. Courts competent for [VRG's seat] have jurisdiction, unless mandatory
> law gives a consumer the right to sue at home.

*Law:* the consumer carve-out is required in practice (Rome I Art. 6, Brussels Ia; paraphrase).

### K14. The savings clause for mandatory rights, and severability
*From:* good practice, and necessary here. A clause that overreaches mandatory law is void, and an untidy one can drag
neighbouring wording down with it.
> Nothing in this agreement limits rights the User has by law that a contract cannot exclude, in particular the right
> to make a backup copy (Szjt. 59. § (2)), to observe and study the software's operation (59. § (3)), to obtain
> interoperability information (60. §), and to use insubstantial parts of a published database (84/B. §). If a clause
> is invalid, the rest stays in force.

### K15. Versioned terms
*From:* Google's "Last modified …" line plus an archive of previous versions. It mirrors our own `{ format, version }`
rule.
> These terms are version [n], last modified [date]. Previous versions are at [link]. The software records which
> version the User accepted.

### K16. Third-party content keeps its own licence
*From:* the Copernicus notices and liability sentence, OSM "© OpenStreetMap contributors" plus ODbL share-alike, OEIS
CC BY-SA, and the CLAUDE.md vendored-code rule (MIT/BSD notices travel with the code).
> Parts of VRG Content come from third parties under their own licences, listed in NOTICES. Those licences prevail for
> those parts.

*Also do:* keep a NOTICES / THIRD-PARTY file that is generated from `vendor-manifest.json` and the data sources. If a
derived database is built from OSM and used publicly, ODbL share-alike applies to it. Keep such datasets apart from
our proprietary ones.

### K17. Client data stays out (GDPR)
*From:* Google EEA 4.2 (no End User personal data to be sent to Google), and our own anonymise rule.
> The User shall not enter third parties' personal data into VRG Content beyond what the User is entitled to process.
> VRG processes personal data only as described in its privacy notice (adatkezelési tájékoztató).

### K18. Confidentiality for testers and partners
*From:* the trade-secret act. Examining a lawfully obtained product is not infringement unless the person is bound by a
restriction, "különösen titoktartási kötelezettség" (5. § (1) b)). An NDA therefore makes unauthorised analysis of a
beta version actionable, *within* the mandatory software rights in K14.
> The User shall keep pre-release VRG software, unpublished documentation and non-public data confidential and shall
> not disclose them or analyse them beyond normal use.

## 3. The mandatory floor: clauses we cannot write

Writing these would be void, and it could make the whole clause look abusive:

- Excluding the lawful user's **backup copy**, **observing and studying**, or **interoperability** decompilation of the
  software (Szjt. 59. § (2)-(3), 60. §). Information obtained for interoperability still may not be used for "a
  kifejezési formájában lényegében hasonló másik szoftver kifejlesztéséhez" (60. § (2) c)), and that protects us.
- Excluding a lawful user's right to **insubstantial parts** of our published databases (84/B. § (5): contrary clauses
  are void).
- Excluding liability for **intentional** breach or for harm to **life, body or health** (Ptk. 6:152. §).
- Against consumers: anything Ptk. 6:104 or Directive 93/13/EEC presumes unfair, and any limit on the digital-content
  conformity rights (Directive (EU) 2019/770; in Hungary 373/2021. (VI. 30.) Korm. rendelet; paraphrase).
- Opting out of **research TDM** (35/A. § (2)).

## 4. The documents a later "protect VRG" process would produce

1. **LICENSE** at the repo root: "All rights reserved" with the owner's name and year. The repo is private now, which
   also supports trade-secret status.
2. **NOTICES / THIRD-PARTY**: generated from the vendor manifest and the data sources.
3. **Felhasználási feltételek (EULA/ÁSZF)** for anything handed to others: VRG Mobile, client previews, any sold tool.
   Built from K1-K18, with K11 and the cap highlighted.
4. **Plan disclaimer** printed on exported plans and quotes (the K11 safety line, short).
5. **Adatkezelési tájékoztató** (privacy notice), if any personal data passes through.
6. **NDA template** for testers and helpers (K18).
7. **Data licence** for any VRG dataset shared outside, with the K4/K5 restrictions, or a deliberate open licence
   chosen per dataset.
8. **Evidence pack:** an SZTNH voluntary-register certificate for major releases (HUF 6750 each), signed git tags,
   off-site bundles, and the design and decision records showing the human authorship.
9. **Trademark search and filing** for the names that matter (SZTNH national or EUIPO; fee not read this session).

## 5. Uncertainty and when a lawyer is needed

- **High confidence:** copyright arises without registration; the Szjt. licence rules quoted (43., 45., 59., 60. §);
  the database-right rules; the trade-secret act's definition and the 5. § (1) exceptions.
- **Medium confidence:** the exact wording of Ptk. 6:78 and 6:152 (confirmed through literature and a Kúria decision,
  not read verbatim). How Hungarian courts weigh AI-assisted code (no Hungarian case found). The US report and *Thaler*
  are paraphrased.
- **A lawyer must draft or review** the final EULA/ÁSZF (especially K11 and K13 and the consumer variant), the NDA,
  and the trademark filing. These drafts are a brief for that lawyer: they show what we want and why, with the
  sources.

## Sources (read 2026-12-15 unless marked)

- Szjt.: https://net.jogtar.hu/jogszabaly?docid=99900076.tv ("Hatály: 2026.I.1. -"). Verbatim 1. § (2) c), (3); 16. §
  (1); 17. §; 30. § (1); 42. § (1); 43. § (1), (5); 45. § (1), (2) c); 58. § (1), (4); 59. § (1)-(3); 60. § (1),
  (2) c). The 94. § remedies list was summary only.
- Üzleti titok törvény (2018. évi LIV.): https://net.jogtar.hu/jogszabaly?docid=a1800054.tv ("Hatály: 2026.XII.9. -").
  Verbatim 1. § (1), 2. § 3., 3. §, 5. § (1) a)-b).
- Ptk. 6:78, 6:152: **not read verbatim** (the page did not serve Book 6). Secondary sources: Kúria BH 2025.1.17
  (https://adozona.hu/jogtar/599659_BH_2025117_I_szerzodesszeges_miatti); University of Debrecen study on 6:152
  (https://dea.lib.unideb.hu/items/4002cb6b-fdab-4f77-8f06-90362123faf0); CMS guide
  (https://cms.law/en/int/expert-guides/limitations-and-exclusions-of-liability-in-b2b-contracts/hungary). Check at
  https://njt.hu/jogszabaly/2013-5-00-00.
- SZTNH voluntary register: https://sztnh.gov.hu/en/services/copyright/voluntary-register-of-works (modified
  2026.03.09). Trademark: https://sztnh.gov.hu/en/services/trademark; Nice classes:
  https://sztnh.gov.hu/en/services/trademark/classification/nice.
- Anthropic Consumer Terms (effective Oct 8, 2025) §4: https://www.anthropic.com/legal/consumer-terms. Commercial
  Terms (effective Jun 17, 2025) B, K: https://www.anthropic.com/legal/commercial-terms.
- **Not read (paraphrase):** US Copyright Office, Copyright and AI Part 2 (29 Jan 2025), https://www.copyright.gov/ai/;
  *Thaler v. Perlmutter* (D.C. Cir. 2025); CJEU *SAS Institute* C-406/10 (2012); Rome I / Brussels Ia; Directive
  2019/770; 373/2021 Korm. rendelet; the W3C TDMRep spec.
- The mechanisms borrowed from Google, Copernicus, OSM, zbMATH and arXiv are quoted in [../sources.md](../sources.md)
  and [2026-12-15-blind-randomised-google-geometry.md](2026-12-15-blind-randomised-google-geometry.md).
