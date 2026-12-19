# Materia: technológiai döntés (M1)

Dev Night 2026-12-18, Materia devline, M1 fázis (2026-12-19). A kérdés: milyen böngészős 3D- és GPU-technikán
fussanak a formák localhoston és Electron-héjban, offline, Unreal nélkül. A források a végén vannak.

## 1. A lehetőségek (röviden, forrásokkal)

| Technika | Állapot 2026 végén | Mit adna a Materiának | Mi szól ellene most |
|---|---|---|---|
| **WebGPU** (nyers API, WGSL, compute shader) | Chrome/Edge 113 óta alapból Windowson, macOS-en, ChromeOS-en; Firefox 141 Windowson; Safari 26 [1][2]. Nem Baseline: az MDN „korlátozott elérhetőségűnek” jelöli, a lefedettség kb. 86–89 % [3][4] | igazi compute: atomikus műveletek, storage bufferek. A FLIP részecske→rács szórása így egyszerű | **headless Chrome Windowson fekete képet ad a WebGPU-vászonról** (a renderelés fut, a képernyőkép nem) [5]. A tesztjeink és képernyőképeink headlessek |
| **three.js WebGPURenderer + TSL** | WebGPU-n fut, WebGL2-re magától visszaesik; a TSL-ből WGSL vagy GLSL lesz [6][7]. **A kézikönyv r186-nál is kísérletinek nevezi** [6][4] | csomópont-anyagok, új utófeldolgozás, Gaussian splat osztály [8] | a WebGL2-tartalékon a compute emulált és lassú [7]. A saját shaderjeinket TSL-re kellene átírni. Nagy a build (`three.webgpu.js`) |
| **three.js WebGLRenderer + GPUComputationRenderer** | stabil; RGBA float ping-pong változók, a hivatalos GPGPU vízpélda erre épül [9][10] | kész kamera, anyagok, árnyékok | változónként csak egy shader fut képkockánként, így a többmenetes lépésekhez (Laplace kétszer, SOR) körül kell járni [11]. Az egész az egyesével adott neighbour-tábla mellé idegen réteg. Egy commitolt oldalhoz a 0.169-es modul-buildet (kb. 700 KB) is be kellene tenni a repóba, mert a `Vendor/` gitignore-olt |
| **Nyers WebGL2, float ping-pong** (a land útja) | a WebGL2 kb. 96–97 %-os [4][12]; az `EXT_color_buffer_float` Baseline 2021 óta [13] | ugyanaz a minta, mint a land RGBA32I-es CA-ja. A szomszédtábla egy RGBA32I-textúra. A GPU = CPU egyezés mérhető. **Headlessen is renderel és képernyőképet ad** (a land és a Materia verify.js-e ezt használja) | a 3D nézetet magunk írjuk (rács-háló, csúcsponti textúraolvasás, fény). A részecske-szórás körülményes |
| **SDF / raymarching** | a Nooro realm már így rajzol | magasságmező-árnyék és köd egy menetben; a nem-euklideszi varratokon át is látni (a design 3. része) | a formák terepe rácsháló-ként olcsóbb; az árnyékhoz elég a magasságmezőn végigmenni |
| **Instancing** | WebGL2-ben alap (`drawArraysInstanced`) | a hatszög-oszlopok és a tüskék sok ezer példányban, egy hívással | – |
| **Gaussian splatting** | WebGL2-ben a rendezés CPU-n fut, a GPU-s rendezés csak WebGPU-n [14]. Fotóból tanult jelenetekre való [15] | – | a szimuláció minden lépésben változik; a splat-felhő újrarendezése és -tanulása ide nem illik. **Elvetve** |

A VRG-ben már meglévő eszközök:
- a `tools/electron` (44.7.1, Chromium-alapú, WebGL2 és WebGPU is van benne);
- a `tools/chrome-headless-shell`;
- a Nooro land és a realm, nyers WebGL2-vel;
- a `nooro/records/verify.js` headless-meghajtója, CDP-vel, 127.0.0.1-en;
- a three.js 0.169 csak `vendor-manifest.json`-bejegyzésként van meg, a repóban nincs;
- a `tools/js-libs` alatt 3D-könyvtár nincs.

