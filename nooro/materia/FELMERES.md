# Materia: felmérés (M0)

Dev Night 2026-12-18, Materia devline, M0 fázis (a munka 2026-12-19 éjjel indult). Ez a felmérés, még semmi sincs megépítve. A
kérdés: a Data Vault mely matematikai modelljei kapjanak Nooróban anyagszerű, élő formát, és melyikkel kezdjünk.

## 1. Amit átnéztem

- **A Vault** (`tools/vault.js search`, csak olvasva) a `model`, `simulation`, `automat`, `equation` és `physics` szavakra,
  és ezen felül: `relief`, `konnektom`, `ferro`, `vortex`, `fluid`, `wave`, `noise`, `living`, `field`, `sim`, `lab`.
- **Ferrit kitje:** `plugins/ferrocella-kit/ferrocella.js` (51 függvény, egy fájl, import nélkül) és a képletek forrása,
  `docs/research/2026-12-18_ferrocella/README.md`.
- **A Nooro land oldal:** `nooro/land/` a mainen. 512 × 512-es Werner-dűne CA tóruszon, WebGL2 ping-pong RGBA32I
  textúrákkal. Az egész egy UMD modul (`rules.js`), ugyanaz fut GPU-n és CPU-n, a `build.js` másolja be az oldalba.
- **A nem-euklideszi terv:** `NON-EUCLIDEAN-TERRAIN.md` és a `land/` a `claude/jovial-pascal-180444` ágon, P1
  451e32ce. Csak olvastam.
- **A kutatási jegyzetek:** `docs/research/2026-12-09_cellular-automata.md` és `2026-10-23_flip-fluid-simulation.md`.
- **A meglévő oldalak:** `Archive/files/orvenylabor-gpe.html`, `docs/research/flip-spike/`,
  `docs/research/konnektom-labor/`, `Map/lib/relief.js` + `sun.js` és `tools/living/core.js`.

## 2. A modellek (mit találtam, és mi van kész belőlük)

| # | Modell | Vault-cella | Egyenlet / szabály | Kész kód | GPU-ra |
|---|---|---|---|---|---|
| 1 | Swift–Hohenberg | `pv.content.ferrocella` → `dv.ferrocella.swift-hohenberg` | ∂u/∂t = εu − (q0² + ∇²)²u + g u² − u³ | Ferrit: `swiftHohenbergStep` (FFT, félimplicit), `hexSeed`, tesztelt | lokális 13-pontos sablonnal (explicit, kis Δt), jól megy |
| 2 | Rosensweig-tüskék | `dv.ferrocella.rosensweig-spikes` | k_c = √(Δρg/σ), λ_c = 2π/k_c, B_c küszöb | Ferrit: `rosensweig`, `findPeaks` | analitikus. Az SH-mező amplitúdóját kapuzza, ahol \|B\| > B_c |
| 3 | Laplace-tér (mágnes) | `dv.ferrocella.laplace-field` | ∇·(μ∇φ) = −ρ, SOR | Ferrit: `solvePoisson`, `fieldFromPotential`, `directionMap` | Jacobi / piros-fekete SOR, lokális |
| 4 | Meissner, örvények, hiszterézis | `dv.ferrocella.meissner-shield`, `vortex-hysteresis` | H > H_c1 → behatolás, rögzítés | Ferrit: `shielding`, `vortexStep` | olcsó, skalár |
| 5 | GPE kondenzátum-örvények | `page.orvenylabor-gpe` | iħ∂ψ/∂t = [−½∇² + V + g\|ψ\|²]ψ | archív oldal: split-step Fourier, képzetes idejű alapállapot, keverő lézer | FFT nélkül: explicit RK / leapfrog lokális Laplace-szal |
| 6 | FLIP folyadék | `page.flip-spike`, `research.2026-10-23-flip-fluid-simulation` | részecske → rács, nyomás-Jacobi, rács → részecske, FLIP/PIC keverés | `docs/research/flip-spike/` (CPU, 2D) | a rács része lokális, a részecske→rács szórás WebGL2-ben körülményes (pontsprite + összeadó keverés); WebGPU-n atomikkal megy |
| 7 | Sejtautomaták | `research.2026-12-09-cellular-automata` | Lenia / Flow-Lenia, Gray–Scott, erdőtűz, Werner (a land maga) | a land Werner-CA-ja (GPU = CPU); a többi csak a kutatásban szerepel | mind lokális, a legjobban illeszkedik |
| 8 | Ciklikus, energiakapus CA | `vrg.mod.tools-living-core` | ciklikus CA (Greenberg–Hastings-féle), energiakapu | `tools/living/core.js` (UMD) | lokális |
| 9 | Többségi / kromatikus automata | `dv.ferrocella.majority-automaton`, `chromatic-automaton` | többség, ciklikus színlépés hatszögtartományon | Ferrit: `majorityStep`, `chromaticStep`, `threeColour` | gráfon, szomszédtáblával |
| 10 | FlyWire konnektom | `pv.content.konnektom`, `page.konnektom-labor` | 139 248 neuron, sejttípus-modell; az „üres háló” szövegből nő | `docs/research/konnektom-labor/` (WebGL pontok + vonalak) | gráf; a növesztés térkolonizációs / DLA szabály |
| 11 | Térkép-dombormű | `dv.terkep-relief`, `vrg.mod.map-lib-relief` | gradiens, lejtő, kitettség, árnyékolás, szintvonal, a terep saját árnyéka a nap állásából | `Map/lib/relief.js` + `sun.js` | árnyékolás és lejtő shaderben, szintvonal CPU-n |
| 12 | Newton-medencék, holomorfság | `dv.ferrocella.holomorphy` | z ↦ z − f/f′ | Ferrit: `newtonBasin`, `holomorphy` | pixelenként független |

