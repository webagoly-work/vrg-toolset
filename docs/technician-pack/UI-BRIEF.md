# Technician Pack — UI brief (UI fork)

2026-11-28 · PLAN-TP §7 folytatása · állapot: **tervezet, jóváhagyásra vár** (semmi nincs bekötve)

A Technician Pack Core felületének vizuális irányelve: vékony, fehér vonalak, a hatszög mint központi geometria, funkcionális, visszafogottan futurisztikus megjelenés. A legfontosabb új követelmény: a színvilág nem csak egy szürke és egy kékes változat, hanem a Beállításokban csúszkákkal állítható **alapszín** és **másodlagos szín** a világos/sötét téma mellett.

*The visual direction for the Technician Pack Core: thin white lines, the hexagon as the central geometry, functional and discreetly futuristic. The key new requirement: the colours are not just a grey and a blue-tinted variant. Settings has sliders for a **base colour** and a **secondary colour**, next to the light/dark theme switch.*

---

## 1. A referenciák — mit ad mindegyik

A képek csak inspirációk. A felületet nulláról rajzoljuk; nem töltünk le, nem másolunk és nem követünk le egyetlen grafikát sem (a Vecteezy-tételek fizetős Pro licencűek). Ahol az oldal nem volt olvasható, azt jelöljük.

| # | Referencia | Olvasható volt? | Amit átveszünk |
|---|---|---|---|
| R1 | Medium / Domo UX — *Designing a functional futuristic UI* (Sarah Kay Miller, 2019) | Az oldal 403-at adott; a tartalom keresési összefoglalóból | A felhasználó érezze magát „mesternek”; a sűrűség az unalom és a szorongás között legyen (flow); a funkció előbb jön, mint a látvány; sok grafikonnál az egységesség fontosabb, mint az újdonság. |
| R2 | Reddit r/UI_Design — „live …” UI-elemgyűjtemény | **Nem olvasható** (a Reddit elutasítja a lekérést) | Csak a cím alapján: élő, animált UI-elemek gyűjteménye. Tanulság: az élő elemek csak állapotot jelezhetnek, díszként nem futhatnak. |
| R3 | Vecteezy 9873412 — szélesvásznú üzleti HUD panel (Nakhorn Yuangkratoke) | Csak cím, leírás, címkék; a képet nem láttuk | Szélesvásznú elrendezés: középen fő tartalom, körülötte statisztika- és infografika-kiolvasók. → a Dashboard elrendezése. |
| R4 | Vecteezy 43179383 — VR HUD vezérlőpult, célkereszt, parancsközpont (Azat Valeev) | Csak cím, leírás, címkék | Központi „célpont” és körülötte gyűrűben a kiolvasók. → a méhsejt-kezdőlap: középen az Állomás, körülötte a modulok. |
| R5 | Vecteezy 44246402 — domború négyzetháló, vonal és pont mintával | Csak cím, leírás, címkék | Halvány rács- és pontmező háttérként. A domború torzítást **nem** vesszük át: a mi rácsunk sík, mert a torzítás rontja az olvashatóságot. |
| R6 | Vecteezy 44246391 — vörös vonalak és részecskék sötét háttéren | Cím, leírás; a leírásból: sötét háttér, vörös vonalak | A „Vörös riasztás” előbeállítás ötlete. A részecskéket **nem** vesszük át (zaj a szöveg alatt). |
| R7 | Vecteezy 9873422 — az R3 párja ugyanattól a szerzőtől | Csak cím, leírás, címkék | Ugyanaz, mint az R3; megerősíti, hogy a panel- és kiolvasórendszer egy közös keretre épül. |
| R8 | blink.new — NeuroFlow OS | Csak a szöveg; a képernyőképet nem láttuk | Testreszabható HUD panelek, élő adatfolyam. Óvatosság: a „hipnotikus” atmoszférikus animáció ellentétes a mi mozgáskorlátainkkal (§2). |
| R9 | Bussolini — Sci-Fi kits | Rövid leírás olvasható | Két változat egy szerkezetből; riasztások, fenyegetéstérkép, adatvizualizáció; újrahasznosítható rétegstílusok. → pontosan a token-alapú megoldásunk: egy szerkezet, sok szín. |
| R10 | Behance 49558511 — SCI-FI GAME UI | **Nem olvasható** (403); a keresés sem találta | Nincs adat. Ha a felhasználó képernyőképet küld, kiegészítjük. |

