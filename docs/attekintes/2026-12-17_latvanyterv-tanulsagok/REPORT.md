# Látványterv és villamos rajz egy nap alatt: tanulságok (2026-12-17)

*Dev Night, devline Ochre. Utólagos áttekintés egy ügyfélmunka egynapos nappali-tervezéséről: kézi vázlatokból
látványterv, világítás-műszaki lapok, okosrelés változat, majd egy külön munkamenetben hagyományos egyvonalas rajz.
**Anonimizált változat:** nincs benne ügyfélnév, cím, ár, alaprajzi méret, kép vagy átirat-részlet. A teljes,
ügyfélre hivatkozó áttekintés helyben, a munka saját mappájában van (`_attekintes_2026-12-17\reszletes_attekintes.md`).
A vázlatot egy red team al-ügynök cáfolni próbálta; a 22 észrevételéből mindegyik be van dolgozva.*

## 0. Egy bekezdésben

Egy nap alatt, kb. 90 perc aktív gépi munkával elkészült 7 látványlap, 4 műszaki lap és egy egyvonalas mintalap,
jó ránézésre és jól dokumentált feltevésekkel. **Ezt a sebességet meg kell tartani.** A gond nem a tempó, hanem
három dolog. (1) **A felderítés kimaradt:** a repóban már ott volt a Planner tervmentés-olvasó és laprajzoló motorja
(`tools/baseline`: nyomvonal, kábelhossz, ütközésmentes feliratok, headless-Chrome render, visszaírás a Plannerbe),
a Rajztár (jelek, szövegmező), és a munka saját, korábbi laprajzolói — egyiket sem nézte meg senki, és a második
munkamenet feladatleírása kifejezetten nulláról rajzolásra irányított. (2) **A Planner modellje nem volt sem forrás,
sem cél:** a frissebb tervmentés más elrendezést írt le, mint a mai vázlat, és a döntések nem kerültek vissza sem a
tervbe, sem az ajánlatba — az ajánlat érintett tételei most egy korábbi elrendezésre szólnak. (3) **A műszaki lapokon
szakmai hibák maradtak** (N/PE folytonosság, egy kör betáplálása, egy kötésnek olvasható fázis-összefutás), amelyeket
a képolvasásos önellenőrzés nem fog meg. A javaslat ezért elöl olcsó, kód nélküli lépésekkel kezd (ellenőrzőlista,
kötelező felderítés, villamos lapok a Plannerből), és új modult csak a második hasonló megrendeléskor épít.

## 1. Mi történt (számokban)

| Feladat | Aktív gépi idő | Token (M) | Render-kör | Önellenőrző képolvasás |
|---|---|---|---|---|
| Vázlat → látványterv 5 lap | ~13–26 p | 3,95 | 6 | 9 |
| Világítás, látvány + hangulati lap | 9 p | 2,05 | 3 | 5 |
| Világítás-műszaki T1–T3 | 5 p | 1,58 | 2 | 4 |
| Okosrelés (B üzem) változat, T4 | ~4 p | 3,42 | 2 | 2 |
| Díszlet + sarok-perspektíva | 9 p | 3,94 | 5 | 7 |
| Egyvonalas mintalap (külön munkamenet) | 10 p | 4,58 | 4 | 8 |
| Indítás, nem olvasható linkek, a második munkamenet indítása, mentés | 10 p | 2,78 | – | – |
| (nem a munka része: más devline lezárása ugyanabban az ablakban) | 7 p | 2,61 | – | – |

- **Idő.** Fal-idő kb. 9,7 óra: kb. 1,5 óra aktív gépi munka, kb. 4,8 óra a Founder távolléte, és kb. 3,6 óra
  egyszeri jóváhagyásra várás — ez nagyrészt egybeesett a Founder távollétével, tehát a szállítást késleltette, a
  Founder idejét nem vitte el. Az öt hosszú várakozásból kettő a terv bemeneti fájljainak olvasása volt (kb. 2,1 óra),
  egy egy kódkeresés, kettő a render-lánc (kb. 1,3 óra). Hogy pontosan miért kértek engedélyt, a napló nem rögzíti.
