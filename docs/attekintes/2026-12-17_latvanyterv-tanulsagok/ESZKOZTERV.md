# Eszközterv: látványterv- és villamosrajz-lánc

*A REPORT.md 3. fejezetének javaslatai modulszinten. Elv (Data Vault VISION, „keep each feature small”): **ami már
megvan, azt használjuk; új modul csak akkor kerül ki, ha két fogyasztója van.** Minden modul függőség nélküli Node,
`node --test` teszttel, minden új fájlformátum `{ format, version }` fejléccel, minden új parancs a START-ba
(`launcher/vrg-menu.json`) és a katalógusba (`launcher/vrg-catalog.json`) ugyanabban a változásban.*

## 1. Ami már megvan — a lánc elemei

| Lépcső | Meglévő elem | Mit tud | Korlát (2026-12-17) |
|---|---|---|---|
| Terv olvasása | `Planner/projects/varler-planner/tools/baseline/geom.js` | `.vplan` → falak, helyiségek, falsíkok, nyílások | erősáram-alaprétegre írták; a jelenet-tárgyakat (bútor, fény) nem ismeri |
| Nyomvonal, kábel | `tools/baseline/plan.js`, `run.js` | útvonal, doboz, lámpa–kapcsoló, áramkör, hossz, ΔU; **visszaírható** `*_alapreteg.vplan.json` | a projekt-specifikus tények egy config-fájlban |
| Feliratok | `tools/baseline/labels.js` | ütközésmentes elhelyezés, vezetővonal | csak a baseline lapjai használják |
| Lap, render | `tools/baseline/sheet.js` | SVG-lap + PNG hordozható `chrome-headless-shell`-lel | nincs XML-escape; PDF-et nem ad |
| Alaprajz-lap valódi léptékkel | `tools/cla-plan.js` (Planner V9a/V9c) | a Planner saját 2D metszeti alaprajza, A3/A4 lapon, léptékkel | a beépített Plannert jsdomban indítja (a jsdom a fő checkout `node_modules`-ában van, a worktree-ben nincs) |
| Axonometria bútorral | `tools/cla-axo.js` (Planner nézetmag `06c-view-core.js`, `viewSheetSvg`) | szint axonometrikusan, metszéssel, lapkerettel; bútor Planner-objektumként (`tools/cla-furniture.js`) | jsdom, mint fent; perspektívát nem ad |
| Tárgy-vonalrajz | `src/05zb-objart.js`, `tools/objart-sheet.js` | elöl/oldal/felül nézet w/d/h-ból, kontaktlap | ortografikus; a Planner közös hatókörében él |
| Jelek, szövegmező | `shared/rajztar/src/render.js` | `symbolToSvg`, `symbolToGroup`, `titleBlockToSvg` (155 MSZ EN 60617 jel, MMK 180×62) | a lapkeret és a mezőháló csak a Stúdióban (`studio.js` `sheetSvg`) |
| Egyszeri lap kézzel | Rajztár Stúdió (START P → J) | lapkeret, rács, léptékvonal, revíziós tábla, PDF | kézi |
| Kamera-matek | `Sketcher/lib/roombox.js` | bázis, vetítés, perspektíva, lookAt, tesztekkel | a Sketcher felmérési csomagjából dolgozik |
| 3D ügyfél-oldal | `Planner/projects/client-preview` | modell-szerződés (`vrg-client-preview`) + three.js | a modell kivétele jsdomot igényel; Planner-export nincs kész |
| Axonometrikus SVG-készlet | Data Vault `plugins/iso-kit` | 2:1 dimetrikus rajz | a Vault repóban él |

**Ami tényleg új volt 2026-12-17-én:** a szoba perspektívája közeli sík vágással és árnyalással, paraméteres
bútor és figurák, a díszvilágítás (polc-LED, spotlencse, falmosó, padlótócsa, RGB-gyűrű), jelenet-üzemmódok és a
felülnézeti hangulatlap. Ezek a mai generátorokban élnek a munka mappájában — **mintának megtartandók**, modulnak
még nem.

## 2. Lépcsők és kiváltóik

### Most (S)

