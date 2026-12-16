# Q1 (2026-12-15): a blind randomiser between Google data and our agents

Research, not legal advice. The sources are in [../sources.md](../sources.md), plus the extra pages listed at the end.

## The question (as asked)

Google Maps elevation and building geometry are gathered "for personal use". A cloud-side agent that the Founder cannot
see into reads the real measurements and adds a random offset to every measured value: somewhere between ±30 mm and
±100 mm, with the shuffle and the range kept secret on the server. The Founder's own agents know the process exists but
get only the shuffled values: no location, no coordinates, no project, and geometry that cannot be tied to names,
addresses or coordinates. Is this feasible? If not, which parameter of the scheme gets caught?

## Short answer

**Not feasible as a lawful route.** The randomiser and the information wall filter the wrong thing. The law and the
contract attach to the **source and the acts** (getting, storing and deriving Google content), not to what the last
agent can see or recognise. Five parameters get caught, in this order of weight:

1. **The source step (decisive).** Google's terms forbid exactly the acts the scheme starts with: bulk download of
   elevation values, storing or caching them, and building terrain or 3D models from them. The breach is complete
   **before** any noise is added. The "personal use" label does not exempt anything: the Maps Platform terms make no
   personal/business split.
2. **The noise amplitude.** ±30 to ±100 mm is far smaller than the source's own error (the Elevation API reports a
   **resolution in metres**; its own example shows 4.77 m). The noisy set carries the same information as the original,
   so legally it is still the extracted content, not something new. The dilemma is built in: noise big enough to break
   the link would make the data useless for work.
3. **The "self-coherent" geometry.** A preserved shape is a fingerprint: building outlines and terrain profiles can be
   matched back to a place. Untagged is not the same as unlinkable. This matters most if a client's house is in the
   data (GDPR).
4. **The purpose shift from personal to work.** The Hungarian private-use exceptions never covered copying from a
   computer-operated database, and they end the moment any income, even indirect, is involved.
5. **The self-imposed blindness.** The agents act for the Founder, who designed the pipeline. Knowledge and
   responsibility sit with the principal, not with the agent that sees the least. A design built to hide the origin
   reads as intent; it is not a defence.

## Reasoning by the three layers

### Layer 3: the API and service terms (this is where it fails first)

The Founder is in Hungary, so the **EEA terms** apply (billing address in the EEA, integrations from 8 July 2025). They
keep every clause that matters here.

- Getting it: global ToS 3.2.3(a)(ii) bans "bulk download … elevation values"; EEA 3.3.2(a)(ii) bans "bulk download Google
  Maps Content". Global 3.2.3(a)(i): no "pre-fetch, index, store, reshare, or rehost Google Maps Content outside the
  services".
- Keeping it: ToS 3.2.3(b) "Customer will not cache Google Maps Content except as expressly permitted under the Maps
  Service Specific Terms." The Service Specific Terms have **no Elevation section**, so there is no caching allowance for
  elevation values at all. The Elevation API policy page: "Don't export, extract, or scrape Google Maps Content for use
  outside the Services."
- Deriving from it: ToS 3.2.3(c)(iii) and EEA 3.3.2(c)(iii) "build terrain models based on elevation values from the
  Elevation API" are prohibited. The Elevation and Map Tiles policy pages: "Don't create content based on Google Maps
  Content … build 3D or terrain models". ToS 3.2.1(a): no "create a derivative work". **A randomised copy is a derived
  work: the noise is itself a derivation.**
- Building geometry (if it comes from Photorealistic 3D Tiles): the Map Tiles API may not be used for "non-visualization
  use cases, such as: Image analysis … Geodata extraction or resale … Offline uses". You may overlay your own 3D objects
  only "as long as the 3D objects aren't extracted, traced, or otherwise derived **by hand or machine** from
  Photorealistic 3D Tiles." A machine that measures and re-emits the geometry is exactly "derived by machine".
- Solar API (DSM rasters with building heights): its data-layer URLs live "only … one hour", and for EEA billing addresses
  "certain content from the Solar API will no longer be returned" from 8 July 2025. The Solar API's service-specific
  storage clause could not be read this session.
- Machine learning: ToS 3.2.3(c)(vii) bans using Google Maps content "to train, test, validate or fine-tune" models. If
  our agents learn from or tune on the randomised set, that clause bites too.
- Who answers for the agents: ToS 1.2 "Customer is responsible for ensuring that only authorized domains and applications
  use the Services." The cloud agent uses the Founder's key or account, so its acts are the Customer's acts.
- "For personal use" does not help. If the data came through the consumer Google Maps or Earth instead, those terms ban
  "mass download or create bulk feeds of the content" (2.3), using Maps "to create or augment any other mapping-related
  dataset" (2.4), and creating "a new product or service based on Google Maps" (2.1).

### Layer 2: licence

Google grants no data licence beyond these terms. There is no open licence to fall back on.

### Layer 1: the law (EU and Hungary)

- **Single values are facts and free** (Szjt. 1. § (6); *Feist* in the US). One height read off the map for one job is
  not the problem. The **collection** is.
- **Database right.** Copying "the whole or a substantial part", or systematically copying insubstantial parts, needs the
  maker's consent (Szjt. 84/A. § (1), (3); Directive 96/9/EC Art. 7(1), (5)). "Extraction" means transferring the
  contents to another medium **in any form**. The CJEU in *Directmedia* C-304/07 (2008) held that transferring material
  after on-screen consultation and selection is still extraction (paraphrase, to verify). Adding ±mm noise is a change of
  form, not a change of substance. *Esterbauer* C-490/14 (2015): geographic data taken from a map keeps its independent
  value, so maps and elevation grids are databases.