*The images are inspiration only. The UI is drawn from scratch; no artwork is downloaded, copied or traced (the Vecteezy items are paid Pro assets). R1: page returned 403, content taken from a search summary: make users feel capable, balance boredom and anxiety (flow), function first, consistency beats novelty across many charts. R2 Reddit could not be read; from the title only: a set of live UI elements, so live elements may show state but never run as decoration. R3/R7 (titles and tags only): widescreen panel with a main area and statistic readouts around it, so this becomes the Dashboard layout. R4: a central target with a ring of readouts, so this becomes the honeycomb home with the Station in the centre. R5: a faint grid and dot field, kept flat (no convex warp). R6: red lines on dark, the seed of the "Red alert" preset; particles rejected. R8 (text only): user-arrangeable HUD panels and live streams; its "hypnotic" motion is what our motion limits forbid. R9: two variants from one structure, alerts, threat map, reusable layer styles: our token approach. R10 Behance could not be read (403) and search found nothing; to be filled in if the user sends a screenshot.*

---

## 2. Tervezési szabályok

**Vonalak.** 1 px hajszálvonal az alap (CSS px). 1,5 px a kijelölt / aktív elem körvonala. 2 px csak a fókuszgyűrű. A vonalak a téma szövegszínéből jönnek, átlátszósággal: dekor 6–12 %, keret 20–30 %, információt hordozó vonal (vezérlő határa, állapotkörvonal) legalább 3:1 kontraszttal. Nincs vetett árnyék, nincs lekerekített sarok; a paneleken két levágott sarok és sarokjelek (Mélyvíz M5).

**Rács.** 4 px alapegység, 8 px ritmus. A háttérrács 24 px-es, legfeljebb 4 % átlátszóságú vonal- vagy pontmező; szöveg alatt soha nem erősebb ennél. Sík, nem torzított.

**Hatszög.** Csak a navigáció és az állapot szintjén: a méhsejt-kezdőlap cellái, az állapotjelvények és a létraoszlop (failure ladder). Lapos tetejű (flat-top) hatszög, hogy oszlopba rakva közös vízszintes élen illeszkedjenek. A munkafelületek (kétpaneles fájlkezelő, parancstábla, terminál) téglalap alakúak és sűrűek maradnak. Hatszögben soha nincs folyó szöveg.

**Sűrűség.** Két fokozat a kit `density.css` alapján (kényelmes / tömör). A munkanézetek alapból tömörek: táblasor 28 px, panelfejléc 32 px. A kezdőlap levegős. A flow-elv (R1): egy képernyőn egy fő feladat, a mellékadat kiolvasóként a szélen.

**Mozgás.** Átmenet legfeljebb 200 ms, ease-out. Tétlen állapotban semmi nem mozog. Folyamatos mozgás csak a „fut” állapotban: egy lassú, szaggatott él 1,2 s-os ciklussal. Nincs részecske, nincs pásztázó csík, nincs vibrálás, nincs elmosás szöveg mögött. A `prefers-reduced-motion` és a Beállítások „Mozgás csökkentése” kapcsolója minden folyamatos mozgást kikapcsol; az állapot akkor is olvasható marad (felirat + jel).

**Tipográfia.** A kit betűi, helyben (latin-ext, ékezetek): Barlow Condensed SemiBold a címekhez és a nagybetűs, ritkított címkékhez; Inter a szövegtörzshöz; JetBrains Mono a kiolvasókhoz, parancsokhoz, útvonalakhoz, hash-ekhez, táblázatos számjegyekkel. Legkisebb törzsszöveg 12 px, legkisebb nagybetűs címke 11 px.

**Hozzáférhetőség.** Szöveg legalább 4,5:1 (WCAG AA), nagy szöveg 3:1, információt hordozó vonal és vezérlőhatár 3:1 (WCAG 1.4.11). A kontrasztőr (§3) ezt a színcsúszkák minden állásában biztosítja. Állapot soha nem csak színnel: mindig felirat és jel (alak) is. Fókusz mindig látható. Kattintási felület legalább 32 × 32 px. Minden modul elérhető billentyűzetről (1–8, nyilak a szomszédos hatszögek között).

