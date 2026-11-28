# Technician Pack — build pack (2026-11-28)

The ServiceKit (`ServiceKit/`) grows in three stages. The first is built; the other two are plans.

| Stage | What | Status |
|---|---|---|
| **SK** — standalone ServiceKit, fine tuning | reversible installs, A/B/C/D source ladder, machine fingerprint, VRG software shipping, second-USB builder, safe container | plan written, **build after DECISIONS** (`PLAN-SK.md`) |
| **TP** — the Technician Pack | Scout → Core shell → tailored Pack; survivability after the DV line | **plan only** (`PLAN-TP.md`) |
| **UI** — fork of the system UI | thin white lines, hexagon geometry, discreetly futuristic | **waits for the inspiration images** (`PLAN-TP.md` §7) |

Read in this order: `DECISIONS.md` (what blocks), `PLAN-SK.md`, `PLAN-TP.md`.
Raw research and the repo map are in `research/` (7 reports, sources cited inside).

## What the research found (short)

- The kit already has a three-transport download chain (HttpWebRequest → curl → bitsadmin), but **one source per package**, no expected hashes (trust on first use), curl without `--fail`, bitsadmin exit code not checked (`ServiceKit/core/kit.ps1:136-192`).
- **No uninstall exists.** Packages are isolated in `tools/<id>`, so portable tools are easy to undo; the 8 real installers are run by the user, untracked.
- OS detection is thin: no ARM64, no edition, no .NET, every 6.x counts as "legacy" (`kit.ps1:78`), and the dashboard uses the live OS, not the saved target (`launcher/app.js:299`).
- Ventoy and Rufus are already in the catalogue; Windows Sandbox launch exists (`server.ps1:181-212`) but clipboard is hard-wired on. **No disk guard exists in code.**
- The DV line gives 17 principles; the ones that matter for survivability: plain self-describing files, degradation ladders, zero-dependency core, verifiable with `sha256` alone, archived toolchain with a restore drill, deny-by-default manifests.

## Build order (once DECISIONS are answered)

```
SK-1 catalogue v2 ─┬─ SK-2 source ladder ── SK-8 mirror publisher
                   ├─ SK-3 fingerprint ───┐
                   └─ SK-4 reversible ────┴─ SK-5 VRG software shipping
SK-6 disk guard + USB builder ── SK-7 safe container (templates)
```

SK-1…SK-4 are the foundation and go first, one commit each. SK-6/7 are independent of SK-1…5 and can run in a parallel session.
