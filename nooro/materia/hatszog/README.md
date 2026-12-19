# Hatszögmezők → Kristályhegység (Materia, 1. forma)

**Modell:** Swift–Hohenberg mintázatképző egyenlet, a Rosensweig-küszöbbel és egy delejkő terével. Mindhárom Ferrit
kitjéből jön (`dv.ferrocella.swift-hohenberg`, `rosensweig-spikes`, `dipole-field`).

```
∂u/∂t = ε(x)·u − (q0² + ∇²)²u + g(x)·u² − u³
ε(x)  = ε0 + κ·clamp(B(x)/B_c − 1, 0, 2)
g(x)  = g0 + g_hex·√max(ε(x) − ε0, 0)
B_c² = 2μ0·μr(μr + 1)·√(ρσg) / (μr − 1)²   (Cowley & Rosensweig 1967)
```

**Mit alakít:** a terepet.
- Ahol ε > 0, a sík föld hatszögrácsba rendeződik: ez a bazaltoszlop-síkság, hatszögenként 8 cellával.
- Ahol a föld alatti delejkő tere átlépi B_c-t (a Ferrit-alapértékekkel kb. 16 mT), a hatszögek kristálytüskék
  hegységévé nőnek.
- A g-tag a hajtással együtt nő, így a hatszögek nagy ε mellett is hatszögek maradnak. A hatszögág feltétele
  ε < 16g²/15.

**Fájlok:**
- `rules.js`: a lokális lépés két menetben. Az A menet a Laplace-t számolja, a B menet a biharmonikus tagot (a
  Laplace Laplace-a a szomszédtáblán át) és a frissítést.
  - Ugyanez fut GPU-n (GLSL) és CPU-n (float32, műveletről műveletre).
  - Explicit Euler, Δt = 0,012 (a stabilitási határ dx = π/4-nél kb. 0,014).
  - A delejkő egy függőleges dipólus a föld alatt (Jackson 5.56). A teret a térképen számolja, tóruszon a
    legközelebbi képpel.
- `ferrit-ref.js`: Ferrit spektrális (FFT-s, félig implicit) lépése, változatlanul. Csak tóruszon fut, és a
  tesztek ehhez hasonlítanak.
- `index.html`: a demo.
  - **2D térkép:** domborzat-árnyékolással; a küszöböt borostyán vonal jelzi, a delejkövet kék gyűrű; a
    tükörvarratok jelölve.
  - **3D hegység:** csúcsponti textúraolvasás, csiszolt lapok, a nap felé vetett saját árnyék, köd.
  - **Oszlopok:** minden csúcson egy instancolt hatszög-hasáb (Voronoi-hatszög), lelapított föld fölött.

**Kezelés:**
- **Csúszkák:** ε0, a delejkő ereje (mT), μr, tempó.
- **Választók:** ragasztás (tórusz, Klein-palack, projektív sík), rácsméret (128 vagy 256).
- **Egér:** 2D-ben kattintás = új delejkő (legfeljebb 4), húzás = mozgatás, Shift+kattintás = törlés.
- **Billentyűk:** Szóköz, S, R, N, V, C, T, a 3D-ben nyilak és +/−.
- **URL:** `?n=128&kind=klein&eps=0.1&mT=60&mur=3&seed=5&pace=30&view=3d&cols&paused&warm=4000`.

**Ellenőrzés:**
- `node --test nooro/materia/test/*.test.js` (a `hatszog.test.js` 10 tesztje):
  - B_c és λ_c a Ferrit-ellenőrzőértékekkel;
  - a delejkő lecsengése;
  - a hajtás küszöb alatt és fölött;
  - az A menet azonos a közös float32-Laplace-szal;
  - ε < 0 mellett a föld sík marad;
  - zajból hatszögsík nő (csúcsszám, ψ6 > 0,6);
  - a lokális lépés korrelációja Ferrit FFT-s lépésével > 0,95;
  - a delejkő fölött a tüskék több mint kétszer magasabbak;
  - a legerősebb hajtás mellett minden ragasztáson stabil;
  - a GLSL uniformjai.
- `node nooro/materia/verify.js`: headless futtatás.
  - GPU = CPU 2500 lépés után, nemlineáris tartományban (|u| ≈ 1,8, eltérés < 10⁻⁶), tóruszon, Klein-palackon és
    projektív síkon.
  - 6000 lépés után ~860 csúcs, ψ6 ≈ 0,6, a föld 8 %-a küszöb fölött.
  - Mindhárom nézet kirajzolódik, a billentyűk működnek, 390 px-en is elfér.

**A nem-euklideszi terephez:** a lépés csak a szomszédtáblát olvassa, ezért a land bármely ragasztásán változtatás
nélkül fut (`MateriaGrid.fromTable`). A delejkő tere nem tábla szerint, hanem a térképen számolódik. Ez egy
állókép, ezért a varratokon nem folytatódik. Erre a Delejösvények forma ad megoldást, Laplace-megoldással a táblán
át (TECH.md 4. rész).
