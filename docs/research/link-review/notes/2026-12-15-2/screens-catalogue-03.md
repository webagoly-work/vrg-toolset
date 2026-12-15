# Screenshots chunk03 (22 files)

Source folder: C:\VRG-rescue\VRG\Full\inbox\screens-2026-12-07. Times are from the file names (phone local time).

---

### 1. Screenshot_2026-12-10-03-22-00-126_com.reddit.frontpage.jpg
- app: Reddit · time: 2026-12-10 03:22
- shows: r/BestGitHubRepos, "wasmdroid: Android 17 (LineageOS 24) running entirely in a browser tab (787 stars)" (flair: Experimental/interesting projects). MIT license. URL https://wasmdroid.dev . Built on **unkernel** by Pooya Parsa (@pi0), the Linux kernel compiled to WebAssembly; the Android port lives in `./unkernel` (branch `wasmdroid/v3`).
- idea: Android runs in a browser tab on a real Linux kernel compiled to WASM, with an arm64 emulator that JIT-translates to WASM on 4-8 CPUs. Open the page, drop in an APK and it runs. No install, no cloud phone.
- kind: software tool
- area: Work (could test the VRG Mobile APK in a browser without a phone); otherwise General interest
- find: "wasmdroid" GitHub; wasmdroid.dev; "unkernel pi0"

### 2. Screenshot_2026-12-10-03-23-49-954_com.reddit.frontpage.jpg
- app: Reddit · time: 2026-12-10 03:23
- shows: r/BestGitHubRepos, "HedgeDoc: Ideas grow better together (7.6k stars)" (flair: Self-hosted). AGPL-3.0. `git clone https://github.com/hedgedoc/hedgedoc`; image from bestgithubrepositories.com.
- idea: A self-hosted server for live collaborative Markdown notes: open a note in the browser and edit it together in real time. HedgeDoc 2 is split into a backend and a frontend.
- kind: software tool
- area: General interest / Personal (self-hosted notes); possibly Work (shared job notes)
- find: github.com/hedgedoc/hedgedoc

### 3. Screenshot_2026-12-10-03-25-14-581_com.reddit.frontpage.jpg
- app: Reddit · time: 2026-12-10 03:25
- shows: r/CLI, "Tuimessenger - All in one inbox for terminal" (372 upvotes, 43 comments). The screenshot is a demo TUI with WhatsApp, Instagram, Slack and Telegram chats in one list, plus inline images and GIFs. No URL visible. (The ad below it was ignored.)
- idea: One terminal UI inbox for several messengers.
- kind: software tool
- area: General interest / Personal
- find: "Tuimessenger" (r/CLI, GitHub)

### 4. Screenshot_2026-12-10-03-26-10-820_com.reddit.frontpage.jpg
- app: Reddit · time: 2026-12-10 03:26
- shows: r/CLI, "I built a CLI + dashboard to track how many tokens isactually burnt across Claude Code, and others". Tool **Ashy**: `npx @nikkexe/ashy`, https://ashyftw.pages.dev/ . The dashboard ("Insights") breaks usage down by agent (OpenCode, Claude Code, Antigravity, Codex, Copilot, Kilo Code, OpenClaw, Kiro) and lists the most-called tools (Bash, Read, Write, exec).
- idea: A lightweight CLI reads local agent session logs from Claude Code, Codex, Gemini CLI and OpenCode, and syncs the usage to a central dashboard: total burn, per-agent breakdown, daily trends.
- kind: software tool
- area: Work (agent tooling / token budget)
- find: npm "@nikkexe/ashy"; ashyftw.pages.dev

### 5. Screenshot_2026-12-10-03-26-20-847_com.reddit.frontpage.jpg
- app: Reddit · time: 2026-12-10 03:26
- shows: r/CLI, "datarig | A Terminal-based Database Workspace". Open source, written in Rust; the author is a backend engineer in South Korea.
- idea: A fast terminal DataGrip alternative. PostgreSQL and MySQL, SSH tunnel and TLS, a vim-style SQL editor with autocompletion and a schema explorer, pagination with disk spilling for large results, EXPLAIN ANALYZE plan views, live performance monitoring, SQL risk analysis, CSV/Excel/Parquet export, and per-environment rules (prod read-only, staging asks first). SQLite and Redis are planned.
- kind: software tool
- area: General interest (the prod/staging guard pattern is a useful idea)
- find: "datarig" GitHub Rust database TUI

