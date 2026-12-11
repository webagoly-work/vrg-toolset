# GO MAIN — the overall entry point

*You were started with the codephrase **GO MAIN**. This file is the whole briefing; it does not depend on any memory
note, so it works from any Claude account on this PC. Written 2026-10-30 at the end of the housekeeping round
(`docs/housekeeping/AUDIT-2026-10-30.md`). The first GO MAIN is in `docs/go-archive/`.*

> **Temporary, 2026-12-07 → about 2026-12-10:** the Founder is away from the home desktop. Until their next
> session from that desktop, start from **`GO-REMOTE.md`** (codephrase GO REMOTE): the kit, the rules and every line
> rewritten for it. §1 below applies again once they are home.

## 1. First, every session

1. Confirm: `git rev-parse --show-toplevel` = `H:/VRG/Full/Planner_VRG_U100`, `git branch --show-current` = `main`.
2. `git status -sb`, then `git fetch origin` and `git branch -r --no-merged main`. Anything listed that is not explained
   in §3 is work that drifted away: tell the user before starting.
3. Tell the user, in five lines: where `main` stands, what is unpushed, what §4 says can run now. Ask what to do; do
   not start on your own.

## 2. Where everything lives

| What | Where |
|---|---|
| The repo, the one working copy | `H:\VRG\Full\Planner_VRG_U100`, branch `main` |
| Portable toolchain, user programs | `H:\VRG\Full\tools`, `H:\VRG\Full\programs` |
| Client jobs, local only | `H:\VRG\Full\jobs` |
| Big files and client jobs shared with the colleague | `H:\VRG\Shared` = junction to `C:\Users\webag\OneDrive\VRG-Megosztott` |
| VARLER documents (the two old folders, merged) | `H:\VRG\Shared\10_Projektek\_VARLER Documents`; older copies in its `_utkozesek` |
| Past jobs (active, by job code), Varler office files | `H:\VRG\Shared\10_Projektek\<code> - …`, `H:\VRG\Shared\70_Varler`; register `H:\VRG\Full\jobs\_elozmenyek\REGISZTER.md` (26 jobs) |
| TNT (shared with the colleague) | old folders = inactive saved version, untouched; colleague's copy `TNT\VRG aktív 2026-11-29`; 1:1 snapshot `H:\VRG\Backup\archive\TNT-2026-11-29` |
| TT (family member's share) | old dev copies archived in `H:\VRG\Backup\archive\TT-2026-11-29`, removed from OneDrive (2026-11-29); only personal folders left |
| Backups | `H:\VRG\Backup` (bare repos in `code\`, archives in `archive\`); START → BACKUP.cmd. Off this PC: BACKUP 6 → `%OneDrive%\VRG-offsite` (git bundles + work-folder zips, 2026-12-01) |
| Second account | `H:\VRG\Full\home\claude-account-b` |

## 3. The lines of work

| Line | Lives in | State | GO |
|---|---|---|---|
| Planner | `Planner/projects/varler-planner` | 116 suites green; Simple-UI merged, off by default | PLANNER, ROUTE |
| Wiring, router, Topology View | `tools/baseline`, `docs/topology`, `docs/workflow` | T0–T6 built; ROUTE waits for the user's answers | ROUTE |
| CLA job | `H:\VRG\Full\jobs`, `tools/baseline` | v1, v2 delivered; questions open | CLA |
| VRG Kapu | `Hub/`, `tools/hub-admin` | built; colleague not invited yet; guest + shared folders planned | HUB |
| Kódváros | `CodeCity/`, `docs/city` | C1–C10, KV-01…27 done; tuning parked | CITY |
| VRG Mobile, Légegér | `Mobile/`, `docs/mobile` | M0–M16 and the later WPs built (latest: M76 Kézjel K1, camera hand gestures, 2026-12-10); state per WP in `docs/mobile/README.md`, entry `GO-MOBILE.md`; START key L | MOBILE |
| START launcher | `launcher/` | built, all self-tests green | — |
| ServiceKit, CYD, Phone | `ServiceKit*/` | merged 2026-10-30; not in the START registry yet; also in `H:\Personal\ServiceKit` | — |
| Firmware | `Firmware/` | planner-cyd, board-console, knobpad | — |
| BRIDGE | `BRIDGE/`, `H:\VRG\Full\BRIDGE` | standards + concepts; open questions in its docs | — |
| Inventory | `Inventory/` | green | — |
| Varler logo (animated v1, divergence ring) | `shared/varler-logo` | v1 + ring built 2026-11-02; toggle and Mobile home next | LOGO |
| OpenWrt | `GO-OPENWRT.md` | P0 not started | OPENWRT |
| VRG Időjárás (weather) | `Weather/`, `docs/research/reports/VRG Weather - sources, fusion and field rules.md` | built 2026-11-18, beta: 52 tests green on invented data; parsers not yet checked live (`doctor --live`, W1-W8 in the report); START W → I, server O → W :8808. **Térkép W layer** (2026-11-20, `docs/map/WEATHER-MAP.md`): animated fields, wind, rain, lightning, stations, warnings, job risk; 13 Map tests | — |
| VRG Kocka (Térkép-kocka) | `Map/kocka/` | opened 2026-11-25 as its own line, merges into the Térkép later (report T4): a 200 m cube around a picked point as a holo point cloud, ground 20 m above the cube's floor; K0 built: page (raw WebGL2), `lib/chunk.js` sampler, `tools/fetch-chunk.py` (Overture + AWS terrain, the secondary sources), start point Újlak 47.526297, 19.037238; 13 tests (`node Map/kocka/test/run.js`); START W → K; artifact claude.ai/artifact/Jki4qrp8m4mz7Z5aKzboqv; ⏸ K1 (pick in the Térkép) waits on Q1–Q3 in `Map/kocka/README.md`; K2 = our own pmtiles + bp-heights | — |
| VRG Böngésző (browser) | `Browser/` | built 2026-11-23, beta: one standalone HTML app (start page, own search engine + 26 engines with bangs, Gyorsválasz for P / I / voltage drop / AWG, bookmarks with job codes, history, reading list with offline text, reader, repo-document search, QR to phone); in the VRG Asztal (catalog `browser`, in-shell) and VRG Mobile (M21 Alkalmazások), pages open in the host's own browser; START W → B (every top-level key is taken: the Founder may move it), server O → B :8812; the T line in `docs/browser/TRAJECTORIES.md` (BRW-Q01…Q04 = A): Phase 1 (T1 one links format, master = the Asztal's web.json; T2 the pane's omnibox and Ctrl+K get bangs, Tiszta link, Gyorsválasz) built 2026-11-23; Phase 2 (T3 Munkák: per-job links and datasheets, export into the job folder's web\; T4 Alkatrészek from the Inventory catalogue, PDF datasheets in the reader, QR label sheets) built 2026-11-23, Phase 3 (T5 Kutatás notebooks → docs/research/web or a job folder, Küldés Claude-nak into the chat pane, documents in Belső keresés; T6 page watches as Hírek presets that ring the phone) built 2026-11-23, Phase 4 (T7 VRG Mobile M68 Böngésző: real browsing on the phone in a confined WebView, the PC's rules ported to Kotlin with one shared fixture; T8 `Browser/modules.json`: the parts as plugins with needs / hosts / routes, checked against the code, `build.js --without`) built 2026-11-24, Phase 5 (T9 Megosztás: shared lists in OneDrive `VRG-Megosztott\60_Linkek`, the guest page `00_START\linkek.html` with the Kapu's Linkek (vendég) button; BRW-Q05 A, Q06 B, Q07 C) built 2026-11-25, ⏸ (the T line is complete); PDF needs `node tools/fetch-vendor.js pdfjs` once; 74 tests (`node Browser/test/run.js`) + `wp-50` + `:kit-core:test` WebTest; not yet checked in the real Desktop exe and on the phone | — |

## 4. What can run now

**Waiting on the user only:**

- Push `main`. Then PR #2 on GitHub and the old cloud branches can be closed or deleted by the user.
- Share `VRG-Megosztott`, invite the colleague, 2FA: `docs/hub/04_SETUP-CHECKLIST.md` steps 4–6.
- The Simple-UI S6 look; the C6 pen feel; G2.
- Remove `.claude\worktrees\cloudflare-ecosystem` (stale, nothing unique in it).
- Check the 9 VARLER conflicts: `H:\VRG\Shared\10_Projektek\_VARLER Documents\_utkozesek\varler-merge-2026-10-30.md`.
- After a while, delete the archived old VARLER folders and the parked items in `H:\VRG\Backup\archive`.

**Ready for a session, after the user's yes:** GO ROUTE (§2 questions), GO MOBILE M3 (cloud), GO HUB WP-G1, GO OPENWRT P0.

## 5. Standing rules

- Never commit unasked, never push unasked, never switch branch. `git add` by path.
- Never commit `Planner/apps|home|data`, `*.pdf`, `Vendor/`, client data, or `H:\VRG\Full\_admin\keys`. Never make `H:\` a repo.
- Never ask for, type or store a password, token or 2FA code.
- `node tools/anonymise.js` (dry run) before every push; apply if it finds a client code.
- START is the front door: a tool not in `launcher/vrg-menu.json` does not exist. `node tools/check-start.js` after any move.
- `.cmd` files CRLF, ASCII console output, `launcher/vrg-ui.ps1` ASCII.
- Hungarian UI, English code; user-facing kit text Hungarian first, English in italics below.
- Big work in phases, stop at ⏸. Questions as numbered A/B/C options, A recommended.

## 6. Keep work from scattering again

This is what went wrong before 2026-10-30:

- **Accounts:** a CLI `/login` switches the desktop app's account too, and sessions then seem to vanish. Check the account
  before concluding anything is lost. The second account uses `CLAUDE_CONFIG_DIR=H:\VRG\Full\home\claude-account-b`.
- **Cloud and second-account work** lands on its own branch and nobody merges it. At the end of such a session, ask the
  user to merge, or list the branch in §3.
- **New folders are not in Git until added:** the launcher sat untracked for days, outside every backup. End a session
  with `git status`, and tell the user about anything untracked.
- **Uncommitted is unprotected:** BACKUP's bare repo holds commits only.
- **One copy of a folder.** No second copy on the Desktop or in a portable kit; OTG builds are generated, not edited.

## 7. Picking up

Say **GO PLANNER**, **GO ROUTE**, **GO CLA**, **GO HUB**, **GO CITY**, **GO MOBILE**, **GO LOGO** or **GO OPENWRT**. For the second
account: Command Prompt, `set CLAUDE_CONFIG_DIR=H:\VRG\Full\home\claude-account-b`, `cd /d H:\VRG\Full\Planner_VRG_U100`, `claude`.
