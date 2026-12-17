# tools/rajzmotor — vázlat: szoba mint adat + rajz-lint generált lapokhoz

*Dev Night Ochre, 2026-12-17. A háttér és a döntések: `docs/attekintes/2026-12-17_latvanyterv-tanulsagok/` a repó
gyökerében (REPORT.md, ESZKOZTERV.md E2–E3). **Vázlat:** a két meglévő baseline-modulra épül, nem hoz új
függőséget, és szándékosan kicsi. A látvány-modulok (vetítés, díszlet, díszvilágítás) csak a második
látványterv-megrendeléskor jönnek (ESZKOZTERV.md E6–E9).*

```bash
node --test tools/rajzmotor/rajzmotor.test.js                       # 11 teszt, kitalált szobával
node tools/rajzmotor/lint.js lapok/*.svg --paper-mm=277             # A4 fekvő, a viewBox szélessége 277 mm papíron
node tools/rajzmotor/lint.js 01.svg --paper-mm=277 --model-mm-per-unit=9.524   # + a lépték-felirat ellenőrzése
node tools/rajzmotor/lint.js NV-02.svg --mm-per-unit=1              # mm-koordinátás lap (A3: viewBox 0 0 420 297)
```

| Fájl | Mit csinál | Mire épül |
|---|---|---|
| `scene.js` | `roomFromProject(doc, { level, room, rotate })`: egy helyiség a `.vplan`-ból szoba-helyi mm-ben (u a „front” fal mentén, v attól befelé; 0/90/180/270° forgatás), magasság = `LH − DROPC`, a nyílások oldallal és fal menti helyzettel. `validateScene()`: a `{ format: 'vrg-scene', version: 1 }` jelenet ellenőrzése (tárgyak egyszer, `assumed` jelölés, üzemmód-állapotok). `crossCheck()`: lapok közti eltérés ugyanarról a tárgyról (hely, üzemmód-állapot). | `tools/baseline/geom.js` `load()` |
| `lint.js` | `lintSvg()`: escapeletlen `&`, ismétlődő `id`, papíron 2,5 mm alatti betű (inline, `<style>`-osztály, attribútum), lépték-felirat ↔ mért lépték, „körül”/„≈” lépték, lapról lelógó szöveg, átfedő feliratok. `lintSet()`: ugyanaz az `id` több lapon, amelyek egy HTML-be kerülnek. CLI, kilépési kód 1 hibánál. | `tools/baseline/labels.js` `textW()` |
| `rajzmotor.test.js` | `node:test`, a fenti mind | — |

**Korlátok.** A lint reguláris kifejezéses tag-szkenner, nem XML-parser: transzformált csoportban lévő szöveg
geometriáját nem méri, csak megszámolja (`info`). A szövegszélesség a Segoe UI átlagos betűszélességéből becsült.
A `<style>`-ból csak az egyszerű `text{…}` és `.osztály{…}` szabályokat olvassa. Szakmai hibát (N/PE folytonosság,
betáplálás, kötés kontra keresztezés) nem lát: arra az ellenőrzőlista való (`skills-draft/villamos-rajz/SKILL.md`).

**A 2026-12-17-i lapokon kipróbálva (helyben, a kimenet nem került gitbe):** a látványterv alaprajzán a „M 1:100”
felirat mért léptéke A4-en 1:52; a 7 látványlap egy HTML-be fűzve 168 `id`-ütközést ad; a 3 műszaki lapon 130, az
egyvonalason 201 felirat 2,5 mm alatti (a lapot A4 fekvő, illetve A3 teljes szélességére nyomtatva); egy felirat
lelóg a hangulatlapról. Ezek egyeznek a kézi áttekintés leleteivel, illetve azokon túlmennek.
