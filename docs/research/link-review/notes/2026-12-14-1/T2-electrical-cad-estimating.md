# T2 - Open-source / open-data candidates for electrical CAD, DXF, IFC, calc, lighting, product data, estimating

Read 2026-12-14. Method: repo pages via WebFetch, last-commit / release dates from api.github.com and registry.npmjs.org (same day). Page text treated as data; no instructions found in any page. Nothing installed or cloned. The project index was not built ("No index yet"), so no prior project knowledge was used.
"(my reading)" = inference, not from the source.

## Candidates (what the page says)

1. **QElectroTech** - https://github.com/qelectrotech/qelectrotech-source-mirror
   - Licence GPL-2.0 (API spdx; README says GNU/GPL). Release 0.100 on 2026-01-25; pushed 2026-12-14. Windows/Linux/macOS/BSD desktop (Qt). Schematic CAD, no calculation features.
   - Open XML for projects, elements and titleblocks; embedded collection of 8,200+ symbols (separate qelectrotech-elements repo, submodule). Licence of the element collection itself was NOT confirmed (it is a separate repo).
   - (my reading) GPL: never copy code. Idea only: XML element format with terminals + the symbol naming/grouping taxonomy. Symbol artwork is IEC-style, but the collection licence must be checked before reuse.

2. **web-ifc (That Open)** - https://github.com/ThatOpen/engine_web-ifc
   - MPL-2.0. Latest tag 0.81 (2026-11-23, npm web-ifc 0.0.81). C++ to WASM, browser + Node, read/write IFC. Needs Emscripten only to build; npm ships the build.
   - (my reading) File-level copyleft only (MPL), so vendoring unmodified is allowed in a closed single-file app; WASM is not "single-file HTML" friendly (needs a .wasm next to it or base64 embed). Gives IFC export of a finished plan (IfcElectricDistributionBoard, IfcCableSegment, IfcLightFixture etc. - entity names from IFC standard knowledge, not checked on a page today).

3. **That Open components / fragments** - https://github.com/ThatOpen/engine_components
   - MIT. npm @thatopen/components 3.6.1 (2026-12-08), @thatopen/fragments 3.6.2. Three.js based; README lists dimensions, floorplan navigation, DXF export. Browser + Node.
   - (my reading) Heavy (three.js + wasm); only worth it if a 3D/BIM view becomes a goal. The "floorplan navigation / DXF export" feature is an idea to look at, not confirmed in detail.

4. **IfcOpenShell** - https://github.com/IfcOpenShell/IfcOpenShell
   - LGPL-3.0 for most parts (Bonsai and ifcsverchok GPL-3.0). Tag stream active (release 2026-12-14). C++/Python; Pyodide WASM wheel folder exists. IfcOpenShell.js not confirmed on the page.
   - (my reading) Desktop/offline helper only: validate or convert an IFC the Planner emits (ifctester, IfcConvert). Not for the single-file app.

5. **xeokit SDK** - https://github.com/xeokit/xeokit-sdk
   - **AGPL-3.0** (README states modifications/integrations must be AGPL; commercial licence from Creoox). v2.6.114 (2026-09-02). WebGL BIM viewer.
   - (my reading) Ideas only. Contaminating licence for a shop that may sell/share tools. SKIP.

6. **dxf-parser** - https://github.com/gdsestimating/dxf-parser
   - MIT. npm 1.1.2 published 2021-11-12; repo last push 2024-06-20; 24 open issues, 18 open PRs; no releases. Parses header, most 2D entities, layers, linetypes, blocks/inserts, text, partial MTEXT, some XData. Not 3DSOLID/most leaders.
   - (my reading) Stale but small and MIT; adequate for reading residential floor-plan DXF (lines, polylines, blocks, text). Pin by commit hash/npm version; expect to patch.

7. **dxf-viewer (vagran)** - https://github.com/vagran/dxf-viewer
   - MPL-2.0. v1.0.51 (2026-11-11), push 2026-12-06. three.js/WebGL 2D viewer, uses dxf-parser. No DXF writing. Missing: paper space/layouts, leaders, line patterns, partial hatch/MTEXT.
   - (my reading) Useful as a reference for the hard parts of DXF import rendering (block instancing, hatch). Probably too heavy to vendor; the Planner already has its own canvas.

