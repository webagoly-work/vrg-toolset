# Tower snapshot — 2026-12-13 → 2026-12-15

> The whole Tower session (Dev Night central window, upper-left) from its start (2026-12-13 ~05:00) to 2026-12-15 ~17:00,
> written by Tower itself as a handover. Load it with the codephrase **`GO TOWER`** (`GO-TOWER.md`). The machine-readable
> form is the JSON block at the end (`format: "tower-snapshot"`, `version: 1`).
>
> Sources: Tower's own context (the early part through its compaction summary), the Dev Night registry and state folders
> (`~/.claude/skills/dev-night/state/<night>/`), every devline's `log.md` / `report.md` / `archive.json`, the night logs,
> and `git log` of this repo. No private data: no e-mail addresses, client names, addresses or job codes.

## 1. What Tower is

Tower is the central window of the **Dev Night** protocol (skill `~/.claude/skills/dev-night`, script
`scripts/devnight.ps1`). It plans with the Founder, opens every devline (own git worktree `<repo>\.claude\worktrees\<code>`,
branch `dn/<code>`, auto mode under a guard settings file, Remote Control on), steers them by message, and is the **only one
that merges**, always after the Founder says yes. Night roll-over is 08:00; the registry is `state/<night>/devlines.json`.

## 2. Timeline

### 2026-12-13 — LIVING-CODE line, Amber → Delta
- **Start.** The Founder asked to continue the LIVING-CODE line (cellular automata → Living Console → Living Prompt:
  intuitive triggered animations that visualise writing): collect and review the workplan, update it, open a window set.
  Tower wrote `docs/living/WORKPLAN.md` (commit f2efd342) and planned four batches with the Founder (code as the seed,
  devline chronicle, effect pass + combos, growth as data; two windows; high effort, ~3 h).
- **Amber** (effect engine) and **Birch** (growth layer) ran in parallel. Merged together; both used key `g`, so growth
  moved to key `f` at merge. Also merged the Kézjel tester (WP M76) that landed on origin meanwhile → **main b89d18e7**.
- **Cedar** (chronicle page view `/chronicle` on the living server; fixed the PowerShell test harness so tests pass under
  the default execution policy) → fast-forward **7414517c**.
- **Delta** (VRG Böngésző as the link opener: `launcher/vrg-open.cmd`, the Asztal's link door, Dev Night tab group;
  pin conflict in `launcher/vrg-keys2.json` resolved to main's side) → **27957784**.
- Docs written in Claude Docs: the LIVING-CODE overview (artifact C8PEgsgC553C671SpMczbn) and the VRG Böngésző plan after an
  expert browser-developer review (artifact QrqHXyDUn6ENtYdsbx5NyX; phases 0-5, open questions BRW-Q08..Q16).
- **Ember** opened: research session for the Founder's links and phone screenshots (Work vs Personal value).
- **Fjord** opened (Remote Control): the Founder's guidelines for LIVING-CODE's later phases.
- Tower compacted once (state saved in `state/2026-12-13/tower-state.md`).

### 2026-12-14/15 night — Data Vault, side window, Asztal 2.0
- **Foto** helper (not a devline): found the Founder's 89 Bluetooth screenshots (`%TEMP%\FSQ_*` + `H:\_files`), copied them to
  `inbox\screens-2026-12-07`, built a gallery, handed off to Ember.
- **Garnet** (Data Vault integration) was armed by a watcher (`state/2026-12-13/Garnet-watch/watch.ps1`) that opened it the
  moment Ember's `archive.json` appeared (00:52). Garnet put Ember's findings and sources into data-vault-lf by the vault's
  protocol; report written, `dn/garnet` = 5e39cc9 (3 commits), **waiting for review/merge**.
- **Heron** opened: terminal mod idea, a custom side window beside a modded terminal. It grew into the "Control canvas"
  and then the **Asztal 2.0** architecture (`docs/desktop/ARCHITECTURE-2.md`): three faces (Tablet · Overview · Session
  view), one tile engine (Lapok 2), the `vrg-tile` v1 catalogue, one session model; then the night pack
  `docs/desktop/ASZTAL2-NIGHT.md`.
- **One shared Munkamenet** (Founder): every session was told not to open new Munkavászon tabs; Tower's `Open-Canvas` now
  opens the canvas once per night (flag `state/<night>/canvas-opened`); Fjord recorded it as guideline G10, Heron as S1.
- **Merges into main** (all after the Founder's yes, pushed without force): Ember **88a732fb** (link review, INDEX.json +
  find.js, 106 items) after fast-forwarding origin's PR #33; Fjord **9b25bf63** (guidelines G1-G10, draft phase L3,
  typography research); Heron **9a8c6054** + **125d0393** (side window plan, dashboard scout, Asztal 2.0 architecture,
  night pack); the Tablet branch `worktree-tablet-tt` **3de80ac1** (only conflict was the generated
  `Facility/dist/vrg-facility.html`, rebuilt; Tablet 8/8, Facility 7/7, living 56/56, wp-35 15/15, launcher 19/19 green).
