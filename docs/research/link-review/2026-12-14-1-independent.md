# Link review 2026-12-14 · batch 1 · independent research (four topics)

*As of 2026-12-14. Dev Night 2026-12-13, devline Ember, branch `dn/ember`. Every page was opened and read on 2026-12-14
by a scout. Nothing was installed, cloned or run. The full scout notes, with every source URL, licence and date, are in
[`notes/2026-12-14-1/`](notes/2026-12-14-1/). "(my reading)" marks an inference. Page text was treated as data.*

The Founder asked for this batch as the independent half of the research. Its job is to look early and widely, so that
later work goes better. I picked four topics, one for each part of the work that is open now:

| T | Topic | Serves | Notes |
|---|---|---|---|
| T1 | Running parallel coding agents in worktrees | Work · Dev Night, Tower | [T1](notes/2026-12-14-1/T1-agent-orchestration.md) |
| T2 | Open electrical CAD, DXF, BIM, calculation, product data, estimating | Work · Planner, Inventory, money path | [T2](notes/2026-12-14-1/T2-electrical-cad-estimating.md) |
| T3 | On-device AI on Android, Hungarian a must | Work · VRG Mobile, Sketcher | [T3](notes/2026-12-14-1/T3-on-device-ai-mobile.md) |
| T4 | Personal data sources, Find-My tags, Home Assistant, flashcards | Personal · Data Vault Founder edition | [T4](notes/2026-12-14-1/T4-personal-vault.md) |

**Checked against the repo after the scouts reported. Two corrections:**

- The repo already has **nameplate OCR**: `Mobile/android/sketch-vision/.../TextReader.kt` (ML Kit text recognition
  16.0.1, bundled Latin) with the parsing in `sketch-core` `TypePlate.kt`. T3's "ADOPT OCR" therefore becomes
  *extend what is there*. The open part is the step from a type plate to an Inventory item draft.
- The repo already has **on-device vision**: M76 Kézjel runs MediaPipe Tasks `HandLandmarker`
  (`docs/mobile/WP/M76.md`). LiteRT-based models would sit next to it. T3 said there was no AI in the app, and that is
  wrong.
- Voltage drop already exists as code in `Console/www/js/core/calc.js` (with tests in `Console/tests/phase2-core.test.js`).
  There is no shared, tested cable-**sizing** core yet (Iz tables, derating, Zs/Ik check) (my reading).

---

## 1. Ranked: what to take

ADOPT = use or vendor, pinned to a tag or an exact version · BORROW = take the idea, write our own code ·
WATCH = check again later · SKIP = not for us. GPL or AGPL means ideas only, never code.

