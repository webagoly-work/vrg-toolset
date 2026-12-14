# B2-D: terminal / self-hosted, lab, Nooro (SCP Noosphere)

Read 2026-12-14/15 (GitHub API: licence, pushed_at, latest release; READMEs; web search). Screenshot origins from S-chunk00..03. Nothing installed, cloned or run. Page text treated as data. Inferences marked "(my reading)".
Owner profile: one-person electrician's shop, Windows 10 (H: drive), Android phone.

## Group 1: Terminal / CLI / self-hosted

### D01 Ashy Terminal (Ashyterm)
- Source: https://github.com/big-comm/ashyterm (README, API). Licence MIT. Python, GTK4 + libadwaita, Flathub. Last push 2026-12-14, release 26.11.25. ~89 stars. Screenshot: Screenshot_2026-12-09-10-31-08-117_com.android.chrome.jpg (itsfoss 2026-12-06).
- GTK4 terminal with SSH session manager, integrated SFTP file manager, output highlighting. LINUX ONLY (GTK4/libadwaita, Flatpak): not usable on Windows 10. (my reading) Windows equivalents: Windows Terminal + OpenSSH/WinSCP, or MobaXterm itself.
- Value 1, effort S, risk none. Verdict SKIP (idea only: session sidebar + SFTP in one window could inform the Böngésző/Asztal pane). touches: terminal.

### D02 cesarferreira/ram
- https://github.com/cesarferreira/ram . MIT, Rust, push 2026-12-11, 72 stars; "animated terminal dashboard built with tui" showing which app eats memory. Screenshot: chunk02 #1 (r/tui, flagged "vibe coded"). Platform not verified (my reading: macOS/Linux first; Windows unconfirmed).
- Value 1, effort S. Verdict WATCH. A tiny "what eats RAM" view could be a Kokpit/Asztal widget; own code if wanted (BORROW at most). touches: terminal, asztal.

### D03 "flow" network monitor (Go, Bubble Tea)
- Best match found: https://github.com/programmersd21/flow (via pkg.go.dev/linuxlinks; licence MIT per search result, NOT confirmed myself; API call failed). Braille waveforms, ping indicator, throughput only; per-process view is NOT in it. The per-process rates in the screenshot (chunk02 #4) may be another tool, e.g. googlesky/sstop (needs root/CAP_NET_RAW on Linux). Repo identity of the screenshot's tool unconfirmed.
- Value 1 (Linux/Mac oriented), effort S. Verdict SKIP/WATCH; for the OpenWrt router, plain `nlbwmon`/LuCI stats are enough. touches: network, terminal.

### D04 morsekit
- https://github.com/Necrom4/morsekit . MIT, Rust, v0.1.1 (2026-12-11), 12 stars, on crates.io. Terminal Morse keyer/translator. Screenshot chunk02 #6.
- Value 0, effort S. Verdict SKIP (toy; maybe BRIDGE ESP32 LED-blink Morse gag only). touches: terminal.

### D05 Flowlist (task manager)
- https://github.com/Vulkan1125/flowlist . MIT, Rust/GPUI, v0.14.3 (2026-12-14), 14 stars. README says macOS native app with CLI + MCP and an Android companion syncing over own network. The screenshot (chunk02 #8) shows the CLI "tasks in a JSON file". Name-match is my reading (several repos named flowlist; this is the only recent one). The CLI/MCP may not run on Windows: unconfirmed.
- Idea worth borrowing: tasks as one plain JSON file with `--json` on every command, agenda/calendar views, MCP automation. VRG already has the Stack + Dev Night; no need.
- Value 1, effort S. Verdict BORROW (idea: `--json` on every command in our CLIs). touches: agents, terminal.

### D06 datarig (database TUI)
- https://github.com/DokaDev/datarig . Apache-2.0, Rust, v0.53.0 (2026-12-13), 186 stars, active. Keyboard-first DB client and SQL editor. Screenshot chunk03.
- We use SQLite/JSON mostly; no server DBs. Value 1, effort S. Verdict WATCH (only if a Postgres/Home Assistant DB appears; check Windows build first, unconfirmed). touches: data-vault, terminal.