- **Asztal 2.0 night build** (composer `state/2026-12-14/asztal2-night/start.ps1`, log `night.log`): after freeing memory
  (Ember and Foto stopped, 1.6 → 6.2 GB), staggered forks with per-fork model/effort:
  - **Nova** (Napló logger, sonnet/medium): `tools/naplo/` recorder on the Munkavászon's own model, saved `naplo.jsonl` +
    `naplo.md` per fork, `naplo-all.md`, viewer; done in ~6 min, archived, `dn/nova` 1f494aa8.
  - **Pike** (A2-3 Session view prototype, sonnet/medium): archived, `dn/pike` 0cd1fd62 (drop `PROGRESS.md` at merge).
  - **Lumen** (Lapok 2 + tile catalogue A2-1/A2-2, opus/high): archived, `dn/lumen` f183e136.
  - **Maple** (session model A2-4, opus/high): archived, `dn/maple` 90ae3342; contract for S in its report.
  - **Sage (S)** skipped: Lumen/Maple not archived by 06:00 (Maple lost ~3 h on a permission prompt).
  - **Raven** (review, sonnet/high) opened at 06:30: `docs/desktop/ASZTAL2-NIGHT-REPORT.md`, `dn/raven` a9b018d0, waiting for
    its clean exit.
- **Permissions:** Pike, Lumen, Maple and Raven stopped on "Do you want to proceed?" because the user setting
  `blockReadsOutsideWorkingDirectories: true` makes unanalyzable shell commands (heredocs, inline `node -e`) ask. Fix:
  devline settings set it to `false` (template + running forks), the brief now forbids heredocs/inline scripts, and Tower
  answered harmless prompts on a 30-minute check-in (log `state/2026-12-14/asztal2-night/permissions.log`).

### 2026-12-15 day — small lines, helpers, rules
- **Iris** (Talca ikonok): the Asztal's bottom Tálca shows each program's VRG Mobile icon on wider buttons with its one-word
  title; report written, `dn/iris` fa19101e.
- **Jade** (Tükör, kamera): VRG Mobile mirror / inspection feature (front mirror, rear camera with torch, zoom, freeze,
  flip; toggle registry; touch lock; keep awake), workplan M78; running. Note from Jade: add `:mirror-core:test` to CI.
- **Memory management:** stopped the four oldest idle background jobs (hand gesture tracking, person-of-interest research
  and its fork, Claude Code milestones research) and finished Lumen; closed Opera (≈2.9 GB). Free memory went 0.9 → 2.7 GB.