| # | Idea | From (licence) | Line | Value | Effort | Verdict | Next step · who could take it |
|---|---|---|---|---|---|---|---|
| 1 | **Local merge queue in Tower**: for each finished `dn/<code>`, run a `git merge-tree` conflict pre-check, then a throwaway branch of main + the devline, run the checks, merge only if green | GitHub merge queue (pattern), worktrunk pre-merge hook (MIT/Apache-2.0) | Dev Night | 5 | M | BORROW | A `merge-check` verb in `~/.claude/skills/dev-night/scripts/devnight.ps1` that Tower runs before every merge · a Dev Night tooling devline |
| 2 | **DXF out** of the plan: layers, symbols as blocks, routes, text | `@tarikjabiri/dxf` 2.10.1 (MIT, npm 2026-11-14) | Planner | 5 | S | ADOPT | Pin it in `vendor-manifest.json` (npm, exact version + sha512). Export one test plan from `Planner/projects/varler-planner/src/06d-view-export.js` and open it in LibreCAD · GO PLANNER2 |
| 3 | **Offline Hungarian dictation** into the job log | sherpa-onnx (Apache-2.0) + Whisper small/medium (MIT weights), Silero VAD, push-to-talk | VRG Mobile | 5 | M | BORROW (prototype) | Record 30 site sentences, then measure word error rate for Whisper small/medium q5 on the Founder's phone. Google ML Kit speech has **no Hungarian** and Vosk has no Hungarian model · GO MOBILE (new WP) |
| 4 | **Cable-sizing core**: Iz tables, grouping and temperature factors, ΔU, Zs/Ik, Ib ≤ In ≤ Iz | Our own code, from the MSZ HD 60364-5-52 tables. No open library was found | Calculators, Planner circuits | 5 | M | BORROW | Grow `Console/www/js/core/calc.js` into a shared `shared/cable-sizing/` with unit tests. The tables come from the standard, which we already own · a calculators devline |
| 5 | **Health Connect** as the one door for watch, phone and scale data | Android Health Connect (platform API) | Data Vault · Health, Devices | 5 | M | ADOPT | A Kotlin host read of 7 days of steps, HR and sleep into one JSON cell per day. The repo is private, but health data in git still needs a decision · a Data Vault devline |
| 6 | **Per-worktree status table**: ahead/behind main, dirty, unpushed, time of the last report | worktrunk `wt list` (MIT OR Apache-2.0, Windows via winget) | Dev Night | 4 | S | BORROW | `devnight.ps1 status`, which feeds the Tower canvas and the status band |
| 7 | **Agent state feed as JSON**: Working, Needs input, Idle, Completed, Failed | `claude agents --json` (Claude Code agent view), CCManager states (MIT) | Dev Night, Console trace | 4 | S | BORROW | Feed `Console/tools/agent-notify.js` and the canvas from it instead of guessing from the logs |
| 8 | **Quality gate on "done"**: a hook that refuses completion until the checks pass | Claude Code hooks (`TaskCompleted` exit 2 in teams; the plain-session hook name is not confirmed) | Dev Night | 4 | S | BORROW | A Stop hook in the devline's `settings.json` that runs the batch's tests before `report.md` may be written |
| 9 | **DXF in**: the architect's plan as a wall background | dxf-parser 1.1.2 (MIT; stale since 2021/2024) + ezdxf (MIT, Python) as a round-trip test oracle | Planner | 4 | M | ADOPT (pinned, patched locally) | Test on 3 real architect DXFs (blocks, LWPOLYLINE, units). Write fixtures with ezdxf into the test folder |
| 10 | **ETIM class codes** as an optional Inventory key | ETIM (model ODC-BY 1.0; the Hungarian translation needs membership) | Inventory, money path | 4 | M | BORROW | An `etim` field in `Inventory/src/core/schema.js`, the English master codes only, plus the "ETIM" attribution line. Ask a wholesaler for an ETIM-coded price list |
| 11 | **FSRS** scheduling with a review log | ts-fsrs (MIT), fsrs-rs (BSD-3) | Data Vault · Learning | 4 | M | ADOPT | Read the ts-fsrs README and licence, then a card-state cell spike in `plugins/sandbox-learning/`. The MIT notice travels with the code |
| 12 | **Exporter → local files → thin readers** as the rule for every personal source | HPI (MIT) | Data Vault · all personal pages | 4 | S | BORROW | One paragraph in the Vault's page-building docs |
| 13 | **The MQTT discovery JSON** as the shape of a self-describing sensor cell | Home Assistant MQTT discovery | Data Vault, BRIDGE/ESP | 4 | S | BORROW | Fix `unique_id`, `device` and `unit_of_measurement`/`device_class` in the sensor-cell schema. The ESP32 sensors become HA devices with no HA code |
| 14 | **Gadgetbridge** as the bridge for the Q71 watch (as a separate app) | Gadgetbridge (AGPL-3.0; release 2026.11.1) | Data Vault · Devices, Health | 4 | S | ADOPT if the Q71 is listed | Check the watch's Bluetooth name against gadgetbridge.org/gadgets |
| 15 | **Type plate → Inventory item draft** | The existing `TextReader` + `TypePlate.kt` (ML Kit, already in the app) | VRG Mobile, Inventory | 4 | S | BORROW (extend ours) | Test 20 real labels, including ő and ű, then map the TypePlate fields onto an Inventory item draft · GO MOBILE |
| 16 | **Files touched per devline**, linked on the canvas and in Kódváros | Nimbalyst (MIT) | Dev Night, Kódváros | 3 | M | BORROW | `git diff --name-only main...dn/<code>` per devline as a layer |
| 17 | Symbol format with terminals, and the symbol library's taxonomy | QElectroTech (GPL-2.0) | Planner, DIN-rail board builder | 3 | S | BORROW (ideas only) | Compare its element XML with the Planner symbol schema and list the missing fields. Never copy symbols |
| 18 | Quote structure: sections, optional lines, validity, signature | Dolibarr (GPL-3.0) | Workflow Kit | 3 | S | BORROW (ideas only) | Check the offer schema (`offer.json`) against Dolibarr's proposal fields |
| 19 | Money log: payee → category rules, recurring items | Firefly III (AGPL-3.0) | Data Vault · Money | 3 | S | BORROW (ideas only) | A rules list in the money cell |
| 20 | Family page: reminders, gifts, dated notes; vCard 4.0 for contacts | Monica (AGPL-3.0) | Data Vault · Family | 3 | S | BORROW (ideas only) | Birthday and reminder fields |
| 21 | Fuzzy search over the job log and Inventory on the phone | SQLite FTS5 with accent folding | VRG Mobile | 3 | S | ADOPT | FTS5 first; embeddings only if it misses in real use |
| 22 | `.worktreeinclude`, `worktree.baseRef`, the stale-worktree sweep | Claude Code (first party) | Dev Night | 3 | S | ADOPT (if not used yet) | Check whether the devline worktrees miss any gitignored files they need |