- **An uncertain point that changes nothing in practice.** The sui generis right needs an EEA maker (Szjt. 84/A. §
  (9)-(10); Directive Art. 11). If the maker of Google's dataset counts as a US company, the right may not arise. Then
  *Ryanair* C-30/14 (2015) applies: with no database right, the **contract binds without the mandatory lawful-user
  carve-outs**. Either way one of the two catches the scheme.
- **The private-use exceptions are unavailable.** Szjt. 35. § (1) and 84/C. § (1) exclude "számítástechnikai eszközzel
  működtetett adatbázis", and both require that the use "jövedelemszerzés vagy jövedelemfokozás célját közvetve sem
  szolgálja". Data meant for work (Planner, client jobs) fails both conditions.
- **The TDM exception does not fit.** Szjt. 35/A. § and 84/D. § allow copies *for* mining (analysis that yields patterns
  or information), kept only as long as the mining needs them, with lawful access, and only where there is no opt-out.
  Re-using the measured values themselves as a working dataset is not mining. Access outside the terms is arguably not
  lawful access.
- **The lawful-user right does not fit.** Szjt. 84/B. § lets a lawful user take *insubstantial* parts for any purpose.
  A systematic pipeline over buildings and terrain is the repeated, systematic taking that 84/A. § (3) excludes.

### GDPR (only if a real client's house is in the data)

Noise of a few centimetres on a preserved building shape is not anonymisation: the shape can be matched back
(Recital 26: anonymous only if not identifiable "by all the means reasonably likely to be used"). Data whose key is held
by another party in the same pipeline is **pseudonymised**, and pseudonymised data stays personal data for the
controller (Art. 4(5)). The CJEU in *EDPS v SRB* C-413/23 P (2025) accepted that pseudonymised data may not be personal
*for a recipient* who cannot re-identify. Here the Founder runs both ends, so that does not apply (paraphrase, to verify).

### Why the "clean room" intuition fails

The scheme looks like clean-room design, which is a recognised technique: one team reads the original, and a second team
builds from a specification it passes over the wall. It works for copyright because only **unprotected ideas and
functions** cross the wall. Here the thing that crosses the wall is the **protected substance itself** (the database
contents, and the API content the contract forbids storing), only blurred. A clean room filters out the protected
element; a randomiser keeps it. It also cannot undo a contract breach that the "dirty" side has already committed.

## What would work instead

1. **Use open sources for the same job.**
   - Terrain: Copernicus DEM GLO-30 (free; commercial use, distribution and adaptation allowed; fixed notices plus the
     liability sentence). Hungarian Lechner DDM: 25 m free, 5 m and 10 m paid; read the order terms before business use.
   - Buildings: OSM footprints and heights (ODbL: attribution, and share-alike if a derived database is used publicly).
   - A national building, cadastre or LiDAR source, if one is licensed for the purpose.
2. **Measure it yourself.** For the ±30 to ±100 mm precision the scheme assumes, no web map is good enough anyway: the
   Elevation API works in metres. Site measurement (laser meter, the room-capture work in
   `docs/research/2026-11-20_room-capture-and-measurement.md`) gives our own data, with no third-party rights at all.
3. **Use Google within its terms.** Live API calls displayed on a Google map in the app (the global terms ban non-Google
   maps; the EEA terms allow them "at its own discretion"), with no storing, no terrain models and the attribution kept.
   This works for **showing** context, not for **building** our dataset.
4. **A human reading a single fact.** Looking at Google Earth and typing one building height into one job plan is
   reading a fact, not extracting a database. The risk is low, though not zero under the consumer terms 2.2. Do it by
   hand, case by case, never as a pipeline.

## Uncertainty and when a lawyer is needed

- **High confidence:** the Google terms forbid the acquisition, storage and derivation steps. Noise does not cure them.
  The private-use exceptions do not apply to work use or to computer databases.
- **Medium confidence:** how a Hungarian court would treat Google's database under the sui generis right (the maker's
  nationality). How *Directmedia* applies to perturbed copies. Both rest on paraphrase until checked on EUR-Lex.
- **Not read:** the Service Specific Terms clauses for the Solar API and the Map Tiles API (the page came back empty),
  and the EEA Service Specific Terms.
- **A lawyer is needed** before any Google-derived dataset is used in client work or a product, or if a dispute or a
  takedown letter arrives. The contract is governed by **California law** with courts in **Santa Clara County** (ToS
  18.11(c), EEA 16.11). A Hungarian IP lawyer plus advice on the US contract would be the pairing.

## Extra sources for this answer (read 2026-12-15)

- Elevation API, request and response: https://developers.google.com/maps/documentation/elevation/requests-elevation:
  resolution = "The value indicating the maximum distance between data points from which the elevation was interpolated,
  in meters"; example "resolution": 4.771975994110107.
- Elevation API policies: https://developers.google.com/maps/documentation/elevation/policies: "Don't export, extract, or
  scrape Google Maps Content for use outside the Services"; "Don't create content based on Google Maps Content" (e.g.
  "build 3D or terrain models").
- Map Tiles API policies: https://developers.google.com/maps/documentation/tile/policies: non-visualisation uses barred
  ("Geodata extraction or resale", "Offline uses"); 3D objects may not be "extracted, traced, or otherwise derived by
  hand or machine from Photorealistic 3D Tiles".
- Solar API data layers: https://developers.google.com/maps/documentation/solar/data-layers: DSM among the layers; URLs
  "only active for one hour"; EEA content reduced from 8 July 2025.
- Paraphrase, to verify on EUR-Lex/curia: C-304/07 *Directmedia Publishing* (9 Oct 2008); C-413/23 P *EDPS v SRB*
  (2025); GDPR Recital 26 and Art. 4(5).
