# Vezérlőmező — the AI control field (P1)

One page that answers, before a Claude session starts: **where** it runs, **what** it is asked, **how** it starts — and
shows **what is running** now. It joins the Kokpit (prompt dressing), the Előszűrő (context gate), the work-line control
(main checkout, worktrees, the free folder, cloud branches), the ModKit mods and the session watcher. The plan, the
decisions (VM-Q1 … VM-Q9, all A) and the later phases are in [`docs/control/VEZERLOMEZO.md`](../docs/control/VEZERLOMEZO.md).

```
node Vezerlomezo/serve.js                 http://localhost:8820   (START → O → Z)
node Vezerlomezo/serve.js --fixtures      a demo H: day from fixtures/ — runs anywhere, the cloud included
node Vezerlomezo/test/verify.js           lint + node tests + headless page checks (Playwright)
```

**P1 starts nothing.** INDÍTÁS (or Enter at GO) copies the command; you paste it into a terminal, then paste the prompt
(⧉ Prompt). The only write is a launch pack (`control/launch/<id>.json`, the old copy goes to `_previous/` first).

## The zones

| Zone | Key | What it shows | Source |
|---|---|---|---|
| 00 HELYZET | — | master caution (alarms), work copy · branch · ↑ahead · changes, the work point, host, accounts, Divergencia | `lib/situation.js`, `lib/worklines.js` |
| 01 HOL | 1, M | the work point as five stacked iso slabs (machine → root → repo/worktree → branch → folder), the work lines, the fence | `lib/worklines.js`, FUI iso |
| 02 MIT | 2, /, K | launch pack, the request, the Előszűrő's verdict, the Kokpit's switches (level, presets, ⇱ the full Kokpit), the Útvonal | `PromptHarness` engine + path, `Prefilter` |
| 03 HOGYAN | 3, Enter | account, model, target, the Autonómia × Mélység pad (permission mode × effort), mods, Előrepülés (Go / No-Go), the command | `model.js` |
| 04 FUTÁS | 4 | session cards (waiting on a permission first) with ⏵ Munkavászon, the linked sessions and their Idővonal, *Háttér · claude agents*, the night driver's roles, the top Divergencia signals | `SessionWatch`, `claude agents`, `lib/link.js`, `tools/night`, `tools/divergence.js` |
| 05 TANULÁS | 5 | measured packs, run verdicts, proposals (P4) | `lib/runs.js`, `lib/learn.js` |
| 06 TELEMETRIA | 6 | one night: cost per role over the usage windows, context per run, totals, a table | `lib/telemetry.js`, `<full>\night` |

Ctrl+K opens the command palette; Esc closes any overlay. The full Kokpit (K) is the very same `cockpit.js`, mounted on this
board's workspace: what you change there is here when you come back.

**Előrepülés.** Every check is GO, FIGY (warning), NO-GO or INFO. A NO-GO (no request, a missing or BACKUP work point)
blocks; a warning (uncommitted changes, auto mode on `main`, the Előszűrő disagreeing with the folder, no vrg-guard …)
holds until you press *Tudomásul*. GO enables INDÍTÁS.

## Launch packs — `vrg-launch` v1

`control/launch/*.json`, reviewed and versioned in the repo. A pack holds tokens, never a machine's paths:

```json
{ "format": "vrg-launch", "version": 1, "id": "go-mobile", "title": "GO MOBILE · folytatás",
  "workpoint": { "kind": "repo", "worktree": null, "cwd": "." },
  "prompt": { "workspace": { "format": "vrg-harness-workspace", "version": 1, "…": "…" }, "gateMode": "auto" },
  "session": { "account": "A", "model": "opus", "effort": "high", "permissionMode": "default", "target": "terminal" },
  "mods": { "use": ["vrg-guard", "vrg-band"], "load": "installed" },
  "fence": { "writable": ["{workpoint}"], "deny": ["git push --force*", "git reset --hard*"] } }
```

`worktree: null` is the main checkout; `kind: "free"` is `Full\home\claude-free` (no CLAUDE.md). `bypassPermissions` is never
accepted; a `cwd` with `..` or an absolute path falls back to `.`; a file of another format is listed as refused, never read.

## Files

