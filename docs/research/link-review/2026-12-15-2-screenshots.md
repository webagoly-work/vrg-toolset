# Link review 2026-12-15 · batch 2 · the Founder's phone screenshots

*As of 2026-12-15. Dev Night 2026-12-13, devline Ember, branch `dn/ember`. Source: 89 phone screenshots taken while
browsing from 2026-12-09 to 2026-12-14 (76 Reddit, 3 Chrome, 3 Google, 5 home screen and gallery cards, 1 GitHub,
1 lock screen skipped as personal). One Reddit shot of 2026-12-10 03:02 never arrived. Readers catalogued every image
([`notes/2026-12-15-2/screens-catalogue-0*.md`](notes/2026-12-15-2/)), then five scouts opened each primary source
([`notes/2026-12-15-2/B2-*.md`](notes/2026-12-15-2/)): licence, activity, platform, one or two alternatives. The images
themselves are not committed. They stay in the Founder's inbox folder `inbox\screens-2026-12-07` next to the repo. Each item in [`INDEX.json`](INDEX.json) names its screenshots.
"(my reading)" marks an inference.*

**Ask about any of it later:** `node docs/research/link-review/find.js <tag or words>`. Items are LR-055 to LR-106.

## 0. What the screenshots were about

| Theme | Shots | Items |
|---|---:|---|
| Running many agents; Claude Code tooling | ~30 | LR-055, 060–066, 070–072, 079–082, 095, 096, 099, 100 |
| An SCP "Noosphere" thread (one thread, scrolled) | 25 | LR-075 |
| Cellular automata, artificial life | 9 | LR-074, 077, 084, 089 |
| Terminal and CLI tools | ~10 | LR-078, 091, 097, 104 |
| ESP32, smart home, network | 6 | LR-056–058, 073, 101, 102 |
| Local AI, voice, Android | 7 | LR-059, 087, 088, 092–094, 106 |
| CAD, lighting, tracing, map | 5 | LR-068, 069, 083, 090, 103 |
| Self-hosted, files | 4 | LR-085, 086, 098, 105 |

## 1. Already built, or already covered here

You said some of these ideas were already built in one form or another. Checked against the repo and earlier research:

