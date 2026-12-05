# Vezérlőmező — one FUI control field for AI work (plan)

*Plan, 2026-12-03, cloud session. **P1 (VM-01 … VM-06) is built** (same day): `Vezerlomezo/`, `control/launch/`, START O → Z,
catalog `vezerlomezo`; see `Vezerlomezo/README.md`. Still to do on H: the Kapu rebuild, `check-start`, a real-data look.
**P2 (VM-07 … VM-10) is built** (same day, cloud): launch tickets, `ModKit/vrg-link` + SSE + andon, `ModKit/profiles/`, the
Asztal button. Still to do on H: `launcher\test\ticket-selftest.ps1`, one real launch, installing vrg-link, one andon stop.
**P3 "steer many" (E2, E3, E6; E7 came with P2) is built** (same day, cloud): work lanes with a merge checklist, triage
colours, flight rules (`control/flight-rules.json`). Still to do on H: one real lane, one rule firing in a live session.
**P4 "learn" (E5, E12) is built** (same day, cloud): pack revisions and run records with the Founder's verdict, a
per-revision comparison, and proposals (rule / switch / revert / decision) that change files only when accepted. Still to do on
H: a few real measured runs.
ModKit step 1 (`ModKit/vrg-guard`, `ModKit/vrg-band`) came before it.
Body in English, UI names in Hungarian. Decisions are `VM-Q…` (§8), packages `VM-…` (§7). Extends
`docs/control/MULTI-LEVEL-CONTROL.md`: this page is proposed as that design's PC surface (L5 Vezérlőterem), built first for
L0–L2.*

---

## 0. What it merges

| Line | Where it is | What it gives the field |
|---|---|---|
| **The prompt builder**: Kokpit (WP-64) + Útvonal (WP-68) + Előszűrő | `PromptHarness/` (`engine.js`, `catalog.js`, `path.js`, `env.js`), `Prefilter/` | WHAT goes in: switches (L0), presets (L1), conflicts, the dressed prompt, the path the prompt takes and which stations apply |
| **The control line**: multi-level control + the night driver (started from "which folder / repo / worktree is this session really in?") | `docs/control/MULTI-LEVEL-CONTROL.md`, `tools/night/` (`fence.js`, worktrees, "runs from any work root"), `SessionWatch/`, `Dashboard/shell/lib/sessions.js` | WHERE and HOW it runs: the work point (machine → root → repo/worktree → branch → folder), the fence, session parameters (L2), runs (L3), state flowing up |
| **Claude Code mods** | `ModKit/` (`vrg-guard`, `vrg-band`; builder = step 3) | Sensors and actuators *inside* each session: the band and the guard are the field's smallest pieces, and a link mod carries live state out and a stop signal in |

The gap all three share: **the prompt, the place it runs and the rules it runs under are chosen in three different
tools, and nothing shows them together before launch.** The accident behind `CLAUDE.md`'s backup warning (a session's
work landed in the backup copy) is exactly a right prompt sent to the wrong place.

## 1. The joined form: the Indítócsomag (launch pack)

One new object binds the three: **`vrg-launch` v1**, everything a session needs, decided in one place.

```json
{ "format": "vrg-launch", "version": 1,
  "id": "mobile-m16-continue", "title": "GO MOBILE · M16",
  "workpoint": { "root": "{repo}", "worktree": null, "branch": "main", "cwd": ".", "machine": "H" },
  "prompt":    { "preset": { "format": "vrg-harness-preset", "version": 1, "...": "..." }, "request": "folytasd az M16-ot",
                 "prefilter": "context" },
  "session":   { "account": "A", "model": "opus", "effort": "high", "permissionMode": "auto", "target": "terminal" },
  "mods":      { "profile": "founder-local" },
  "fence":     { "writable": ["{worktree}"], "deny": ["git push*"] },
  "preflight": { "acknowledged": [] } }
```

- A **Kokpit preset** stays the L1 object; a launch pack *holds* one (no fork of the format).
- A **driver role** (`vrg-driver` v1, L3) can later name a launch pack instead of repeating model, fence and header.
- Saved launch packs are the templates the user asked for: "GO MOBILE folytatás", "Éjszakai rész", "Független kérdés", …

## 2. The page

One page, near-black FUI (`shared/fui`: tokens, HUD parts, iso, XY pad, corner mosaic; colour = status only; one main object).
Target 1920×1080 on the PC; every panel collapses to a rail.