| File | Role |
|---|---|
| `serve.js` | loopback server (Host check, JSON-only POST, whitelisted static files), `--fixtures`, env `VRG_MEZO_PORT`, `VRG_WORK_ROOT`, `VRG_BACKUP_ROOT`, `VRG_MEZO_PACKS` |
| `model.js` | the pure model, shared by page and server: packs, pad, command, Modok station, preflight, verdict |
| `lib/worklines.js` · `situation.js` · `packs.js` · `sources.js` | git work lines · the Helyzet strip · packs on disk · the other tools read through their own modules |
| `index.html` · `mezo.css` · `mezo.js` | the page (FUI: colour = status only; `mezo.css` has no literal colour) |
| `fixtures/` | a demo H: day (dirty main, two worktrees, a prunable one, the free folder, three cloud branches, a session waiting on a permission) |
| `lib/launch.js` · `lib/link.js` | P2: launch tickets · the vrg-link sessions and the andon |
| `lib/rules.js` · `lib/lanes.js` | P3: flight rules · work lanes (the triage and the merge checklist are in `model.js`) |
| `lib/runs.js` · `lib/learn.js` | P4: revisions and run records · proposals |
| `lib/workpoint.js` · `lib/stack.js` · `lib/telemetry.js` · `lib/agents.js` | P6: work point files · Stack anchors · night telemetry · `claude agents` |
| `lib/contain.js` · `contain/start.js` · `voice-bridge.js` · `lib/mirror.js` | P7: the karantén staging · the bootstrap inside the Sandbox · the Asztal's voice over HTTP · the phone's mirror |
| `test/` | `model.test.js`, `lib.test.js`, `serve.test.js`, `launch.test.js`, `link.test.js`, `rules.test.js`, `lanes.test.js`, `learn.test.js`, `p6.test.js`, `p7.test.js`, `p8.test.js`, `p9.test.js` (`node --test Vezerlomezo/test/*.test.js`), `verify.js` (all of it + headless) |

## P2: launch, link, andon

- **Indítás** (Enter at GO, target terminal): the server checks the token from `/api/config` and runs the preflight again with its
  own work lines, then writes `H:\VRG\Full\control\tickets\<id>.json` (outside the repo; no prompt in it), `<id>.prompt.md` and `<id>.settings.json`
  (`{ effortLevel }`) and starts `launcher/vrg-ticket.ps1 -Ticket <path>`, which checks everything again (allow-lists, the folder is
  not the backup, plugins only from `ModKit`) and opens a Windows Terminal tab with `VRG_TICKET` set. Off Windows and with
  `--fixtures` it is a dry run (the ticket is written, nothing starts). The Indítások list shows JEGY → ELINDULT → ÁTVÉVE.
- **vrg-link** (`ModKit/vrg-link`): in the new session it claims the ticket's prompt once and submits it (if the mod is missing,
  the prompt is on the clipboard). Every session with the mod reports to `POST /api/link`; the page gets them over
  `GET /api/stream` (SSE) in 04 FUTÁS · Kapcsolt.
- **Andon**: ■ Állj on a working session, or ■ MINDENT LEÁLLÍT, sends `POST /api/andon` (token); the mod's next report (≤ 5 s)
  gets the stop and aborts the running main-loop turn. A stop for a turn that ended on its own is dropped.
- **Mod profiles**: `ModKit/profiles/*.json`; the Profil picker sets the pack's mods and how they load.
- **Asztal**: the Vezérlő pane's **Vezérlőmező ›** button opens this page (main starts the server).

Tests: `test/launch.test.js`, `test/link.test.js`, `launcher/test/ticket-selftest.ps1` (Windows), `claude plugin test ModKit/vrg-link`.

## P3: steer many

- **Triage** (E3): every session card and linked session gets one colour, in the order to look: VÁR RÁD / TILTÁSOK (blocked) →
  ÉGET (context ≥ 80 % or cost ≥ budget) → BEÁLLT (working, no signal for 10 min) → LEÁLLÍTÁS… → FUT → KÉSZ → ÁLL. The 04 meta line
  counts the ones that need a look. Thresholds: `triage` in `control/flight-rules.json`.
- **Flight rules** (E6): `control/flight-rules.json` (`vrg-flight-rules` v1). Each rule is a metric (`turnMin`, `idleMin`,
  `turnTools`, `turnRefusals`, `turns`), a threshold and an action: `stop` aborts the turn through vrg-link (the andon), `warn`
  shows the note in the session. Checked at every report (≤ 5 s), at most once per turn. 04 FUTÁS · Repülési szabályok: on/off,
  threshold, Mentés. In `--fixtures` the rules are a copy in the temp folder.