| Screenshot idea | What we already have |
|---|---|
| herdr's working / blocked / idle state per agent | Reviewed 2026-11-14 (`docs/research/2026-11-14_starred-repos.md` #1); built as `Console/www/js/trace/state.js` + `Console/tools/agent-notify.js` (the done / needs-you ping) |
| Reviewing each agent change (mochi.nvim's review screen) | Batch 1, LR-008 (Nimbalyst per-hunk review) |
| Hand tracking in the browser (iPhone "mini Quest") | M76 Kézjel: MediaPipe HandLandmarker, browser lab + Android (`docs/mobile/WP/M76.md`) |
| Cellular automata, Lenia-like life | `docs/research/2026-12-09_cellular-automata.md` (Lenia, Flow-Lenia, Wireworld) |
| Token usage dashboards (Ashy) | The status-line band and the claude-hud. Batch 1 found no cost meter; FreeHand (LR-065) has one to borrow |
| The agent knowledge "folder as a graph" visual | The VRG Stack (`Stack/`) and the Data Vault |
| Agent review by someone who did not see the conversation (EGM) | Partly: the Council debate protocol (`docs/council/04_DEBATE-PROTOCOL.md`) and Theresa, the independent checker. EGM's "reads only the plan" pass is new |
| Phone as a dashboard (PhoneBox) | The CYD dashboard ideas and the Varler Console widgets. PhoneBox's widget = HTML + JSON pattern is the new part |

## 2. Ranked: what to take

| # | Id | Idea | From (licence) | Line | Value | Effort | Verdict | Next step · who |
|---|---|---|---|---|---|---|---|---|
| 1 | LR-055 | **Claude Code features we are not using yet:** `/goal`, `/fork`, `/skill-doctor`, `claude plugin eval`, session @mentions, all documented | Claude Code docs | Dev Night, daily sessions | 4 | S | ADOPT | `claude --version` ≥ 2.1.269. `/goal` on one small devline task, `/fork` for a side question, `/skill-doctor` to prune the skill list · Tower |
| 2 | LR-059 | **Parakeet-TDT-0.6B-v3: Hungarian speech-to-text** (25 EU languages, FLEURS WER 15.7%), int8 build in sherpa-onnx | NVIDIA (CC-BY-4.0) | VRG Mobile | 4 | S | ADOPT (trial) | Goes into LR-034: on the phone, compare Parakeet v3 with Whisper small on 20 recorded Hungarian site sentences. CC-BY needs a credit line in the app · GO MOBILE |
| 3 | LR-056 | **WAGO Matter relays now "Works with Home Assistant"**: Home Relay 2DI/2DO 6 A, 1DI/1DO 16 A, Blind Control 2DI/2DO 3 A, Wi-Fi and Thread, VDE | WAGO, HA blog 2026-12-10 | BRIDGE, Planner, Inventory | 4 | S | BORROW + WATCH | Ask a distributor for price and stock. Then Planner symbols and Inventory items from the datasheets. A real installer-grade product line for BRIDGE jobs |
| 4 | LR-057 | **ESPHome Bluetooth proxy + Thread/Zigbee router on an ESP32-C6** | ESPHome recipes (XDA 2026-12-11) | BRIDGE | 4 | S | ADOPT (recipe) | Add the C6 board and both recipes to the BRIDGE kit list |
| 5 | LR-058 | **Router packet capture:** tcpdump on OpenWrt piped over SSH into Wireshark on the PC | Standard tools | OpenWrt, BRIDGE | 4 | S | ADOPT (workflow) | A one-page recipe in the OpenWrt docs (GO OPENWRT) |
| 6 | LR-060 | **The "goldfish pass":** a fresh agent that reads only the plan or handoff file checks it before the plan stage ends and before Tower merges | EGM, Google (Apache-2.0) | Dev Night, Council | 3 | S | BORROW | A step in the Dev Night skill: `Agent` with only `report.md` + the diff, no conversation |
| 7 | LR-063 | **`checked[]` / `not_checked[]` in every devline handoff**, refused when empty | codelegate (MIT) | Dev Night | 2 | S | BORROW | A field in `report.md`'s template; `devnight.ps1 done` refuses it empty |
| 8 | LR-062 | **herdr's comment ideas:** usage readout, an automatic handoff stub at a token threshold, an inbox of truly blocked sessions, send a prompt from the phone | herdr 0.9.5 (Apache-2.0) | Dev Night, Console, Mobile | 3 | S–M | BORROW | A context-size check in the trace hook that writes a handoff stub (is context size visible to the hook? not confirmed) |
| 9 | LR-061 | **firstmate's crew rules:** when to escalate, how to reconcile, scout work versus ship work | firstmate (MIT) | Dev Night | 3 | S | BORROW | Read its AGENTS.md; add the deltas to the Dev Night skill's rules |
| 10 | LR-064 | **Decision cards with evidence** (what changed, the evidence, one question) | infinitary-apps (MIT) | Dev Night, Asztal | 2 | S | BORROW | The card as the Tower merge decision and the morning report format |
| 11 | LR-065 | **Per-turn cost and context meter** | FreeHand, Microsoft (MIT) | Status band | 2 | S | BORROW | Fills batch 1's gap (no cost meter anywhere): cost per turn in the status band |
| 12 | LR-066 | **Keep-warm hook** (`asyncRewake`): keep the 1 h prompt cache warm while idle | Claude Code hooks; 87% claim unverified | Daily sessions | 3 | S | BORROW | Only daytime interactive sessions, 2–3 h cap, off switch. Never in unattended devlines (it would start turns with nobody watching). Free first step: the SessionStart field `prompt_cache_likely_expired` |
| 13 | LR-067 | **Widget = small HTML + a JSON endpoint**, shown on a spare phone | PhoneBox (MIT; Windows 10 agent) | Console, Dev Night | 3 | M | BORROW | One agent-state widget for an old phone, fed by the trace state file |
| 14 | LR-068 | **Tracing a scanned floor plan into lines** | vtracer (MIT, WASM); Unraster is the paid wrapper | Planner, Sketcher | 3 | M | BORROW (after a test) | Test vtracer on one anonymised plan. Floor plans then need line fitting; Unraster's DXF export is paid (WATCH) |
| 15 | LR-069 | **Tap-to-place fixture + one-tap 3D beam preview** | LampOff (closed, free) | Planner lighting | 3 | M | BORROW (UX idea) | A design note for the Planner's lighting placement (with the lumen-method WATCH of batch 1, LR-027) |
| 16 | LR-075 | **Nooro concepts from the SCP "Noosphere" thread** | SCP wiki (CC BY-SA 3.0) | Nooro | 3 | M | BORROW (ideas only) | Two or three of the five concepts in the notes onto Nooro's Ideas panel with toggle + opacity. No SCP text, names or designations (they would need attribution + share-alike) |
| 17 | LR-074, 077 | Heritable-colour rule (Phluxel); DOOM fire (public algorithm) | Phluxel (closed); WLJS | Lab, Nooro | 2 | S | BORROW | Two small rules for the CA lab page |
| 18 | LR-070, 071, 072 | Anthropic's skills repo as reference; mentor's report sections; XDA's "prune and measure" plugin advice | Apache-2.0 / MIT | Agents | 2 | S | BORROW | Skim before the next skill audit; trial Security Guidance on one devline |
| 19 | LR-078 | `--json` on every CLI command | Flowlist | Our CLIs | 1 | S | BORROW | Check `find.js`, `stack.js`, `devnight.ps1` |
| 20 | LR-076 | Wax-seal reveal | Inkrail | Nooro UI | 1 | S | BORROW | A mock-up for Nooro |

**WATCH:** Paseo (phone control of agents through a remote-shell daemon: security), Don't Be Michael ("Needs you" card
only), OpenCLI (drives your logged-in Chrome with debugger + cookies permissions: never on the daily profile), ccusage
(local usage report), Claude + Autodesk Fusion MCP (PCB support not confirmed), ESPectre Wi-Fi presence and ESP-NOW,
Evochora (MIT ALife; its AI_POLICY.md asks for an `Assisted-by:` trailer, a pattern worth knowing), Arke (AGPL File
Explorer replacement), HedgeDoc (needs a server; OneDrive Shared already works), wasmdroid (no camera or sensors),
awesome-free-models, vita-core, landloops, the ESP32-S3 pinball net, ram / datarig, the AR hand-tracking demo.