```
┌─ HELYZET ────────────────────────────────────────────────────────────────────────────── ◢ mosaic ┐
│ [■ MASTER] Planner_VRG_U100 · main · ↑2 · 5 vált. │ H: OK · Node 24 · git │ A: ok B: lejárt │ 21:40 │ keret ▮▮▮▯ │
├─ HOL ──────────────┬─ MIT ─────────────────────────────────────────────┬─ HOGYAN ────────────────┤
│ MUNKAPONT (iso)    │ KÉRÉS  ┌──────────────────────────────────────┐   │ MUNKAMENET              │
│   ▱ Gép     H:     │        │ GO MOBILE folytasd az M16-ot…        │   │  fiók  [A|B]            │
│   ▱ Gyökér  Full   │        └──────────────────────────────────────┘   │  modell[haiku|sonnet|opus]
│   ▰ Repo   U100 ◄  │ ELŐSZŰRŐ  context 0.81 · GO MOBILE · M16 · opus   │  ┌ AUTONÓMIA × MÉLYSÉG ┐ │
│   ▱ Ág      main   │ KAPCSOLÓK  [Szabályok 3] [Ellenőrzés 2] [Átadás]   │  │      xy pad         │ │
│   ▱ Mappa   .      │  Alap/Haladó/Pro · preset ▾ · ⇱ teljes Kokpit      │  └ effort · perm. mód ┘ │
│ MUNKAVONALAK       │                                                   │  cél [terminál|Asztal|  │
│  main        ●     │ ÚTVONAL ─▶[Kokpit]─▶[Előszűrő]─▶[Munkapont]─▶[Modok]│       felhő|éjszaka]   │
│  wt/night-q  ○     │   ─▶[Hookok]─▶[Engedélyek]─▶[GO/Skill]─▶[Verem]─▶ ◉ │ ELŐREPÜLÉS (Go/No-Go)   │
│  ccr-… (felhő) ◌   │  ▬▬▬▬▬▬▬▬ prompt strip (head·pre·kérés·post·tail)   │  ✓ munkapont = gyökér   │
│ KERÍTÉS            │                                                   │  ✓ nincs ütközés        │
│  írható: wt/…      │                                                   │  ! 5 nem commitolt      │
│  tilos: Backup\code│                                                   │  [ INDÍTÁS ⏎ ]  ⧉ parancs│
├─ FUTÁS ──────────────────────────────────────────────────────────────────────────────────────────┤
│ ▣ opus · U100/main · 12 perc · 948 Ft · vár: engedély [1][2][Esc]   ▣ éjszaka: 7/12 rész · 03:10  │
│ ⚑ Divergencia 3 · Átnézés 2 döntés vár · vrg-guard: 1 tiltás ma                                     │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

| Zone | What it shows and does | Fed by |
|---|---|---|
| **Helyzet** (top) | The band, large: work root, branch, unpushed, changes, the **master caution** (coral when any alarm stands: a backup repo, a copy, an expired account, a failed check), environment, accounts, time to the usage window, budget | `vrg-band` logic, `git`, `vrg-env` (when the detector of the 11-28 hand-off exists), `SessionWatch/prices.json` |
| **Hol** (left) | **The main object: the Munkapont as an exploded iso stack** (Gép → Gyökér → Repo/worktree → Ág → Mappa). Click a layer to change it, only to places that exist. **Munkavonalak**: the main checkout, its worktrees, cloud branches, each with state. **Kerítés**: where the session may write, and what is forbidden | `git worktree list`, `git for-each-ref`, `ls-remote`; the fence of `tools/night/fence.js`; `vrg-guard` settings |
| **Mit** (centre) | The request box; the Előszűrő verdict live as you type; the Kokpit's switches in a compact view (the full board opens as an overlay, the same code); **the Útvonal as the spine of the page**, with a **Modok** station added (which mod profile runs, which guard rules will fire); the prompt strip | `PromptHarness/engine.js` + `catalog.js` + `path.js`, `Prefilter/prefilter.js`, `ModKit` profiles |
| **Hogyan** (right) | Session parameters: account, model, the **Autonómia × Mélység XY pad** (X = effort low→max, Y = permission mode plan→default→acceptEdits→auto), the target (terminal, Asztal, cloud, night queue); **Előrepülés** (preflight): a Go/No-Go list, each station green or acknowledged before **Indítás**; the exact command / launch pack shown before anything runs | Kokpit section 9 (model, effort), `SessionWatch`, `launcher/vrg-menu.json` acts |
| **Futás** (bottom) | Running sessions as slim cards (waiting / working / stalled / burning), permission answers where the Asztal can give them, the night run's lanes, Divergencia, Átnézés queue, today's guard refusals | `SessionWatch/watch.js`, `H:\VRG\Full\night\runs\*\run.json`, `Divergence/`, `vrg-link` (§4) |

Keyboard first, as START: `1–5` zones, `/` request, `K` Kokpit overlay, `M` munkapont, `Ctrl+K` command palette over
every act, `Enter` preflight → launch, `Esc` back. Colour obeys FUI rule 2: grey unless it is a status.

## 3. Back end

`Vezerlomezo/serve.js`, this PC only (127.0.0.1), port **8820**, START O → **Z** (free key). It reuses modules, it copies none.

| Endpoint | Read from | Phase |
|---|---|---|
| `GET /api/situation` | git of the work root, accounts' sign-in state, env | 1 |
| `GET /api/worklines` | `git worktree list --porcelain`, branches, ahead/behind, dirty counts, per root | 1 |
| `GET /api/kokpit` | `PromptHarness/catalog.js`, templates; `POST /api/assemble` → `engine.js` | 1 |
| `POST /api/prefilter` | `Prefilter/prefilter.js` `analyze` + `dress` | 1 |
| `POST /api/path` | `PromptHarness/path.js` + `env.js` + the mod station | 1 |
| `GET /api/mods` | `ModKit/*/.claude-plugin/plugin.json`, profiles (step 3), `claude plugin list` | 1 (read) |
| `GET /api/sessions` | `SessionWatch/watch.js` | 1 |
| `GET /api/runs` | `vrg-run` records | 1 (read) |
| `GET /api/signals` | `Divergence/signals.json` + log | 1 |
| `GET/POST /api/packs` | `control/launch/*.json` (`vrg-launch` v1, readers refuse other formats) | 1 |
| `POST /api/launch` | the launch pack → a **ticket** → `launcher/vrg-launch.cmd` opens a WT tab with `claude` in the chosen folder; only shapes on an allow-list, never a free string (the M11 rule) | 2 |
| `GET /api/stream` (SSE) | `vrg-link` events | 2 |

Without H: (cloud, tests) the server runs on `Vezerlomezo/fixtures/` (`VRG_FIXTURES=1`), so the page is checkable anywhere.

## 4. Where the mods fit

| Mod | Role in the field | Phase |
|---|---|---|
| `vrg-band` (built) | The Helyzet strip in miniature, inside every session | done |
| `vrg-guard` (built) | The Kerítés enforced inside the session (per pack since P8: `VRG_FENCE`); its refusals counted on the board; its rules are blocks a pack can switch off | done; counter 2; fence + blocks P8 |
| **`vrg-link`** (new) | A sensor and one lever: posts `session.start`, `prompt.submit`, `turn.complete`, tool calls, guard refusals and its cwd to `127.0.0.1:8820` (`$.http.fetch`, host declared in `network.hosts`); polls the board for a **stop** and ends the turn after the running tool call (`$.turn.abort`) — the andon cord. Shows a board note as a toast. No transcript parsing needed for the live view | 2 |
| `vrg-commands` | `/go`, `/handoff`, `/archive`; `/mezo` opens the board on the current session | 2 |
| ModKit builder (step 3) | Profiles become the **Modok** station's choices; the board's mod panel is the builder's picker; a mod's `blocks.json` lists what can be switched off | 2–3; blocks P8 |

## 5. The extended version: what to learn, and where it leads

| # | Idea | Learnt from | Our piece it builds on |
|---|---|---|---|
| E1 ✓ P6 | **Integrate, don't duplicate, Agent View**: list background sessions from `claude agents` beside ours | Anthropic's Agent View (May 2026) and the desktop redesign for parallel agents | `sessions.js`, SessionWatch |
| E2 ✓ P3 | **One worktree per task**: "+ Új munkavonal" makes the branch + worktree by the naming rule, starts the session there, ends with a merge checklist | Canopy, FleetCode, 1code, multiagent-terminal (worktree per agent) | worklines rule, `vrg-band` worktree detection |
| E3 ✓ P3 | **Triage colours**: blocked on approval / stalled / burning budget / done | claudectl | SessionWatch's facts |
| E4 ✓ P6 | **Replay and timeline** of any session from the card | agents-observe, disler's hooks observability | SessionCanvas (Munkavászon) — link, don't rebuild |
| E5 ✓ P4 | **Launch packs versioned and measured**: each run records outcome (tests, refusals, cost, rework); compare two presets on the same task | Langfuse (versions + labels), Braintrust (evals before shipping), promptfoo (prompt tests in files) | Kokpit presets, night driver (a fixed part re-run is an eval) |
| E6 ✓ P3 | **Flight rules**: conditions → actions written down (cost > X ⇒ pause; refusals > N ⇒ stop and ask), executed by `vrg-link` | Mission-control flight rules, Go/No-Go polls | `vrg-guard`, preflight |
| E7 ✓ P2 | **Master caution + andon**: one stop for every live session | Aviation master caution, Toyota andon | `vrg-link` + `$.turn.abort` |
| E8 ✓ P6 | **Per-folder work point file** (`.vrg-workpoint.json`): entering a work line selects its launch pack and mod profile | direnv / mise (per-directory environment) | ModKit profiles, `vrg-band` |
| E9 ✓ P7 | **Containment as a target**: run an untrusted or risky prompt in the disposable VM | — (extrapolation) | `Containment/` |
| E10 ✓ P7, P9 | **Phone mirror**: the Futás band and the preflight on M74 Átnézés / the Figyelő Lap; answer A/B/C there | — | M74 plan, `vrg://sheets/figyelo` |
| E11 ✓ P7 | **Voice into the request box**, the Előszűrő judging the dictation as it arrives | — | `Voice/`, Előszűrő |
| E12 ✓ P4 | **The self-improving loop**: refusals, divergences and META-LOG protocols proposed back as new switches or guard rules (Q rows) | — (MULTI-LEVEL-CONTROL M7) | Divergence, `tools/night/PROTOCOLS.md` |
| E13 ✓ P6 | **Telemetry plots** for long runs (tokens, cost, context fill over a night) | NASA Open MCT | `docs/research/openmct-spike` |
| E14 ✓ P6 | **Stack-first station**: the request's Stack anchors shown before launch, injected through a mod (`prompt.compose`) | — | `Stack/stack.js`, Prefilter anchors |

The progression: **P1** see and compose (one place to decide) → **P2** launch and link (the field acts, sessions report back)
→ **P3** steer many (worktree lanes, triage, flight rules, andon; built) → **P4** learn (measured packs, the self-improving loop; built).
→ **P5** night economy (built 2026-12-03; its first real night on Windows is pending): make the unattended night driver
(`tools/night`, `tools/driver`) cheaper and safe to leave alone, using what P3 and P4 built (flight rules for budgets,
measured packs per part type). The rules are data in `tools/night/economy.json`; `tools/night/PROTOCOLS.md` P12, P15, P17.
→ **P6** context and sight (built 2026-12-03 in the cloud; its Windows checks are pending): a work line remembers its pack
(E8), the session starts where the Stack says the work lives (E14), a night can be read afterwards (E13), and the board
shows what Claude Code itself runs, with a timeline per linked session (E1, E4).
→ **P7** reach (built 2026-12-03 in the cloud; its Windows checks are pending): a risky request runs in a disposable Windows
Sandbox and comes back as a patch to review (E9), the request can be dictated with the Előszűrő judging it live (E11), and the
phone shows the Futás band and the preflight and answers the board's A/B/C decisions (E10; the phone side is WP M75, for H:).
→ **P8** fences and blocks (built 2026-12-04 in the cloud; its Windows checks are pending): a launch pack's fence is enforced
inside the session (vrg-guard for the writable folders, Claude Code's own `permissions.deny` for the commands), and vrg-guard's
rules are blocks a pack or profile can switch off, the locked ones excepted (VM-28, VM-29).
→ **P9** the phone (built 2026-12-04 in the cloud; the APK and the phone checks are pending): the Mező on VRG Mobile (M75) shows
the board and answers its decisions, a pack offered from the PC is started from the phone, and vrg-band and vrg-link are blocks
too (VM-30 … VM-32).
→ **P10** the review loop (built 2026-12-04 in the cloud; the APK and the phone checks are pending): `.md` briefs and decision
files pushed from the PC are read on the phone (Átnézés, M74), their A/B/C answered there, held on the PC and written under the
question with a one-file commit once confirmed; the Mező wears its own glyph and the decision card takes dictation (VM-33 … VM-35).
→ **P11** the night driver seen and steered (built 2026-12-05 in the cloud; the APK and the phone checks are pending): every night
run keeps a `vrg-run` record, the Hajtómű server (8817, START O → D) and the phone's Hajtómű panel show it and start or stop a
night, the night's questions become NGT-Q rows on the phone, and Átnézés gets its D-90 switches (VM-36 … VM-38).

**P5 source.** A cost review of the overnight review driver, done in the local H: session on 2026-12-03 at the Founder's
request (nights 2026-11-30 and 2026-12-02/03; the review itself is on the PC at
`H:\VRG\Full\night\research\night-cost-review-2026-12-03.md`, not in the repo; it was recorded here at that session's request).
Its key numbers: about $211 API-equivalent over the two nights (night 1 $54.76, night 2 $156.47); 28 of 62 part-runs done; about
$5.00 per run with Opus and $3.23 with Sonnet. The Sonnet observer was only 12 % cheaper because it took about 50 % more turns:
cost tracks turns, and each turn re-reads about 88k tokens of context. One 5-hour usage window lasted 68 minutes (about $55–70 per
hour while running). About $160 of work is left, about $129 with the items below (VM-16 … VM-20, ranked by impact against effort).

## 6. What P1 builds ("in one go")

- `Vezerlomezo/`: `serve.js` (the read endpoints + packs), `index.html` + `mezo.js` + `mezo.css` on `shared/fui`,
  `lib/` (worklines, situation, packs — pure, tested), `fixtures/`, `README.md`.
- The page: all five zones live on real data on H: and on fixtures elsewhere; the iso Munkapont; the compact Kokpit + overlay;
  the Útvonal with the Modok station; the XY pad; preflight; the generated command and launch pack (copy / save); Futás read-only.
- `vrg-launch` v1 with a reader that refuses other formats; three starter packs.
- Registry: `launcher/vrg-menu.json` server Z, catalog `vezerlomezo` (dev, under `dev:ai`, beta); `check-start`, `check-catalog`;
  Kapu rebuild on H:.
- Tests: `node --test Vezerlomezo/test/*.test.js` (lib + endpoints on fixtures); a headless Chromium check of the page (computed
  colours, every key, no console errors) as `shared/fui/test/verify.js` does.
- ~~Archive entry for the page~~ — dropped when built: the Archive holds one-shot pages; the Vezérlőmező is a standing tool with
  a server and a START key (as the Kokpit), so it is registered in START and the catalog instead.
- A hand-over prompt for the H: session (Kapu rebuild, real-data check, check-start from the main checkout).

## 7. Packages

| WP | What | Phase |
|---|---|---|
| VM-01 ✓ | `lib/`: worklines, situation, packs (`vrg-launch` v1) + tests | 1 |
| VM-02 ✓ | `serve.js` + fixtures + endpoint tests | 1 |
| VM-03 ✓ | The page: layout, Helyzet, Hol (iso Munkapont, Munkavonalak, Kerítés) | 1 |
| VM-04 ✓ | Mit: request, Előszűrő, compact Kokpit + overlay, Útvonal + Modok station | 1 |
| VM-05 ✓ | Hogyan: session params, XY pad, preflight, command / pack | 1 |
| VM-06 ✓ | Futás (read-only), registry, catalog, headless check (`Vezerlomezo/test/verify.js`) | 1 |
| VM-07 ✓ | Launch tickets: `POST /api/launch` (token, the preflight again on the server) → `Full\control\tickets\<id>.json` + `.prompt.md` + `.settings.json` → `launcher/vrg-ticket.ps1` (checks it all again) → a WT tab. The prompt never goes on a command line: vrg-link claims it once (`GET /api/ticket`), else it is on the clipboard; effort goes in a `--settings` file (PS 5.1 strips quotes in JSON args) | 2 |
| VM-08 ✓ | `ModKit/vrg-link` (reports, ticket claim, andon → `$.turn.abort`) + `POST /api/link`, `GET /api/stream` (SSE), `POST /api/andon` (token); 04 FUTÁS lists the linked sessions with ■ Állj and ■ MINDENT LEÁLLÍT | 2 |
| VM-09 ✓ | ModKit profiles (`ModKit/profiles/*.json`, `vrg-mod-profile` v1) in `/api/mods` and a Profil picker on the Modok station; the block builder (`build.js`) is left for when there are blocks to build from | 2 |
| VM-10 ✓ | The Vezérlő's section 2: **Vezérlőmező ›** asks main (`desktop.server`) to start the server and opens the same page | 2 |
| VM-11 ✓ | E3 triage: `model.js` `triageCard` / `triageLink` (blocked → burning → stalled → stopping → working → done → idle), the 04 meta line counts what needs a look | 3 |
| VM-12 ✓ | E6 flight rules: `lib/rules.js`, `control/flight-rules.json` (`vrg-flight-rules` v1, also the triage thresholds), evaluated in `lib/link.js` at each report, once per turn; `stop` = the andon, `warn` = a toast; a panel in 04 with on/off, threshold, Mentés (`POST /api/rules`, token) | 3 |
| VM-13 ✓ | E2 work lanes: `+ Új munkavonal` → `POST /api/lanes` → `git worktree add -b wt/<name> .claude/worktrees/<name> main` (the repo's rule); a worktree line shows the merge checklist (clean, ahead / behind main, main clean, tests) and the commands, never run by the board; `.claude/worktrees/` ignored | 3 |
| VM-14 ✓ | E5 measured packs: `lib/runs.js`. A pack's **rev** (sha256 of its configuration, not its request text) is stamped on the ticket and the pack is kept as `Full\control\runs\packs\<id>@<rev>.json`; every launched session that vrg-link reports keeps a `vrg-launch-run` v1 record (turns, tools, refusals by tool, stops, fired rules, minutes, cost from SessionWatch, the Founder's verdict: tests pass / fail, rework); 05 TANULÁS · Mérés compares the revisions (`GET /api/runs`, `POST /api/runs/verdict`) | 4 |
| VM-15 ✓ | E12 the loop: `lib/learn.js` turns the newest 20 runs, the flight rules and open level-3 Divergence signals into proposals: loosen a rule that keeps firing on time, turn on `rule.scope` / `meth.steps` / `check.tests` in a pack, revert a pack to the revision that did better, or a decision for the log. Each carries a Q-row draft (`VM-L…`, copied by hand or through the Stack gateway; DECISIONS.md is never written from here). Accepting applies through the same savers (`packs.save` keeps `_previous/`); decisions are kept in `learn-decisions.json` (`vrg-learn-decisions` v1) | 4 |
| VM-16 ✓ | **One driver per role.** Each driver keeps a heartbeat lock `<night>\state\<role>.lock` (`vrg-night-lock` v1: pid, start, last beat), refreshed at least every 2 minutes; it counts as alive only while the beat is under 5 minutes old and its pid exists. The supervisor reads it instead of the process list (`night-supervisor.ps1`), a second driver of the same role exits at once, and each part is claimed (`<id>.claim`) before it starts. A crashed driver's `-NoExit` window stops beating, so it no longer looks alive (`night-lib.ps1` Enter/Exit/Test-NightLockHeld; `test/night-selftest.ps1`) | 5 |
| VM-17 ✓ | **Stop cleanly at the usage limit.** A refused run's prompt log is renamed `*.limit.md` at once; `Get-NightAttempts` does not count older refusals (a limit result line, or no result line within 5 minutes), so parts 14–31 lose their fake attempts. When the named reset falls after the parts' time (`Test-NightLimitOutlasts`), the driver stops trying parts, writes `<role>.ended-<yyyyMMdd>` (the supervisor does not restart it) and goes on to its closing run. `tools/driver/run-driver.ps1` now uses the same `Test-NightLimit` / `Get-NightLimitWait` (with the spec's `limitWaitMin` as the fallback) and stops the same way; the spec's pattern also matches "hit your … limit" | 5 |
| VM-18 ✓ | **A budget per usage window.** `economy.json` `windows` (anchor 21:00, 5 h) and `budget` ($60 per window, $12 per hour, waits of at most 60 min, then ask again). `run-night.ps1` appends each finished run's cost to `<night>\state\spend.tsv` (both roles) and asks `economy.js gate` before each part; closing runs are never held. A daily `VRG night anchor` task (`night-anchor.ps1`, one Haiku line) starts the windows at 21:00; `start-night -NoAnchor` removes it. It is a flight rule of the night rather than of `control/flight-rules.json`, because night runs report through their result lines, not vrg-link | 5 |
| VM-19 ✓ | **Model, effort and cap per run.** `economy.json` `profiles` + `assign`: quality parts Opus high, `--max-budget-usd` 9; small parts (launcher, tools, weather, stack-rest, voice: under 450 kB each) and the catch-up Sonnet high, 5; the observer Sonnet medium, 5; closing runs 8. A part in `parts.json` may name its own `profile`; `-Model` / `-Effort` override all. A run stopped by its cap is marked `<id>.capped` and not retried that night. The log line names the profile; measure the saving with E5's run records before changing the numbers | 5 |
| VM-20 ✓ | **Fewer wasted turns.** `economy.json` `allow` goes into the generated settings (the deny rules still win); `node tools/night/economy.js denied <logs dir>` lists a night's denied command shapes from the result lines' `permission_denials`, to extend it from night 2's 225. Before a quality part whose test hint is a command line, the driver runs it once per worktree state (`<night>\state\baselines\`, up to 10 min) and appends the result to the prompt. Quality gets `JAVA_HOME` = `{full}\tools\jdk-21`, its `bin` on PATH and `JAVA_TOOL_OPTIONS=-Djavax.net.ssl.trustStoreType=Windows-ROOT` when that folder exists | 5 |
| VM-21 ✓ | E8 work points: `Vezerlomezo/lib/workpoint.js`, `.vrg-workpoint.json` (`vrg-workpoint` v1: pack, profile, note) in a work line's root, ignored by git. Choosing the line selects its pack and profile; **⤓ Legyen ez a sajátja** writes it (`POST /api/workpoint`, token; fixtures keep it in memory). A line with one shows ▣ in Munkavonalak | 6 |
| VM-22 ✓ | E14 Stack-first: `lib/stack.js` asks `Stack/lib/query.js` read only (`readOnly()`, 8 s, cached) for the request's anchors (`GET /api/stack?q=`); the panel under the gate ticks which ride along. A pack's `prompt.stack {inject, pick}` puts them on the ticket (`ticket.stack`), the claim returns them, and **vrg-link 0.2.0** adds them as a `prompt.compose` section (`vrg-link:stack`, scope session). Preflight: warn when inject is on without vrg-link. Fixtures: `fixtures/stack.json` | 6 |
| VM-23 ✓ | E13 telemetry: `lib/telemetry.js` reads `<full>\night\state\spend.tsv` and `logs\<role>\*.jsonl` (context per turn = input + cache read + cache write, deduped by message id; turns, cost, duration and the end from the result line; a log's year from its ledger line). **06 TELEMETRIA** (key 6): cumulative cost per role over the usage windows with their spend against the budget, each run's context as an area per role lane (a failed or capped run dashed and named), the totals and a table. Series colours are the FUI chart tokens `--fui-series-1/2`. `GET /api/telemetry?night=` | 6 |
| VM-24 ✓ | E1 + E4: `lib/agents.js` runs `claude agents --json --all` (15 s cache, never attach; folder name only) → `GET /api/agents`; cards it knows carry a terminál/háttér chip and **⧉ attach**, the rest are listed under *Háttér · claude agents* with ⧉ logs / ⧉ attach (copied, never run). Every session gets **⏵ Munkavászon** (`#s=<uuid>`, the port from the START registry), and a linked one **▸ Idővonal**: `lib/link.js` keeps its last 60 reports (`GET /api/trail?session=`), drawn as a strip with refusals, rules and the andon in the status inks | 6 |
| VM-25 ✓ | E9 karantén: a pack's target `karanten`. `Containment/profiles.json` gains `agent` (network on, clipboard off, inbox + outbox, 8 GB, 4 CPU). Preflight for a boxed pack: a local work line only (`contain` NO-GO otherwise), its HEAD goes in (`containDirty` warn: uncommitted changes stay out), `/login` inside (`containLogin`), no guard/automain/account warnings. `lib/contain.js` stages `<kit>\exchange\inbox\<id>-agent` (`git archive` of HEAD = tracked files only, the prompt, the settings, `job.json` `vrg-contain-job` v1, `contain/start.js`, a CRLF ASCII `run.cmd`), the outbox and the `.wsb` (`tools\node` and `tools\git` read-only, the outbox writable). Inside, `start.js` resolves the claude.cmd shim, runs claude once with the prompt as one argument, and writes `work.patch` (`git diff --cached --binary HEAD`), `changes.txt` and `result.json` (`vrg-contain-result` v1). The board lists the outboxes (**Karantén · Windows Sandbox**, `GET /api/contain`) and copies `git apply --3way --check`; nothing is ever applied by itself. `vrg-ticket.ps1` refuses a non-terminal ticket | 7 |
| VM-26 ✓ | E11 diktálás: the Asztal's voice (`Dashboard/shell/lib/voice.js` `createVoice`, whisper.cpp; `VRG_VOICE_ENGINE=fake` in fixtures) runs in the board's server; the Asztal's page code (`Dashboard/page/voice.js`, the worklet, the CSS) is served unchanged over `voice-bridge.js` (`window.vrg.voice` over HTTP: `GET /api/voice`, `POST /api/voice/enable\|start\|chunk\|stop\|cancel` with the token, partial and final text as `voice` events on `/api/stream`). 🎤 by the request box (and its key, F9 by default); each partial goes into the request and the Előszűrő's verdict follows it live (a gate answer superseded only by dictation is still shown) | 7 |
| VM-27 ✓ | E10 telefon-tükör: `lib/mirror.js` builds `vrg-mezo-mirror` v1 (`GET /api/mirror`): the triage counts and the 6 most urgent rows (cards + linked sessions), the page's own pack and preflight (`POST /api/mirror/preflight`, token, shown for 10 min), the night, the karantén runs; no paths, prompts or transcript lines. **Decisions**: a blocked, burning or stalled linked session → A fusson tovább (hidden until it changes) · B állítsd le ezt a kört · C állíts le mindent (the andon). `POST /api/mirror/answer` (token) re-derives the decision and refuses an answer bound to another sha. The relay's `relay-mezo.js` (`mezo.mirror` / `mezo.answer`, trusted phones, OFF unless `--mezo`; `mobile.cmd relay` turns it on) fetches the token from `/api/config` on loopback and never passes it on. The phone side: **WP M75** (`docs/mobile/WP/M75.md`) | 7 |
| VM-28 ✓ | P8 kerítés per csomag: a pack's `fence {writable, deny}` is resolved on its work line (`model.fenceResolve`: the tokens `{workpoint}` `{cwd}` `{repo}` `{full}` or an absolute Windows path; `..`, quotes, a drive root and `Backup\code` refused) and shown in the **Kerítés** panel as an editable list (+ írható, + tiltás, ×). Preflight row `fence` (NO-GO on a bad entry). The launch writes `<id>.fence.json` (`vrg-fence` v1); `vrg-ticket.ps1` checks it and sets `VRG_FENCE` in the tab. Two layers: the deny patterns go into the session's settings as `permissions.deny` (`Bash(…)`, `PowerShell(…)`), so Claude Code holds them even without the mod; **vrg-guard 0.2.0** holds the writable folders (Write, Edit, NotebookEdit; TEMP stays writable) and the deny patterns too. A broken fence file refuses writes. A karantén pack takes only the deny settings (its host paths mean nothing in the Sandbox) | 8 |
| VM-29 ✓ | P8 modblokkok: vrg-guard's rules as blocks (`ModKit/vrg-guard/blocks.json`, `vrg-modkit-blocks` v1): `ps1-ascii`, `crlf`, `dead-paths`, `registry-checks`, `move-warn` can be switched off per pack or profile (`mods.off {mod: [ids]}`, the profile's `off`); `backup-cd`, `commit-secrets` and `fence` are locked. The Modok station shows them as checkboxes under the mod; the preflight lists what is off (`blocksOff`) and warns about locked or unknown ids (`blocks`). The launch passes them as the mod's option `off` (`pluginConfigs`). An empty choice leaves the pack and its revision unchanged. No code generation | 8 |
| VM-30 ✓ | P9 telefon (M75): kit-core `Mezo.kt` (`MezoMsgs`, `MezoRules`, `vrg-mezo-mirror` v1 refused in another version), kit `ui/Decision.kt` (the A/B/C card: a letter, a note, Döntöm; reused by M74), `feature-mezo` (Sáv, Döntéskártyák, Futás, Előrepülés, Éjszaka, Karantén; 8 s on screen, 30 s behind it for the notifications), `Catalogue.MEZO` (M75, BETA), the Figyelő sheet's first row, one notification per new decision (silent at night unless blocked). JVM test against the shared fixture; the Android code is compiled by Actions | 9 |
| VM-31 ✓ | P9 indítás telefonról (MULTI-LEVEL-CONTROL §4.4, "runs approved from the phone"): **📱 Felajánlás** on the page offers the pack to the phone, only when the server's own preflight is GO with the acks given on the PC; one offer, 30 minutes (`POST /api/mirror/offer`, `GET /api/offer`). The mirror carries it as the decision `launch:<id>` (A indítsd · B még ne, the default · C vond vissza), with names and counts only. A runs `launch()` again, preflight included; a refusal leaves the offer in place (`err: 'not-go'`). The page shows the offer and the last launch from the phone with its note | 9 |
| VM-32 ✓ | P9 blokkok a többi modnak: `vrg-band` (🔒 backup-alarm, 🔒 copy-alarm, git-counts, go-line; 0.2.0) and `vrg-link` (🔒 sensor, 🔒 ticket, 🔒 andon, prompt-text, tools, stack; 0.3.0) get `blocks.json` and the `off` option; the Modok station shows them under each mod. One test keeps every mod's `blocks.json` equal to its code | 9 |
| VM-33 ✓ | P10 Átnézés, PC side (MULTI-LEVEL-CONTROL VZ-02 … VZ-04, VZ-07): `tools/control/formats.js` (`vrg-review-item`, `vrg-review-answer`, `vrg-push-manifest`, `vrg-review-applied`, v1; unknown format or newer version refused), `tools/review/push.js` (a review item per `.md`, dedupe by sha, decision rows read by the Stack's own parser with their A/B/C and default, `privacy: client` held, secrets refused; `push-to-phone.js` forwards to it), `relay-review.js` (`review.list/body/answer/seen/browse/request`, trusted phones only, answers held), `tools/review/apply.js` (a confirmed answer → the Stack write gateway → one-file commit `decision(<id>): <option> (telefonról)`, idempotent, `applied.json`). START C → N renamed Hajtómű; 4, 6, 7, 8. `docs/control/DECISIONS.md` holds CTL-Q1 … Q9 | 10 |
| VM-34 ✓ | P10 Átnézés, phone side (VZ-05, VZ-06; WP M74): kit-core `Review.kt` (+ `ReviewTest` against fixtures the PC tools made), kit `ui/MdReader.kt` (the Jegyzetek reader, moved into kit and shared), `feature-review` (list by day with kind chips, unread dots and ⚖ counts; reader with outline and font size; decision cards; offline cache and answer queue; Jegyzetek / Megosztás / Archiválás; Kérés a PC-ről), `Catalogue.REVIEW` (M74, BETA), a notification per new item | 10 |
| VM-35 ✓ | P10 Mező polish: its own ◈ glyph `mezo` (and `review` for Átnézés) in `shared/fenyjel/icons.js`, `PixelGlyphs.kt` regenerated; 🎤 dictation in the decision card's note (kit `ui/Dictation.kt`, shared with Jegyzetek) | 10 |
| VM-36 ✓ | P11 run records (MULTI-LEVEL-CONTROL VZ-09): `vrg-run` v1 in `<work root>\night\runs\<runId>\run.json` (`tools/driver/runrec.js`: lock folder + atomic replace, events start … finish/stop, run state derived from the roles), written by `run-night.ps1` and `run-driver.ps1` (`Write-NightRun`, never throws); `tools/driver/control.js` (allow-list `Mobile/catalogue/drivers.json`, `vrg-drivers` v1) and `tools/driver/serve.js` on 8817 (local only, same-origin POST); START O → D, catalog `hajtomu` | 11 |
| VM-37 ✓ | P11 night questions (VZ-08): `tools/review/nightq.js ask` from the night prompts into the run's docs folder (`vrg-night-questions` v1); `collect` at the observer's closing → NGT-Q rows under Open in `docs/night-review/DECISIONS.md`, one-file commit `night(<run>): …`, pushed to the phone (`from: driver:<run>`), ids noted in the run record | 11 |
| VM-38 ✓ | P11 phone (VZ-13, D-90): relay `driver.list/status/start/stop` (`relay-driver.js`; start/stop behind `--drivers`, which `mobile.cmd relay` passes), kit-core `Driver.kt` (+ `DriverTest` against fixtures the relay module made), Átnézés Hajtómű panel and ⚙ switches (`vrg-review-settings` v1) | 11 |
| VM-36+ | Open: CTL-Q1 … Q9 answered by the Founder (the build took the recommended answers); the Hajtómű panel on the phone (VZ-13, needs `driver.*` and the run records, VZ-09); the D-90 switches for Átnézés; VZ-08 (the night driver writes Q rows and review items itself) | 11+ |

## 8. Open decisions

*A is recommended.*

| # | Question | A | B | C |
|---|---|---|---|---|
| VM-Q1 | Is the "other line" the multi-level control / night driver (Hajtómű, fence, worktrees)? | **Yes**, as above | It is another line (name it) | Both that and the Path view |
| VM-Q2 | Where it lives | **A standalone page + server (`Vezerlomezo/`), later embedded in the Asztal's Vezérlő** | Asztal pane only (Electron) | Stack `control.html` as MULTI-LEVEL-CONTROL planned |
| VM-Q3 | Relation to MULTI-LEVEL-CONTROL's L5 Vezérlőterem | **This page is the Vezérlőterem's PC surface; L3–L5 lanes join it later** | A separate tool beside it | Replace that plan |
| VM-Q4 | Name | **Vezérlőmező** | Vezérlőterem | Irányítótér |
| VM-Q5 | The Kokpit inside it | **Its engine and a compact switch view; the full board as an overlay (same code)** | Redraw every switch in FUI | Only a link out to the Kokpit |
| VM-Q6 | How far P1 launches | **Compose, preflight, copy the command / save the pack; nothing is started** | P1 already starts a WT tab via a ticket | — |
| VM-Q7 | The main object | **The iso Munkapont stack (where it runs), the Útvonal as the spine** | The Útvonal as the main object | A node graph of everything |
| VM-Q8 | START / port / catalog | **Server Z, port 8820, catalog `vezerlomezo` (dev, beta)** | Another key: say which | Under P (Kokpit) as a second action |
| VM-Q9 | UI language | **Hungarian labels; mono tags in caps (FUI rule 3)** | English | Toggle |