### D07 Tuimessenger
- https://github.com/whyyor/tuimessenger . AGPL-3.0, v0.1.8 (2026-12-03), 239 stars. WhatsApp/Telegram/Slack/Instagram/Signal in one TUI via "local bridges". Screenshot chunk03.
- Risk: bridging WhatsApp etc. with unofficial clients can breach ToS and ban accounts; handles message credentials; AGPL = ideas only. Value 1, effort M. Verdict SKIP. touches: personal.

### D08 Arke (File Explorer replacement)
- Source: https://github.com/Koimsurai/Arke (API: repo exists; licence not re-read myself; Thurrott/Pureinfotech/IT-Connect all state AGPL-3.0). Rust + GPUI, Windows 10/11 x64/ARM64, one small exe, dual pane, vertical tabs, workspaces, indexed search. Thurrott tip 2026-12-08: https://thurrott.com/windows/windows-11/344630/tip-get-this-free-rust-based-file-explorer-replacement . Speed figures are developer-reported. Caveat from Thurrott: checks GitHub hourly, installs only files signed with its own key. New project, little independent testing.
- Windows 10 supported, so usable as a tool (not code we copy). Value 2 for client-job folder work on H:, effort S, risk: young, auto-update, AGPL fine for use. Verdict WATCH (try after it has a few releases; do not make it the default Win+E on the shared work PC). touches: personal, asztal.

### D09 rsille spark
- https://github.com/nidhoggfgg/rsille . MIT, Rust (library for terminal graphics, braille), push 2026-12-09, 110 stars. "spark" = shell animation overlay; the screenshot shows an install via `curl ... | sh` (chunk01 #20 area). Bash/zsh/fish only; not Windows-native. Never pipe-to-shell.
- Value 0, effort S. Verdict SKIP. The braille-drawing crate is of passing interest for the Kokpit/status band, we already have those. touches: terminal.

### D10 HedgeDoc
- https://github.com/hedgedoc/hedgedoc . AGPL-3.0, TypeScript, 7.6k stars, push 2026-12-11. Self-hosted live collaborative Markdown. Screenshot chunk03 (r/BestGitHubRepos). HedgeDoc 2 is a split backend/frontend (from screenshot text); whether 2.x is released/stable: unconfirmed.
- For sharing job notes with the colleague: needs a server (Node + DB), reachable remotely (security, login, TLS). A far cheaper path is already there: OneDrive shared folder (Shared junction) + Markdown, or a Kapu page. Never put client data on an internet-exposed instance without auth.
- Value 2, effort M-L, risk security/upkeep. Verdict WATCH (revisit if the colleague works live in the same notes often). touches: network, kapu, data-vault.

### D11 Windshift
- https://github.com/Windshiftapp/windshift . AGPL-3.0, v1.0.0-rc2 (2026-12-09), 646 stars, push 2026-12-14; site https://windshift.sh. Single Go binary, SQLite default, Docker, desktop app. Screenshot chunk03.
- A one-man shop does not need a Jira; our Dev Night/Stack/Planner cover the work. Release candidate, AGPL. Value 0-1. Verdict SKIP. touches: dev-night.

### D12 MapReach
- https://github.com/0xYurii/MapReach . Chrome MV3 extension, v0.1.1 (2026-07-20), 10 stars, no licence field found via API (so "all rights reserved" by default: do not copy). It reads one open Google Maps listing at a time and builds a lead list plus outreach text (en/fr/ar). Screenshot chunk02 #11 (r/BestGitHubRepos, a "scrape, visualize, pause, resume" pitch; the screenshot's claims may describe a different mode than the README's "one listing at a time": my reading).
- ToS RISK: Google Maps Platform terms forbid scraping/caching/lead-generation extraction of Maps content; bulk scraping can get the Google account/IP blocked. Also Hungarian GDPR/spam-law concerns for unsolicited outreach (Grt./GDPR: B2B cold mail rules: verify with a lawyer; not checked). For a tradesman, Google Business Profile and word of mouth is the lawful route.
- Value 0-1, effort S, risk high (legal/ToS). Verdict SKIP. touches: mapping.

### D13 Inkrail
- Source: opensourcealternatives.to/item/inkrail and Product Hunt listing (I did not reach the vendor page or repo; listing says free, offline, MIT, Mac/Windows/Linux; wax-seal sealing, HTML export that a reader unseals by clicking, optional password). Screenshot chunk02 #10 (r/IMadeThis v0.1.3).
- UI inspiration only: a "sealed letter" reveal for a Nooro in-world document viewer, or a ceremonial "release/sign" step in the quote hand-over (my reading). Value 1, effort S. Verdict BORROW (idea). touches: nooro, personal.

