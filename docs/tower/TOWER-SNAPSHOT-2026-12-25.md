# Tower snapshot — 2026-12-25 (clean-up day)

> Written by the clean-up session that merged the backlog, not by Tower. Load it with **`GO TOWER`**. It covers what landed on
> 2026-12-25 and what still waits; the days between 2026-12-15 and 2026-12-25 are in `git log` and the devline reports.
> No private data.

## 1. What landed

| Repo | State |
|---|---|
| Planner (`vrg-toolset`) | HEX (9 branches), a second wave (23 branches) and a third (8 branches: Segéd, ServiceKit Terminal, Kulcstartó plan and page, Tudástérkép, the gesture notes, GO PTK, one ServiceKit fix) |
| Data Vault | 7 branches; cells harvested again from the Planner; three tools and seven tests now load modules on Windows |
| tech-service | Quay's Otletter work and the technician pack |
| torony, living-space3d | 4 branches, local only (neither has a remote) |

START: Segéd is O → U on port 8824 (O → S is the sweep, 8822 the living console); ServiceKit Terminál is on the START C screen, key E.
`VRG_FULL=<folder>` makes the Stack read another root than H:.

## 2. Open items (for Tower)

1. **Mobile:** `tower/cleanup-mobile` (Juniper M79, Android 8, Kézjel two-phone test, M65 rules) builds on GitHub. Landing it publishes
   an app update, so it waits for the Founder's yes and a try on a phone.
2. **Repo visibility:** `vrg-toolset` is public while several files call it private. Local-only branches wait for that decision.
3. **H: dropped out again** ("No such device"); the git `backup` remote and BACKUP's targets live there.
4. **Design merges, not clean-up:** the Technician Pack line (`claude/themes-machine-mesa`, `wt/tp-standalone`) against the ServiceKit
   Terminal, both rewrote the installer; `claude/unified-calculator-design-e2f807`; `ccr-2466c7e9-llfitq` and
   `claude/nooro-media-sources-research-lop5xg` (both change `nooro/index.html`); `ccr-61166ac9-6bwuxc` (Facility look).
5. **Need new numbers first:** Listák (`claude/intelligent-mendel-o5ydnd`, M78 is Tükör now), the independence plan
   (`claude/mobile-feature-independence-e5k90g`), Tokenek + Gyorspanel (`ccr-aeafc096-b5o3me`).
6. **Not ready or held:** Beacon (work in progress), Quay's file removal, `worktree-hex-session-view`.
7. **Covered by `main` or replaced:** `testbuild`, `claude/cool-archimedes-ton5pl`, `sketcher/f1-helyszin`,
   `claude/vrg-stack-layer-pages-0b92dd`, `claude/hex-suit-372b26`.
8. **Uncommitted work in old worktrees:** `mszhdone` (the Legal register, only copy), `facility-live`, `nostalgic-sammet-db30ec`,
   `vezerlo-eloszuro-2-b9b6df`, `vrg-stack-layer-pages-0b92dd`, `night-quality`. Do not remove these folders.
9. **Still red on `main`:** three Dashboard tests, two launcher self-tests, one Stack test (the catalog's `s:O/S` has no START node).

## Hiba a napból

- **Mit láttam:** the Android build failed after the merge; at first the merge looked guilty.
- **Mit jelentett:** the branch itself had not compiled since 2026-12-19 (a Kotlin smart cast on another module's property), and nobody had read
  its red build.
- **Mit tettem:** one-line fix in `Dictation.kt`; before landing a branch, look at its own last build first.

## 5. JSON

```json
{
  "format": "tower-snapshot",
  "version": 1,
  "written": "2026-12-25",
  "session": { "role": "clean-up manager", "protocol": "dev-night" },
  "repo": { "name": "planner", "remote": "webagoly-work/vrg-toolset", "main": "7f12683b (+ this snapshot)" },
  "mainHistory": [
    { "sha": "2a2a3417", "what": "HEX landing" },
    { "sha": "49d28b0d", "what": "second wave" },
    { "sha": "7f12683b", "what": "third wave" }
  ],
  "devlines": [
    { "code": "Juniper", "repo": "planner", "branch": "tower/cleanup-mobile", "state": "builds; waits for the Founder" },
    { "code": "Beacon", "repo": "planner", "branch": "dn/beacon", "state": "work in progress" },
    { "code": "Quay", "repo": "planner", "branch": "dn/quay", "state": "file removal waits for the Founder" }
  ]
}
```
