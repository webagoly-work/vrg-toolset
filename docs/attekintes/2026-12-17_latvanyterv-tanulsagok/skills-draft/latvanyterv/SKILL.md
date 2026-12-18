---
name: latvanyterv
description: Belsőépítészeti látványterv (alaprajz, falnézet, részlet, perspektíva, díszlet, fény-hangulat) egy ügyfélmunka helyiségéről, kézi vázlatból és a Planner tervéből. Use when the Founder sends hand-drawn room sketches or asks for "látványterv", "látványkép", "belsőépítészeti rajz", "interior drawing", "how the room will look", "perspektíva", "díszlet", "hangulatvilágítás" for a job. Not for electrical installation drawings (that is the villamos-rajz skill) and not for the Planner's own 3D client preview.
---

# Látványterv (tervezet, telepítés nélkül)

*Tervezet a 2026-12-17-i áttekintésből (`docs/attekintes/2026-12-17_latvanyterv-tanulsagok/REPORT.md`). A Tower
dönt a telepítésről.*

Egy nap alatt egy szoba 7 látványlapja ~90 aktív perc gépi munka. Ezt a tempót tartsd meg; a lépések azért vannak,
hogy a lapok ne mondjanak ellent egymásnak, a tervnek és az ajánlatnak.

## 0. Felderítés — kötelező, mielőtt bármit rajzolsz

1. **Stack és Vault:** `stack_search "látványterv szoba perspektíva"` és a `data-vault` skill (keresés: room, scene,
   render, rajztar, client-preview, roombox). Ha a Stack „not built”, a Vault `CATALOGUE.md`-jét greppeld.
2. **A munka mappája:** van-e korábbi generátor (`*_sheets.js`, `*_build.js`), korábbi lap, `WORKLOG`? Ami van, abból
   indulj, és nézd meg, milyen tervmentésből készült.
3. **A legfrissebb tervmentés:** listázd a munka összes `.vplan.json`-ját dátummal és rétegnevekkel, és a
   **legfrissebbet** használd. Ha a vázlat más elrendezést mutat, mint a terv (pl. más falon a médiafal), az nem
   apróság: írd fel nyitott tételnek (6. lépés).
4. **Meglévő eszközök:** a Planner `tools/baseline` motorja (tervmentés-olvasás, feliratelhelyező `labels.js`,
   render `sheet.js`), `shared/rajztar` (jelek, szövegmező), a Sketcher szobadobozának kamera-matekja
   (`Sketcher/lib/roombox.js`), a Planner ügyfél-előnézete (modell-szerződés). Ha már van látvány-modul
   (`ESZKOZTERV.md` 9. lépcső), azt használd, ne új generátort.

## 1. Munkamenet és forrás

- Saját munkamenetben dolgozz, ne az orkesztrációs ablakban. A munka bemeneti mappája legyen olvasható.
- A generátor forrása a **munka mappájában** él (`<munka>\_gen\`), soha nem a scratchpadban. Változtatás az Edit
  eszközzel; ha mégis szöveg-csere szkript kell, az pontosan egy egyezést követeljen, különben álljon le.
- Egy render-parancs, rögzített útvonalakkal (ne add meg minden hívásban újra a környezeti változókat).

## 2. A vázlat leltára

Mielőtt rajzolsz, írj egy táblát: vázlatelem → hol látszik a vázlaton → méret (ha van) → `[E]` feltevés (ha nincs).
A tájolást a vázlat ajtóinak és a terv nyílásainak illesztéséből vezesd le; ha kétértelmű, kérdezz.

## 3. Egy jelenet-adat

Minden tárgyat (bútor, eszköz, fényforrás, hangszóró, vászon) **egyszer** írj le egy JSON-ban
(`{ "format": "vrg-scene", "version": 1, ... }`, a munka mappájában), helyével, méretével, üzemmód-állapotával
(pl. melyik lámpa ég melyik jelenetben) és `assumed: true` jelöléssel, ha becsült. Minden lap ebből rajzol.
Így ugyanaz a tárgy minden lapon ugyanott van, és egy jelenet minden lapon ugyanúgy világít.

## 4. Lapok

- Ortografikus nézetek (alaprajz, falnézet, részlet) és **egy** perspektív kamerarendszer. Két kamerarendszer egy
  képen kézi rajzolási-sorrend korrekciókat szül.
- **Lépték:** vagy valódi lépték + léptékvonal, vagy „szemléltető, nem méretarányos” felirat. Soha „M 1:100 körül”.
- Minden felirat XML-escape-en megy át; minden SVG saját `id`-előtaggal (egy HTML-be fűzve se ütközzenek).

## 5. Ellenőrzés

- Rajz-ellenőrzőlista (lásd lent) minden kör végén.
- Képolvasás helyett / előtt **kontaktlap**: egy kép az összes lapról; csak a gyanús lapot olvasd vissza nagyban.
- Rajz-lint, ha már létezik (`ESZKOZTERV.md` E2).
- **Küldés csak a végső render utáni ellenőrzéssel.**

## 6. Visszacsatolás

- Ha a lapok eltérnek a tervmentéstől vagy az ajánlat alapjától (elrendezés, eszköz, mennyiség): nyitott tétel a
  munka mappájában (`NYITOTT_TETELEK.md`), és szólj a Foundernek. Csendben nem maradhat két igazságforrás.
- A kész lapcsomag `localPath`-os Archive-bejegyzést kap (CLAUDE.md: magánház — nincs másolat a repóban).

## Ellenőrzőlista (látvány)

1. Valódi lépték + léptékvonal, vagy „nem méretarányos”.
2. Ugyanaz a tárgy ugyanott minden lapon (a jelenet-adatból).
3. Jelenetenként ugyanazok a fények égnek minden lapon.
4. Feliratok nem ütköznek, nem lógnak le a lapról.
5. Minden becsült méret / márka / típus `[E]`-vel, és a feltevéslista a lapcsomagban.
6. Eltérés a tervtől vagy az ajánlattól → nyitott tétel.
7. Ügyféladat csak a munka mappájában; semmi gitbe, felhőbe, artifactba.
8. Küldés előtt a végső render ellenőrizve.