## 2. A döntés

**A-szakasz (most, ezen épül minden forma): saját, könyvtár nélküli WebGL2-motor.**

- **Szimuláció:** lebegőpontos ping-pong mezők (RGBA32F), egy menet = egy fragment shader (`core/gl.js`). A
  szomszédokat a közös tábla adja (`core/grid.js`, RGBA32I-textúra). Ez a land mintája, lebegőpontos mezőkre.
- **CPU-referencia:** minden formának van egy UMD `rules.js`-e. Ugyanazt a lépést Node-ban float32-aritmetikával
  (`Math.fround`) is lefuttatja. A teszt a két oldalt hasonlítja össze tűréssel, ahogy a motor-önteszt:
  max |GPU−CPU| ≈ 10⁻⁸, 60 lépés után, mindhárom ragasztáson.
- **2D nézet:** egy fragment shader színezi a mezőt.
- **3D nézet:** rácsháló, a magasságot a csúcsponti shader olvassa ki a mezőtextúrából. A normál a központi
  differenciából jön (helyi térképkeretben, tehát tükörvarraton is helyes). Erre jön a napfény, a terep saját
  árnyéka (a magasságmezőn a nap felé lépkedve; ez az Alapföld fénye, a `relief.js` `shadowed()`-jának GPU-s
  párja), a köd, és ahol kell, instancolt hatszög-oszlopok vagy tüskék. Orbit-kamera egérrel, érintéssel és
  billentyűvel.
- **Oldalak:** klasszikus `<script src>` UMD-fájlok, nem ES-modulok. Így `file://`-ról, Electronból és
  localhostról is futnak, build nélkül. Betű: rendszerbetű. Hálózat: semmi (ezt a verify ellenőrzi).

**B-szakasz (út, most nincs megépítve): WebGPU-backend ugyanarra a kernel-alakra.** Egy menet ma egy GLSL-törzs,
amely `nbOf()`-on és `fetchCell()`-en át olvas. Ugyanez az alak WGSL-compute kernelként is megírható; a tábla
akkor storage buffer lesz. Ez akkor éri meg, amikor egy formának igazi compute kell. **Az első ilyen az Élő víz
(FLIP, 6-os forma):** a részecske→rács szórás atomikus összeadással. A választás akkor: nyers WebGPU, vagy a
three.js WebGPURenderer + TSL. Ezt a Founder dönti el, amikor a FLIP sorra kerül.

**Miért nem three.js most?**
1. **A tesztek.** A headless képernyőkép és a GPU = CPU mérés a WebGL2-n ma megy, a WebGPU-vásznon Windowson nem [5].
2. **A szomszédtábla.** Egy egész-textúra, amelyet a menetek közvetlenül olvasnak. A GPUComputationRenderer
   változónként egy shadert futtat, és float-textúrákra épül [9][11]. A saját motor 200 sor, és pontosan ezt tudja.
3. **Offline, egy repóban.** A three.js a `Vendor/` alatt gitignore-olt. Egy commitolt oldalhoz minden
   formába be kellene buildelni (a client-preview így teszi), vagy 0,7–1 MB-ot commitolni. A saját motornak nincs
   függősége.
4. **Visszafordítható.** A formák szabálymoduljai (CPU + GLSL) nem függnek a renderelőtől. Ha a Founder
   three.js-t kér, csak a nézet cserélődik.

DECIDED (a state log-ban is): saját WebGL2-motor az A-szakaszra, a WebGPU-t a FLIP-hez tartogatjuk. Alternatíva:
three.js WebGPURenderer + TSL, WebGL2-tartalékkal, vendorolt egyfájlos builddel.

## 3. A közös rács- és szomszédság-interfész (`core/grid.js`)

