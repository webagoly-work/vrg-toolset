---
name: villamos-rajz
description: Hagyományos villamos tervlapok egy ügyfélmunkához: egyvonalas rajz, tömbvázlat, áramutas rajz, kiosztás és nyomvonalrajz, kapcsolósor- és lámpabekötés, MSZ EN 60617 jelekkel, tervlap-kerettel és szövegmezővel. Use when the Founder asks for "villamos terv", "egyvonalas", "tömbvázlat", "áramutas", "nyomvonalrajz", "kiosztási rajz", "bekötési rajz", "régimódi tervrajz", or a technical lighting/wiring sheet for a job. Not for interior visuals (látványterv skill).
---

# Villamos rajz (tervezet, telepítés nélkül)

*Tervezet a 2026-12-17-i áttekintésből (`docs/attekintes/2026-12-17_latvanyterv-tanulsagok/REPORT.md`). A Tower
dönt a telepítésről.*

**Ne rajzolj nulláról.** A repóban van tervmentés-olvasó, nyomvonal- és kábelhossz-számoló, feliratelhelyező,
render-lánc, jelkönyvtár és szövegmező. A 2026-12-17-i egyvonalas rajz mindezt újraírta, és közben nem szabványos
szövegmezőt, 2,5 mm alatti betűt és egy kötésnek olvasható fázis-összefutást hagyott a lapon.

## 0. Felderítés — kötelező

1. `stack_search` / `data-vault` skill: rajztar, baseline, sheets, egyvonalas.
2. **`Planner/projects/varler-planner/tools/baseline`** (README): `node tools/baseline/run.js <terv.vplan.json> <ki>`
   épít alapréteget a tervből: útvonal, doboz, lámpa–kapcsoló, áramkör, hossz, feszültségesés, lapok, és
   **visszaírható** `*_alapreteg.vplan.json`. A kiosztás- és nyomvonalrajz forrása ez legyen.
3. **`shared/rajztar`**: `Rajztar.symbolToSvg`, `symbolToGroup`, `titleBlockToSvg` Node-ból (`src/render.js`); a
   jelek MSZ EN 60617 szerintiek, a szövegmező az MMK 180 × 62-es. Egyszeri laphoz a **Rajztár Stúdió**
   (START P → J) kézzel is kész: lapkeret, rács, léptékvonal, revíziós tábla, PDF.
4. A munka mappájának korábbi laprajzolói (`*_sheets.js`) és a legfrissebb tervmentés (az összeset listázd dátummal
   és rétegnévvel). Régi, beégetett meghajtós útvonal esetén az útvonalat a repóból számold, ne másold.

## 1. Források és egyeztetés

- Áramkörök, védelmek, kábeltípusok: az ajánlat modellje (`model.q.circuits`, anyagsorok) — forrástáblával.
- Elhelyezés: a **legfrissebb** tervmentés és a jóváhagyott látványterv / világítási terv.
- **Ha a kettő más elrendezésre szól** (pl. az ajánlat egy korábbi tájolásra készült), ne keverd őket csendben:
  nyitott tétel a munka mappájában, és kérdezz a Foundertől, mielőtt nyomvonalat rajzolsz.
- Minden nem rögzített adat `[E]` jelöléssel, a lap megjegyzésében és a jelentésben.

## 2. Mintalap először

Az első lap (rendszerint az egyvonalas) mintalap: elkészül, ellenőrzöd, jelentést írsz (`report.md`: mit rajzoltál,
melyik adat honnan jön, szabványok forrással, `[E]` tételek, kérdések), és **megállsz jóváhagyásra**. A többi lap
csak utána.

## 3. Lap-konvenciók

| Mi | Szabály | Honnan |
|---|---|---|
| Rajzjelek | MSZ EN 60617 (a hazai 101 / 105 kapcsolószám jelmagyarázattal) | Rajztár `symbols.json` |
| Lap | ISO 5457, 20 mm fűzőmargó, középjelek mind a négy oldalon, mezőháló 50 mm-es mezőkkel (A4-en 25), betűk I és O nélkül | Rajztár `formats.json` (`gridReference`) |
| Szövegmező | MMK / ISO 7200, 180 × 62 mm, kitöltött „Ellenőrizte” | Rajztár `titleBlockToSvg` |
| Vonalvastagság | ISO 128 sorozat: 0,13 · 0,18 · 0,25 · 0,35 · 0,5 · 0,7 · 1,0 · 1,4 · 2,0 mm (0,9 nincs benne) | Rajztár `formats.json` (`widthSeries`) |
| Betű | ISO 3098, legalább 2,5 mm (`minHeight`) | Rajztár `formats.json` |
| Lépték | ISO 5455 lépték + léptékvonal; az egyvonalas lépték nélküli, és ezt kiírja | — |
| Érszínek | MSZ EN IEC 60445; a kapcsolt fázis megkülönböztethető az állandótól | Rajztár `conventions.json` |
| Rajzszám | a Rajztár számozása, hacsak a Founder mást nem kér (nyitott döntés) | Rajztár `formats.json` |

## 4. Szakmai biztonsági ellenőrzőlista (minden lapon, küldés előtt)

1. Minden körnek van betáplálása, és visszavezethető a védelméig.
2. N és PE folytonos a lap minden ágán (kapcsolósorban, kötődobozban is).
3. Kötés = pont; keresztezés pont nélkül; két kapcsolt kimenet soha nem fut egy pontba.
4. A kapcsolt fázis és az állandó fázis színe / jelölése eltér.
5. Darabszámok (relé, kapcsoló, lámpa) egyeznek a lapok, a táblázatok és a jelentés között.
6. A bekötési leírástól csak nyitott tétellel és kifejezett jóváhagyással térsz el (indokkal, pl. visszatáplálás).
7. Szövegmező kitöltve; amíg a Founder nem írta alá: „Tájékoztató, nem kivitelezési” bélyeg.
8. Hivatkozott lap (pl. tömbvázlat) létezik, vagy „később” jelöléssel szerepel.
9. Ügyféladat csak a munka mappájában.
10. Küldés csak a végső render ellenőrzése után.

## 5. Kimenet

SVG (mm-koordinátákkal) → PNG (2×) → PDF (A3/A4) a render-láncon (`ESZKOZTERV.md` E1: Playwright → hordozható
`chrome-headless-shell` → Edge headless → a felhasználó böngészője). A forrás a munka mappájában (`_gen\`).