- **Work lanes** (E2): 01 HOL · `+ Új munkavonal` makes branch `wt/<name>` and worktree `.claude/worktrees/<name>` from `main`
  (dry run in fixtures). A worktree line shows **Összefésülés a mainbe**: clean, commits ahead / behind main, main clean, tests (by
  hand), and the merge / remove / branch-delete commands to copy. The board never merges.

## P4: learn

- **Measured packs** (E5): a pack's revision (rev) is a hash of its configuration, not of the request text, so one preset on two
  tasks is one rev. It goes on the launch ticket, and the pack is kept once as `H:\VRG\Full\control\runs\packs\<id>@<rev>.json`.
  Every launched session that vrg-link reports keeps `control\runs\<ticket>.json` (`vrg-launch-run` v1) current. **05 TANULÁS ·
  Mérés** shows the current pack's revisions side by side (runs, tests green, rework, turns, tools, refusals, minutes, Ft). Under
  **Futások**, ✓ / ✗ / ↻ record the verdict.
- **Proposals** (E12): from the newest 20 runs, the flight rules and Divergence. Kinds: SZABÁLY (loosen a time rule that keeps
  firing), KAPCSOLÓ (turn a Kokpit switch on in a pack), VISSZA (put back the revision that did better), DÖNTÉS (a question for the
  decision log). **Elfogad és alkalmaz** changes the file (the old pack goes to `_previous/`), **Elvet** records the no, and
  **⧉ Q-sor** copies a row for `Stack/DECISIONS.md` (written only through the Stack's gateway).
- In `--fixtures` the runs start from `fixtures/runs/` (two revisions of go-mobile, the newer one worse) in a temp folder.

## P6: context and sight

- **Work point** (E8): a work line's root may hold `.vrg-workpoint.json` (`vrg-workpoint` v1: pack, profile, note; ignored by
  git). Choosing the line selects that pack and ModKit profile; **⤓ Legyen ez a sajátja** writes the current ones
  (`POST /api/workpoint`). Lines with one show ▣ in Munkavonalak.
- **Stack-first** (E14): under the gate, the request's VRG Stack anchors (`GET /api/stack?q=`, read only through
  `Stack/lib/query.js`; without `Stack/out` the panel says so). Tick *a munkamenet kapja* and the anchors to send: they go on the
  ticket (`prompt.stack` in the pack), and vrg-link 0.2.0 adds them to the session's system prompt (`prompt.compose`).
- **Telemetry** (E13): 06 TELEMETRIA reads `<full>\night\state\spend.tsv` and the run logs. A night is named by its morning
  (12:00 to 12:00). The cost plot steps at each finished run, the bands are the usage windows with `$spent / $budget`; the context
  plot is one lane per role, a dashed run ended badly (capped, error). Every mark has a tooltip; *Táblázat* lists the runs.
- **Sessions** (E1, E4): `claude agents --json --all` (`GET /api/agents`, 15 s) marks the cards it knows and lists the others
  under *Háttér*; ⧉ attach / ⧉ logs copy the command (the board never attaches). ⏵ Munkavászon opens SessionCanvas at
  `#s=<uuid>` (start it with START O → N). A linked session's **▸ Idővonal** draws its last 60 vrg-link reports
  (`GET /api/trail?session=`).
- Fixtures: `fixtures/stack.json`, `fixtures/night-telemetry/` (night 2026-12-03, 11 runs, one capped), `fixtures/agents.json`.

## P7: reach

- **Karantén** (E9): a pack's *Hol* = **karantén VM** runs the request in Windows Sandbox (the Containment kit's `agent`
  profile: network on, clipboard off). The work line's HEAD goes in as a `git archive` (tracked files only; uncommitted changes
  stay out, a warning says so); `tools\node` and `tools\git` are mapped read-only; no credential crosses, so the first step
  inside is `/login`. `contain/start.js` runs claude once and leaves `work.patch`, `changes.txt` and `result.json` in the
  outbox. **Karantén · Windows Sandbox** lists the runs and copies `git apply --3way --check "<patch>"`; nothing is applied by
  itself. A free folder or a cloud branch is NO-GO. Off Windows and in fixtures the staging is a dry run.
- **Diktálás** (E11): 🎤 by the request box turns on the Asztal's dictation (whisper.cpp, the same settings); hold the key (F9
  by default) or tap 🎤 to record. The words go into the request as they come and the Előszűrő's verdict follows them live.
  The engine runs in this server (one whisper-server, closed with the board); fixtures use the fake engine.