- **Rács:** `{ w, h, n, kind, nb }`, soronként (i = y·w + x).
- **Szomszédtábla:** `nb` egy `Int32Array(w·h·4)`, cellánként +x, −x, +y, −y. **Pontosan a land P1-ragasztásának
  elrendezése** (Nooro sor, 451e32ce, `topology()`). A `test/grid.test.js` bejegyzésről bejegyzésre összeveti a P1
  képletével, tóruszon, Klein-palackon és projektív síkon.
- **Fajták:** `torus`, `klein`, `projective` (bijektív), és `open`: zárt lap, falnál nulla fluxussal. Ez
  utóbbi csak a demókhoz, a szélén nem bijekció.
- **Átvétel:** a `fromTable(w, h, landTopology)` átveszi a land bármely tábláját (portálokkal együtt). A `null` a
  sima tórusz. Ellenőrzi, hogy kölcsönösen egyértelmű-e.
- **Bejárás:** `walk` / `walkYX`. A sarkon a sorrend számít (holonómia), és ezt a teszt is mutatja.
- **Varratok:** `seamFlip`. Megmondja, melyik tengelyt fordítja meg egy lépés, ami egy tárolt vektor
  szállításához kell. Csak az él-ragasztásokra vonatkozik; a portálokra a land térképe szól.
- **Differenciál-operátorok:**
  - `lap` / `lap32`: ötpontos Laplace (a float32-es változat ugyanabban a sorrendben számol, mint a shader);
  - `laplacian`: az egész mező;
  - `grad`: központi differencia a cella saját keretében.
- **GPU-oldal:** `GLSL` szelet (`uNb`, `uSize`, `nbOf`, `fetchCell`, `lap4`). A motor minden programja elé
  odateszi.

**Szabály a formáknak:** egy forma soha nem számol szomszédot koordinátából, mindig a táblát olvassa. A
magasabb rendű operátorokat a Laplace ismétlésével kapja: a biharmonikus tag (∇²)²u két Laplace-menet. A
Swift–Hohenberghez és a GPE-hez így nem kell FFT. Az FFT-s változat (Ferrit `swiftHohenbergStep`) csak tóruszon
fut, és összehasonlító referencia marad.

## 4. Kapcsolódás a nem-euklideszi terephez

A Nooro sor P1-e (`claude/jovial-pascal-180444`, 451e32ce) a land topológiáját egyetlen táblára vezette vissza. A
Materia ugyanazt a táblát használja, ezért az összeillesztés négy lépés. Egyikhez sem kell a Nooro sor kódjához
nyúlni:

1. **Ugyanaz a tábla.** Egy forma a land rácsán `MateriaGrid.fromTable(w, h, LandRules.topologyOf(w, h,
   params))`-szal fut, ha a két rács mérete azonos. A GPU-n a land RGBA32I-es táblatextúrája is átadható a
   Materia `uNb`-jének, mert az elrendezés egyezik.
2. **Rétegként.** A formák magasság- vagy sűrűségmezője a land egy-egy alvó rétegét ébreszti (a land README
   táblázata). A Növő erdő a `moisture` és az `ash` réteget, a Színdomének a `chroma`-t, az Örvénytavak egy
   vízréteget. A homok és az alapkőzet a land saját szabálya marad. A forma a saját textúrájában fut, és a land
   csak olvassa (vagy fordítva). A csatolás egy-egy menet, közös táblán.
3. **Varrat és vektor.** A skalármezők (magasság, sűrűség, növényzet) nem igényelnek semmit. A vektormezők
   (a GPE fázisgradiense, a FLIP sebessége, a delej iránya) a cella saját keretében vannak. Varraton átvive a
   `seamFlip` szerinti előjelet kapják, ugyanúgy, ahogy a P1-ben a szél kereszt-összetevője megfordul a Klein-
   varraton. **Nyitott kérdés, a P1 A kérdésének párja:** egy örvény (GPE) tükörvarraton átmenve antiörvény lesz.
   Ez helyes fizika, és Nooróban jelentése van („a gondolat visszafordul”). Megerősítendő.
