# Nooro Materia

A Data Vault matematikai modelljei anyagszerű, élő formaként Nooróban (Dev Night 2026-12-18, Materia devline).
A felmérés a `FELMERES.md`-ben, a technológiai döntés a `TECH.md`-ben van. A katalógus, a `MATERIA.md`, az M4-ben készül.

Nyisd meg az `index.html`-t (gyűjtőoldal) böngészőben vagy Electronban. `file://`-ról is fut, könyvtár és hálózat
nélkül; WebGL2 kell hozzá.

| Fájl | Mi |
|---|---|
| `core/grid.js` | a közös rács és szomszédtábla (a land P1-ragasztásának elrendezése), CPU-operátorok, GLSL-szelet |
| `core/gl.js` | a WebGL2-motor: float ping-pong mezők, menetek, a tábla mint egész-textúra, visszaolvasás |
| `core/forms.js` | a formák regisztere (a galéria ebből rajzol) |
| `core/selftest.html` | motor-önteszt: GPU = CPU diffúzió tóruszon, Klein-palackon, projektív síkon |
| `<forma>/` | formánként egy szabálymodul (CPU + GLSL) és egy demo oldal (2D + 3D) |
| `test/*.test.js` | `node --test nooro/materia/test/*.test.js` |
| `verify.js` | `node nooro/materia/verify.js --shots <dir>`: headless ellenőrzés és képernyőképek |