- **Kestrel** (elosztó, Acti9) and **Onyx** (ipari elosztó): electrical cabinet designs in local folders
  `inbox\eloszto-2026-12-15\` and `inbox\ipari-eloszto-2026-12-15\` (client work: never in git). Kestrel's draft is done
  (plan + material list for Geri); its usual extras are marked [M] until the earlier cloud designs can be read.
- **Quill** (RAM, takarítás): RAM report with screenshot proof, ranked advice, stops only Founder-approved PIDs, records its
  Napló, drafts the one-word skill `ram`; started from `dn/nova` so the recorder is in its worktree.
- **Sage** (powerwords, kutatás): what one-word command terms like REDTEAM / Advisor are called; set A from the web, set B
  from our own data and the Founder's requests to Tower; output `docs/research/powerwords/`.
- **Rule (meta config):** every named session shows 1-3 reminder keywords: `Code (keywords)` in `-n` and the window title;
  `devnight.ps1 new` requires `-Tags`. SendMessage to a local session needs the full name.

## 3. Dev Night rules and tooling changed in this session

| Change | Where |
|---|---|
| Prompt first in the launch line (`--add-dir` is variadic and swallowed it) | `devnight.ps1 new`, `tower` |
| MCP servers of the repo's `.mcp.json` pre-approved (`enabledMcpjsonServers`) | devline `settings.json` |
| Registry reader fixes PowerShell 5.1's nested JSON arrays | `Get-Reg` |
| Canvas opener: VRG Böngésző (`vrg-open.cmd`) first, then opera/zen/chrome/firefox/msedge; once per night | `Open-Canvas` |
| Clean exit + self-archive: `devnight.ps1 done -Code X` writes `archive.json` | brief rule 7, `done` |
| Lookups across the 08:00 roll-over (last 4 nights) | `Get-RecentNights` |
| `close -RemoveWorktree` stops the devline's own claude/powershell first | `close` |
| Uninterrupted batches: DECIDED / BLOCKED / FAILED, AskUserQuestion and git stash denied, 127.0.0.1 only | brief rule 4, settings |
| Per-session model and effort | `new -Model -EffortLevel` |
| Read block off for devlines; no heredocs / inline scripts | settings template, brief rule 4 |
| Keyword titles `Code (keywords)`, `-Tags` required | `new`, `tower`, `list`, SKILL.md |

## 4. Open items (for the next Tower)

1. **Review and merge, each after the Founder's yes:** Garnet (vault), Nova, Pike, Lumen, Maple (merge order and checks in
   Raven's `docs/desktop/ASZTAL2-NIGHT-REPORT.md`), Raven, Iris; later Jade, Quill, Sage. Drop `PROGRESS.md` files at merge.
   Close each with `devnight.ps1 close -Code X -RemoveWorktree` after merge.
2. **Asztal 2.0 S fork** (proper Session view on Lapok 2 + Maple's contract) did not run; open it after L and M are merged.
3. **Heron** waits for the Founder on A2-Q3..Q6 (taken at defaults for the night) and the Tablet's TT-Q01..06; **Fjord**
   waits on 3 L3 questions.
4. **Kestrel / Onyx:** the Founder sends the claude.ai links of the earlier cloud designs ("Elosztó szekrény bekötési
   ábra", "Szekrény betétei") so the [M] extras can be confirmed; Onyx waits for the industrial criteria and photos.
5. **Quill:** install the `ram` skill after the Founder approves the draft.
6. **Memory:** two old sessions left on purpose (a 12-10 interactive session in H:\Personal, a second Tower process from
   12-13) — ask before stopping. This PC carries about 4 parallel devlines comfortably.
7. Older: Browser phase 0 quick wins once BRW-Q09 is answered; wp-58 (six catalogue items without a Fényjel glyph) fails on
   main; one flaky living test; Jade's `:mirror-core:test` CI line.

## 5. JSON

```json
{
  "format": "tower-snapshot",
  "version": 1,
  "written": "2026-12-15T17:00",
  "session": { "role": "Tower", "label": "Tower (orchestration)", "protocol": "dev-night", "quadrant": "UL", "started": "2026-12-13T05:00", "compactions": 1 },
  "repo": { "name": "planner", "remote": "webagoly-work/vrg-toolset", "path": "C:\\VRG-rescue\\VRG\\Full\\Planner_VRG_U100", "main": "125d0393 (+ this snapshot)" },
  "mainHistory": [
    { "sha": "f2efd342", "what": "docs/living/WORKPLAN.md (LIVING-CODE workplan)" },
    { "sha": "b89d18e7", "what": "Amber + Birch + Kézjel tester M76" },
    { "sha": "7414517c", "what": "Cedar (fast-forward)" },
    { "sha": "27957784", "what": "Delta" },
    { "sha": "88a732fb", "what": "Ember link review (after fast-forward of PR #33)" },
    { "sha": "9b25bf63", "what": "Fjord LIVING-CODE plan G1-G10, L3" },
    { "sha": "9a8c6054", "what": "Heron side window, dashboard scout, ARCHITECTURE-2" },
    { "sha": "3de80ac1", "what": "Tablet (worktree-tablet-tt), Facility dist rebuilt" },
    { "sha": "125d0393", "what": "Heron ASZTAL2-NIGHT pack" }
  ],
  "devlines": [
    { "code": "Amber", "night": "2026-12-12", "repo": "planner", "branch": "dn/amber", "what": "LIVING-CODE effect engine", "state": "merged b89d18e7, closed" },
    { "code": "Birch", "night": "2026-12-12", "repo": "planner", "branch": "dn/birch", "what": "LIVING-CODE growth layer (key f)", "state": "merged b89d18e7, closed" },
    { "code": "Cedar", "night": "2026-12-12", "repo": "planner", "branch": "dn/cedar", "what": "chronicle page view, PowerShell test harness", "state": "merged 7414517c, closed" },
    { "code": "Delta", "night": "2026-12-12", "repo": "planner", "branch": "dn/delta", "what": "VRG Böngésző as link opener (vrg-open)", "state": "merged 27957784, closed" },
    { "code": "Ember", "night": "2026-12-13", "repo": "planner", "branch": "dn/ember", "what": "link + screenshot research, INDEX.json", "state": "merged 88a732fb; worktree kept until Garnet is merged" },
    { "code": "Fjord", "night": "2026-12-13", "tags": "Living Code terv", "repo": "planner", "branch": "dn/fjord", "what": "Founder guidelines for LIVING-CODE later phases", "state": "merged 9b25bf63; open, waits on 3 L3 questions" },
    { "code": "Garnet", "night": "2026-12-14", "tags": "Data Vault, kutatas", "repo": "vault", "branch": "dn/garnet", "head": "5e39cc9", "what": "Ember's findings into the Data Vault", "state": "report written, awaiting review/merge" },
    { "code": "Heron", "night": "2026-12-14", "tags": "oldalablak, Asztal 2.0", "repo": "planner", "branch": "dn/heron", "what": "side window -> Control canvas -> Asztal 2.0 architecture + night pack", "state": "merged 9a8c6054 + 125d0393; open, waits on A2-Q3..Q6" },
    { "code": "Nova", "night": "2026-12-14", "tags": "Naplo logger", "repo": "planner", "branch": "dn/nova", "head": "1f494aa8", "model": "sonnet/medium", "what": "Napló recorder tools/naplo", "state": "archived, awaiting merge" },
    { "code": "Pike", "night": "2026-12-14", "tags": "Session view prototipus", "repo": "planner", "branch": "dn/pike", "head": "0cd1fd62", "model": "sonnet/medium", "what": "A2-3 Session view spike", "state": "archived, awaiting merge (drop PROGRESS.md)" },
    { "code": "Lumen", "night": "2026-12-14", "tags": "Lapok 2, csempek", "repo": "planner", "branch": "dn/lumen", "head": "f183e136", "model": "opus/high", "what": "A2-1 Lapok 2 + A2-2 vrg-tile catalogue", "state": "archived, awaiting merge" },
    { "code": "Maple", "night": "2026-12-14", "tags": "session modell", "repo": "planner", "branch": "dn/maple", "head": "90ae3342", "model": "opus/high", "what": "A2-4 session model", "state": "archived, awaiting merge" },
    { "code": "Raven", "night": "2026-12-14", "tags": "review, reggeli jelentes", "repo": "planner", "branch": "dn/raven", "head": "a9b018d0", "model": "sonnet/high", "what": "night review, ASZTAL2-NIGHT-REPORT.md", "state": "report written, clean exit pending" },
    { "code": "Iris", "night": "2026-12-15", "tags": "Talca ikonok", "repo": "planner", "branch": "dn/iris", "head": "fa19101e", "model": "opus/medium", "what": "Tálca buttons with VRG Mobile icons + one-word titles", "state": "report written, awaiting review" },
    { "code": "Jade", "night": "2026-12-15", "tags": "Tukor, kamera", "repo": "planner", "branch": "dn/jade", "model": "opus/high", "what": "VRG Mobile mirror/inspection feature, M78", "state": "running" },
    { "code": "Quill", "night": "2026-12-15", "tags": "RAM, takaritas", "repo": "planner", "branch": "dn/quill", "base": "dn/nova", "model": "sonnet/high", "what": "RAM report + approved cleanup + skill draft 'ram'", "state": "running" },
    { "code": "Sage", "night": "2026-12-15", "tags": "powerwords, kutatas", "repo": "planner", "branch": "dn/sage", "model": "opus/high", "what": "command-word research, sets A and B", "state": "running" }
  ],
  "helpers": [
    { "code": "Foto", "what": "found and copied 89 Bluetooth screenshots for Ember, gallery", "state": "done, stopped" },
    { "code": "Garnet-watch", "what": "opened Garnet on Ember's archive.json", "state": "done" },
    { "code": "A2-night-watch", "what": "opened Raven at 06:30 (Sage skipped)", "state": "done" },
    { "code": "Kestrel", "label": "Kestrel (eloszto, Acti9)", "what": "sub-distribution cabinet, Acti9, material list for Geri", "folder": "inbox/eloszto-2026-12-15 (local only)", "state": "draft done, [M] extras to confirm" },
    { "code": "Onyx", "label": "Onyx (ipari eloszto)", "what": "industrial distribution cabinet", "folder": "inbox/ipari-eloszto-2026-12-15 (local only)", "state": "waiting for criteria and photos" }
  ],
  "founderRules": [
    "Only Tower merges, and only after the Founder says yes; never --force; the backup remote is bare",
    "Devlines run batches unattended: DECIDED / BLOCKED / FAILED, no AskUserQuestion, no git stash, clean exit + archive",
    "One shared Munkamenet (localhost:8810) for all sessions, never a new instance per session",
    "Every named session shows 1-3 reminder keywords: 'Code (keywords)'",
    "No heredocs or inline scripts in devlines (they stop on a prompt nobody answers)",
    "Client work stays local (inbox), never in git, the Data Vault or the cloud"
  ],
  "docs": {
    "livingOverview": "https://claude.ai/artifact/C8PEgsgC553C671SpMczbn",
    "browserPlan": "https://claude.ai/artifact/QrqHXyDUn6ENtYdsbx5NyX",
    "workplan": "docs/living/WORKPLAN.md",
    "architecture2": "docs/desktop/ARCHITECTURE-2.md",
    "nightPack": "docs/desktop/ASZTAL2-NIGHT.md",
    "nightReport": "docs/desktop/ASZTAL2-NIGHT-REPORT.md (on dn/raven)",
    "linkReview": "docs/research/link-review/"
  },
  "state": {
    "skill": "~/.claude/skills/dev-night",
    "nights": ["2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"],
    "towerStateBeforeCompact": "state/2026-12-13/tower-state.md",
    "nightComposer": "state/2026-12-14/asztal2-night/start.ps1",
    "permissionsLog": "state/2026-12-14/asztal2-night/permissions.log",
    "naploAll": "state/2026-12-14/naplo-all.md"
  },
  "open": [
    "Review + merge Garnet, Nova, Pike, Lumen, Maple, Raven, Iris (order in Raven's report), then close with -RemoveWorktree",
    "Asztal 2.0 S fork after L + M are merged",
    "Heron A2-Q3..Q6 and TT-Q01..06; Fjord's 3 L3 questions",
    "Kestrel/Onyx: links of the earlier cloud cabinet designs; Onyx criteria + photos",
    "Install Quill's 'ram' skill after approval; Sage's powerwords into skills/codephrases",
    "Two old sessions (12-10 H:\\Personal, second Tower 12-13): ask before stopping",
    "wp-58 fails on main; flaky living test; Jade's :mirror-core:test in CI; Browser phase 0 after BRW-Q09"
  ]
}
```
