# Javasolt Data Vault cellák (2026-12-17, Ochre)

12 kézzel írt cella a Vault cellaformátumában (`genome/cell.schema.json`), egy JSON cellánként, a fájlnév = `id`.
Mind `seed` / `idea` (egy `reference` / `built` kutatási cella a jelentésre), `privacy: private`, ügyféladat nélkül.
Az `origin` a vrg-toolset repó ezen mappájára mutat (a `dn/ochre` ág merge-e után érvényes).

**Átemelés (Tower):** a cellák a Vault `genome/seeds.json` `cells` tömbjébe kerülnek (a `harvest` mező nélkül, azt a
harvest írja), majd a Vault repóban:

```bash
node tools/harvest.js && node tools/check.js
```

Ellenőrizve ezen az ágon egy séma-lite szkripttel (kötelező mezők, megengedett mezők, taxonómia-értékek,
id-minta, minden `links` / `parent` létező cellára vagy egy itteni cellára mutat): 12 cella, 0 hiba.

| id | kategória | forma | mire |
|---|---|---|---|
| `research.2026-12-17-latvanyterv-tanulsagok` | knowledge | document | a REPORT.md |
| `dv.idea.drawing-checklist` | work.design | pattern | rajz-ellenőrzőlista |
| `dv.idea.discovery-step` | agents | pattern | kötelező felderítés a brief-ben |
| `dv.idea.design-session` | devops | pattern | saját munkamenet, engedélyezett render |
| `dv.idea.render-chain` | work.design | tool | render-parancs tartalékszintekkel + kontaktlap |
| `dv.idea.drawing-lint` | work.design | library | rajz-lint (stub: `tools/rajzmotor/lint.js`) |
| `dv.idea.scene-model` | work.design | data | egy jelenetmodell minden laphoz |
| `dv.idea.room-visual-kit` | work.design | library | perspektíva, díszlet, díszvilágítás (második megrendeléskor) |
| `dv.idea.rajztar-node-sheet` | work.design | module | Rajztár lapkeret Node-ból |
| `dv.idea.offer-stale-check` | work.pricing | tool | ajánlat-elavulás jelző |
| `dv.idea.skill-latvanyterv` | agents | prompt | skill-tervezet |
| `dv.idea.skill-villamos-rajz` | agents | prompt | skill-tervezet |