- **Telefon-tükör** (E10): `GET /api/mirror` (`vrg-mezo-mirror` v1) is the board as the phone sees it: the triage counts, the
  6 most urgent rows, this page's pack and preflight (the page reports them), the night and the karantén runs, and the
  **decisions**: a stuck linked session → A fusson tovább · B állítsd le ezt a kört · C állíts le mindent, each answer bound to
  the sha shown. The relay passes it on behind `--mezo` (`relay-mezo.js`; `Mobile\mobile.cmd relay` turns it on). The phone
  side is WP M75 (`docs/mobile/WP/M75.md`).
- Fixtures: `fixtures/contain/` (a finished run with a patch, one still running).

## P8: fences and blocks

- **Kerítés** per pack: the pack's `fence.writable` (folders, as tokens `{workpoint}`, `{cwd}`, `{repo}`, `{full}` with an
  optional sub-path, or an absolute Windows path) and `fence.deny` (command patterns, `*` = anything) are resolved on the
  chosen work line and listed in the Kerítés panel; + írható / + tiltás add, × removes. A `..`, a quote, a drive root or
  `Backup\code` is refused (▲, preflight `fence` NO-GO). An empty writable list means a read-only session.
- At launch the fence goes two ways: `<id>.fence.json` (`vrg-fence` v1, `VRG_FENCE` in the tab) for **vrg-guard 0.2.0**, which
  refuses Write / Edit / NotebookEdit outside the writable folders (TEMP stays writable) and a denied command; and
  `permissions.deny` (`Bash(…)`, `PowerShell(…)`) in the session's settings, which Claude Code holds even without the mod.
  A karantén pack gets only the deny settings.
- **Blocks**: vrg-guard's rules are blocks (`ModKit/vrg-guard/blocks.json`). Under the mod in the Modok station, untick one to
  switch it off for this pack (`mods.off`); a profile can carry `off` too. The locked ones (🔒 `backup-cd`, `commit-secrets`,
  `fence`) stay on. The preflight lists what is off; the launch passes it as the mod's `off` option.

## P9: the phone

- **Mező** (VRG Mobile, WP M75): the mirror on the phone, with its decisions answered there. Built in `Mobile/android`
  (kit-core `Mezo.kt`, kit `ui/Decision.kt`, `feature-mezo`).
- **📱 Felajánlás** (by ▶ INDÍTÁS): offers this pack to the phone for 30 minutes, if the server's own preflight is GO with the
  warnings you acknowledged. The phone's Mező shows an INDÍTÁS card: A starts it here (the whole launch again, preflight
  included), B not yet (the default), C withdraws it. Pressing the button again (📱 Visszavonás) withdraws it on the PC. The line
  under the buttons says what is offered, or which pack the phone started last and its note. The phone never sees the request.
- **Blocks for every mod**: vrg-band and vrg-link have `blocks.json` too, so the Modok station lists blocks under each of them.

## P10: the review loop (Átnézés, M74)

- **Push to the phone**: `node tools/review/push.js <file.md> …` (START C → N → 4 the morning set, 6 `docs/control/DECISIONS.md`).
  Each file becomes a review item in `H:\VRG\Full\inbox\review`; a decisions file carries its open Q rows as A/B/C cards.
- **Answer on the phone**, in VRG Mobile's Átnézés (the same decision card as the Mező, now with 🎤). The answer is held on the PC.
- **Confirm on the PC**: START C → N → 7 lists what waits, 8 writes it under its question through the Stack's write gateway and
  commits that file alone (`node tools/review/apply.js --all`).
- The Mező has its own ◈ glyph on the phone.

## P11: the night driver seen and steered

- **Run records**: every night run writes `vrg-run` v1 into `H:\VRG\Full\night\runs\<runId>\run.json` (`tools/driver/runrec.js`;
  `node tools/driver/runrec.js show` lists them).
- **Hajtómű server**: START O → D, `http://127.0.0.1:8817`: the runs, their parts, start tonight, stop (`tools/driver/serve.js`).
- **On the phone**: Átnézés → *Hajtómű ›* shows the same; start/stop when the relay runs with `--drivers`. ⚙ holds the switches.
- **Night questions**: a run asks with `tools/review/nightq.js ask`; the closing turns them into NGT-Q rows in
  `docs/night-review/DECISIONS.md` and sends the file to the phone; answers come back through START C → N → 8.

## Next (from the plan)

The CTL decisions (`docs/control/DECISIONS.md`, answerable from the phone now); VZ-10 (shell fence + probe), VZ-11 (Kokpit Hajtómű
tab), VZ-14 (the programme scheduler), VZ-17 (Stack `driver` stage).
