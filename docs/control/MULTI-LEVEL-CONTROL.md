# Többszintű vezérlés — multi-level control for the VRG toolset

*Design suggestion and review, 2026-11-30, written by the design fork of the night-review setup session for a later
implementation session. Nothing here is built yet beyond the two milestones in §5. Body in English, UI names in
Hungarian, as the rest of the repo. Decisions are `CTL-Q…` (§7), work packages `VZ-…` (§6).*

---

## 0. The Founder's patterns this design follows (and where they come from)

The design is written in the Founder's own grammar, so it can be judged by the rules already in use rather than new ones.

| Pattern | Where it is stated | How this design applies it |
|---|---|---|
| **START is the front door**: a tool not in `launcher/vrg-menu.json` does not exist; keys stay stable | `CLAUDE.md` § START | Every level gets a START path (C → N stays N); the catalog gets an entry per unit |
| **Levels and switches**: Alap / Haladó / Pro in the Kokpit; catalog levels `user < dev < all`; *every feature on its own switch* | `PromptHarness/README.md`; `launcher/vrg-catalog.json`; D-90 in `docs/mobile/DECISIONS.md` | The control levels are literal levels; each surface part is switchable; the Founder-facing parts are `user`, the machinery `dev` |
| **Decisions as A/B/C with a recommended default**, answered in one place, written back only with approval | `docs/council/DECISIONS.md`; Stack Q layer, `Stack/decisions.html` + `Stack/lib/edit.js` (write gateway, diff + hash) | Every open question a run raises becomes a Q-layer row; the phone answers through the same gateway |
| **`{ format, version }` on every new file format**, the reader refuses unknown formats | `CLAUDE.md` (the Founder's ruling, 2026-11-26) | Six new formats, all `vrg-*` v1 (§3.1) |
| **Nothing is lost**: backups mirror, archive before overwrite, removed board items go to `_removed` | `CLAUDE.md` § BACKUP; M12 | Runs and review items are never deleted, only archived; answers are append-only |
| **Work packages with IDs, BETA → LIVE states**, one WP at a time | `GO-MOBILE.md`, `docs/mobile/WP/M*.md` | `VZ-` packages with acceptance checks; every surface starts BETA |
| **The Council (Westworld roles), budget classes G0–G3**; the Founder owns push / publish / send / delete / seats | `docs/council/03_COUNCIL-CHARTER.md` §3–§4, `ROSTER.md` | Owners per package; an all-night run is G3 (the Founder approves); the vacant Narrative seat (Lee) is offered the programme level |
| **The phone never runs a string from the phone**: allow-lists built on the PC, M2 trust, one-shot tickets | M11 Indítópult, M12 Átadás, M22 Claude | The review/decision channel and driver control use the same rules |
| **Hand-over prompts** when work continues elsewhere | `CLAUDE.md` § Handing a workline | §8 |
| **Reuse before build**: share the parser as a module rather than copying it | M11 ("share it as a module rather than copying"), M69 (one source for phone and Desktop) | Each level names the existing piece it extends (§1 table, last column) |
| **Protocols become tooling** | tonight's request; `tools/night/PROTOCOLS.md` | The top level is the loop that turns protocols into presets and drivers (M7) |

---

## 1. Executive summary and the levels

**Summary.** The Kokpit dresses one prompt (milestone 1). Tonight's driver runs many dressed prompts unattended, with
roles, a fence, retries and a morning hand-off (milestone 2). This design chains the two into one model and adds three
levels on top. The **Ütemterv** (programme) plans driver runs across nights against a budget. The **Átnézés** loop
puts reports and decisions on the phone and carries the Founder's answers back. The **Vezérlőterem** (control room)
shows all levels in one place on the PC. The first thing to build (milestone 3) is the Átnézés loop. It is what the
Founder asked for on 2026-11-30, it is useful every day, and it is the missing return path: today a run can report
but nobody can answer it except at the PC.

| Level | Hungarian name | What is controlled | Who or what controls it | PC surface | Phone surface | What exists already |
|---|---|---|---|---|---|---|
| L0 | **Kapcsoló** (switch) | One rule or method line | The Founder, by toggling | Kokpit sections | (M74, read-only list of a preset's switches) | Kokpit switches, conflicts, Path view (WP-68) |
| L1 | **Promptlap** (prompt sheet) | One dressed prompt: role, context, rules, method, output | Kokpit presets (`vrg-harness-preset` v1) | Kokpit | — | Kokpit, presets and workspace files, "Prompts in sequence" |
| L2 | **Munkamenet** (session) | One Claude run: model, effort, permission mode, settings, fence, sentinel, timeout | The driver, or the Founder via START C / M22 | START C, Asztal Ügynökök | M22 Claude (Remote Control) | `claude -p` per part in `run-night.ps1`; M22 starts RC sessions |
| L3 | **Hajtómű** (driver run) | A queue of sessions in roles, over worktrees, to a deadline, with a closing run | A driver spec (`vrg-driver` v1) | START C → N, Kokpit Hajtómű tab, Vezérlőterem | Átnézés (status), Indítópult (start/stop by allow-list) | `tools/night/` (milestone 2); `tools/driver/` queued tonight |
| L4 | **Ütemterv** (programme) | Which driver runs, on which nights, in what order, within what budget; part priorities from the Stack | A programme file (`vrg-programme` v1), approved by the Founder | Vezérlőterem Ütemterv lane | Átnézés: approve or skip a night | Nothing; resumable done marks make it possible |
| L5 | **Vezérlőterem / Átnézés** (control surface) | Decisions, approvals, steering across all levels | The Founder | Stack `control.html` + `decisions.html`, Asztal | **M74 Átnézés** (new): read `.md`, decide A/B/C, comment, push targets | Döntésnapló (Q layer, write gateway), M10 inbox, M12 board, M69 reader |

A level only ever drives the level below it. Everything a level produces (a report, a question, a run record) flows
up to L5, which is the only place decisions are taken.

---

## 2. The chain: one shared model

One model runs through all levels:

**preset → task template → part → run → programme**

- A **preset** (L1) is a Kokpit switch set. It already serialises as `vrg-harness-preset` v1.
- A **task template** is a preset rendered to text with `{{PLACEHOLDERS}}` kept. It is what `task-*.md` and
  `prompt-*.md` are today, but generated from a preset instead of hand-written.
- A **part** is one unit of work: an id, paths, a test hint, the template to use and the role that runs it.
- A **run** (L3) is a driver spec plus a queue of parts plus a deadline. Its record is `vrg-run` v1.
- A **programme** (L4) is an ordered set of runs with nights, a budget and a policy for priorities.

```
                 L5  VEZÉRLŐTERÉM (PC)  ◄──────────────►  ÁTNÉZÉS M74 (phone)
                      ▲  decisions, approvals,               ▲  read .md, A/B/C, comment
                      │  run status, briefings               │
          answers ────┼──────────────────────────────────────┘  (relay review.* over M2 trust)
          (Q layer,   │
          edit gateway)
                      │ reports, NIGHT-Q rows, run records
 L4  ÜTEMTERV  ───────┤  vrg-programme: nights × runs × budget, parts ranked from the Stack
                      │      │ starts (G3 approved)
 L3  HAJTÓMŰ   ───────┤  vrg-driver spec ──► run-driver.ps1 ──► vrg-run record (H:\VRG\Full\night\runs\<id>)
                      │      │ one fresh session per part, roles in worktrees, fence + deny, closing run
 L2  MUNKAMENET ──────┤  claude -p  --permission-mode auto --permission-prompts none --settings <generated>
                      │      │ prompt = header + task template, filled
 L1  PROMPTLAP  ──────┤  Kokpit preset (vrg-harness-preset) ──export──► task template (vrg-task-template)
                      │
 L0  KAPCSOLÓ   ──────┘  Kokpit switches, conflicts, Path view stations
```

Upward flows: run logs become Stack U-layer sessions, run records become `driver:` nodes, `NIGHT-Q` rows become Q nodes,
reports become review items. Downward flows: an answered Q row can unblock a part (a part may declare `blockedBy:
["NGT-Q3"]`), an approved programme night starts a run, and a protocol promoted from a META-LOG becomes a Kokpit switch
or preset (the M7 loop).

---

## 3. Back-end design

### 3.1 File formats (all open with `{ "format", "version" }`; readers refuse unknown formats)

| Format | Lives in | Written by | Read by |
|---|---|---|---|
| `vrg-harness-preset` v1 (exists) | Kokpit workspace / exported files | Kokpit | Kokpit, template export |
| `vrg-task-template` v1 | repo `control/templates/*.json` (with a `.md` body beside it) | Kokpit export, hand | driver |
| `vrg-driver` v1 | repo `control/drivers/<id>.json` (the night review: `night-review.json`) | `new-driver.js`, Kokpit Hajtómű tab, hand | `run-driver.ps1`, Vezérlőterem, relay |
| `vrg-run` v1 | `H:\VRG\Full\night\runs\<runId>\run.json` (outside the repo, shared by every checkout) | the driver, appending | Vezérlőterem, Stack, Átnézés |
| `vrg-programme` v1 | repo `control/programmes/<id>.json` | the Founder (via Vezérlőterem) or Bernard | the scheduler |
| `vrg-review-item` v1 | `H:\VRG\Full\inbox\review\items\<id>.json` + the `.md` copy | push tool, driver closing step | relay, phone |
| `vrg-review-answer` v1 | `H:\VRG\Full\inbox\review\answers\<id>-<n>.json` (append-only) | relay, from the phone | write-back job, Vezérlőterem |
| `vrg-push-manifest` v1 | `H:\VRG\Full\inbox\review\manifests\<stamp>.json` | push tool | push tool (dedupe), audit |

Repo holds **definitions** (templates, specs, programmes: reviewed, versioned, merged). `H:\VRG\Full\night` holds
**state** (runs, logs, done marks, generated settings), shared by `main` via START and any worktree, as tonight's
2026-11-30 change already does. `H:\VRG\Full\inbox\review` holds **traffic** between PC and phone, next to M12's
`inbox\board` and for the same reason: client material never lands in the repo.

**`vrg-driver` v1** (shape):

```json
{
  "format": "vrg-driver", "version": 1,
  "id": "night-review", "title": { "hu": "Éjszakai átnézés", "en": "Night review" },
  "defaults": { "model": "opus", "effort": "high", "fallbackModel": "sonnet", "partTimeoutMin": 110,
                "permissionMode": "auto", "permissionPrompts": "none", "sentinel": "NIGHT-DONE {{PART_ID}}" },
  "deadline": { "until": "07:00", "closingReserveMin": 25 },
  "retry": { "failures": 3, "failWaitMin": 3, "limitWaitMin": 20, "limitPattern": "(?i)usage limit|rate.?limit|429|overloaded" },
  "roles": [
    { "id": "quality", "worktree": "night-quality", "branch": "wt/night-quality", "from": "main",
      "header": "prompt-quality.md", "writable": ["{worktree}"], "readable": ["{role:observer}/docs/night-review/observer"],
      "deny": ["git push*", "git merge*", "git rebase*", "git checkout*", "git stash*", "gh *"],
      "opening": [ { "id": "driverkit", "template": "task-quality-driverkit.md", "once": true, "timeoutMin": 160 } ],
      "parts": "parts.json", "partTemplate": "task-quality-part.md",
      "closing": [ { "id": "catchup", "template": "task-quality-catchup.md", "perNight": true },
                   { "id": "summary", "template": "task-quality-summary.md", "perNight": true, "final": true } ],
      "signals": { "finished": "quality.finished" } },
    { "id": "observer", "worktree": "night-observer", "branch": "wt/night-observer", "from": "main",
      "header": "prompt-observer.md", "writable": ["{worktree}/docs/night-review/observer"],
      "opening": [ { "id": "overview", "template": "task-observer-overview.md", "perNight": true } ],
      "parts": "parts.json", "partTemplate": "task-observer-part.md",
      "closing": [ { "id": "synthesis", "template": "task-observer-synthesis.md", "perNight": true, "final": true,
                     "waitFor": "quality.finished" } ],
      "after": [ { "push": { "files": ["99-MORNING.md", "99-META-PROTOCOLS.md", "{role:quality}:00-SUMMARY.md"],
                             "kind": "brief", "until": "11:00" } } ] }
  ],
  "placeholders": ["WORKTREE", "OBS_DIR", "QUAL_DIR", "PART_ID", "PART_TITLE", "PATHS", "TEST", "NN", "TOTAL", "ATTEMPT"],
  "budgetClass": "G3"
}
```

**`vrg-run` v1** is one per run and is appended as the run goes (`fsx.writeAtomic`, as the Stack writes):

```json
{ "format": "vrg-run", "version": 1, "id": "2026-11-30-night-review", "driver": "night-review", "specSha": "…",
  "approvedBy": { "decision": "VZ-RUN-2026-11-30", "at": "…" },
  "state": "running", "until": "2026-12-01T07:00", "roles": {
    "quality": { "state": "running", "current": "planner-src", "parts": {
      "driverkit": { "state": "done", "attempts": 1, "sessions": ["81e0d061-…"], "turns": 214, "costUsd": 0, "commits": ["…"],
                     "report": "docs/night-review/quality/DK-driverkit.md" } } } },
  "limits": [ { "role": "quality", "at": "…", "waitMin": 20 } ],
  "decisions": ["NGT-Q1", "NGT-Q2"], "pushed": ["manifest:2026-12-01-0705"] }
```

**`vrg-review-item` v1**, the unit the phone shows:

```json
{ "format": "vrg-review-item", "version": 1, "id": "ri-20261201-0705-morning",
  "kind": "brief",                        // brief | report | decision | plan | log
  "title": "Reggeli összefoglaló — 2026-12-01", "source": { "repo": "planner", "branch": "wt/night-observer",
  "path": "docs/night-review/observer/99-MORNING.md", "commit": "…" },
  "body": { "file": "items/ri-20261201-0705-morning.md", "sha256": "…", "bytes": 18234 },
  "decisions": [ { "id": "NGT-Q3", "question": "…", "options": [ { "key": "A", "text": "…", "default": true },
                   { "key": "B", "text": "…" }, { "key": "C", "text": "…" } ], "file": "docs/night-review/DECISIONS.md", "line": 14 } ],
  "from": "driver:2026-11-30-night-review", "at": "…", "privacy": "internal"   // internal | client (never pushed by default)
}
```

**`vrg-review-answer` v1** is bound to the exact text the Founder saw:

```json
{ "format": "vrg-review-answer", "version": 1, "item": "ri-…", "itemSha": "…", "decision": "NGT-Q3", "option": "B",
  "note": "csak a Planner részre", "device": "<paired device id>", "at": "…", "nonce": "…" }
```

**`vrg-push-manifest` v1** records what was pushed: the item ids, their shas and the target (`review` | `board` | `notes`).
The push tool dedupes by sha against it, as `push-to-phone.js` does today with `pushed.json`, which it replaces.

### 3.2 Services and endpoints

**Relay additions** (`Planner/projects/varler-planner/tools/relay-review.js`, a module like `relay-board.js`, wired in
`phone-relay-server.js`). Trusted (M2-paired) phones only, over the existing WebSocket; bodies are fetched by one-shot
ticket (128-bit, 60 s, in a header), exactly as M12 does:

| Message | Direction | Does |
|---|---|---|
| `review.list {since}` | phone → PC | item headers since a cursor (no bodies) |
| `review.ticket {id}` → `GET /review/body/<id>` | phone → PC | the `.md`, `Content-Type: text/markdown; charset=utf-8`, `nosniff`, `no-store` |
| `review.answer {item, itemSha, decision, option, note, nonce}` | phone → PC | refused unless the item exists, its sha matches, the decision belongs to the item, the option is one of its keys, and the nonce is unused; writes a `vrg-review-answer`; replies `review.answered {state}` |
| `review.seen {id}` | phone → PC | marks seen (only for the Vezérlőterem's "olvasatlan" count) |
| `review.request {root, rel}` | phone → PC | asks the PC to push a `.md` from an allow-listed root (`Mobile/catalogue/review-roots.json`: `docs/`, `{full}\night`, `GO-*.md`); the path is resolved on the PC and must stay in the root |
| `{type:'review', payload:{id, kind, title}}` | PC → phone | new item; also lands in M10 as `review:<id>` |
| `driver.list` / `driver.status {run}` | phone → PC | the specs in `Mobile/catalogue/drivers.json` and the current `vrg-run` summaries |
| `driver.start {driver, until}` / `driver.stop {run}` | phone → PC | only allow-listed driver ids, `until` matched against `^\d{2}:\d{2}$`, started detached through the same `start-night.cmd` path; stop writes the STOP file. Off unless the relay runs with `--drivers` (as `--claude` gates M22) |

**Kokpit server** (`PromptHarness/serve.js`, port 8816): adds `GET/PUT /api/templates` and `/api/drivers` that read and
write `control/templates` and `control/drivers` in the repo, with the Stack's write-gateway rule: preview a diff,
apply with its hash, refused if the file changed. Exports stay available as downloads when the Kokpit runs from `file://`
in the Asztal.

**Driver control** (`tools/driver/serve.js`, port **8817**, free in `vrg-menu.json` today; `check-start` verifies): local
only (`isLocal` + `isLocalHost` + same-origin POST, the M12 rule). `GET /api/runs`, `GET /api/runs/<id>`,
`POST /api/runs {driver, until}`, `POST /api/runs/<id>/stop`, `GET /api/drivers`. The Vezérlőterem and Asztal call it;
the relay's `driver.*` messages call the same module in-process. It does not have to run all night: the driver
processes are independent and the API only reads their records.

**Write-back job** (`tools/review/apply.js`): reads new `vrg-review-answer` files and, for each, calls the Stack's
`lib/edit.js` preview/apply for that Q row (the one-line answer written in the file's own style, hash-guarded), then
commits that file alone on `main` with `decision(<id>): <option> (telefonról)` once CTL-Q1 allows it, and appends a
ledger line for Clementine. It is idempotent: an answer already applied is skipped by its id.

### 3.3 State machines

**Run** (`vrg-run.state`):

```
planned ─approve(G3)→ queued ─start→ running ─┬─ part ok → running (next part)
   │                                          ├─ limit → waiting-limit ─(20 min)→ running
   │                                          ├─ 3 failures on a part → running (part = failed, next part)
   │                                          ├─ deadline | STOP → closing
   │                                          └─ crash → (supervisor) running, attempts carried
   └─ skip → skipped                closing ─final runs done→ done   |  closing ─time up→ done-partial
```

**Part**: `pending → running → done | failed(n) | skipped(deadline|stop|blocked:<Q-id>)`. A `blocked` part
becomes `pending` again when its Q row is answered.

**Review item**: `drafted → pushed → seen → answered → applied | superseded | archived`. A changed body makes a
new item version (new sha). Answers to the old sha are kept but marked `stale`, and the phone is told.

**Decision (a Q row)**: `open → default-A (the row's own default) → answered(phone|pc) → applied (written + committed)`.
An answer is never applied twice. A second answer from another device becomes a conflict row in the Döntésnapló, and
nothing is overwritten.

### 3.4 Concurrency and usage limits

- **One writer per worktree** (the charter's "one writer" rule): a lock file `H:\VRG\Full\night\locks\<worktree>.lock`
  with pid and run id; a second driver on the same worktree refuses to start.
- **Shared limit governor**: when any role hits a usage limit it writes `H:\VRG\Full\night\state\limit-until`. All roles
  read it before starting a part, so both sessions stop hammering at once, and the observer does not burn the
  window the builder needs. Today each role waits on its own.
- **Budget**: a run's spec carries `budgetClass` (night review = G3). The scheduler will not start a G3 run without an
  approved decision row (CTL-Q4). Bernard's 60 % five-hour rule applies to daytime G2; night runs are reported, not gated.
- **Programme**: at most one driver run per night by default (`maxConcurrentRuns: 1`); parts ranked by the Stack: drift
  (`Stack/lib/drift.js`), commit heat, open Q rows blocking them, the last night's coverage.

### 3.5 Security

- **File fence** (exists, `tools/night/fence.js`): an allow-list PreToolUse hook on Edit/Write/MultiEdit/NotebookEdit.
  **Gap: Bash and PowerShell writes are not fenced.** Add a second hook for the shell tools that rejects redirections,
  `cp`/`mv`/`Copy-Item`/`Set-Content`/`Out-File`, and `git -C` when a target resolves outside the writable roots. It is
  heuristic (CTL-Q8 A), with auto mode as the second line.
- **Deny rules** stay for the irreversible git operations (push, merge, rebase, branch switch, stash, `gh`).
- **Auto mode + `--permission-prompts none`**: nothing ever hangs on a prompt. A denial is fed back to the model.
- **Secrets**: the repo's existing Read denies (`.credentials.json`, `.env`, tokens) are merged into every generated
  settings file. The review channel refuses items whose source path matches the secret patterns.
- **LAN**: the relay is plain HTTP (M12 says so). Review bodies are fetched by ticket only, never listed with content.
  Items marked `privacy: client` are not pushed unless the Founder overrides it (CTL-Q7). The hotspot rule from M12 holds.
- **Markdown on the phone**: rendered by M69's reader (headings, bold, code, lists, tables). No raw HTML, no remote
  images. Links are tappable only for `https://` on an allow-list (github.com, claude.ai, the repo's own pages);
  relative links open the item's siblings through `review.request`.
- **Answers**: bound to `itemSha` and a nonce; only paired devices; the relay logs device id and time; nothing from
  the phone reaches a command line or a path.

### 3.6 Observability

- **Run records** are the source of truth for status (§3.1); the driver logs stay as today (`driver.log`, per-part `.jsonl`).
- **Stack ingestion**: a `driver` stage in `Stack/build.js` reads `H:\VRG\Full\night\runs\*\run.json` and adds
  `D:` nodes (a run) with edges `ran → U:run.<session>` (the `-p` sessions are already persisted, so the U layer has
  them), `touched → C:<paths>`, `made → R:<commits>`, `asked → Q:<ids>`, `pushed → review items`. The Futásnapló
  (`Stack/runs.html`) gets a "Hajtómű" filter; the Vezérlőterem (`Stack/control.html`) gets a Futások lane.
- **Ledger**: one line per run in `_admin/council/ledger.jsonl` (department, tier = model, parts done first time,
  rework), so the charter's ten-package review counts night runs too.
- **Gömb (M14)**: a fourth signal is not needed. The "attention" signal counts open review items with decisions.

### 3.7 Testing per component

| Component | Tests (cloud-safe unless marked H:) |
|---|---|
| formats (`tools/control/formats.js`) | validate each format; refuse unknown `format` / higher `version`; golden fixtures |
| template export (Kokpit) | a preset → template round trip; placeholders preserved; the existing Kokpit suites stay green |
| driver (`run-driver.ps1`) | `-DryRun` golden prompts equal tonight's (`tools/night` equivalence test); queue order; per-night vs once marks; deadline → closing; STOP; limit wait (fake `claude` stub that prints a limit) |
| fence + shell fence | allow and deny paths, `/h/…` and `H:\…` forms, `..` escapes, new folders at the main root |
| guard-rail probe (H:) | `tools/driver/probe.js`: a real `claude -p` with the generated settings tries the forbidden list and must report DENIED (P6); costs cents |
| relay review channel | `Mobile/tests/relay-review.js` like `relay-board.js`: untrusted refused, ticket once / 60 s, sha mismatch refused, nonce reuse refused, root escape refused, client-privacy item not listed |
| kit-core `Review.kt` | JVM tests: item parse, list merge and dedupe, answer building, stale-answer handling, offline queue of answers |
| md rendering | no HTML passes, links allow-list, long tables wrap |
| write-back (`apply.js`) | against a throwaway repo in `%TEMP%\VRG` (as `git-e2e.ps1`): writes one line, refuses a changed file, idempotent, commits one file only |
| Stack ingestion | a fixture `run.json` → nodes and edges; `stack.js doctor` clean |

---

## 4. Front-end and UX per surface

### 4.1 START (`launcher/vrg-menu.json`)

Every top-level key is taken, so the control levels live under **C → N Éjszakai munka** (key kept stable). The
submenu is renamed only if CTL-Q6 says so:

| Key | Item | Exists |
|---|---|---|
| 1 | Indítás (zárás 07:00) | ✓ |
| 2 | Állapot | ✓ |
| 3 | Leállítás a rész végén | ✓ |
| 4 | Reggeli anyag a telefonra | ✓ |
| 5 | Jelentések mappája | ✓ |
| 6 | **Új hajtómű** — `node tools/driver/new-driver.js` | queued tonight |
| 7 | **Ütemterv** — opens the Vezérlőterem's Ütemterv lane | VZ-14 |
| 8 | **Döntések** — the Döntésnapló filtered to run questions | VZ-08 |
| 9 | **Átnézésre küldés…** — pick a `.md`, push it to the phone | VZ-04 |

### 4.2 VRG Asztal (catalog)

New entries (`launcher/vrg-catalog.json`), each with its START act or server:

- `hajtomu` *Hajtómű* — dev, parent `dev:ai`, server `hajtomu` (8817), replaces today's `ejszakai`.
- `utemterv` *Ütemterv* — dev, parent `hajtomu`.
- `atnezes` *Átnézés* — **user** level (it is the Founder's daily surface), group `rendszer`, surfaces `dashboard: "apps"`.
- Files anywhere in the Asztal (Archívum, Lapok, the Stack doc views) get an RCO item **„Telefonra átnézésre”** (M37
  long-press language), which creates a review item.

### 4.3 Kokpit (`PromptHarness`) — the Hajtómű tab

- A third top-bar mode beside the board and **Útvonal**: **Hajtómű**. The "Prompts in sequence" boxes become the
  queue. Lanes are roles (Minőség, Megfigyelő, …). Each box is a task template with its own switches, plus part
  sources (folder list, `parts.json`, a Stack query).
- **Exportálás**: the spec (`vrg-driver`) and the templates (`vrg-task-template`). **Próbafutás**: a dry run that shows
  the filled prompts. **Füst-teszt**: a smoke run, which is a confirm-gated G1.
- The **Útvonal** view gains three stations for headless runs: *Kerítés* (fence), *Tiltások* (deny rules), *Auto mód*,
  lit from the generated settings, plus *Jel* (the sentinel) at the end.
- Level gate: the Hajtómű tab is **Pro** only, matching the board's Alap / Haladó / Pro.

### 4.4 VRG Mobile — **M74 Átnézés (`review`)**

The Founder's words (2026-11-30): push "these kind of things towards the app and within just select these .md files to
review, decision making". The plan:

- **Lista**: items grouped Ma / Tegnap / Korábban; chips **Összefoglaló · Jelentés · Döntés · Terv · Napló**; an
  unread dot; a ⚖ badge with the count of open decisions; pull to refresh (`review.list`); offline cache of every
  opened body.
- **Olvasó**: M69's reader (shared, not copied: move the renderer into `kit` if it is not there yet). Headings outline,
  font size, Hungarian accents. Tasks are tappable but local only.
- **Döntéskártya** above the text for each decision in the item: the question, A/B/C buttons with the default
  outlined, **Megjegyzés** (text or 🎤), **Döntöm** to confirm. State: *elküldve → rögzítve → alkalmazva* (the PC
  reports `applied`). Offline answers queue and go when the relay is back; they are bound to the sha shown.
- **Műveletek**: *Mentés a Jegyzetekbe* (M69, origin `atnezes`, linked mirror), *Megosztás*, *Archiválás* (never
  delete), *Kérés a PC-ről* (browse the allow-listed roots, `review.request`).
- **Hajtómű panel** (behind its own switch): the current run's parts as a bar, *Indítás ma éjjel* / *Leállítás*
  (`driver.*`, allow-listed, off unless the relay runs with `--drivers`).
- **Értesítés**: M10 channel "Átnézés": a new brief always; a decision only when it blocks a part.
- **D-90 switches** (M1 Beállítások): Átnézés modul · Döntésgombok · Hajtómű panel · Értesítések · Automatikus mentés a
  Jegyzetekbe · Ügyféladat elrejtése.
- **Home**: an Átnézés tile on the Kezdőlap (M32 / M38). The Indítópult (M11) gets the night items from START C → N
  through its existing allow-list.

**Transition path** (the Founder's "slowly"). Week 1: briefs arrive on the board and open in Átnézés read-only. Week 2:
decisions answered from the phone, written back after a PC confirm (CTL-Q1 B). Later: phone answers final (CTL-Q1 A),
runs approved from the phone (the first form is built: Vezérlőmező P9 VM-31, a pack offered on the PC page and started from the
Mező, M75).

**Built (2026-12-04, Vezérlőmező P10):** VZ-02 … VZ-07 of milestone 3, on the recommended answers to CTL-Q1, Q2, Q6 and Q7 (the
rows are kept open in `docs/control/DECISIONS.md`, which the phone can now answer). Two deviations: bodies come over the paired
socket (`review.body`), not by a ticket on a GET route; and the Döntésnapló's one-tap confirm is START C → N → 8 for now. Not built:
VZ-01 (an H: intake), VZ-08, the Hajtómű panel (VZ-13), the D-90 switches. See `docs/mobile/WP/M74.md`.

**Built (2026-12-05, Vezérlőmező P11):** VZ-08 (`tools/review/nightq.js`: runs ask into their docs folder, the observer's closing collects NGT-Q rows into `docs/night-review/DECISIONS.md` and pushes it to the phone), VZ-09 (`vrg-run` v1 records by `tools/driver/runrec.js`, written from `run-night.ps1` and `run-driver.ps1`; `tools/driver/control.js` + `serve.js` on 8817, allow-list `Mobile/catalogue/drivers.json`), VZ-13 (relay `driver.*`, start/stop behind `--drivers`; the Átnézés Hajtómű panel) and the D-90 switches. The catalog `hajtomu` entry of VZ-18 too. Pending: the APK build and the phone checks (M74 steps 10–14).

---

## 5. Review of the two milestones

### 5.1 Milestone 1 — the Kokpit (`PromptHarness/`)

**Solid**
- A pure rules engine (`engine.js`, no DOM, no I/O) with formats that refuse unknown versions (`vrg-harness-preset` /
  `-presets` / `-workspace` v1). This is the right base for templates.
- The conflict model (opposite switches, needs, ⚠ combinations) and the placement order are documented and deliberate.
- The Útvonal (Path) view (WP-68) already models the harness as stations fed from real sources.

**Weak or missing**
- Work lives in localStorage or the Asztal's pane state (`README.md` § Templates and saving). A preset is not a repo
  file, so a driver cannot reference it by id. Fix: VZ-11 (repo-backed templates).
- "Prompts in sequence" (inter / post prompts) only makes sense inside one interactive session. There is no notion of a
  fresh session per unit, roles, or a sentinel. That is exactly what milestone 2 had to add by hand.
- The Path view's stations are "nem ismert" for headless runs (no CLAUDE.md / hooks / settings resolution for a
  generated settings file). Fix: VZ-12.

### 5.2 Milestone 2 — the night driver (`tools/night/`)

**Solid**
- One fresh `claude -p` per part, done marks, resumability across nights, per-night closing runs (`run-night.ps1`).
- Never waits on a permission: auto mode + `--permission-prompts none`, verified by real smoke runs.
- The allow-list fence (`fence.js`) replaced 400 deny rules after the guard-rail probe proved deny lists leak (P6 in
  `PROTOCOLS.md`).
- The builder / observer split with `NIGHT-OK` tags and a catch-up run; the observer waits for the builder before the
  briefing.
- State outside the repo (`H:\VRG\Full\night`), so START on `main` and the worktree copy share progress (commit 8a7ac5b3).
- A supervisor and carried-over attempts after a quick death (commit aa980eec).

**Weak or missing**
- **Hard-coded**: `$Main`, the two worktree names, the role set, the legacy import path, the four push files
  (`run-night.ps1`, `push-to-phone.js` `NIGHT_FILES`). This is the generalisation queued as `tools/driver/`.
- **Success detection by text**: the sentinel regex on the result text, and limit detection by a regex over text and
  stderr (`Invoke-Part`). A model that writes "usage limit" in a report could be misread. Prefer the result JSON's
  `subtype` / `is_error` and the CLI's exit codes, with text only as a fallback.
- **Placeholders are not validated**: an unknown `{{X}}` stays literal in the prompt (`Build-Prompt`). Fail the dry run instead.
- **Shell writes are not fenced** (§3.5). The observer is read-only by instruction and file tools only.
- **Per-role limit waits**: both roles poll the same exhausted window separately. Fix: the governor (§3.4).
- **Deny rules too broad in places**: `git checkout*` also blocks `git checkout -- <file>`, the documented undo, and
  `git -C * commit*` blocks a legitimate form. Narrow them now that the fence carries the safety.
- **The phone push is a file drop**: `push-to-phone.js` uses the M12 board, so files arrive as attachments for
  Downloads (`relay-board.js` serves `application/octet-stream` + `attachment`). Fine as a bridge; Átnézés is the real fix.
- **No run record**: status lives in logs and marks only, and the Vezérlőterem cannot show it. Fix: `vrg-run` (VZ-09).
- **Coverage**: 31 parts at about an hour each will not fit one night. Without priorities from the Stack, the same
  top-of-list parts are re-reviewed on every first night after a reset. Fix: the programme (L4).
- **Visible WT tabs**: closing a tab kills a role. The supervisor helps; a hidden, logged service is the longer-term
  answer (CTL-Q9).

### 5.3 Risks

| Risk | Likelihood | Effect | Mitigation |
|---|---|---|---|
| A night of plausible but wrong fixes merged in a hurry | medium | regressions in daily tools | merge per part, the summary's "review first" list, Theresa's independent check before merge (VZ-07) |
| Usage window spent at night, missing by day | medium | daytime work blocked | G3 approval per run, governor, `maxConcurrentRuns: 1`, a morning reserve |
| Client data pushed over LAN | low | privacy | `privacy: client` items held back, hotspot rule, anonymise check |
| Phone answer applied to a changed question | low | wrong decision recorded | sha binding, stale marking, the gateway's hash check |
| Format sprawl | medium | maintenance | one `tools/control/formats.js` validator shared by Node and (via fixtures) Kotlin |

---

## 6. Work packages

Owners follow the charter: **Elsie** (Behaviour Lab: Mobile, relay, launcher), **Felix** builds prepared packages,
**Theresa** checks independently (also covering the vacant Stubbs seat for security), **Bernard** routes and keeps the
budget, **Clementine** closes rounds, **Abernathy** writes a feature blueprint where asked, **Lee** (Narrative,
vacant) is proposed for the programme level (CTL-Q3).

### Milestone 3 — **Átnézés**: the review loop (recommended next)

| WP | What | Effort | Depends | Owner | Done when |
|---|---|---|---|---|---|
| VZ-01 | Intake: read tonight's `DK-driverkit.md`, merge `wt/night-amends`, decide what of `tools/driver/` is kept | S | — | Bernard | the merge is on `main`, `node tools/check-start.js` + `check-catalog.js` green |
| VZ-02 | `tools/control/formats.js`: `vrg-review-item`, `vrg-review-answer`, `vrg-push-manifest` (+ fixtures shared with Kotlin) | S | VZ-01 | Felix | `node tools/control/test/run.js` green; unknown format refused |
| VZ-03 | `relay-review.js`: `review.*` messages, tickets, body route, request roots | M | VZ-02 | Elsie → Felix | `node Mobile/tests/relay-review.js` green (the §3.7 list) |
| VZ-04 | `tools/review/push.js` (replaces `push-to-phone.js`, keeps its CLI), START C → N 9, Asztal RCO „Telefonra átnézésre” | S | VZ-02 | Felix | a `.md` pushed from START shows in `review.list`; dedupe by sha |
| VZ-05 | kit-core `Review.kt` model + JVM tests | M | VZ-02 | Felix | `:kit-core:test` green with the new suite |
| VZ-06 | `feature-review` (Átnézés): list, Olvasó (M69 renderer in `kit`), Döntéskártya, switches, M10 channel, home tile | M | VZ-03, VZ-05 | Elsie → Felix | on the phone: a pushed brief opens rendered; a decision answered offline arrives later |
| VZ-07 | `tools/review/apply.js`: answers → Stack edit gateway → one-file commit (after CTL-Q1), ledger line | M | VZ-03 | Felix; Theresa checks | throwaway-repo e2e green; idempotent; refused on changed file |
| VZ-08 | Night driver emits `NIGHT-Q` rows in Q format (`docs/night-review/DECISIONS.md`) and review items at closing; START C → N 8 | S | VZ-04 | Felix | a smoke run produces one Q row visible in the Döntésnapló and on the phone |

### Milestone 4 — **Hajtómű** hardened, with a control API

| WP | What | Effort | Depends | Owner |
|---|---|---|---|---|
| VZ-09 | `vrg-run` records written by the driver; `tools/driver/serve.js` (8817) read/start/stop | M | VZ-01 | Elsie |
| VZ-10 | Shell fence hook + narrowed deny rules + the automated guard-rail probe (`probe.js`) | M | VZ-09 | Felix; Theresa |
| VZ-11 | Kokpit: repo-backed templates and the Hajtómű tab (export spec, dry run, smoke) | L | VZ-09 | Felix (blueprint: Abernathy) |
| VZ-12 | Kokpit Útvonal: the four headless stations | S | VZ-11 | Felix |
| VZ-13 | Relay `driver.*` + Átnézés Hajtómű panel (behind `--drivers` and a switch) | M | VZ-09, VZ-06 | Elsie |

### Milestone 5 — **Ütemterv** (programme)

| WP | What | Effort | Depends | Owner |
|---|---|---|---|---|
| VZ-14 | `vrg-programme` + scheduler: nights × runs, G3 approval rows, the limit governor, `maxConcurrentRuns` | M | VZ-09 | Bernard (or Lee) |
| VZ-15 | Part ranking from the Stack (drift, commit heat, blocking Q rows, last coverage) | M | VZ-14 | Felix |
| VZ-16 | Parts `blockedBy` Q ids, unblocked by an answer | S | VZ-07, VZ-14 | Felix |

### Milestone 6 — **Vezérlőterem**: one control surface

| WP | What | Effort | Depends | Owner |
|---|---|---|---|---|
| VZ-17 | Stack `driver` stage: `D:` nodes and edges; Futásnapló filter; Vezérlőterem Futások + Ütemterv lanes | M | VZ-09 | Felix |
| VZ-18 | Catalog `hajtomu`, `utemterv`, `atnezes`; Kapu rebuild; inventory/classification refresh | S | VZ-13, VZ-17 | Felix |
| VZ-19 | Ledger integration and the ten-package review counting night runs | S | VZ-09 | Clementine |

### Milestone 7 — **Önfejlesztés**: protocols become tooling

| WP | What | Effort | Depends | Owner |
|---|---|---|---|---|
| VZ-20 | `META-PROTOCOLS.md` entries → candidate Kokpit switches or presets, as Q rows for the Founder ("make this a switch?") | M | VZ-11, VZ-08 | Bernard |
| VZ-21 | New driver templates from approved protocols (`new-driver.js --from-protocol P1`) | M | VZ-20 | Felix |

---

## 7. Open decisions for the Founder

*A is recommended in each row unless marked. The phone will be able to answer these once VZ-06/07 exist; until then,
in `docs/control/DECISIONS.md` or here.*

| # | Question | A | B | C |
|---|---|---|---|---|
| CTL-Q1 | Is an answer given on the phone final? | **B first, then A**: week 1–2 held until a one-tap PC confirm in the Döntésnapló; then final, written through the gateway at once | Always held for the PC | Phone is read-only |
| CTL-Q2 | Where do review items live? | **A**: `H:\VRG\Full\inbox\review` via the relay, cached on the phone | A `vrg-review` git branch (readable away from the PC, like `vrg-notes`) | Both, mirrored |
| CTL-Q3 | Who owns the programme level? | Seat **Lee** (Narrative) as a new agent | **B (recommended)**: Bernard routes, the scheduler is a script; Lee stays vacant | No agent, the Founder schedules by hand |
| CTL-Q4 | Budget class of an all-night run | **A**: G3, each run approved by the Founder (a Q row, answerable on the phone) | G3 once per programme | G2, Bernard approves |
| CTL-Q5 | Where does the driver editor live? | **A**: a Hajtómű tab in the Kokpit (Pro level) | A separate page sharing `engine.js` | CLI only (`new-driver.js`) |
| CTL-Q6 | Names | **A**: Hajtómű / Ütemterv / Átnézés / Vezérlőterem; START C → N renamed "Hajtómű" (key N kept) | Keep "Éjszakai munka" for L3 | English names |
| CTL-Q7 | What may be pushed to the phone? | **A**: anything internal; items marked `privacy: client` held unless overridden per item | Everything, with the hotspot rule | Only `docs/night-review` and `docs/control` |
| CTL-Q8 | Shell writes in unattended runs | **A**: a heuristic shell fence hook + auto mode | Auto mode only | Run sessions under a restricted Windows user (strongest, more setup) |
| CTL-Q9 | How do night drivers run? | **A**: visible WT tabs + the supervisor (today) until M4, then a hidden logged process started by START | Stay in tabs | A Windows scheduled task from the start |

---

## 8. Hand-over prompt for the session that implements milestone 3

```
Codephrase context: you are continuing the VRG "multi-level control" line. Read CLAUDE.md first; its rules apply.

WHERE: the main checkout H:\VRG\Full\Planner_VRG_U100, branch main (one checkout, every line on main; confirm with
`git rev-parse --show-toplevel` and `git branch --show-current`). Work in a worktree branch of your own
(`wt/vz-m3`) and merge into main only after the Founder says so.

WHAT TO PULL / MERGE FIRST: the branch wt/night-amends must be merged into main. It contains
docs/control/MULTI-LEVEL-CONTROL.md (check: `git log --oneline -1 -- docs/control/MULTI-LEVEL-CONTROL.md` shows the
commit "docs/control: multi-level control design review (Promptboard + Driver -> levels)") and tools/night/. If the
night branches wt/night-quality and wt/night-observer are not merged yet, read
.claude\worktrees\night-observer\docs\night-review\observer\99-MORNING.md and ask the Founder before merging them.

WHAT IS DONE: milestone 1 (Kokpit, PromptHarness/) and milestone 2 (tools/night/: the night driver, fence.js,
push-to-phone.js onto the M12 board, START C -> N Ejszakai munka). A generic tools/driver/ may exist from the
night's "driverkit" run: its report is docs/night-review/quality/DK-driverkit.md on wt/night-quality.
NOT done: everything in MULTI-LEVEL-CONTROL.md §6 from VZ-01 on.

THE TASK: milestone 3, "Átnézés: the review loop", work packages VZ-01 to VZ-08 in that order (§6), designed in §3
and §4.4. First ask the Founder the open decisions CTL-Q1, CTL-Q2, CTL-Q6 and CTL-Q7 (§7) as A/B/C with the
recommended default, and record the answers in docs/control/DECISIONS.md. Build one package at a time; after each,
run its tests and commit.

RUN / CHECK:
  node tools/check-start.js
  node tools/check-catalog.js
  node tools/control/test/run.js            (new, VZ-02)
  node Mobile/tests/relay-review.js         (new, VZ-03)
  node Mobile/tests/relay-board.js          (must stay green)
  Mobile\mobile.cmd  -> :kit-core:test      (VZ-05; needs the Android toolchain on H:)
  the throwaway-repo e2e for tools/review/apply.js in %TEMP%\VRG (VZ-07; never on the real repo)
Rules: {format, version} on every new file; batch files CRLF; launcher console output ASCII; no client files in the
repo; the relay never runs a string from the phone; never push, never force.

REPORT BACK: per package, what was built, the test output, what runs on the phone (or why not yet), the Founder's
answers to the CTL questions, and the next package with its open questions. Add any reusable process you used to
tools/night/PROTOCOLS.md (P-numbered, same format).
```