*Lines: 1 px hairline base, 1.5 px for selected/active outlines, 2 px only for the focus ring; derived from the theme text colour with opacity (decor 6–12 %, frames 20–30 %, information-carrying lines at least 3:1). No drop shadows, no rounded corners; panels get two cut corners and corner ticks (Mélyvíz M5). Grid: 4 px unit, 8 px rhythm, a flat 24 px background grid or dot field at no more than 4 % opacity. Hexagons at navigation and status level only (honeycomb cells, status badges, the ladder column), flat-top so they stack on shared horizontal edges; work surfaces stay rectangular and dense; never running text inside a hex. Density: the kit's two steps, work views compact (28 px rows, 32 px panel headers), home screen airy; one main task per screen (flow). Motion: at most 200 ms ease-out, nothing moves when idle, continuous motion only for "running" (one slow dashed edge, 1.2 s); no particles, scanlines, flicker or blur behind text; reduced motion (OS setting or the Settings switch) stops all of it and the state stays readable. Type: the kit's local fonts: Barlow Condensed for titles and tracked caps labels, Inter for body, JetBrains Mono with tabular figures for readouts, commands, paths and hashes; minimum 12 px body, 11 px caps labels. Accessibility: AA text, 3:1 for non-text information, enforced by the contrast guard at every slider position; state never by colour alone; visible focus; 32 px minimum targets; full keyboard access.*

---

## 3. A színrendszer

### 3.1 Bemenetek

| Bemenet | Tartomány | Jelentés |
|---|---|---|
| `theme` | `dark` / `light` | alapterep (sötét mező vagy papír) |
| `base.h` | 0–360° | alapszín árnyalata: vonalak, szöveg tónusa, kijelölés, fókusz („te és a műszer”, kit `accent`) |
| `base.s` | 0–100 | alapszín telítettsége (0 = tiszta szürkeárnyalat) |
| `base.l` | 0–100 | alapszín világossága |
| `secondary.h/s/l` | mint fent | másodlagos szín: a rendszer dolgozik (fut, folyamat, friss), kit `activity` |
| `intensity` | 0–150 % | főszabályzó: a két szín telítettségét és a felületek tónusát együtt szorozza |
| `line.opacity` | 6–50 % | a hajszálvonalak alapátlátszósága |
| `glow` | 0–8 px | a „bekapcsolt” elemek ragyogása (0 = nincs) |
| `motion` | `full` / `reduced` | mozgás |
| `density` | `comfortable` / `compact` | sűrűség |

A két szerep sosem cserél helyet (Mélyvíz M1): az alapszín jelöli a kijelölést és a fókuszt, a másodlagos a futást.

*Inputs: theme (dark/light); base colour h/s/l for lines, text tone, selection and focus (the kit's `accent`, "you and the instrument"); secondary colour h/s/l for "the system is working" (the kit's `activity`); a master intensity (0–150 %) that scales both colours' saturation and the surface tint together; line opacity (6–50 %); glow (0–8 px); motion; density. The two roles never swap (Mélyvíz M1).*

### 3.2 Számítás

