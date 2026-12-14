# Kapocs: the phone ↔ desktop connector (side project)

> Working name, Hungarian for "clasp / link". The name is a guess (G-0001 in [`ops/GUESSES.jsonl`](ops/GUESSES.jsonl)); rename freely.

A personal side project, started 2026-12-14. It is built independently of the VRG toolset's other lines but on their
code and knowledge. It aims to be **a PC program + phone app pair that makes a handheld a full, modular, wireless
control surface for a desktop computer**, from a plain USB mouse/keyboard that needs nothing installed up to an
encrypted, multi-link session carrying display, gestures, files and the Planner. It includes **our own USB
dongles**, so old PCs without Bluetooth or WiFi can join too.

Codephrase: **`GO KAPOCS`** ([`../GO-KAPOCS.md`](../GO-KAPOCS.md)).

## Read in this order

| File | What it settles |
|---|---|
| [`CHARTER.md`](CHARTER.md) | Why, scope, the hard rules (legal, non-intrusive, phone protection), what we reuse |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | The four levels, every transport, the trust core, the link manager, the module contract, fallbacks |
| [`DONGLES.md`](DONGLES.md) | The dongle family (D1–D4), the 2.4 GHz mouse refurbish and our own receiver half |
| [`CONTROLS.md`](CONTROLS.md) | Every control module: keyboard, touchpad, Légegér, display, Planner, Kézjel gestures … |
| [`PLAN.md`](PLAN.md) | Phases with gates, parallel worklines, hands-on batches, the self-repair loop |
| [`setup/DECISIONS.md`](setup/DECISIONS.md) | The whole-project decisions taken up front (KD-…), and the few left to the Founder |
| [`setup/MODELS.md`](setup/MODELS.md) | Which Claude model does which kind of work, effort, escalation ladder, budgets |
| [`setup/WORKLINES.md`](setup/WORKLINES.md) | Branches, worktrees, who runs in parallel and why, merge rules |
| [`setup/PROMPTS.md`](setup/PROMPTS.md) | Kokpit-dressed prompts per role (Tower, Architect, Builder, Checker, Fixer, Red team, Researcher) |
| [`setup/GUESSES.md`](setup/GUESSES.md) | The guess-flag protocol: every guess-based solution is marked for later review |
| [`setup/LAPTOP.md`](setup/LAPTOP.md) | **Where it all runs: the gaming laptop on the home LAN**: paths, preflight, sessions, git, hardware |
| [`setup/R0-RESEARCH-FORK.md`](setup/R0-RESEARCH-FORK.md) | The first fork: side research that firms up this setup before any code |
| [`ops/`](ops/) | Living files: guess register, error knowledge base, hands-on queue, progress |

## State

**S0 · setup written (2026-12-14).** No code yet. Next: R0 (research fork), then P1. See [`ops/PROGRESS.md`](ops/PROGRESS.md).

Related: the spacedesk study ([`../docs/research/2026-12-14_spacedesk-vs-relay.md`](../docs/research/2026-12-14_spacedesk-vs-relay.md)),
WP M77 (the display pipe), Légegér (`Mobile/docs/legeger.md`), Kézjel (WP M76, `Mobile/gesture/`), the Knob Pad firmware
(`Firmware/knobpad`), the HID DECK concept (`BRIDGE/04_related-hardware/HID-DECK-concept.md`).
