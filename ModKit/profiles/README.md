# ModKit profiles

A profile names a set of mods and how they load, so a launch pack (and the Vezérlőmező's Modok station) can say "night" instead of
listing mods. One JSON per profile:

```json
{ "format": "vrg-mod-profile", "version": 1, "id": "night", "title": "Éjszakai futás", "note": "…",
  "use": ["vrg-guard", "vrg-link"], "load": "plugin-dir" }
```

`load`: `installed` (the mods come from `/plugin install … @vrg`) or `plugin-dir` (the launch adds `--plugin-dir ModKit/<mod>` for
each). The board's `GET /api/mods` lists them; a file in another format or naming a mod in a bad shape is left out. Picking a
profile in the board sets the pack's `mods.use`, `mods.load` and `mods.profile`; ticking a mod by hand turns the profile back to
"egyéni".

Optional `off`: blocks of the profile's mods to switch off, `{ "vrg-guard": ["move-warn"] }` (the ids are in each mod's
`blocks.json`; locked blocks stay on whatever the profile says). Picking the profile copies it to the pack's `mods.off`; a pack
matches the profile only when its `off` is the same.