1. A csúszkák HSL-szerű értékeit (0–100) **OKLCH**-ba képezzük: `L` a világosságból, `C = s/100 × 0,20 × intensity`, `H` az árnyalatból. Az OKLCH azért kell, mert benne az azonos `L` azonos érzékelt világosság minden árnyalaton, így egy sárga és egy kék alapszín ugyanolyan olvasható.
2. Ebből származtatjuk a kit szerepeit: `--vk-accent` (+ hover), `--vk-focus`, `--vk-line`, `--vk-line-strong`, `--vk-border-control`, `--vk-text`, `--vk-text-muted`, `--vk-surface-1…3`, `--vk-bg`, `--vk-bg-sunken` (a felületek az alapárnyalat felé hajlanak, nagyon alacsony, legfeljebb 0,02-es krómával), `--vk-activity` a másodlagosból, `--vk-glow` a `glow`-ból.
3. A számítást egy kis JS (`tp-theme.js`) végzi, és **kész sRGB hex** értékeket ír a `:root` stílusába. A CSS `oklch()`-ra és a relatív színszintaxisra nem támaszkodunk, mert a célgépeken régebbi Edge/WebView is lehet. A `tokens/theme-technician.css` statikus tartalékértékeket hordoz, így JS nélkül is van olvasható (alapértelmezett „Kék”) téma.
4. **Kontrasztőr.** Minden szövegszín- és információsvonal-párra kiszámoljuk a WCAG relatív fényerő szerinti arányt a tényleges háttéren (`surface-1…3`, `bg`). Ha egy pár a küszöb alatt van (szöveg 4,5:1, halvány szöveg 4,5:1 a `surface-3`-on, vonal és vezérlőhatár 3:1), az `L`-t felezéses kereséssel addig toljuk (sötét témán fel, világoson le), amíg a küszöböt eléri. A színezet és a króma marad, csak a világosság változik. A Beállítások ilyenkor egy kis „igazítva” jelet mutat a csúszka mellett.
5. **Állapotszínek** (`ok`, `warn`, `crit`, `info`) rögzített árnyalatúak, nem követik a csúszkákat, csak a kontrasztőr igazítja a világosságukat. Ha az alap- vagy a másodlagos szín árnyalata 25°-nál közelebb kerül egy állapotszínhez (pl. vörös alap és `crit`), az állapotjel alakja és felirata viszi a jelentést, és az állapotszín egy fokkal telítettebb lesz. Ezt az előnézet figyelmeztetéssel jelzi.

*Computation: slider values (0–100) map to OKLCH (L from lightness, C = s/100 × 0.20 × intensity, H from hue), because equal OKLCH lightness reads equally light on every hue. From it come the kit roles: accent (+hover), focus, line, line-strong, border-control, text, text-muted, surfaces and background (tinted towards the base hue at chroma ≤ 0.02), activity from the secondary, glow from the glow slider. A small `tp-theme.js` does the maths and writes resolved sRGB hex values into `:root`; no reliance on CSS `oklch()` or relative colour syntax, since older Edge/WebView may be present. `tokens/theme-technician.css` carries static fallbacks (the default "Kék"), so the page stays legible without JS. Contrast guard: every text and information-line pair is measured against its real backgrounds with the WCAG formula; below the threshold (text 4.5:1, line and control border 3:1) lightness is binary-searched (up on dark, down on light) until it passes; hue and chroma stay; Settings shows an "adjusted" mark. Status colours (ok, warn, crit, info) keep fixed hues and only get lightness-guarded; when a base or secondary hue comes within 25° of one (red base vs crit), shape and label carry the meaning, the status colour gets one step more chroma, and the preview warns.*

### 3.3 Előbeállítások

| Előbeállítás | Alap (h / s / l) | Másodlagos (h / s / l) | Megjegyzés |
|---|---|---|---|
| **Szürkeárnyalat** | 0 / 0 / 92 | 0 / 0 / 70 | tiszta fehér vonalak; a futást csak alak és mozgás jelzi |
| **Kék** (alapértelmezett) | 220 / 45 / 85 | 40 / 55 / 72 | a jelenlegi kit „jég + meleg” párosa |
| **Borostyán** | 75 / 70 / 78 | 200 / 40 / 78 | a ServiceKit indító narancsa (`#f2a93b`) felől |
| **Vörös riasztás** | 25 / 60 / 70 | 0 / 0 / 85 | R6 nyomán; a `crit` alak + felirat szerint (§3.2/5) |
| **Zöld fázis** | 145 / 45 / 80 | 75 / 55 / 75 | klasszikus terminálérzet |
| **Mélyvíz** | 205 / 50 / 82 | 50 / 60 / 74 | a `shared/melyviz.css` színeihez illesztve |
| **Saját** | — | — | bármely csúszka elmozdítása ide vált; a név megadható |

Minden előbeállítás sötét és világos témán is működik; a világos téma ugyanazokból a bemenetekből számol, csak a felület és a szöveg cserél szerepet.