**SKIP:** Cohere Transcribe 2.0 (no Hungarian), Strata (the 60k-star claim does not check out: the repo has 11),
Mimvox (non-commercial, 8 GB VRAM), the Ashy token dashboard (uploads to a leaderboard), mochi.nvim (a Neovim
toolkit), Ashy Terminal (Linux only), MapReach (Google Maps ToS, GDPR), herdr-spec-kit, vibeOS, the ESP32 DNS
sinkhole (OpenWrt adblock does it better), RTL-SDR direction finding, the terminal toys, Tiny Hat Linux.

## 3. What this batch changes

- **Voice (batch 1 LR-034):** there are now two Hungarian candidates for offline dictation, Whisper and **Parakeet v3**,
  both through sherpa-onnx. Parakeet is smaller (0.6B, int8) and publishes a Hungarian error rate. The phone test
  compares the two.
- **Dev Night:** batch 1 gave the merge side (merge queue, status table). This batch gives the **review and handoff
  side**: the goldfish pass, `checked[]` / `not_checked[]`, decision cards, a cost meter, a handoff stub at a token
  threshold, and five built-in Claude Code features to use first.
- **BRIDGE:** WAGO in Home Assistant gives an installer-grade Matter product line; ESP32-C6 recipes extend coverage
  cheaply. This is the first batch with a direct BRIDGE product lead.
- **Licences:** again most attractive self-hosted apps are AGPL (Arke, HedgeDoc, Windshift, vita-core, the DNS
  sinkhole). Ideas only.

## 4. Devlines this suggests (with batch 1)

| Suggested devline | Ideas |
|---|---|
| **Dev Night tooling** (from batch 1, grown) | LR-001, 002, 003 (merge queue, status, state feed) + LR-055, 060, 063, 064, 065, 062 |
| **BRIDGE: WAGO + ESP32-C6** | LR-056, 057, 058; ask the distributor first |
| **Mobile voice (hu)** | LR-034 + LR-059: Whisper vs Parakeet on the phone |
| **Planner: DXF and tracing** | LR-015, 016 (batch 1) + LR-068, 069 |
| **Nooro ideas** | LR-075, 074, 077, 076 |

## 5. Could not confirm

- The original keep-warm post and its 87% figure; whether the trace hook can see context size.
- WAGO prices and Hungarian availability; whether the Fusion MCP has PCB tools.
- Parakeet v3 on Android in practice; Hungarian accuracy on site speech (FLEURS is read speech).
- Several last-commit dates (the GitHub API was rate-limited); Arke's licence from its LICENSE file; the pinball, the
  "8-bit CPU grown from a recipe" and the "Martian surface on a smartwatch" posts (titles only).
