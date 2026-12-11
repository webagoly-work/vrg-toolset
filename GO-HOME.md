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