*Presets: Greyscale (pure white lines; running shown by shape and motion only), Kék/Blue (default, the kit's ice + warm pair), Borostyán/Amber (from the ServiceKit launcher orange), Vörös riasztás/Red alert (from R6; crit carried by shape and label), Zöld fázis/Green phase (terminal feel), Mélyvíz (matched to `shared/melyviz.css`), and Saját/Custom, which any slider move switches to and which can be named. Every preset works on both themes; light computes from the same inputs.*

### 3.4 A Beállítások panel

```
┌─ BEÁLLÍTÁSOK · MEGJELENÉS ──────────────────────────────────────────────┐
│ Téma        [ Sötét | Világos ]          Előbeállítás [ Kék ▾ ] [Mentés] │
│                                                                          │
│ ALAPSZÍN                         │  ÉLŐ ELŐNÉZET                         │
│  Árnyalat      ◄──────●──────►   │   ⬡ ⬡ ⬡   kis méhsejt (3 állapot)    │
│  Telítettség   ◄───●─────────►   │   ┌─ panel ┐  kiolvasó 12.4 V        │
│  Világosság    ◄────────●────► ✓ │   │ terminál sor · hiba · ok │       │
│ MÁSODLAGOS SZÍN                  │   └────────┘  [gomb] [fókusz]        │
│  Árnyalat / Telítettség / Világ. │   Kontraszt: szöveg 11.2 · halvány    │
│ ÁLTALÁNOS                        │   5.1 · vonal 3.4 · vezérlő 3.9  ✓    │
│  Intenzitás · Vonalátlátszóság   │                                       │
│  Ragyogás · Mozgás · Sűrűség     │  [Visszaállítás] [Export] [Import]    │
└──────────────────────────────────────────────────────────────────────────┘
```

Bal oldalon a csúszkák (a kit `slider` komponense, mellettük számmező a pontos értékhez), jobb oldalon az élő előnézet: kis méhsejt három állapotban, egy keretezett panel kiolvasóval, egy terminálsor ok/hiba színnel, gomb és fókuszgyűrű, alatta a mért kontrasztarányok. A változás azonnal az egész felületre hat (nincs „Alkalmaz” gomb); a „Visszaállítás” az utoljára mentett állapotra áll vissza.

*Settings panel: sliders on the left (the kit's `slider`, each with a number field), a live preview on the right (a small honeycomb in three states, a framed panel with a readout, a terminal line with ok/error colours, a button and a focus ring) and the measured contrast ratios beneath. Changes apply to the whole UI at once (no Apply button); Reset returns to the last saved state; Export / Import move the theme as a file.*

### 3.5 Tárolás

A téma egy fájl a `state/` mappában: `state/tp-theme.json`.

```json
{ "format": "vrg-tp-theme", "version": 1,
  "preset": "kek", "name": null, "theme": "dark",
  "base": { "h": 220, "s": 45, "l": 85 },
  "secondary": { "h": 40, "s": 55, "l": 72 },
  "intensity": 100, "line": { "opacity": 24 }, "glow": 3,
  "motion": "full", "density": "compact",
  "custom": [] }
```

- Mentés a PS szerveren át (`POST /api/theme`), mint a Core többi állapotfájlja; ismeretlen mezők megmaradnak, újabb `version` csak olvasható (PLAN-TP §5, P2/P3). A `custom` tömb a felhasználó elnevezett saját beállításait tartja.
- **A `localStorage` nem használható:** `file://`-ból megnyitva a böngészők vagy minden helyi fájlnak közös tárolót adnak, vagy egyáltalán nem tárolnak, és pendrive-ról másik gépen nincs meg. Ezért a fájl az igazság.
- Szerver nélkül (degrade-lépcső: `file://`) a felület a beágyazott alapértelmezést, vagy a mellette fekvő `tp-theme.json`-t használja, ha be tudja olvasni; a változtatás akkor csak az Exporttal (fájlletöltés) menthető, és a felület ezt ki is írja.

*Storage: one file, `state/tp-theme.json` with `{format:'vrg-tp-theme', version:1}`, saved through the PS server (`POST /api/theme`) like the Core's other state files; unknown fields are kept and a newer version is read-only (PLAN-TP §5). `localStorage` is not usable: from `file://` browsers either share one store across all local files or keep nothing, and it does not travel with the stick. Without the server the page uses the embedded default or a readable `tp-theme.json` beside it, and changes can only be kept through Export, which the page says.*

---

## 4. Modultérkép — méhsejt-kezdőlap

```
              ⬡ Parancs          ⬡ Monitor
     ⬡ Parancstár     ⬡ ÁLLOMÁS      ⬡ Telepítés
              ⬡ Fájlok           ⬡ Figyelő
                                          ⬡ Beállítások
```

| Cella | Modul (PLAN-TP §4) | Billentyű |
|---|---|---|
| Állomás (közép) | Vezérlő + megfigyelő dashboard | 1 |
| Parancs | Központi parancsmodul, akciósín + napló | 2 |
| Monitor | Folyamat- és háttérfeladat-figyelő | 3 |
| Telepítés | Telepítőpanel, csomagonkénti létra | 4 |
| Fájlok | Kétpaneles fájlkezelő | 5 |
| Parancstár | Parancs- és protokolltábla (snippet-készletek) | 6 |
| Figyelő | Folyamat- és hibafigyelő (később) | 7 |
| Beállítások (kívül, kisebb) | Megjelenés, adatok, rólunk | 8 |

**Cellaállapotok** (mindegyik körvonal + kitöltés + jel + felirat):

| Állapot | Megjelenés |
|---|---|
| tétlen | 1 px körvonal (`line-strong`), üres kitöltés |
| kijelölt / fókusz | 1,5 px alapszínű körvonal, halvány alapszínű kitöltés, fókuszgyűrű |
| fut | másodlagos színű él, lassú szaggatott mozgás; a kerület kitöltése mutatja a haladást; mellette a futó feladatok száma |
| figyelmeztetés | `warn` körvonal, háromszög jel, rövid ok a cella alatt |
| blokkolt | `crit` szaggatott körvonal, lakat jel, a failure ladder szintje (pl. „L5 · AppLocker”) |
| nem elérhető ezen a szinten | halvány pontozott körvonal, a buboréksúgó megmondja, miért (pl. „szerver nélkül nem fut”) |
| tervezett | `idea` pontozott körvonal, „később” felirat (a Figyelő első változatban) |

A hatszögek között a szomszéd szerint lehet nyilakkal lépni; Enter megnyitja a modult, Esc vissza a kezdőlapra. Kis képernyőn (< 720 px) a méhsejt egy kéthasábos hatszögoszlopra törik.

*Honeycomb home: Station (the dashboard) in the centre, six modules around it (Command, Monitor, Deploy, Files, Snippets, Watcher), Settings as a smaller cell outside the ring; keys 1–8. Cell states, each shown by outline, fill, glyph and label: idle (1 px line-strong), selected/focus (1.5 px base colour, soft fill, focus ring), running (secondary-colour edge with the slow dash, perimeter fill as progress, count of running tasks), warning (warn outline, triangle, short reason), blocked (crit dashed outline, lock, the failure-ladder level such as "L5 · AppLocker"), unavailable at this level (faint dotted outline, tooltip says why), planned (idea dotted outline, "later"; the Watcher in v1). Arrow keys move between neighbouring cells, Enter opens, Esc returns home; below 720 px the honeycomb folds into a two-column hex column.*

---

## 5. Komponensek

| Komponens | Egysoros specifikáció |
|---|---|
| **Hatszög-navigációs cella** | Lapos tetejű SVG hatszög (120 px széles a kezdőlapon, 28 px állapotjelvényként), 1 px körvonal, középen ikon + Barlow címke alatta, a §4 állapotai `data-state` attribútumból; a kit `.vk-micro-hex` / `.vk-graph__hex` alapján. |
| **Panelkeret sarokjelekkel** | Téglalap, 1 px `line-strong` keret, két levágott sarok (6 px), a négy sarokban 6 px-es sarokjel alapszínnel, fejléc nagybetűs ritkított címkével és jobb oldali státuszjelvénnyel; a kit `panel`-jére épül. |
| **Adatkiolvasó** | Címke (11 px nagybetűs, `text-muted`) + érték (JetBrains Mono, táblázatos számjegy) + mértékegység + opcionális apró trendvonal; állapot esetén bal oldali 2 px-es színsáv és jel; a kit `readout`-ja. |
| **Létraoszlop (rung ladder)** | Függőleges, közös élen illeszkedő hatszögoszlop L0–L8 (PLAN-TP §3), minden fok állapota (ok / itt tartunk / blokkolt / nem próbált) és mellette egy sor indok; csomagonként a Telepítésben, gépenként a Scout jelentésben. |
| **Terminálpanel** | Süllyesztett mélyedés (`bg-sunken`), JetBrains Mono 12,5 px, sorok `term-*` színekkel, felül parancs + kilépési kód + idő, másolás és „újrafuttatás” gomb, legfeljebb 5 000 sor görgethető pufferrel; a kit `terminal`-ja. |
| **Kétpaneles fájllista** | Két egyforma tábla (név, méret, dátum, hash állapot) aktív panellel jelölve, közöttük a műveletsor (másol, mozgat, hash, összevet), alul a várakozási sor és a napló; Total Commander billentyűk (Tab, F5, F6, F8); a kit `filemanager`-e. |
| **Snippet-kártya** | Cím + kockázati címke (olvas / módosít) + a parancs monóban a `{IP} {HOST}` változók kiemelésével + „Másol” és „Futtat” gomb; láncolt receptnél (1. opció / reset / 2. opció) a lépések számozott sorban. |

*Components: hex nav cell (flat-top SVG hex, 120 px on home, 28 px as a status badge, 1 px outline, icon and Barlow label, states from `data-state`, built on the kit's `.vk-micro-hex` / `.vk-graph__hex`); panel frame with corner ticks (1 px line-strong, two 6 px cut corners, 6 px base-colour ticks, caps header with a status badge, on the kit's `panel`); data readout (caps label, mono tabular value, unit, optional sparkline, 2 px status bar plus glyph, the kit's `readout`); rung ladder (vertical stacked hex column L0–L8 with per-rung state and a one-line reason, per package in Deploy and per machine in the Scout report); terminal pane (sunken well, mono 12.5 px, `term-*` colours, command + exit code + time header, copy and re-run, 5 000-line buffer, the kit's `terminal`); two-pane file list (two tables with an active pane, an operations bar, queue and journal beneath, Total Commander keys, the kit's `filemanager`); snippet card (title, read/change risk label, mono command with `{IP} {HOST}` variables highlighted, Copy and Run, numbered steps for chained recipes).*

---

## 6. Mit veszünk át a `shared/vrg-ui-kit`-ből

- **Tokenek:** a `tokens/base.css` összes `--vk-*` szerepe változatlan néven. A fork **egy új témafájl**, `tokens/theme-technician.css` (`data-vk-theme="technician"`), plus a `tp-theme.js`, ami futásidőben felülírja a színszerepeket. A komponensek nem tudják, hogy csúszkás téma alatt futnak; ez fork, nem második UI-kit.
- **Származtatott színek:** a kit `color-mix()` alapú `*-soft`, `hover-bg`, `select-bg` tokenjei maguktól követik az új `accent` / `activity` értékeket.
- **Állapotszótár:** `--vk-st-*`, `--vk-lamp-*` aliasok változatlanul; ezekre képezzük a §4 cellaállapotait.
- **Sűrűség és betűk:** `tokens/density.css`, `fonts/` (Inter, Barlow Condensed, JetBrains Mono, latin-ext).
- **Komponensek:** `panel`, `readout`, `terminal`, `filemanager`, `slider`, `toggle`, `progress`, `statusbar`, `toast`, `table`, `kbd`, `micro` (hatszögjelvény, célkereszt, pontmező) és a `graph` hatszöggeometriája. Új komponens csak kettő: a hatszög-navigációs cella (méhsejt-elrendezéssel) és a létraoszlop; ezek visszakerülhetnek a kitbe.
- **Mélyvíz:** a stílusszabályokat (M1 két hőmérséklet, M5 hajszálvonal, levágott sarkok, árnyék nélkül, M6 monó számok) átvesszük; a `--mv-*` változókat nem használjuk közvetlenül, csak a „Mélyvíz” előbeállítás illeszkedik a színeihez.
- **ServiceKit indító (`ServiceKit/launcher/style.css`):** szándékosan CSS-változók és grid nélkül készült, hogy IE11-en (Windows 7) is fusson. Ezt **nem** írjuk át: ez marad a degrade-lépcső tartalék felülete. Csak a narancsa (`#f2a93b`) lesz a „Borostyán” előbeállítás kiindulópontja.

*Reuse: every `--vk-*` role from `tokens/base.css` under the same name; the fork is one new theme file, `tokens/theme-technician.css` (`data-vk-theme="technician"`), plus `tp-theme.js`, which overwrites the colour roles at run time, so components do not know a slider theme is active (a fork, not a second kit). The kit's `color-mix()` soft/hover/select tokens follow the new accent and activity by themselves; the `--vk-st-*` and `--vk-lamp-*` aliases carry the cell states; density.css and the local fonts are reused. Components reused: panel, readout, terminal, filemanager, slider, toggle, progress, statusbar, toast, table, kbd, micro (hex badge, crosshair, dot field) and the graph hex geometry; only two are new (hex nav cell with honeycomb layout, rung ladder) and may go back into the kit. From Mélyvíz the rules (M1, M5, M6), not the `--mv-*` variables; only the "Mélyvíz" preset matches its colours. The ServiceKit launcher's style.css is deliberately variable-free for IE11 on Windows 7 and stays as it is as the degrade-ladder fallback; only its orange seeds the "Borostyán" preset.*

---

## 7. Következő lépés

Egy **design-system artifact** (egyetlen HTML oldal, privát), jóváhagyásra, bekötés előtt:

1. a méhsejt-kezdőlap minden cellaállapottal;
2. a hét komponens sötét és világos témán;
3. a működő Beállítások panel: csúszkák, előbeállítások, élő előnézet, mért kontrasztarányok, Export/Import;
4. egy példa munkanézet (Telepítés létraoszloppal + terminál), hogy a sűrűség is látsszon.

A jóváhagyás után következik a `theme-technician.css` + `tp-theme.js` a kitben, majd a ServiceKit dashboard átállítása a méhsejt-kezdőlapra. A nyitott kérdések az artifactban kattintható űrlapként jönnek (★ = javasolt):

- UI-Q1 Hatszög tájolás: ★A lapos tetejű · B csúcsos tetejű
- UI-Q2 Háttér: ★A halvány pontmező · B vonalrács · C üres
- UI-Q3 Alapértelmezett előbeállítás: ★A Kék · B Szürkeárnyalat · C Borostyán
- UI-Q4 Ragyogás alapból: ★A gyenge (3 px) · B nincs

*Next step: a private design-system artifact for approval before anything is wired: the honeycomb with every cell state, the seven components on both themes, the working Settings panel (sliders, presets, live preview, measured contrast, Export/Import) and one example work view (Deploy with the ladder and a terminal) to show density. After approval: `theme-technician.css` + `tp-theme.js` in the kit, then the ServiceKit dashboard moves to the honeycomb home. Open questions come as a clickable form in the artifact (★ = recommended): UI-Q1 hex orientation (★flat-top / pointy-top), UI-Q2 background (★dot field / line grid / none), UI-Q3 default preset (★Kék / Greyscale / Amber), UI-Q4 default glow (★soft 3 px / none).*

---

## 8. Válaszok (2026-11-29)

- **UI-Q1 A**: lapos tetejű hatszög (kezdőlap és létraoszlop is).
- **UI-Q2 nem válaszolt** → ★A halvány pontmező, amíg másképp nem kérsz.
- **UI-Q3 B**: az első indítás előbeállítása a **Szürkeárnyalat** (`szurke`): alap h 0 · s 0 · l 92, másodlagos h 0 · s 0 · l 70, intenzitás 100. A beküldött téma pontosan ez, módosítás nélkül.
- **UI-Q4 A**: gyenge ragyogás (3 px) alapból.
- A design-system oldal ezzel **jóváhagyva**; következik a `theme-technician.css` + `tp-theme.js` a kitben, majd a ServiceKit dashboard méhsejt-kezdőlapja.

*Answers 2026-11-29: UI-Q1 A flat-top; UI-Q2 unanswered → taken as ★A dot field; UI-Q3 B the Greyscale preset is the first-run default (base 0/0/92, secondary 0/0/70, intensity 100, sent unchanged); UI-Q4 A soft 3 px glow. The design-system page is approved; next come theme-technician.css + tp-theme.js in the kit, then the ServiceKit dashboard's honeycomb home.*