- **Token.** Összesen ≈ 22 M (a más devline lezárása nélkül), ebből output ≈ 0,28 M. A tokenek kb. 94 %-a
  cache-olvasás volt — **a tiszta, külön munkamenetben is** (az egyvonalas munkamenet 10 perc alatt ~200 ezres
  hívásonkénti kontextusig jutott). A fő hajtóerő a sok teljes képolvasás és a nagy forrásfájlok visszaolvasása, nem
  az ablak. A cache-olvasás díja az új inputénak csak töredéke, így a nyers összeg a költséget túlbecsüli.
- **Körök.** 17 build+render a tervező ablakban + 4 az egyvonalasban. Eszközök: Bash 67, Read 43 (35 képolvasás),
  Write 5, WebSearch 3, AskUserQuestion 2. **Al-ügynök 0, Edit eszköz 0** — minden változtatás kb. 10 egyszeri
  javító szkripttel (szöveg-csere), `sed`-del vagy egysoros `node -e`-vel ment.
- **Founder-körök.** 3 pontosítás, 2 kérdés-kör, 5 üzenet nem olvasható linkekre. Rajzhibát a Founder nem jelzett;
  kb. 15 vizuális hibát a gép maga talált meg.

**Bizonyosság.** Az idők, tokenek és eszközszámok a nyers naplóból jönnek (megbízhatók). A tervmentések tartalma
másodkézből van (átirat-szondák, generátor-kód, generált lapok): az elemző munkamenet a bemeneti mappát nem
olvashatta. Az átirat-export levágja a hosszú hívásokat (4000 / 2500 karakter), a képeredményeket a felhasználó
üzeneteihez sorolja, és a hívásoknak nincs időbélyegük — ezt a transzkript-mentő eszköz javítsa.

## 2. Tanulságok

### 2.0 Megtartandó

- A tájolás a tervmentés nyílásaiból jött (a vázlat ajtóit a terv nyílásaihoz illesztve), nem találgatásból.
- Egy közös mm-modell táplált minden nézetet egy-egy generátoron belül.
- Minden render után képes önellenőrzés; a patch-szkriptek pontosan egy egyezést követeltek (különben leálltak).
- A gép észrevett egy visszatáplálási veszélyt a kért bekötésben, és jelezte.
- Feltevések `[E]` jelöléssel, forrástábla „melyik adat honnan jön”, mintalap után megállás — mintaértékű.
- Ügyféladat nem került ki a munka mappájából.

### 2.1 Folyamat

1. **A felderítés kimaradt, nem lehetetlen volt.** A Rajztár, az ügyfél-előnézet és a szobadoboz szerepel a Vault
   katalógusában, a START-ban és a VRG Asztal katalógusában; a `data-vault` skill és a CLAUDE.md is felderítést ír
   elő építés előtt. Egyik munkamenet sem kérdezte a Vaultot vagy a Stack-et (és ebben a worktree-ben a Stack nincs is
   felépítve). A második munkamenet feladatleírása webes utánanézésre és „rajzold SVG-ben node-dal” irányított.
   Ezért egy új skill önmagában kevés: **kötelező felderítő lépés kell a feladatleírás-sablonban.**
2. **A tervezés saját munkamenetben, olvasási joggal és előre engedélyezett render-paranccsal fusson.** Ez a
   várakozást és a tömörítés utáni újraolvasást csökkenti; a tokent csak mérsékelten (lásd 1.).
3. **A forrás ne a munkamenet ideiglenes scratchpadjében éljen.** A generátorok a nap végén kerültek csak a munka
   mappájába; két „másolat” már el is tért.
4. **Küldés csak a végső render utáni ellenőrzéssel.** Egy lap az utolsó módosítás után ellenőrzés nélkül ment ki.
5. **Linkek:** artifact-linkhez a `read_artifact` a jó eszköz; megosztott beszélgetés nem olvasható, exportot kell kérni.

### 2.2 Adat

6. **Két igazságforrás keletkezett.** A frissebb tervmentés gyengeáramú/AV-rétege más falra tette a médiafalat, mint
   a vázlat (a Founder szerint a végleges elrendezés). A gép az eltérést észrevette és jelezte, de a terv, az ajánlat
   érintett mennyiségei és a régi gyengeáramú lap nem frissültek, és nem lett belőle nyitott tétel. Az egyvonalas rajz
   a régi elrendezésű ajánlat áramköreit a mai lámpákkal kombinálta.