8. **DXF writers** - npm @tarikjabiri/dxf 2.10.1 (MIT, 2026-11-14, repo dxfjs/writer); dxf-writer 1.18.4 (MIT, last 2022-11-07). Registry pages only (README not opened - gap).
   - (my reading) @tarikjabiri/dxf is the live option for DXF OUT; for a plan with layers, blocks (symbols) and lines it is likely enough. Verify block/attribute support before adopting.
   - ezdxf (https://github.com/mozman/ezdxf, MIT, Python 3.11+, R12-R2018, pushed 2026-12-14): not JS, but the best reference/test oracle (write a DXF with ezdxf, round-trip through the Planner importer; or use its docs as a DXF semantics reference). No JS port mentioned.

9. **LibreDWG / libredwg-web** - https://github.com/LibreDWG/libredwg (GPL-3.0-or-later, release 0.15 on 2026-11-28, C library; no WASM on its README) and https://github.com/mlightcad/libredwg-web (GPL-3.0, v0.9.11 on 2026-12-10, npm @mlightcad/libredwg-web, browser + Node, DWG-to-SVG demo).
   - (my reading) The only route to DWG in the browser, but GPL-3: linking it into a distributed app makes the app GPL. Use only as a separate, optional converter step the user runs (DWG to DXF) or WATCH. Do not bundle.

10. **Cable sizing / voltage drop**
    - MijnKabelberekening https://github.com/sjaajke/MijnKabelberekening - Flutter app (Windows/macOS/iOS stated), v1.0.6 2026-09-28; IEC 60364-5-52 + NEN 1010; README says "private use"; API spdx NOASSERTION; LICENSE content not readable -> treat as NOT open. Not a library.
    - Cable Advisor https://github.com/masarray/cable-advisor - TypeScript PWA (Vite), pushed 2026-11-08, "preliminary only", **no licence file** = all rights reserved by default. Formulae not shown.
    - No open library for IEC 60364-5-52 / MSZ HD 60364 sizing was found (search 2026-12-14; absence not proven). (my reading) The tables (current-carrying capacity B1/B2/C/E, grouping and temperature factors) are published in the standard (paid) - the Planner's calculator must carry its own tables; formula part (Ib <= In <= Iz, DU = k*I*L*(R cos + X sin), Zs/Ik check) is textbook, own code.

11. **Photometry (IES/LDT)**
    - eulumdat-rs https://github.com/holg/eulumdat-rs - **AGPL-3.0-or-later** (LICENSE file confirmed). Rust; parses/writes LDT, IES LM-63-2019, ATLA TM-33; WASM editor (demo eulumdat.icu); UGR, BUG, isolux/isocandela diagrams. docs.rs showed older versions as Apache-2.0/MIT (search snippet) - the current repo is AGPL. Ideas only.
    - @lightspeedgraphics/iesna (npm, TypeScript, IES only, not LDT): found by search; npm page returned 403, licence/version NOT confirmed.
    - (my reading) A residential tool needs only lumen-method room illuminance (E = n*Phi*UF*MF/A) and catalogue lumens; a full photometric viewer is low value. If wanted: write a ~150-line IES/LDT parser (formats are plain text) using eulumdat-rs as a spec cross-check.

12. **Product data formats**
    - ETIM https://www.etim-international.com/?p=1811 - model under ODC-BY 1.0, free, attribution ("ETIM") required; xChange exchange standard Apache-2.0 (2024). English master and some languages open; **Hungarian translation needs national ETIM membership**. Latest confirmed on the web: ETIM 10.0 (Dec 2024, third-party); a Wikipedia mention of 11.0 on 1 Dec 2026 was not verified on ETIM's own site.
    - GAEB DA XML https://www.gaeb.de/en/products/gaeb-datenaustausch/ - v3.4, edition 2026-09, not backward compatible; old-version docs/samples free; whether current schemas are free is not stated. German construction tender/bill-of-quantities standard; (my reading) of little use for a Hungarian residential shop unless a German-speaking client tender appears.
    - BMEcat: the bme.de page I tried returned 404; no source read -> unconfirmed (it is the catalogue exchange XML that ETIM data usually travels in - from general knowledge).
    - (my reading) The practical value: use ETIM class/feature codes (e.g. EC000xxx classes for MCB, RCD, cable) as an optional key on Inventory items so a wholesaler's ETIM-coded price list can be matched without retyping. The structure of the Hungarian wholesalers' feeds was not checked.

13. **Estimating / quoting open source**
    - Dolibarr https://github.com/dolibarr/dolibarr - GPL-3.0-or-later, PHP web app, commercial proposals with online signing, PDF/ODT, product/service catalogue. Release date not shown on page.
    - (my reading) A server app, not single-file; GPL. Useful as a reference for quote-line structure (sections, optional lines, VAT, discounts, validity, signature). No open electrical-specific estimator (assemblies, labour norms) was found. For HU, a quote generator must handle 27% VAT and the reverse-charge "fordított adózás" case for construction services - from general knowledge, not checked in a source.

## Ranked table

| # | Idea | From | Serves | Value 0-5 | Effort | Risk (licence) | Verdict | Why / next step |
|---|------|------|--------|-----------|--------|----------------|---------|-----------------|
| 1 | DXF OUT (layers, blocks, lines, text) | @tarikjabiri/dxf 2.10.1 (MIT) | Planner | 5 | S | MIT, low | ADOPT | Live (2026-11), MIT, matches planned DXF out. Next: pin 2.10.1 in vendor-manifest.json as npm exact version + sha512, export one test plan, open in LibreCAD/QElectroTech. |
| 2 | DXF IN (import background plans) | dxf-parser (MIT) | Planner | 4 | M | MIT, but unmaintained since 2021/2024 | ADOPT (pinned, patch locally) | Only small MIT reader. Next: pin npm 1.1.2, test on 3 real architect DXFs (blocks, LWPOLYLINE, units), list what fails. Fallback BORROW. |
| 3 | Round-trip DXF test oracle | ezdxf (MIT, Python) | Planner | 3 | S | none (dev-time only) | BORROW | Generate/inspect DXF fixtures outside the app. Next: one script writing fixtures into test/ folder. |
| 4 | Cable-sizing core (Iz tables, derating, DU, Zs/Ik) | own code from IEC/MSZ HD 60364-5-52 tables | Calculators, Planner circuits | 5 | M | no open library found; tables are paid standard text | BORROW (idea, own code) | Nothing to adopt. Next: write sizing module as pure functions + unit tests; use MijnKabelberekening/Cable Advisor only as behaviour comparison (do not copy: unclear/no licence). |
| 5 | ETIM class/feature codes as optional Inventory key | ETIM (ODC-BY) | Inventory, money path | 4 | M | free + attribution; HU language file needs membership | BORROW | Use English master (open) codes only. Next: add `etim` field (class code) to item schema; ask a wholesaler for an ETIM-coded price list; add "ETIM" attribution line. |
| 6 | Symbol element format with terminals + library taxonomy | QElectroTech (GPL-2.0) | Planner, board builder | 3 | S | GPL: ideas only | BORROW | Compare its element XML (terminals, groups) to the Planner symbol schema. Next: read the element format docs, list missing fields. Do not copy symbols. |
| 7 | Quote structure (sections, optional lines, signature, validity) | Dolibarr (GPL-3) | Workflow Kit | 3 | S | GPL: ideas only | BORROW | Next: check Workflow Kit offer schema against Dolibarr proposal fields; add missing ones. |
| 8 | Lumen-method room lighting + simple IES/LDT reader | own code; eulumdat-rs as spec cross-check | Planner/calculators | 2 | M | eulumdat-rs AGPL: ideas only | WATCH | Low priority for residential; revisit if clients ask for lux plans. |
| 9 | IFC export of the plan | web-ifc (MPL-2.0) | Planner | 2 | L | MPL file-level, WASM packaging | WATCH | Only if a BIM-coordinating client asks. Tag 0.81 is current. |
| 10 | 3D/BIM viewer | xeokit (AGPL) / That Open components (MIT) | Planner | 1 | L | xeokit AGPL | SKIP (xeokit) / WATCH (That Open) | Heavy for a floor-plan tool. |
| 11 | DWG read | libredwg-web / LibreDWG (GPL-3) | Planner | 3 | M | GPL-3 | WATCH | Offer "convert DWG to DXF first" in docs; maybe separate optional converter. Never bundle. |
| 12 | GAEB / BMEcat exchange | GAEB 3.4, BME | Money path | 1 | M | GAEB schema terms unclear; BMEcat unread | SKIP | German-market formats; revisit only if a client or supplier sends them. |
| 13 | DXF render hardening ideas | dxf-viewer (MPL-2.0) | Planner | 2 | S | MPL | WATCH | Check its list of incomplete features as a checklist for the importer. |

## Could not confirm
- Release/last-commit dates for dxf-parser (only push 2024-06-20, npm 2021), eulumdat-rs, Dolibarr, @lightspeedgraphics/iesna (npm 403), QElectroTech element collection licence, the @tarikjabiri/dxf README (block/attribute support).
- BMEcat (404), GAEB schema licence, ETIM 11.0 date, whether wholesalers in Hungary publish ETIM/BMEcat feeds.
- No MSZ HD 60364 / Hungarian-specific open data was found; the standard text and tables are paid (not searched deeply).
- Absence of an open IEC 60364 sizing library rests on one search.

## Sources (read 2026-12-14)
- https://github.com/qelectrotech/qelectrotech-source-mirror
- https://github.com/ThatOpen/engine_web-ifc ; https://github.com/ThatOpen/engine_components
- https://github.com/IfcOpenShell/IfcOpenShell ; https://github.com/xeokit/xeokit-sdk
- https://github.com/gdsestimating/dxf-parser ; https://github.com/vagran/dxf-viewer ; https://github.com/mozman/ezdxf
- https://github.com/LibreDWG/libredwg ; https://github.com/mlightcad/libredwg-web
- https://github.com/sjaajke/MijnKabelberekening ; https://github.com/masarray/cable-advisor
- https://github.com/holg/eulumdat-rs (+ /blob/main/LICENSE) ; web search result for @lightspeedgraphics/iesna
- https://www.etim-international.com/?p=1811 ; https://www.gaeb.de/en/products/gaeb-datenaustausch/ ; https://github.com/dolibarr/dolibarr
- Dates: api.github.com and registry.npmjs.org queried 2026-12-14.