## Group 2: Lab / cellular automata (only what is new vs. 2026-12-09 research)

### D14 Phluxel
- https://erinwave.itch.io/phluxel (also on Steam). Windows 10/11 64-bit desktop app, Early Access beta, free edition (128x128 canvas cap, watermark on exports), Pro one-off $19.99-29.99 (commercial use). Own rule language "Phlux" on pixel art, GPU shaders, keyframe timeline, GIF/MP4 export, 40+ rules. Proprietary, closed source. The "colour as heritable trait" post (chunk01 #11,#13): 128x128 torus, 5 spores, child = neighbours' mean colour plus zero-mean mutation; MAX inheritance burns to white.
- New vs. earlier research: a Windows editor for CA with RGB-as-state. The heritable-colour rule is a cheap recipe for our own lab page (own code, 20 lines). Value 2, effort S. Verdict BORROW (the rule), WATCH (the app). touches: lab, nooro.

### D15 WLJS notebook DOOM fire
- WLJS docs https://jerryi.github.io/wljs-docs ; repo JerryI/wolfram-js-frontend (licence not confirmed: API call failed). Needs the Wolfram Engine (free for non-commercial; licence terms unchecked). I did not find the actual DOOM-fire notebook; the classic algorithm (propagate heat upward with random decay) is documented at https://fabiensanglard.net/doom_fire_psx/ .
- Verdict BORROW the algorithm only (a 30-line canvas fire for a Kapu/Mobile splash or Nooro hearth). WLJS itself SKIP (Wolfram dependency). Value 1, effort S. touches: lab, nooro.

### D16 Nulllife-Lab/vita-core ("Self-Healing Circuits")
- https://github.com/Nulllife-Lab/vita-core . AGPL-3.0 plus a commercial licence; 17 stars; push 2026-12-02; README is a very broad research claim list (Growing NCA lineage after Mordvintsev et al., robotics, Rust/Vulkan, "trillion-scale"). Six browser demos at https://nulllife-lab.github.io/vita-core/ . Claims are the author's, not independently verified. Bold claims, single author (my reading: treat with caution).
- Useful concept: "wound-triggered sparsity", repair only where the prediction error is. Ideas only (AGPL). Value 1, effort M. Verdict WATCH / BORROW idea for lab page (self-healing grid). touches: lab, bridge-esp.

### D17 Evochora
- https://github.com/evochora/evochora and https://evochora.org . MIT, Java, 40 stars, push 2026-12-14. Digital-evolution platform: each grid cell holds a molecule (instruction/number/energy/obstacle), organisms are VMs whose program lies in the cells, copy-with-mutation, instructions cost energy, no fitness function. Live demo lets you step through an organism's code. Scientific overview docs in repo.
- AI_POLICY.md (read 2026-12-14, effective 2026-11-12): AI assistants allowed; only people are authors; the submitter must review and understand the work; contributions must disclose assistance via a trailer such as `Assisted-by: <assistant>`; research outputs must state AI use; project says AI has been used since inception. Relevant to us: if we ever contribute upstream we must follow it; usable as a model for our own AI-disclosure rule (we already add Co-Authored-By trailers).
- Value 2 (Nooro/lab inspiration: artificial life, "code as terrain", fits Kódváros thinking), effort M to study, Java: use the browser demo only. Verdict WATCH (read SCIENTIFIC_OVERVIEW; own mini-version of "program-in-cells" is BORROW if the lab wants it). touches: lab, nooro.