7. **A tervből csak a falak, a nyílások, a szobapoligon és a belmagasság jött — kézzel, konstansként.** Az eszközök,
   a futások és hosszuk, a nyílás-azonosítók nem; a terv sémáját 6 egyszeri szondával kellett kitalálni, holott a
   `baseline` motor és a munka korábbi laprajzolói ezt már olvasták.
8. **A lapok egymásnak ellentmondanak** (díszvilágítás helye, egy hangszóró három helyen, egy jelenetben égő lámpák,
   relészám), mert minden lap a saját kódrészletében rajzolja ugyanazt a tárgyat.

### 2.3 Rajz és kód

9. **Ügyfélnek szánt lapon hamis lépték-felirat, léptékvonal nélkül.** A „M 1:100 körül” A4-re nyomtatva ~1:54, az
   „M 1:50” ~1:35. Ügyféllapon vagy valódi lépték és léptékvonal kell, vagy „szemléltető, nem méretarányos” felirat.
10. **A műszaki lapok nem a Rajztárra épültek.** A jeleket és a szövegmezőt Node-ból is át lehetett volna venni
    (`symbolToSvg`, `titleBlockToSvg`); csak a lapkeret él a böngészős Stúdióban. Az egyvonalas munkamenet a
    Rajztárt nem nézte meg, és nem szabványos szövegmezőt, 2,5 mm alatti betűt, a sorozaton kívüli vonalvastagságot
    rajzolt.
11. **Két perspektív rendszer rajzol egy képre**, kézi rajzolási-sorrend korrekciókkal, amelyek egy kamerára
    igazak. (Az ortografikus alaprajz és homlokzat külön nézettípus, az rendben van.)
12. **Kisebb kódhibák:** nincs XML-escape, ütköznek a `<defs>` azonosítók egy HTML-ben, a keresztezés és a kötés
    jelölése nem egységes. Egy régebbi laprajzoló beégetett meghajtós útvonalon hívja a motort, ezért a mentő-másolaton
    nem fut (a repó útvonalát mindig a repóból kell számolni).
13. **Ami megvolt és kimaradt, illeszkedés szerint:**
    - `Planner/projects/varler-planner/tools/baseline` — **a legközelebbi**: tervmentés-olvasás, nyomvonal,
      kábelhossz, feszültségesés, ütközésmentes feliratelhelyező (`labels.js`), headless-Chrome render (`sheet.js`),
      visszaírás a Plannerbe (`to-planner.js`); a munka korábbi lapjai is ezzel készültek, léptékvonallal.
    - `shared/rajztar` — jelek, szövegmező Node-ból; lapkeret, revíziós tábla, léptékvonal a Stúdióban (egyszeri laphoz kézzel is).
    - A Planner ügyfél-előnézete — modell-szerződés + three.js; mintának jó, de raszterképhez ma nem futtatható
      (a modell kivétele hiányzó függőséget igényel, a Planner-export nincs kész).
    - A Sketcher szobadoboza — a kamera-matek (bázis, vetítés, perspektíva, lookAt) tesztekkel; a felmérési csomagból
      dolgozik, nem a tervmentésből.
    - A Planner tárgy-vonalrajza (objart) — ortografikus, főleg más helyiségek tárgyai, a Planner közös hatókörében:
      mintának jó, közvetlenül alig használható.
    - A Planner saját nézetei parancssorból: `tools/cla-plan.js` (metszeti alaprajz A3/A4 lapon, valódi léptékkel) és
      `tools/cla-axo.js` (axonometria a Planner nézetmagjával, lapkerettel; bútor Planner-objektumként,
      `tools/cla-furniture.js`). Perspektívát nem adnak, és a beépített Plannert jsdomban indítják (a jsdom a fő
      checkout `node_modules`-ában van) — de alaprajz- és axonometria-lapra ezek a legközelebbiek.

### 2.4 Szakmai biztonság

14. **A műszaki lapokon a szerelőt félrevezető hibák vannak:** megszakadó N/PE a kapcsolósor-lapon, betáplálás nélkül
    futó lámpakör, az egyvonalason egy kötésnek olvasható összefutás két kapcsolt fázis között (**ellenőrizendő**),
    a relékimenet színe azonos az állandó fázissal, ellentmondó relészám, üres „Ellenőrizte” mező. A gép a kért
    bekötéstől (helyesen, visszatáplálás miatt) eltért, de jóváhagyás nélkül.
    **Szabály:** villamos lap csak kitöltött „Ellenőrizte” mezővel, és amíg nincs aláírva, „Tájékoztató, nem
    kivitelezési” bélyeggel mehet ki. Bekötési specifikációtól eltérni csak nyitott tétellel és kifejezett
    jóváhagyással lehet.

