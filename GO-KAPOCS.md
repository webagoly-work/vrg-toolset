# GO KAPOCS — the phone ↔ desktop connector side project

**What:** Kapocs, a PC program + phone app + our own USB dongles that make a phone a modular, encrypted, multi-link
control surface for any desktop, from plain USB HID (Level 1) to the full session (Level 4). Everything is in
[`Kapocs/`](Kapocs/README.md).

**Where:** the vrg-toolset repo, folder `Kapocs/`, branches `kapocs/*` (integration: `kapocs/main`). Confirm the checkout
first (`git rev-parse --show-toplevel`; the rescue note: ask which copy, H: or `C:\VRG-rescue`, is current).

## A session that reads this

1. Read `Kapocs/README.md`, then `Kapocs/ops/PROGRESS.md`: its **Resume point** says what to do next.
2. Take the **Tower** role from `Kapocs/setup/PROMPTS.md` (Opus 5.5, effort high).
3. Run the phase named there by `Kapocs/PLAN.md`, using the models in `Kapocs/setup/MODELS.md` and the worklines in
   `Kapocs/setup/WORKLINES.md`. Forks/sessions and subagents are allowed as those files say.
4. Work as autonomously as the rules allow: decide, flag guesses (`Kapocs/setup/GUESSES.md`), repair errors by the
   self-repair loop, queue hands-on items, and never stop the whole run on one problem.
5. End every package by updating `Kapocs/ops/PROGRESS.md`. Never merge into `main`; push only `kapocs/*`.

**State (2026-12-14):** S0 setup written. Next: **R0**, the research fork.