A Ginzburg–Landau és a Yang–Mills-rács (Ferrit 1.6, 1.7), az RLS-megfigyelő (idősor) és a kapszula
(formátum) nem térbeli formák, vagy nincs hozzájuk kód. Ezeket kihagytam.

## 3. Ami a technikát már most eldönti (M1 előtt)

- **A land mintája jó minta.** UMD szabálymodul, ugyanaz fut CPU-n (Node, tesztek) és GPU-n (shader); a
  paritást a teszt méri. A Materia minden formája ezt követi: `<forma>/rules.js` és CPU-referencia, a GPU-kód
  ugyanabban a modulban, a teszt pedig a két oldal egyezését nézi (lebegőpontnál tűréssel).
- **Az FFT-s lépések (SH, GPE) csak tóruszon működnek.** A nem-euklideszi tereppel csak a lokális sablon
  illeszthető össze, mert az a szomszédtáblán át olvas. Ezért minden formának lesz egy lokális,
  szomszédtáblás lépése. Ahol van FFT-s referencia (Ferrit SH), az csak tóruszon fut, összehasonlító
  ellenőrzésként.
- **A szomszédtábla már adott** (P1, 451e32ce): cellánként négy index (+x, −x, +y, −y). Minden lépés
  bijekció, a −x visszavonja a +x-et, a GPU-n egy RGBA32I textúra. A Materia közös rács-interfésze erre a
  formára épül. A Nooro sor kódjához nem nyúlok: a táblát a saját `grid.js`-em építi ugyanebben az
  alakban (tórusz alapból), és leírom, hogyan cserélhető a P1 táblájára.
- **Könyvtár:** a three.js 0.169.0 az npm-ről van rögzítve a `vendor-manifest.json`-ban. A `Vendor/` mappa
  gitignore-olt, ezért egy commitolt oldal csak buildelt, egyfájlos formában hivatkozhat rá (ahogy a
  client-preview). A másik út a land útja: nyers WebGL2, könyvtár nélkül. Ezt az M1 dönti el.
- **Offline:** a land és a GPE-oldal a Google-ről tölti a betűit. A Materia rendszerbetűt használ, CDN nélkül.

## 4. Rangsorolt forma-lista (a Founder választ elsőt)

A pontszámok: **L** = látvány / Nooro-érték, **K** = mennyire kész a kód (van-e tesztelt CPU-referencia),
**G** = GPU-illeszkedés és a szomszédtáblás lépés könnyűsége, **R** = kockázat (a magas szám az alacsony
kockázat). Mindegyik 1–5. Az összeg csak tájékoztat.