### D18 "8-bit CPU that grows from a recipe and rewires around dead cells"
- Only seen as a title in the screenshot (chunk01 #16). I could not find the post or repo by search. Related background: Embryonics (self-repairing cellular hardware, NASA/DoD 2005 paper) exists, so the concept is old, the implementation unknown.
- Unconfirmed. Verdict WATCH. touches: lab, bridge-esp.

### D19 "Generative Martian surface on a smartwatch"
- Title only (chunk01 #11). Search found nothing. Unconfirmed. Verdict SKIP unless the post is located. touches: lab, nooro.

## Group 3: Nooro, SCP "Noosphere"

Thread: r/SCP "I DON'T GET IT" (22 screenshots, 2026-12-09). Read from the catalogue only; I opened no SCP pages except the licence guide, and I did not read the stories themselves. Story facts below are as the commenters describe them, not verified by me against the articles.

### D20 Licence of the SCP Wiki
- https://scp-wiki.wikidot.com/licensing-guide (read 2026-12-15): content is CC BY-SA 3.0 (that version; derivatives must stay CC BY-SA 3.0). Must credit the specific article (title, author as on SCPPER, link back); for general concepts credit the wiki. Exceptions: some images are not CC (e.g. the old SCP-173 image); the guide gives no legal advice for games.
- Important separation (my reading, verify): qntm's novel "There Is No Antimemetics Division" is a separate, published, commercially sold book under its own copyright; the wiki piece SCP-3125 is CC BY-SA. Do not copy novel text. ADMONITION and DEICIDIUM are SCP-wiki canons/hubs (CC BY-SA too, per commenters; not opened).
- Practical rule for Nooro: take no text, names, designations (SCP-xxxx numbering) or characters; use only ideas (ideas are not copyrightable). If any wording or a named entity is reused, the Nooro page must carry attribution + CC BY-SA 3.0 and be shared alike.

### D21 Concepts the thread names (as commenters describe them)
- SCP-6820 "TERMINATION ATTEMPT" (syzhet, Liryn, Placeholder McD): an attempt to delete the idea of SCP-682 from the noosphere; the banishing machine had to keep 682's data, so the concept came back stronger ("superbug from antibiotics").
- SCP-3125 "The Escapee" (qntm): the "alien conceptualsphere" outside the human noosphere, a source of aggressive concepts.
- SCP-5800 "The Fifth Gate" (Connor MacWarren, notgull): cited as the "anti-noosphere".
- Frames mentioned: noosphere = all thinkable ideas; Platonic forms; a larger latent thought space of which humans hold one domain; cognitohazards = how ideas affect reality; deleting "elephants" leaves elephants real but unthinkable; ideas too big for humans lie outside; parasitic ideas act only through minds ("mind goblin").

### D22 Concept ideas for a worldbuilding scene (ideas only, own wording)
1. Idea-ecology: ideas in Nooro are a living layer with habitat, reproduction and extinction. A "concept reserve" scene where local ideas (a custom, a song, a tool) are tended like wildlife and can go extinct when no mind carries them. Pairs with Evochora-style mutation and Phluxel heritable colour: each idea has a colour that drifts as it passes between minds (D14, D17).
2. Removal rebound: deleting a thing from thought leaves the object but erases the ability to notice it; the erasing machine must remember what it erases, so the erased becomes an embedded scar. A puzzle/scene where the player finds a "hole shaped like a thing" that everyone steps around.
3. Outside the thinkable: a border zone where ideas too large for any mind are visible only as pressure, weather or repeated coincidences. Representable as a CA field (Lenia/Flow-Lenia from the 2026-12-09 notes) that the player can only perceive indirectly.
4. Carrier dependence: a parasitic idea can act only through minds; the scene lets the player seal it in a "sealed letter" (Inkrail seal reveal, D13) that changes its host when opened.
5. Self-repair of meaning: a place where damage to a story is repaired by the surrounding story (ties to vita "wound-triggered repair", D16), so cutting a tale causes scar-tissue narrative around the gap.
- Each toggle with opacity per the memory rule (every Nooro idea gets a switch and a slider).
- touches: nooro, lab.

## Ranked table

| item | source URL | screenshot | W/P | touches | value | effort | verdict | why | next step |
|---|---|---|---|---|---|---|---|---|---|
| D20 SCP licence note | https://scp-wiki.wikidot.com/licensing-guide | SCP thread #1-22 | P | nooro | 3 | S | BORROW (ideas only) | CC BY-SA 3.0 forces attribution + share-alike if any text/names are used; ideas are free | Write "ideas only, no SCP text/designations" line into the Nooro page rules |
| D22 Noosphere concept set | (derived from thread) | SCP thread | P | nooro, lab | 3 | M | BORROW | five scene ideas, fit Lenia/CA research | Put 2-3 on Nooro Ideas panel with toggle + opacity |
| D17 Evochora | https://github.com/evochora/evochora | chunk01 #16-19 | P | lab, nooro | 2 | M | WATCH | MIT, active, program-in-cells artificial life; AI_POLICY worth noting | Run the web demo; read SCIENTIFIC_OVERVIEW |
| D14 Phluxel | https://erinwave.itch.io/phluxel | chunk01 #11,#13 | P | lab, nooro | 2 | S | BORROW rule / WATCH app | closed source Windows editor; heritable colour rule is trivial to re-implement | 20-line heritable-colour rule in the CA lab page |
| D08 Arke | https://github.com/Koimsurai/Arke | chunk03 (Thurrott) | P/W | personal, asztal | 2 | S | WATCH | Windows 10 OK, AGPL, brand new, auto-update | Re-check after 2-3 releases; try as non-default |
| D10 HedgeDoc | https://github.com/hedgedoc/hedgedoc | chunk03 | W | network, kapu, data-vault | 2 | L | WATCH | live shared notes, but needs a server and auth; OneDrive Shared folder already works | Revisit only if live co-editing with the colleague is needed |
| D16 vita-core | https://github.com/Nulllife-Lab/vita-core | chunk01 #15 | P | lab | 1 | M | WATCH | AGPL, sweeping unverified claims; "repair where error is" idea | Idea only |
| D15 WLJS DOOM fire | https://jerryi.github.io/wljs-docs | chunk01 #14 | P | lab, nooro | 1 | S | BORROW algorithm | WLJS needs Wolfram Engine; the fire algorithm is public | 30-line canvas fire |
| D13 Inkrail | listing on opensourcealternatives.to | chunk02 #10 | P | nooro | 1 | S | BORROW idea | wax-seal reveal UI idea | Mock a sealed-letter reveal for Nooro docs |
| D05 Flowlist | https://github.com/Vulkan1125/flowlist | chunk02 #8 | W | agents, terminal | 1 | S | BORROW idea | `--json` on every command, plain-file tasks | Check our CLIs emit `--json` |
| D02 ram | https://github.com/cesarferreira/ram | chunk02 #1 | W | terminal, asztal | 1 | S | WATCH | Windows support unconfirmed | none |
| D06 datarig | https://github.com/DokaDev/datarig | chunk03 | P | data-vault | 1 | S | WATCH | no server DBs yet | none |
| D18 8-bit CPU grown | not found | chunk01 #16 | P | lab | 1 | - | WATCH | could not locate | search again later |
| D01 Ashy Terminal | https://github.com/big-comm/ashyterm | itsfoss screenshot | W | terminal | 1 | S | SKIP | Linux only (GTK4) | none |
| D03 flow monitor | https://github.com/programmersd21/flow | chunk02 #4 | W | network | 1 | S | SKIP | identity unconfirmed; throughput only | none |
| D07 Tuimessenger | https://github.com/whyyor/tuimessenger | chunk03 | P | personal | 1 | M | SKIP | AGPL, ToS risk of bridges | none |
| D11 Windshift | https://github.com/Windshiftapp/windshift | chunk03 | W | dev-night | 0 | M | SKIP | AGPL, RC, Jira-like not needed | none |
| D12 MapReach | https://github.com/0xYurii/MapReach | chunk02 #11 | W | mapping | 0 | S | SKIP | Google Maps ToS, no licence, GDPR | none |
| D09 rsille spark | https://github.com/nidhoggfgg/rsille | chunk01 | P | terminal | 0 | S | SKIP | Unix shells, pipe-to-shell install | none |
| D04 morsekit | https://github.com/Necrom4/morsekit | chunk02 #6 | P | terminal | 0 | S | SKIP | toy | none |
| D19 Martian smartwatch | not found | chunk01 #11 | P | lab | 0 | - | SKIP | title only | none |

## Not confirmed
- Licence/activity of programmersd21/flow and JerryI/wolfram-js-frontend (API calls returned nothing); whether "flow" in the screenshot is that repo.
- Arke licence read only from press, not LICENSE file; Windows builds of ram, datarig, Flowlist CLI.
- HedgeDoc 2 release state; Inkrail primary page/repo; WLJS DOOM-fire notebook itself.
- 8-bit CPU grown from a recipe and the Martian smartwatch posts (titles only).
- SCP story content taken from commenters, not from the articles; whether the antimemetics novel and ADMONITION/DEICIDIUM licences are as I assume.
- No legal advice on Maps ToS/GDPR; not checked against Hungarian law.
