# GO HOME — the first home-desktop session after the laptop trip (GO REMOTE, 2026-12-07 → 12-10)

Run on the **home desktop**, main checkout `H:\VRG\Full\Planner_VRG_U100`, branch `main`. Confirm with
`git rev-parse --show-toplevel` and `git branch --show-current` before anything else. Ask the Founder before every
push and every merge of a night branch. Stop and report if a step fails.

## Where the work is

- **The trip line** `remote/2026-12` is on GitHub (last commit `d682783d`): the living console and the living prompt
  (`tools/living`, START C > L, C > P, O > L), the driver's whole night economy (`tools/driver`), Nooro, the Akashic
  Records, the effects research (`docs/living/EFFECTS-RESEARCH.md`).
- **The merge into `main`** was made on the laptop (2026-12-11) and **not pushed**, because `tools/anonymise.js` needs
  `tools\anonymise.map.json`, which exists only on this desktop. One conflict, `Archive/index.json` (both sides added
  an entry; both kept, `Archive/index.js` rebuilt). This GO file was committed on top of it. Both commits travel as a
  git bundle: `H:\VRG\Full\_handoff\to-desktop-2026-12-11\main-merge.bundle` (its prerequisites, `e61f1961` =
  origin/main and `d682783d` = origin/remote/2026-12, come from GitHub). If `_handoff` is not on this PC yet, ask the
  Founder to copy it from the laptop (`H:\VRG\Full\_handoff`, over the cable or the USB stick).
- **Night branches on GitHub**, for the Founder to decide: `wt/nooro-night-builder` (32 commits; summary
  `docs/nooro-night/builder/00-SUMMARY.md` on that branch), `wt/remote-night-builder` (9; part 02 report),
  `planner2/night` (its own status page), `ccr-2466c7e9-llfitq` (Nooro; kept moving after the trip).
- **Not in git**, copied by the Founder from the laptop: see `H:\VRG\Full\_handoff\laptop-packup\PACKUP-2026-12-10.md`
  (night records, driver state and logs, the Nooro Unreal source zip, installers).

## Steps

1. `git status`: commit anything local first (by path). If an **untracked** `GO-HOME.md` sits at the repo root (the
   Founder may have copied it here to start this session), move it to `%TEMP%`: the merge brings the tracked one.
2. `git fetch origin`; check `git cat-file -e e61f1961` and `git cat-file -e d682783d`.
3. `git bundle verify <bundle>`, `git fetch <bundle> main:refs/laptop/main`. If this desktop's `main` is an ancestor
   of `refs/laptop/main`: `git merge --ff-only refs/laptop/main`; otherwise `git merge refs/laptop/main` and resolve.
   Do not redo the trip merge by hand.
4. `node tools/anonymise.js` (dry run). A client code found: stop and show the Founder before applying.
5. `node tools/check-start.js` (must exit 0 here), `node tools/check-catalog.js`, `node tools/build-hub.js`, rebuild
   the Stack, `node --test tools/living/living.test.js`, `node --test tools/driver/test/run.js tools/driver/test/runs.js`.
6. Ask the Founder, then push `main`.
7. Lay the night branches out for the Founder (what each holds, fit to merge or not); merge only what they choose.
8. Check that the copied non-git folders arrived (the pack-up list).
9. BACKUP 1-6 from START.
10. **End GO REMOTE:** in CLAUDE.md's codephrase list mark `GO REMOTE` as done (keep the file as a record) and this
    `GO HOME` as done once 1-9 are through; refresh GO-MAIN.md section 3's table (Mobile still says "M0-M2, next
    M3"); remove `.claude\worktrees` leftovers whose branches are merged.