| # | Elem | Hová | API | Teszt |
|---|---|---|---|---|
| E1 | **Render-parancs** tartalékszintekkel + kontaktlap | `Planner/projects/varler-planner/tools/render-sheets.js` (a `sheet.js` render-részére építve) | `render-sheets <mappa> [--pdf A3|A4] [--contact]` → minden `*.svg` → PNG (2×), opcionális PDF, `_kontakt.png`; szintek: Playwright → `chrome-headless-shell` → Edge headless (**ellenőrizendő**) → üzenet a felhasználónak | egy minta-SVG → PNG mérete; hiányzó böngésző → a következő szint, érthető hibaüzenettel |
| E2 | **Rajz-lint** — **vázlat kész** | `Planner/projects/varler-planner/tools/rajzmotor/lint.js` | `lintSvg(svg, { mmPerUnit \| paperMm, modelMmPerUnit?, minTextMm })` → `[{ rule, severity, msg }]`; `lintSet([{ name, svg }])`; CLI | escape, `id`-ütközés (lapon belül és lapok közt), betűméret (inline / `<style>` / attribútum), lépték-felirat ↔ mért lépték, lapon kívüli szöveg, felirat-átfedés |
| E3 | **Jelenet-adat és szobaolvasó** — **vázlat kész** | `Planner/projects/varler-planner/tools/rajzmotor/scene.js` | `roomFromProject(doc, { level, room, rotate })`, `validateScene(scene)`, `crossCheck(placements, { tol })` | szoba-helyi koordináták 0/90/180/270° forgatással, nyílások oldallal; séma; lapok közti tárgy- és üzemmód-azonosság |
| E4 | **Ellenőrzőlisták** a feladatleírás-sablonban | `skills-draft/*/SKILL.md` → a Tower brief-sablonja | — | — |
| E5 | **Rajztár lapkerete Node-ból** | `shared/rajztar/src/render.js` (`sheetToSvg`, a Stúdió `sheetSvg`-jéből kiemelve) | `sheetToSvg({ paper, orientation, scale, titleBlock, revisions })` | ISO 5457 méretek, mezőháló I/O nélkül, középjelek 4 oldalon |

### A második látványterv-megrendeléskor (M) — kiváltó: egy újabb „rajzolj látványtervet” kérés

| # | Elem | Megjegyzés |
|---|---|---|
| E6 | **Jelenetmodell v1** a `vrg-client-preview` modell következő verziójaként vagy testvéreként (nem harmadik szobaformátum) | tárgyak, fényforrások, jelenet-üzemmódok, `assumed` jelölés; a `cpvModel()` és az E3 `roomFromProject` egyesítése |
| E7 | **Vetítési motor**: egy perspektív kamerarendszer a `roombox.js` matekjára | közeli sík vágás, mélységsorrend lapokra bontással (nem kézi bias) |
| E8 | **Díszlet- és tárgykönyvtár** az objart mintájára, nézetfüggetlenül | a mai generátor bútorai és figurái paraméteresen |
| E9 | **Díszvilágítás-réteg** a jelenetmodell fényforrásaiból, üzemmódonként | a mai polc-LED / spot / falmosó / tócsa / gyűrű rajzolók |

### Ha a Planner-munkák megkívánják (S–M)

| # | Elem | Megjegyzés |
|---|---|---|
| E10 | **Ajánlat-elavulás jelző**: az ajánlat rétegének forrás-tervmentése (dátum, hash) ↔ a legfrissebb tervmentés; eltérésnél nyitott tétel | a munka WORKLOG-ja már rögzíti, melyik tervből készült az ajánlat |
| E11 | **Döntés-visszaírás**: a látványterv döntései (tájolás, lámpák) `*_javaslat.vplan.json`-ként, amit a Planner megnyit | a `baseline/to-planner.js` mintája |

## 3. Tartalékszintek

Lásd REPORT.md 4. fejezet. A modulok szintjén: az E1 minden szintje a gépen már ott lévő programot használja
(nincs új függőség); az E3 a tervmentés helyett a munka mappájában mentett jelenet-JSON-ból is dolgozik; az E2
hiánya esetén az ellenőrzőlista és a kontaktlap marad.

## 4. Kockázatok

- **Túlépítés:** egyetlen látványterv-munka után ~1800 soros modulrendszer a karbantartót terhelné. Ezért csak az
  E1–E5 most; az E6–E9 kiváltóhoz kötve.
- **Festő-algoritmus SVG-ben:** átfedő tárgyaknál a mélységsorrend elvben hibázhat; az E7 tesztje ezt fedje le.
- **Betűtípus:** a Windows-betűk (Segoe UI, Bahnschrift) más gépen hiányozhatnak; az E1 várjon a betűk betöltésére.
- **Ügyféladat:** a modulok soha nem tartalmazhatnak címet vagy nevet; a tesztek kitalált szobával futnak.