| Rang | Forma (Nooro-név) | Modell | Mit alakít | L | K | G | R | Σ | Miért ide |
|---|---|---|---|---|---|---|---|---|---|
| **1** | **Hatszögmezők → Kristályhegység** | Swift–Hohenberg + Rosensweig-küszöb (+ Laplace-mágnes) | **terep** (bazalt-oszlopsíkok; ahol a delej erős, a hatszögek tüskékké nőnek) | 5 | 5 | 4 | 4 | 18 | Ferrit tesztelt CPU-referenciája kész, és a lokális lépés könnyen átvihető GPU-ra. Három modell egy formában. Magasságmező, így közvetlenül terep lesz 3D-ben. |
| 2 | **Örvénytavak** | GPE | **víz** (sűrűség = mélység, fázis = csillogás, örvény = forgó tölcsér) | 5 | 3 | 4 | 3 | 15 | Gyönyörű, a fázisszín egyedi. A kódot az archív oldalból kell kiemelni, és az FFT-t lokális lépésre cserélni. |
| 3 | **Növő erdő** | sejtautomaták: Gray–Scott ligetek + erdőtűz-újranövés (később Lenia-lények) | **növekedés** (növényzet-sűrűség a nedvességre; leég, majd gazdagabban nő vissza) | 4 | 3 | 5 | 5 | 17 | A legkönnyebb, a szomszédtáblára tökéletes. Ébreszti a land `ash` és `moisture` csonkját. |
| 4 | **Alapföld** | Térkép-dombormű + nap-egyenlet | **fény** (árnyékolás, a terep saját árnyéka, szintvonal minden formán) | 3 | 5 | 5 | 5 | 18 | Kevés önálló látvány, de minden 3D nézet erre épül. Javaslom, hogy közös rétegként az M1-ben elkészüljön. |
| 5 | **Delejösvények** | Laplace / Poisson + irány-térkép (LIC) | **terep + fény** (a vasreszelék-minta a homokba rajzolódik; mágneskövek tere) | 4 | 5 | 4 | 4 | 17 | Ferrit-kód kész. Az 1-es forma mágnes-része, ezért mellette olcsó. |
| 6 | **Élő víz** | FLIP | **víz** (folyik a terepen, gátat tör, tavat tölt) | 5 | 3 | 2 | 2 | 12 | A legnagyobb látvány, de a GPU-n ez a legnehezebb (részecske→rács). Csak a TECH-döntés után érdemes. |
| 7 | **Gyökér- és idegháló** | FlyWire konnektom (fokszám-eloszlás, sejttípusok) + térkolonizációs növesztés | **növekedés + fény** (világító gyökérerek, rajtuk impulzusok futnak) | 4 | 2 | 3 | 3 | 12 | Szép, de a FlyWire-adat nagy. Csak a statisztikáját használná, és a szabályt meg kell tervezni. |
| 8 | **Évszak-hullámok** | ciklikus, energiakapus CA (élő konzol) | **fény / szín** (spirálhullámok vonulnak a tájon) | 3 | 4 | 5 | 5 | 17 | Olcsó és élő. Hangulati réteg. |
| 9 | **Színdomének** | többségi / kromatikus automata | **szín** (a króma-homok tartományai összeállnak) | 3 | 4 | 4 | 4 | 15 | A land `chroma` csonkjához illik. |
| 10 | **Lebegő kövek** | Meissner + örvény-rögzítés, hiszterézis | **terep** (kőtömbök lebegnek a delejmező fölött, emlékezettel) | 3 | 4 | 3 | 3 | 13 | Különös, de kevés benne a „terep”. |
| 11 | **Fraktál-partok** | Newton-medencék | **terep** (partvonal) | 2 | 5 | 5 | 4 | 16 | Matematikailag tiszta, de Nooróban gyenge a jelentése. |

**Javaslatom elsőnek: az 1-es, a Hatszögmezők → Kristályhegység.** Indokok:

- tesztelt CPU-referenciája van (Ferrit), így a „GPU = CPU” teszt az első naptól mér;
- magasságmező, tehát egyszerre mutatja meg a 2D alapot és a 3D terepet;
- a lokális lépése próbára teszi a közös szomszédtáblás interfészt;
- a mágnes-részből (Laplace) később olcsón lesz önálló forma (5-ös).

Ha a víz fontosabb, a 2-es Örvénytavak következik. Ha a gyors, biztos siker, akkor a 3-as Növő erdő.

## 5. Ami még nyitott (M1 dönti el)

- three.js (WebGPU-renderer + TSL, WebGL2-tartalékkal) vagy nyers WebGL2 / WebGPU könyvtár nélkül. A
  kutatás forrásokkal a `TECH.md`-be kerül.
- Hogy a three.js buildelt egyfájlos formában kerüljön-e a `nooro/materia/` alá (MIT-fejléccel), vagy a
  `tools/js-libs` alá.
- A közös rácsinterfész (`grid.js`): a szomszédtábla alakja, a lebegőpontos csatornák (RGBA32F) és a
  magasság → terep → fény lánc.