## 3. Javaslatok

**Azonnali teendők (nem eszköz):**
- **A1.** Az ajánlat érintett tételei egy korábbi elrendezésre készültek: nyitott tétel a munka mappájában és a
  Founder értesítése, mielőtt az ajánlatot elfogadják. (Az áttekintés helyi mappájában `NYITOTT_TETELEK.md`.)
- **A2.** A 2.4 hibái: a lapok javítása és Founder-ellenőrzés kivitelezés előtt; a futó egyvonalas munkamenet
  következő szakasza előtt a kötésnek olvasható összefutást ellenőrizni.
- **A3.** A mai két egyszeri lapcsomag `localPath`-os Archive-bejegyzést kap (CLAUDE.md: magánház), amikor a
  Tower a munkát lezárja.

**Egyik javaslat sem lassíthatja a mai, egy ülésben elkészülő lapsort.** Sorrend hatás × olcsóság szerint; méret:
S < 1 nap, M 1–3 nap. A Vault elve szerint („keep each feature small”) modul csak akkor kerül ki, ha már két
fogyasztója van.

| # | Javaslat | Méret | Mit vált ki |
|---|---|---|---|
| 1 | **Rajz-ellenőrzőlista** (10 sor) a feladatleírás-sablonban és a skillben: valódi lépték és léptékvonal (vagy „nem méretarányos”); szövegmező és kitöltött „Ellenőrizte”; minden kör betáplálása; N/PE folytonosság; kötés és keresztezés jelölése; ugyanaz a tárgy ugyanott minden lapon; ajánlat-eltérés → nyitott tétel; feltevések `[E]`-vel; küldés csak végső ellenőrzés után; ügyféladat helyben | S | a 2.4 hibái, a lapok közti ellentmondások — amit pixel-lint nem fog meg |
| 2 | **Kötelező felderítés** a feladatleírás-sablon első lépéseként: Vault/Stack-keresés, a munka mappájának korábbi generátorai, a legfrissebb tervmentés; a Stack felépítése a worktree-kben | S | az újraírt motor, a régi tervmentés használata |
| 3 | **Saját munkamenet**, a munka bemeneti mappáját olvashatja (vagy a tervmentés a munka mappájába másolva), egy előre engedélyezett render-parancs a meglévő `baseline/sheet.js`-re építve, a forrás a munka mappájában | S | ~3,6 ó várakozás, scratchpad-forrás |
| 4 | **A villamos lapok forrása a Planner terve és a `baseline` motor** (kiosztás, nyomvonal, kábelhossz, egyvonalas alapadat); egyszeri laphoz a Rajztár Stúdió. Saját generátor csak a látványképekhez | S–M | a két igazságforrás a villamos részen, a becsült kábelhossz |
| 5 | **Rajz-lint** Node-tesztként, a `labels.js`-re építve: feliratütközés, lépték-felirat ↔ mért lépték, betű ≥ 2,5 mm, XML-escape, `<defs>`-ütközés | S | a javítókörök egy része, a rejtett kódhibák |
| 6 | **Rajztár lapkerete Node-ból** (a Stúdió `sheetSvg`-jének kiemelése a `src/render.js`-be) | S–M | az újrarajzolt lapkeret és szövegmező |
| 7 | **Skill-pár** (`latvanyterv`, `villamos-rajz`), az 1–2. pontot hordozzák | S | a felderíthetetlenség érzete |
| 8 | **Ajánlat-elavulás jelző**: ha a terv elrendezése vagy eszközei eltérnek attól, amiből az ajánlat rétege készült, nyitott tétel | S–M | a csendben elavult ajánlat |
| 9 | **Látvány-modulok — csak a második látványterv-megrendeléskor** (ez a kiváltó): jelenetmodell, egy vetítési motor a szobadoboz kamera-matekjára, díszlet- és tárgykönyvtár, díszvilágítás-réteg. A jelenetmodell a meglévő `vrg-client-preview` modell következő verziója legyen, ne harmadik szobaformátum | M (később) | a lapok közti ellentmondások, a két perspektív rendszer |