### 6. Screenshot_2026-12-10-03-27-37-403_com.reddit.frontpage.jpg
- app: Reddit · time: 2026-12-10 03:27
- shows: r/CLI, "worminal: I made a terminal my coworker and I have been using". https://github.com/flintwinters/worminal
- idea: A tabbed terminal with a daemon, so tabs are shared across windows and machines. Based on suckless st and Surf, so it can browse the web and run small graphical apps inside the terminal. Its CLI is "extremely discoverable and optimized for AI agents" to explore and configure. Reads Alacritty config files as they are.
- kind: software tool
- area: Work (agent-friendly terminal; relates to the launcher and terminal family)
- find: github.com/flintwinters/worminal

### 7. Screenshot_2026-12-10-03-30-38-173_com.reddit.frontpage.jpg
- app: Reddit · time: 2026-12-10 03:30
- shows: r/ClaudeCoding, "Idle Claude Code sessions silently re-pay their whole cache when you come back. A keep-warm hook cut that ~87% across my 53 sessions."
- idea: Once the prompt cache (1 h in the author's sessions) expires, the next message rewrites the whole conversation into the cache at the expensive rate. The fix is a Claude Code **Stop hook** run in the background with `asyncRewake` (exit code 2 wakes the session). A watcher checks the transcript once a minute; after 50 idle minutes it asks for a ~15-token reply ("warm · <time>"; the script stamps the time), which refreshes the cache. The author reports 474 pings for ~$67 vs ~$520 of cold rebuilds, and says one ping costs ~1/40 of a rebuild.
- kind: technique
- area: Work (agent tooling / Dev Night long sessions)
- find: r/ClaudeCoding "keep-warm hook" Claude Code Stop hook asyncRewake

### 8. Screenshot_2026-12-10-10-14-04-116_com.miui.gallery.jpg
- app: MIUI Gallery (the image is a Reddit screenshot; status bar 1:43) · time: 2026-12-10 10:14 (saved)
- shows: r/CLI, "I made my shell animate as I type, delete words, and tab-complete". **rsille spark**: `curl -fsSL https://rsille.vercel.app/spark.sh | sh`; homepage https://github.com/nidhoggfgg/rsille/tree/main/packages (the URL is cut off at the edge).
- idea: Visual animations for shell actions (typing, cursor moves, Tab completion) in any terminal; supports bash, zsh and fish; can be switched on and off; comes with an overlay framework for building your own effects.
- kind: software tool (fun)
- area: General interest
- find: github.com/nidhoggfgg/rsille (package "spark")

### 9. Screenshot_2026-12-10-11-07-50-215_com.reddit.frontpage.jpg
- app: Reddit · time: 2026-12-10 11:07
- shows: r/GoogleEarthFinds, "I built a web app for making and sharing satellite time-lapses (Sentinel-2 + Landsat back to 1984)". https://landloops.app (collections: /c/energy-xyhhb5, /c/volcanoes-3pr4ef, /c/the-lithium-rush-chrf87); the collections idea comes from are.na.
- idea: Draw a bounding box anywhere on Earth and get a satellite time-lapse. It finds clear Sentinel/Landsat scenes, renders each the same way and links every frame to its source scene; speed and saturation can be changed; exports MP4 or GIF; loops can be shared, tagged and grouped into collections. Sources: Sentinel-2 (10 m, since 2015), Landsat 4-9 (30 m, since 1984), Sentinel-1 radar, MODIS/VIIRS Black Marble, NAIP.
- kind: software tool / design inspiration
- area: General interest (a possible site-history view for job locations)
- find: landloops.app

### 10. Screenshot_2026-12-10-11-08-42-909_com.reddit.frontpage.jpg
- app: Reddit feed · time: 2026-12-10 11:08
- shows: r/esp32, "I fit a 73 KB INT8 neural network into a $25 ESP32-S3's RAM to play pinball at 60 FPS". The board in the photo is labelled UNIHIKER (the K10 version, judging by the shape). 231 upvotes, 18 comments; no URL visible.
- idea: TinyML on an ESP32-S3: a quantised INT8 network small enough to sit in on-chip RAM plays a pinball game in real time at 60 FPS.
- kind: hardware / technique
- area: Work (ESP32 / BRIDGE) or Personal hobby
- find: r/esp32 "73 KB INT8 neural network ESP32-S3 pinball"; "UNIHIKER K10"

### 11. Screenshot_2026-12-11-06-35-47-024_com.miui.home.jpg
- app: MIUI home / Google Discover feed · time: 2026-12-11 06:35
- shows: (a) XDA headline cut off at the top ("...one home server GPU, and it all runs from one Docker container"); (b) Open Home Foundation / Home Assistant post on X: "WAGO Joins the Works with Home Assistant program" (photo: a WAGO in-wall module with lever terminals); (c) Google Antigravity Docs, "Extending Antigravity" (add-ons: tools, skills, MCP connections, panels, helpers, plugins).
- idea: (b) WAGO, the electrician's connector and installation brand, now makes Works-with-Home-Assistant devices, so installer-grade smart modules could fit the BRIDGE / smart-home line. (c) How Google's agent IDE is extended (skills/MCP), for comparison with Claude Code plugins.
- kind: news (b: hardware; c: software docs)
- area: (b) Work (electrician + smart home / BRIDGE); (c) Work (agent tooling)
- find: "WAGO Works with Home Assistant"; "Extending Antigravity Google Antigravity Docs"; the XDA "one home server GPU ... one Docker container" article

### 12. Screenshot_2026-12-11-06-37-23-242_com.miui.home.jpg
- app: MIUI home / Google Discover · time: 2026-12-11 06:37
- shows: (a) Paul Thurrott on X: "Tip: Get This Free Rust-Based File Explorer Replacement: **Arke** is a new File Explorer..."; (b) MarkTechPost: "Cohere Releases Transcribe 2.0 and a 450M Nano Speech Recognition Model". The card reads: 2B open ASR model plus a 450M Nano, word timestamps, Apache 2.0, 4.39% English WER on the Open ASR Leaderboard (self-reported), 13.26% vs Whisper large-v3 20.29% on CHiME-6 noisy speech. (c) A partial card about team/creative/personal tools (unclear).
- idea: (a) A Rust Windows File Explorer replacement with tabs. (b) An open, Apache-licensed speech recognition model with a small 450M variant: a candidate for local or phone voice notes and dictation in the field.
- kind: (a) software tool; (b) library/model news
- area: (a) General interest; (b) Work (Android field app voice input) / local AI
- find: "Arke file explorer Rust"; "Cohere Transcribe 2.0" (Hugging Face)

### 13. Screenshot_2026-12-11-06-38-17-555_com.miui.home.jpg
- app: MIUI home / Google Discover · time: 2026-12-11 06:38
- shows: (a) a Threads post from "AI Prompts & Tools": "GOODBYE FIGMA. Claude now designs and builds your whole website..." (hype); (b) a Threads post: "A developer let Claude agents write a whole operating system in four days. It's called **vibeOS**, an arm64 OS written from scratch in Rust. It boots to a desktop..." (the screenshot shows a shell, a system monitor and a calculator running under QEMU).
- idea: (b) Claude agents wrote a whole operating system in Rust in four days: a data point for long multi-agent builds. (a) Claude used as a design-to-site tool.
- kind: news / design inspiration
- area: Work (agent tooling: long multi-agent builds)
- find: "vibeOS arm64 Rust Claude agents"; (a) is low-value hype

### 14. Screenshot_2026-12-11-10-31-32-665_lockscreen.jpg
- app: lock screen (incoming call) · time: 2026-12-11 10:31
- personal, skipped.

### 15. Screenshot_2026-12-14-07-12-47-410_com.reddit.frontpage.jpg
- app: Reddit · time: 2026-12-14 07:12 (the post was saved)
- shows: r/ClaudeCoding, "7 Claude Code features from the last few months that nobody seems to talk about".
- idea: Seven features: (1) `/skill-doctor`: how much context each skill costs and how often it is used; (2) `/diff`: a live diff panel next to the chat in fullscreen mode; (3) `claude plugin eval`: runs a plugin against test cases and compares it with a no-plugin baseline; (4) @ mentions for sessions: name another session in a prompt so sessions can pass findings to each other; (5) `/fork`: copies the conversation into a background session; (6) `/goal`: keeps Claude working across turns until a condition is met; (7) concise output style.
- kind: technique (Claude Code features)
- area: Work (agent tooling / Dev Night)
- find: Claude Code docs for /skill-doctor, /fork, /goal, "claude plugin eval", session @mentions

### 16. Screenshot_2026-12-14-10-03-00-955_com.miui.home.jpg
- app: MIUI home / Google Discover · time: 2026-12-14 10:03
- shows: (a) XDA: "I installed dozens of Claude Code plugins, and these 7 are the only ones I kept"; (b) Autodesk Fusion on YouTube: "Claude Can Now Design Circuit Boards in Fusion" (2:01 video; a Claude prompt "Design the circuit board" goes to Fusion and produces a PCB); (c) hackaday: "Radio Direction Finding With RTL-SDR And GPS Timing" (an RTL-SDR V3 dongle and a board in an enclosure).
- idea: (b) Claude driving Fusion's electronics workspace to lay out PCBs, relevant to ESP32 board design and to the Planner's PCB-style router. (a) A curated list of Claude Code plugins. (c) An SDR direction-finding build.
- kind: (a) software tool list; (b) news / software tool; (c) hardware
- area: (a) Work (agent tooling); (b) Work (ESP_lab / BRIDGE boards, routing ideas); (c) Personal hobby
- find: XDA "dozens of Claude Code plugins these 7"; YouTube "Claude Can Now Design Circuit Boards in Fusion" Autodesk; hackaday "Radio Direction Finding With RTL-SDR And GPS Timing"

### 17. Screenshot_2026-12-14-11-51-29-433_com.google.android.googlequicksearchbox.jpg
- app: Google app (Discover) · time: 2026-12-14 11:51
- shows: (a) Ilir Aliu on X: IShowSpeed backflip in Shenzhen next to an EngineAI humanoid robot; (b) techNmak on X: "Understanding Attention: From Q, K, V to Modern Transformer Attention", a 33-page handbook (Q/K/V, self- and cross-attention, causal masking, multi-head attention, RoPE, KV cache); (c) hackaday: "Reviving A Mini Laptop With A Custom SSD".
- idea: (b) A learning resource on transformer attention, and the KV cache in particular. (a) and (c) are general curiosities.
- kind: (a) news; (b) other (learning resource); (c) hardware
- area: General interest
- find: techNmak "Understanding Attention" handbook; hackaday "Reviving A Mini Laptop With A Custom SSD"; "EngineAI humanoid IShowSpeed"

### 18. Screenshot_2026-12-14-11-56-54-628_com.android.chrome.jpg
- app: Chrome · time: 2026-12-14 11:56
- shows: xda-developers.com, "5 ESP32 networking pr[ojects]..."; the visible section is "...cheap and low-power ad blocker for the home", with an ESP32 board on an ASUS router.
- idea: An ESP32-S3 with enough PSRAM for a long blocklist can work as a DNS sinkhole, Pi-hole style, without a Raspberry Pi; it is cheaper and draws far less power.
- kind: hardware / technique
- area: Personal (smart home / home network); also BRIDGE ESP32 ideas
- find: XDA "5 ESP32 networking projects"; "ESP32 DNS sinkhole ad blocker"

### 19. Screenshot_2026-12-14-11-57-14-471_com.android.chrome.jpg
- app: Chrome · time: 2026-12-14 11:57
- shows: linuxiac.com, "Tiny Hat Is a New Retro Gaming Linux Distro Using Just 100 MB of RAM" (by Bobby Borisov, 2026-12-13).
- idea: An Arch-based distro for retro gaming and development that runs on hardware back to the Intel 486 in ~100 MB of RAM. Possibly relevant to reviving the old laptops.
- kind: news / software
- area: Personal (old laptops, retro gaming)
- find: "Tiny Hat Linux" linuxiac

### 20. Screenshot_2026-12-14-11-57-45-261_com.google.android.googlequicksearchbox.jpg
- app: Google app (Discover) · time: 2026-12-14 11:57
- shows: (a) XDA: "I put my Synology's Docker containers in my Mac's menu bar, and I can't go back" (the menu lists homeassistant, homebridge, immich, jellyfin, Karakeep containers); (b) Github Projects on X: **Windshift**, "A self-hosted work management platform for teams": open source, AGPL v3, a Jira alternative; a single Go binary with a built-in Svelte frontend, SQLite by default or PostgreSQL, a Docker image and a desktop app; site windshift.sh.
- idea: (b) A one-binary, self-hosted Jira alternative, a reference for VRG task and devline tracking. (a) Docker container status and control from a tray/menu bar, comparable to the launcher's server status view.
- kind: (a) software tool / design inspiration; (b) software tool
- area: (a) Personal (home server) and Work (launcher idea); (b) Work (project management)
- find: windshift.sh / GitHub "windshift"; XDA "Synology Docker containers Mac menu bar"

### 21. Screenshot_2026-12-14-12-08-09-036_com.google.android.googlequicksearchbox.jpg
- app: Google app (Discover) · time: 2026-12-14 12:08
- shows: techNmak on X: **Strata**, "Run powerful AI on your own computer. Chat, code and work with images, locally." MIT, v0.2.29, "over 60,000 GitHub stars"; local inference on several NVIDIA GPU generations, some AMD Radeon cards and Intel. Recommended models: Qwen4-35B-A3B, Qwen3.8-Flash-Next, Tencent Hy4-Flash, Qwen3.6-35B-A3B / Ornith-1.5-35B-A3B, Thinking Machines Inkling 2 Mini (ISTA-DASLab quantisations first, then Unsloth). Has a TUI monitor (tokens/s, VRAM, experts in RAM).
- idea: Inference engineering for consumer hardware: running MoE models locally, with experts offloaded to system RAM, and plugging them into coding tools without an account.
- kind: software tool (local LLM)
- area: Work / Personal (local LLMs on the home PC)
- find: GitHub "strata" local AI inference ("Run powerful AI on your own computer")

### 22. Screenshot_2026-12-14-15-40-19-789_com.github.android.jpg
- app: GitHub app · time: 2026-12-14 15:40
- shows: repo **smixs/mentor**, "MENTOR skill": "a skill that reads your local session history and writes report on how you actually work."
- idea: An agent skill run weekly that reviews your own agent sessions and gives senior-style feedback on how you work, to replace the junior-senior feedback loop that agents removed. (Close to the `ai-mentor:mentor` skill already installed here.)
- kind: software tool (agent skill)
- area: Work (agent tooling)
- find: github.com/smixs/mentor

---

## Themes

| Theme | Files |
|---|---|
| Claude Code / agent tooling (usage tracking, cache keep-warm, features, plugins, skills, agent-built OS) | 4 (Ashy), 7 (keep-warm Stop hook), 13 (vibeOS), 15 (7 CC features), 16a (7 plugins XDA), 22 (smixs/mentor), 11c (Antigravity extending) |
| Terminal / CLI tools | 3 (Tuimessenger), 5 (datarig), 6 (worminal), 8 (rsille spark) |
| Local AI / models | 21 (Strata), 12b (Cohere Transcribe 2.0), 17b (Attention handbook) |
| Self-hosted / work management | 2 (HedgeDoc), 20b (Windshift), 20a (Docker in menu bar) |
| ESP32 / hardware / smart home | 10 (TinyML pinball ESP32-S3), 18 (ESP32 DNS sinkhole), 11b (WAGO Works with Home Assistant), 16c (RTL-SDR DF) |
| 3D / CAD / PCB | 16b (Claude designs PCBs in Fusion) |
| Android / emulation / OS | 1 (wasmdroid), 19 (Tiny Hat Linux), 12a (Arke file explorer) |
| Maps / geo | 9 (Landloops satellite time-lapses) |
| General curiosity | 17a (EngineAI humanoid), 17c (mini laptop SSD), 13a (Figma hype) |
| Personal, skipped | 14 (lock screen) |