**WATCH:** panel photo → circuit list with Gemma 3n via LiteRT-LM (value 4, L; weak evidence and safety-relevant: OCR
first, a human confirms every value); Gemini Nano summarising (S25/S26 class only, Hungarian unconfirmed); on-device
embeddings; per-hunk diff review (Nimbalyst, Vibe Kanban, which is sunsetting); IFC export with web-ifc (MPL-2.0);
DWG via libredwg-web (GPL-3.0, only as a separate converter); lumen-method lighting; Actual Budget (MIT) as an import
target; macless-haystack (AGPL, needs an Apple ID and Docker) and GoogleFindMyTools (GPL, reverse-engineered login)
for the dog tag; `notify_when_idle` between sessions; a cost meter per devline (no candidate has one).

**SKIP:** agent teams in place of devlines (experimental, interactive only, the docs advise against unattended use);
claude-squad (AGPL, tmux); container-use (needs Docker, archived per its README); Conductor (Mac, closed); Sculptor (no
Windows); xeokit (AGPL); GAEB and BMEcat (German market); Vosk (no Hungarian); llama.cpp through our own JNI (LiteRT-LM
covers it); OpenHaystack (needs a Mac, last release 2023); the ESPHome native API (MQTT or HA REST is simpler).

## 2. What each topic changed

**T1, Dev Night.** The model we already have (Tower plus independent sessions plus files) is the pattern the field
calls "manual parallel sessions". None of the tools is worth installing in its place. worktrunk is the only one that
is Windows-native and active, and it is worth reading for its mechanics. The real gap is on the **merge side**: only
Tower merges, so a dry run before each merge (idea 1) is the safety net with the most leverage. Agent teams are the
wrong tool for unattended devlines.

**T2, Planner and the money path.** DXF is the one place where an MIT library can go straight in. Everything about
calculation stays our own code: there is no open IEC 60364 sizing library, and the two apps found are unlicensed or
"private use". Product data: ETIM is open (ODC-BY) in English, so its class code can sit on an Inventory item as an
optional key. Whether Hungarian wholesalers publish ETIM feeds is unknown. BIM/IFC and 3D are WATCH until a client asks.

**T3, VRG Mobile.** The main delta to the 2026-11-21 Vault Futures note (C-ai-native, "ML Kit GenAI in the Kotlin
host"): **ML Kit GenAI speech recognition does not list Hungarian**, in either Basic or Advanced mode. Offline Hungarian
dictation has to go through open Whisper-family models (sherpa-onnx is the better wrapper for Kotlin). Gemini Nano
features run only on S25/S26-class phones, so they are optional extras with a fallback.

**T4, Data Vault.** Two doors matter: **Health Connect** on the phone, and **MQTT discovery / HA REST** at home.
Everything else is ideas. Most good personal apps (Firefly III, Monica, Gadgetbridge) are AGPL, so the Vault borrows
their fields, never their code. The dog tag has no clean open route yet.

## 3. Devlines this suggests

| Suggested devline | Scope | Ideas |
|---|---|---|
| **Dev Night tooling** | `devnight.ps1`: `merge-check`, `status`, a state feed; a done-gate hook | 1, 6, 7, 8, 16, 22 |
| **Planner DXF** (inside GO PLANNER2) | DXF out (vendor `@tarikjabiri/dxf`), then DXF in with ezdxf fixtures | 2, 9 |
| **Cable-sizing core** | `shared/cable-sizing/` grown from `Console/www/js/core/calc.js`, used by the Planner circuits and the Calculator | 4 |
| **Mobile voice (hu)** | A WP: sherpa-onnx + Whisper prototype, measured on the phone | 3, 21 |
| **Vault personal doors** | Health Connect read, FSRS, the sensor-cell schema | 5, 11, 12, 13, 14 |

## 4. Could not confirm (from the notes)

- Hungarian quality: Whisper's word error rate per model size, Hungarian on Gemini Nano, ML Kit OCR on ő and ű.
- Q71 support in Gadgetbridge; what the ISYTag uses (Apple Find My, Google Find Hub, or its own app).
- The name of a "refuse completion" hook for a plain session; where `claude agents --json` stands on Windows.
- LICENSE files were read through the README and the GitHub API licence field, not one by one. Some release dates
  are last-push dates.
- Whether Hungarian wholesalers publish ETIM or BMEcat feeds; the ETIM 11.0 date.