Minden új parancs vagy eszköz ugyanabban a változásban kerül a `launcher/vrg-menu.json`-ba és a
`launcher/vrg-catalog.json`-ba (`node tools/check-start.js`, `node tools/check-catalog.js`); minden új fájlformátum
`{ format, version }` fejléccel nyit. A rajzszámozás (feladatleírás saját számai ↔ Rajztár `V-201` jellegű) egy
döntést kér.

## 4. Tartalékszintek

Az első szint a meglévő vagy saját, tesztelt út; a második egy a gépen már ott lévő alternatíva; a harmadik a kézi
út. Minden szint offline, adminjog nélkül fut.

| Lépcső | 1. szint | 2. szint | 3. szint |
|---|---|---|---|
| Adatforrás | a legfrissebb tervmentés a `baseline` olvasójával | a munka mappájában mentett modell-JSON (`{format, version}`) | vázlat + `[E]` jelölésű konstansok |
| Villamos lap | Planner / `baseline` lapjai | Rajztár Stúdió kézzel | — |
| Látványkép | (a második megrendeléstől) vetítési modul | a mai generátor-minta, a munka mappájában | kézi vázlat |
| SVG → PNG / PDF | hordozható Playwright Chromium | hordozható `chrome-headless-shell` (a `baseline/sheet.js` már ezt használja) | Edge headless (**ellenőrizendő**), végül a felhasználó böngészője |
| Ellenőrzés | rajz-lint + ellenőrzőlista | kontaktlap (egy kép az összes lapról) + egy képolvasás | a Founder átnézése és aláírása („Ellenőrizte”) |
| Tudás | Rajztár adatai, Vault-cellák, skillek | webkeresés, forrással | kérdés a Foundernek |
| Futtatás | saját munkamenet, engedélyezett render-paranccsal | a render-parancs kézzel, a START-ból | — |

**Nyelvek.** A Node marad az alap: a hordozható Node a repó mellett van, függőség nélkül fut, minden modul tesztje
`node --test`. **Második nyelv most nem kell.** A gépen nincs Python (a `python` a Microsoft Store álneve; a nap egy
Python-patch-kísérlete ezen bukott el), és amire kellhetne (pl. DXF-export), az Node-ban is megírható. A
böngésző nélküli render-tartalékot a gépen lévő headless Chrome/Edge adja; Rust/wasm a Vault Futures szerint a
kockázatos pluginek elszigetelésére való, nem render-tartaléknak. **Automatizált szkriptgenerálás helyett
paraméterezett modulok és sablonok**: ahol mégis generált szkript kell, ugyanazon az ellenőrzőlistán és lint-kapun
megy át.

## 5. Ebben a mappában

- `REPORT.md` — ez a jelentés
- `ESZKOZTERV.md` — a modulok API-ja, fájlszerkezete, tesztjei, a kiemelés sorrendje és kiváltói
- `skills-draft/latvanyterv/SKILL.md`, `skills-draft/villamos-rajz/SKILL.md` — tervezetek, telepítés nélkül
- `vault-cellak/` — 12 javasolt cella a Vault cellaformátumában (a Tower emeli át a `genome/seeds.json`-ba)
- **a működő modulvázlat:** `Planner/projects/varler-planner/tools/rajzmotor/` — `scene.js` (szoba a tervmentésből
  szoba-helyi mm-ben, a `baseline/geom.js`-re építve; jelenet-ellenőrzés; lapok közti tárgy-azonosság) és `lint.js`
  (rajz-lint, a `baseline/labels.js` szövegszélességére építve), `node --test tools/rajzmotor/rajzmotor.test.js`
  (11 teszt, kitalált szobával). A nap valódi lapjain helyben kipróbálva a lint ugyanazt találta, mint a kézi
  áttekintés: a látvány-alaprajz „M 1:100” felirata A4-en mérve 1:52; a látványlapok egy HTML-be fűzve 168
  `id`-ütközést adnak; a 3 műszaki lapon 130, az egyvonalason 201 felirat 2,5 mm alatti (teljes lapszélességre
  nyomtatva); egy felirat lelóg a hangulatlapról.