11. **Remote Control for the next trip:** on 2026-12-11 the laptop could not see the desktop's running Claude session
    (the laptop's session list showed every desktop session offline). Check on this PC: is the session signed in to
    the same account as the laptop (the Founder's own, not `home\claude-account-b`), and is Remote Control on
    (`/remote-control` in the session, or on for all sessions in `/config`)? Write down what was missing.

## Report back

The `main` commit you ended on, the anonymise and check-start output, the test counts, whether `main` was pushed,
the Founder's decisions on the night branches, and the Remote Control finding.

## Done (2026-12-11, home desktop DESKTOP-EE24ALH)

- **Checkout:** `C:\VRG-rescue\VRG\Full\Planner_VRG_U100` (H: is paused for repair, see `C:\VRG-master\H-RESTORE-PLAN.md`); read this file's H:\ paths as that checkout.
- **Steps 1-3:** the bundle was rebuilt from the chunks sent over Remote Control (sha256 24d3db10…). Desktop `main` (61f549cd, START2) was not an ancestor, so it was a real merge: only `Archive/index.json` conflicted (both laptop entries kept, index.js rebuilt). Later trip commits 01317571, 814008ec and f8015d32 were merged too. START2 codes were pinned for every new START item (17, plus C>R EL, C>V EO, C>T EV).
- **Step 4:** `anonymise --apply` P33/NV4 -> CLA/CLANV4 in 20 files (74229ac1). The company e-mail in `shared/varler-doc/minta-tervezet.html` is kept on purpose (the Founder's choice), so the dry run still lists that one hit.
- **Step 5:** check-start exit 0, check-catalog ok, build-hub ok, Stack build ok (9147 nodes). Tests:
  - terminals 7/7, Planner 4039 assertions green;
  - living 20/22 and driver 17/18. The failures come from this PC's setup, not the code: PowerShell's execution policy blocks dot-sourcing `vrg-prompt.ps1`, and PATH still has `H:\VRG\Full\tools\jdk-21\bin`.
- **Step 6:** `main` pushed: e61f1961 -> ae49d851 -> 7198df77.
- **Step 7:** the Founder merged `wt/nooro-night-builder`, `wt/remote-night-builder` and `planner2/night` (Archive/index.js regenerated). `ccr-2466c7e9-llfitq` (Nooro Unreal) was closed out on the laptop at 6f27f7e7 and NOT merged (conflicts in Archive/index.* and nooro/index.html). The Founder decides later; the Unreal source zip is in `_handoff\laptop-packup`.
- **Step 8:** done by two USB-stick trips (the laptop's OneDrive is not signed in, and the desktop cannot reach the laptop over the LAN). All files were checked by sha256 against the laptop's values, and nothing on the desktop was overwritten:
  - `_handoff` (8 files, 423,731,928 bytes) -> `C:\VRG-rescue\VRG\Full\_handoff`;
  - Nooro Unreal unpacked -> `C:\Nooro-UE\Nooro` (321 files, 501,094,027 bytes);
  - `night` (3 files) -> `Full\night`;
  - driver state (143 files, 26.7 MB) -> `tools\driver\state`;
  - the trip's session transcripts (264 files, 307.9 MB) -> `_handoff\laptop-claude-projects`, for rereading only.
  The installers (`_downloads`, `_win8`) were not copied; they can be fetched again.
- **Step 9:** BACKUP run, items 1, 2, 3, 5 and 6. Item 4 (restore) has nothing to restore.
  - The work folders are synced; fsck is ok, and 3921 files match.
  - The git repos were skipped: their `backup` remote still points at `H:\VRG\Backup\code`, while the launcher now expects `C:\VRG-rescue\VRG\Backup\code`. Decide this in Phase 4 of the H: plan.
  - Missing installers: dotnet, electron, 7-Zip, CrystalDiskInfo.
  - Off-site: the Planner bundle and notes are new in OneDrive\VRG-offsite.
- **Step 11, Remote Control:** the desktop session was signed in to the same account (the bridge worked as soon as Remote Control was on), but **Remote Control was off** until the Founder typed `/remote-control`. For the next trip, turn it on for all sessions in `/config` before leaving.
