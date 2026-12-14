# GO KAPOCS — the phone ↔ desktop connector side project

**What:** Kapocs, a PC program + phone app + our own USB dongles that make a phone a modular, encrypted, multi-link
control surface for any desktop, from plain USB HID (Level 1) to the full session (Level 4). Everything is in
[`Kapocs/`](Kapocs/README.md).

**Where: the gaming laptop on the home LAN (`DESKTOP-3D1P26O`, ASUS TUF A16, 192.168.0.102 by Ethernet, DHCP), never the desktop** (the Founder's rule,
2026-12-14). The laptop checkout of the vrg-toolset repo (`C:\VRG-H\VRG\Full\Planner_VRG_U100`, with `subst H: C:\VRG-H`),
folder `Kapocs/`, branches `kapocs/*` (integration: `kapocs/main`), worktrees `.claude\worktrees\kapocs-<line>`. The
runbook is [`Kapocs/setup/LAPTOP.md`](Kapocs/setup/LAPTOP.md).

**If you are a session on the desktop** (`DESKTOP-EE24ALH` or any checkout under `C:\VRG-rescue`): do not work on
Kapocs here. Say so, point the Founder to `Kapocs/setup/LAPTOP.md` §2 (get the pack onto the laptop through origin), and
stop.

## A session that reads this (on the laptop)

0. Run the laptop preflight L0 (`Kapocs/setup/LAPTOP.md` §3) and write its result at the top of
   `Kapocs/ops/PROGRESS.md`. A failed step that the Founder must fix becomes a hands-on item; build work that does not
   depend on it goes on.
1. Read `Kapocs/README.md`, then `Kapocs/ops/PROGRESS.md`: its **Resume point** says what to do next.
2. Take the **Tower** role from `Kapocs/setup/PROMPTS.md` (Opus 5.5, effort high).
3. Run the phase named there by `Kapocs/PLAN.md`, using the models in `Kapocs/setup/MODELS.md` and the worklines in
   `Kapocs/setup/WORKLINES.md`. Forks/sessions and subagents are allowed as those files say.
4. Work as autonomously as the rules allow: decide, flag guesses (`Kapocs/setup/GUESSES.md`), repair errors by the
   self-repair loop, queue hands-on items, and never stop the whole run on one problem.
5. End every package by updating `Kapocs/ops/PROGRESS.md`. Never merge into `main`; push only `kapocs/*` (after each
   green merge), and write the daily bundle to the stick (`LAPTOP.md` §5).

Start it on the laptop, in the `kapocs-main` worktree:

```
claude "GO KAPOCS" -n Kapocs-Tower --remote-control Kapocs-Tower
```

**State (2026-12-14):** S0 setup written. Next: **R0**, the research fork.