4. **Görbült térképek (P2 és később).** A hiperbolikus medencékhez és a gömb-csomókhoz a design 4. része
   szomszéd-*táblát* ír elő rács helyett: {5,4}- vagy {7,3}-csempézést, és a gömbhöz hat kockalapot. A
   Materia interfésze ezt is elbírja, ha a tábla nem négy, hanem k szomszédot ad. Ezt a `grid.js` 2. változata
   adhatja (`format`/`version` szerint), amikor a P2 odaér. A metrikát (λ) a forma egyetlen helyen kapja meg,
   a lépésköz-tényezőben: a Laplace λ⁻²-vel skálázódik. Ennyi a hozzájárulása, a kódja nem változik.

## 5. Ellenőrzés

```
node --test nooro/materia/test/*.test.js     # a rács, a tábla, a regiszter és a formák CPU-oldala
node nooro/materia/verify.js --shots <dir>   # headless: motor-önteszt (GPU = CPU három ragasztáson), galéria,
                                             # hibamentes konzol, nincs hálózati kérés 127.0.0.1-en kívülre
```

A `verify.js` a `nooro/records/verify.js` `open()`-jét használja: 127.0.0.1-es szerver, headless Chrome vagy Edge,
és leállítja mindkettőt. Mivel az a szerver a `.css`-t típus nélkül küldi, a Materia verify-ja a DevToolson át
pótolja a fejlécet, így a Nooro sor fájljához nem nyúl.

## Források

1. gpuweb wiki, *Implementation Status* (Chromium 113, Firefox 141/145, Safari 26). https://github.com/gpuweb/gpuweb/wiki/Implementation-Status
2. iodiot, *Three.js from Scratch, Part 5: WebGPU and TSL* (2026-10-27, r186). https://iodiot.github.io/3d-tutorial/part-5-webgpu-tsl
3. MDN, *WebGPU API* („Limited availability”, nem Baseline). https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API
4. threewright kb, *WebGPU browser support and its WebGL 2 fallback* (2026-09-26: 85,72 % + 3,05 %; a WebGL2 96,44 %; a WebGPURenderer r186-nál is kísérleti). https://github.com/m4bwav/threewright/blob/main/kb/topics/webgpu-support.md
5. vercel-labs/agent-browser, *webgpu.md* (Windows: a headless képernyőkép fekete, a renderelés és a pixel-visszaolvasás működik). https://github.com/vercel-labs/agent-browser/blob/main/skill-data/core/references/webgpu.md
6. three.js kézikönyv, *WebGPURenderer*. https://threejs.org/manual/pages/webgpurenderer
7. Ugyanott, mint [2]: a WebGL2-tartalékon a compute emulált és lassabb.
8. three.js docs, *GaussianSplat* (csak WebGPURendererrel). https://threejs.org/docs/pages/GaussianSplat.html
9. three.js docs, *GPUComputationRenderer*. https://threejs.org/docs/pages/GPUComputationRenderer.html
10. three.js példa, `webgl_gpgpu_water.html` és a `webgpu_compute_water.html`. https://github.com/mrdoob/three.js/tree/dev/examples
11. threejsresources.com, *WebGL Fluid Simulation* (2026-11-13: a GPUComputationRenderer változónként egy shadert futtat képkockánként). https://threejsresources.com/blog/webgl-fluid-simulation
12. A. Nejati, *Hacking Together the Fastest WebGL2 Gaussian Splat Renderer* (2025-09-07: a WebGL2 97 % felett). https://anj1.github.io/research/posts/gauss-splat-renderer
13. MDN, *EXT_color_buffer_float* (Baseline, 2021 szeptember óta). https://developer.mozilla.org/en-US/docs/Web/API/EXT_color_buffer_float
14. PlayCanvas, *Gaussian splatting renderers* (a GPU-s rendezés csak WebGPU-n). https://developer.playcanvas.com/user-manual/gaussian-splatting/rendering-architecture/renderers
15. Kerbl et al., *3D Gaussian Splatting for Real-Time Radiance Field Rendering* (SIGGRAPH 2023). https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/
